import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { canonicalStringify, validateBundle } from '@pxs-gen/protocol';
import type { CharacterBundle, DirectionId, Pxs2DRepresentation, RGBA } from '@pxs-gen/protocol';
import { compilePixelCharacter } from '@pxs-gen/pixel';
import {
  TIER_DETAIL,
  auditBundleCraft,
  craftFramesFromBundle,
  detectNaiveUpscale,
  measureDetailDensity,
} from '@pxs-gen/craft';
import { simulateBehaviorTree } from '@pxs-gen/runtime';
import { CharacterWorkspace, readTemplate } from '../src/index.ts';
import { TIER_PROJECTION, bakeCharacter, validateBakeSpec } from '../../bakery/src/index.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PACK_ROOT = join(REPO_ROOT, 'fixtures/templates/pro-vanguard-72');
const PACK_ID = 'pro-vanguard-72';
const TIER = 72;
const SLOT_ORDER = [
  'cape',
  'legs',
  'legs_gear',
  'torso',
  'chest',
  'vfx',
  'weapon',
  'arms',
  'arms_gear',
  'head',
  'hair',
  'helmet',
  'offhand',
] as const;
const SOCKET_PARENTS: Readonly<Record<string, string>> = {
  root: '',
  legs: 'root',
  torso: 'root',
  cape: 'root',
  chest: 'torso',
  arms: 'torso',
  head: 'torso',
  offhand: 'torso',
  arms_gear: 'arms',
  weapon: 'arms',
  vfx: 'weapon',
  hair: 'head',
  helmet: 'head',
};
const BODY_SLOTS: Readonly<Record<string, true>> = {
  legs: true,
  torso: true,
  arms: true,
  head: true,
  hair: true,
};
const EXPECTED_ACTIONS = ['attack', 'dash', 'idle', 'roll', 'slash', 'walk'] as const;
const EXPECTED_MATRIX: Readonly<Record<string, { frames: number; durationMs: number; tags?: string[]; events: string[]; vfxStrikeFrames: number[] }>> = {
  idle: { frames: 4, durationMs: 800, events: [], vfxStrikeFrames: [] },
  walk: { frames: 6, durationMs: 480, tags: ['locomotion'], events: [], vfxStrikeFrames: [] },
  attack: { frames: 5, durationMs: 400, tags: ['strike'], events: ['hitstop-attack', 'shake-attack'], vfxStrikeFrames: [] },
  slash: { frames: 5, durationMs: 480, tags: ['slash', 'strike'], events: ['hitstop-slash', 'shake-slash'], vfxStrikeFrames: [1, 2] },
  roll: { frames: 5, durationMs: 500, tags: ['evade'], events: [], vfxStrikeFrames: [] },
  dash: { frames: 3, durationMs: 300, tags: ['evade', 'dash'], events: [], vfxStrikeFrames: [1, 2] },
};

interface ManifestFile {
  path: string;
  assetId: string;
  source: string;
  license: string;
  sha256: string;
  notes: string;
}

interface LicenseManifest {
  schema: string;
  packId: string;
  license: string;
  author: string;
  provenance: string;
  attestation: string;
  files: ManifestFile[];
}

interface LoadedPack {
  files: Record<string, string>;
  pack: CharacterBundle;
  workspace: CharacterWorkspace;
}

async function listFiles(root: string, relative = ''): Promise<string[]> {
  const entries = await readdir(join(root, relative), { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const path = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...await listFiles(root, path));
    else if (entry.isFile()) files.push(path);
  }
  return files.sort();
}

