import assert from 'node:assert/strict';
import { access, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

import { encodeRigIndices } from '@pxs-gen/runtime';
import { createViewerServer } from '../../viewer/src/static-server.ts';
import { decodePng, encodePng, type DecodedPng } from '../src/png.ts';

import { ARCH_GRID, ARCH_GRID_2X4, extractNb3 } from '../src/extract.ts';
import { emitAction, PART_MASK_LAYERS, renderSide2Frame, resolveWeaponFloatSocket, type ActionSpec } from '../src/ik-emitter.ts';
import { buildPaletteLuts, encodeIndexedPng, PALETTE_PRESET_NAMES, quantizeToIndexed } from '../src/indexed-palette.ts';
import { FACE_BUDGET } from '../src/ref-card.ts';
import { COZY_48_PROFILE, RIG_PROFILES, SIDE_CHIBI_64_PROFILE, getRigProfile } from '../src/rig-profile.ts';
import { composeRigFrame, mirrorRgbaX, type GearSprite } from '../src/rig-compositor.ts';
import { exportRigCharacter, type RigExportManifest } from '../src/rig-export.ts';
import {
  compileRigCharacter,
  decodeSpriteIndices,
  gearToSprite,
  renderBaseActionStrip,
  renderHairLayer,
  renderIndexedStripPng,
  renderOutfitLayer,
  renderSerialized,
  resolveActionDirection,
  serializedToIndexed,
  type RawActionInput,
  type RigCharacterBundle,
  type SerializedAction,
  type SerializedActionSingle,
  type SerializedIndexedLayer,
} from '../src/rig-pipeline.ts';
import {
  applySlotOverrides,
  emptySlotOverrides,
  resolveGearSlot,
  resolveHairTopSlot,
  resolveWeaponCarry,
  validateSlotOverrides,
  weaponSlotForCarry,
  weaponSocketForCarry,
} from '../src/rig-slots.ts';

const REPO_ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const RIG_PATH = join(REPO_ROOT, 'packages/pipeline/rigs/side_chibi_64_mvp/rig.json');
const COZY_RIG_PATH = join(REPO_ROOT, 'packages/pipeline/rigs/cozy_48_pilot/rig.json');
type LegacyRigBundle = Omit<RigCharacterBundle, 'actions'> & { actions: Record<string, SerializedActionSingle> };

function decodeIndexedPng(bytes: Uint8Array): { width: number; height: number; indices: Uint8Array } {
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let width = 0;
  let height = 0;
  const idat: Buffer[] = [];
  for (let offset = 8; offset < buffer.length;) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      assert.equal(data[9], 3, 'indexed PNG color type');
    } else if (type === 'IDAT') {
      idat.push(data);
    }
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const indices = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    assert.equal(raw[y * (width + 1)], 0, 'indexed PNG row filter');
    indices.set(raw.subarray(y * (width + 1) + 1, (y + 1) * (width + 1)), y * width);
  }
  return { width, height, indices };
}

function readZipEntries(bytes: Uint8Array): Record<string, Buffer> {
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entries: Record<string, Buffer> = {};
  let offset = 0;
  while (offset + 30 <= buffer.length && buffer.readUInt32LE(offset) === 0x04034b50) {
    const size = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const name = buffer.toString('ascii', offset + 30, offset + 30 + nameLength);
    const dataStart = offset + 30 + nameLength + extraLength;
    entries[name] = buffer.subarray(dataStart, dataStart + size);
    offset = dataStart + size;
  }
  return entries;
}
const ACTION_MATRIX = [
  { id: 'idle', frameDurationMs: 220, loop: true, weaponSocket: 'weapon_float', preserveAirLift: false },
  { id: 'walk', frameDurationMs: 180, loop: true, weaponSocket: 'weapon_float', preserveAirLift: false },
  { id: 'run', frameDurationMs: 120, loop: true, weaponSocket: 'weapon_float', preserveAirLift: true },
  { id: 'jump', frameDurationMs: 140, loop: false, weaponSocket: 'weapon_float', preserveAirLift: true },
  { id: 'attack', frameDurationMs: 110, loop: false, weaponSocket: 'hand_R', preserveAirLift: false },
  { id: 'hit', frameDurationMs: 120, loop: false, weaponSocket: 'weapon_float', preserveAirLift: false },
  { id: 'cast', frameDurationMs: 170, loop: false, weaponSocket: 'weapon_float', preserveAirLift: true },
] as const;
const MVP_ACTION_IDS = [
  'idle', 'walk', 'run', 'walk_exhausted', 'skid', 'jump', 'fall',
  'roll', 'guard', 'parry_recoil', 'hit', 'death', 'attack_unarmed', 'cast',
] as const;
const NEW_ACTION_IDS = ['idle', 'run', 'jump', 'hit', 'cast'] as const;
const loadAction = async (id: string): Promise<ActionSpec> => JSON.parse(
  await readFile(join(REPO_ROOT, `packages/pipeline/actions/side_chibi_64/${id}.json`), 'utf8'),
) as ActionSpec;

test('NB3-Rig emitter emits exact ref2 card, semantic part mask, sockets, and extracts cleanly', async () => {
  const walk = JSON.parse(await readFile(join(REPO_ROOT, 'packages/pipeline/actions/side_chibi_64/walk.json'), 'utf8')) as ActionSpec;
  const emitted = emitAction({ action: walk, profile: SIDE_CHIBI_64_PROFILE });
  assert.equal(emitted.card.image.width, 2304);
  assert.equal(emitted.card.image.height, 1296);
  assert.equal(emitted.sockets.frames.length, 4);
  assert.equal(Object.hasOwn(emitted.sockets.frames[0]!.sockets, 'hand_R'), true);
  assert.equal(Object.hasOwn(emitted.sockets.frames[0]!.sockets, 'weapon_float'), true);
  assert.equal(walk.weaponSocket, 'weapon_float');
  assert.equal(Object.hasOwn(emitted.partMask.legend, 'outline'), true);
  const extracted = extractNb3(decodePng(emitted.card.png, { maxDimension: 4096 }), {
    archetype: 'side_chibi_64', layout: '1x4', autoPitch: true,
  });
  assert.equal(extracted.frames.length, 4);
  assert.equal(extracted.leak_pct < 1.5, true);
  assert.equal(extracted.floatingFootAlert, false);
  assert.equal(extracted.strip.width, 256);
  assert.equal(extracted.strip.height, 64);
});

test('side_chibi_64 action presets cover the 7-action matrix and emit cleanly', async () => {
  assert.deepEqual(SIDE_CHIBI_64_PROFILE.capabilities.actions, ACTION_MATRIX.map((entry) => entry.id));
  for (const expected of ACTION_MATRIX) {
    const action = await loadAction(expected.id);
    assert.equal(action.schemaVersion, 'pxs-action/1', expected.id);
    assert.equal(action.id, expected.id);
    assert.equal(action.profile, 'side_chibi_64');
    assert.equal(action.direction, 'R');
    assert.equal(action.frames.length, 4, `${expected.id} frame count`);
    assert.equal(action.frameDurationMs, expected.frameDurationMs, `${expected.id} timing`);
    assert.equal(action.loop ?? true, expected.loop, `${expected.id} loop`);
    assert.equal(action.weaponSocket, expected.weaponSocket, `${expected.id} weaponSocket`);
    assert.equal(action.preserveAirLift ?? false, expected.preserveAirLift, `${expected.id} preserveAirLift`);
    if ((NEW_ACTION_IDS as readonly string[]).includes(expected.id)) assert.equal(typeof action.preserveAirLift, 'boolean');
  }
  assert.deepEqual((await loadAction('jump')).frames.map((f) => f.airLift ?? 0), [0, 2.5, 3.2, 0]);
  for (const id of NEW_ACTION_IDS) {
    const action = await loadAction(id);
    const emitted = emitAction({ action, profile: SIDE_CHIBI_64_PROFILE });
    assert.equal(emitted.card.image.width, 2304, `${id} card width`);
    assert.equal(emitted.card.image.height, 1296, `${id} card height`);
    assert.equal(emitted.sockets.frames.length, 4);
    const extracted = extractNb3(decodePng(emitted.card.png, { maxDimension: 4096 }), {
      archetype: 'side_chibi_64', layout: '1x4', autoPitch: true,
    });
    assert.equal(extracted.frames.length, 4);
    assert.equal(extracted.strip.width, 256);
    assert.equal(extracted.strip.height, 64);
    assert.equal(extracted.frames.filter((f) => f.h > 0).length, 4, `${id} must extract 4 frames`);
    assert.ok(extracted.leak_pct < 1.5, `${id} leak_pct=${extracted.leak_pct}`);
  }
  const jumpAction = await loadAction('jump');
  const jumpCard = emitAction({ action: jumpAction, profile: SIDE_CHIBI_64_PROFILE }).card.png;
  const liftedJump = extractNb3(decodePng(jumpCard, { maxDimension: 4096 }), {
    archetype: 'side_chibi_64', layout: '1x4', autoPitch: true, preserveAirLift: true,
  });
  const jumpFootYs = liftedJump.frames.map((f) => f.footY ?? Infinity);
  assert.ok(jumpFootYs[2]! < jumpFootYs[0]!, `jump apex footY=${jumpFootYs[2]} must stay above frame 0 footY=${jumpFootYs[0]}`);
});

test('compileRigCharacter supports 7 actions with preserveAirLift, weaponSocket defaults, and head_top drift <= 1px', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-actions-7-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const ids = SIDE_CHIBI_64_PROFILE.capabilities.actions;
  const inputs: RawActionInput[] = [];
  for (const id of ids) {
    const action = await loadAction(id);
    const cardPath = join(root, `${id}.png`);
    await writeFile(cardPath, emitAction({ action, profile: SIDE_CHIBI_64_PROFILE }).card.png);
    const { weaponSocket: _ignored, ...rest } = action;
    const keyframes: ActionSpec = {
      ...rest,
      preserveAirLift: false,
      ...(id === 'hit' ? { weaponSocket: 'hand_R' as const } : {}),
    };
    inputs.push({
      id,
      rawPath: cardPath,
      baseRawPath: cardPath,
      keyframes,
      ...(id === 'jump' || id === 'run' ? { preserveAirLift: true } : {}),
    });
  }
  const bundle = await compileRigCharacter({ id: 'side_chibi_64_7_actions', profile: SIDE_CHIBI_64_PROFILE, actions: inputs, gear: [] }) as LegacyRigBundle;
  assert.deepEqual(Object.keys(bundle.actions), [...ids]);
  const castFloatSockets = bundle.actions.cast!.sockets.map((frame) => frame.sockets.weapon_float!);
  assert.deepEqual(castFloatSockets, [
    { x: 50, y: 38, z: -2.1, angleDeg: 0, layer: 'front' },
    { x: 50, y: 30, z: -2.1, angleDeg: 0, layer: 'front' },
    { x: 54, y: 34, z: -2.1, angleDeg: 0, layer: 'front' },
    { x: 50, y: 40, z: -2.1, angleDeg: 0, layer: 'front' },
  ]);
  const shipped = JSON.parse(await readFile(RIG_PATH, 'utf8')) as LegacyRigBundle;
  // Shipped cast f3 shifts weapon_float.x +1px (54 -> 55) so spirit_grimoire stays opaque-clear of hand_L.
  assert.deepEqual(
    shipped.actions.cast!.sockets.map((frame) => frame.sockets.weapon_float!),
    [
      { x: 50, y: 38, z: -2.1, angleDeg: 0, layer: 'front' },
      { x: 50, y: 30, z: -2.1, angleDeg: 0, layer: 'front' },
      { x: 55, y: 34, z: -2.1, angleDeg: 0, layer: 'front' },
      { x: 50, y: 40, z: -2.1, angleDeg: 0, layer: 'front' },
    ],
  );
  const floatDef = SIDE_CHIBI_64_PROFILE.sockets.weapon_float!;
  for (const id of ids) {
    if (id === 'cast') continue;
    const action = bundle.actions[id]!;
    action.sockets.forEach((frame, frameIndex) => {
      const back = frame.sockets.back!;
      const bob = SIDE_CHIBI_64_PROFILE.weaponFloatBob[frameIndex % SIDE_CHIBI_64_PROFILE.weaponFloatBob.length] ?? 0;
      assert.deepEqual(frame.sockets.weapon_float, {
        x: Math.round((back.x + (floatDef.offset?.x ?? 0)) * 10) / 10,
        y: Math.round((back.y + (floatDef.offset?.y ?? 0) + bob) * 10) / 10,
        z: Math.round((back.z - 0.4) * 10) / 10,
        angleDeg: 0,
        layer: floatDef.layer,
      }, `${id} frame ${frameIndex + 1} keeps the default weapon_float derivation`);
    });
  }
  const silhouetteBack = { x: 26.84, y: 34.04, z: 9.99, angleDeg: 0, layer: 'back' as const };
  assert.deepEqual(
    resolveWeaponFloatSocket(SIDE_CHIBI_64_PROFILE, 'walk', 0, silhouetteBack, 'silhouette'),
    { x: 16.84, y: 39.04, z: -0.4, angleDeg: 0, layer: 'back' },
    'silhouette mode keeps the unrounded offset, no bob, and profile zBias',
  );
  assert.deepEqual(
    resolveWeaponFloatSocket(SIDE_CHIBI_64_PROFILE, 'cast', 2, silhouetteBack, 'silhouette'),
    { x: 54, y: 34, z: -0.4, angleDeg: 0, layer: 'front' },
  );
  for (const id of ids) {
    const expected = id === 'attack' || id === 'cast' || id === 'hit' ? 'hand_R' : 'weapon_float';
    assert.equal(bundle.actions[id]!.weaponSocket, expected, `${id} weaponSocket`);
  }
  const jumpFootYs = bundle.telemetry.extraction.jump!.frames.map((f) => f.footY ?? Infinity);
  assert.ok(jumpFootYs[2]! < jumpFootYs[0]!, `compiled jump preserveAirLift must keep apex lifted: ${jumpFootYs}`);
  assert.deepEqual(bundle.telemetry.extraction.idle!.frames.map((f) => f.footY), [59, 59, 59, 59], 'idle stays per-frame grounded');
  const headBox = SIDE_CHIBI_64_PROFILE.headHairSplit.headBox;
  const x0 = Math.floor(headBox.x0 * 64), x1 = Math.ceil(headBox.x1 * 64) - 1;
  const y0 = Math.floor(headBox.y0 * 64), y1 = Math.ceil(headBox.y1 * 64) - 1;
  for (const id of ids) {
    const action = bundle.actions[id]!;
    const strip = renderSerialized(action.strip, 'original');
    for (let f = 0; f < 4; f += 1) {
      let minX = 64, maxX = -1, minY = 64;
      for (let y = y0; y <= y1; y += 1) {
        for (let x = x0; x <= x1; x += 1) {
          if (strip.rgba[(y * strip.width + f * 64 + x) * 4 + 3]! < 128) continue;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
        }
      }
      const socket = action.sockets[f]!.sockets.head_top!;
      assert.ok(Math.abs(socket.x - Math.round((minX + maxX) / 2)) <= 1, `${id} f${f} head_top.x drift`);
      assert.ok(Math.abs(socket.y - minY) <= 1, `${id} f${f} head_top.y drift`);
    }
  }
});

