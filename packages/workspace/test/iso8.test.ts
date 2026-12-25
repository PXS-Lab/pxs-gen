import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { ARCH_GRID_2X4 } from '../src/extract.ts';
import { decodePng, encodePng, type DecodedPng } from '../src/png.ts';
import { exportRigCharacter } from '../src/rig-export.ts';
import { drawGear } from '../src/rig-compositor.ts';
import {
  COZY_48_ISO8_PROFILE,
  COZY_48_PROFILE,
  RIG_PROFILES,
  STUDIO_64_ISO8_PROFILE,
  STUDIO_64_PROFILE,
  getRigProfile,
  type RigProfileId,
} from '../src/rig-profile.ts';
import {
  PROFILE_ARCHETYPE,
  compileRigCharacter,
  decodeSpriteIndices,
  renderOutfitLayer,
  renderSerialized,
  resolveActionDirection,
  type RigCharacterBundle,
  type SerializedAction,
  type SerializedActionDirection,
  type SerializedIndexedSprite,
} from '../src/rig-pipeline.ts';
import { FACE_BUDGET } from '../src/ref-card.ts';
import type { RigProfileId as RuntimeRigProfileId } from '@pxs-gen/runtime';

const CARD_SCALE = 8;
const EYE = [18, 18, 28] as const;
const SKIN = [246, 200, 160] as const;
const HAIR = [110, 65, 35] as const;
const BODY = [90, 130, 190] as const;
const TUNIC = [120, 150, 190] as const;
const COLLAR = [170, 200, 230] as const;
const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

type Iso8Direction = 'S' | 'SE' | 'E' | 'NE' | 'N';
type Layer = 'base' | 'hair' | 'outfit';
type StudioIso8Direction = 'S' | 'SE' | 'E' | 'NE' | 'N';
type StudioLayer = 'base' | 'hair' | 'outfit';

/** Synthetic 2x4 studio_64 raw cards; S/SE/E keep eyes, NE/N are eye-less back views. */
function makeStudioIso8RawSheet(direction: StudioIso8Direction, layer: StudioLayer): Uint8Array {
  const cfg = ARCH_GRID_2X4.studio_64;
  const scale = 8;
  const width = cfg.grid[0] * scale;
  const height = cfg.grid[1] * scale;
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set([255, 0, 255, 255], i * 4);
  const paint = (frame: number, x0: number, y0: number, x1: number, y1: number, color: readonly [number, number, number]): void => {
    const row = Math.floor(frame / 4);
    const col = frame % 4;
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cx = x0; cx <= x1; cx += 1) {
        const vx = cx + cfg.centers[col]! - 32;
        const vy = cy + cfg.row_base_y[row]! - cfg.foot_y;
        if (vx < cfg.x_bounds[col]! || vx >= cfg.x_bounds[col + 1]!) continue;
        if (vy < cfg.y_bounds[row]! || vy >= cfg.y_bounds[row + 1]!) continue;
        for (let y = vy * scale; y < (vy + 1) * scale; y += 1) {
          for (let x = vx * scale; x < (vx + 1) * scale; x += 1) {
            rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
          }
        }
      }
    }
  };
  for (let f = 0; f < 8; f += 1) {
    // Raw bald-head top sits at cell row 6; the iso8 +1y calibration moves head_top to row 7.
    paint(f, 26, 6, 37, 21, SKIN);
    if (direction !== 'NE' && direction !== 'N') {
      paint(f, 29, 13, 30, 15, EYE);
      paint(f, 34, 13, 35, 15, EYE);
    }
    paint(f, 27, 22, 36, 58, BODY);
    if (layer === 'hair') {
      paint(f, 25, 5, 38, 8, HAIR);
      paint(f, 24, 9, 25, 21, HAIR);
      paint(f, 38, 9, 39, 21, HAIR);
    }
    if (layer === 'outfit') {
      paint(f, 26, 22, 37, 58, TUNIC);
      paint(f, 26, 22, 37, 24, COLLAR);
    }
  }
  return encodePng(width, height, rgba);
}

