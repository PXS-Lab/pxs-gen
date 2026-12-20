import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { ARCH_GRID_2X4, extractNb3, type RgbaImage } from '../src/extract.ts';
import { decodePng, encodePng, type DecodedPng } from '../src/png.ts';
import { FACE_BUDGET } from '../src/ref-card.ts';
import {
  COZY_48_PROFILE,
  RIG_PROFILES,
  SIDE_CHIBI_64_PROFILE,
  STUDIO_64_PROFILE,
  getRigProfile,
} from '../src/rig-profile.ts';
import { exportRigCharacter } from '../src/rig-export.ts';
import {
  compileRigCharacter,
  renderBaseActionStrip,
  renderHairLayer,
  renderOutfitLayer,
  resolveActionDirection,
  type RigCharacterBundle,
  type SerializedAction,
  type SerializedIndexedLayer,
} from '../src/rig-pipeline.ts';

const STUDIO_CARD_SCALE = 8;
const SKIN = [246, 200, 160] as const;
const HAIR = [110, 65, 35] as const;
const BODY = [90, 130, 190] as const;
const TUNIC = [120, 150, 190] as const;
const COLLAR = [170, 200, 230] as const;
const EYE = [18, 18, 28] as const;

type StudioDirection = 'S' | 'E' | 'N';
type StudioLayer = 'base' | 'hair' | 'outfit';

/** Synthetic 2x4 studio_64 raw cards: eyes on S/E, zero eyes on N, head-only shifted hair on S/E, full sheet shifts on N. */
function makeStudioRawSheet(direction: StudioDirection, layer: StudioLayer): Uint8Array {
  const cfg = ARCH_GRID_2X4.studio_64;
  const [gw, gh] = cfg.grid;
  const s = STUDIO_CARD_SCALE;
  const width = gw * s;
  const height = gh * s;
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set([255, 0, 255, 255], i * 4);
  const paintRect = (
    frame: number,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: readonly [number, number, number],
    dx = 0,
    dy = 0,
  ): void => {
    const row = Math.floor(frame / 4), col = frame % 4;
    for (let cy = y0 + dy; cy <= y1 + dy; cy += 1) {
      for (let cx = x0 + dx; cx <= x1 + dx; cx += 1) {
        const vx = cx + cfg.centers[col]! - 32;
        const vy = cy + cfg.row_base_y[row]! - cfg.foot_y;
        if (vx < cfg.x_bounds[col]! || vx >= cfg.x_bounds[col + 1]!) continue;
        if (vy < cfg.y_bounds[row]! || vy >= cfg.y_bounds[row + 1]!) continue;
        for (let y = vy * s; y < (vy + 1) * s; y += 1) {
          for (let x = vx * s; x < (vx + 1) * s; x += 1) {
            rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
          }
        }
      }
    }
  };
  const paintEyes = (frame: number, dx: number, dy: number): void => {
    if (direction === 'S') {
      paintRect(frame, 26, 15, 27, 17, EYE, dx, dy);
      paintRect(frame, 36, 15, 37, 17, EYE, dx, dy);
    } else if (direction === 'E') {
      paintRect(frame, 30, 15, 31, 17, EYE, dx, dy);
      paintRect(frame, 37, 15, 38, 17, EYE, dx, dy);
    }
  };
  const paintHair = (frame: number, dx: number, dy: number): void => {
    paintRect(frame, 22, 4, 41, 10, HAIR, dx, dy);
    paintRect(frame, 22, 11, 41, 12, HAIR, dx, dy);
    paintRect(frame, 19, 11, 20, 19, HAIR, dx, dy);
    paintRect(frame, 43, 11, 44, 19, HAIR, dx, dy);
  };
  for (let f = 0; f < 8; f += 1) {
    // S/E hair moves only the head + hair so face correlation (not whole-silhouette contour) must recover dx=+2.
    const headDx = layer === 'hair' && direction !== 'N' ? 2 : 0;
    const sheetDx = layer === 'hair' && direction === 'N' ? 2 : 0;
    const sheetDy = layer === 'outfit' && direction === 'N' ? 1 : 0;
    paintRect(f, 22, 6, 41, 21, SKIN, headDx + sheetDx, sheetDy);
    paintEyes(f, headDx + sheetDx, sheetDy);
    paintRect(f, 24, 22, 39, 58, BODY, sheetDx, sheetDy);
    if (layer === 'hair') paintHair(f, headDx + sheetDx, sheetDy);
    if (layer === 'outfit') {
      paintRect(f, 22, 21, 41, 58, TUNIC, sheetDx, sheetDy);
      paintRect(f, 22, 21, 41, 23, COLLAR, sheetDx, sheetDy);
    }
  }
  return encodePng(width, height, rgba);
}

