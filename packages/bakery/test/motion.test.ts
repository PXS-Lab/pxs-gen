import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import type { CraftTier } from '@pxs-gen/craft';
import { compilePixelCharacter } from '@pxs-gen/pixel';
import { validateBundle } from '@pxs-gen/protocol';
import type { CharacterBundle, PartAsset, Pxs2DRepresentation, Pxs2DSymbolDef } from '@pxs-gen/protocol';
import { Runtime } from '@pxs-gen/runtime';
import type { RuntimeEvent } from '@pxs-gen/runtime';
import { readTemplate } from '@pxs-gen/workspace';

import {
  ARC_TABLE,
  BakeryError,
  MOTION_INPUT_INVALID,
  bakeCharacter,
  composeProceduralMotion,
  slashArc,
  validateBakeSpec,
  type BakeActionId,
  type BakeRigSpec,
  type MotionArc,
  type MotionPatch,
  type MotionSpec,
} from '../src/index.ts';

const attackFixture = JSON.parse(
  readFileSync(new URL('./fixtures/motion-attack.json', import.meta.url), 'utf8'),
) as MotionSpec;
const slashFixture = JSON.parse(
  readFileSync(new URL('./fixtures/motion-slash.json', import.meta.url), 'utf8'),
) as MotionSpec;
const rigFixture = JSON.parse(
  readFileSync(new URL('./fixtures/rig-vanguard.json', import.meta.url), 'utf8'),
) as BakeRigSpec;

const EXPECTED_ARCS: Readonly<Record<MotionArc, ReadonlyArray<readonly [number, number]>>> = {
  anticipate_strike_follow: [[0, 0], [-1, 1], [3, 0], [1, 0], [0, 0]],
  idle_breath: [[0, 0], [0, 0], [0, -1], [0, 0]],
  walk_cycle: [[0, 0], [1, -1], [0, 0], [-1, -1]],
  roll: [[-1, 0], [4, 0], [2, 0], [0, 0]],
  dash: [[-2, 1], [5, 0], [1, 0]],
};

interface TierInfo {
  readonly tier: CraftTier;
  readonly ppu: number;
  readonly attackFrames: number;
  readonly slashFrames: number | null;
}

const TIERS: readonly TierInfo[] = [
  { tier: 48, ppu: 40, attackFrames: 4, slashFrames: null },
  { tier: 72, ppu: 60, attackFrames: 5, slashFrames: 5 },
  { tier: 128, ppu: 108, attackFrames: 6, slashFrames: 6 },
  { tier: 256, ppu: 224, attackFrames: 6, slashFrames: 6 },
];

function phaseOffsets(arc: MotionArc, frameCount: number): ReadonlyArray<readonly [number, number]> {
  const phases = EXPECTED_ARCS[arc];
  let base: ReadonlyArray<readonly [number, number]> = phases;
  if (frameCount >= 6 && phases.length >= 4) {
    base = [...phases.slice(0, 3), phases[2], ...phases.slice(3)];
  }
  return Array.from({ length: frameCount }, (_, k) => base[Math.min(k, base.length - 1)]);
}

function motionUnit(tier: CraftTier, arc: MotionArc): number {
  return arc === 'idle_breath' || arc === 'walk_cycle' ? 1 : Math.max(1, Math.round(tier / 48));
}

function assertTranslate(actual: readonly number[] | undefined, dx: number, dy: number, u: number, ppu: number, motionScale = 1): void {
  assert.ok(actual, 'translate is present');
  const scale = motionScale * ppu;
  assert.equal(actual.length, 3);
  assert.ok(Math.abs(actual[0] - dx * u / scale) < 1e-12, `x ${String(actual[0])} != ${String(dx * u / scale)}`);
  assert.ok(Math.abs(actual[1] - dy * u / scale) < 1e-12, `y ${String(actual[1])} != ${String(dy * u / scale)}`);
  assert.equal(actual[2], 0);
}

function expectMotionInvalid(fn: () => unknown): void {
  assert.throws(
    fn,
    (error: unknown) => error instanceof BakeryError && (error.code as string) === MOTION_INPUT_INVALID,
  );
}

