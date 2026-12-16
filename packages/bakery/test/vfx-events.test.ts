import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { auditCraft, craftFramesFromBundle, importConceptPng } from '@pxs-gen/craft';
import type { CraftActionFrames } from '@pxs-gen/craft';
import { canonicalHash, canonicalStringify, validateBundle } from '@pxs-gen/protocol';
import type { CharacterBundle, PartAsset, Pxs2DRepresentation } from '@pxs-gen/protocol';
import { BehaviorTreeRunner, Runtime, validateBehaviorTree } from '@pxs-gen/runtime';
import type { BehaviorTreeSpec, RuntimeEvent } from '@pxs-gen/runtime';
import { CharacterWorkspace, readTemplate } from '@pxs-gen/workspace';

import {
  BakeryError,
  MOTION_INPUT_INVALID,
  composeProceduralMotion,
  slashArc,
  type MotionSpec,
} from '../src/index.ts';
import { buildVfxPart, vfxFrameTransform } from '../src/vfx.ts';

const attackFixture = JSON.parse(
  readFileSync(new URL('./fixtures/motion-attack.json', import.meta.url), 'utf8'),
) as MotionSpec;
const slashFixture = JSON.parse(
  readFileSync(new URL('./fixtures/motion-slash.json', import.meta.url), 'utf8'),
) as MotionSpec;

const TIERS = [
  { tier: 48, ppu: 40 },
  { tier: 72, ppu: 60 },
  { tier: 128, ppu: 108 },
  { tier: 256, ppu: 224 },
] as const;

function templateBundle(id: string, files: Record<string, string>): CharacterBundle {
  const character = JSON.parse(files['character.json'] as string) as Record<string, unknown>;
  const parts: Record<string, PartAsset> = {};
  for (const [path, content] of Object.entries(files)) {
    const match = /^parts\/([^/]+)\.json$/.exec(path);
    if (match) parts[match[1] as string] = JSON.parse(content) as PartAsset;
  }
  return { ...character, parts } as unknown as CharacterBundle;
}

async function loadTemplate(tier: number): Promise<Record<string, string>> {
  return readTemplate(`pro-vanguard-${String(tier)}`);
}

function bundleFiles(bundle: CharacterBundle): Record<string, string> {
  const { parts, ...character } = bundle;
  const files: Record<string, string> = { 'character.json': JSON.stringify(character) };
  for (const [id, part] of Object.entries(parts)) files[`parts/${id}.json`] = JSON.stringify(part);
  return files;
}

function ensureSlashAction(bundle: CharacterBundle): void {
  if (bundle.actions.slash) return;
  const attack = bundle.actions.attack;
  assert.ok(attack);
  const slashAction = structuredClone(attack);
  slashAction.id = 'slash';
  slashAction.name = 'Synthetic slash';
  slashAction.clipId = 'slash';
  slashAction.tags = ['slash', 'strike'];
  delete slashAction.events;
  delete slashAction.volumes;
  const slashClip = structuredClone(bundle.clips[attack.clipId]);
  slashClip.id = 'slash';
  bundle.actions.slash = slashAction;
  bundle.clips.slash = slashClip;
}

function rigOf(bundle: CharacterBundle): { pixelsPerUnit: number; motionScale?: number } {
  const projection = (bundle.rig.extensions?.['pxs.rig2d'] as {
    defaultProjection?: { pixelsPerUnit?: number };
  } | undefined)?.defaultProjection;
  return { pixelsPerUnit: projection?.pixelsPerUnit as number, motionScale: bundle.rig.motionScale };
}