test('STUDIO_64_PROFILE matches the topdown4 contract and is registered in RIG_PROFILES', () => {
  assert.equal(RIG_PROFILES.side_chibi_64, SIDE_CHIBI_64_PROFILE);
  assert.equal(RIG_PROFILES.cozy_48, COZY_48_PROFILE);
  assert.equal(RIG_PROFILES.studio_64, STUDIO_64_PROFILE);
  assert.equal(getRigProfile('studio_64'), STUDIO_64_PROFILE);
  assert.throws(() => getRigProfile('nope'), /side_chibi_64.*cozy_48.*studio_64/);
  const p = STUDIO_64_PROFILE;
  assert.equal(p.schemaVersion, 'rig-profile/1');
  assert.equal(p.id, 'studio_64');
  assert.equal(p.cell, 64);
  assert.equal(p.footY, 58);
  assert.deepEqual(p.perspective, { kind: 'topdown4', pitchSin: 0.5, bodyYawDeg: 0, headYawDeg: 0 });
  assert.deepEqual(p.directions, {
    codes: ['S', 'E', 'N', 'W'],
    canonical: ['S', 'E', 'N'],
    mirror: [{ from: 'E', to: 'W', flipX: true }],
    facingYawDeg: 0,
  });
  assert.deepEqual(p.virtualGrid, {
    layout: '2x4',
    width: 180,
    height: 135,
    centers: [23, 68, 113, 158],
    rowBaseY: [60, 127],
    scale: 12,
  });
  assert.equal(Object.hasOwn(p.virtualGrid, 'baseY'), false);
  assert.deepEqual(p.viewport, { width: 64, height: 80, baseOffsetY: 14 });
  assert.deepEqual(p.faceBudget, FACE_BUDGET.studio_64);
  assert.deepEqual(p.headHairSplit, {
    headBox: { x0: 0.26, y0: 0.04, x1: 0.74, y1: 0.43 },
    crownBox: { x0: 0.26, y0: 0.04, x1: 0.74, y1: 0.16 },
    bangsBox: { x0: 0.35, y0: 0.12, x1: 0.65, y1: 0.31 },
    backBox: { x0: 0.23, y0: 0.10, x1: 0.77, y1: 0.43 },
  });
  assert.equal(p.neckY, 0.34);
  assert.deepEqual(p.weaponFloatBob, [1, -1, 1, -1, 1, -1, 1, -1]);
  assert.deepEqual(p.body, {
    headRx: 9.25, headRy: 8.95, headRz: 8.85, headY: 50.1,
    chestRx: 7.45, chestRy: 6.7, chestRz: 6.15, chestY: 33.8,
    waistRx: 7.1, waistRy: 4.4, waistRz: 5.95, waistY: 26.1,
    hipY: 20.8, hipX: 4.05, shY: 36.4, shX: 7.7,
    creaseDz: 2.5, eyeW: 2, eyeH: 3,
    eyeRel: {
      0: [[-3, 1], [2, 1]],
      1: [[1, 1], [5, 0]],
      2: [[5, 0]],
      6: [[-6, 0]],
      7: [[-2, 1], [-6, 0]],
    },
  });
  assert.deepEqual(p.ikParams, {
    upperArm: 7.45, foreArm: 6.9, armRa: 3.35, armRb: 2.75, handR: 2.9,
    legRa: 3.9, legRb: 3.3, ankleR: 2.7, footR: 3.05, toeLen: 3.1,
    ankleY0: 3.1, legRestLength: 17.7, legL1Factor: 0.535, legL2Factor: 0.495,
  });
  assert.deepEqual(p.sockets, {
    hand_R: { layer: 'front', mount: 'weapon_grip', rotationSource: 'forearm', zBias: 0.35 },
    hand_L: { layer: 'back', mount: 'weapon_grip', rotationSource: 'forearm', zBias: 0.16 },
    head_top: { layer: 'front', mount: 'headwear', rotationSource: 'fixed', zBias: 0.55, offset: { y: -1 } },
    back: { layer: 'back', mount: 'back', rotationSource: 'fixed', zBias: -0.2 },
    weapon_float: { layer: 'back', mount: 'weapon_float', rotationSource: 'fixed', zBias: -0.4, offset: { x: -10, y: 4 } },
  });
  assert.deepEqual(p.capabilities, {
    actions: ['walk'],
    weapons: ['jade_sword'],
    hats: ['jade_crown'],
    partIdMask: true,
    indexedLut: true,
    unifiedOutline: true,
  });
});

test('side_chibi_64 and cozy_48 profile lookup and constants stay unchanged', () => {
  assert.equal(getRigProfile('side_chibi_64'), SIDE_CHIBI_64_PROFILE);
  assert.equal(getRigProfile('cozy_48'), COZY_48_PROFILE);
  const side = SIDE_CHIBI_64_PROFILE;
  assert.equal(side.cell, 64);
  assert.equal(side.footY, 58);
  assert.deepEqual(side.perspective, { kind: 'side2', pitchSin: 0, bodyYawDeg: 72, headYawDeg: 24 });
  assert.deepEqual(side.directions, {
    codes: ['R', 'L'],
    canonical: ['R'],
    mirror: [{ from: 'R', to: 'L', flipX: true }],
    facingYawDeg: 72,
  });
  assert.deepEqual(side.virtualGrid, {
    layout: '1x4',
    width: 192,
    height: 108,
    centers: [24, 72, 120, 168],
    baseY: 92,
    scale: 12,
  });
  assert.deepEqual(side.viewport, { width: 64, height: 80, baseOffsetY: 14 });
  assert.equal(side.neckY, 0.5);
  assert.deepEqual(side.faceBudget, FACE_BUDGET.side_chibi_64);
  assert.equal(side.capabilities.actions.length, 7);
  assert.deepEqual(side.sockets.weapon_float.offset, { x: -10, y: 5 });

  const cozy = COZY_48_PROFILE;
  assert.equal(cozy.cell, 48);
  assert.equal(cozy.footY, 40);
  assert.deepEqual(cozy.perspective, { kind: 'topdown4', pitchSin: 0.5, bodyYawDeg: 0, headYawDeg: 0 });
  assert.deepEqual(cozy.directions, {
    codes: ['S', 'E', 'N', 'W'],
    canonical: ['S', 'E', 'N'],
    mirror: [{ from: 'E', to: 'W', flipX: true }],
    facingYawDeg: 0,
  });
  assert.deepEqual(cozy.virtualGrid, {
    layout: '2x4',
    width: 140,
    height: 105,
    centers: [18, 53, 88, 123],
    rowBaseY: [48, 100],
    scale: 12,
  });
  assert.deepEqual(cozy.viewport, { width: 48, height: 60, baseOffsetY: 10 });
  assert.equal(cozy.neckY, 0.375);
  assert.equal(cozy.body.headY, 27.6);
  assert.equal(cozy.body.headRy, 6.4);
  assert.deepEqual(cozy.faceBudget, FACE_BUDGET.cozy_48);
  assert.deepEqual(cozy.sockets.weapon_float.offset, { x: -8, y: 4 });
});