test('per-frame head tracking keeps airborne jump collar in outfit and crouched chin out of outfit', async (t) => {
  const profile = SIDE_CHIBI_64_PROFILE;
  const cell = profile.cell;
  const [gw, gh] = ARCH_GRID.side_chibi_64.grid;
  const scale = 10;
  const width = gw * scale;
  const height = gh * scale;
  const MAGENTA = [255, 0, 255] as const;
  const SKIN = [245, 200, 170] as const;
  const INK = [12, 12, 12] as const;
  const BASE = [100, 80, 60] as const;
  const TUNIC = [120, 150, 190] as const;
  const COLLAR = [160, 190, 220] as const;
  const HAIR = [120, 75, 40] as const;
  // Draw heights offset by the extractor's 1px virtual-grid sampling bias so
  // locked head_top.y comes out [8, 4, 3, 8]: crouched f0/f3, airborne f1/f2.
  const headTops = [9, 5, 4, 9];
  const footYs = [59, 56, 54, 59];
  const makeSheet = (withOutfit: boolean, withHair: boolean): Uint8Array => {
    const rgba = new Uint8Array(width * height * 4);
    for (let i = 0; i < width * height; i += 1) rgba.set([...MAGENTA, 255], i * 4);
    const paint = (vx: number, vy: number, color: readonly number[]): void => {
      const x0 = Math.round(vx * scale + 0.5), x1 = Math.round((vx + 1) * scale + 0.5) - 1;
      const y0 = Math.round(vy * scale + 0.5), y1 = Math.round((vy + 1) * scale + 0.5) - 1;
      for (let y = Math.max(0, y0); y <= Math.min(height - 1, y1); y += 1) {
        for (let x = Math.max(0, x0); x <= Math.min(width - 1, x1); x += 1) rgba.set([color[0]!, color[1]!, color[2]!, 255], (y * width + x) * 4);
      }
    };
    for (let f = 0; f < 4; f += 1) {
      const cx = ARCH_GRID.side_chibi_64.centers[f]!;
      const headTop = headTops[f]!;
      const footY = footYs[f]!;
      const cellPaint = (x: number, y: number, color: readonly number[]): void => paint(cx + x - 32, y + 34, color);
      const box = (x0: number, y0: number, x1: number, y1: number, fill: readonly number[]): void => {
        for (let y = y0; y <= y1; y += 1) {
          for (let x = x0; x <= x1; x += 1) cellPaint(x, y, x === x0 || x === x1 || y === y0 || y === y1 ? INK : fill);
        }
      };
      box(23, withOutfit ? headTop + 26 : headTop + 25, 41, footY, withOutfit ? TUNIC : BASE);
      box(25, headTop, 39, headTop + 25, SKIN);
      if (withOutfit) {
        for (let y = headTop + 26; y <= headTop + 27; y += 1) for (let x = 24; x <= 40; x += 1) cellPaint(x, y, COLLAR);
      }
      if (withHair) {
        for (let y = headTop; y <= headTop + 2; y += 1) for (let x = 25; x <= 39; x += 1) cellPaint(x, y, HAIR);
        for (let y = headTop + 3; y <= headTop + 12; y += 1) { cellPaint(24, y, HAIR); cellPaint(40, y, HAIR); }
      }
    }
    return encodePng(width, height, rgba);
  };
  const root = await mkdtemp(join(tmpdir(), 'pxs-rig-head-track-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const basePath = join(root, 'base.png');
  const adventurerPath = join(root, 'adventurer.png');
  await writeFile(basePath, makeSheet(false, false));
  await writeFile(adventurerPath, makeSheet(true, true));
  const bundle = await compileRigCharacter({
    id: 'side_chibi_64_head_tracking',
    profile,
    actions: [{ id: 'jump', rawPath: adventurerPath, baseRawPath: basePath, preserveAirLift: true, keyframes: await loadAction('jump') }],
    outfits: [{ id: 'adventurer_tunic', label: 'Adventurer Tunic', rawPaths: { jump: adventurerPath } }],
    gear: [],
  }) as LegacyRigBundle;
  const action = bundle.actions.jump!;
  assert.deepEqual(action.sockets.map((frame) => frame.sockets.head_top!.y), [8, 4, 3, 8]);
  const outfitSet = action.outfits!.adventurer_tunic!;
  const staticNeck = Math.ceil(profile.neckY * cell);
  const isSkin = (r: number, g: number, b: number): boolean => r > 200 && g > 150 && b > 120;
  const isCollar = (r: number, g: number, b: number): boolean => b > r + 5 && r >= 60;
  for (let f = 0; f < 4; f += 1) {
    const outfit = renderOutfitLayer(outfitSet.frames[f]!, outfitSet, 'original');
    const hair = (['hair_bangs', 'hair_back', 'hair_top'] as const).map((key) =>
      renderHairLayer(action.hairLayers!.frames[f]![key], action.hairLayers!, 'original'));
    const headTop = action.sockets[f]!.sockets.head_top!;
    const frameDy = Math.round(headTop.y - 6);
    let outfitSkin = 0;
    let collarInOutfit = 0;
    let collarInHair = 0;
    for (let y = 0; y < cell; y += 1) {
      for (let x = 0; x < cell; x += 1) {
        const p = (y * cell + x) * 4;
        if (outfit.rgba[p + 3]! >= 128) {
          const r = outfit.rgba[p]!, g = outfit.rgba[p + 1]!, b = outfit.rgba[p + 2]!;
          if (isSkin(r, g, b)) outfitSkin += 1;
          if (isCollar(r, g, b) && y >= headTop.y + 25 && y < headTop.y + 31) collarInOutfit += 1;
        }
        for (const layer of hair) {
          if (layer.rgba[p + 3]! < 128) continue;
          if (isCollar(layer.rgba[p]!, layer.rgba[p + 1]!, layer.rgba[p + 2]!)) collarInHair += 1;
        }
      }
    }
    assert.equal(outfitSkin, 0, `frame ${f} skin/chin leaked into outfit`);
    assert.ok(collarInOutfit > 0, `frame ${f} collar missing from outfit`);
    assert.equal(collarInHair, 0, `frame ${f} collar leaked into hair`);
    if (f === 0) assert.equal(staticNeck + frameDy, 34, 'crouched f0 neck cut shifts below static neckY');
    if (f === 2) assert.equal(staticNeck + frameDy, 29, 'airborne f2 neck cut shifts above static neckY');
  }
  const f2Outfit = renderOutfitLayer(outfitSet.frames[2]!, outfitSet, 'original');
  let f2CollarAboveStaticNeck = 0;
  for (let y = 0; y < staticNeck; y += 1) {
    for (let x = 0; x < cell; x += 1) {
      const p = (y * cell + x) * 4;
      if (f2Outfit.rgba[p + 3]! >= 128 && isCollar(f2Outfit.rgba[p]!, f2Outfit.rgba[p + 1]!, f2Outfit.rgba[p + 2]!)) f2CollarAboveStaticNeck += 1;
    }
  }
  assert.ok(f2CollarAboveStaticNeck > 0, 'airborne f2 collar above static neckY must stay in outfit');
  const f0Outfit = renderOutfitLayer(outfitSet.frames[0]!, outfitSet, 'original');
  for (let y = staticNeck; y < staticNeck + 2; y += 1) {
    for (let x = 0; x < cell; x += 1) {
      const p = (y * cell + x) * 4;
      assert.ok(
        f0Outfit.rgba[p + 3]! < 128 || !isSkin(f0Outfit.rgba[p]!, f0Outfit.rgba[p + 1]!, f0Outfit.rgba[p + 2]!),
        `crouched f0 chin leaked into outfit at (${x},${y})`,
      );
    }
  }
});

test('part-mask priors guide semantic palette groups; all 4 LUT presets preserve white highlights', () => {
  const width = 8, height = 1;
  const rgba = new Uint8Array(width * height * 4);
  const colors = [
    [10, 10, 12], [120, 60, 34], [246, 188, 150], [45, 64, 120],
    [210, 156, 40], [252, 252, 248], [70, 110, 60], [190, 60, 70],
  ];
  colors.forEach((rgb, i) => rgba.set([rgb[0]!, rgb[1]!, rgb[2]!, 255], i * 4));
  const indexed = quantizeToIndexed(rgba, width, height, {
    colors: 8,
    partIdMask: { ids: Uint8Array.from([8, 1, 1, 2, 4, 1, 2, 4]), width, height },
  });
  assert.equal(indexed.palette.length, 8);
  assert.ok(indexed.groups.hair.length >= 1);
  assert.ok(indexed.groups.skin.length >= 1);
  assert.ok(indexed.groups.outfit.length >= 1);
  assert.ok(indexed.groups.accent.length >= 1);
  assert.ok(indexed.groups.outline.length >= 1);
  const luts = buildPaletteLuts(indexed);
  assert.deepEqual(PALETTE_PRESET_NAMES, ['original', 'ember', 'frost', 'forest']);
  for (const preset of PALETTE_PRESET_NAMES) assert.equal(luts[preset].length, 8);
  const whiteIndex = indexed.palette.findIndex((p) => p.rgb[0] === 252 && p.rgb[1] === 252);
  assert.ok(whiteIndex >= 0);
  assert.deepEqual(luts.ember[whiteIndex], [255, 244, 226]);
});

test('socket compositor rotates gear at forearm angle, mirrors, and outlines; rig exporter writes indexed PNG + LUT + engines', async (t) => {
  const profile = SIDE_CHIBI_64_PROFILE;
  const emitter = renderSide2Frame(
    JSON.parse(await readFile(join(REPO_ROOT, 'packages/pipeline/actions/side_chibi_64/attack.json'), 'utf8')).frames[0],
    profile,
    0,
    'attack',
  );
  const base = { width: 64, height: 64, rgba: emitter.rgba };
  const gear: GearSprite = {
    width: 3, height: 9, mount: 'weapon_grip', rotateWithSocket: true, defaultAxisDeg: -90,
    anchor: { x: 1.5, y: 7 },
    rgba: (() => { const a = new Uint8Array(3 * 9 * 4); for (let y = 0; y < 9; y += 1) for (let x = 0; x < 3; x += 1) a.set([220, 80, 60, 255], (y * 3 + x) * 4); return a; })(),
  };
  const off = composeRigFrame({ base, sockets: emitter.sockets, attachments: [{ gear, socket: 'hand_R' }], unifiedOutline: false });
  const on = composeRigFrame({ base, sockets: emitter.sockets, attachments: [{ gear, socket: 'hand_R' }], unifiedOutline: true });
  assert.notDeepEqual(on.rgba, off.rgba);
  assert.equal(on.width, 64);
  const mirrored = composeRigFrame({ base, sockets: emitter.sockets, attachments: [{ gear, socket: 'hand_R' }], unifiedOutline: true, flipX: true });
  const expectedMirror = new Uint8Array(on.rgba.length);
  for (let y = 0; y < 64; y += 1) for (let x = 0; x < 64; x += 1) {
    expectedMirror.set(on.rgba.subarray((y * 64 + 63 - x) * 4, (y * 64 + 64 - x) * 4), (y * 64 + x) * 4);
  }
  assert.deepEqual(mirrored.rgba, expectedMirror);

  const root = await mkdtemp(join(tmpdir(), 'pxs-rig-export-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const out = join(root, 'out');
  const result = await exportRigCharacter(RIG_PATH, {
    out, formats: ['png', 'gif', 'frames', 'indexed', 'lut', 'aseprite', 'texturepacker', 'godot', 'manifest'],
    scale: 1, padding: 0, facing: 'e', hideEquipment: false, background: 'transparent', extensions: [],
  });
  assert.equal(result.manifest.schema, 'pxs-gen/rig-export-manifest/1');
  assert.deepEqual(result.manifest.options.actions, MVP_ACTION_IDS);
  assert.equal(result.manifest.actions.length, MVP_ACTION_IDS.length);
  assert.equal(result.manifest.options.outfit, 'adventurer_tunic');
  assert.deepEqual(result.manifest.sheet, { file: 'side_chibi_64_mvp-sheet.png', width: 256, height: 1120 });
  for (const action of result.manifest.actions) {
    assert.notEqual(action.strip, null);
    await access(join(out, action.strip!));
    const strip = decodePng(await readFile(join(out, action.strip!)), { maxDimension: 512 });
    assert.deepEqual([strip.width, strip.height], [256, 80], `${action.id} strip dimensions`);
    assert.notEqual(action.gif, null);
    const gif = await readFile(join(out, action.gif!));
    assert.match(gif.subarray(0, 6).toString('ascii'), /^GIF8[79]a$/, `${action.id} GIF header`);
    assert.equal(action.frames.length, 4, `${action.id} exported frame count`);
    for (const frame of action.frames) {
      assert.notEqual(frame.file, null);
      await access(join(out, frame.file!));
    }
    for (const preset of ['original', 'ember', 'frost', 'forest'] as const) {
      const indexedFile = result.manifest.palettes[preset]!.indexed[action.id]!;
      assert.notEqual(indexedFile, null, `${action.id} ${preset} indexed export`);
      await access(join(out, indexedFile));
      assert.equal(result.manifest.hairLuts[action.id]![preset], null, `${action.id} ${preset} omits hair LUT`);
    }
    assert.deepEqual(result.manifest.hairLayers[action.id], { hair_bangs: null, hair_back: null, hair_top: null }, `${action.id} omits hair layers`);
  }
  const walkPng = decodePng(await readFile(join(out, 'side_chibi_64_mvp-walk.png')), { maxDimension: 512 });
  assert.deepEqual([walkPng.width, walkPng.height], [256, 80]);
  const indexedBytes = await readFile(join(out, 'side_chibi_64_mvp-walk-original-indexed.png'));
  assert.equal(indexedBytes[25], 3);
  const lut = decodePng(await readFile(join(out, 'side_chibi_64_mvp-palette-frost.png')), { maxDimension: 64 });
  assert.equal(lut.height, 1);
  assert.ok(lut.width >= 8 && lut.width <= 24);
  const aseprite = JSON.parse(await readFile(join(out, 'side_chibi_64_mvp.aseprite.json'), 'utf8')) as {
    frames: Record<string, unknown>;
    meta: { frameTags: Array<{ name: string; from: number; to: number; repeat: string }> };
  };
  assert.equal(Object.keys(aseprite.frames).length, MVP_ACTION_IDS.length * 4);
  assert.deepEqual(aseprite.meta.frameTags.map((tag) => tag.name), MVP_ACTION_IDS);
  for (const action of result.manifest.actions) {
    for (const frame of action.frames) assert.ok(Object.hasOwn(aseprite.frames, frame.file!));
  }
  const texturePacker = JSON.parse(await readFile(join(out, 'side_chibi_64_mvp.texturepacker.json'), 'utf8')) as {
    frames: Record<string, unknown>;
    animations: Record<string, string[]>;
  };
  assert.equal(Object.keys(texturePacker.frames).length, MVP_ACTION_IDS.length * 4);
  assert.deepEqual(Object.keys(texturePacker.animations), MVP_ACTION_IDS);
  for (const action of result.manifest.actions) assert.equal(texturePacker.animations[action.id]!.length, 4);
  const godot = await readFile(join(out, 'side_chibi_64_mvp.godot.tres'), 'utf8');
  assert.equal((godot.match(/\[sub_resource type="AtlasTexture"/g) ?? []).length, MVP_ACTION_IDS.length * 4);
  for (const id of MVP_ACTION_IDS) assert.match(godot, new RegExp(`"name": &"${id}"`));
  const bundle = JSON.parse(await readFile(RIG_PATH, 'utf8')) as LegacyRigBundle;
  assert.equal(bundle.viewport.height, 80);
  assert.deepEqual(Object.keys(bundle.actions), MVP_ACTION_IDS);
  assert.deepEqual(Object.keys(bundle.weapons), ['spirit_grimoire']);
  assert.deepEqual(Object.keys(bundle.hats), []);
  assert.deepEqual(bundle.weapons.spirit_grimoire!.nativeSize, [42, 26]);
  for (const id of MVP_ACTION_IDS) assert.ok(bundle.telemetry.extraction[id]!.leak_pct < 0.5, `${id} leak_pct`);
  // Viewer's built-in copy must stay byte-identical to the compiled rig bundle.
  const viewerCopy = await readFile(join(REPO_ROOT, 'packages/viewer/assets/mvp-data.json'));
  assert.equal(Buffer.compare(viewerCopy, await readFile(RIG_PATH)), 0);

  const manifestOnlyOut = join(root, 'manifest-only');
  const manifestOnly = await exportRigCharacter(RIG_PATH, {
    out: manifestOnlyOut, formats: ['indexed', 'manifest'],
    scale: 1, padding: 0, facing: 'e', hideEquipment: false, background: 'transparent', extensions: [],
  });
  assert.equal(manifestOnly.manifest.sheet, null);
  for (const action of manifestOnly.manifest.actions) {
    assert.equal(action.strip, null);
    assert.equal(action.gif, null);
    for (const frame of action.frames) assert.equal(frame.file, null);
  }
  const indexedManifest = JSON.parse(await readFile(join(manifestOnlyOut, 'side_chibi_64_mvp.export.json'), 'utf8')) as RigExportManifest;
  for (const palette of Object.values(indexedManifest.palettes)) {
    assert.equal(palette.lut, null);
    for (const file of Object.values(palette.indexed)) {
      assert.equal(typeof file, 'string');
      await access(join(manifestOnlyOut, file!));
    }
  }
  for (const action of Object.values(indexedManifest.hairLayers)) {
    assert.deepEqual(action, { hair_bangs: null, hair_back: null, hair_top: null });
  }
  for (const action of Object.values(indexedManifest.hairLuts)) {
    for (const file of Object.values(action)) assert.equal(file, null);
  }
  // Hair-layer facing flip coverage runs against a synthetic layered cozy_48_pilot bundle (shipped rigs omit hairLayers).
  const layeredCozyPath = join(root, 'synthetic-layered-cozy.json');
  const cozyBase = JSON.parse(await readFile(COZY_RIG_PATH, 'utf8')) as RigCharacterBundle;
  await writeFile(layeredCozyPath, JSON.stringify(buildSyntheticLayeredCozy(cozyBase)));
  const eastOut = join(root, 'hair-east');
  const westOut = join(root, 'hair-west');
  const baseOptions = { formats: ['indexed'] as const, scale: 1 as const, padding: 0, hideEquipment: false, background: 'transparent' as const, extensions: [] };
  await exportRigCharacter(layeredCozyPath, { ...baseOptions, out: eastOut, facing: 'e', direction: 'E' });
  await exportRigCharacter(layeredCozyPath, { ...baseOptions, out: westOut, facing: 'w', direction: 'E' });
  const eastHair = await readFile(join(eastOut, 'cozy_48_pilot-walk-E-hair_bangs-indexed.png'));
  const westHair = await readFile(join(westOut, 'cozy_48_pilot-walk-E-hair_bangs-indexed.png'));
  assert.notEqual(Buffer.compare(eastHair, westHair), 0);
});

function buildSyntheticLayeredCozy(baseBundle: RigCharacterBundle): RigCharacterBundle {
  const next = structuredClone(baseBundle);
  const cell = next.cell;
  if (next.outfits.cozy_tunic) delete next.outfits.cozy_tunic.composition;
  const walk = next.actions.walk as Extract<SerializedAction, { directions: Record<string, unknown> }>;
  const palette: Array<[number, number, number]> = [[20, 16, 20], [160, 96, 56], [220, 150, 90]];
  const groups = ['outline', 'hair', 'hair'] as const;
  const transparentIndex = 3;
  const luts = {
    original: palette.map((c) => [...c] as [number, number, number]),
    ember: palette.map(([r, g, b]) => [Math.min(255, r + 40), Math.max(0, g - 20), Math.max(0, b - 20)] as [number, number, number]),
    frost: palette.map(([r, g, b]) => [Math.max(0, r - 20), Math.min(255, g + 10), Math.min(255, b + 60)] as [number, number, number]),
    forest: palette.map(([r, g, b]) => [Math.max(0, r - 10), Math.min(255, g + 35), Math.max(0, b - 10)] as [number, number, number]),
  };
  const makeLayer = (paint: (x: number, y: number) => number) => {
    const bytes = new Uint8Array(cell * cell);
    for (let y = 0; y < cell; y += 1) {
      for (let x = 0; x < cell; x += 1) bytes[y * cell + x] = paint(x, y);
    }
    const encoded = encodeRigIndices(bytes, 'raw-b64/1');
    return { width: cell, height: cell, transparentIndex, codec: 'raw-b64/1' as const, indices: encoded.data };
  };
  // Asymmetric bangs ensure E vs mirrored W exports are distinguishable.
  const bangs = makeLayer((x, y) => (y >= 10 && y <= 14 && x >= 18 && x <= 26 ? (x === 18 ? 0 : x <= 21 ? 2 : 1) : transparentIndex));
  const back = makeLayer((x, y) => (y >= 8 && y <= 16 && x >= 16 && x <= 20 ? 1 : transparentIndex));
  const top = makeLayer((x, y) => (y >= 6 && y <= 10 && x >= 19 && x <= 29 ? (y === 6 ? 0 : 1) : transparentIndex));
  for (const direction of ['S', 'E', 'N'] as const) {
    const view = walk.directions[direction];
    if (!view) continue;
    view.hairLayers = {
      transparentIndex,
      palette,
      groups: [...groups],
      luts,
      frames: view.sockets.map((_, idx) => ({ frame: idx + 1, hair_bangs: bangs, hair_back: back, hair_top: top })),
    };
  }
  return next;
}

function sliceFrameFromStrip(strip: { width: number; height: number; rgba: Uint8Array }, cell: number, index: number) {
  const rgba = new Uint8Array(cell * cell * 4);
  for (let y = 0; y < cell; y += 1) {
    const start = (y * strip.width + index * cell) * 4;
    rgba.set(strip.rgba.subarray(start, start + cell * 4), y * cell * 4);
  }
  return { width: cell, height: cell, rgba };
}

function dilateHeadMask(mask: Uint8Array, radius: number): Uint8Array {
  const out = new Uint8Array(64 * 64);
  for (let y = 0; y < 64; y += 1) for (let x = 0; x < 64; x += 1) {
    if (mask[y * 64 + x] !== 1) continue;
    for (let dy = -radius; dy <= radius; dy += 1) for (let dx = -radius; dx <= radius; dx += 1) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && nx < 64 && ny >= 0 && ny < 64) out[ny * 64 + nx] = 1;
    }
  }
  return out;
}

function detectSkinHead(base: { width: number; height: number; rgba: Uint8Array }): { mask: Uint8Array; area: number; bounds: { x0: number; y0: number; x1: number; y1: number } | null } {
  const skin = new Uint8Array(64 * 64);
  for (let y = 0; y < 64; y += 1) for (let x = 0; x < 64; x += 1) {
    const s = (y * 64 + x) * 4;
    if (base.rgba[s + 3]! < 128) continue;
    const r = base.rgba[s]!, g = base.rgba[s + 1]!, b = base.rgba[s + 2]!;
    if (r >= 180 && g >= 140 && b >= 100 && r - g >= 15 && g - b >= 5 && r - b >= 40) skin[y * 64 + x] = 1;
  }
  const eroded = new Uint8Array(64 * 64);
  for (let y = 1; y < 63; y += 1) for (let x = 1; x < 63; x += 1) {
    let solid = 1;
    for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
      if (skin[(y + dy) * 64 + x + dx] !== 1) solid = 0;
    }
    if (solid === 1) eroded[y * 64 + x] = 1;
  }
  const visited = new Uint8Array(64 * 64);
  let best: number[] = [];
  for (let start = 0; start < 64 * 64; start += 1) {
    if (eroded[start] !== 1 || visited[start] === 1) continue;
    const queue = [start];
    visited[start] = 1;
    const pixels: number[] = [];
    for (let head = 0; head < queue.length; head += 1) {
      const p = queue[head]!;
      pixels.push(p);
      const x = p % 64, y = Math.floor(p / 64);
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || nx >= 64 || ny < 0 || ny >= 64) continue;
        const np = ny * 64 + nx;
        if (eroded[np] !== 1 || visited[np] === 1) continue;
        visited[np] = 1;
        queue.push(np);
      }
    }
    if (pixels.length > best.length) best = pixels;
  }
  const core = new Uint8Array(64 * 64);
  for (const p of best) core[p] = 1;
  const restored = dilateHeadMask(core, 3);
  const mask = new Uint8Array(64 * 64);
  let minX = 64, maxX = -1, minY = 64, maxY = -1;
  for (let p = 0; p < 64 * 64; p += 1) {
    if (restored[p] !== 1 || skin[p] !== 1) continue;
    mask[p] = 1;
    const x = p % 64, y = Math.floor(p / 64);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { mask, area: best.length, bounds: maxX >= 0 ? { x0: minX, y0: minY, x1: maxX, y1: maxY } : null };
}

test('MVP ships complete adventurer_tunic with zero hairLayers; layered cozy_48_pilot survives every outfit/hairMode/visibility combo with zero holes', async () => {
  const mvp = JSON.parse(await readFile(RIG_PATH, 'utf8')) as LegacyRigBundle;
  assert.deepEqual(Object.keys(mvp.outfits), ['adventurer_tunic']);
  assert.equal(mvp.outfits.adventurer_tunic!.composition, 'complete');
  assert.equal(mvp.defaultOutfit, 'adventurer_tunic');
  for (const actionId of MVP_ACTION_IDS) {
    const action = mvp.actions[actionId]!;
    assert.equal(action.weaponSocket, 'weapon_float', `${actionId} weaponSocket`);
    assert.equal(action.hairLayers, undefined, `${actionId} omits hairLayers`);
    assert.equal(action.outfits!.adventurer_tunic!.palette.length, 24, `${actionId} 24-color palette`);
  }

  const bundle = buildSyntheticLayeredCozy(JSON.parse(await readFile(COZY_RIG_PATH, 'utf8')) as RigCharacterBundle);
  const cell = bundle.cell;
  const marker = (mode: 'helmet' | 'hat' | 'accessory'): GearSprite => ({
    width: 1, height: 1, mount: 'headwear', anchor: { x: 0, y: 0 }, hairMode: mode, rgba: new Uint8Array(4),
  });
  const visibilityCombos = Array.from({ length: 8 }, (_, mask) => ({
    bangs: Boolean(mask & 1),
    back: Boolean(mask & 2),
    top: Boolean(mask & 4),
  }));
  const walk = bundle.actions.walk as Extract<SerializedAction, { directions: Record<string, unknown> }>;
  for (const direction of ['S', 'E'] as const) {
    const view = walk.directions[direction]!;
    assert.equal(view.hairLayers?.frames.length, 8);
    for (let f = 0; f < 8; f += 1) {
      const frame = view.hairLayers!.frames[f]!;
      const base = sliceFrameFromStrip(renderSerialized(view.strip, 'original'), cell, f);
      const sockets = view.sockets[f]!.sockets;
      const hair = {
        bangs: renderHairLayer(frame.hair_bangs, view.hairLayers!, 'original'),
        back: renderHairLayer(frame.hair_back, view.hairLayers!, 'original'),
        top: renderHairLayer(frame.hair_top, view.hairLayers!, 'original'),
      };
      const baseOnly = composeRigFrame({ base, sockets, hair, hairVisibility: { bangs: false, back: false, top: false } });
      assert.deepEqual(baseOnly.rgba, base.rgba);
      for (const outfitId of ['none', 'cozy_tunic'] as const) {
        const outfitSet = outfitId === 'none' ? undefined : view.outfits![outfitId]!;
        const outfit = outfitSet ? renderOutfitLayer(outfitSet.frames[f]!, outfitSet, 'original') : undefined;
        for (const mode of ['helmet', 'hat', 'accessory'] as const) {
          for (const visibility of visibilityCombos) {
            const out = composeRigFrame({
              base,
              sockets,
              hair,
              ...(outfit ? { outfit } : {}),
              hairVisibility: visibility,
              attachments: [{ gear: marker(mode), socket: 'head_top' }],
            });
            for (let p = 0; p < cell * cell; p += 1) {
              if (base.rgba[p * 4 + 3]! < 128) continue;
              assert.ok(out.rgba[p * 4 + 3]! >= 128, `${direction} f${f} ${outfitId} ${mode} base hole at (${p % cell},${Math.floor(p / cell)})`);
            }
          }
        }
        const hiddenHair = visibilityCombos[0]!;
        const helmet = composeRigFrame({ base, sockets, hair, ...(outfit ? { outfit } : {}), hairVisibility: hiddenHair, attachments: [{ gear: marker('helmet'), socket: 'head_top' }] });
        const hat = composeRigFrame({ base, sockets, hair, ...(outfit ? { outfit } : {}), hairVisibility: hiddenHair, attachments: [{ gear: marker('hat'), socket: 'head_top' }] });
        const accessory = composeRigFrame({ base, sockets, hair, ...(outfit ? { outfit } : {}), hairVisibility: hiddenHair, attachments: [{ gear: marker('accessory'), socket: 'head_top' }] });
        assert.deepEqual(helmet.rgba, hat.rgba);
        assert.deepEqual(hat.rgba, accessory.rgba);
      }
    }
  }
  const sView = walk.directions.S!;
  const frame0 = sView.hairLayers!.frames[0]!;
  assert.ok(sView.hairLayers!.groups.includes('hair'));
  assert.ok(sView.hairLayers!.groups.includes('outline'));
  assert.notDeepEqual(sView.hairLayers!.luts.frost, sView.hairLayers!.luts.original);
  assert.notDeepEqual(
    renderHairLayer(frame0.hair_bangs, sView.hairLayers!, 'frost').rgba,
    renderHairLayer(frame0.hair_bangs, sView.hairLayers!, 'original').rgba,
  );
});

test('MVP complete outfit recolors via semantic LUTs; synthetic layered outfits stay transparent above neckY and cover Z2 below', async (t) => {
  const mvp = JSON.parse(await readFile(RIG_PATH, 'utf8')) as LegacyRigBundle;
  const expectedGroups: Array<'outfit' | 'accent'> = ['outfit', 'accent'];
  let mvpFrostChanged = 0;
  for (const actionId of MVP_ACTION_IDS) {
    const set = mvp.actions[actionId]!.outfits!.adventurer_tunic!;
    for (const group of expectedGroups) assert.ok(set.groups.includes(group), `${actionId} adventurer_tunic needs ${group}`);
    for (let f = 0; f < 4; f += 1) {
      const orig = renderOutfitLayer(set.frames[f]!, set, 'original');
      const frost = renderOutfitLayer(set.frames[f]!, set, 'frost');
      if (frost.rgba.some((value, index) => value !== orig.rgba[index])) mvpFrostChanged += 1;
    }
  }
  assert.ok(mvpFrostChanged > 0, 'MVP adventurer_tunic must recolor under frost LUT');

  // Preserve full layered-outfit neckY cut, Z2 coverage, multi-outfit contrast, and LUT checks with synthetic sheets.
  const profile = SIDE_CHIBI_64_PROFILE;
  const cell = profile.cell;
  const [gw, gh] = ARCH_GRID.side_chibi_64.grid;
  const scale = 10;
  const width = gw * scale;
  const height = gh * scale;
  const makeLayeredCard = (tunic: readonly [number, number, number], collar: readonly [number, number, number]): Uint8Array => {
    const rgba = new Uint8Array(width * height * 4);
    for (let i = 0; i < width * height; i += 1) rgba.set([255, 0, 255, 255], i * 4);
    const paint = (vx: number, vy: number, color: readonly number[]): void => {
      const x0 = Math.round(vx * scale + 0.5), x1 = Math.round((vx + 1) * scale + 0.5) - 1;
      const y0 = Math.round(vy * scale + 0.5), y1 = Math.round((vy + 1) * scale + 0.5) - 1;
      for (let y = Math.max(0, y0); y <= Math.min(height - 1, y1); y += 1) {
        for (let x = Math.max(0, x0); x <= Math.min(width - 1, x1); x += 1) {
          rgba.set([color[0]!, color[1]!, color[2]!, 255], (y * width + x) * 4);
        }
      }
    };
    for (let f = 0; f < 4; f += 1) {
      const cx = ARCH_GRID.side_chibi_64.centers[f]!;
      const cellPaint = (x: number, y: number, color: readonly number[]): void => paint(cx + x - 32, y + 34, color);
      const box = (x0: number, y0: number, x1: number, y1: number, fill: readonly number[]): void => {
        for (let y = y0; y <= y1; y += 1) {
          for (let x = x0; x <= x1; x += 1) cellPaint(x, y, x === x0 || x === x1 || y === y0 || y === y1 ? [12, 12, 12] : fill);
        }
      };
      box(23, 32, 41, 59, tunic);
      box(25, 6, 39, 31, [245, 200, 170]);
      for (let y = 32; y <= 34; y += 1) for (let x = 24; x <= 40; x += 1) cellPaint(x, y, collar);
    }
    return encodePng(width, height, rgba);
  };
  const root = await mkdtemp(join(tmpdir(), 'pxs-layered-outfits-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const basePath = join(root, 'base.png');
  const outfitAPath = join(root, 'outfit_a.png');
  const outfitBPath = join(root, 'outfit_b.png');
  await writeFile(basePath, makeLayeredCard([100, 80, 60], [100, 80, 60]));
  await writeFile(outfitAPath, makeLayeredCard([60, 120, 190], [180, 210, 240]));
  await writeFile(outfitBPath, makeLayeredCard([160, 70, 140], [230, 180, 220]));
  const synthetic = await compileRigCharacter({
    id: 'synthetic_layered_outfits',
    profile,
    actions: [{ id: 'walk', rawPath: outfitAPath, baseRawPath: basePath, keyframes: await loadAction('walk') }],
    outfits: [
      { id: 'outfit_a', label: 'Outfit A', rawPaths: { walk: outfitAPath } },
      { id: 'outfit_b', label: 'Outfit B', rawPaths: { walk: outfitBPath } },
    ],
    gear: [],
  }) as LegacyRigBundle;

  const neckCut = Math.ceil(profile.neckY * cell);
  const walk = synthetic.actions.walk!;
  const refHeadTopY = Math.round(profile.footY - profile.body.headY - profile.body.headRy);
  for (const outfitId of ['outfit_a', 'outfit_b'] as const) {
    const set = walk.outfits![outfitId]!;
    let frostChanged = 0;
    for (let f = 0; f < 4; f += 1) {
      const frameHeadDy = Math.round(walk.sockets[f]!.sockets.head_top!.y - refHeadTopY);
      const frameNeckCut = Math.min(cell, Math.max(0, neckCut + frameHeadDy));
      const base = sliceFrameFromStrip(renderSerialized(walk.strip, 'original'), cell, f);
      const layer = renderOutfitLayer(set.frames[f]!, set, 'original');
      for (let y = 0; y < frameNeckCut; y += 1) {
        for (let x = 0; x < cell; x += 1) {
          assert.ok(layer.rgba[(y * cell + x) * 4 + 3]! < 128, `${outfitId} leaks above shifted neckY at (${x},${y})`);
        }
      }
      for (let y = frameNeckCut; y < cell; y += 1) {
        for (let x = 0; x < cell; x += 1) {
          const p = y * cell + x;
          if (base.rgba[p * 4 + 3]! < 128) continue;
          assert.ok(layer.rgba[p * 4 + 3]! >= 128, `${outfitId} exposes base_body below shifted neckY at (${x},${y})`);
        }
      }
      const frost = renderOutfitLayer(set.frames[f]!, set, 'frost');
      if (frost.rgba.some((value, index) => value !== layer.rgba[index])) frostChanged += 1;
    }
    assert.ok(frostChanged > 0, `${outfitId} must recolor under frost LUT`);
  }
  const renderedA = renderOutfitLayer(walk.outfits!.outfit_a!.frames[0]!, walk.outfits!.outfit_a!, 'original');
  const renderedB = renderOutfitLayer(walk.outfits!.outfit_b!.frames[0]!, walk.outfits!.outfit_b!, 'original');
  assert.notDeepEqual(renderedA.rgba, renderedB.rgba);
});

 test('weapon sockets stay float-only on MVP; synthetic hand_R/float carry overrides and forearm rotation work', async () => {
   const bundle = JSON.parse(await readFile(RIG_PATH, 'utf8')) as LegacyRigBundle;
   const walk = bundle.actions.walk!;
   for (const id of MVP_ACTION_IDS) assert.equal(bundle.actions[id]!.weaponSocket, 'weapon_float', `${id} MVP float socket`);
   const attackSpec = await loadAction('attack');
   const attackSockets = emitAction({ action: attackSpec, profile: SIDE_CHIBI_64_PROFILE }).sockets.frames;
   const attack = { ...structuredClone(walk), id: 'attack', weaponSocket: 'hand_R' as const, sockets: attackSockets };
  const floatPoses = walk.sockets.map((frame) => frame.sockets.weapon_float!);
  const ys = floatPoses.map((pose) => pose.y);
  const xs = floatPoses.map((pose) => pose.x);
  assert.equal(new Set(xs).size, 1);
  assert.ok(new Set(ys).size > 1, 'weapon_float must bob vertically');
  assert.ok(Math.max(...ys) - Math.min(...ys) <= 2, 'weapon_float bob must stay within 1..2px');
  assert.ok(floatPoses.every((pose) => pose.angleDeg === 0 && pose.layer === 'back'));
  const floatOffsetX = SIDE_CHIBI_64_PROFILE.sockets.weapon_float!.offset?.x ?? 0;
  const floatOffsetY = SIDE_CHIBI_64_PROFILE.sockets.weapon_float!.offset?.y ?? 0;
  assert.ok(floatOffsetX <= -9 && floatOffsetX >= -11 && floatOffsetY >= 0 && floatOffsetY <= 5, 'weapon_float offset stays tightly tucked behind the shoulder');
  const backs = walk.sockets.map((frame) => frame.sockets.back!);
  assert.ok(
    floatPoses.every((pose, i) => pose.x < backs[i]!.x && backs[i]!.x - pose.x <= 10 && Math.abs(pose.y - backs[i]!.y) <= 6 && pose.z < backs[i]!.z),
    'weapon_float sits close behind the back socket plane',
  );

  assert.equal(resolveWeaponCarry(undefined, 'iron_sword', walk.weaponSocket), 'float');
  assert.equal(resolveWeaponCarry(undefined, 'iron_sword', attack.weaponSocket), 'hand');
  assert.equal(resolveWeaponCarry(undefined, 'spirit_grimoire', bundle.actions.cast!.weaponSocket), 'float');
  assert.equal(weaponSocketForCarry('float'), 'weapon_float');
  assert.equal(weaponSocketForCarry('back'), 'back');
  assert.equal(weaponSocketForCarry('hand'), 'hand_R');
  assert.equal(weaponSlotForCarry('float'), 'weapon_float');
  assert.equal(weaponSlotForCarry('hand'), 'weapon');

  const sword = {
    ...structuredClone(bundle.weapons.spirit_grimoire!),
    id: 'iron_sword',
    mount: 'weapon_grip' as const,
    socket: 'hand_R' as const,
    rotateWithSocket: true,
    defaultAxisDeg: -90,
  };
  const geometry = {
    offset: sword.offset,
    anchor: sword.anchor,
    rotateWithSocket: sword.rotateWithSocket,
    defaultAxisDeg: sword.defaultAxisDeg,
    scale: 1,
  };
  const ws = walk.sockets[0]!.sockets;
  const as = attack.sockets[0]!.sockets;
  const floatResolved = resolveGearSlot(undefined, 'weapon_float', geometry, ws.weapon_float!, 'walk', 0, 'iron_sword');
  assert.equal(floatResolved.rotationDeg, 0);
  assert.equal(floatResolved.layer, 'back');
  const handResolved = resolveGearSlot(undefined, 'weapon', geometry, as.hand_R!, 'attack', 0, 'iron_sword');
  assert.equal(handResolved.rotationDeg, as.hand_R!.angleDeg - sword.defaultAxisDeg);
  const attackRotations = attack.sockets.map((frame) => resolveGearSlot(undefined, 'weapon', geometry, frame.sockets.hand_R!, 'attack', 0, 'iron_sword').rotationDeg);
  assert.ok(new Set(attackRotations).size > 1, 'attack hand_R must follow forearm rotation');

  const toHand = validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', items: { iron_sword: { all: { carryMode: 'hand' } } } });
  assert.equal(resolveWeaponCarry(toHand, 'iron_sword', 'weapon_float'), 'hand');
  assert.equal(resolveWeaponCarry(toHand, 'iron_sword', 'hand_R'), 'hand');
  assert.throws(
    () => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', items: { iron_sword: { all: { carryMode: 'side' } } } }),
    { code: 'SLOTS_INVALID' },
  );
  const floatCalibrated = validateSlotOverrides({
    schemaVersion: 'pxs-slot-overrides/1',
    slots: { weapon_float: { all: { offset: { x: 2, y: -1 }, rotationDeg: 6, layer: 'front' } } },
    items: { iron_sword: { all: { carryMode: 'float' } } },
  });
  const calibrated = resolveGearSlot(floatCalibrated, 'weapon_float', geometry, ws.weapon_float!, 'walk', 0, 'iron_sword');
  assert.equal(calibrated.offsetX, sword.offset.x + 2);
  assert.equal(calibrated.offsetY, sword.offset.y - 1);
  assert.equal(calibrated.rotationDeg, 6);
  assert.equal(calibrated.layer, 'front');

  const cell = bundle.cell;
  const base = sliceFrameFromStrip(renderSerialized(walk.strip, 'original'), cell, 0);
  const sockets = ws as Parameters<typeof composeRigFrame>[0]['sockets'];
  const sprite = gearToSprite(sword, 'original');
  const floated = composeRigFrame({
    base,
    sockets,
    attachments: [{
      gear: sprite,
      socket: 'weapon_float',
      layer: floatResolved.layer,
      offset: { x: floatResolved.offsetX, y: floatResolved.offsetY },
      rotationDeg: floatResolved.rotationDeg,
    }],
  });
  let maxX = -1, diffPixels = 0;
  for (let p = 0; p < cell * cell; p += 1) {
    if (floated.rgba[p * 4 + 3] === base.rgba[p * 4 + 3]
      && floated.rgba[p * 4] === base.rgba[p * 4]
      && floated.rgba[p * 4 + 1] === base.rgba[p * 4 + 1]
      && floated.rgba[p * 4 + 2] === base.rgba[p * 4 + 2]) continue;
    diffPixels += 1;
    const x = p % cell;
    if (x > maxX) maxX = x;
  }
  assert.ok(diffPixels > 0);
  assert.ok(maxX < 25, 'floating weapon must stay behind/left of the body');
  const attackBase = sliceFrameFromStrip(renderSerialized(attack.strip, 'original'), cell, 0);
  const held = composeRigFrame({
    base: attackBase,
    sockets: as as Parameters<typeof composeRigFrame>[0]['sockets'],
    attachments: [{
      gear: sprite,
      socket: 'hand_R',
      layer: handResolved.layer,
      offset: { x: handResolved.offsetX, y: handResolved.offsetY },
      rotationDeg: handResolved.rotationDeg,
    }],
  });
  assert.notDeepEqual(held.rgba, attackBase.rgba);
  assert.notDeepEqual(held.rgba, floated.rgba);
});

test('MVP omits hairLayers; layered cozy_48_pilot hair overlays stay off lower body regions', async () => {
   const mvp = JSON.parse(await readFile(RIG_PATH, 'utf8')) as LegacyRigBundle;
   assert.deepEqual(Object.keys(mvp.actions), MVP_ACTION_IDS);
   for (const actionId of MVP_ACTION_IDS) {
     assert.equal(mvp.actions[actionId]!.hairLayers, undefined, `${actionId} omits hairLayers`);
   }

   const cozy = buildSyntheticLayeredCozy(JSON.parse(await readFile(COZY_RIG_PATH, 'utf8')) as RigCharacterBundle);
   const cell = cozy.cell;
   const headCut = Math.ceil(COZY_48_PROFILE.headHairSplit.headBox.y1 * cell);
   const walk = cozy.actions.walk as Extract<SerializedAction, { directions: Record<string, unknown> }>;
   let overlayPixels = 0;
   for (const direction of ['S', 'E', 'N'] as const) {
     const view = walk.directions[direction]!;
     for (let f = 0; f < view.sockets.length; f += 1) {
       const hair = (['hair_bangs', 'hair_back', 'hair_top'] as const).map((key) =>
         renderHairLayer(view.hairLayers!.frames[f]![key], view.hairLayers!, 'original'));
       for (let y = 0; y < cell; y += 1) for (let x = 0; x < cell; x += 1) {
         if (!hair.some((layer) => layer.rgba[(y * cell + x) * 4 + 3]! >= 128)) continue;
         overlayPixels += 1;
         assert.ok(y < headCut + 2, `cozy_48_pilot ${direction} f${f + 1} hair leaks below headBox at ${x},${y}`);
       }
     }
   }
   assert.ok(overlayPixels > 0, 'hair overlay assertion must inspect visible hair pixels');
 });

test('head_top sockets stay locked to the detected head across all 14 MVP actions and frames', async () => {
  const bundle = JSON.parse(await readFile(RIG_PATH, 'utf8')) as LegacyRigBundle;
  assert.deepEqual(Object.keys(bundle.actions), MVP_ACTION_IDS);
  for (const actionId of MVP_ACTION_IDS) {
    const action = bundle.actions[actionId]!;
    const strip = renderSerialized(action.strip, 'original');
    for (let frame = 0; frame < action.sockets.length; frame += 1) {
      const head = detectSkinHead(sliceFrameFromStrip(strip, bundle.cell, frame));
      assert.ok(head.bounds, `${actionId} f${frame + 1} must detect a head`);
      const targetX = Math.round((head.bounds.x0 + head.bounds.x1) / 2);
      const targetY = Math.max(0, head.bounds.y0 - 1);
      const socket = action.sockets[frame]!.sockets.head_top!;
      assert.ok(Math.abs(socket.x - targetX) <= 1, `${actionId} f${frame + 1} head_top.x drift`);
      assert.ok(Math.abs(socket.y - targetY) <= 1, `${actionId} f${frame + 1} head_top.y drift`);
    }
  }
});

test('slot overrides validate strictly, resolve gear/hair placement, and round-trip through rig export', async (t) => {
  const valid = validateSlotOverrides({
    schemaVersion: 'pxs-slot-overrides/1',
    slots: {
      weapon: {
        all: { offset: { x: 2, y: -1 }, anchor: { x: 5, y: 18 }, rotationDeg: 10, layer: 'back', scale: 1.5 },
        frames: { walk: { '0': { dx: 1, dy: 2, angleDeg: -20, layer: 'front' } } },
      },
      headgear: { all: { offset: { y: 3 } } },
      hair_top: {
        all: { offset: { x: 1, y: 2 }, rotationDeg: 5 },
        frames: { attack_unarmed: { '2': { dx: -2, dy: 3, angleDeg: 9 } } },
      },
    },
    items: {
      knight_helm: {
        all: { offset: { x: -2, y: -2 }, anchor: { x: 16, y: 14 }, rotationDeg: 6, layer: 'back', scale: 1.25, hairMode: 'accessory' },
        frames: { walk: { '0': { dx: 4, dy: -3, angleDeg: 15, layer: 'front' } } },
      },
      wizard_hat: { all: { offset: { x: 7, y: 1 } } },
    },
    vfx: {
      walk: [],
      attack_unarmed: [
        { vfxId: 'slash_arc', layer: 'front', triggerFrame: 0, endFrame: 2, offset: { x: 2, y: -1 }, anchor: 'hand_R' },
        { vfxId: 'impact_glow', layer: 'back', triggerFrame: 1, anchor: { x: 4, y: 5 } },
      ],
    },
  }, { actionIds: ['walk', 'attack_unarmed'] });
  assert.deepEqual(valid.vfx?.walk, [], 'explicit empty VFX override array is preserved');
  assert.throws(() => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', slots: { weapon: { all: { hidesHairTop: false } } } }), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', slots: { weapon: { all: { hairMode: 'helmet' } } } }), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', items: { knight_helm: { all: { hairMode: 'crown' } } } }), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides(JSON.parse('{"schemaVersion":"pxs-slot-overrides/1","items":{"__proto__":{"all":{"rotationDeg":1}}}}')), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides(JSON.parse('{"schemaVersion":"pxs-slot-overrides/1","items":{"constructor":{"all":{"rotationDeg":1}}}}')), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', items: { unknown_item: { all: { offset: { x: 1 } } } } }, { itemIds: ['knight_helm'] }), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', slots: { bad: {} } }), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', slots: { weapon: { all: { offset: { x: 999 } } } } }), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', slots: { weapon: { all: { rotationDeg: 361 } } } }), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', slots: { weapon: { frames: { attack: { '0': { dx: 1 } } } } } }, { actionIds: ['walk'] }), { code: 'SLOTS_INVALID' });

  const bundle = JSON.parse(await readFile(RIG_PATH, 'utf8')) as LegacyRigBundle;
  const cozyHat = (JSON.parse(await readFile(COZY_RIG_PATH, 'utf8')) as RigCharacterBundle).hats.cozy_hat!;
  bundle.hats = {
    knight_helm: { ...structuredClone(cozyHat), id: 'knight_helm', label: 'Knight Helm', hairMode: 'helmet' },
    wizard_hat: { ...structuredClone(cozyHat), id: 'wizard_hat', label: 'Wizard Hat', hairMode: 'hat' },
  };
  bundle.weapons.iron_sword = {
    ...structuredClone(bundle.weapons.spirit_grimoire!),
    id: 'iron_sword',
    label: 'Iron Sword',
    mount: 'weapon_grip',
    socket: 'hand_R',
    rotateWithSocket: true,
    defaultAxisDeg: -90,
  };
  const sword = bundle.weapons.iron_sword!;
  const walkSocket = bundle.actions.walk!.sockets[0]!.sockets.hand_R!;
  const resolved = resolveGearSlot(valid, 'weapon', sword, walkSocket, 'walk', 0);
  assert.equal(resolved.offsetX, sword.offset.x + 3);
  assert.equal(resolved.offsetY, sword.offset.y + 1);
  assert.equal(resolved.anchorX, 5);
  assert.equal(resolved.anchorY, 18);
  assert.equal(resolved.layer, 'front');
  assert.equal(resolved.rotationDeg, walkSocket.angleDeg - sword.defaultAxisDeg + 10 - 20);
  assert.equal(resolved.scale, 1.5);
  const helm = bundle.hats.knight_helm!;
  const headSocket = bundle.actions.walk!.sockets[0]!.sockets.head_top!;
  const itemResolved = resolveGearSlot(valid, 'headgear', helm, headSocket, 'walk', 0, 'knight_helm');
  assert.equal(itemResolved.offsetX, helm.offset.x - 2 + 4);
  assert.equal(itemResolved.offsetY, helm.offset.y - 2 + 3 - 3);
  assert.equal(itemResolved.anchorX, 16);
  assert.equal(itemResolved.anchorY, 14);
  assert.equal(itemResolved.rotationDeg, 6 + 15);
  assert.equal(itemResolved.layer, 'front');
  assert.equal(itemResolved.scale, 1.25);
  assert.equal(itemResolved.hairMode, 'accessory');
  const wizard = bundle.hats.wizard_hat!;
  const wizardResolved = resolveGearSlot(valid, 'headgear', wizard, headSocket, 'walk', 0, 'wizard_hat');
  assert.equal(wizardResolved.offsetX, wizard.offset.x + 7);
  assert.equal(wizardResolved.offsetY, wizard.offset.y + 1 + 3);
  assert.equal(wizardResolved.hairMode, 'hat');
  const legacyOverride = validateSlotOverrides({
    schemaVersion: 'pxs-slot-overrides/1',
    items: { knight_helm: { all: { hidesHairTop: false } } },
  });
  assert.equal(resolveGearSlot(legacyOverride, 'headgear', helm, headSocket, 'walk', 0, 'knight_helm').hairMode, 'accessory');
  assert.equal(resolveGearSlot(undefined, 'headgear', helm, headSocket, 'walk', 0, 'knight_helm').hairMode, 'helmet');
  const hairFixed = resolveHairTopSlot(valid, 'attack_unarmed', 2);
  assert.equal(hairFixed.dx, -1);
  assert.equal(hairFixed.dy, 5);
  assert.equal(hairFixed.rotationDeg, 14);
  assert.equal(hairFixed.active, true);
  const applied = applySlotOverrides(bundle, valid);
  assert.deepEqual(applied.slotOverrides, valid);
  assert.equal(bundle.slotOverrides, undefined);

  const root = await mkdtemp(join(tmpdir(), 'pxs-rig-slots-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const slotsFile = join(root, 'slot-overrides.json');
  await writeFile(slotsFile, JSON.stringify(valid), 'utf8');
  const tempRigPath = join(root, 'side_chibi_64_mvp.json');
  await writeFile(tempRigPath, JSON.stringify(bundle), 'utf8');
  const out = join(root, 'out');
  const result = await exportRigCharacter(tempRigPath, {
    out, formats: ['manifest', 'zip'], scale: 1, padding: 0, facing: 'e', hideEquipment: false,
    background: 'transparent', extensions: [], slotsFile,
  });
  assert.equal(result.manifest.slotOverrides?.schemaVersion, 'pxs-slot-overrides/1');
  assert.deepEqual(result.manifest.hairLayers.walk, { hair_bangs: null, hair_back: null, hair_top: null });
  assert.deepEqual(result.manifest.slotOverrides?.slots.weapon?.all?.anchor, { x: 5, y: 18 });
  assert.deepEqual(result.manifest.slotOverrides?.items?.knight_helm?.all?.anchor, { x: 16, y: 14 });
  assert.deepEqual(result.manifest.slotOverrides?.vfx, valid.vfx);
  const exportedOverrides = JSON.parse(await readFile(join(out, 'slot-overrides.json'), 'utf8')) as unknown;
  assert.deepEqual(exportedOverrides, valid);
  const zipEntries = readZipEntries(await readFile(join(out, 'side_chibi_64_mvp.zip')));
  const zippedRig = JSON.parse(zipEntries['rig.json']!.toString('utf8')) as LegacyRigBundle;
  assert.deepEqual(zippedRig.slotOverrides, valid);
  const nonRigPath = join(root, 'not-a-rig.json');
  await writeFile(nonRigPath, JSON.stringify({ schemaVersion: 'pxs-gen/2.0', id: 'legacy' }), 'utf8');
  await assert.rejects(
    () => exportRigCharacter(nonRigPath, {
      out: join(root, 'non-rig-out'), formats: ['manifest'], scale: 1, padding: 0, facing: 'e',
      hideEquipment: false, background: 'transparent', extensions: [], slotsFile,
    }),
    { code: 'WORKSPACE_INVALID', message: /is not a pxs-rig-character\/1 bundle/ },
  );
});