async function templateBundle(id: string): Promise<CharacterBundle> {
  const files = await readTemplate(id);
  const character = JSON.parse(files['character.json'] as string) as Record<string, unknown>;
  const parts: Record<string, PartAsset> = {};
  for (const [path, content] of Object.entries(files)) {
    const match = /^parts\/([^/]+)\.json$/.exec(path);
    if (match) parts[match[1] as string] = JSON.parse(content) as PartAsset;
  }
  return { ...character, parts } as unknown as CharacterBundle;
}

let bakedCache: Map<CraftTier, CharacterBundle> | undefined;
function bakedBundle(tier: CraftTier): CharacterBundle {
  bakedCache ??= new Map();
  const cached = bakedCache.get(tier);
  if (cached) return cached;
  const actions: readonly BakeActionId[] = ['idle', 'attack'];
  const result = bakeCharacter(validateBakeSpec({ ...rigFixture, tier, facing: '8dir', actions }));
  bakedCache.set(tier, result.bundle);
  return result.bundle;
}

function applyPatch(bundle: CharacterBundle, spec: MotionSpec, patch: MotionPatch): CharacterBundle {
  const next = structuredClone(bundle) as CharacterBundle;
  const action = next.actions[spec.actionId];
  assert.ok(action, `action "${spec.actionId}" exists`);
  const baseClip = next.clips[action.clipId];
  assert.ok(baseClip, `clip "${action.clipId}" exists`);
  const frames = patch.clip.frames.map((frame, index) => {
    const baseFrame = baseClip.frames[Math.min(index, baseClip.frames.length - 1)];
    assert.ok(baseFrame, `base frame ${String(index)} exists`);
    const sockets = structuredClone(baseFrame.sockets);
    for (const [socket, transform] of Object.entries(frame.sockets)) {
      sockets[socket] = { ...(sockets[socket] ?? {}), ...structuredClone(transform) };
    }
    return { durationMs: frame.durationMs, sockets };
  });
  next.clips[patch.clip.id] = { ...patch.clip, frames };
  action.clipRules = patch.clipRules.map((rule) => ({ ...rule }));
  if (patch.events.length > 0) action.events = patch.events.map((event) => structuredClone(event));
  if (patch.vfxPart) {
    next.parts[patch.vfxPart.id] = patch.vfxPart;
    if (next.rig.slots[patch.vfxPart.slot]) next.equipment[patch.vfxPart.slot] = patch.vfxPart.id;
  }
  return next;
}

function simulateAction(bundle: CharacterBundle, actionId: string, totalMs: number): RuntimeEvent[] {
  const runtime = new Runtime({ bundle, seed: 7, fixedDtMs: 16 });
  runtime.request({ kind: 'action', action: actionId });
  const events: RuntimeEvent[] = [];
  const steps = Math.ceil(totalMs / 16) + 4;
  for (let index = 0; index < steps; index += 1) {
    const result = runtime.step(16);
    assert.equal(result.rejected.length, 0, `no rejected intents at tick ${String(index)}`);
    events.push(...runtime.drainEvents());
  }
  return events;
}

function authoredEvents(events: readonly RuntimeEvent[]): RuntimeEvent[] {
  return events.filter((event) => event.source === 'authored' && event.type === 'custom_action');
}

function partsRepresentations(bundle: CharacterBundle): Record<string, unknown> {
  return Object.fromEntries(Object.entries(bundle.parts).map(([id, part]) => [id, part.representations]));
}

function frameDiffers(left: Uint8ClampedArray, right: Uint8ClampedArray): boolean {
  assert.equal(left.length, right.length);
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return true;
  }
  return false;
}

test('ARC_TABLE matches spec §3.6 phase values', () => {
  assert.deepEqual(Object.keys(ARC_TABLE).sort(), Object.keys(EXPECTED_ARCS).sort());
  for (const arc of Object.keys(EXPECTED_ARCS) as MotionArc[]) {
    assert.deepEqual(ARC_TABLE[arc].map((pair) => [...pair]), EXPECTED_ARCS[arc].map((pair) => [...pair]), arc);
  }
});