test('studio_64 2x4 S/E/N compile aligns eyes/contour, routes N back hair above body, and clips outfit at neck', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-studio64-multidir-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths: Record<StudioDirection, { base: string; hair: string; outfit: string }> = {
    S: {} as never, E: {} as never, N: {} as never,
  };
  for (const direction of ['S', 'E', 'N'] as const) {
    for (const layer of ['base', 'hair', 'outfit'] as const) {
      const filePath = join(root, `${direction}_${layer}.png`);
      await writeFile(filePath, makeStudioRawSheet(direction, layer));
      paths[direction][layer] = filePath;
    }
  }
  const bundle: RigCharacterBundle = await compileRigCharacter({
    id: 'studio_64_test',
    profile: STUDIO_64_PROFILE,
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
      id: 'xianxia_robe',
      label: 'Xianxia Robe',
      directionRawPaths: { walk: { S: paths.S.outfit, E: paths.E.outfit, N: paths.N.outfit } },
    }],
    defaultOutfit: 'xianxia_robe',
    gear: [],
  });
  assert.equal(bundle.profile, 'studio_64');
  assert.equal(bundle.cell, 64);
  assert.deepEqual(bundle.viewport, { width: 64, height: 80, baseOffsetY: 14 });
  const action = bundle.actions.walk!;
  const multi = action as Extract<SerializedAction, { directions: Record<string, unknown> }>;
  assert.deepEqual(Object.keys(multi.directions), ['S', 'E', 'N']);

  const profile = STUDIO_64_PROFILE;
  const cell = profile.cell;
  const pitchCos = Math.sqrt(1 - profile.perspective.pitchSin ** 2);
  const refHeadTopY = Math.round(profile.footY - profile.body.headY * pitchCos - profile.body.headRy);
  assert.equal(refHeadTopY, 6, 'pitch-projected grounded head top');
  const headOffset = { x: profile.sockets.head_top.offset?.x ?? 0, y: profile.sockets.head_top.offset?.y ?? 0 };
  const floatOffset = { x: profile.sockets.weapon_float.offset?.x ?? 0, y: profile.sockets.weapon_float.offset?.y ?? 0 };
  const expectedZOrder = ['base_body', 'outfit', 'hair_back', 'hair_top', 'back', 'front', 'outline'];

  for (const direction of ['S', 'E', 'N'] as const) {
    const view = multi.directions[direction]!;
    assert.equal(view.strip.width, cell * 8, `${direction} strip width`);
    assert.equal(view.strip.height, cell, `${direction} strip height`);
    assert.equal(view.hairLayers?.frames.length, 8, `${direction} hair frames`);
    assert.equal(view.outfits?.xianxia_robe?.frames.length, 8, `${direction} outfit frames`);
    assert.equal(view.sockets.length, 8, `${direction} socket frames`);
    if (direction === 'N') {
      assert.deepEqual(view.zOrder, expectedZOrder, 'N back view z-order');
      const z = view.zOrder!;
      for (const hairKey of ['hair_back', 'hair_top'] as const) {
        assert.ok(z.indexOf(hairKey) > z.indexOf('base_body'), `${hairKey} above base_body`);
        assert.ok(z.indexOf(hairKey) > z.indexOf('outfit'), `${hairKey} above outfit`);
      }
    } else {
      assert.equal(view.zOrder, undefined, `${direction} keeps legacy layer order`);
    }

    const baseRendered = renderBaseActionStrip(bundle, 'walk', 'original', false, direction);
    let bangsOpaque = 0, backOpaque = 0, topOpaque = 0;
    for (let f = 0; f < 8; f += 1) {
      const hairFrame = view.hairLayers!.frames[f]!;
      const bangs = renderHairLayer(hairFrame.hair_bangs, view.hairLayers!, 'original');
      const back = renderHairLayer(hairFrame.hair_back, view.hairLayers!, 'original');
      const top = renderHairLayer(hairFrame.hair_top, view.hairLayers!, 'original');
      for (let p = 0; p < cell * cell; p += 1) {
        if (bangs.rgba[p * 4 + 3]! >= 128) bangsOpaque += 1;
        if (back.rgba[p * 4 + 3]! >= 128) backOpaque += 1;
        if (top.rgba[p * 4 + 3]! >= 128) topOpaque += 1;
      }

      let darkEyePixels = 0;
      for (let y = 14; y <= 20; y += 1) {
        for (let x = 23; x <= 40; x += 1) {
          const p = (y * baseRendered.width + f * cell + x) * 4;
          if (baseRendered.rgba[p + 3]! < 128) continue;
          const lum = baseRendered.rgba[p]! * 0.299 + baseRendered.rgba[p + 1]! * 0.587 + baseRendered.rgba[p + 2]! * 0.114;
          if (lum < 90) darkEyePixels += 1;
        }
      }
      if (direction === 'N') assert.equal(darkEyePixels, 0, `N f${f} has zero eye pixels`);
      else assert.ok(darkEyePixels >= 8, `${direction} f${f} preserves eye pixels (${darkEyePixels})`);

      const sockets = view.sockets[f]!.sockets;
      const headTopY = sockets.head_top!.y;
      const headDy = Math.round(headTopY - refHeadTopY);
      assert.ok(Math.abs(headDy) <= 1, `${direction} f${f} pitch-calibrated headDy=${headDy} stays grounded`);
      assert.equal(sockets.head_top!.y, 6 + headOffset.y, `${direction} f${f} head_top.y follows silhouette + offset`);
      assert.ok(sockets.back!.y > sockets.head_top!.y, `${direction} f${f} back below head_top`);
      assert.equal(sockets.weapon_float!.x, sockets.back!.x + floatOffset.x);
      assert.equal(sockets.weapon_float!.y, sockets.back!.y + floatOffset.y);

      const neckCut = Math.ceil(profile.neckY * cell) + headDy;
      const outfitSet = view.outfits!.xianxia_robe!;
      const outfit = renderOutfitLayer(outfitSet.frames[f]!, outfitSet, 'original');
      let belowOpaque = 0;
      for (let y = 0; y < cell; y += 1) {
        for (let x = 0; x < cell; x += 1) {
          const alpha = outfit.rgba[(y * cell + x) * 4 + 3]!;
          if (y < neckCut) assert.ok(alpha < 128, `${direction} f${f} outfit leaks above effective neck cut ${neckCut} at (${x},${y})`);
          else if (alpha >= 128) belowOpaque += 1;
        }
      }
      assert.ok(belowOpaque > 0, `${direction} f${f} outfit covers body below neck cut`);
    }
    if (direction === 'N') {
      assert.equal(bangsOpaque, 0, 'N routes back-of-head hair into hair_back/hair_top, not bangs');
      assert.ok(backOpaque > 0, 'N hair_back carries visible back-of-head hair');
      assert.ok(topOpaque > 0, 'N hair_top carries crown hair');
    } else {
      assert.ok(bangsOpaque > 0, `${direction} keeps hair_bangs`);
      assert.ok(topOpaque > 0, `${direction} keeps hair_top`);
      assert.ok(backOpaque > 0, `${direction} keeps side hair in hair_back`);
    }
  }

  const hairS = bundle.telemetry.layerAlign!.hair['walk:S']!;
  const hairE = bundle.telemetry.layerAlign!.hair['walk:E']!;
  const hairN = bundle.telemetry.layerAlign!.hair['walk:N']!;
  const outfitS = bundle.telemetry.layerAlign!.outfits.xianxia_robe!['walk:S']!;
  const outfitE = bundle.telemetry.layerAlign!.outfits.xianxia_robe!['walk:E']!;
  const outfitN = bundle.telemetry.layerAlign!.outfits.xianxia_robe!['walk:N']!;
  for (let f = 0; f < 8; f += 1) {
    // S/E hair shifts only its head + face by +2px; only the eye/face correlation path recovers dx=2.
    assert.ok(Math.abs(hairS[f]!.dx - 2) <= 1, `S hair f${f} dx=${hairS[f]!.dx} face-aligned drift > 1px`);
    assert.ok(Math.abs(hairE[f]!.dx - 2) <= 1, `E hair f${f} dx=${hairE[f]!.dx} face-aligned drift > 1px`);
    assert.ok(Math.abs(hairS[f]!.dy) <= 1, `S hair f${f} dy=${hairS[f]!.dy} drift > 1px`);
    assert.ok(Math.abs(hairE[f]!.dy) <= 1, `E hair f${f} dy=${hairE[f]!.dy} drift > 1px`);
    assert.ok(Math.abs(hairN[f]!.dx - 2) <= 1, `N hair f${f} dx=${hairN[f]!.dx} contour-aligned drift > 1px`);
    assert.ok(Math.abs(hairN[f]!.dy) <= 1, `N hair f${f} dy=${hairN[f]!.dy} drift > 1px`);
    assert.ok(Math.abs(outfitS[f]!.dx) <= 1 && Math.abs(outfitS[f]!.dy) <= 1, `S outfit f${f} aligned`);
    assert.ok(Math.abs(outfitE[f]!.dx) <= 1 && Math.abs(outfitE[f]!.dy) <= 1, `E outfit f${f} aligned`);
    assert.ok(Math.abs(outfitN[f]!.dx) <= 1, `N outfit f${f} dx=${outfitN[f]!.dx} drift > 1px`);
    assert.ok(Math.abs(outfitN[f]!.dy - 1) <= 1, `N outfit f${f} dy=${outfitN[f]!.dy} drift > 1px`);
  }
});