test('slot overrides enforce strict per-action VFX refs and keep empty overrides exact', () => {
  assert.deepEqual(emptySlotOverrides(), { schemaVersion: 'pxs-slot-overrides/1', slots: {} });
  assert.equal(Object.hasOwn(emptySlotOverrides(), 'vfx'), false, 'emptySlotOverrides does not add an empty vfx key');
  const base = { schemaVersion: 'pxs-slot-overrides/1', slots: {} };
  const rejectsWith = (payload: unknown, expectedPath: string, options?: { actionIds?: readonly string[] }) => {
    assert.throws(() => validateSlotOverrides(payload, options), (error: unknown) => {
      const candidate = error as { code?: string; issues?: { path?: string; message?: string }[] };
      return candidate.code === 'SLOTS_INVALID'
        && Array.isArray(candidate.issues)
        && candidate.issues.some((issue) => issue.path === expectedPath);
    }, `expected ${expectedPath}`);
  };
  rejectsWith({ ...base, extra: true }, '$.extra');
  rejectsWith({ ...base, vfx: { idle: [{ vfxId: 'arc', layer: 'front', triggerFrame: 0, extra: 1 }] } }, '$.vfx.idle.0.extra');
  rejectsWith({ ...base, vfx: { idle: [{ vfxId: '', layer: 'front', triggerFrame: 0 }] } }, '$.vfx.idle.0.vfxId');
  rejectsWith({ ...base, vfx: { idle: [{ vfxId: 'arc', layer: 'middle', triggerFrame: 0 }] } }, '$.vfx.idle.0.layer');
  rejectsWith({ ...base, vfx: { idle: [{ vfxId: 'arc', layer: 'front', triggerFrame: -1 }] } }, '$.vfx.idle.0.triggerFrame');
  rejectsWith({ ...base, vfx: { idle: [{ vfxId: 'arc', layer: 'front', triggerFrame: 0.5 }] } }, '$.vfx.idle.0.triggerFrame');
  rejectsWith({ ...base, vfx: { idle: [{ vfxId: 'arc', layer: 'front', triggerFrame: 0, endFrame: 1.5 }] } }, '$.vfx.idle.0.endFrame');
  rejectsWith({ ...base, vfx: { idle: [{ vfxId: 'arc', layer: 'front', triggerFrame: 1, endFrame: 0 }] } }, '$.vfx.idle.0.endFrame');
  rejectsWith({ ...base, vfx: { idle: [{ vfxId: 'arc', layer: 'front', triggerFrame: 0, offset: { x: Number.NaN, y: 0 } }] } }, '$.vfx.idle.0.offset.x');
  rejectsWith({ ...base, vfx: { idle: [{ vfxId: 'arc', layer: 'front', triggerFrame: 0, offset: { x: 1 } }] } }, '$.vfx.idle.0.offset.y');
  rejectsWith({ ...base, vfx: { idle: [{ vfxId: 'arc', layer: 'front', triggerFrame: 0, offset: { x: 1, y: 0, extra: 1 } }] } }, '$.vfx.idle.0.offset.extra');
  rejectsWith({ ...base, vfx: { idle: [{ vfxId: 'arc', layer: 'front', triggerFrame: 0, anchor: 42 }] } }, '$.vfx.idle.0.anchor');
  rejectsWith({ ...base, vfx: { idle: [{ vfxId: 'arc', layer: 'front', triggerFrame: 0, anchor: '' }] } }, '$.vfx.idle.0.anchor');
  rejectsWith({ ...base, vfx: { idle: [{ vfxId: 'arc', layer: 'front', triggerFrame: 0, anchor: { x: 1, y: Infinity } }] } }, '$.vfx.idle.0.anchor.y');
  rejectsWith({ ...base, vfx: { idle: 'arc' } }, '$.vfx.idle');
  rejectsWith({ ...base, vfx: { 'bad action': [] } }, '$.vfx.bad action');
  rejectsWith({ ...base, vfx: { attack: [] } }, '$.vfx.attack', { actionIds: ['idle'] });
  for (const actionId of ['__proto__', 'constructor', 'prototype'] as const) {
    const payload = actionId === '__proto__'
      ? JSON.parse('{"schemaVersion":"pxs-slot-overrides/1","slots":{},"vfx":{"__proto__":[]}}') as unknown
      : { ...base, vfx: { [actionId]: [] } };
    rejectsWith(payload, `$.vfx.${actionId}`);
  }
  const emptyMap = validateSlotOverrides({ ...base, vfx: {} });
  assert.deepEqual(emptyMap, { schemaVersion: 'pxs-slot-overrides/1', slots: {} });
});