async function workspaceFromBundle(
  t: { after(fn: () => void): void },
  bundle: CharacterBundle,
): Promise<CharacterWorkspace> {
  const root = mkdtempSync(join(tmpdir(), 'pxs-vfx-events-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return CharacterWorkspace.create(root, bundleFiles(bundle));
}

function vfxSpec(bundle: CharacterBundle): MotionSpec {
  const action = bundle.actions.slash;
  assert.ok(action);
  const baseClip = bundle.clips[action.clipId];
  assert.ok(baseClip);
  return {
    ...slashFixture,
    actionId: 'slash',
    clipId: 'slash-motion',
    primarySocket: 'root',
    secondary: [],
    frameCount: baseClip.frames.length,
    frameMs: baseClip.frames[0].durationMs,
    vfx: {
      partId: 'vfx_slash',
      socket: 'vfx',
      strikeFrames: [2, 3],
      variants: ['f0', 'f1'],
    },
  };
}

function framesHash(frames: readonly CraftActionFrames['frames'][number][]): string {
  const hash = createHash('sha256');
  for (const frame of frames) {
    hash.update(`${String(frame.width)}x${String(frame.height)}:`);
    hash.update(frame.rgba);
  }
  return hash.digest('hex');
}

function vfxCount(frame: CraftActionFrames['frames'][number]): number {
  return frame.material.filter((material) => material === 'vfx').length;
}

function expectMotionInvalid(fn: () => unknown): void {
  assert.throws(fn, (error: unknown) => error instanceof BakeryError && error.code === MOTION_INPUT_INVALID);
}

function runtimeRun(bundle: CharacterBundle, actionId: string, totalMs: number, occurrences = 1) {
  const runtime = new Runtime({ bundle, seed: 7, fixedDtMs: 16 });
  const events: RuntimeEvent[] = [];
  const stepsPerOccurrence = Math.ceil(totalMs / 16) + 3;
  for (let occurrence = 0; occurrence < occurrences; occurrence += 1) {
    runtime.request({ kind: 'action', action: actionId });
    for (let index = 0; index < stepsPerOccurrence; index += 1) {
      const result = runtime.step(16);
      assert.equal(result.rejected.length, 0, 'runtime accepts the authored action intent');
      events.push(...runtime.drainEvents());
    }
  }
  return { events, eventHash: runtime.snapshot().eventHash };
}

function authoredCustom(events: readonly RuntimeEvent[]): RuntimeEvent[] {
  return events.filter((event) => event.source === 'authored' && event.type === 'custom_action');
}

function btRun(bundle: CharacterBundle, tree: BehaviorTreeSpec) {
  const runtime = new Runtime({ bundle, seed: 11, fixedDtMs: 16 });
  const runner = new BehaviorTreeRunner({ runtime, tree, seed: 11, fixedDtMs: 16, mode: 'strict' });
  const events: RuntimeEvent[] = [];
  const rejected: unknown[] = [];
  for (let tick = 1; tick <= 65; tick += 1) {
    const output = runner.tick({ tick, simTimeMs: tick * 16, sensors: {} });
    events.push(...output.events);
    rejected.push(...output.rejected);
    for (const record of output.trace) {
      if (record.kind === 'intent_rejected') rejected.push(record);
    }
  }
  return {
    events,
    rejected,
    eventHash: runtime.snapshot().eventHash,
    traceHash: runner.snapshot().traceHash,
    status: runner.snapshot().status,
  };
}

test('vfx.ts builds vfx-slot slashArc parts with tag visibility and strike-only pose frames', () => {
  for (const { tier } of TIERS) {
    const slashPart = buildVfxPart(tier, 'vfx_slash', ['f0', 'f1'], 'slash');
    assert.equal(slashPart.id, 'vfx_slash');
    assert.equal(slashPart.slot, 'vfx');
    assert.deepEqual(slashPart.visibility, { whenActionTags: ['slash'] });
    const payload = slashPart.representations['pxs-2d'] as Pxs2DRepresentation;
    const radius = Math.round(0.35 * tier);
    assert.deepEqual(payload.anchor, [radius, radius]);
    assert.deepEqual(Object.keys(payload.variants ?? {}), ['f0', 'f1']);
    for (let index = 0; index < 2; index += 1) {
      const arc = slashArc(tier, index, 2);
      assert.deepEqual(payload.variants?.[`f${String(index)}`]?.grid, arc.grid);
      assert.deepEqual(payload.symbols, arc.symbols);
    }

    const dashPart = buildVfxPart(tier, 'vfx_dash', ['f0', 'f1'], 'dash');
    assert.deepEqual(dashPart.visibility, { whenActionTags: ['dash'] });

    const transforms = [0, 1, 2, 3, 4].map((frame) => vfxFrameTransform(frame, [2, 3], ['f0', 'f1']));
    assert.deepEqual(transforms, [
      { hidden: true },
      { hidden: true },
      { pose: 'f0' },
      { pose: 'f1' },
      { hidden: true },
    ]);
    for (const transform of transforms) {
      assert.equal('pose' in transform && 'hidden' in transform, false, 'pose and hidden are mutually exclusive');
    }
  }
  expectMotionInvalid(() => buildVfxPart(48, 'vfx_slash', [], 'slash'));
  expectMotionInvalid(() => buildVfxPart(48, 'vfx_slash', ['f0'], 'other' as 'slash'));
  expectMotionInvalid(() => slashArc(64 as 48, 4, 2));
});

test('slash VFX renders on strike frames, clears elsewhere and passes craft gates deterministically across tiers', async (t) => {
  for (const { tier, ppu } of TIERS) {
    const files = await loadTemplate(tier);
    const baseBundle = templateBundle(`pro-vanguard-${String(tier)}`, files);
    ensureSlashAction(baseBundle);
    const workspace = await workspaceFromBundle(t, baseBundle);
    const initial = workspace.readBundle();
    const action = initial.actions.slash;
    assert.ok(action);
    const baseClip = initial.clips[action.clipId];
    assert.ok(baseClip);
    const spec = vfxSpec(initial);
    const patch = composeProceduralMotion(spec, { pixelsPerUnit: ppu, motionScale: initial.rig.motionScale });
    assert.deepEqual(composeProceduralMotion(spec, { pixelsPerUnit: ppu, motionScale: initial.rig.motionScale }), patch);
    const applied = await workspace.patchComposeMotion('slash', patch);
    assert.equal(applied.revision, 2);
    const bundle = workspace.readBundle();
    assert.equal(validateBundle(bundle, 'strict').ok, true, JSON.stringify(validateBundle(bundle, 'strict').issues.slice(0, 4)));

    const storedClip = bundle.clips['slash-motion'];
    assert.ok(storedClip);
    assert.equal(storedClip.frames.length, baseClip.frames.length);
    assert.deepEqual(bundle.actions.slash.clipRules, [{ clipId: 'slash-motion' }]);
    assert.equal(bundle.equipment.vfx, 'vfx_slash');
    assert.equal(bundle.parts.vfx_slash.slot, 'vfx');
    assert.deepEqual(bundle.parts.vfx_slash.visibility, { whenActionTags: ['slash'] });
    const payload = bundle.parts.vfx_slash.representations['pxs-2d'] as Pxs2DRepresentation;
    assert.deepEqual(Object.keys(payload.variants ?? {}), ['f0', 'f1']);

    for (const [index, baseFrame] of baseClip.frames.entries()) {
      const merged = storedClip.frames[index];
      assert.ok(merged);
      for (const [socket, baseTransform] of Object.entries(baseFrame.sockets)) {
        if (socket === 'vfx') continue;
        const mergedTransform = merged.sockets[socket];
        assert.ok(mergedTransform, `${tier} frame ${String(index)} keeps socket ${socket}`);
        for (const [channel, value] of Object.entries(baseTransform)) {
          if (channel === 'translate') continue;
          assert.deepEqual(
            mergedTransform[channel as keyof typeof mergedTransform],
            value,
            `${tier} frame ${String(index)} preserves ${socket}.${channel}`,
          );
        }
      }
      const vfxTransform = merged.sockets.vfx;
      if (index === 2 || index === 3) {
        assert.deepEqual(vfxTransform, { pose: `f${String(index - 2)}` });
      } else {
        assert.deepEqual(vfxTransform, { hidden: true });
      }
    }

    const compiled = craftFramesFromBundle(bundle, { actions: ['slash'] });
    assert.equal(compiled.length, 1);
    const frames = compiled[0]?.frames ?? [];
    assert.equal(frames.length, baseClip.frames.length);
    const compiledAgain = craftFramesFromBundle(bundle, { actions: ['slash'] });
    assert.equal(framesHash(frames), framesHash(compiledAgain[0]?.frames ?? []), `${tier} compiled hash is deterministic`);
    assert.equal(canonicalStringify(compiled), canonicalStringify(compiledAgain));

    const audit = auditCraft(frames);
    assert.equal(audit.passed, true, `${tier} craft gates: ${JSON.stringify(audit.failures.slice(0, 3))}`);
    assert.deepEqual(audit.failures, []);
    for (const frame of audit.frames) {
      assert.equal(frame.gates.outer2px, 'pass');
      assert.equal(frame.gates.lCorner, 'pass');
      assert.equal(frame.gates.orphanColor, 'pass');
      assert.equal(frame.gates.flatBlob, 'pass');
      assert.equal(frame.gates.shadesPerPrimary, 'pass');
    }
    assert.equal(audit.sequence.gate, 'pass');

    const untagged = structuredClone(bundle);
    const slash = untagged.actions.slash;
    assert.ok(slash);
    slash.tags = ['strike'];
    const hiddenFrames = craftFramesFromBundle(untagged, { actions: ['slash'] })[0]?.frames ?? [];
    assert.equal(hiddenFrames.length, frames.length);
    for (let index = 0; index < frames.length; index += 1) {
      const renderedVfx = vfxCount(frames[index] as CraftActionFrames['frames'][number]);
      const hiddenVfx = vfxCount(hiddenFrames[index] as CraftActionFrames['frames'][number]);
      if (index === 2 || index === 3) {
        assert.ok(renderedVfx > hiddenVfx, `${tier} strike frame ${String(index)} renders VFX pixels`);
      } else {
        assert.equal(renderedVfx, hiddenVfx, `${tier} frame ${String(index)} hides VFX`);
      }
    }
  }
});

test('concept import preserves a 1-px vfx highlight as a protected orphan', () => {
  const size = 96;
  const scale = 2;
  const rgba = new Uint8Array(size * size * 4);
  const bodyA = [100, 100, 100, 255];
  const bodyB = [140, 140, 140, 255];
  const highlight = [240, 240, 240, 255];
  for (let y = 0; y < 48; y += 1) {
    for (let x = 0; x < 48; x += 1) {
      const color = x === 24 && y === 24 ? highlight : (x + y) % 2 === 0 ? bodyA : bodyB;
      for (let dy = 0; dy < scale; dy += 1) {
        for (let dx = 0; dx < scale; dx += 1) {
          const offset = ((y * scale + dy) * size + (x * scale + dx)) * 4;
          rgba.set(color, offset);
        }
      }
    }
  }
  const imported = importConceptPng(
    { width: size, height: size, rgba },
    {
      targetSize: 48,
      allowedSlots: ['torso', 'vfx'],
      slotCenters: { torso: [120, 120, 120, 255], vfx: [240, 240, 240, 255] },
      colorMode: 'palette',
      spurPolicy: 'keep',
    },
  );
  assert.equal(imported.report.detectedPitch, 2);
  assert.equal(imported.report.orphanProtected, 1);
  assert.equal(imported.report.orphanSmoothed, 0);
  assert.equal(imported.report.slotPixelCounts.vfx, 1);
  const center = imported.grid[24]?.[24];
  assert.ok(center);
  assert.equal(imported.symbols[center]?.slot, 'vfx');
});

test('workspace motion operations merge pose sockets and refuse invalid updates', async (t) => {
  const files = await loadTemplate(72);
  const baseBundle = templateBundle('pro-vanguard-72', files);
  const workspace = await workspaceFromBundle(t, baseBundle);
  const initial = workspace.readBundle();
  const baseClip = initial.clips.slash;
  assert.ok(baseClip);
  const patch = composeProceduralMotion(slashFixture, rigOf(initial));

  const events = await workspace.patchActionEvents('slash', patch.events);
  assert.equal(events.revision, 2);
  assert.deepEqual(workspace.readBundle().actions.slash.events, patch.events);
  await assert.rejects(
    () => workspace.patchActionEvents('missing', patch.events),
    (error: unknown) => error instanceof Error && 'code' in error && error.code === 'PATCH_SHAPE',
  );
  assert.equal(workspace.revision, 2);

  await assert.rejects(
    () => workspace.patchClipRules('slash', [{ clipId: 'missing' }]),
    (error: unknown) => error instanceof Error && 'code' in error && error.code === 'CLIP_MISSING',
  );
  assert.equal(workspace.revision, 2);
  const rules = await workspace.patchClipRules('slash', [{ clipId: 'slash' }]);
  assert.equal(rules.revision, 3);
  assert.deepEqual(workspace.readBundle().actions.slash.clipRules, [{ clipId: 'slash' }]);

  const replaced = await workspace.patchClip('slash', { op: 'replace_frames', frames: patch.clip.frames });
  assert.equal(replaced.revision, 4);
  const mergedClip = workspace.readBundle().clips.slash;
  assert.ok(mergedClip);
  for (const [index, baseFrame] of baseClip.frames.entries()) {
    const merged = mergedClip.frames[index];
    assert.ok(merged);
    for (const [socket, baseTransform] of Object.entries(baseFrame.sockets)) {
      if (socket === 'vfx') continue;
      const mergedTransform = merged.sockets[socket];
      assert.ok(mergedTransform);
      for (const [channel, value] of Object.entries(baseTransform)) {
        if (channel === 'translate') continue;
        assert.deepEqual(mergedTransform[channel as keyof typeof mergedTransform], value);
      }
    }
    if (index === 2 || index === 3) {
      assert.deepEqual(merged.sockets.vfx, { pose: `f${String(index - 2)}` });
    } else {
      assert.deepEqual(merged.sockets.vfx, { hidden: true });
    }
  }
  await assert.rejects(
    () => workspace.patchClip('slash', { op: 'replace_frames', frames: [] }),
    (error: unknown) => error instanceof Error && 'code' in error && error.code === 'PATCH_SHAPE',
  );
  assert.equal(workspace.revision, 4);
});

test('hitstop and shake events drain once per action occurrence with stable order and deterministic hashes', async (t) => {
  for (const { tier, ppu } of TIERS) {
    const files = await loadTemplate(tier);
    const baseBundle = templateBundle(`pro-vanguard-${String(tier)}`, files);
    const workspace = await workspaceFromBundle(t, baseBundle);
    const initial = workspace.readBundle();
    const attackClip = initial.clips[initial.actions.attack.clipId];
    assert.ok(attackClip);
    const spec: MotionSpec = {
      ...attackFixture,
      frameCount: attackClip.frames.length,
      frameMs: 100,
      events: attackFixture.events,
    };
    const patch = composeProceduralMotion(spec, { pixelsPerUnit: ppu, motionScale: initial.rig.motionScale });
    assert.deepEqual(patch.events, [
      { id: 'hitstop-attack', atMs: 200, type: 'custom_action', payload: { kind: 'hitstop', durationMs: 60, scale: 0 } },
      { id: 'shake-attack', atMs: 200, type: 'custom_action', payload: { kind: 'camera_shake', durationMs: 160, amplitude: 0.25, frequencyHz: 30 } },
    ]);
    await workspace.patchComposeMotion('attack', patch);
    const bundle = workspace.readBundle();
    assert.deepEqual(bundle.actions.attack.events, patch.events);

    const totalMs = attackClip.frames.length * 100;
    const first = runtimeRun(bundle, 'attack', totalMs, 1);
    const second = runtimeRun(bundle, 'attack', totalMs, 1);
    const firstAuthored = authoredCustom(first.events);
    assert.deepEqual(firstAuthored.map((event) => event.eventId), ['hitstop-attack', 'shake-attack']);
    assert.deepEqual(firstAuthored.map((event) => event.type), ['custom_action', 'custom_action']);
    assert.deepEqual(firstAuthored.map((event) => event.payload), patch.events.map((event) => event.payload));
    assert.deepEqual(firstAuthored.map((event) => event.elapsedMs), [200, 200]);
    assert.equal(new Set(firstAuthored.map((event) => event.instance)).size, 1);
    for (let index = 1; index < first.events.length; index += 1) {
      assert.ok((first.events[index]?.ordinal ?? 0) > (first.events[index - 1]?.ordinal ?? 0), 'ordinals increase');
    }
    assert.deepEqual(first.events, second.events);
    assert.equal(first.eventHash, second.eventHash);
    assert.equal(canonicalHash(firstAuthored), canonicalHash(authoredCustom(second.events)));
    assert.equal(first.eventHash, runtimeRun(bundle, 'attack', totalMs, 1).eventHash);

    const twice = runtimeRun(bundle, 'attack', totalMs, 2);
    const twiceAuthored = authoredCustom(twice.events);
    assert.equal(twiceAuthored.length, 4, `${tier} two occurrences emit one hitstop and one shake each`);
    const byInstance = new Map<number, string[]>();
    for (const event of twiceAuthored) {
      const ids = byInstance.get(event.instance) ?? [];
      ids.push(event.eventId as string);
      byInstance.set(event.instance, ids);
    }
    assert.equal(byInstance.size, 2);
    for (const ids of byInstance.values()) assert.deepEqual(ids, ['hitstop-attack', 'shake-attack']);
    assert.deepEqual(twiceAuthored.map((event) => event.payload), [...patch.events, ...patch.events].map((event) => event.payload));
  }
});

test('BehaviorTreeRunner drains one ordered hitstop/shake pair per action occurrence deterministically', async (t) => {
  const files = await loadTemplate(72);
  const baseBundle = templateBundle('pro-vanguard-72', files);
  const workspace = await workspaceFromBundle(t, baseBundle);
  const initial = workspace.readBundle();
  const attackClip = initial.clips[initial.actions.attack.clipId];
  assert.ok(attackClip);
  const spec: MotionSpec = { ...attackFixture, frameCount: attackClip.frames.length, frameMs: 100, events: attackFixture.events };
  const patch = composeProceduralMotion(spec, rigOf(initial));
  await workspace.patchComposeMotion('attack', patch);
  const bundle = workspace.readBundle();

  const tree: BehaviorTreeSpec = {
    schema: 'pxs-gen/bt/1',
    id: 'motion.events.bt',
    root: {
      id: 'root.sequence',
      type: 'sequence',
      children: [
        { id: 'action.first', type: 'play_action', params: { action: 'attack' }, waitForCompletion: true },
        { id: 'action.second', type: 'play_action', params: { action: 'attack' }, waitForCompletion: true },
      ],
    },
  };
  assert.equal(validateBehaviorTree(tree, bundle, { mode: 'strict' }).ok, true);

  const first = btRun(bundle, tree);
  const second = btRun(bundle, tree);
  assert.deepEqual(first.rejected, []);
  assert.equal(first.status, 'SUCCESS');
  const authored = authoredCustom(first.events);
  assert.equal(authored.length, 4, 'two action occurrences emit two ordered pairs');
  const byInstance = new Map<number, RuntimeEvent[]>();
  for (const event of authored) {
    const list = byInstance.get(event.instance) ?? [];
    list.push(event);
    byInstance.set(event.instance, list);
  }
  assert.equal(byInstance.size, 2);
  for (const events of byInstance.values()) {
    assert.deepEqual(events.map((event) => event.eventId), ['hitstop-attack', 'shake-attack']);
    assert.deepEqual(events.map((event) => event.payload), patch.events.map((event) => event.payload));
    assert.deepEqual(events.map((event) => event.elapsedMs), [200, 200]);
  }
  for (let index = 1; index < first.events.length; index += 1) {
    assert.ok((first.events[index]?.ordinal ?? 0) > (first.events[index - 1]?.ordinal ?? 0));
  }
  assert.deepEqual(first.events, second.events);
  assert.equal(first.eventHash, second.eventHash);
  assert.equal(first.traceHash, second.traceHash);
  assert.equal(canonicalHash(authored), canonicalHash(authoredCustom(second.events)));
});

test('patch_compose_motion surfaces TIME_OFFSET_CHANGED when composed durations move events and volumes', async (t) => {
  const files = await loadTemplate(72);
  const baseBundle = templateBundle('pro-vanguard-72', files);
  const workspace = await workspaceFromBundle(t, baseBundle);
  const initial = workspace.readBundle();
  const baseClip = initial.clips[initial.actions.attack.clipId];
  assert.ok(baseClip);
  assert.deepEqual(baseClip.frames.map((frame) => frame.durationMs), [80, 80, 80, 80, 80]);
  const patch = composeProceduralMotion(attackFixture, rigOf(initial));
  assert.equal(patch.clip.frames.length, 4);
  assert.deepEqual(patch.clip.frames.map((frame) => frame.durationMs), [100, 100, 100, 100]);

  const applied = await workspace.patchComposeMotion('attack', patch);
  assert.equal(applied.revision, 2);
  const warnings = applied.warnings as Array<{
    code: string; actionId: string; clipId: string; target: string; id: string; frameIndex: number; atMs: number; deltaMs: number;
  }>;
  assert.deepEqual(warnings, [
    { code: 'TIME_OFFSET_CHANGED', actionId: 'attack', clipId: 'attack-motion', target: 'event', id: 'hitstop-attack', frameIndex: 2, atMs: 200, deltaMs: 40 },
    { code: 'TIME_OFFSET_CHANGED', actionId: 'attack', clipId: 'attack-motion', target: 'event', id: 'shake-attack', frameIndex: 2, atMs: 200, deltaMs: 40 },
    // attack-hitbox stays authored at 80..230ms while frame 1 now starts at 100ms (+20) and frame 2 at 200ms (+40).
    { code: 'TIME_OFFSET_CHANGED', actionId: 'attack', clipId: 'attack-motion', target: 'volume', id: 'attack-hitbox', frameIndex: 1, atMs: 80, deltaMs: 20 },
    { code: 'TIME_OFFSET_CHANGED', actionId: 'attack', clipId: 'attack-motion', target: 'volume', id: 'attack-hitbox', frameIndex: 2, atMs: 230, deltaMs: 40 },
  ]);
  const bundle = workspace.readBundle();
  assert.deepEqual(bundle.clips['attack-motion']?.frames.map((frame) => frame.durationMs), [100, 100, 100, 100]);
  assert.deepEqual(bundle.actions.attack.volumes, initial.actions.attack.volumes, 'volume times are not rewritten by compose');
  assert.deepEqual(bundle.actions.attack.events?.map((event) => event.atMs), [200, 200]);
});

test('re-compose drops stale motion state and compose refuses foreign id collisions', async (t) => {
  const files = await loadTemplate(72);
  const baseBundle = templateBundle('pro-vanguard-72', files);
  const workspace = await workspaceFromBundle(t, baseBundle);
  const initial = workspace.readBundle();
  const rig = rigOf(initial);

  const foreignClipPatch = composeProceduralMotion({ ...slashFixture, clipId: 'idle' }, rig);
  await assert.rejects(
    () => workspace.patchComposeMotion('slash', foreignClipPatch),
    (error: unknown) => error instanceof Error && 'code' in error && error.code === 'PATCH_SHAPE',
  );
  assert.equal(workspace.revision, 1);
  assert.deepEqual(workspace.readBundle(), initial, 'a refused clip collision leaves the workspace unchanged');

  const foreignPartPatch = composeProceduralMotion(
    { ...slashFixture, vfx: { ...slashFixture.vfx!, partId: 'vfx' } },
    rig,
  );
  await assert.rejects(
    () => workspace.patchComposeMotion('slash', foreignPartPatch),
    (error: unknown) => error instanceof Error && 'code' in error && error.code === 'PATCH_SHAPE',
  );
  assert.equal(workspace.revision, 1);
  assert.equal(workspace.readBundle().parts.vfx.name, initial.parts.vfx.name, 'existing template part is untouched');

  const patch = composeProceduralMotion(slashFixture, rig);
  const first = await workspace.patchComposeMotion('slash', patch);
  assert.equal(first.revision, 2);
  const composed = workspace.readBundle();
  assert.equal(composed.equipment.vfx, 'vfx_slash');
  assert.equal(composed.clips['slash-motion']?.frames[2]?.sockets.vfx?.pose, 'f0');
  assert.ok(composed.clips['slash-motion']?.frames[2]?.sockets.cape?.translate);

  const { vfx: _dropped, ...slashWithoutVfx } = slashFixture;
  const reduced: MotionSpec = { ...slashWithoutVfx, secondary: [], events: [] };
  const reducedPatch = composeProceduralMotion(reduced, rig);
  const second = await workspace.patchComposeMotion('slash', reducedPatch);
  assert.equal(second.revision, 3);
  const bundle = workspace.readBundle();
  assert.equal(bundle.parts.vfx_slash, undefined, 'stale generated VFX part is removed');
  assert.equal(bundle.equipment.vfx, 'vfx', 'equipment falls back to the slot base part');
  const clip = bundle.clips['slash-motion'];
  assert.ok(clip);
  assert.deepEqual(clip.frames[2]?.sockets.vfx, initial.clips.slash?.frames[2]?.sockets.vfx, 'stale composed VFX pose reverts to the base clip pose');
  assert.equal(clip.frames[2]?.sockets.cape?.translate, undefined, 'stale secondary lag translate is cleared');
  assert.equal(clip.frames[2]?.sockets.hair?.translate, undefined);
  assert.ok(clip.frames[2]?.sockets.torso?.translate, 'primary motion remains composed');
  assert.equal(clip.frames[2]?.sockets.torso?.pose, initial.clips.slash?.frames[2]?.sockets.torso?.pose);
  assert.notEqual(clip.frames[2]?.sockets.vfx?.pose, 'f0');
  assert.deepEqual(bundle.actions.slash.events, [], 'stale composed events are cleared when recomposed with no events');
  assert.deepEqual(second.result, { actionId: 'slash', clipId: 'slash-motion', frameCount: 5, eventIds: [] });
  assert.equal(validateBundle(bundle, 'strict').ok, true, JSON.stringify(validateBundle(bundle, 'strict').issues.slice(0, 4)));

  const third = await workspace.patchComposeMotion('slash', patch);
  assert.equal(third.revision, 4);
  const recomposed = workspace.readBundle();
  assert.equal(recomposed.equipment.vfx, 'vfx_slash', 'owning the generated clip/part allows recompose');
  assert.equal(recomposed.parts.vfx_slash?.slot, 'vfx');
  assert.equal(recomposed.clips['slash-motion']?.frames[2]?.sockets.vfx?.pose, 'f0');
  assert.deepEqual(recomposed.actions.slash.events?.map((event) => event.id), ['hitstop-slash', 'shake-slash']);
  assert.equal(validateBundle(recomposed, 'strict').ok, true);
});