const MAGENTA_RGB = [255, 0, 255] as const;

/**
 * Renders a 1152x864 2x4 studio_64 sheet on an off-nominal ~5.76px native grid whose
 * block rows are locally shifted by 2px and whose 1px transitions are soft-blurred.
 * The rigid native lattice centres land on those soft edges, reproducing the native
 * auto-pitch leak failure mode that per-cell core re-centring must clear.
 */
function makeOffPitchEdgeSheet(): RgbaImage {
  const cfg = ARCH_GRID_2X4.studio_64;
  const width = 1152;
  const height = 864;
  const step = width / 200;
  const sx = width / cfg.grid[0];
  const sy = height / cfg.grid[1];
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set([MAGENTA_RGB[0], MAGENTA_RGB[1], MAGENTA_RGB[2], 255], i * 4);
  const palette: ReadonlyArray<readonly [number, number, number]> = [
    [14, 12, 22], [228, 222, 206], [92, 148, 196], [60, 176, 120], [222, 74, 52], [188, 206, 92], [150, 96, 190],
  ];
  for (let f = 0; f < 8; f += 1) {
    const col = f % 4, row = Math.floor(f / 4);
    const xLo = Math.floor(cfg.x_bounds[col]! * sx), xHi = Math.floor(cfg.x_bounds[col + 1]! * sx) - 1;
    const yLo = Math.floor(cfg.y_bounds[row]! * sy), yHi = Math.floor(cfg.y_bounds[row + 1]! * sy) - 1;
    const iC = Math.round((cfg.centers[col]! * sx) / step);
    const jFoot = Math.round((cfg.row_base_y[row]! * sy) / step);
    for (let dj = -48; dj <= -2; dj += 1) {
      const j = jFoot + dj;
      const mod = ((j % 4) + 4) % 4;
      const ox = mod === 1 ? 2 : mod === 2 ? -2 : 0;
      for (let di = -12; di <= 12; di += 1) {
        const i = iC + di;
        const border = di === -12 || di === 12 || dj === -48 || dj === -2 || (di + dj) % 9 === 0;
        const idx = border ? 0 : 1 + (((di * 7 + dj * 5 + f) % (palette.length - 1)) + (palette.length - 1)) % (palette.length - 1);
        const color = palette[idx]!;
        const x0 = Math.max(xLo, Math.round(i * step + ox)), x1 = Math.min(xHi, Math.round((i + 1) * step + ox) - 1);
        const y0 = Math.max(yLo, Math.round(j * step)), y1 = Math.min(yHi, Math.round((j + 1) * step) - 1);
        for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
      }
    }
  }
  const source = rgba.slice();
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const sr = source[i]!, sg = source[i + 1]!, sb = source[i + 2]!;
      if (sr > 155 && sb > 145 && sg < Math.min(sr, sb) - 48) continue;
      for (let ch = 0; ch < 3; ch += 1) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < width && ny < height) sum += source[(ny * width + nx) * 4 + ch]!;
        }
        rgba[i + ch] = Math.round(source[i + ch]! * 0.4 + (sum / 9) * 0.6);
      }
    }
  }
  return { width, height, rgba };
}

