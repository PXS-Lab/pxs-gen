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
import type { CraftFrame } from '@pxs-gen/craft';
import { simulateBehaviorTree } from '@pxs-gen/runtime';
import { CharacterWorkspace, readTemplate } from '../src/index.ts';
import { TIER_PROJECTION, bakeCharacter, validateBakeSpec } from '../../bakery/src/index.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PACK_ROOT = join(REPO_ROOT, 'fixtures/templates/pro-vanguard-256');
const PACK_ID = 'pro-vanguard-256';
const TIER = 256;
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
  idle: { frames: 6, durationMs: 800, events: [], vfxStrikeFrames: [] },
  walk: { frames: 8, durationMs: 480, tags: ['locomotion'], events: [], vfxStrikeFrames: [] },
  attack: { frames: 6, durationMs: 400, tags: ['strike'], events: ['hitstop-attack', 'shake-attack'], vfxStrikeFrames: [] },
  slash: { frames: 6, durationMs: 480, tags: ['slash', 'strike'], events: ['hitstop-slash', 'shake-slash'], vfxStrikeFrames: [1, 2] },
  roll: { frames: 6, durationMs: 500, tags: ['evade'], events: [], vfxStrikeFrames: [] },
  dash: { frames: 4, durationMs: 300, tags: ['evade', 'dash'], events: [], vfxStrikeFrames: [1, 2] },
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