test('composeProceduralMotion emits integer arcs, secondary lag translates and event metadata', () => {
  const specSnapshot = JSON.stringify(attackFixture);
  const patch = composeProceduralMotion(attackFixture, { pixelsPerUnit: 40 });
  assert.equal(JSON.stringify(attackFixture), specSnapshot, 'input spec is not mutated');

  assert.equal(patch.clip.id, 'attack-motion');
  assert.equal(patch.clip.loop, false);
  assert.equal(patch.clip.frames.length, 4);
  assert.deepEqual(patch.clipRules, [{ clipId: 'attack-motion' }]);
  assert.deepEqual(patch.visibility, {});
  assert.equal(patch.vfxPart, undefined);

  const offsets = phaseOffsets('anticipate_strike_follow', 4);
  for (const [index, frame] of patch.clip.frames.entries()) {
    assert.equal(frame.durationMs, 100);
    const primary = offsets[index] as readonly [number, number];
    assertTranslate(frame.sockets['torso']?.translate, primary[0], primary[1], 1, 40);
    // cape lagFrames 1, sag [0, 0]: frame k follows arc(max(0, k - 1)).
    const capeSource = offsets[Math.max(0, index - 1)] as readonly [number, number];
    assertTranslate(frame.sockets['cape']?.translate, capeSource[0], capeSource[1], 1, 40);
    // hair lagFrames 2, sag [0, 1]: frame k follows arc(max(0, k - 2)) + sag.
    const hairSource = offsets[Math.max(0, index - 2)] as readonly [number, number];
    assertTranslate(frame.sockets['hair']?.translate, hairSource[0], hairSource[1] + 1, 1, 40);
  }
  assert.deepEqual(patch.clip.frames[1]?.sockets['cape']?.translate, patch.clip.frames[0]?.sockets['cape']?.translate);
  assert.notDeepEqual(patch.clip.frames[2]?.sockets['cape']?.translate, patch.clip.frames[1]?.sockets['cape']?.translate);
  assert.notDeepEqual(patch.clip.frames[3]?.sockets['cape']?.translate, patch.clip.frames[2]?.sockets['cape']?.translate);

  assert.equal(patch.events.length, 2);
  assert.deepEqual(patch.events, [
    {
      id: 'hitstop-attack',
      atMs: 200,
      type: 'custom_action',
      payload: { kind: 'hitstop', durationMs: 60, scale: 0 },
    },
    {
      id: 'shake-attack',
      atMs: 200,
      type: 'custom_action',
      payload: { kind: 'camera_shake', durationMs: 160, amplitude: 0.25, frequencyHz: 30 },
    },
  ]);

  const defaults = composeProceduralMotion(
    {
      ...attackFixture,
      events: [
        { id: 'hitstop-min', atFrame: 1, kind: 'hitstop', durationMs: 40 },
        { id: 'shake-min', atFrame: 3, kind: 'camera_shake', durationMs: 80 },
      ],
    },
    { pixelsPerUnit: 40 },
  );
  assert.deepEqual(defaults.events[0]?.payload, { kind: 'hitstop', durationMs: 40, scale: 0 });
  assert.deepEqual(defaults.events[1]?.payload, {
    kind: 'camera_shake',
    durationMs: 80,
    amplitude: 0.25,
    frequencyHz: 30,
  });

  const scaled = composeProceduralMotion(attackFixture, { pixelsPerUnit: 40, motionScale: 2 });
  const baseOffsets = phaseOffsets('anticipate_strike_follow', 4);
  const strike = baseOffsets[2] as readonly [number, number];
  assertTranslate(scaled.clip.frames[2]?.sockets['torso']?.translate, strike[0], strike[1], 1, 40, 2);

  const repeated = composeProceduralMotion(attackFixture, { pixelsPerUnit: 40 });
  assert.deepEqual(repeated, patch);
});