test('studio_64 2x4 native auto-pitch re-centres locally shifted soft block edges below the leak ceiling', () => {
  const res = extractNb3(makeOffPitchEdgeSheet(), { archetype: 'studio_64', layout: '2x4' });
  assert.equal(res.layout, '2x4');
  assert.ok(res.nativePitch, 'soft off-pitch sheet uses native auto-pitch');
  assert.ok(Math.abs(res.nativePitch[0] - 5.76) < 0.1, `nativePitchX=${res.nativePitch[0]}`);
  assert.ok(Math.abs(res.nativePitch[1] - 5.76) < 0.1, `nativePitchY=${res.nativePitch[1]}`);
  assert.ok(res.leak_pct < 0.5, `off-pitch soft-edge leak_pct=${res.leak_pct}`);
  assert.equal(res.strip.width, 64 * 8);
  assert.equal(res.strip.height, 64);
  assert.equal(res.frames.filter((frame) => frame.h > 0).length, 8);
});

const STUDIO_N_BASE_WIDTHS: Readonly<Record<number, number>> = {
  5: 6, 6: 10, 7: 12, 8: 14, 9: 16, 10: 18, 11: 20, 12: 20, 13: 20, 14: 20, 15: 20, 16: 20, 17: 20, 18: 20,
  19: 18, 20: 16, 21: 14, 22: 15, 23: 20, 24: 22, 25: 24, 26: 24, 27: 24, 28: 24, 29: 24, 30: 24, 31: 24, 32: 24,
  33: 24, 34: 24, 35: 24, 36: 23, 37: 20, 38: 20, 39: 21, 40: 21, 41: 20, 42: 19, 43: 17, 44: 16, 45: 16, 46: 16,
  47: 16, 48: 15, 49: 14, 50: 14, 51: 14, 52: 14, 53: 14, 54: 14, 55: 14, 56: 13, 57: 10, 58: 4,
};

const STUDIO_N_ROBE_WIDTHS: Readonly<Record<number, number>> = {
  3: 4, 4: 6, 5: 8, 6: 8, 7: 8, 8: 10, 9: 13, 10: 14, 11: 15, 12: 17, 13: 17, 14: 19, 15: 19, 16: 23, 17: 21,
  18: 19, 19: 19, 20: 21, 21: 22, 22: 23, 23: 21, 24: 22, 25: 24, 26: 25, 27: 27, 28: 28, 29: 28, 30: 27, 31: 25,
  32: 25, 33: 23, 34: 23, 35: 25, 36: 27, 37: 27, 38: 29, 39: 29, 40: 30, 41: 30, 42: 29, 43: 27, 44: 23, 45: 21,
  46: 22, 47: 22, 48: 24, 49: 25, 50: 26, 51: 28, 52: 28, 53: 28, 54: 25, 55: 21, 56: 12, 57: 10, 58: 10, 59: 10,
};

function studioNCellColor(widths: Readonly<Record<number, number>>, y: number, x: number): readonly [number, number, number] | null {
  const w = widths[y];
  if (w === undefined) return null;
  const dx = x - 32;
  if (Math.abs(dx) > w / 2) return null;
  if (Math.abs(dx) >= w / 2 - 0.5 || y === 3 || y === 5 || y === 58 || y === 59) return [18, 16, 26];
  if (widths === STUDIO_N_BASE_WIDTHS) {
    if (y <= 21) return [246, 200, 160];
    if (y <= 35) return [236, 232, 214];
    if (y <= 43) return [50, 62, 78];
    return [238, 192, 152];
  }
  if (y <= 21) return [40, 44, 54];
  if (y <= 55) return [226, 228, 210];
  return [36, 34, 44];
}

/** Fixed-pitch 1440x1080 2x4 N base_body sheet with the wide bald-head silhouette. */
function makeFixedNBaseSheet(): RgbaImage {
  const cfg = ARCH_GRID_2X4.studio_64;
  const s = STUDIO_CARD_SCALE;
  const width = cfg.grid[0] * s, height = cfg.grid[1] * s;
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set([MAGENTA_RGB[0], MAGENTA_RGB[1], MAGENTA_RGB[2], 255], i * 4);
  for (let f = 0; f < 8; f += 1) {
    const col = f % 4, row = Math.floor(f / 4);
    for (let cellY = 0; cellY < 64; cellY += 1) for (let cellX = 0; cellX < 64; cellX += 1) {
      const color = studioNCellColor(STUDIO_N_BASE_WIDTHS, cellY, cellX);
      if (!color) continue;
      const vx = cfg.centers[col]! + cellX - 32, vy = cfg.row_base_y[row]! + cellY - 58;
      for (let y = Math.max(0, vy * s); y < Math.min(height, (vy + 1) * s); y += 1) {
        for (let x = Math.max(0, vx * s); x < Math.min(width, (vx + 1) * s); x += 1) rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
      }
    }
  }
  return { width, height, rgba };
}