/** Synthetic 2x4 cozy_48 raw cards; NE is eye-less back-facing while S/SE/E/N keep eyes. */
function makeIso8RawSheet(direction: Iso8Direction, layer: Layer): Uint8Array {
  const cfg = ARCH_GRID_2X4.cozy_48;
  const [gw, gh] = cfg.grid;
  const width = gw * CARD_SCALE;
  const height = gh * CARD_SCALE;
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set([255, 0, 255, 255], i * 4);
  const paint = (frame: number, cx0: number, cy0: number, cx1: number, cy1: number, color: readonly [number, number, number]): void => {
    const row = Math.floor(frame / 4);
    const col = frame % 4;
    const vx0 = cfg.x_bounds[col]!;
    const vy0 = cfg.y_bounds[row]!;
    for (let y0 = cy0; y0 <= cy1; y0 += 1) {
      for (let x0 = cx0; x0 <= cx1; x0 += 1) {
        const vx = vx0 + x0 - 6;
        const vy = cfg.row_base_y[row]! - cfg.foot_y + y0;
        if (vx < cfg.x_bounds[col]! || vx >= cfg.x_bounds[col + 1]!) continue;
        if (vy < cfg.y_bounds[row]! || vy >= cfg.y_bounds[row + 1]!) continue;
        for (let y = vy * CARD_SCALE; y < (vy + 1) * CARD_SCALE; y += 1) {
          for (let x = vx * CARD_SCALE; x < (vx + 1) * CARD_SCALE; x += 1) {
            rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
          }
        }
      }
    }
  };
  for (let f = 0; f < 8; f += 1) {
    paint(f, 17, 6, 30, 19, SKIN);
    if (direction !== 'NE') {
      paint(f, 20, 12, 20, 13, EYE);
      paint(f, 26, 12, 26, 13, EYE);
    }
    paint(f, 19, 20, 28, 40, BODY);
    if (layer === 'hair') {
      if (direction === 'NE') {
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

test('COZY_48_ISO8_PROFILE exposes the exact iso8 contract and is registered', () => {
  const p = getRigProfile('cozy_48_iso8');
  assert.equal(p.schemaVersion, 'rig-profile/1');
  assert.equal(p.id, 'cozy_48_iso8');
  assert.equal(p.cell, 48);
  assert.equal(p.footY, 40);
  assert.deepEqual(p.perspective, { kind: 'iso8', pitchSin: 0.4472, bodyYawDeg: 0, headYawDeg: 0 });
  assert.deepEqual(p.directions, {
    codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'],
    canonical: ['S', 'SE', 'E', 'NE', 'N'],
    mirror: [
      { from: 'SE', to: 'SW', flipX: true },
      { from: 'E', to: 'W', flipX: true },
      { from: 'NE', to: 'NW', flipX: true },
    ],
    facingYawDeg: 0,
  });
  assert.deepEqual(p.virtualGrid, COZY_48_PROFILE.virtualGrid);
  assert.deepEqual(p.viewport, COZY_48_PROFILE.viewport);
  assert.deepEqual(p.faceBudget, FACE_BUDGET.cozy_48);
  assert.deepEqual(p.headHairSplit, COZY_48_PROFILE.headHairSplit);
  assert.equal(p.neckY, COZY_48_PROFILE.neckY);
  assert.deepEqual(p.weaponFloatBob, COZY_48_PROFILE.weaponFloatBob);
  assert.deepEqual(p.body, COZY_48_PROFILE.body);
  assert.deepEqual(p.ikParams, COZY_48_PROFILE.ikParams);
  assert.deepEqual(p.sockets, COZY_48_PROFILE.sockets);
  assert.deepEqual(p.capabilities, COZY_48_PROFILE.capabilities);
  assert.deepEqual(PROFILE_ARCHETYPE, {
    cozy_48_iso8: 'cozy_48',
    studio_64_iso8: 'studio_64',
    chibi_32_iso8: 'chibi_32',
    heroic_128_iso8: 'heroic_128',
    quad_pet_64: 'quad_pet_64',
  });
});

test('STUDIO_64_ISO8_PROFILE exposes the exact iso8 contract, calibrated head_top, and is registered', () => {
  const p = getRigProfile('studio_64_iso8');
  assert.equal(p.schemaVersion, 'rig-profile/1');
  assert.equal(p.id, 'studio_64_iso8');
  assert.equal(p.cell, 64);
  assert.equal(p.footY, 58);
  assert.deepEqual(p.perspective, { kind: 'iso8', pitchSin: 0.4472, bodyYawDeg: 0, headYawDeg: 0 });
  assert.deepEqual(p.directions, {
    codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'],
    canonical: ['S', 'SE', 'E', 'NE', 'N'],
    mirror: [
      { from: 'SE', to: 'SW', flipX: true },
      { from: 'E', to: 'W', flipX: true },
      { from: 'NE', to: 'NW', flipX: true },
    ],
    facingYawDeg: 0,
  });
  assert.deepEqual(p.virtualGrid, STUDIO_64_PROFILE.virtualGrid);
  assert.deepEqual(p.viewport, STUDIO_64_PROFILE.viewport);
  assert.deepEqual(p.faceBudget, FACE_BUDGET.studio_64);
  assert.deepEqual(p.headHairSplit, STUDIO_64_PROFILE.headHairSplit);
  assert.equal(p.neckY, STUDIO_64_PROFILE.neckY);
  assert.deepEqual(p.weaponFloatBob, STUDIO_64_PROFILE.weaponFloatBob);
  assert.deepEqual(p.body, STUDIO_64_PROFILE.body);
  assert.deepEqual(p.ikParams, STUDIO_64_PROFILE.ikParams);
  assert.deepEqual(p.sockets, {
    ...STUDIO_64_PROFILE.sockets,
    head_top: { ...STUDIO_64_PROFILE.sockets.head_top, offset: { x: 0, y: 1 } },
  });
  assert.deepEqual(p.capabilities, STUDIO_64_PROFILE.capabilities);
  assert.equal(PROFILE_ARCHETYPE.studio_64_iso8, 'studio_64');
});

test('STUDIO_64_PROFILE topdown4 contract stays unchanged', () => {
  const p = STUDIO_64_PROFILE;
  assert.equal(RIG_PROFILES.studio_64, STUDIO_64_PROFILE);
  assert.equal(p.id, 'studio_64');
  assert.equal(p.cell, 64);
  assert.equal(p.footY, 58);
  assert.deepEqual(p.perspective, { kind: 'topdown4', pitchSin: 0.5, bodyYawDeg: 0, headYawDeg: 0 });
  assert.deepEqual(p.directions.codes, ['S', 'E', 'N', 'W']);
  assert.deepEqual(p.sockets.head_top!.offset, { x: 0, y: 0 });
});

const studioIso8WorkspaceProfileId: RigProfileId = 'studio_64_iso8';
const studioIso8RuntimeProfileId: RuntimeRigProfileId = studioIso8WorkspaceProfileId;

test('STUDIO_64_ISO8_PROFILE nested field mutation cannot alter STUDIO_64_PROFILE', () => {
  const snapshot = structuredClone(STUDIO_64_PROFILE);
  const originalX = STUDIO_64_ISO8_PROFILE.sockets.head_top!.offset!.x;
  const originalUpperArm = STUDIO_64_ISO8_PROFILE.ikParams.upperArm;
  try {
    STUDIO_64_ISO8_PROFILE.sockets.head_top!.offset!.x = 9;
    STUDIO_64_ISO8_PROFILE.ikParams.upperArm = 999;
    assert.deepEqual(STUDIO_64_PROFILE, snapshot);
  } finally {
    STUDIO_64_ISO8_PROFILE.sockets.head_top!.offset!.x = originalX;
    STUDIO_64_ISO8_PROFILE.ikParams.upperArm = originalUpperArm;
  }
});

test('studio_64_iso8 resolves all eight directions with the declared mirror map', () => {
  const view = {} as SerializedActionDirection;
  const action = {
    id: 'walk',
    frameDurationMs: 140,
    loop: true,
    weaponSocket: 'weapon_float',
    directions: { S: view, SE: view, E: view, NE: view, N: view },
  } as unknown as SerializedAction;
  for (const direction of ['S', 'SE', 'E', 'NE', 'N'] as const) {
    const resolved = resolveActionDirection(action, STUDIO_64_ISO8_PROFILE, direction);
    assert.equal(resolved.key, direction);
    assert.equal(resolved.mirrored, false);
  }
  for (const [target, source] of [['SW', 'SE'], ['W', 'E'], ['NW', 'NE']] as const) {
    const resolved = resolveActionDirection(action, STUDIO_64_ISO8_PROFILE, target);
    assert.equal(resolved.key, source);
    assert.equal(resolved.mirrored, true);
    assert.equal(resolved.view, view);
  }
  assert.equal(resolveActionDirection(action, STUDIO_64_ISO8_PROFILE).key, 'S');
  assert.throws(() => resolveActionDirection(action, STUDIO_64_ISO8_PROFILE, 'Q'), /unknown direction "Q"/);
});

test('compileRigCharacter aliases studio_64_iso8 to studio_64, applies the +1y head_top calibration, and keeps NE/N back-facing', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-studio64-iso8-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const canonical = ['S', 'SE', 'E', 'NE', 'N'] as const;
  const paths: Record<StudioIso8Direction, { base: string; hair: string; outfit: string }> = {
    S: {} as never, SE: {} as never, E: {} as never, NE: {} as never, N: {} as never,
  };
  for (const direction of canonical) {
    for (const layer of ['base', 'hair', 'outfit'] as const) {
      const filePath = join(root, `${direction}_${layer}.png`);
      await writeFile(filePath, makeStudioIso8RawSheet(direction, layer));
      paths[direction][layer] = filePath;
    }
  }
  const bundle = await compileRigCharacter({
    id: 'studio_64_iso8_test',
    profile: STUDIO_64_ISO8_PROFILE,
    actions: [{
      id: 'walk',
      frameDurationMs: 140,
      loop: true,
      weaponSocket: 'weapon_float',
      directions: Object.fromEntries(canonical.map((direction) => [direction, {
        rawPath: paths[direction].hair,
        baseRawPath: paths[direction].base,
      }])),
    }],
    outfits: [{
      id: 'xianxia_robe',
      label: 'Xianxia Robe',
      directionRawPaths: { walk: Object.fromEntries(canonical.map((direction) => [direction, paths[direction].outfit])) },
    }],
    defaultOutfit: 'xianxia_robe',
    gear: [],
  });
  assert.equal(bundle.profile, 'studio_64_iso8');
  assert.equal(bundle.cell, 64);
  assert.deepEqual(bundle.viewport, { width: 64, height: 80, baseOffsetY: 14 });
  const action = bundle.actions.walk!;
  const multi = action as Extract<SerializedAction, { directions: Record<string, unknown> }>;
  assert.deepEqual(Object.keys(multi.directions), [...canonical]);
  assert.deepEqual(Object.keys(bundle.telemetry.extraction).sort(), canonical.map((d) => `walk:${d}`).sort());
  for (const direction of canonical) {
    const view = multi.directions[direction]!;
    assert.equal(view.strip.width, 64 * 8);
    assert.equal(view.strip.height, 64);
    assert.equal(view.hairLayers?.frames.length, 8);
    assert.equal(view.outfits?.xianxia_robe?.frames.length, 8);
    assert.equal(view.sockets.length, 8);
    for (const frame of view.sockets) {
      assert.equal(frame.sockets.head_top!.x, 32, `${direction} frame ${frame.frame} head_top.x`);
      assert.equal(frame.sockets.head_top!.y, 7, `${direction} frame ${frame.frame} head_top.y includes +1y iso8 offset`);
    }
    if (direction === 'NE' || direction === 'N') {
      assert.deepEqual(view.zOrder, ['base_body', 'outfit', 'hair_back', 'hair_top', 'back', 'front', 'outline']);
      let bangsOpaque = 0;
      let backOpaque = 0;
      for (let f = 0; f < 8; f += 1) {
        const hair = view.hairLayers.frames[f]!;
        const bangs = decodeSpriteIndices(hair.hair_bangs);
        const back = decodeSpriteIndices(hair.hair_back);
        for (let p = 0; p < 64 * 64; p += 1) {
          if (bangs[p] !== hair.hair_bangs.transparentIndex) bangsOpaque += 1;
          if (back[p] !== hair.hair_back.transparentIndex) backOpaque += 1;
        }
      }
      assert.equal(bangsOpaque, 0, `${direction} routes back-of-head hair into hair_back/hair_top, not bangs`);
      assert.ok(backOpaque > 0, `${direction} hair_back carries visible back-of-head hair`);
    } else {
      assert.equal(view.zOrder, undefined, `${direction} keeps legacy layer order`);
    }
  }
});

test('COZY_48_PROFILE topdown4 contract stays unchanged', () => {
  const p = COZY_48_PROFILE;
  assert.equal(RIG_PROFILES.cozy_48, COZY_48_PROFILE);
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
  assert.equal(p.capabilities.actions.length, 1);
  assert.equal(p.capabilities.actions[0], 'walk');
});

// Compile-only assertion: `pnpm run typecheck` verifies workspace and runtime RigProfileId agree.
const workspaceProfileId: RigProfileId = 'cozy_48_iso8';
const runtimeProfileId: RuntimeRigProfileId = workspaceProfileId;

test('COZY_48_ISO8_PROFILE nested field mutation cannot alter COZY_48_PROFILE', () => {
  const snapshot = structuredClone(COZY_48_PROFILE.ikParams);
  const originalUpperArm = COZY_48_ISO8_PROFILE.ikParams.upperArm;
  try {
    COZY_48_ISO8_PROFILE.ikParams.upperArm = 999;
    assert.deepEqual(COZY_48_PROFILE.ikParams, snapshot);
  } finally {
    COZY_48_ISO8_PROFILE.ikParams.upperArm = originalUpperArm;
  }
});

test('iso8 resolves all eight directions with the declared mirror map', () => {
  const view = {} as SerializedActionDirection;
  const action = {
    id: 'walk',
    frameDurationMs: 140,
    loop: true,
    weaponSocket: 'weapon_float',
    directions: { S: view, SE: view, E: view, NE: view, N: view },
  } as unknown as SerializedAction;
  const canonical = ['S', 'SE', 'E', 'NE', 'N'] as const;
  for (const direction of canonical) {
    const resolved = resolveActionDirection(action, COZY_48_ISO8_PROFILE, direction);
    assert.equal(resolved.key, direction);
    assert.equal(resolved.mirrored, false);
  }
  for (const [target, source] of [['SW', 'SE'], ['W', 'E'], ['NW', 'NE']] as const) {
    const resolved = resolveActionDirection(action, COZY_48_ISO8_PROFILE, target);
    assert.equal(resolved.key, source);
    assert.equal(resolved.mirrored, true);
    assert.equal(resolved.view, view);
  }
  assert.equal(resolveActionDirection(action, COZY_48_ISO8_PROFILE).key, 'S');
  assert.throws(() => resolveActionDirection(action, COZY_48_ISO8_PROFILE, 'Q'), /unknown direction "Q"/);
});

test('compileRigCharacter aliases cozy_48_iso8 to cozy_48, stores five canonical views and NE back-facing z-order', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-cozy48-iso8-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const canonical = ['S', 'SE', 'E', 'NE', 'N'] as const;
  const paths: Record<Iso8Direction, { base: string; hair: string; outfit: string }> = {
    S: {} as never, SE: {} as never, E: {} as never, NE: {} as never, N: {} as never,
  };
  for (const direction of canonical) {
    for (const layer of ['base', 'hair', 'outfit'] as const) {
      const filePath = join(root, `${direction}_${layer}.png`);
      await writeFile(filePath, makeIso8RawSheet(direction, layer));
      paths[direction][layer] = filePath;
    }
  }
  const bundle = await compileRigCharacter({
    id: 'cozy_48_iso8_test',
    profile: COZY_48_ISO8_PROFILE,
    actions: [{
      id: 'walk',
      frameDurationMs: 140,
      loop: true,
      weaponSocket: 'weapon_float',
      directions: Object.fromEntries(canonical.map((direction) => [direction, {
        rawPath: paths[direction].hair,
        baseRawPath: paths[direction].base,
      }])),
    }],
    outfits: [{
      id: 'cozy_tunic',
      label: 'Cozy Tunic',
      directionRawPaths: { walk: Object.fromEntries(canonical.map((direction) => [direction, paths[direction].outfit])) },
    }],
    defaultOutfit: 'cozy_tunic',
    gear: [],
  });
  assert.equal(bundle.profile, 'cozy_48_iso8');
  assert.equal(bundle.cell, 48);
  assert.deepEqual(bundle.viewport, { width: 48, height: 60, baseOffsetY: 10 });
  const action = bundle.actions.walk!;
  const multi = action as Extract<SerializedAction, { directions: Record<string, unknown> }>;
  assert.deepEqual(Object.keys(multi.directions), [...canonical]);
  assert.deepEqual(Object.keys(bundle.telemetry.extraction).sort(), canonical.map((d) => `walk:${d}`).sort());
  for (const direction of canonical) {
    const view = multi.directions[direction]!;
    assert.equal(view.strip.width, 48 * 8);
    assert.equal(view.strip.height, 48);
    assert.equal(view.hairLayers?.frames.length, 8);
    const backFacing = direction === 'NE' || direction === 'N';
    if (backFacing) {
      assert.deepEqual(view.zOrder, ['base_body', 'outfit', 'hair_back', 'hair_top', 'back', 'front', 'outline']);
      let bangsOpaque = 0;
      let backOpaque = 0;
      for (let f = 0; f < 8; f += 1) {
        const hair = view.hairLayers.frames[f]!;
        const bangs = decodeSpriteIndices(hair.hair_bangs);
        const back = decodeSpriteIndices(hair.hair_back);
        for (let p = 0; p < 48 * 48; p += 1) {
          if (bangs[p] !== hair.hair_bangs.transparentIndex) bangsOpaque += 1;
          if (back[p] !== hair.hair_back.transparentIndex) backOpaque += 1;
        }
      }
      assert.equal(bangsOpaque, 0, `${direction} routes back-of-head hair into hair_back/hair_top, not bangs`);
      assert.ok(backOpaque > 0, `${direction} hair_back carries visible back-of-head hair`);
    } else {
      assert.equal(view.zOrder, undefined, `${direction} keeps legacy layer order`);
    }
  }
});

test('shipped cozy_48_iso8 rig is compact, byte-identical to Viewer data, reuses gear art, and exports all eight directions', async (t) => {
  const rigPath = join(REPO_ROOT, 'packages/workspace/rigs/cozy_48_iso8/rig.json');
  const viewerPath = join(REPO_ROOT, 'packages/viewer/assets/cozy48-iso8-data.json');
  const pilotPath = join(REPO_ROOT, 'packages/workspace/rigs/cozy_48_pilot/rig.json');
  const [rigText, viewerBytes, pilotBytes] = await Promise.all([
    readFile(rigPath, 'utf8'), readFile(viewerPath), readFile(pilotPath),
  ]);
  assert.equal(rigText, JSON.stringify(JSON.parse(rigText)), 'compact rig JSON');
  assert.equal(Buffer.compare(Buffer.from(rigText), viewerBytes), 0, 'Viewer data is byte-identical');
  const bundle = JSON.parse(rigText) as RigCharacterBundle;
  const pilot = JSON.parse(pilotBytes.toString('utf8')) as RigCharacterBundle;
  assert.equal(bundle.id, 'cozy_48_iso8');
  assert.equal(bundle.profile, 'cozy_48_iso8');
  assert.equal(bundle.cell, 48);
  assert.deepEqual(bundle.viewport, { width: 48, height: 60, baseOffsetY: 10 });
  assert.deepEqual(bundle.weapons, pilot.weapons, 'weapons remain empty across pilot and iso8');
  assert.deepEqual(bundle.hats.cozy_hat.sprite, pilot.hats.cozy_hat.sprite, 'cozy_hat art is reused unchanged');
  assert.deepEqual(bundle.hats.cozy_hat, pilot.hats.cozy_hat, 'cozy_hat matches pilot including seating offset');
  assert.deepEqual(bundle.hats.cozy_hat.offset, { x: 0, y: 4 }, 'iso8 hat seating calibration');
  assert.equal(bundle.hats.cozy_hat.hairMode, 'accessory');
  assert.deepEqual(bundle.hats.cozy_hat.compatibleSlots, ['headgear']);
  assert.deepEqual(bundle.telemetry.gear, pilot.telemetry.gear, 'shipped gear telemetry is reused unchanged');
  assert.deepEqual(Object.keys(bundle.weapons), []);
  assert.deepEqual(Object.keys(bundle.hats), ['cozy_hat']);
  assert.deepEqual(bundle.outfits, { cozy_tunic: { id: 'cozy_tunic', label: 'Cozy Tunic', composition: 'complete' } });
  assert.equal(bundle.defaultOutfit, 'cozy_tunic');
  assert.deepEqual(bundle.slotSchema?.sockets, ['back', 'head_top']);
  assert.equal(bundle.slotSchema?.primaryWeaponSlot, null);

  const sprites: SerializedIndexedSprite[] = [];
  const collect = (value: unknown): void => {
    if (value === null || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      value.forEach(collect);
      return;
    }
    const object = value as Record<string, unknown>;
    if (typeof object.indices === 'string') sprites.push(object as unknown as SerializedIndexedSprite);
    else Object.values(object).forEach(collect);
  };
  collect(bundle);
  assert.equal(sprites.length, 46);
  for (const sprite of sprites) {
    assert.equal(sprite.codec, 'rle-b64/1');
    assert.equal(decodeSpriteIndices(sprite).byteLength, sprite.width * sprite.height);
  }

  const action = bundle.actions.walk as Extract<SerializedAction, { directions: Record<string, SerializedActionDirection> }>;
  const canonical = ['S', 'SE', 'E', 'NE', 'N'] as const;
  assert.deepEqual(Object.keys(bundle.actions), ['walk']);
  assert.deepEqual(Object.keys(action.directions), [...canonical], 'only canonical views are stored');
  assert.equal(action.frameDurationMs, 140);
  assert.equal(action.loop, true);
  assert.equal(action.weaponSocket, 'weapon_float');
  for (const direction of canonical) {
    const view = action.directions[direction]!;
    assert.deepEqual([view.strip.width, view.strip.height], [384, 48]);
    assert.equal(view.hairLayers, undefined, `${direction} omits hairLayers under complete-skin composition`);
    assert.equal(view.outfits?.cozy_tunic?.palette.length, 24, `${direction} complete outfit palette size`);
    assert.equal(view.outfits?.cozy_tunic?.frames.length, 8);
    assert.equal(view.sockets.length, 8);
    if (direction === 'N' || direction === 'NE') {
      assert.deepEqual(view.zOrder, ['base_body', 'outfit', 'hair_back', 'hair_top', 'back', 'front', 'outline']);
    } else {
      assert.equal(view.zOrder, undefined);
    }
  }

  const hat = bundle.hats.cozy_hat!;
  const hatSprite = renderSerialized(hat.sprite);
  for (const direction of COZY_48_ISO8_PROFILE.directions.codes) {
    const { view } = resolveActionDirection(action, COZY_48_ISO8_PROFILE, direction);
    const outfitSet = view.outfits!.cozy_tunic!;
    for (let frame = 0; frame < view.sockets.length; frame += 1) {
      const outfit = renderOutfitLayer(outfitSet.frames[frame]!, outfitSet);
      let headTop = 48;
      for (let y = 0; y < 48; y += 1) {
        for (let x = 21; x <= 26; x += 1) {
          if (outfit.rgba[(y * 48 + x) * 4 + 3]! >= 128) headTop = Math.min(headTop, y);
        }
      }
      const socket = view.sockets[frame]!.sockets.head_top!;
      const hatOnly = { width: 48, height: 48, rgba: new Uint8Array(48 * 48 * 4) };
      drawGear(
        hatOnly,
        { ...hatSprite, anchor: hat.anchor, mount: hat.mount },
        socket.x + hat.offset.x,
        socket.y + hat.offset.y,
        0,
      );
      let hatBottom = -1;
      for (let y = 0; y < 48; y += 1) {
        for (let x = 21; x <= 26; x += 1) {
          if (hatOnly.rgba[(y * 48 + x) * 4 + 3]! >= 128) hatBottom = Math.max(hatBottom, y);
        }
      }
      assert.ok(
        hatBottom >= headTop,
        `${direction} frame ${frame + 1}: hat brim ${hatBottom} must meet visible complete outfit head at ${headTop}`,
      );
    }
  }

  const root = await mkdtemp(join(tmpdir(), 'pxs-cozy48-iso8-shipped-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const mirrors = { SW: 'SE', W: 'E', NW: 'NE' } as const;
  const strips = new Map<string, DecodedPng>();
  for (const direction of COZY_48_ISO8_PROFILE.directions.codes) {
    const source = direction in mirrors ? mirrors[direction as keyof typeof mirrors] : direction;
    const resolved = resolveActionDirection(action, COZY_48_ISO8_PROFILE, direction);
    assert.equal(resolved.key, source, `${direction} source`);
    assert.equal(resolved.mirrored, source !== direction, `${direction} mirror flag`);
    const out = join(root, direction);
    const result = await exportRigCharacter(rigPath, {
      out,
      formats: ['png'],
      scale: 1,
      padding: 0,
      facing: 'e',
      hideEquipment: false,
      background: 'transparent',
      extensions: [],
      outfit: 'cozy_tunic',
      direction,
    });
    const exported = result.manifest.actions[0]!;
    assert.equal(exported.direction, direction);
    assert.equal(exported.frames.length, 8);
    assert.deepEqual(result.manifest.gear, ['cozy_hat']);
    const strip = decodePng(await readFile(join(out, exported.strip!)), { maxDimension: 512 });
    assert.deepEqual([strip.width, strip.height], [384, 60]);
    strips.set(direction, strip);
  }
  for (const [target, source] of Object.entries(mirrors)) {
    const mirrored = strips.get(target)!;
    const stored = strips.get(source)!;
    for (let frame = 0; frame < 8; frame += 1) {
      for (let y = 0; y < 60; y += 1) {
        for (let x = 0; x < 48; x += 1) {
          const from = (y * stored.width + frame * 48 + 47 - x) * 4;
          const to = (y * mirrored.width + frame * 48 + x) * 4;
          assert.deepEqual(
            [...mirrored.rgba.subarray(to, to + 4)],
            [...stored.rgba.subarray(from, from + 4)],
            `${target} mirrors ${source} frame ${frame} pixel ${x},${y}`,
          );
        }
      }
    }
  }
});

test('shipped studio_64_iso8 rig is compact, byte-identical to Viewer data, reuses gear art, and exports all eight directions', async (t) => {
  const rigPath = join(REPO_ROOT, 'packages/workspace/rigs/studio_64_iso8/rig.json');
  const viewerPath = join(REPO_ROOT, 'packages/viewer/assets/studio64-iso8-data.json');
  const pilotPath = join(REPO_ROOT, 'packages/workspace/rigs/studio_64_pilot/rig.json');
  const [rigText, viewerBytes, pilotBytes] = await Promise.all([
    readFile(rigPath, 'utf8'), readFile(viewerPath), readFile(pilotPath),
  ]);
  assert.equal(rigText, JSON.stringify(JSON.parse(rigText)), 'compact rig JSON');
  assert.equal(Buffer.compare(Buffer.from(rigText), viewerBytes), 0, 'Viewer data is byte-identical');
  const bundle = JSON.parse(rigText) as RigCharacterBundle;
  const pilot = JSON.parse(pilotBytes.toString('utf8')) as RigCharacterBundle;
  assert.equal(bundle.id, 'studio_64_iso8');
  assert.equal(bundle.profile, 'studio_64_iso8');
  assert.equal(bundle.cell, 64);
  assert.deepEqual(bundle.viewport, { width: 64, height: 80, baseOffsetY: 14 });
  assert.deepEqual(bundle.weapons, pilot.weapons, 'jade_sword is reused unchanged');
  assert.equal(bundle.weapons.jade_sword!.grip, 'float');
  assert.deepEqual(bundle.weapons.jade_sword!.compatibleSlots, ['weapon_float']);
  assert.deepEqual(bundle.hats.jade_crown.sprite, pilot.hats.jade_crown.sprite, 'jade_crown art is reused unchanged');
  assert.deepEqual(bundle.hats.jade_crown, pilot.hats.jade_crown, 'jade_crown matches pilot including seating offset');
  assert.deepEqual(bundle.hats.jade_crown.offset, { x: 0, y: 1 }, 'iso8 crown seating calibration');
  assert.deepEqual(bundle.hats.jade_crown.compatibleSlots, ['headgear']);
  assert.deepEqual(bundle.telemetry.gear, pilot.telemetry.gear, 'shipped gear telemetry is reused unchanged');
  assert.deepEqual(Object.keys(bundle.weapons), ['jade_sword']);
  assert.deepEqual(Object.keys(bundle.hats), ['jade_crown']);
  assert.deepEqual(bundle.outfits, { xianxia_robe: { id: 'xianxia_robe', label: 'Xianxia Robe', composition: 'complete' } });
  assert.equal(bundle.defaultOutfit, 'xianxia_robe');
  assert.deepEqual(bundle.slotSchema?.sockets, ['weapon_float', 'back', 'head_top']);
  assert.equal(bundle.slotSchema?.primaryWeaponSlot, 'weapon_float');

  const sprites: SerializedIndexedSprite[] = [];
  const collect = (value: unknown): void => {
    if (value === null || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      value.forEach(collect);
      return;
    }
    const object = value as Record<string, unknown>;
    if (typeof object.indices === 'string') sprites.push(object as unknown as SerializedIndexedSprite);
    else Object.values(object).forEach(collect);
  };
  collect(bundle);
  assert.equal(sprites.length, 47);
  for (const sprite of sprites) {
    assert.equal(sprite.codec, 'rle-b64/1');
    assert.equal(decodeSpriteIndices(sprite).byteLength, sprite.width * sprite.height);
  }

  const action = bundle.actions.walk as Extract<SerializedAction, { directions: Record<string, SerializedActionDirection> }>;
  const canonical = ['S', 'SE', 'E', 'NE', 'N'] as const;
  assert.deepEqual(Object.keys(bundle.actions), ['walk']);
  assert.deepEqual(Object.keys(action.directions), [...canonical], 'only canonical views are stored');
  assert.equal(action.frameDurationMs, 140);
  assert.equal(action.loop, true);
  assert.equal(action.weaponSocket, 'weapon_float');
  for (const direction of canonical) {
    const view = action.directions[direction]!;
    assert.deepEqual([view.strip.width, view.strip.height], [512, 64]);
    assert.equal(view.hairLayers, undefined, `${direction} omits hairLayers under complete-skin composition`);
    assert.equal(view.outfits?.xianxia_robe?.palette.length, 24, `${direction} complete outfit palette size`);
    assert.equal(view.outfits?.xianxia_robe?.frames.length, 8);
    assert.equal(view.sockets.length, 8);
    if (direction === 'N' || direction === 'NE') {
      assert.deepEqual(view.zOrder, ['base_body', 'outfit', 'hair_back', 'hair_top', 'back', 'front', 'outline']);
    } else {
      assert.equal(view.zOrder, undefined);
    }
  }

  const hat = bundle.hats.jade_crown!;
  const hatSprite = renderSerialized(hat.sprite);
  // Mirrored SW/W/NW crown seating is covered by the all-eight-direction runtime and export parity checks.
  for (const direction of STUDIO_64_ISO8_PROFILE.directions.canonical) {
    const { view } = resolveActionDirection(action, STUDIO_64_ISO8_PROFILE, direction);
    const outfitSet = view.outfits!.xianxia_robe!;
    for (let frame = 0; frame < view.sockets.length; frame += 1) {
      const outfit = renderOutfitLayer(outfitSet.frames[frame]!, outfitSet);
      const socket = view.sockets[frame]!.sockets.head_top!;
      const hatOnly = { width: 64, height: 64, rgba: new Uint8Array(64 * 64 * 4) };
      drawGear(
        hatOnly,
        { ...hatSprite, anchor: hat.anchor, mount: hat.mount },
        socket.x + hat.offset.x,
        socket.y + hat.offset.y,
        0,
      );
      let maxOverlap = -999;
      for (let x = 29; x <= 35; x += 1) {
        let headTop = 64;
        for (let y = 0; y < 64; y += 1) {
          if (outfit.rgba[(y * 64 + x) * 4 + 3]! >= 128) headTop = Math.min(headTop, y);
        }
        let hatBottom = -1;
        for (let y = 0; y < 64; y += 1) {
          if (hatOnly.rgba[(y * 64 + x) * 4 + 3]! >= 128) hatBottom = Math.max(hatBottom, y);
        }
        assert.ok(
          hatBottom >= headTop - 1 && headTop < 64,
          `${direction} frame ${frame + 1} x=${x}: hat brim ${hatBottom} must sit within 1px of complete outfit head at ${headTop}`,
        );
        maxOverlap = Math.max(maxOverlap, hatBottom - headTop);
      }
      assert.ok(maxOverlap >= 0, `${direction} frame ${frame + 1}: jade_crown seats onto complete outfit head`);
    }
  }

  const root = await mkdtemp(join(tmpdir(), 'pxs-studio64-iso8-shipped-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const mirrors = { SW: 'SE', W: 'E', NW: 'NE' } as const;
  const strips = new Map<string, DecodedPng>();
  for (const direction of STUDIO_64_ISO8_PROFILE.directions.codes) {
    const source = direction in mirrors ? mirrors[direction as keyof typeof mirrors] : direction;
    const resolved = resolveActionDirection(action, STUDIO_64_ISO8_PROFILE, direction);
    assert.equal(resolved.key, source, `${direction} source`);
    assert.equal(resolved.mirrored, source !== direction, `${direction} mirror flag`);
    const out = join(root, direction);
    const result = await exportRigCharacter(rigPath, {
      out,
      formats: ['png', 'frames'],
      scale: 1,
      padding: 0,
      facing: 'e',
      hideEquipment: false,
      background: 'transparent',
      extensions: [],
      outfit: 'xianxia_robe',
      direction,
    });
    assert.equal(result.manifest.rigId, 'studio_64_iso8');
    assert.equal(result.manifest.profile, 'studio_64_iso8');
    assert.deepEqual(result.manifest.gear, ['jade_sword', 'jade_crown']);
    const exported = result.manifest.actions[0]!;
    assert.equal(exported.direction, direction);
    assert.equal(exported.frames.length, 8);
    for (const frame of exported.frames) await readFile(join(out, frame.file!));
    const strip = decodePng(await readFile(join(out, exported.strip!)), { maxDimension: 512 });
    assert.deepEqual([strip.width, strip.height], [512, 80]);
    strips.set(direction, strip);
  }
  for (const [target, source] of Object.entries(mirrors)) {
    const mirrored = strips.get(target)!;
    const stored = strips.get(source)!;
    for (let frame = 0; frame < 8; frame += 1) {
      for (let y = 0; y < 80; y += 1) {
        for (let x = 0; x < 64; x += 1) {
          const from = (y * stored.width + frame * 64 + 63 - x) * 4;
          const to = (y * mirrored.width + frame * 64 + x) * 4;
          assert.deepEqual(
            [...mirrored.rgba.subarray(to, to + 4)],
            [...stored.rgba.subarray(from, from + 4)],
            `${target} mirrors ${source} frame ${frame} pixel ${x},${y}`,
          );
        }
      }
    }
  }
});