test('composeProceduralMotion refuses malformed specs and rigs with MOTION_INPUT_INVALID', () => {
  const ppu = { pixelsPerUnit: 40 };
  const cases: Array<[string, unknown, { pixelsPerUnit: number; motionScale?: number }?]> = [
    ['non-object', null],
    ['wrong schema', { ...attackFixture, schema: 'pxs-gen/motion-spec/2' }],
    ['unknown arc', { ...attackFixture, arc: 'swing' }],
    ['zero frameCount', { ...attackFixture, frameCount: 0 }],
    ['fractional frameCount', { ...attackFixture, frameCount: 2.5 }],
    ['zero frameMs', { ...attackFixture, frameMs: 0 }],
    ['empty actionId', { ...attackFixture, actionId: '' }],
    ['invalid actionId', { ...attackFixture, actionId: 'Attack' }],
    ['invalid clipId', { ...attackFixture, clipId: 'attack motion' }],
    ['missing primarySocket', { ...attackFixture, primarySocket: 3 }],
    ['bad lagFrames', { ...attackFixture, secondary: [{ socket: 'cape', lagFrames: 3, sag: [0, 0] }] }],
    ['bad sag', { ...attackFixture, secondary: [{ socket: 'cape', lagFrames: 1, sag: [0] }] }],
    ['secondary equals primary', { ...attackFixture, secondary: [{ socket: 'torso', lagFrames: 1, sag: [0, 0] }] }],
    ['duplicate secondary', { ...attackFixture, secondary: [
      { socket: 'cape', lagFrames: 1, sag: [0, 0] },
      { socket: 'cape', lagFrames: 2, sag: [0, 0] },
    ] }],
    ['event bad id', { ...attackFixture, events: [{ id: 'Hitstop', atFrame: 1, kind: 'hitstop', durationMs: 60 }] }],
    ['duplicate event id', { ...attackFixture, events: [
      { id: 'hit', atFrame: 1, kind: 'hitstop', durationMs: 60 },
      { id: 'hit', atFrame: 2, kind: 'camera_shake', durationMs: 60 },
    ] }],
    ['event bad kind', { ...attackFixture, events: [{ id: 'hit', atFrame: 1, kind: 'flash', durationMs: 60 }] }],
    ['event out of range', { ...attackFixture, events: [{ id: 'hit', atFrame: 4, kind: 'hitstop', durationMs: 60 }] }],
    ['event negative frame', { ...attackFixture, events: [{ id: 'hit', atFrame: -1, kind: 'hitstop', durationMs: 60 }] }],
    ['event zero duration', { ...attackFixture, events: [{ id: 'hit', atFrame: 1, kind: 'hitstop', durationMs: 0 }] }],
    ['vfx bad partId', { ...slashFixture, vfx: { ...slashFixture.vfx, partId: '' } }],
    ['vfx empty strikes', { ...slashFixture, vfx: { ...slashFixture.vfx, strikeFrames: [] } }],
    ['vfx strike out of range', { ...slashFixture, vfx: { ...slashFixture.vfx, strikeFrames: [2, 5] } }],
    ['vfx unsorted strikes', { ...slashFixture, vfx: { ...slashFixture.vfx, strikeFrames: [3, 2] } }],
    ['vfx duplicate strikes', { ...slashFixture, vfx: { ...slashFixture.vfx, strikeFrames: [2, 2] } }],
    ['vfx too few variants', { ...slashFixture, vfx: { ...slashFixture.vfx, variants: ['f0'] } }],
    ['vfx variant names', { ...slashFixture, vfx: { ...slashFixture.vfx, variants: ['g0', 'f1'] } }],
    ['vfx socket collision', { ...slashFixture, vfx: { ...slashFixture.vfx, socket: 'torso' } }],
    ['vfx unsupported action', { ...slashFixture, actionId: 'attack', clipId: 'attack-motion' }],
    ['vfx unsupported roll arc', { ...slashFixture, actionId: 'roll', arc: 'roll', clipId: 'roll-motion' }],
    ['bad ppu', attackFixture, { pixelsPerUnit: 0 }],
    ['bad motionScale', attackFixture, { pixelsPerUnit: 40, motionScale: 0 }],
  ];
  for (const [label, spec, rig] of cases) {
    expectMotionInvalid(() => composeProceduralMotion(spec as MotionSpec, rig ?? ppu));
  }
});

test('composeProceduralMotion tags VFX visibility from the supported action slug', () => {
  const patch = composeProceduralMotion(
    { ...slashFixture, actionId: 'dash', clipId: 'dash-motion', events: [] },
    { pixelsPerUnit: 40 },
  );
  assert.deepEqual(patch.visibility, { vfx_slash: { whenActionTags: ['dash'] } });
  assert.deepEqual(patch.vfxPart?.visibility, { whenActionTags: ['dash'] });
});