/** Off-nominal 1152x864 (~5.76px) 2x4 N robe sheet with a taller asymmetric hair/robe superset silhouette. */
function makeNativeNRobeSheet(): RgbaImage {
  const cfg = ARCH_GRID_2X4.studio_64;
  const width = 1152, height = 864, step = width / 200;
  const sx = width / cfg.grid[0], sy = height / cfg.grid[1];
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set([MAGENTA_RGB[0], MAGENTA_RGB[1], MAGENTA_RGB[2], 255], i * 4);
  for (let f = 0; f < 8; f += 1) {
    const col = f % 4, row = Math.floor(f / 4);
    const rowBase = cfg.row_base_y[row]!;
    const xLo = Math.floor(cfg.x_bounds[col]! * sx), xHi = Math.floor(cfg.x_bounds[col + 1]! * sx) - 1;
    const yLo = Math.floor(cfg.y_bounds[row]! * sy), yHi = Math.floor(cfg.y_bounds[row + 1]! * sy) - 1;
    for (let j = Math.floor(yLo / step); j <= Math.ceil((yHi + 1) / step); j += 1) {
      const cy = Math.round(((j + 0.5) * step) / sy - rowBase + 58);
      for (let i = Math.floor(xLo / step); i <= Math.ceil((xHi + 1) / step); i += 1) {
        const cx = Math.round(((i + 0.5) * step) / sx - cfg.centers[col]! + 32);
        const color = studioNCellColor(STUDIO_N_ROBE_WIDTHS, cy, cx);
        if (!color) continue;
        const x0 = Math.max(xLo, Math.round(i * step)), x1 = Math.min(xHi, Math.round((i + 1) * step) - 1);
        const y0 = Math.max(yLo, Math.round(j * step)), y1 = Math.min(yHi, Math.round((j + 1) * step) - 1);
        for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
      }
    }
  }
  return { width, height, rgba };
}

test('studio_64 2x4 N contour alignment keeps native robe vs fixed base drift within 1px', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-studio64-native-contour-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const baseSheet = makeFixedNBaseSheet();
  const robeSheet = makeNativeNRobeSheet();
  const baseExtract = extractNb3(baseSheet, { archetype: 'studio_64', layout: '2x4' });
  const robeExtract = extractNb3(robeSheet, { archetype: 'studio_64', layout: '2x4' });
  assert.equal(baseExtract.nativePitch, undefined, 'N base_body stays on fixed-pitch extraction');
  assert.ok(robeExtract.nativePitch, 'N robe uses native auto-pitch extraction');
  assert.ok(Math.abs(robeExtract.nativePitch[0] - 5.76) < 0.1, `nativePitchX=${robeExtract.nativePitch[0]}`);
  const basePath = join(root, 'N_base.png');
  const robePath = join(root, 'N_robe.png');
  await writeFile(basePath, encodePng(baseSheet.width, baseSheet.height, baseSheet.rgba));
  await writeFile(robePath, encodePng(robeSheet.width, robeSheet.height, robeSheet.rgba));
  const profile = { ...STUDIO_64_PROFILE, directions: { ...STUDIO_64_PROFILE.directions, canonical: ['N'] } };
  const bundle = await compileRigCharacter({
    id: 'studio_64_native_contour_test',
    profile,
    actions: [{ id: 'walk', directions: { N: { rawPath: robePath, baseRawPath: basePath } } }],
    outfits: [{ id: 'xianxia_robe', label: 'Xianxia Robe', directionRawPaths: { walk: { N: robePath } } }],
    defaultOutfit: 'xianxia_robe',
    gear: [],
  });
  const hairN = bundle.telemetry.layerAlign!.hair['walk:N']!;
  const outfitN = bundle.telemetry.layerAlign!.outfits.xianxia_robe!['walk:N']!;
  assert.equal(hairN.length, 8);
  assert.equal(outfitN.length, 8);
  for (let f = 0; f < 8; f += 1) {
    for (const [label, shift] of [['hair', hairN[f]!], ['outfit', outfitN[f]!]] as const) {
      assert.ok(Math.abs(shift.dx) <= 1, `N ${label} f${f} dx=${shift.dx} drift > 1px`);
      assert.ok(Math.abs(shift.dy) <= 1, `N ${label} f${f} dy=${shift.dy} drift > 1px`);
    }
  }
});

const STUDIO_REPO_ROOT = fileURLToPath(new URL('../../..', import.meta.url));