test('rig exporter composes the selected outfit and rejects retired/unknown outfit ids', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-rig-outfit-export-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const outputs: Record<string, Buffer> = {};
  for (const outfit of ['none', 'adventurer_tunic']) {
    const out = join(root, outfit);
    await exportRigCharacter(RIG_PATH, {
      out, formats: ['png'], scale: 1, padding: 0, facing: 'e', hideEquipment: false,
      background: 'transparent', extensions: [], outfit,
    });
    outputs[outfit] = await readFile(join(out, 'side_chibi_64_mvp-walk.png'));
  }
  assert.notEqual(Buffer.compare(outputs.none!, outputs.adventurer_tunic!), 0);
  for (const invalidOutfit of ['mage_robe', 'unknown_outfit']) {
    await assert.rejects(
      () => exportRigCharacter(RIG_PATH, {
        out: join(root, invalidOutfit), formats: ['png'], scale: 1, padding: 0, facing: 'e', hideEquipment: false,
        background: 'transparent', extensions: [], outfit: invalidOutfit,
      }),
      { code: 'WORKSPACE_INVALID' },
    );
  }

  // Multi-outfit export contrast preserved with an inline synthetic two-outfit bundle.
  const baseRig = JSON.parse(await readFile(RIG_PATH, 'utf8')) as LegacyRigBundle;
  const secondSet = structuredClone(baseRig.actions.walk!.outfits!.adventurer_tunic!);
  secondSet.luts.original = secondSet.luts.frost;
  const twoOutfitRig: LegacyRigBundle = {
    ...structuredClone(baseRig),
    id: 'two_outfit_export',
    outfits: {
      adventurer_tunic: { id: 'adventurer_tunic', label: 'Adventurer Tunic', composition: 'complete' },
      alt_tunic: { id: 'alt_tunic', label: 'Alt Tunic', composition: 'complete' },
    },
    actions: {
      walk: {
        ...structuredClone(baseRig.actions.walk!),
        outfits: {
          adventurer_tunic: structuredClone(baseRig.actions.walk!.outfits!.adventurer_tunic!),
          alt_tunic: secondSet,
        },
      },
    },
  };
  const twoOutfitPath = join(root, 'two-outfit.json');
  await writeFile(twoOutfitPath, JSON.stringify(twoOutfitRig), 'utf8');
  await exportRigCharacter(twoOutfitPath, {
    out: join(root, 'two-a'), formats: ['png'], scale: 1, padding: 0, facing: 'e', hideEquipment: false,
    background: 'transparent', extensions: [], outfit: 'adventurer_tunic',
  });
  await exportRigCharacter(twoOutfitPath, {
    out: join(root, 'two-b'), formats: ['png'], scale: 1, padding: 0, facing: 'e', hideEquipment: false,
    background: 'transparent', extensions: [], outfit: 'alt_tunic',
  });
  assert.notEqual(
    Buffer.compare(
      await readFile(join(root, 'two-a', 'two_outfit_export-walk.png')),
      await readFile(join(root, 'two-b', 'two_outfit_export-walk.png')),
    ),
    0,
  );
});