async function loadPack(t: TestContext): Promise<LoadedPack> {
  const root = await mkdtemp(join(tmpdir(), 'pxs-pro-vanguard-72-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const files = await readTemplate(PACK_ID);
  const workspace = await CharacterWorkspace.create(root, files, { checkpointName: 'init' });
  return { files, pack: workspace.readBundle(), workspace };
}

function gridsForPart(part: CharacterBundle['parts'][string]): Array<{ pose: string; grid: string[] }> {
  const payload = part.representations['pxs-2d'] as Pxs2DRepresentation;
  return [
    { pose: 'default', grid: payload.grid ?? [] },
    ...Object.entries(payload.variants ?? {}).map(([pose, variant]) => ({ pose, grid: variant.grid ?? [] })),
  ];
}


function hslHueSat(color: readonly number[]): { hue: number; saturation: number } {
  const r = color[0] / 255;
  const g = color[1] / 255;
  const b = color[2] / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  if (max === min) return { hue: 0, saturation: 0 };
  const delta = max - min;
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let hue;
  if (max === r) hue = (g - b) / delta + (g < b ? 6 : 0);
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;
  return { hue: hue * 60, saturation };
}

test('manifest and template pack files are fresh MIT with matching hashes', async () => {
  const manifest = JSON.parse(await readFile(join(PACK_ROOT, 'LICENSE-MANIFEST.json'), 'utf8')) as LicenseManifest;
  assert.equal(manifest.schema, 'pxs-gen/license-manifest/1');
  assert.equal(manifest.packId, PACK_ID);
  assert.equal(manifest.license, 'MIT');
  assert.equal(manifest.author, 'pxs-gen contributors');
  assert.equal(manifest.provenance, 'fresh');
  assert.equal(manifest.attestation, 'Every file in this pack was authored for the pxs-gen repository and is not derived from any third-party asset.');

  const actual = (await listFiles(PACK_ROOT)).filter((path) => path !== 'LICENSE-MANIFEST.json');
  const listed = manifest.files.map((entry) => entry.path);
  assert.equal(new Set(listed).size, listed.length);
  assert.deepEqual([...listed].sort(), actual);
  assert.ok(listed.includes('rig.spec.json'));

  for (const entry of manifest.files) {
    assert.equal(entry.source, 'fresh', entry.path);
    assert.equal(entry.license, 'MIT', entry.path);
    assert.ok(entry.assetId.length > 0, entry.path);
    assert.ok(entry.notes.length > 0, entry.path);
    assert.equal(extname(entry.path), '.json', entry.path);
    const bytes = await readFile(join(PACK_ROOT, entry.path));
    assert.equal(entry.sha256, createHash('sha256').update(bytes).digest('hex'), entry.path);
    assert.equal(bytes.includes(Buffer.from('PixelAlchemist')), false, entry.path);
  }
});

test('workspace initializes from the template, validates strictly and simulates cleanly', async (t) => {
  const { files, workspace } = await loadPack(t);
  assert.equal(workspace.revision, 1);
  const validation = workspace.validate({ strict: true, craft: true });
  assert.equal(validation.ok, true, JSON.stringify(validation.issues.filter(({ severity }) => severity === 'error')));
  assert.equal(validation.craft?.passed, true);
  assert.deepEqual(validation.issues.filter(({ severity }) => severity === 'error'), []);

  const tree = workspace.tree;
  assert.ok(tree);
  assert.equal(tree.id, 'pro.vanguard-tree');
  const root = tree.root as { children?: Array<{ id: string }> };
  assert.deepEqual(root.children?.map((child) => child.id), ['action.attack', 'action.slash', 'wait.recover']);
  const simulation = simulateBehaviorTree({ bundle: workspace.readBundle(), tree, ticks: 600, seed: 42, mode: 'strict' });
  assert.equal(simulation.stats.duplicateTriggers, 0);
  assert.equal(simulation.stats.rejectedIntents, 0);
  assert.ok(simulation.stats.playActionIntents > 0);
  assert.ok(files['rig.spec.json']);
});

test('rig declares the 13-slot order, anatomy, tier projection and authored hue-shifted ramps', async (t) => {
  const { pack } = await loadPack(t);
  assert.equal(pack.id, PACK_ID);
  assert.equal(pack.rig.id, 'pro.vanguard');
  assert.equal(pack.rig.referenceHeight, 1);
  assert.deepEqual(pack.rig.facing, { mode: '8dir', canonicalDirection: 'e' });
  assert.deepEqual(Object.keys(pack.rig.slots), [...SLOT_ORDER]);
  assert.deepEqual(Object.keys(pack.equipment), [...SLOT_ORDER]);
  assert.deepEqual(Object.keys(pack.parts).sort(), [...SLOT_ORDER].sort());

  for (const slot of SLOT_ORDER) {
    assert.equal(pack.rig.slots[slot].socket, slot);
    assert.equal(pack.equipment[slot], slot);
    assert.equal(pack.parts[slot].slot, slot);
    assert.equal(BODY_SLOTS[slot] === true, pack.rig.slots[slot].required === true, slot);
  }
  for (const [socket, parent] of Object.entries(SOCKET_PARENTS)) {
    const def = pack.rig.sockets[socket];
    assert.ok(def, socket);
    assert.equal(def.parent ?? '', parent, socket);
    assert.equal(def.pivot.length, 3, socket);
    assert.ok(def.pivot.every(Number.isFinite), socket);
  }

  const rig2d = pack.rig.extensions?.['pxs.rig2d'] as {
    defaultProjection: unknown;
    facingMirrors: Record<string, boolean>;
    batches: Array<{ slots: string[] }>;
  };
  assert.deepEqual(rig2d.defaultProjection, TIER_PROJECTION[TIER]);
  assert.deepEqual(rig2d.facingMirrors, { w: true, sw: true, nw: true });
  assert.deepEqual(rig2d.batches.flatMap(({ slots }) => slots), [...SLOT_ORDER]);

  const shading = pack.palette.extensions?.['pxs.shading2d'] as {
    ink: RGBA;
    defaultOutlineStyle: string;
    slotRamps: Record<string, { deep: RGBA; dark: RGBA; mid: RGBA; light: RGBA; highlight: RGBA }>;
  };
  assert.equal(shading.defaultOutlineStyle, 'sel_out_unified');
  assert.equal(shading.ink.length, 4);
  assert.deepEqual(Object.keys(shading.slotRamps).sort(), Object.keys(pack.palette.slots).sort());
  for (const [slot, ramp] of Object.entries(shading.slotRamps)) {
    const tiers = [ramp.deep, ramp.dark, ramp.mid, ramp.light, ramp.highlight];
    for (const color of tiers) {
      assert.equal(color.length, 4, slot);
      assert.ok(color.every((channel) => Number.isInteger(channel) && channel >= 0 && channel <= 255), slot);
    }
    assert.equal(new Set(tiers.map((color) => color.join(','))).size, 5, `${slot} needs five distinct ramp tones`);
    const mid = hslHueSat(ramp.mid);
    for (const [tone, offset] of [['dark', -12], ['light', 10], ['highlight', 22]] as const) {
      const toneHsl = hslHueSat(ramp[tone]);
      let delta = toneHsl.hue - mid.hue;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      assert.ok(Math.abs(delta - offset) <= 2.5, `${slot}.${tone} hue shift ${delta.toFixed(2)}`);
    }
    for (const tone of ['deep', 'dark', 'light', 'highlight'] as const) {
      assert.ok(hslHueSat(ramp[tone]).saturation <= mid.saturation + 0.02, `${slot}.${tone} exceeds mid saturation`);
    }
  }
});

test('part grids stay compacted-canvas, rectilinear, anchor-stable and outline-free', async (t) => {
  const { pack } = await loadPack(t);
  for (const slot of SLOT_ORDER) {
    const part = pack.parts[slot];
    const payload = part.representations['pxs-2d'] as Pxs2DRepresentation;
    assert.equal(payload.noOutline === true, false, slot);
    assert.ok(Array.isArray(payload.anchor) && payload.anchor.every(Number.isInteger), slot);
    const rows = payload.grid?.length ?? 0;
    const cols = payload.grid?.[0]?.length ?? 0;
    assert.ok(rows > 0 && rows <= TIER && cols > 0 && cols <= TIER, `${slot} compacted grid must fit ${TIER}x${TIER}`);
    assert.ok(payload.grid && payload.grid.every((row) => row.length === cols), `${slot} base grid must be rectilinear`);
    assert.ok(payload.grid.every((row) => row[0] === '.' && row[cols - 1] === '.'), `${slot} needs horizontal outline padding`);
    assert.ok(payload.grid[0] === '.'.repeat(cols) && payload.grid[rows - 1] === '.'.repeat(cols), `${slot} needs vertical outline padding`);
    for (const [pose, variant] of Object.entries(payload.variants ?? {})) {
      assert.equal(variant.grid.length, rows, `${slot}.${pose}`);
      assert.ok(variant.grid.every((row) => row.length === cols), `${slot}.${pose}`);
      assert.equal(variant.anchor === undefined || JSON.stringify(variant.anchor) === JSON.stringify(payload.anchor), true, `${slot}.${pose} anchor drift`);
    }
    for (const [symbol, def] of Object.entries(payload.symbols ?? {})) {
      assert.equal(symbol === '.' || symbol === ' ', false, slot);
      assert.notEqual(def.kind, 'ink', `${slot}.${symbol}`);
      assert.ok(def.slot && def.slot in pack.palette.slots, `${slot}.${symbol} slot`);
      assert.ok(typeof def.shade === 'number' && Number.isInteger(def.shade) && def.shade >= 1 && def.shade <= 5, `${slot}.${symbol} shade`);
    }
    for (const grid of gridsForPart(part)) {
      for (const row of grid.grid) {
        for (const char of row) {
          if (char === '.') continue;
          assert.ok(payload.symbols?.[char], `${slot}/${grid.pose} uses undeclared symbol ${char}`);
        }
      }
    }
  }
});

test('action matrix, strike VFX lifecycle and behaviour tree match the 72 tier', async (t) => {
  const { pack } = await loadPack(t);
  assert.deepEqual(Object.keys(pack.actions).sort(), [...EXPECTED_ACTIONS]);
  assert.deepEqual(Object.keys(pack.clips).sort(), [...EXPECTED_ACTIONS]);
  assert.equal(pack.parts.vfx.visibility?.whenActionTags?.join(','), 'slash,dash');
  assert.deepEqual(pack.actions.slash.tags, ['slash', 'strike']);
  assert.deepEqual(pack.actions.roll.tags, ['evade']);
  assert.deepEqual(pack.actions.dash.tags, ['evade', 'dash']);
  assert.ok(pack.actions.slash.events?.some((event) => event.id === 'hitstop-slash' && event.payload?.durationMs === 60));
  assert.ok(pack.actions.slash.events?.some((event) => event.id === 'shake-slash'));
  assert.ok(pack.actions.attack.events?.some((event) => event.id === 'hitstop-attack' && event.payload?.durationMs === 60));
  assert.ok(pack.actions.attack.events?.some((event) => event.id === 'shake-attack'));

  for (const actionId of EXPECTED_ACTIONS) {
    const expected = EXPECTED_MATRIX[actionId];
    const action = pack.actions[actionId];
    const clip = pack.clips[action.clipId];
    assert.deepEqual(action.tags ?? [], expected.tags ?? [], actionId);
    assert.equal(clip.frames.length, expected.frames, actionId);
    assert.equal(clip.frames.reduce((sum, frame) => sum + frame.durationMs, 0), expected.durationMs, actionId);
    const durations = new Set(clip.frames.map((frame) => frame.durationMs));
    assert.equal(durations.size, 1, `${actionId} uses even frame timing`);
    assert.equal([...durations][0] * expected.frames, expected.durationMs, actionId);
    assert.deepEqual((action.events ?? []).map((event) => event.id), expected.events, actionId);
    for (const [index, frame] of clip.frames.entries()) {
      const vfx = frame.sockets.vfx;
      if (expected.vfxStrikeFrames.includes(index)) {
        assert.equal(vfx?.hidden, undefined, `${actionId}.${index} shows vfx`);
        assert.equal(typeof vfx?.pose, 'string', `${actionId}.${index} poses vfx`);
      } else {
        assert.equal(vfx?.hidden, true, `${actionId}.${index} hides vfx`);
        assert.equal(vfx?.pose, undefined, `${actionId}.${index} must not pose hidden vfx`);
      }
    }
  }

  const compiled = craftFramesFromBundle(pack);
  const byAction = new Map(compiled.map((entry) => [entry.actionId, entry]));
  for (const actionId of EXPECTED_ACTIONS) {
    const actionFrames = byAction.get(actionId);
    assert.ok(actionFrames);
    for (const [index, frame] of actionFrames.frames.entries()) {
      const shouldShow = EXPECTED_MATRIX[actionId].vfxStrikeFrames.includes(index);
      assert.equal(frame.material.includes('vfx'), shouldShow, `${actionId}.${index} vfx pixels`);
    }
  }
});

test('slash VFX sweeps on the weapon side and mirrors for west-facing directions', async (t) => {
  const { pack } = await loadPack(t);
  const centroidX = (direction: DirectionId): number => {
    const slash = craftFramesFromBundle(pack, { actions: ['slash'], facing: direction })[0];
    assert.ok(slash, direction);
    let sum = 0;
    let count = 0;
    for (const [index, material] of slash.frames[1].material.entries()) {
      if (material !== 'vfx') continue;
      sum += index % TIER;
      count += 1;
    }
    assert.ok(count > 0, `${direction} renders slash VFX`);
    return sum / count;
  };
  const east = centroidX('e');
  assert.ok(east > TIER / 2, `east arc on right: ${east}`);
  for (const direction of ['ne', 'n', 's', 'se'] as DirectionId[]) {
    assert.ok(centroidX(direction) > TIER / 2, `${direction} arc on right`);
  }
  for (const direction of ['w', 'sw', 'nw'] as DirectionId[]) {
    const west = centroidX(direction);
    assert.ok(west < TIER / 2, `${direction} arc on left: ${west}`);
    assert.ok(Math.abs(east + west - (TIER - 1)) < 0.01, `${direction} arc is a horizontal mirror of east`);
  }
});

test('compile is deterministic, recolors through authored ramps and swaps equipment without anchor drift', async (t) => {
  const { pack } = await loadPack(t);
  const first = compilePixelCharacter(pack);
  const second = compilePixelCharacter(pack);
  assert.equal(first.styleId, 'sel_out_unified');
  assert.deepEqual(first.frames, second.frames);
  assert.equal(canonicalStringify(first.frames), canonicalStringify(second.frames));
  for (const actionId of EXPECTED_ACTIONS) {
    for (const frame of first.frames[actionId]) {
      assert.equal(frame.width, TIER);
      assert.equal(frame.height, TIER);
    }
  }

  const original = Buffer.from(first.frames.idle[0].rgba).toString('hex');
  const recolored = structuredClone(pack);
  const shading = recolored.palette.extensions?.['pxs.shading2d'] as {
    slotRamps: Record<string, { deep: RGBA; dark: RGBA; mid: RGBA; light: RGBA; highlight: RGBA }>;
  };
  recolored.palette.slots.torso.baseColor = [26, 132, 86, 255];
  shading.slotRamps.torso = {
    deep: [8, 46, 32, 255],
    dark: [16, 84, 54, 255],
    mid: [26, 132, 86, 255],
    light: [62, 180, 122, 255],
    highlight: [174, 238, 204, 255],
  };
  const recoloredFrame = compilePixelCharacter(recolored).frames.idle[0].rgba;
  assert.notEqual(Buffer.from(recoloredFrame).toString('hex'), original);
  for (const slot of SLOT_ORDER) {
    const before = pack.parts[slot].representations['pxs-2d'] as Pxs2DRepresentation;
    const after = recolored.parts[slot].representations['pxs-2d'] as Pxs2DRepresentation;
    assert.deepEqual(after.anchor, before.anchor, `${slot} anchor`);
  }

  const swapped = structuredClone(pack);
  const baseHelmet = swapped.parts.helmet;
  const basePayload = baseHelmet.representations['pxs-2d'] as Pxs2DRepresentation;
  swapped.parts.helmet_alt = {
    ...structuredClone(baseHelmet),
    id: 'helmet_alt',
    name: 'Alternate helmet',
    slotColorOverrides: { helmet: { baseColor: [186, 74, 122, 255] } },
  };
  swapped.equipment.helmet = 'helmet_alt';
  assert.deepEqual((swapped.parts.helmet_alt.representations['pxs-2d'] as Pxs2DRepresentation).anchor, basePayload.anchor);
  assert.equal(validateBundle(swapped, 'strict').ok, true);
  const swappedFrame = compilePixelCharacter(swapped).frames.idle[0].rgba;
  assert.notEqual(Buffer.from(swappedFrame).toString('hex'), original);
  for (const slot of SLOT_ORDER) {
    if (slot === 'helmet') continue;
    assert.deepEqual(pack.parts[slot].representations['pxs-2d'], swapped.parts[slot].representations['pxs-2d'], `${slot} untouched`);
  }
});

test('every frame passes the six craft gates, TIER_DETAIL and naive-upscale detection', async (t) => {
  const { pack } = await loadPack(t);
  const audit = auditBundleCraft(pack);
  assert.equal(audit.passed, true, JSON.stringify(Object.fromEntries(Object.entries(audit.actions).map(([id, value]) => [id, value.failures]))));
  assert.deepEqual(Object.keys(audit.actions).sort(), [...EXPECTED_ACTIONS]);
  for (const [actionId, actionAudit] of Object.entries(audit.actions)) {
    assert.equal(actionAudit.passed, true, actionId);
    assert.equal(actionAudit.sequence.gate, 'pass', actionId);
    assert.equal(actionAudit.worst.outer2pxPct <= 5, true, actionId);
    assert.equal(actionAudit.worst.lCornerDoubles, 0, actionId);
    assert.equal(actionAudit.worst.orphanColorPct <= 2, true, actionId);
    assert.equal(actionAudit.worst.flatBlobPct <= 35, true, actionId);
    assert.equal(actionAudit.worst.minShadesPerPrimary >= 3, true, actionId);
    for (const frame of actionAudit.frames) {
      for (const [gate, verdict] of Object.entries(frame.gates)) {
        assert.equal(verdict, gate === 'nonStaticFrameDelta' ? 'skipped' : 'pass', `${actionId}:${gate}`);
      }
    }
  }

  const frames = craftFramesFromBundle(pack);
  const minimum = TIER_DETAIL[TIER];
  let counted = 0;
  for (const action of frames) {
    for (const [index, frame] of action.frames.entries()) {
      const label = `${action.actionId}.${index}`;
      const detail = measureDetailDensity(frame, TIER);
      assert.equal(detail.tier, TIER, label);
      assert.equal(detail.meetsTierDetail, true, `${label} ${JSON.stringify(detail)}`);
      assert.ok(detail.boundaryTurns >= minimum.boundaryTurns, label);
      assert.ok(detail.headShadePairs >= minimum.headShadePairs, label);
      assert.ok(detail.foldSegments >= minimum.foldSegments, label);
      assert.ok(detail.hardwareBlobs >= minimum.hardwareBlobs, label);
      assert.ok(detail.stairRunLengths >= minimum.stairRunLengths, label);
      for (const k of [2, 3, 4]) {
        assert.equal(detectNaiveUpscale(frame, null, k), false, `${label} k=${k}`);
      }
      counted += 1;
    }
  }
  assert.equal(counted, EXPECTED_ACTIONS.reduce((sum, id) => sum + EXPECTED_MATRIX[id].frames, 0));
});

test('rig.spec.json bakes an under-drawing with clean cel bands inside the timing budget', async (t) => {
  const { files } = await loadPack(t);
  const raw = JSON.parse(files['rig.spec.json']) as unknown;
  const spec = validateBakeSpec(raw);
  assert.equal(spec.tier, TIER);
  assert.deepEqual([...spec.actions].sort(), [...EXPECTED_ACTIONS]);
  const result = bakeCharacter(spec);
  assert.equal(result.schema, 'pxs-gen/bake-result/1');
  assert.equal(result.craft.passed, true, JSON.stringify(result.craft.actions.attack?.failures));
  assert.equal(validateBundle(result.bundle, 'strict').ok, true);
  assert.ok(result.timingMs < 5000, `bake took ${result.timingMs}ms`);
  assert.ok(result.cel.length > 0);
  for (const cel of result.cel) {
    assert.equal(cel.tier, TIER);
    assert.ok(cel.specklePct <= 1, `speckle ${cel.specklePct}`);
  }
});