test('shipped studio_64_pilot rig matches Viewer data, manifest, and S/E/N/W exports', async (t) => {
  const rigPath = join(STUDIO_REPO_ROOT, 'packages/workspace/rigs/studio_64_pilot/rig.json');
  const viewerDataPath = join(STUDIO_REPO_ROOT, 'packages/viewer/assets/studio64-pilot-data.json');
  const assetsDir = join(STUDIO_REPO_ROOT, 'packages/viewer/assets');
  const manifest = JSON.parse(await readFile(join(assetsDir, 'rigs-manifest.json'), 'utf8')) as {
    schemaVersion: string;
    rigs: Array<{ id: string; profile: string; label: string; data: string; default?: boolean }>;
  };
  assert.equal(manifest.schemaVersion, 'pxs-rigs-manifest/1');
  assert.deepEqual(manifest.rigs.map((rig) => rig.id), ['side_chibi_64_mvp', 'cozy_48_pilot', 'studio_64_pilot']);
  assert.deepEqual(manifest.rigs.find((rig) => rig.id === 'side_chibi_64_mvp'), {
    id: 'side_chibi_64_mvp', profile: 'side_chibi_64', label: 'Side Chibi 64',
    data: './assets/mvp-data.json', default: true,
  });
  assert.deepEqual(manifest.rigs.find((rig) => rig.id === 'cozy_48_pilot'), {
    id: 'cozy_48_pilot', profile: 'cozy_48', label: 'Cozy 48', data: './assets/cozy48-pilot-data.json',
  });
  assert.deepEqual(manifest.rigs.find((rig) => rig.id === 'studio_64_pilot'), {
    id: 'studio_64_pilot', profile: 'studio_64', label: 'Studio 64', data: './assets/studio64-pilot-data.json',
  });
  assert.equal(manifest.rigs.filter((rig) => rig.default === true).length, 1);
  for (const rig of manifest.rigs) {
    await access(join(assetsDir, rig.data.replace(/^\.\/assets\//, '')));
  }
  assert.equal(Buffer.compare(await readFile(rigPath), await readFile(viewerDataPath)), 0, 'Viewer studio_64 data is byte-identical to rig.json');
  assert.equal(
    Buffer.compare(
      await readFile(join(STUDIO_REPO_ROOT, 'packages/workspace/rigs/side_chibi_64_mvp/rig.json')),
      await readFile(join(assetsDir, 'mvp-data.json')),
    ),
    0,
    'legacy side_chibi_64 Viewer data stays byte-identical',
  );
  assert.equal(
    Buffer.compare(
      await readFile(join(STUDIO_REPO_ROOT, 'packages/workspace/rigs/cozy_48_pilot/rig.json')),
      await readFile(join(assetsDir, 'cozy48-pilot-data.json')),
    ),
    0,
    'cozy_48 Viewer data stays byte-identical',
  );

  const bundle = JSON.parse(await readFile(rigPath, 'utf8')) as RigCharacterBundle;
  assert.equal(bundle.schemaVersion, 'pxs-rig-character/1');
  assert.equal(bundle.id, 'studio_64_pilot');
  assert.equal(bundle.profile, 'studio_64');
  assert.equal(bundle.cell, 64);
  assert.deepEqual(bundle.viewport, { width: 64, height: 80, baseOffsetY: 14 });
  assert.deepEqual(Object.keys(bundle.actions), ['walk']);
  const action = bundle.actions.walk as Extract<SerializedAction, { directions: Record<string, unknown> }>;
  assert.equal(action.frameDurationMs, 140);
  assert.equal(action.loop, true);
  assert.equal(action.weaponSocket, 'weapon_float');
  assert.deepEqual(Object.keys(action.directions), ['S', 'E', 'N']);
  assert.equal(Object.hasOwn(action.directions, 'W'), false, 'W is derived, never stored');
  const expectedZOrder = ['base_body', 'outfit', 'hair_back', 'hair_top', 'back', 'front', 'outline'];
  for (const direction of ['S', 'E', 'N'] as const) {
    const view = action.directions[direction]!;
    assert.deepEqual([view.strip.width, view.strip.height], [512, 64], `${direction} 8-frame strip`);
    assert.equal(Buffer.from(view.strip.indices, 'base64').byteLength, 512 * 64);
    assert.equal(view.hairLayers?.frames.length, 8, `${direction} hair frames`);
    assert.equal(view.outfits?.xianxia_robe?.frames.length, 8, `${direction} outfit frames`);
    assert.equal(view.sockets.length, 8, `${direction} sockets`);
    for (let frame = 0; frame < 8; frame += 1) {
      assert.equal(view.sockets[frame]!.frame, frame + 1);
      const layers: SerializedIndexedLayer[] = [
        view.hairLayers!.frames[frame]!.hair_bangs,
        view.hairLayers!.frames[frame]!.hair_back,
        view.hairLayers!.frames[frame]!.hair_top,
        view.outfits!.xianxia_robe!.frames[frame]!,
      ];
      for (const layer of layers) {
        assert.deepEqual([layer.width, layer.height], [64, 64]);
        assert.equal(Buffer.from(layer.indices, 'base64').byteLength, 64 * 64);
      }
    }
    if (direction === 'N') {
      assert.deepEqual(view.zOrder, expectedZOrder, 'N back-view z-order');
    } else {
      assert.equal(view.zOrder, undefined);
    }
  }
  const nView = action.directions.N!;
  for (let frame = 0; frame < 8; frame += 1) {
    const layerFrame = nView.hairLayers!.frames[frame]!;
    const bangs = renderHairLayer(layerFrame.hair_bangs, nView.hairLayers!, 'original');
    const back = renderHairLayer(layerFrame.hair_back, nView.hairLayers!, 'original');
    let bangsOpaque = 0;
    let backOpaque = 0;
    for (let p = 0; p < 64 * 64; p += 1) {
      if (bangs.rgba[p * 4 + 3]! >= 128) bangsOpaque += 1;
      if (back.rgba[p * 4 + 3]! >= 128) backOpaque += 1;
    }
    assert.equal(bangsOpaque, 0, `N frame ${frame} bangs stay empty`);
    assert.ok(backOpaque > 50, `N frame ${frame} hair_back carries back-of-head hair`);
  }
  const mirrored = resolveActionDirection(action, STUDIO_64_PROFILE, 'W');
  assert.equal(mirrored.key, 'E');
  assert.equal(mirrored.mirrored, true);
  assert.equal(mirrored.view, action.directions.E);
  assert.deepEqual(bundle.outfits, { xianxia_robe: { id: 'xianxia_robe', label: 'Xianxia Robe' } });
  assert.equal(bundle.defaultOutfit, 'xianxia_robe');
  assert.deepEqual(Object.keys(bundle.weapons), ['jade_sword']);
  assert.deepEqual(Object.keys(bundle.hats), ['jade_crown']);
  const sword = bundle.weapons.jade_sword!;
  assert.equal(sword.label, 'Jade Sword');
  assert.equal(sword.kind, 'weapon');
  assert.equal(sword.mount, 'weapon_grip');
  assert.equal(sword.socket, 'weapon_float');
  assert.equal(sword.rotateWithSocket, false);
  assert.equal(sword.defaultAxisDeg, 0);
  assert.equal(sword.hairMode, 'accessory');
  assert.equal(sword.targetSize[1], 30);
  assert.deepEqual(sword.offset, { x: 0, y: 0 });
  assert.equal(sword.anchor.x, sword.targetSize[0] * 0.5);
  assert.equal(sword.anchor.y, sword.targetSize[1] * 0.85);
  const crown = bundle.hats.jade_crown!;
  assert.equal(crown.label, 'Jade Crown');
  assert.equal(crown.kind, 'hat');
  assert.equal(crown.mount, 'headwear');
  assert.equal(crown.socket, 'head_top');
  assert.equal(crown.rotateWithSocket, false);
  assert.equal(crown.hairMode, 'accessory');
  assert.equal(crown.targetSize[1], 14);
  assert.deepEqual(crown.offset, { x: 0, y: 0 });
  assert.equal(crown.anchor.x, crown.targetSize[0] * 0.5);
  assert.equal(crown.anchor.y, crown.targetSize[1] * 0.75);
  assert.deepEqual(Object.keys(bundle.telemetry.extraction), ['walk:S', 'walk:E', 'walk:N']);
  assert.deepEqual(Object.keys(bundle.telemetry.gear), ['jade_sword', 'jade_crown']);
  assert.deepEqual(Object.keys(bundle.telemetry.layerAlign!.hair), ['walk:S', 'walk:E', 'walk:N']);
  assert.deepEqual(Object.keys(bundle.telemetry.layerAlign!.outfits.xianxia_robe!), ['walk:S', 'walk:E', 'walk:N']);
  assert.ok(bundle.telemetry.layerAlign!.outfits.xianxia_robe!['walk:N']!.every(({ dx, dy }) => Math.abs(dx) <= 1 && Math.abs(dy) <= 1), 'real N robe alignment stays within 1px');

  const root = await mkdtemp(join(tmpdir(), 'pxs-studio64-pilot-export-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const strips = new Map<string, DecodedPng>();
  for (const direction of ['S', 'E', 'N', 'W'] as const) {
    const out = join(root, direction);
    const result = await exportRigCharacter(rigPath, {
      out,
      formats: ['png', 'gif', 'frames', 'indexed', 'lut', 'aseprite', 'texturepacker', 'godot', 'manifest'],
      scale: 1, padding: 0, facing: 'e', hideEquipment: false,
      background: 'transparent', extensions: [], outfit: 'xianxia_robe', direction,
    });
    assert.equal(result.manifest.rigId, 'studio_64_pilot');
    assert.equal(result.manifest.profile, 'studio_64');
    assert.deepEqual(result.manifest.viewport, bundle.viewport);
    assert.equal(result.manifest.options.outfit, 'xianxia_robe');
    assert.equal(result.manifest.actions.length, 1);
    const exported = result.manifest.actions[0]!;
    assert.equal(exported.id, 'walk');
    assert.equal(exported.direction, direction);
    assert.equal(exported.strip, `studio_64_pilot-walk-${direction}.png`);
    assert.equal(exported.gif, `studio_64_pilot-walk-${direction}.gif`);
    assert.equal(exported.frames.length, 8);
    assert.deepEqual(result.manifest.sheet, { file: `studio_64_pilot-${direction}-sheet.png`, width: 512, height: 80 });
    for (const frame of exported.frames) {
      assert.equal(frame.file, `walk-${direction}/${String(frame.index).padStart(3, '0')}.png`);
      const png = decodePng(await readFile(join(out, frame.file!)), { maxDimension: 128 });
      assert.deepEqual([png.width, png.height], [64, 80]);
    }
    const gif = await readFile(join(out, exported.gif!));
    assert.equal(gif.subarray(0, 6).toString('ascii'), 'GIF89a');
    const strip = decodePng(await readFile(join(out, exported.strip!)), { maxDimension: 512 });
    assert.deepEqual([strip.width, strip.height], [512, 80]);
    strips.set(direction, strip);
    const indexedPath = join(out, result.manifest.palettes.original!.indexed.walk!);
    const indexed = await readFile(indexedPath);
    assert.equal(indexed.readUInt32BE(16), 512);
    assert.equal(indexed.readUInt32BE(20), 80);
    assert.equal(indexed[25], 3, 'true indexed PNG');
    assert.ok(indexed.includes(Buffer.from('PLTE')));
    assert.ok(indexed.includes(Buffer.from('tRNS')));
    const baseDirection = direction === 'W' ? 'E' : direction;
    for (const preset of ['original', 'ember', 'frost', 'forest'] as const) {
      const palette = result.manifest.palettes[preset]!;
      await access(join(out, palette.lut!));
      await access(join(out, palette.indexed.walk!));
      const lut = decodePng(await readFile(join(out, palette.lut!)), { maxDimension: 256 });
      assert.equal(lut.height, 1, `${direction} ${preset} 1D LUT`);
      assert.equal(lut.width, action.directions[baseDirection]!.strip.palette.length);
      const hairLut = decodePng(await readFile(join(out, result.manifest.hairLuts.walk![preset]!)), { maxDimension: 256 });
      assert.equal(hairLut.height, 1, `${direction} ${preset} hair LUT`);
      assert.equal(hairLut.width, action.directions[baseDirection]!.hairLayers!.palette.length);
    }
    for (const layer of ['hair_bangs', 'hair_back', 'hair_top'] as const) {
      const file = result.manifest.hairLayers.walk![layer]!;
      const png = await readFile(join(out, file));
      assert.equal(png[25], 3, `${direction} ${layer} indexed PNG`);
      assert.equal(png.readUInt32BE(16), 512);
      assert.equal(png.readUInt32BE(20), 64);
    }
    for (const gear of ['jade_sword', 'jade_crown']) {
      await access(join(out, 'gear', `${gear}.png`));
      await access(join(out, 'gear', `${gear}-original-indexed.png`));
      await access(join(out, 'gear', `${gear}-palette-original.png`));
    }
    const aseprite = JSON.parse(await readFile(join(out, `studio_64_pilot-${direction}.aseprite.json`), 'utf8')) as { frames: Record<string, unknown> };
    assert.equal(Object.keys(aseprite.frames).length, 8);
    const texturePacker = JSON.parse(await readFile(join(out, `studio_64_pilot-${direction}.texturepacker.json`), 'utf8')) as { animations: Record<string, string[]> };
    assert.equal(texturePacker.animations.walk!.length, 8);
    const godot = await readFile(join(out, `studio_64_pilot-${direction}.godot.tres`), 'utf8');
    assert.equal((godot.match(/\[sub_resource type="AtlasTexture"/g) ?? []).length, 8);
    await access(join(out, `studio_64_pilot-${direction}.export.json`));
  }
  const east = strips.get('E')!;
  const west = strips.get('W')!;
  for (let frame = 0; frame < 8; frame += 1) {
    for (let y = 0; y < 80; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        const e = (y * 512 + frame * 64 + 63 - x) * 4;
        const w = (y * 512 + frame * 64 + x) * 4;
        assert.deepEqual([...west.rgba.subarray(w, w + 4)], [...east.rgba.subarray(e, e + 4)], `W mirrors E frame ${frame} pixel ${x},${y}`);
      }
    }
  }
});