test('preview is read-only by default; --slots-file enables strict validated loopback saves', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-viewer-slots-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const distDir = join(root, 'dist');
  await mkdir(join(distDir, 'runtime', 'src'), { recursive: true });
  await writeFile(join(distDir, 'runtime', 'src', 'index.js'), 'export {};\n', 'utf8');

  const readOnly = await createViewerServer({ port: 0, distDir });
  try {
    const get = await fetch(`${readOnly.url}api/slots`);
    assert.equal(get.status, 403);
    assert.equal((await get.json() as { code?: string }).code, 'VIEWER_SLOTS_READ_ONLY');
    const put = await fetch(`${readOnly.url}api/slots`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ schemaVersion: 'pxs-slot-overrides/1', slots: {} }),
    });
    assert.equal(put.status, 403);
  } finally {
    await readOnly.close();
  }

  const slotsFile = join(root, 'slot-overrides.json');
  const live = await createViewerServer({ port: 0, distDir, slotsFile });
  try {
    const initial = await fetch(`${live.url}api/slots`);
    assert.equal(initial.status, 200);
    assert.deepEqual(await initial.json(), { schemaVersion: 'pxs-slot-overrides/1', slots: {} });
    const invalid = await fetch(`${live.url}api/slots`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ schemaVersion: 'pxs-slot-overrides/1', slots: { weapon: { all: { offset: { x: 999 } } } } }),
    });
    assert.equal(invalid.status, 400);
    assert.equal((await invalid.json() as { code?: string }).code, 'VIEWER_SLOTS_INVALID');
  const payload = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: { weapon: { all: { offset: { x: 2, y: -1 } } } },
    items: { cozy_hat: { all: { offset: { x: -2, y: -2 }, hairMode: 'helmet' } } },
    vfx: {
      idle: [],
      attack: [{ vfxId: 'slash_arc', layer: 'front', triggerFrame: 0, endFrame: 2, offset: { x: 1, y: -1 }, anchor: { x: 3, y: 4 } }],
    },
  };
  const saved = await fetch(`${live.url}api/slots`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  assert.equal(saved.status, 200);
  assert.deepEqual(await saved.json(), payload);
  assert.deepEqual(JSON.parse(await readFile(slotsFile, 'utf8')), payload);
  const badHairMode = await fetch(`${live.url}api/slots`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ schemaVersion: 'pxs-slot-overrides/1', items: { cozy_hat: { all: { hairMode: 'crown' } } } }),
  });
  assert.equal(badHairMode.status, 400);
  assert.equal((await badHairMode.json() as { code?: string }).code, 'VIEWER_SLOTS_INVALID');
  const badCarryMode = await fetch(`${live.url}api/slots`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ schemaVersion: 'pxs-slot-overrides/1', items: { iron_sword: { all: { carryMode: 'side' } } } }),
  });
  assert.equal(badCarryMode.status, 400);
  assert.equal((await badCarryMode.json() as { code?: string }).code, 'VIEWER_SLOTS_INVALID');
  const badVfx = await fetch(`${live.url}api/slots`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ schemaVersion: 'pxs-slot-overrides/1', slots: {}, vfx: { idle: [{ vfxId: '', layer: 'front', triggerFrame: 0 }] } }),
  });
  assert.equal(badVfx.status, 400);
  assert.equal((await badVfx.json() as { code?: string }).code, 'VIEWER_SLOTS_INVALID');
  const forbiddenVfx = await fetch(`${live.url}api/slots`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: '{"schemaVersion":"pxs-slot-overrides/1","slots":{},"vfx":{"__proto__":[]}}',
  });
  assert.equal(forbiddenVfx.status, 400);
  assert.equal((await forbiddenVfx.json() as { code?: string }).code, 'VIEWER_SLOTS_INVALID');
  const wrongType = await fetch(`${live.url}api/slots`, {
    method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(payload),
  });
  assert.equal(wrongType.status, 415);
  assert.equal((await wrongType.json() as { code?: string }).code, 'VIEWER_SLOTS_CONTENT_TYPE');
  const oversized = await fetch(`${live.url}api/slots`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, padding: 'x'.repeat(64 * 1024 + 16) }),
  });
  assert.equal(oversized.status, 413);
  assert.equal((await oversized.json() as { code?: string }).code, 'VIEWER_SLOTS_TOO_LARGE');
  assert.deepEqual(JSON.parse(await readFile(slotsFile, 'utf8')), payload, 'rejected VFX/content-type/size payloads do not corrupt stored overrides');
  const postAttempt = await fetch(`${live.url}api/slots`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  assert.equal(postAttempt.status, 405);
  assert.equal((await postAttempt.json() as { code?: string }).code, 'VIEWER_METHOD');
  const floatPayload = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: { weapon_float: { all: { offset: { x: -2, y: 1 }, layer: 'back' } } },
    items: { iron_sword: { all: { carryMode: 'float' } } },
  };
  const savedFloat = await fetch(`${live.url}api/slots`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(floatPayload),
  });
  assert.equal(savedFloat.status, 200);
  assert.deepEqual(await savedFloat.json(), floatPayload);
  const proto = await fetch(`${live.url}api/slots`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: '{"schemaVersion":"pxs-slot-overrides/1","items":{"__proto__":{"all":{"rotationDeg":1}}}}',
  });
  assert.equal(proto.status, 400);
  assert.equal((await proto.json() as { code?: string }).code, 'VIEWER_SLOTS_INVALID');
  } finally {
    await live.close();
  }

  const realFile = join(root, 'real.json');
  await writeFile(realFile, '{}', 'utf8');
  const linkFile = join(root, 'link.json');
  await symlink(realFile, linkFile);
  await assert.rejects(() => createViewerServer({ port: 0, distDir, slotsFile: linkFile }), { code: 'VIEWER_SLOTS_PATH_INVALID' });
});