test('slashArc draws deterministic quarter-arc grids across tiers', () => {
  for (const { tier } of TIERS) {
    const radius = Math.round(0.35 * tier);
    const variantCount = 4;
    const hasHighlight = tier === 128 || tier === 256;
    for (let variantIndex = 0; variantIndex < variantCount; variantIndex += 1) {
      const arc = slashArc(tier, variantIndex, variantCount);
      assert.ok(arc.grid.length > 0);
      const width = arc.grid[0]?.length ?? 0;
      for (const row of arc.grid) assert.equal(row.length, width);
      assert.ok(arc.symbols['='], `${tier} has body symbol`);
      assert.deepEqual(arc.symbols['=']?.slot, 'vfx');
      assert.deepEqual(arc.symbols['=']?.rgba, [190, 235, 255, 255]);
      if (hasHighlight) {
        assert.ok(arc.symbols['^'], `${tier} has highlight symbol`);
        assert.deepEqual(arc.symbols['^']?.slot, 'vfx');
      } else {
        assert.equal(arc.symbols['^'], undefined);
      }
      const center = (arc.grid.length - 1) / 2;
      assert.equal(center, radius);
      const a0 = (variantIndex * Math.PI / 2) / variantCount;
      const a1 = ((variantIndex + 1) * Math.PI / 2) / variantCount;
      let occupied = 0;
      let highlights = 0;
      for (const [row, line] of arc.grid.entries()) {
        for (const [col, ch] of [...line].entries()) {
          if (ch === '.') continue;
          occupied += 1;
          assert.ok(ch === '=' || ch === '^', `unexpected symbol "${ch}"`);
          const dx = col - radius;
          const dy = radius - row;
          assert.ok(dx >= 0 && dy >= 0, 'quarter arc stays in the first quadrant');
          const dist = Math.hypot(dx, dy);
          assert.ok(dist <= radius + 1e-9 && dist > radius - 2 - 1e-9, `radial band ${String(dist)} vs ${String(radius)}`);
          const angle = Math.atan2(dy, dx);
          assert.ok(angle >= a0 - 1e-9 && angle <= a1 + 1e-9, `angle ${String(angle)} within [${String(a0)}, ${String(a1)}]`);
          if (ch === '^') {
            highlights += 1;
            assert.ok(hasHighlight, 'no highlight cell below 128');
            const leadingDistance = dist * Math.sin(Math.max(0, a1 - angle));
            assert.ok(leadingDistance <= 1.0001, `highlight within 1px of leading edge: ${String(leadingDistance)}`);
          }
        }
      }
      assert.ok(occupied > 0, `${tier} variant ${String(variantIndex)} draws cells`);
      if (hasHighlight) assert.ok(highlights > 0, `${tier} draws highlight leading edge`);
      else assert.equal(highlights, 0);
      const again = slashArc(tier, variantIndex, variantCount);
      assert.deepEqual(again, arc, 'repeat is byte-identical');
    }
  }
  expectMotionInvalid(() => slashArc(64 as CraftTier, 0, 4));
  expectMotionInvalid(() => slashArc(48, -1, 4));
  expectMotionInvalid(() => slashArc(48, 4, 4));
  expectMotionInvalid(() => slashArc(48, 0, 0));
  expectMotionInvalid(() => slashArc(48, 0.5, 4));
});