interface DetailAverages {
  boundaryTurns: number;
  headShadePairs: number;
  foldSegments: number;
  hardwareBlobs: number;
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
  const root = await mkdtemp(join(tmpdir(), 'pxs-pro-vanguard-256-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const files = await readTemplate(PACK_ID);
  const workspace = await CharacterWorkspace.create(root, files, { checkpointName: 'init' });
  return { files, pack: workspace.readBundle(), workspace };
}

async function loadTemplatePack(t: TestContext, id: string, tier: number): Promise<CharacterBundle> {
  const root = await mkdtemp(join(tmpdir(), `pxs-pro-ratio-${tier}-`));
  t.after(() => rm(root, { recursive: true, force: true }));
  const workspace = await CharacterWorkspace.create(root, await readTemplate(id), { checkpointName: 'init' });
  return workspace.readBundle();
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

function detailAverages(pack: CharacterBundle, tier: 48 | 72 | 128 | 256, actions?: readonly string[]): DetailAverages {
  const totals = { boundaryTurns: 0, headShadePairs: 0, foldSegments: 0, hardwareBlobs: 0 };
  let count = 0;
  for (const action of craftFramesFromBundle(pack, actions ? { actions } : {})) {
    for (const frame of action.frames) {
      const detail = measureDetailDensity(frame, tier);
      totals.boundaryTurns += detail.boundaryTurns;
      totals.headShadePairs += detail.headShadePairs;
      totals.foldSegments += detail.foldSegments;
      totals.hardwareBlobs += detail.hardwareBlobs;
      count += 1;
    }
  }
  return {
    boundaryTurns: totals.boundaryTurns / count,
    headShadePairs: totals.headShadePairs / count,
    foldSegments: totals.foldSegments / count,
    hardwareBlobs: totals.hardwareBlobs / count,
  };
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
  const simulation = simulateBehaviorTree({ bundle: workspace.readBundle(), tree, ticks: 900, seed: 42, mode: 'strict' });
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

test('action matrix, strike VFX lifecycle and behaviour tree match the 256 tier', async (t) => {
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
    for (const frame of clip.frames) {
      assert.ok(Number.isInteger(frame.durationMs) && frame.durationMs > 0, `${actionId} integer frame timing`);
    }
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

test('measured native detail exceeds 48 ratios and 72 density on normalised per-frame totals', async (t) => {
  const { pack } = await loadPack(t);
  const pack48 = await loadTemplatePack(t, 'pro-vanguard-48', 48);
  const pack72 = await loadTemplatePack(t, 'pro-vanguard-72', 72);
  const pack128 = await loadTemplatePack(t, 'pro-vanguard-128', 128);
  const equalActions = ['idle', 'walk', 'attack'];
  const native = detailAverages(pack, TIER, equalActions);
  const base48 = detailAverages(pack48, 48, equalActions);
  const native128 = detailAverages(pack128, 128, equalActions);
  // D23: tier scaling ratios are normative TIER_DETAIL table minimums (48 table minimum x tier multiplier).
  const minimum48 = TIER_DETAIL[48];
  assert.ok(native.boundaryTurns >= minimum48.boundaryTurns * 5, `boundaryTurns ${native.boundaryTurns.toFixed(1)} vs 48 minimum x5`);
  assert.ok(native.headShadePairs >= minimum48.headShadePairs * 4, `headShadePairs ${native.headShadePairs.toFixed(1)} vs 48 minimum x4`);
  assert.ok(native.foldSegments >= minimum48.foldSegments * 5, `foldSegments ${native.foldSegments.toFixed(1)} vs 48 minimum x5`);
  assert.ok(native.hardwareBlobs >= minimum48.hardwareBlobs * 5, `hardwareBlobs ${native.hardwareBlobs.toFixed(1)} vs 48 minimum x5`);

  // Measured density strictly increases across tiers 48 < 128 < 256 on the shared action subset;
  // headShadePairs and hardwareBlobs saturate at higher tiers, so only their growth over 48 is gated.
  const total48 = base48.boundaryTurns + base48.headShadePairs + base48.foldSegments + base48.hardwareBlobs;
  const total128 = native128.boundaryTurns + native128.headShadePairs + native128.foldSegments + native128.hardwareBlobs;
  const total256 = native.boundaryTurns + native.headShadePairs + native.foldSegments + native.hardwareBlobs;
  assert.ok(total48 < total128 && total128 < total256, `total density jump ${total48.toFixed(1)} < ${total128.toFixed(1)} < ${total256.toFixed(1)}`);
  assert.ok(native128.boundaryTurns > base48.boundaryTurns && native.boundaryTurns > native128.boundaryTurns, `boundaryTurns density jump ${base48.boundaryTurns.toFixed(1)} < ${native128.boundaryTurns.toFixed(1)} < ${native.boundaryTurns.toFixed(1)}`);
  assert.ok(native128.headShadePairs > base48.headShadePairs && native.headShadePairs > base48.headShadePairs, `headShadePairs density jump ${base48.headShadePairs.toFixed(1)} < ${native128.headShadePairs.toFixed(1)}, ${native.headShadePairs.toFixed(1)}`);
  assert.ok(native128.foldSegments > base48.foldSegments && native.foldSegments > native128.foldSegments, `foldSegments density jump ${base48.foldSegments.toFixed(1)} < ${native128.foldSegments.toFixed(1)} < ${native.foldSegments.toFixed(1)}`);
  assert.ok(native128.hardwareBlobs > base48.hardwareBlobs && native.hardwareBlobs > base48.hardwareBlobs, `hardwareBlobs density jump ${base48.hardwareBlobs.toFixed(1)} < ${native128.hardwareBlobs.toFixed(1)}, ${native.hardwareBlobs.toFixed(1)}`);

  const allNative = detailAverages(pack, TIER);
  const all72 = detailAverages(pack72, 72);
  assert.ok(allNative.boundaryTurns > all72.boundaryTurns, `boundaryTurns denser than 72`);
  assert.ok(allNative.headShadePairs > all72.headShadePairs, `headShadePairs denser than 72`);
  assert.ok(allNative.foldSegments > all72.foldSegments, `foldSegments denser than 72`);
  assert.ok(allNative.hardwareBlobs > all72.hardwareBlobs, `hardwareBlobs denser than 72`);
});

function upscaleCraftFrame(frame: CraftFrame, k: number): CraftFrame {
  const width = frame.width * k;
  const height = frame.height * k;
  const rgba = new Uint8Array(width * height * 4);
  const material: Array<string | null> = new Array(width * height).fill(null);
  const shade: Array<number | null> = new Array(width * height).fill(null);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const source = Math.floor(y / k) * frame.width + Math.floor(x / k);
      const target = y * width + x;
      rgba.set(frame.rgba.subarray(source * 4, source * 4 + 4), target * 4);
      material[target] = frame.material[source] ?? null;
      shade[target] = frame.shade[source] ?? null;
    }
  }
  return { width, height, rgba, material, shade };
}

test('256 frames never reproduce 128 frames or integer upscales, while a 2x upscaled 128 frame trips the detector', async (t) => {
  const { pack } = await loadPack(t);
  const pack128 = await loadTemplatePack(t, 'pro-vanguard-128', 128);
  const facings: DirectionId[] = ['e', 'ne', 'n', 's', 'se', 'w', 'sw', 'nw'];
  let compared = 0;
  let upscaledFalsifier: CraftFrame | null = null;
  for (const facing of facings) {
    const frames256 = new Map(craftFramesFromBundle(pack, { facing }).map((entry) => [entry.actionId, entry.frames]));
    const frames128 = new Map(craftFramesFromBundle(pack128, { facing }).map((entry) => [entry.actionId, entry.frames]));
    for (const actionId of EXPECTED_ACTIONS) {
      const high = frames256.get(actionId);
      const low = frames128.get(actionId);
      assert.ok(high && low, `${actionId}@${facing}`);
      assert.equal(high.length, low.length, `${actionId}@${facing} frame count`);
      for (let index = 0; index < high.length; index += 1) {
        assert.equal(detectNaiveUpscale(high[index], null, 2), false, `${actionId}.${index}@${facing} native 256`);
        assert.equal(detectNaiveUpscale(high[index], low[index], 2), false, `${actionId}.${index}@${facing} 256 vs 128`);
        compared += 1;
      }
    }
    if (facing === 'e') {
      const idle = frames128.get('idle');
      assert.ok(idle);
      const upscaled = upscaleCraftFrame(idle[0], 2);
      assert.equal(detectNaiveUpscale(upscaled, null, 2), true, '2x upscale detected without low frame');
      assert.equal(detectNaiveUpscale(upscaled, idle[0], 2), true, '2x upscale detected against 128 source frame');
      upscaledFalsifier = upscaled;
    }
  }
  assert.ok(upscaledFalsifier);
  assert.equal(compared, EXPECTED_ACTIONS.reduce((sum, id) => sum + EXPECTED_MATRIX[id].frames, 0) * facings.length);
});

test('rig.spec.json bakes an under-drawing with clean cel bands', async (t) => {
  const { files } = await loadPack(t);
  const raw = JSON.parse(files['rig.spec.json']) as unknown;
  const spec = validateBakeSpec(raw);
  assert.equal(spec.tier, TIER);
  assert.deepEqual([...spec.actions].sort(), [...EXPECTED_ACTIONS]);
  const result = bakeCharacter(spec);
  assert.equal(result.schema, 'pxs-gen/bake-result/1');
  assert.equal(result.craft.passed, true, JSON.stringify(result.craft.actions.attack?.failures));
  assert.equal(validateBundle(result.bundle, 'strict').ok, true);
  assert.ok(result.cel.length > 0);
  for (const cel of result.cel) {
    assert.equal(cel.tier, TIER);
    assert.ok(cel.specklePct <= 1, `speckle ${cel.specklePct}`);
  }
});