test('per-rig /api/slots namespaces overrides per rig, survives reload, and keeps legacy single-rig contract', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-viewer-rig-slots-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const distDir = join(root, 'dist');
  await mkdir(join(distDir, 'runtime', 'src'), { recursive: true });
  await writeFile(join(distDir, 'runtime', 'src', 'index.js'), 'export {};\n', 'utf8');
  const slotsFile = join(root, 'slot-overrides.json');
  const payloadA = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: { weapon: { all: { offset: { x: 4, y: -3 } } } },
    vfx: { idle: [], attack: [{ vfxId: 'slash_arc', layer: 'front', triggerFrame: 0, endFrame: 2, anchor: 'hand_R' }] },
  };
  const payloadB = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: { weapon_float: { all: { offset: { x: -9, y: 6 }, layer: 'back' } } },
    vfx: { walk: [{ vfxId: 'dust_puff', layer: 'back', triggerFrame: 1, offset: { x: -1, y: 2 } }] },
  };

  const readOnly = await createViewerServer({ port: 0, distDir });
  try {
    const get = await fetch(`${readOnly.url}api/slots?rig=cozy_48_pilot`);
    assert.equal(get.status, 403);
    assert.equal((await get.json() as { code?: string }).code, 'VIEWER_SLOTS_READ_ONLY');
    const put = await fetch(`${readOnly.url}api/slots?rig=cozy_48_pilot`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payloadA),
    });
    assert.equal(put.status, 403);
  } finally {
    await readOnly.close();
  }

  const live = await createViewerServer({ port: 0, distDir, slotsFile });
  try {
    for (const reserved of ['__proto__', 'constructor', 'prototype', 'toString']) {
      const getReserved = await fetch(`${live.url}api/slots?rig=${reserved}`);
      assert.equal(getReserved.status, 400, `GET reserved rig ${reserved}`);
      assert.equal((await getReserved.json() as { code?: string }).code, 'VIEWER_SLOTS_INVALID');
      const putReserved = await fetch(`${live.url}api/slots?rig=${reserved}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payloadA),
      });
      assert.equal(putReserved.status, 400, `PUT reserved rig ${reserved}`);
      assert.equal((await putReserved.json() as { code?: string }).code, 'VIEWER_SLOTS_INVALID');
    }
    const empty = await fetch(`${live.url}api/slots?rig=cozy_48_pilot`);
    assert.equal(empty.status, 200);
    assert.deepEqual(await empty.json(), { schemaVersion: 'pxs-slot-overrides/1', slots: {} });
    const savedA = await fetch(`${live.url}api/slots?rig=cozy_48_pilot`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payloadA),
    });
    assert.equal(savedA.status, 200);
    assert.deepEqual(await savedA.json(), payloadA);
    const savedB = await fetch(`${live.url}api/slots?rig=side_chibi_64_mvp`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payloadB),
    });
    assert.equal(savedB.status, 200);
    assert.deepEqual(await savedB.json(), payloadB);
    const getA = await fetch(`${live.url}api/slots?rig=cozy_48_pilot`);
    const getB = await fetch(`${live.url}api/slots?rig=side_chibi_64_mvp`);
    assert.deepEqual(await getA.json(), payloadA);
    assert.deepEqual(await getB.json(), payloadB);
    assert.deepEqual(JSON.parse(await readFile(slotsFile, 'utf8')), {
      schemaVersion: 'pxs-slot-overrides-store/1',
      rigs: { cozy_48_pilot: payloadA, side_chibi_64_mvp: payloadB },
    });
    const invalidRig = await fetch(`${live.url}api/slots?rig=../evil`);
    assert.equal(invalidRig.status, 400);
    assert.equal((await invalidRig.json() as { code?: string }).code, 'VIEWER_SLOTS_INVALID');
    const duplicateRig = await fetch(`${live.url}api/slots?rig=cozy_48_pilot&rig=side_chibi_64_mvp`);
    assert.equal(duplicateRig.status, 400);
    const invalidPut = await fetch(`${live.url}api/slots?rig=cozy_48_pilot`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ schemaVersion: 'pxs-slot-overrides/1', slots: { weapon: { all: { offset: { x: 999 } } } } }),
    });
    assert.equal(invalidPut.status, 400);
    const invalidVfxPut = await fetch(`${live.url}api/slots?rig=cozy_48_pilot`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ schemaVersion: 'pxs-slot-overrides/1', slots: {}, vfx: { idle: [{ vfxId: 'arc', layer: 'middle', triggerFrame: 0 }] } }),
    });
    assert.equal(invalidVfxPut.status, 400);
    assert.equal((await invalidVfxPut.json() as { code?: string }).code, 'VIEWER_SLOTS_INVALID');
    const readAfterRejects = await fetch(`${live.url}api/slots?rig=cozy_48_pilot`);
    assert.deepEqual(await readAfterRejects.json(), payloadA, 'reserved/invalid rig requests do not corrupt stored overrides');
  } finally {
    await live.close();
  }

  const reloaded = await createViewerServer({ port: 0, distDir, slotsFile });
  try {
    assert.deepEqual(await (await fetch(`${reloaded.url}api/slots?rig=cozy_48_pilot`)).json(), payloadA);
    assert.deepEqual(await (await fetch(`${reloaded.url}api/slots?rig=side_chibi_64_mvp`)).json(), payloadB);
  } finally {
    await reloaded.close();
  }

  const legacyFile = join(root, 'legacy-slots.json');
  const legacy = await createViewerServer({ port: 0, distDir, slotsFile: legacyFile });
  try {
    const saved = await fetch(`${legacy.url}api/slots`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payloadA),
    });
    assert.equal(saved.status, 200);
    assert.deepEqual(JSON.parse(await readFile(legacyFile, 'utf8')), payloadA, 'single-rig legacy file stays a plain overrides payload');
    assert.deepEqual(await (await fetch(`${legacy.url}api/slots`)).json(), payloadA);
  } finally {
    await legacy.close();
  }

  const bigFile = join(root, 'big-slots.json');
  await writeFile(bigFile, ' '.repeat(1024 * 1024 + 16), 'utf8');
  const tooLarge = await createViewerServer({ port: 0, distDir, slotsFile: bigFile });
  try {
    const response = await fetch(`${tooLarge.url}api/slots?rig=cozy_48_pilot`);
    assert.equal(response.status, 413);
    assert.equal((await response.json() as { code?: string }).code, 'VIEWER_SLOTS_TOO_LARGE');
  } finally {
    await tooLarge.close();
  }

  const reservedStoreFile = join(root, 'reserved-store.json');
  const reservedStore = `{"schemaVersion":"pxs-slot-overrides-store/1","rigs":{"__proto__":${JSON.stringify(payloadA)}}}`;
  await writeFile(reservedStoreFile, reservedStore, 'utf8');
  const reservedStoreServer = await createViewerServer({ port: 0, distDir, slotsFile: reservedStoreFile });
  try {
    const response = await fetch(`${reservedStoreServer.url}api/slots?rig=cozy_48_pilot`);
    assert.equal(response.status, 400);
    assert.equal((await response.json() as { code?: string }).code, 'VIEWER_SLOTS_INVALID');
  } finally {
    await reservedStoreServer.close();
  }
});

const COZY_CARD_SCALE = 8;
type CozyDirection = 'S' | 'E' | 'N';

interface CozySheetOptions {
  shadedN?: boolean;
  noiseShiftY?: number;
}

/** Synthetic 2x4 cozy_48 raw cards: base (S/E eyes, N eye-less), hair (N shifted +2x), outfit (N shifted +1y). */
function makeCozyRawSheet(direction: CozyDirection, layer: 'base' | 'hair' | 'outfit', options: CozySheetOptions = {}): Uint8Array {
  const cfg = ARCH_GRID_2X4.cozy_48;
  const [gw, gh] = cfg.grid;
  const s = COZY_CARD_SCALE;
  const width = gw * s;
  const height = gh * s;
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set([255, 0, 255, 255], i * 4);
  const SKIN = [246, 200, 160] as const;
  const HAIR = [110, 65, 35] as const;
  const BASE_BODY = [80, 110, 160] as const;
  const TUNIC = [120, 150, 190] as const;
  const COLLAR = [170, 200, 230] as const;
  const EYE = [18, 18, 28] as const;
  const MARK = [220, 180, 60] as const;
  const TANK = [240, 240, 235] as const;
  const WARM_SHADOW = [218, 130, 99] as const;
  const MAGENTA_FRINGE = [69, 25, 74] as const;
  const BROWN_FRINGE = [77, 34, 28] as const;
  const shiftX = layer === 'hair' && direction === 'N' ? 2 : 0;
  const shiftY = layer === 'outfit' && direction === 'N' ? 1 : 0;
  const paint = (frame: number, cx0: number, cy0: number, cx1: number, cy1: number, color: readonly [number, number, number]): void => {
    const row = Math.floor(frame / 4), col = frame % 4;
    const vx0 = cfg.x_bounds[col]!, vy0 = cfg.y_bounds[row]!;
    for (let cy = cy0; cy <= cy1; cy += 1) {
      for (let cx = cx0; cx <= cx1; cx += 1) {
        const vx = vx0 + cx + shiftX - 6;
        const vy = vy0 + cy + shiftY + 8;
        const x0 = vx * s, x1 = (vx + 1) * s - 1, y0 = vy * s, y1 = (vy + 1) * s - 1;
        for (let y = Math.max(0, y0); y <= Math.min(height - 1, y1); y += 1) {
          for (let x = Math.max(0, x0); x <= Math.min(width - 1, x1); x += 1) {
            rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
          }
        }
      }
    }
  };
  for (let f = 0; f < 8; f += 1) {
    if (options.shadedN) {
      const headTop = f % 2 === 0 ? 9 : 10;
      const noiseY = options.noiseShiftY ?? 0;
      paint(f, 17, headTop, 30, 22, SKIN);
      paint(f, 17, 23, 30, 40, BASE_BODY);
      paint(f, 19, 23, 28, 24, TANK);
      paint(f, 18, 15 + noiseY, 19, 15 + noiseY, WARM_SHADOW);
      paint(f, 28, 15 + noiseY, 29, 15 + noiseY, WARM_SHADOW);
      paint(f, 22, 18 + noiseY, 23, 19 + noiseY, MAGENTA_FRINGE);
      paint(f, 26, 18 + noiseY, 27, 19 + noiseY, BROWN_FRINGE);
      if (layer === 'hair') paint(f, 17, headTop, 30, headTop + 7, HAIR);
      if (layer === 'outfit') {
        paint(f, 17, 22, 30, 40, TUNIC);
        paint(f, 17, 22, 30, 22, COLLAR);
      }
      continue;
    }
    paint(f, 17, 6, 30, 19, SKIN);
    if (direction !== 'N') {
      paint(f, 20, 12, 20, 13, EYE);
      paint(f, 26, 12, 26, 13, EYE);
    }
    paint(f, 19, 20, 28, 40, BASE_BODY);
    if (direction === 'E') paint(f, 19, 24, 20, 26, MARK);
    if (layer === 'hair') {
      if (direction === 'N') {
        paint(f, 17, 6, 30, 19, HAIR);
        paint(f, 16, 8, 16, 18, HAIR);
        paint(f, 31, 8, 31, 18, HAIR);
      } else {
        paint(f, 17, 6, 30, 10, HAIR);
        paint(f, 17, 11, 17, 14, HAIR);
        paint(f, 30, 11, 30, 14, HAIR);
      }
    }
    if (layer === 'outfit') {
      paint(f, 19, 21, 28, 40, TUNIC);
      paint(f, 19, 21, 28, 21, COLLAR);
    }
  }
  return encodePng(width, height, rgba);
}

test('COZY_48_PROFILE matches the topdown4 contract and is registered in RIG_PROFILES', () => {
  assert.equal(RIG_PROFILES.side_chibi_64, SIDE_CHIBI_64_PROFILE);
  assert.equal(RIG_PROFILES.cozy_48, COZY_48_PROFILE);
  assert.equal(getRigProfile('cozy_48'), COZY_48_PROFILE);
  assert.equal(getRigProfile('side_chibi_64'), SIDE_CHIBI_64_PROFILE);
  assert.throws(() => getRigProfile('nope'), /side_chibi_64.*cozy_48/);
  const p = COZY_48_PROFILE;
  assert.equal(p.schemaVersion, 'rig-profile/1');
  assert.equal(p.id, 'cozy_48');
  assert.equal(p.cell, 48);
  assert.equal(p.footY, 40);
  assert.deepEqual(p.perspective, { kind: 'topdown4', pitchSin: 0.5, bodyYawDeg: 0, headYawDeg: 0 });
  assert.deepEqual(p.directions, {
    codes: ['S', 'E', 'N', 'W'],
    canonical: ['S', 'E', 'N'],
    mirror: [{ from: 'E', to: 'W', flipX: true }],
    facingYawDeg: 0,
  });
  assert.deepEqual(p.virtualGrid, { layout: '2x4', width: 140, height: 105, centers: [18, 53, 88, 123], rowBaseY: [48, 100], scale: 12 });
  assert.equal(Object.hasOwn(p.virtualGrid, 'baseY'), false);
  assert.deepEqual(p.viewport, { width: 48, height: 60, baseOffsetY: 10 });
  assert.deepEqual(p.faceBudget, FACE_BUDGET.cozy_48);
  assert.deepEqual(p.headHairSplit, {
    headBox: { x0: 0.30, y0: 0.08, x1: 0.70, y1: 0.45 },
    crownBox: { x0: 0.30, y0: 0.08, x1: 0.70, y1: 0.18 },
    bangsBox: { x0: 0.38, y0: 0.16, x1: 0.62, y1: 0.32 },
    backBox: { x0: 0.28, y0: 0.12, x1: 0.72, y1: 0.45 },
  });
  assert.equal(p.neckY, 0.375);
  assert.deepEqual(p.weaponFloatBob, [1, -1, 1, -1, 1, -1, 1, -1]);
  assert.deepEqual(p.body, {
    headRx: 6.8, headRy: 6.4, headRz: 6.3, headY: 27.6,
    chestRx: 5.0, chestRy: 3.9, chestRz: 4.1, chestY: 17.8,
    waistRx: 4.8, waistRy: 2.6, waistRz: 4.0, waistY: 13.7,
    hipY: 10.7, hipX: 2.65, shY: 19.2, shX: 5.2,
    creaseDz: 2.7, eyeW: 1, eyeH: 2,
    eyeRel: {
      0: [[-2, 1], [2, 1]],
      1: [[1, 1], [4, 0]],
      2: [[4, 0]],
      6: [[-4, 0]],
      7: [[-1, 1], [-4, 0]],
    },
  });
  assert.deepEqual(p.ikParams, {
    upperArm: 4.0, foreArm: 3.6, armRa: 2.15, armRb: 1.85, handR: 1.95,
    legRa: 2.55, legRb: 2.2, ankleR: 2.1, footR: 2.1, toeLen: 1.75,
    ankleY0: 2.0, legRestLength: 8.7, legL1Factor: 0.535, legL2Factor: 0.495,
  });
  assert.deepEqual(p.sockets, {
    head_top: { layer: 'front', mount: 'headwear', rotationSource: 'fixed', zBias: 0.55, offset: { y: -1 } },
    back: { layer: 'back', mount: 'back', rotationSource: 'fixed', zBias: -0.2 },
  });
  assert.deepEqual(p.capabilities, {
    actions: ['walk'], weapons: [], hats: ['cozy_hat'],
    partIdMask: true, indexedLut: true, unifiedOutline: true,
  });
  assert.equal(SIDE_CHIBI_64_PROFILE.cell, 64);
  assert.equal(SIDE_CHIBI_64_PROFILE.virtualGrid.layout, '1x4');
  assert.equal(SIDE_CHIBI_64_PROFILE.virtualGrid.baseY, 92);
  assert.equal(SIDE_CHIBI_64_PROFILE.capabilities.actions.length, 7);
});

test('cozy_48 multi-direction compile extracts S/E/N 8-frame strips, derives sockets, aligns N by contour, and mirrors W from E', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-cozy48-multidir-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths: Record<CozyDirection, { base: string; hair: string; outfit: string }> = { S: {} as never, E: {} as never, N: {} as never };
  for (const direction of ['S', 'E', 'N'] as const) {
    for (const layer of ['base', 'hair', 'outfit'] as const) {
      const filePath = join(root, `${direction}_${layer}.png`);
      await writeFile(filePath, makeCozyRawSheet(direction, layer));
      paths[direction][layer] = filePath;
    }
  }
  const bundle = await compileRigCharacter({
    id: 'cozy_48_test',
    profile: COZY_48_PROFILE,
    actions: [{
      id: 'walk',
      frameDurationMs: 140,
      loop: true,
      weaponSocket: 'weapon_float',
      directions: {
        S: { rawPath: paths.S.hair, baseRawPath: paths.S.base },
        E: { rawPath: paths.E.hair, baseRawPath: paths.E.base },
        N: { rawPath: paths.N.hair, baseRawPath: paths.N.base },
      },
    }],
    outfits: [{
      id: 'cozy_tunic',
      label: 'Cozy Tunic',
      directionRawPaths: { walk: { S: paths.S.outfit, E: paths.E.outfit, N: paths.N.outfit } },
    }],
    defaultOutfit: 'cozy_tunic',
    gear: [],
  });
  assert.equal(bundle.profile, 'cozy_48');
  assert.equal(bundle.cell, 48);
  assert.deepEqual(bundle.viewport, { width: 48, height: 60, baseOffsetY: 10 });
  const action = bundle.actions.walk!;
  const multi = action as Extract<SerializedAction, { directions: Record<string, unknown> }>;
  assert.deepEqual(Object.keys(multi.directions), ['S', 'E', 'N']);
  for (const absent of ['strip', 'hairLayers', 'outfits', 'sockets'] as const) {
    assert.equal(Object.hasOwn(multi, absent), false, `multi-dir action omits top-level ${absent}`);
  }
  assert.equal(action.frameDurationMs, 140);
  assert.equal(action.loop, true);
  assert.equal(action.weaponSocket, 'weapon_float');
  const headX0 = Math.floor(COZY_48_PROFILE.headHairSplit.headBox.x0 * 48);
  const headX1 = Math.ceil(COZY_48_PROFILE.headHairSplit.headBox.x1 * 48) - 1;
  const headY0 = Math.floor(COZY_48_PROFILE.headHairSplit.headBox.y0 * 48);
  const headY1 = Math.ceil(COZY_48_PROFILE.headHairSplit.headBox.y1 * 48) - 1;
  const headOffset = { x: COZY_48_PROFILE.sockets.head_top!.offset?.x ?? 0, y: COZY_48_PROFILE.sockets.head_top!.offset?.y ?? 0 };
  for (const direction of ['S', 'E', 'N'] as const) {
    const view = multi.directions[direction]!;
    assert.equal(view.strip.width, 48 * 8, `${direction} strip width`);
    assert.equal(view.strip.height, 48, `${direction} strip height`);
    assert.equal(view.hairLayers?.frames.length, 8, `${direction} hair frames`);
    assert.equal(view.outfits?.cozy_tunic?.frames.length, 8, `${direction} outfit frames`);
    assert.equal(view.sockets.length, 8, `${direction} socket frames`);
    if (direction === 'N') {
      assert.deepEqual(view.zOrder, ['base_body', 'outfit', 'hair_back', 'hair_top', 'back', 'front', 'outline']);
    } else {
      assert.equal(view.zOrder, undefined, `${direction} keeps legacy layer order`);
    }
    let bangsOpaque = 0;
    let backOpaque = 0;
    for (let f = 0; f < 8; f += 1) {
      const hairFrame = view.hairLayers!.frames[f]!;
      const bangs = renderHairLayer(hairFrame.hair_bangs, view.hairLayers!, 'original');
      const back = renderHairLayer(hairFrame.hair_back, view.hairLayers!, 'original');
      for (let p = 0; p < 48 * 48; p += 1) {
        if (bangs.rgba[p * 4 + 3]! >= 128) bangsOpaque += 1;
        if (back.rgba[p * 4 + 3]! >= 128) backOpaque += 1;
      }
    }
    if (direction === 'N') {
      assert.equal(bangsOpaque, 0, 'N routes back-of-head hair into hair_back/hair_top, not bangs');
      assert.ok(backOpaque > 0, 'N hair_back carries visible back-of-head hair');
    } else {
      assert.ok(bangsOpaque > 0, `${direction} keeps hair_bangs`);
    }
    const rendered = renderSerialized(view.strip, 'original');
    for (let f = 0; f < 8; f += 1) {
      assert.equal(view.sockets[f]!.frame, f + 1);
      const sockets = view.sockets[f]!.sockets;
      let minX = 48, maxX = -1, minY = 48;
      for (let y = headY0; y <= headY1; y += 1) {
        for (let x = headX0; x <= headX1; x += 1) {
          if (rendered.rgba[(y * rendered.width + f * 48 + x) * 4 + 3]! < 128) continue;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y;
        }
      }
      assert.equal(sockets.head_top!.x, Math.round((minX + maxX) / 2) + headOffset.x, `${direction} f${f} head_top.x follows silhouette + profile offset`);
      assert.equal(sockets.head_top!.y, minY + headOffset.y, `${direction} f${f} head_top.y follows silhouette + profile offset`);
      assert.ok(sockets.back!.y > sockets.head_top!.y, `${direction} f${f} back below head_top`);
      assert.equal(sockets.weapon_float, undefined, `${direction} f${f} omits weapon_float on weaponless cozy_48`);
    }
  }
  assert.deepEqual(Object.keys(bundle.telemetry.extraction).sort(), ['walk:E', 'walk:N', 'walk:S']);
  assert.deepEqual(Object.keys(bundle.telemetry.layerAlign!.hair).sort(), ['walk:E', 'walk:N', 'walk:S']);
  const hairS = bundle.telemetry.layerAlign!.hair['walk:S']!;
  const hairE = bundle.telemetry.layerAlign!.hair['walk:E']!;
  const hairN = bundle.telemetry.layerAlign!.hair['walk:N']!;
  const outfitS = bundle.telemetry.layerAlign!.outfits.cozy_tunic!['walk:S']!;
  const outfitE = bundle.telemetry.layerAlign!.outfits.cozy_tunic!['walk:E']!;
  const outfitN = bundle.telemetry.layerAlign!.outfits.cozy_tunic!['walk:N']!;
  assert.deepEqual(hairS, Array.from({ length: 8 }, () => ({ dx: 0, dy: 0 })));
  assert.deepEqual(hairE, Array.from({ length: 8 }, () => ({ dx: 0, dy: 0 })));
  assert.deepEqual(outfitS, Array.from({ length: 8 }, () => ({ dx: 0, dy: 0 })));
  assert.deepEqual(outfitE, Array.from({ length: 8 }, () => ({ dx: 0, dy: 0 })));
  for (let f = 0; f < 8; f += 1) {
    assert.ok(Math.abs(hairN[f]!.dx - 2) <= 1, `N hair frame ${f} dx=${hairN[f]!.dx} drift > 1px`);
    assert.ok(Math.abs(hairN[f]!.dy) <= 1, `N hair frame ${f} dy=${hairN[f]!.dy} drift > 1px`);
    assert.ok(Math.abs(outfitN[f]!.dx) <= 1, `N outfit frame ${f} dx=${outfitN[f]!.dx} drift > 1px`);
    assert.ok(Math.abs(outfitN[f]!.dy - 1) <= 1, `N outfit frame ${f} dy=${outfitN[f]!.dy} drift > 1px`);
  }
  assert.deepEqual(resolveActionDirection(action, COZY_48_PROFILE).view, multi.directions.S);
  assert.equal(resolveActionDirection(action, COZY_48_PROFILE).key, 'S');
  assert.equal(resolveActionDirection(action, COZY_48_PROFILE, 'E').mirrored, false);
  assert.equal(resolveActionDirection(action, COZY_48_PROFILE, 'N').key, 'N');
  const mirroredW = resolveActionDirection(action, COZY_48_PROFILE, 'W');
  assert.equal(mirroredW.key, 'E');
  assert.equal(mirroredW.mirrored, true);
  assert.equal(mirroredW.view, multi.directions.E);
  assert.throws(() => resolveActionDirection(action, COZY_48_PROFILE, 'Q'), /unknown direction "Q"/);
  const missingDirectionAction = { ...action, directions: { S: multi.directions.S! } } as unknown as SerializedAction;
  assert.throws(() => resolveActionDirection(missingDirectionAction, COZY_48_PROFILE, 'E'), /has no direction "E"/);
  const legacyBundle = JSON.parse(await readFile(RIG_PATH, 'utf8')) as LegacyRigBundle;
  const legacyAction = legacyBundle.actions.walk!;
  const legacyR = resolveActionDirection(legacyAction, SIDE_CHIBI_64_PROFILE);
  assert.equal(legacyR.key, 'R');
  assert.equal(legacyR.mirrored, false);
  assert.equal(legacyR.view.strip, legacyAction.strip);
  const legacyL = resolveActionDirection(legacyAction, SIDE_CHIBI_64_PROFILE, 'L');
  assert.equal(legacyL.mirrored, true);
  assert.equal(legacyL.view.strip, legacyAction.strip);
  assert.throws(() => resolveActionDirection(legacyAction, SIDE_CHIBI_64_PROFILE, 'E'), /unknown direction/);
  const eastStrip = renderBaseActionStrip(bundle, 'walk', 'original', false, 'E');
  const westStrip = renderBaseActionStrip(bundle, 'walk', 'original', false, 'W');
  assert.deepEqual(westStrip.rgba, mirrorRgbaX(eastStrip).rgba);
  assert.notDeepEqual(eastStrip.rgba, westStrip.rgba);
  const roundTrip = JSON.parse(JSON.stringify(bundle)) as RigCharacterBundle;
  const roundTripAction = roundTrip.actions.walk!;
  assert.deepEqual(resolveActionDirection(roundTripAction, COZY_48_PROFILE, 'W').view, multi.directions.E);
  assert.equal(renderBaseActionStrip(roundTrip, 'walk', 'original', false, 'W').rgba.length, westStrip.rgba.length);
});

test('renderIndexedStripPng mirrors W cells from E and leaves E and legacy output unchanged', async () => {
  const pilot = JSON.parse(await readFile(join(REPO_ROOT, 'packages/pipeline/rigs/cozy_48_pilot/rig.json'), 'utf8')) as RigCharacterBundle;
  for (const preset of ['original', 'ember'] as const) {
    const eastPng = renderIndexedStripPng(pilot, 'walk', preset, 'E');
    const westPng = renderIndexedStripPng(pilot, 'walk', preset, 'W');
    const east = decodeIndexedPng(eastPng);
    const west = decodeIndexedPng(westPng);
    assert.deepEqual([east.width, east.height], [48 * 8, 48]);
    assert.deepEqual([west.width, west.height], [48 * 8, 48]);
    assert.notEqual(Buffer.compare(Buffer.from(eastPng), Buffer.from(westPng)), 0, `${preset} W indexed PNG must differ from E`);
    assert.notDeepEqual([...west.indices], [...east.indices]);
    for (let y = 0; y < 48; y += 1) {
      for (let frame = 0; frame < 8; frame += 1) {
        for (let x = 0; x < 48; x += 1) {
          assert.equal(
            west.indices[y * west.width + frame * 48 + x],
            east.indices[y * east.width + frame * 48 + (47 - x)],
            `${preset} W cell ${frame} px (${x},${y}) mirrors E`,
          );
        }
      }
    }
    const resolvedE = resolveActionDirection(pilot.actions.walk!, getRigProfile(pilot.profile), 'E');
    assert.deepEqual(
      [...eastPng],
      [...encodeIndexedPng(serializedToIndexed(resolvedE.view.strip, preset))],
      `${preset} E output stays byte-identical`,
    );
  }
  const legacy = JSON.parse(await readFile(RIG_PATH, 'utf8')) as RigCharacterBundle;
  for (const preset of ['original', 'ember'] as const) {
    const resolved = resolveActionDirection(legacy.actions.walk!, getRigProfile(legacy.profile));
    assert.deepEqual(
      [...renderIndexedStripPng(legacy, 'walk', preset)],
      [...encodeIndexedPng(serializedToIndexed(resolved.view.strip, preset))],
      `legacy ${preset} output stays byte-identical`,
    );
  }
});

test('cozy_48 eye-less N with neck shading and magenta fringe aligns by contour and keeps the Z3 collar under the chin', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-cozy48-neck-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths: Record<CozyDirection, { base: string; hair: string; outfit: string }> = { S: {} as never, E: {} as never, N: {} as never };
  for (const direction of ['S', 'E', 'N'] as const) {
    for (const layer of ['base', 'hair', 'outfit'] as const) {
      const filePath = join(root, `${direction}_${layer}.png`);
      const options: CozySheetOptions = direction === 'N'
        ? { shadedN: true, ...(layer === 'base' ? {} : { noiseShiftY: 2 }) }
        : {};
      await writeFile(filePath, makeCozyRawSheet(direction, layer, options));
      paths[direction][layer] = filePath;
    }
  }
  const bundle = await compileRigCharacter({
    id: 'cozy_48_neck_fixture',
    profile: COZY_48_PROFILE,
    actions: [{
      id: 'walk', frameDurationMs: 140, loop: true, weaponSocket: 'weapon_float',
      directions: {
        S: { rawPath: paths.S.hair, baseRawPath: paths.S.base },
        E: { rawPath: paths.E.hair, baseRawPath: paths.E.base },
        N: { rawPath: paths.N.hair, baseRawPath: paths.N.base },
      },
    }],
    outfits: [{ id: 'cozy_tunic', label: 'Cozy Tunic', directionRawPaths: { walk: { S: paths.S.outfit, E: paths.E.outfit, N: paths.N.outfit } } }],
    defaultOutfit: 'cozy_tunic',
    gear: [],
  });
  const action = bundle.actions.walk as Extract<SerializedAction, { directions: Record<string, unknown> }>;
  const nView = action.directions.N!;
  assert.deepEqual(bundle.telemetry.layerAlign!.hair['walk:N'], Array.from({ length: 8 }, () => ({ dx: 2, dy: 0 })));
  assert.deepEqual(bundle.telemetry.layerAlign!.outfits.cozy_tunic!['walk:N'], Array.from({ length: 8 }, () => ({ dx: 0, dy: 1 })));
  const outfitSet = nView.outfits!.cozy_tunic!;
  for (let f = 0; f < 8; f += 1) {
    const headTop = nView.sockets[f]!.sockets.head_top!.y;
    assert.ok(headTop === 8 || headTop === 9, `N frame ${f} head_top=${headTop} includes profile -1px offset`);
    const outfit = renderOutfitLayer(outfitSet.frames[f]!, outfitSet, 'original');
    let firstOpaqueY = 48;
    scan: for (let y = 0; y < 48; y += 1) {
      for (let x = 0; x < 48; x += 1) {
        if (outfit.rgba[(y * 48 + x) * 4 + 3]! >= 128) { firstOpaqueY = y; break scan; }
      }
    }
    assert.equal(firstOpaqueY, headTop + 12, `N frame ${f} outfit cut must sit under the chin at y=${headTop + 12}`);
    for (const y of [23, 24]) {
      for (let x = 19; x <= 28; x += 1) {
        const p = (y * 48 + x) * 4;
        assert.ok(outfit.rgba[p + 3]! >= 128, `N frame ${f} base collar exposed at (${x},${y})`);
        assert.ok(!(outfit.rgba[p]! > 200 && outfit.rgba[p + 1]! > 200 && outfit.rgba[p + 2]! > 190), `N frame ${f} tank color leaked into outfit at (${x},${y})`);
      }
    }
  }
});

test('composeRigFrame honors zOrder: N back-view stacks hair_back/back over base/outfit and omits bangs; S order unchanged', () => {
  const solid = (color: readonly [number, number, number]) => {
    const rgba = new Uint8Array(2 * 2 * 4);
    for (let i = 0; i < 4; i += 1) rgba.set([...color, 255], i * 4);
    return { width: 2, height: 2, rgba };
  };
  const clear = () => ({ width: 2, height: 2, rgba: new Uint8Array(2 * 2 * 4) });
  const base = solid([255, 0, 0]);
  const outfit = solid([0, 255, 0]);
  const hairAll = { bangs: solid([255, 255, 0]), back: solid([0, 0, 255]), top: solid([0, 255, 255]) };
  const hairBangsOnly = { bangs: solid([255, 255, 0]), back: clear(), top: clear() };
  const hairBackOnly = { bangs: clear(), back: solid([0, 0, 255]), top: clear() };
  const sockets = {
    back: { x: 0, y: 0, z: -0.2, angleDeg: 0, layer: 'back' as const },
    hand_R: { x: 0, y: 0, z: 0.35, angleDeg: 0, layer: 'front' as const },
  };
  const backGear: GearSprite = { ...solid([255, 0, 255]), mount: 'back', anchor: { x: 0, y: 0 } };
  const frontGear: GearSprite = { ...solid([255, 128, 0]), mount: 'weapon_grip', rotateWithSocket: false, anchor: { x: 0, y: 0 } };
  const pixel = (sprite: { width: number; height: number; rgba: Uint8Array }): number[] => [...sprite.rgba.slice(0, 4)];
  const nOrder = ['base_body', 'outfit', 'hair_back', 'hair_top', 'back', 'front', 'outline'] as const;
  const legacyOrder = ['back', 'hair_back', 'base_body', 'outfit', 'hair_bangs', 'hair_top', 'front', 'outline'] as const;
  const nBangs = composeRigFrame({ base, outfit, hair: hairBangsOnly, zOrder: nOrder });
  assert.deepEqual(pixel(nBangs), [0, 255, 0, 255], 'N omits bangs (zOrder has no hair_bangs), leaving outfit over base');
  const sBangs = composeRigFrame({ base, outfit, hair: hairBangsOnly });
  assert.deepEqual(pixel(sBangs), [255, 255, 0, 255], 'S default order keeps bangs above base/outfit');
  const nHairBack = composeRigFrame({ base, outfit, hair: hairBackOnly, zOrder: nOrder });
  assert.deepEqual(pixel(nHairBack), [0, 0, 255, 255], 'N hair_back renders over outfit/base');
  const sHairBack = composeRigFrame({ base, outfit, hair: hairBackOnly });
  assert.deepEqual(pixel(sHairBack), [0, 255, 0, 255], 'S legacy order keeps outfit over hair_back');
  const nBackGear = composeRigFrame({
    base, outfit, hair: hairBackOnly, sockets,
    attachments: [{ gear: backGear, socket: 'back' }],
    zOrder: nOrder,
  });
  assert.deepEqual(pixel(nBackGear), [255, 0, 255, 255], 'N back attachment renders over hair_back/base/outfit');
  const nAll = composeRigFrame({
    base, outfit, hair: hairAll, sockets,
    attachments: [{ gear: backGear, socket: 'back' }, { gear: frontGear, socket: 'hand_R' }],
    zOrder: nOrder,
  });
  assert.deepEqual(pixel(nAll), [255, 128, 0, 255], 'N front attachment stays on top');
  const sLegacy = composeRigFrame({
    base, outfit, hair: hairAll, sockets,
    attachments: [{ gear: backGear, socket: 'back' }, { gear: frontGear, socket: 'hand_R' }],
  });
  const sExplicit = composeRigFrame({
    base, outfit, hair: hairAll, sockets,
    attachments: [{ gear: backGear, socket: 'back' }, { gear: frontGear, socket: 'hand_R' }],
    zOrder: legacyOrder,
  });
  assert.deepEqual(pixel(sLegacy), [255, 128, 0, 255]);
  assert.deepEqual(sLegacy.rgba, sExplicit.rgba, 'S legacy order equals explicit Z0..Z8 order');
});

test('rig-export supports direction S/E/N/W on multi-dir bundles and preserves legacy side manifest paths', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-cozy48-export-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const sheetPaths: Record<CozyDirection, { base: string; hair: string; outfit: string }> = { S: {} as never, E: {} as never, N: {} as never };
  for (const direction of ['S', 'E', 'N'] as const) {
    for (const layer of ['base', 'hair', 'outfit'] as const) {
      const filePath = join(root, `${direction}_${layer}.png`);
      await writeFile(filePath, makeCozyRawSheet(direction, layer));
      sheetPaths[direction][layer] = filePath;
    }
  }
  const bundle = await compileRigCharacter({
    id: 'cozy_48_test',
    profile: COZY_48_PROFILE,
    actions: [{
      id: 'walk', frameDurationMs: 140, loop: true, weaponSocket: 'weapon_float',
      directions: {
        S: { rawPath: sheetPaths.S.hair, baseRawPath: sheetPaths.S.base },
        E: { rawPath: sheetPaths.E.hair, baseRawPath: sheetPaths.E.base },
        N: { rawPath: sheetPaths.N.hair, baseRawPath: sheetPaths.N.base },
      },
    }],
    outfits: [{ id: 'cozy_tunic', label: 'Cozy Tunic', directionRawPaths: { walk: { S: sheetPaths.S.outfit, E: sheetPaths.E.outfit, N: sheetPaths.N.outfit } } }],
    defaultOutfit: 'cozy_tunic',
    gear: [],
  });
  const bundlePath = join(root, 'cozy_rig.json');
  await writeFile(bundlePath, JSON.stringify(bundle), 'utf8');
  const exportFormats = ['png', 'gif', 'frames', 'indexed', 'lut', 'aseprite', 'texturepacker', 'godot', 'manifest'] as const;
  for (const direction of ['S', 'E', 'N', 'W'] as const) {
    const out = join(root, `out-${direction}`);
    const result = await exportRigCharacter(bundlePath, {
      out, formats: exportFormats, scale: 1, padding: 0, facing: 'e', hideEquipment: false,
      background: 'transparent', extensions: [], outfit: 'cozy_tunic', direction,
    });
    assert.equal(result.manifest.actions.length, 1);
    const manifestAction = result.manifest.actions[0]!;
    assert.equal(manifestAction.id, 'walk');
    assert.equal(manifestAction.direction, direction);
    assert.equal(manifestAction.strip, `cozy_48_test-walk-${direction}.png`);
    assert.equal(manifestAction.gif, `cozy_48_test-walk-${direction}.gif`);
    assert.equal(manifestAction.frames.length, 8);
    assert.deepEqual(result.manifest.sheet, { file: `cozy_48_test-${direction}-sheet.png`, width: 8 * 48, height: 60 });
    for (const frame of manifestAction.frames) {
      assert.match(frame.file!, new RegExp(`^walk-${direction}/\\d{3}\\.png$`));
      await access(join(out, frame.file!));
    }
    for (const rel of [
      manifestAction.strip!, manifestAction.gif!,       `cozy_48_test-${direction}-sheet.png`,
      `cozy_48_test-${direction}.export.json`,
      `cozy_48_test-walk-${direction}-original-indexed.png`,
      `cozy_48_test-walk-${direction}-hair_bangs-indexed.png`,
      `cozy_48_test-palette-${direction}-original.png`,
      `cozy_48_test-walk-${direction}-hair-palette-original.png`,
      `cozy_48_test-${direction}.aseprite.json`,
      `cozy_48_test-${direction}.texturepacker.json`,
      `cozy_48_test-${direction}.godot.tres`,
    ]) {
      await access(join(out, rel));
    }
    const stripPng = decodePng(await readFile(join(out, manifestAction.strip!)), { maxDimension: 1024 });
    assert.deepEqual([stripPng.width, stripPng.height], [384, 60]);
    assert.equal(result.manifest.palettes.original!.indexed.walk, `cozy_48_test-walk-${direction}-original-indexed.png`);
    assert.equal(result.manifest.hairLayers.walk!.hair_bangs, `cozy_48_test-walk-${direction}-hair_bangs-indexed.png`);
    assert.equal(result.manifest.hairLuts.walk!.original, `cozy_48_test-walk-${direction}-hair-palette-original.png`);
    const aseprite = JSON.parse(await readFile(join(out, `cozy_48_test-${direction}.aseprite.json`), 'utf8')) as { frames: Record<string, unknown> };
    assert.equal(Object.keys(aseprite.frames).length, 8);
    const texturePacker = JSON.parse(await readFile(join(out, `cozy_48_test-${direction}.texturepacker.json`), 'utf8')) as { animations: Record<string, string[]> };
    assert.equal(texturePacker.animations.walk!.length, 8);
    const godot = await readFile(join(out, `cozy_48_test-${direction}.godot.tres`), 'utf8');
    assert.equal((godot.match(/\[sub_resource type="AtlasTexture"/g) ?? []).length, 8);
  }
  const east = decodePng(await readFile(join(root, 'out-E', 'cozy_48_test-walk-E.png')), { maxDimension: 1024 });
  const west = decodePng(await readFile(join(root, 'out-W', 'cozy_48_test-walk-W.png')), { maxDimension: 1024 });
  assert.deepEqual([east.width, east.height], [384, 60]);
  assert.deepEqual([west.width, west.height], [384, 60]);
  for (let f = 0; f < 8; f += 1) {
    for (let y = 0; y < 60; y += 1) {
      for (let x = 0; x < 48; x += 1) {
        const w = (y * west.width + f * 48 + x) * 4;
        const e = (y * east.width + f * 48 + (47 - x)) * 4;
        assert.deepEqual([...west.rgba.slice(w, w + 4)], [...east.rgba.slice(e, e + 4)], `W cell ${f} px (${x},${y}) mirrors E`);
      }
    }
  }
  await assert.rejects(
    () => exportRigCharacter(bundlePath, {
      out: join(root, 'unknown-dir'), formats: ['manifest'], scale: 1, padding: 0, facing: 'e',
      hideEquipment: false, background: 'transparent', extensions: [], direction: 'Q',
    }),
    { code: 'WORKSPACE_INVALID' },
  );
  const sideOut = join(root, 'side-legacy');
  const sideResult = await exportRigCharacter(RIG_PATH, {
    out: sideOut, formats: ['png', 'manifest'], scale: 1, padding: 0, facing: 'e',
    hideEquipment: false, background: 'transparent', extensions: [],
  });
  assert.equal(Object.hasOwn(sideResult.manifest.actions[0]!, 'direction'), false, 'legacy manifest omits direction');
  assert.equal(sideResult.manifest.actions[0]!.strip, 'side_chibi_64_mvp-idle.png');
  assert.deepEqual(sideResult.manifest.sheet, { file: 'side_chibi_64_mvp-sheet.png', width: 256, height: 1120 });
  await access(join(sideOut, 'side_chibi_64_mvp.export.json'));
  await access(join(sideOut, 'side_chibi_64_mvp-idle.png'));
});

test('compiled cozy_48_pilot bundle and S/E/N/W exports preserve the legacy rig contract', async (t) => {
  const pilotPath = join(REPO_ROOT, 'packages/pipeline/rigs/cozy_48_pilot/rig.json');
  const viewerDataPath = join(REPO_ROOT, 'packages/viewer/assets/cozy48-pilot-data.json');
  const canonicalManifest = JSON.parse(await readFile(join(REPO_ROOT, 'packages/pipeline/rigs/rigs-manifest.json'), 'utf8')) as {
    schemaVersion: string;
    rigs: Array<{ id: string; profile: string; label: string; data: string; default?: boolean }>;
  };
  assert.equal(canonicalManifest.schemaVersion, 'pxs-rigs-manifest/1');
  assert.deepEqual(canonicalManifest.rigs.find((rig) => rig.id === 'side_chibi_64_mvp'), {
    id: 'side_chibi_64_mvp', profile: 'side_chibi_64', label: 'Side Chibi 64',
    data: './side_chibi_64_mvp/rig.json', default: true,
  });
  assert.equal(canonicalManifest.rigs.filter((rig) => rig.default === true).length, 1);
  assert.deepEqual(canonicalManifest.rigs.find((rig) => rig.id === 'cozy_48_pilot'), {
    id: 'cozy_48_pilot', profile: 'cozy_48', label: 'Cozy 48', data: './cozy_48_pilot/rig.json',
  });
  assert.equal(Buffer.compare(await readFile(pilotPath), await readFile(viewerDataPath)), 0, 'Viewer pilot data is byte-identical to rig.json');
  assert.equal(Buffer.compare(await readFile(RIG_PATH), await readFile(join(REPO_ROOT, 'packages/viewer/assets/mvp-data.json'))), 0, 'legacy Viewer data stays byte-identical');

  const bundle = JSON.parse(await readFile(pilotPath, 'utf8')) as RigCharacterBundle;
  assert.equal(bundle.schemaVersion, 'pxs-rig-character/1');
  assert.equal(bundle.id, 'cozy_48_pilot');
  assert.equal(bundle.profile, 'cozy_48');
  assert.equal(bundle.cell, 48);
  assert.deepEqual(bundle.viewport, { width: 48, height: 60, baseOffsetY: 10 });
  assert.deepEqual(Object.keys(bundle.actions), ['walk']);
  const action = bundle.actions.walk as Extract<SerializedAction, { directions: Record<string, unknown> }>;
  assert.deepEqual(Object.keys(action.directions), ['S', 'E', 'N']);
  assert.equal(Object.hasOwn(action.directions, 'W'), false, 'W is derived, never stored');
  assert.equal(action.frameDurationMs, 140);
  assert.equal(action.loop, true);
  assert.equal(action.weaponSocket, 'weapon_float');
  for (const direction of ['S', 'E', 'N'] as const) {
    const view = action.directions[direction]!;
    assert.deepEqual([view.strip.width, view.strip.height], [384, 48], `${direction} 8-frame strip`);
    assert.equal(decodeSpriteIndices(view.strip).byteLength, 384 * 48);
    assert.equal(view.hairLayers, undefined, `${direction} complete-skin omits hair layers`);
    assert.equal(view.outfits?.cozy_tunic?.frames.length, 8, `${direction} tunic layers`);
    assert.equal(view.sockets.length, 8, `${direction} sockets`);
    for (let frame = 0; frame < 8; frame += 1) {
      assert.equal(view.sockets[frame]!.frame, frame + 1);
      const layer: SerializedIndexedLayer = view.outfits!.cozy_tunic!.frames[frame]!;
      assert.deepEqual([layer.width, layer.height], [48, 48]);
      assert.equal(decodeSpriteIndices(layer).byteLength, 48 * 48);
    }
    if (direction === 'N') {
      assert.deepEqual(view.zOrder, ['base_body', 'outfit', 'hair_back', 'hair_top', 'back', 'front', 'outline']);
    } else {
      assert.equal(view.zOrder, undefined);
    }
  }
  const mirrored = resolveActionDirection(action, COZY_48_PROFILE, 'W');
  assert.equal(mirrored.key, 'E');
  assert.equal(mirrored.mirrored, true);
  assert.equal(mirrored.view, action.directions.E);
  assert.deepEqual(bundle.outfits, { cozy_tunic: { id: 'cozy_tunic', label: 'Cozy Tunic', composition: 'complete' } });
  assert.equal(bundle.defaultOutfit, 'cozy_tunic');
  assert.deepEqual(Object.keys(bundle.weapons), []);
  assert.deepEqual(Object.keys(bundle.hats), ['cozy_hat']);
  const hat = bundle.hats.cozy_hat!;
  assert.equal(hat.mount, 'headwear');
  assert.equal(hat.socket, 'head_top');
  assert.equal(hat.rotateWithSocket, false);
  assert.equal(hat.hairMode, 'accessory');
  assert.equal(hat.targetSize[1], 12);
  assert.deepEqual(hat.offset, { x: 0, y: 4 });
  assert.equal(hat.anchor.x, hat.targetSize[0] * 0.5);
  assert.equal(hat.anchor.y, hat.targetSize[1] * 0.75);
  assert.deepEqual(Object.keys(bundle.telemetry.extraction), ['walk:S', 'walk:E', 'walk:N']);
  assert.deepEqual(Object.keys(bundle.telemetry.layerAlign!.hair), ['walk:S', 'walk:E', 'walk:N']);
  assert.deepEqual(Object.keys(bundle.telemetry.layerAlign!.outfits.cozy_tunic!), ['walk:S', 'walk:E', 'walk:N']);
  assert.ok(bundle.telemetry.layerAlign!.outfits.cozy_tunic!['walk:N']!.every(({ dx, dy }) => Math.abs(dx) <= 1 && Math.abs(dy) <= 1), 'real N tunic alignment stays within 1px');

  const root = await mkdtemp(join(tmpdir(), 'pxs-cozy48-pilot-export-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const strips = new Map<string, DecodedPng>();
  for (const direction of ['S', 'E', 'N', 'W'] as const) {
    const out = join(root, direction);
    const result = await exportRigCharacter(pilotPath, {
      out,
      formats: ['png', 'gif', 'frames', 'indexed', 'lut', 'aseprite', 'texturepacker', 'godot', 'manifest'],
      scale: 1, padding: 0, facing: 'e', hideEquipment: false,
      background: 'transparent', extensions: [], outfit: 'cozy_tunic', direction,
    });
    assert.equal(result.manifest.rigId, 'cozy_48_pilot');
    assert.equal(result.manifest.profile, 'cozy_48');
    assert.deepEqual(result.manifest.viewport, bundle.viewport);
    assert.equal(result.manifest.actions.length, 1);
    const exported = result.manifest.actions[0]!;
    assert.equal(exported.id, 'walk');
    assert.equal(exported.direction, direction);
    assert.equal(exported.strip, `cozy_48_pilot-walk-${direction}.png`);
    assert.equal(exported.gif, `cozy_48_pilot-walk-${direction}.gif`);
    assert.equal(exported.frames.length, 8);
    assert.deepEqual(result.manifest.sheet, { file: `cozy_48_pilot-${direction}-sheet.png`, width: 384, height: 60 });
    for (const frame of exported.frames) {
      assert.equal(frame.file, `walk-${direction}/${String(frame.index).padStart(3, '0')}.png`);
      const png = decodePng(await readFile(join(out, frame.file!)), { maxDimension: 64 });
      assert.deepEqual([png.width, png.height], [48, 60]);
    }
    const gif = await readFile(join(out, exported.gif!));
    assert.equal(gif.subarray(0, 6).toString('ascii'), 'GIF89a');
    const strip = decodePng(await readFile(join(out, exported.strip!)), { maxDimension: 512 });
    assert.deepEqual([strip.width, strip.height], [384, 60]);
    strips.set(direction, strip);
    const indexed = await readFile(join(out, result.manifest.palettes.original!.indexed.walk!));
    assert.equal(indexed.readUInt32BE(16), 384);
    assert.equal(indexed.readUInt32BE(20), 60);
    assert.equal(indexed[24], 8);
    assert.equal(indexed[25], 3, 'true indexed PNG');
    assert.ok(indexed.includes(Buffer.from('PLTE')));
    assert.ok(indexed.includes(Buffer.from('tRNS')));
    for (const preset of ['original', 'ember', 'frost', 'forest'] as const) {
      const palette = result.manifest.palettes[preset]!;
      await access(join(out, palette.lut!));
      await access(join(out, palette.indexed.walk!));
      const lut = decodePng(await readFile(join(out, palette.lut!)), { maxDimension: 256 });
      assert.equal(lut.height, 1, `${direction} ${preset} 1D LUT`);
      assert.equal(lut.width, action.directions[direction === 'W' ? 'E' : direction]!.strip.palette.length);
    }
    assert.deepEqual(
      result.manifest.hairLuts.walk,
      { original: null, ember: null, frost: null, forest: null },
      `${direction} complete-skin omits hair LUTs`,
    );
    assert.deepEqual(
      result.manifest.hairLayers.walk,
      { hair_bangs: null, hair_back: null, hair_top: null },
      `${direction} complete-skin omits hair layer exports`,
    );
    for (const gear of ['cozy_hat']) {
      await access(join(out, 'gear', `${gear}.png`));
      await access(join(out, 'gear', `${gear}-original-indexed.png`));
      await access(join(out, 'gear', `${gear}-palette-original.png`));
    }
    const aseprite = JSON.parse(await readFile(join(out, `cozy_48_pilot-${direction}.aseprite.json`), 'utf8')) as { frames: Record<string, unknown> };
    assert.equal(Object.keys(aseprite.frames).length, 8);
    const texturePacker = JSON.parse(await readFile(join(out, `cozy_48_pilot-${direction}.texturepacker.json`), 'utf8')) as { animations: Record<string, string[]> };
    assert.equal(texturePacker.animations.walk!.length, 8);
    const godot = await readFile(join(out, `cozy_48_pilot-${direction}.godot.tres`), 'utf8');
    assert.equal((godot.match(/\[sub_resource type="AtlasTexture"/g) ?? []).length, 8);
    await access(join(out, `cozy_48_pilot-${direction}.export.json`));
  }
  const east = strips.get('E')!;
  const west = strips.get('W')!;
  for (let frame = 0; frame < 8; frame += 1) {
    for (let y = 0; y < 60; y += 1) {
      for (let x = 0; x < 48; x += 1) {
        const e = (y * east.width + frame * 48 + 47 - x) * 4;
        const w = (y * west.width + frame * 48 + x) * 4;
        assert.deepEqual([...west.rgba.slice(w, w + 4)], [...east.rgba.slice(e, e + 4)], `W mirrors E frame ${frame} pixel ${x},${y}`);
      }
    }
  }

  const legacyOut = join(root, 'legacy');
  const legacy = await exportRigCharacter(RIG_PATH, {
    out: legacyOut, formats: ['png', 'manifest'], scale: 1, padding: 0, facing: 'e',
    hideEquipment: false, background: 'transparent', extensions: [],
  });
  assert.equal(Object.hasOwn(legacy.manifest.actions[0]!, 'direction'), false);
  assert.equal(legacy.manifest.actions[0]!.strip, 'side_chibi_64_mvp-idle.png');
  assert.deepEqual(legacy.manifest.sheet, { file: 'side_chibi_64_mvp-sheet.png', width: 256, height: 1120 });
  await access(join(legacyOut, 'side_chibi_64_mvp-idle.png'));
  await access(join(legacyOut, 'side_chibi_64_mvp-sheet.png'));
});