test('flagship template clips compose across 48/72/128/256 with poses intact and strict simulation', async () => {
  for (const info of TIERS) {
    const { tier, ppu } = info;
    const bundle = await templateBundle(`pro-vanguard-${tier}`);
    const rig = { pixelsPerUnit: ppu, motionScale: bundle.rig.motionScale };
    const u = motionUnit(tier, 'anticipate_strike_follow');

    const attackSpec: MotionSpec = { ...attackFixture, frameCount: info.attackFrames, frameMs: 100 };
    const attackPatch = composeProceduralMotion(attackSpec, rig);
    assert.deepEqual(composeProceduralMotion(attackSpec, rig), attackPatch, 'deterministic repeat');
    assert.equal(attackPatch.clip.frames.length, info.attackFrames);
    const offsets = phaseOffsets('anticipate_strike_follow', info.attackFrames);
    const deltas = new Set<string>();
    for (const [index, frame] of attackPatch.clip.frames.entries()) {
      const primary = offsets[index] as readonly [number, number];
      assertTranslate(frame.sockets['torso']?.translate, primary[0], primary[1], u, ppu);
      deltas.add(JSON.stringify(frame.sockets['torso']?.translate));
    }
    assert.ok(deltas.size > 1, 'primary arc is non-static across frames');

    const baseParts = JSON.stringify(bundle.parts);
    const applied = applyPatch(bundle, attackSpec, attackPatch);
    assert.equal(JSON.stringify(applied.parts), baseParts, 'pose variants and vox-3d frames are untouched');

    const strict = validateBundle(applied, 'strict');
    assert.equal(strict.ok, true, JSON.stringify(strict.issues.slice(0, 4)));

    const basePixel = compilePixelCharacter(bundle);
    const composedPixel = compilePixelCharacter(applied);
    const frames = composedPixel.frames['attack'];
    assert.ok(frames, 'attack compiles');
    assert.equal(frames.length, info.attackFrames);
    const composedFrames = composedPixel.frames['attack'] as NonNullable<typeof frames>;
    let moved = false;
    for (let index = 1; index < composedFrames.length; index += 1) {
      if (frameDiffers(composedFrames[index]!.rgba, composedFrames[index - 1]!.rgba)) moved = true;
    }
    assert.ok(moved, `${tier} frame deltas are non-static`);
    const baseFrames = basePixel.frames['attack'] as NonNullable<typeof basePixel.frames['attack']>;
    assert.ok(
      composedFrames.some((frame, index) => baseFrames[index] !== undefined && frameDiffers(frame.rgba, baseFrames[index]!.rgba)),
      `${tier} motion changes rendered pixels`,
    );

    const events = authoredEvents(simulateAction(applied, 'attack', info.attackFrames * 100));
    assert.deepEqual(events.map((event) => event.eventId), attackPatch.events.map((event) => event.id));
    assert.deepEqual(events.map((event) => event.payload), attackPatch.events.map((event) => event.payload));
    for (const event of events) assert.equal(event.elapsedMs, 200);
    assert.deepEqual(attackPatch.events.map((event) => event.atMs), [200, 200]);

    if (info.slashFrames === null) continue;
    const slashSpec: MotionSpec = {
      ...slashFixture,
      frameCount: info.slashFrames,
      frameMs: Math.floor(480 / info.slashFrames),
    };
    const slashPatch = composeProceduralMotion(slashSpec, rig);
    assert.deepEqual(slashPatch.visibility, { vfx_slash: { whenActionTags: ['slash'] } });
    assert.ok(slashPatch.vfxPart, 'composed VFX part exists');
    assert.equal(slashPatch.vfxPart.slot, 'vfx');
    const payload = slashPatch.vfxPart.representations['pxs-2d'] as Pxs2DRepresentation;
    assert.deepEqual(Object.keys(payload.variants ?? {}), ['f0', 'f1']);
    for (let variantIndex = 0; variantIndex < 2; variantIndex += 1) {
      const arc = slashArc(tier, variantIndex, 2);
      assert.deepEqual(payload.variants?.[`f${variantIndex}`]?.grid, arc.grid);
      assert.deepEqual(payload.symbols, arc.symbols);
    }
    for (const [index, frame] of slashPatch.clip.frames.entries()) {
      const transform = frame.sockets['vfx'];
      if (slashSpec.vfx?.strikeFrames.includes(index)) {
        const strikeOrder = slashSpec.vfx.strikeFrames.indexOf(index);
        assert.deepEqual(transform, { pose: `f${strikeOrder}` });
      } else {
        assert.deepEqual(transform, { hidden: true });
      }
    }
    const originalParts = Object.fromEntries(
      Object.entries(bundle.parts).filter(([id]) => id !== 'vfx_slash'),
    );
    const slashApplied = applyPatch(bundle, slashSpec, slashPatch);
    assert.equal(slashApplied.equipment['vfx'], 'vfx_slash');
    const remainingParts = Object.fromEntries(
      Object.entries(slashApplied.parts).filter(([id]) => id !== 'vfx_slash'),
    );
    assert.equal(JSON.stringify(remainingParts), JSON.stringify(originalParts), 'existing pose/vox-3d data is untouched');
    const slashStrict = validateBundle(slashApplied, 'strict');
    assert.equal(slashStrict.ok, true, JSON.stringify(slashStrict.issues.slice(0, 4)));
    const slashPixel = compilePixelCharacter(slashApplied);
    assert.equal(slashPixel.frames['slash']?.length, info.slashFrames);
    const slashEvents = authoredEvents(simulateAction(slashApplied, 'slash', 520));
    assert.deepEqual(slashEvents.map((event) => event.eventId), slashPatch.events.map((event) => event.id));
  }
});

test('baked multi-pose rig clips compose across 48/72/128/256 preserving pose variants and vox-3d', () => {
  for (const info of TIERS) {
    const { tier, ppu } = info;
    const bundle = bakedBundle(tier);
    const action = bundle.actions['attack'];
    assert.ok(action, 'baked attack action exists');
    const baseClip = bundle.clips[action.clipId];
    assert.ok(baseClip, 'baked attack clip exists');
    const motionSpec: MotionSpec = { ...attackFixture, frameCount: baseClip.frames.length, frameMs: 80 };
    const rig = { pixelsPerUnit: ppu, motionScale: bundle.rig.motionScale };
    const patch = composeProceduralMotion(motionSpec, rig);
    assert.deepEqual(composeProceduralMotion(motionSpec, rig), patch, 'deterministic repeat');
    const u = motionUnit(tier, 'anticipate_strike_follow');
    const offsets = phaseOffsets('anticipate_strike_follow', baseClip.frames.length);
    for (const [index, frame] of patch.clip.frames.entries()) {
      const primary = offsets[index] as readonly [number, number];
      assertTranslate(frame.sockets['torso']?.translate, primary[0], primary[1], u, ppu);
    }

    const before = partsRepresentations(bundle);
    const beforeVoxKeys = Object.fromEntries(
      Object.entries(bundle.parts).map(([id, part]) => [id, Object.keys(part.representations).filter((key) => key.startsWith('vox-3d@')).sort()]),
    );
    const beforeVariants = Object.fromEntries(
      Object.entries(bundle.parts).map(([id, part]) => {
        const payload = part.representations['pxs-2d'] as Pxs2DRepresentation | undefined;
        return [id, JSON.stringify(payload?.variants ?? {})];
      }),
    );
    const applied = applyPatch(bundle, motionSpec, patch);
    assert.deepEqual(partsRepresentations(applied), before, 'part representations are unchanged');
    for (const [id, part] of Object.entries(applied.parts)) {
      const voxKeys = Object.keys(part.representations).filter((key) => key.startsWith('vox-3d@')).sort();
      assert.deepEqual(voxKeys, beforeVoxKeys[id], `${id} vox-3d frame keys unchanged`);
      const payload = part.representations['pxs-2d'] as Pxs2DRepresentation | undefined;
      assert.equal(JSON.stringify(payload?.variants ?? {}), beforeVariants[id], `${id} pose variants unchanged`);
    }

    const strict = validateBundle(applied, 'strict');
    assert.equal(strict.ok, true, JSON.stringify(strict.issues.slice(0, 4)));
    const basePixel = compilePixelCharacter(bundle);
    const composedPixel = compilePixelCharacter(applied);
    const frames = composedPixel.frames['attack'] as NonNullable<typeof composedPixel.frames['attack']>;
    assert.ok(frames);
    assert.equal(frames.length, baseClip.frames.length);
    let moved = false;
    for (let index = 1; index < frames.length; index += 1) {
      if (frameDiffers(frames[index]!.rgba, frames[index - 1]!.rgba)) moved = true;
    }
    assert.ok(moved, `${tier} baked frame deltas are non-static`);
    const baseFrames = basePixel.frames['attack'] as NonNullable<typeof basePixel.frames['attack']>;
    assert.ok(
      frames.some((frame, index) => baseFrames[index] !== undefined && frameDiffers(frame.rgba, baseFrames[index]!.rgba)),
      `${tier} baked motion changes rendered pixels`,
    );
    const events = authoredEvents(simulateAction(applied, 'attack', baseClip.frames.length * 80 + 40));
    assert.deepEqual(events.map((event) => event.eventId), patch.events.map((event) => event.id));
    assert.deepEqual(events.map((event) => event.payload), patch.events.map((event) => event.payload));
  }
});
