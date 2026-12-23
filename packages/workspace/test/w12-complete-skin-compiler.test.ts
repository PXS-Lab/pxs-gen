import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { createRigPlayer } from '@pxs-gen/runtime';

import { ARCH_GRID, ARCH_GRID_2X4 } from '../src/extract.ts';
import type { ActionSpec } from '../src/ik-emitter.ts';
import { PALETTE_PRESET_NAMES } from '../src/indexed-palette.ts';
import { encodePng } from '../src/png.ts';
import { composeRigFrame, type GearSprite, type HairLayerSprites, type RgbaSprite } from '../src/rig-compositor.ts';
import { exportRigCharacter } from '../src/rig-export.ts';
import { SIDE_CHIBI_64_PROFILE, STUDIO_64_PROFILE } from '../src/rig-profile.ts';
import {
  compileRigCharacter,
  decodeSpriteIndices,
  renderOutfitLayer,
  serializedToIndexed,
  type SerializedActionSingle,
} from '../src/rig-pipeline.ts';

type Rgb3 = readonly [number, number, number];
type Rgba4 = readonly [number, number, number, number];

const MAGENTA: Rgba4 = [255, 0, 255, 255];
const SKIN_LIGHT: Rgba4 = [242, 200, 168, 255];
const SKIN_MID: Rgba4 = [224, 174, 138, 255];
const EYE_WHITE: Rgba4 = [250, 250, 248, 255];
const EYE_DARK: Rgba4 = [24, 24, 34, 255];
const BLUE: Rgba4 = [30, 80, 210, 255];
const RED: Rgba4 = [220, 40, 40, 255];
const GREEN: Rgba4 = [40, 190, 60, 255];
const GOLD: Rgba4 = [235, 190, 40, 255];
const CYAN: Rgba4 = [40, 210, 220, 255];
const CLEAR: Rgba4 = [0, 0, 0, 0];

function blank(w: number, h: number): RgbaSprite {
  return { width: w, height: h, rgba: new Uint8Array(w * h * 4) };
}

function solid(w: number, h: number, color: Rgba4): RgbaSprite {
  const img = blank(w, h);
  for (let i = 0; i < w * h; i += 1) img.rgba.set(color, i * 4);
  return img;
}

function paintRect(img: RgbaSprite, x0: number, y0: number, x1: number, y1: number, color: Rgba4): void {
  for (let y = y0; y < y1; y += 1) {
    if (y < 0 || y >= img.height) continue;
    for (let x = x0; x < x1; x += 1) {
      if (x < 0 || x >= img.width) continue;
      img.rgba.set(color, (y * img.width + x) * 4);
    }
  }
}

function pixel(img: RgbaSprite, x: number, y: number): number[] {
  const p = (y * img.width + x) * 4;
  return [...img.rgba.slice(p, p + 4)];
}

/** Paints a crisp 1x4 virtual-grid sheet upscaled by `scale` so autoPitch recovers exact 1:1 cell pixels. */
function make1x4Sheet(
  archetype: 'side_chibi_64' | 'studio_64',
  drawFrame: (frameIndex: number, paintCell: (cx: number, cy: number, color: Rgba4) => void) => void,
  scale = archetype === 'side_chibi_64' ? 6 : 1,
): Buffer {
  const cfg = ARCH_GRID[archetype];
  const [gw, gh] = cfg.grid;
  const img = solid(gw, gh, MAGENTA);
  const footOffsetY = cfg.base_y - cfg.foot_y;
  for (let f = 0; f < 4; f += 1) {
    const center = cfg.centers[f]!;
    const cellLeft = center - Math.floor(cfg.cell / 2);
    drawFrame(f, (cx, cy, color) => {
      const gx = cellLeft + cx;
      const gy = footOffsetY + cy;
      if (gx < 0 || gx >= gw || gy < 0 || gy >= gh) return;
      img.rgba.set(color, (gy * gw + gx) * 4);
    });
  }
  if (scale === 1) return Buffer.from(encodePng(img.width, img.height, img.rgba));
  const sw = gw * scale;
  const sh = gh * scale;
  const scaled = new Uint8Array(sw * sh * 4);
  for (let y = 0; y < sh; y += 1) {
    const sy = Math.floor(y / scale);
    for (let x = 0; x < sw; x += 1) {
      const sx = Math.floor(x / scale);
      const s = (sy * gw + sx) * 4;
      scaled.set(img.rgba.subarray(s, s + 4), (y * sw + x) * 4);
    }
  }
  return Buffer.from(encodePng(sw, sh, scaled));
}

/** Paints a crisp 2x4 virtual-grid sheet using studio_64 ARCH_GRID_2X4 so extractNb3 recovers exact cell pixels. */
function make2x4StudioSheet(
  drawFrame: (frameIndex: number, paintCell: (cx: number, cy: number, color: Rgba4) => void) => void,
): Buffer {
  const cfg = ARCH_GRID_2X4.studio_64;
  const [gw, gh] = cfg.grid;
  const img = solid(gw, gh, MAGENTA);
  for (let f = 0; f < 8; f += 1) {
    const row = Math.floor(f / 4);
    const col = f % 4;
    const center = cfg.centers[col]!;
    const cellLeft = center - Math.floor(cfg.cell / 2);
    const footOffsetY = cfg.row_base_y[row]! - cfg.foot_y;
    drawFrame(f, (cx, cy, color) => {
      const gx = cellLeft + cx;
      const gy = footOffsetY + cy;
      if (gx < 0 || gx >= gw || gy < 0 || gy >= gh) return;
      img.rgba.set(color, (gy * gw + gx) * 4);
    });
  }
  return Buffer.from(encodePng(img.width, img.height, img.rgba));
}

function makeIdleSpec(id = 'idle'): ActionSpec {
  return {
    schemaVersion: 'pxs-action/1',
    id,
    profile: 'side_chibi_64',
    direction: 'R',
    frameDurationMs: 150,
    loop: true,
    weaponSocket: 'weapon_float',
    frames: [
      { bob: 0, leanDeg: 0, legRFwd: 0, legLFwd: 0, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 0, armLSwing: 0, elbowRBend: 0, elbowLBend: 0 },
      { bob: 0, leanDeg: 0, legRFwd: 0, legLFwd: 0, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 0, armLSwing: 0, elbowRBend: 0, elbowLBend: 0 },
      { bob: 0, leanDeg: 0, legRFwd: 0, legLFwd: 0, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 0, armLSwing: 0, elbowRBend: 0, elbowLBend: 0 },
      { bob: 0, leanDeg: 0, legRFwd: 0, legLFwd: 0, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 0, armLSwing: 0, elbowRBend: 0, elbowLBend: 0 },
    ],
  };
}

function rgbDist(a: readonly number[], b: readonly number[]): number {
  return Math.abs(a[0]! - b[0]!) + Math.abs(a[1]! - b[1]!) + Math.abs(a[2]! - b[2]!);
}

function luminance(rgb: Rgb3): number {
  return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
}

function saturation(rgb: Rgb3): number {
  const max = Math.max(rgb[0], rgb[1], rgb[2]);
  const min = Math.min(rgb[0], rgb[1], rgb[2]);
  return max === 0 ? 0 : (max - min) / max;
}

async function withTempDir(fn: (dir: string) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), 'pxs-w12-compiler-'));
  try {
    await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('workspace composeRigFrame completeSkin skips base and hair while preserving attachments, outline, and flipX', () => {
  const cell = 6;
  const base = solid(cell, cell, RED);
  const hair: HairLayerSprites = {
    bangs: solid(cell, cell, BLUE),
    back: solid(cell, cell, GREEN),
    top: solid(cell, cell, GOLD),
  };
  const outfit = blank(cell, cell);
  paintRect(outfit, 2, 2, 4, 4, CYAN);
  const backGear: GearSprite = { ...solid(1, 1, GREEN), anchor: { x: 0, y: 0 }, mount: 'back' };
  const hatGear: GearSprite = { ...solid(1, 1, GOLD), anchor: { x: 0, y: 0 }, mount: 'headwear', hairMode: 'hat' };
  const sockets = {
    back: { x: 1, y: 2, z: 0.1, angleDeg: 0, layer: 'back' as const },
    head_top: { x: 2, y: 1, z: 0.9, angleDeg: 0, layer: 'front' as const },
  };
  const attachments = [
    { gear: backGear, socket: 'back' as const },
    { gear: hatGear, socket: 'head_top' as const },
  ];

  const normal = composeRigFrame({
    base,
    outfit,
    hair,
    completeSkin: true,
    sockets,
    attachments,
    unifiedOutline: true,
    outlineColor: [10, 20, 30],
  });
  assert.deepEqual(pixel(normal, 0, 0), [...CLEAR], 'base_body and hair layers are skipped');
  assert.deepEqual(pixel(normal, 1, 2), [...GREEN], 'back attachment preserved');
  assert.deepEqual(pixel(normal, 2, 1), [...GOLD], 'headwear attachment preserved');
  assert.deepEqual(pixel(normal, 2, 2), [...CYAN], 'complete skin outfit pixel preserved');
  assert.deepEqual(pixel(normal, 2, 0), [10, 20, 30, 255], 'unified outline wraps assembled silhouette');

  const suppressed = composeRigFrame({
    base,
    outfit,
    hair,
    completeSkin: true,
    suppressHeadgear: true,
    sockets,
    attachments,
  });
  assert.deepEqual(pixel(suppressed, 2, 1), [...CLEAR], 'suppressHeadgear still drops headwear');
  assert.deepEqual(pixel(suppressed, 1, 2), [...GREEN], 'non-headwear back attachment stays visible');

  const flipped = composeRigFrame({
    base,
    outfit,
    hair,
    completeSkin: true,
    flipX: true,
    sockets,
    attachments,
  });
  assert.deepEqual(pixel(flipped, cell - 1 - 1, 2), [...GREEN], 'flipX mirrors complete skin + back attachment');
  assert.deepEqual(pixel(flipped, cell - 1 - 2, 1), [...GOLD], 'flipX mirrors headwear attachment');
});

test('complete outfit skips dilation and neckY cut, serializes composition, defaults to 24 colors vs 16 for layered, and preserves 4-LUT skin/eye colors', async () => {
  await withTempDir(async (dir) => {
    const profile = SIDE_CHIBI_64_PROFILE;
    const cell = profile.cell;
    const neckCut = Math.ceil(profile.neckY * cell);

    // Base body: solid tall silhouette including opaque pixels BELOW neckCut where complete outfit will stay transparent.
    const baseSheet = make1x4Sheet('side_chibi_64', (_f, p) => {
      for (let y = 14; y < 58; y += 1) {
        for (let x = 22; x < 42; x += 1) {
          p(x, y, SKIN_MID);
        }
      }
      // Two dark eyes so face alignment is deterministic.
      for (let y = 26; y <= 28; y += 1) {
        p(28, y, EYE_DARK);
        p(34, y, EYE_DARK);
      }
      p(28, 25, EYE_WHITE);
      p(34, 25, EYE_WHITE);
    });

    // Complete outfit: 22 distinct non-magenta colors in 2x2+ blocks so extractNb3 preserves all of them,
    // crown pixels ABOVE neckCut, and an intentional transparent hole BELOW neckCut where base_body IS opaque
    // (must remain transparent — proving zero nearest-neighbor dilation!).
    const distinctColors: Rgba4[] = Array.from({ length: 22 }, (_, i) => {
      const r = 20 + ((i * 37) % 190);
      const g = 55 + ((i * 53) % 175);
      const b = 30 + ((i * 71) % 160);
      // Avoid softMagenta (r>135 && b>125 && g<min(r,b)-30 && |r-b|<75)
      const safeG = r > 130 && b > 120 && g < Math.min(r, b) - 20 ? Math.min(240, Math.max(r, b)) : g;
      return [r, safeG, b, 255] as const;
    });
    const completeSheet = make1x4Sheet('side_chibi_64', (_f, p) => {
      // Head/crown pixels strictly ABOVE neckCut
      for (let y = 12; y < neckCut; y += 1) {
        for (let x = 24; x < 40; x += 1) {
          p(x, y, SKIN_LIGHT);
        }
      }
      // Eye whites & pupils inside head
      p(28, 25, EYE_WHITE);
      p(34, 25, EYE_WHITE);
      p(28, 26, EYE_DARK);
      p(34, 26, EYE_DARK);
      // Body with 22 distinct solid 2x2 color blocks below neckCut, leaving (30..33, neckCut+6..neckCut+9) intentionally transparent
      let c = 0;
      for (let y = neckCut; y < 60; y += 2) {
        for (let x = 24; x < 40; x += 2) {
          const inGap = x >= 30 && x < 34 && y >= neckCut + 6 && y < neckCut + 10;
          if (inGap) continue;
          const col = distinctColors[c % distinctColors.length]!;
          c += 1;
          for (let dy = 0; dy < 2 && y + dy < 60; dy += 1) {
            for (let dx = 0; dx < 2 && x + dx < 40; dx += 1) {
              p(x + dx, y + dy, col);
            }
          }
        }
      }
    });

    // Layered outfit: same 22 distinct solid 2x2 color blocks, opaque everywhere below neckCut
    const layeredSheet = make1x4Sheet('side_chibi_64', (_f, p) => {
      for (let y = 14; y < neckCut; y += 1) {
        for (let x = 22; x < 42; x += 1) {
          p(x, y, SKIN_MID);
        }
      }
      let c = 0;
      for (let y = neckCut; y < 60; y += 2) {
        for (let x = 24; x < 40; x += 2) {
          const col = distinctColors[c % distinctColors.length]!;
          c += 1;
          for (let dy = 0; dy < 2 && y + dy < 60; dy += 1) {
            for (let dx = 0; dx < 2 && x + dx < 40; dx += 1) {
              p(x + dx, y + dy, col);
            }
          }
        }
      }
    });

    const basePath = join(dir, 'base.png');
    const completePath = join(dir, 'complete.png');
    const layeredPath = join(dir, 'layered.png');
    await writeFile(basePath, baseSheet);
    await writeFile(completePath, completeSheet);
    await writeFile(layeredPath, layeredSheet);

    const bundle = await compileRigCharacter({
      id: 'w12_complete_test',
      profile,
      baseComposition: 'complete',
      actions: [
        {
          id: 'idle',
          baseRawPath: basePath,
          // rawPath intentionally omitted (omitHairLayers defaults to true when baseComposition === 'complete')
          keyframes: makeIdleSpec('idle'),
        },
      ],
      outfits: [
        { id: 'paladin', label: 'Paladin', composition: 'complete', rawPaths: { idle: completePath } },
        { id: 'tunic', label: 'Tunic', rawPaths: { idle: layeredPath } },
      ],
      gear: [],
    });

    // Catalog serialization
    assert.equal(bundle.outfits.paladin?.composition, 'complete');
    assert.equal('composition' in (bundle.outfits.tunic ?? {}), false, 'legacy layered outfit omits composition key');

    // omitHairLayers omitted hairLayers key completely
    const action = bundle.actions.idle as SerializedActionSingle;
    assert.equal('hairLayers' in action, false, 'single-direction action must omit hairLayers key when omitHairLayers is true');
    assert.equal(action.hairLayers, undefined);

    // Base palette cap is 24 when baseComposition === 'complete'; outfit caps are 24 for complete and 16 for layered
    const paladinSet = action.outfits!.paladin!;
    const tunicSet = action.outfits!.tunic!;
    assert.ok(paladinSet.palette.length > 16 && paladinSet.palette.length <= 24, `expected complete palette in (16, 24], got ${paladinSet.palette.length}`);
    assert.equal(tunicSet.palette.length, 16, 'legacy layered outfit defaults to 16 colors');

    // Complete outfit keeps pixels above neckY intact AND keeps transparent gap below neckY transparent (zero dilation!)
    const paladinFrame = renderOutfitLayer(paladinSet.frames[0]!, paladinSet, 'original');
    assert.equal(paladinFrame.rgba[(18 * cell + 32) * 4 + 3], 255, 'complete outfit pixels above neckY survive intact');
    assert.equal(paladinFrame.rgba[((neckCut + 7) * cell + 31) * 4 + 3], 0, 'transparent hole below neckY must stay transparent (no dilation)');

    // 4-LUT skin & eye white preservation on complete outfit
    const skinIdx = paladinSet.palette.reduce((best, rgb, idx) =>
      rgbDist(rgb, SKIN_LIGHT) < rgbDist(paladinSet.palette[best]!, SKIN_LIGHT) ? idx : best, 0);
    assert.equal(paladinSet.groups[skinIdx], 'skin', 'complete outfit face skin tone maps to skin semantic group');

    const eyeWhiteIdx = paladinSet.palette.reduce((best, rgb, idx) =>
      rgbDist(rgb, EYE_WHITE) < rgbDist(paladinSet.palette[best]!, EYE_WHITE) ? idx : best, 0);
    for (const preset of PALETTE_PRESET_NAMES) {
      const eyeRgb = paladinSet.luts[preset][eyeWhiteIdx]!;
      assert.ok(luminance(eyeRgb) >= 0.90, `eye white must stay bright in LUT "${preset}", got ${eyeRgb.join(',')}`);
      assert.ok(saturation(eyeRgb) <= 0.15, `eye white must stay neutral in LUT "${preset}", got ${eyeRgb.join(',')}`);
    }

    // End-to-end compatibility with createRigPlayer and exportRigCharacter (all key formats with omitted hairLayers)
    const player = createRigPlayer(bundle);
    player.setOutfit('paladin');
    const rendered = player.renderFrame();
    assert.equal(rendered.width, bundle.cell);
    assert.equal(rendered.height, bundle.cell);

    const bundlePath = join(dir, 'rig.json');
    const outDir = join(dir, 'export');
    await writeFile(bundlePath, JSON.stringify(bundle));
    const exported = await exportRigCharacter(bundlePath, {
      out: outDir,
      formats: ['png', 'frames', 'gif', 'indexed', 'lut', 'manifest'],
      facing: 'e',
      scale: 1,
      padding: 0,
      background: 'transparent',
      outfit: 'paladin',
      hideEquipment: false,
      extensions: [],
    });
    assert.equal(exported.manifest.options.outfit, 'paladin');
    assert.equal(exported.manifest.hairLayers.idle?.hair_bangs, null);
    assert.equal(exported.manifest.hairLuts.idle?.original, null);
    const exportJson = JSON.parse(await readFile(join(outDir, 'w12_complete_test.export.json'), 'utf8')) as { hairLayers: Record<string, { hair_bangs: string | null }> };
    assert.equal(exportJson.hairLayers.idle?.hair_bangs, null);
  });
});

test('side2 complete outfit partIdMask aligns to outfit own shifted silhouette rather than bald base', async () => {
  await withTempDir(async (dir) => {
    const profile = SIDE_CHIBI_64_PROFILE;
    const cell = profile.cell;
    // Warm-tan torso color would heuristically classify as 'skin' unless guided by the 'torso' -> 'outfit' prior mask.
    const WARM_TORSO: Rgba4 = [212, 160, 118, 255];

    // Base body only occupies y=46..59 (short crouched silhouette), so combinedBasePrior is 0 for ALL y < 46!
    const baseSheet = make1x4Sheet('side_chibi_64', (_f, p) => {
      for (let y = 46; y < 60; y += 1) {
        for (let x = 24; x < 40; x += 1) {
          p(x, y, ((x + y) & 1) === 0 ? BLUE : [34, 84, 214, 255]);
        }
      }
    });

    // Complete outfit is full height (y=14..59) and mannequin-wide (x=18..46) with a warm-tan torso patch
    // strictly inside the self-aligned emitter torso core (above the short crouched base body at y=46..59).
    const completeSheet = make1x4Sheet('side_chibi_64', (_f, p) => {
      for (let y = 14; y < 60; y += 1) {
        for (let x = 18; x < 46; x += 1) {
          const isTorso = y >= 38 && y <= 42 && x >= 31 && x <= 35;
          const isBoot = y >= 56;
          const redAlt: Rgba4 = ((x + y) & 1) === 0 ? RED : [206, 34, 34, 255];
          p(x, y, isBoot ? EYE_DARK : isTorso ? WARM_TORSO : redAlt);
        }
      }
    });

    const basePath = join(dir, 'base_shift.png');
    const completePath = join(dir, 'complete_shift.png');
    await writeFile(basePath, baseSheet);
    await writeFile(completePath, completeSheet);

    const bundle = await compileRigCharacter({
      id: 'w12_partid_shift',
      profile,
      omitHairLayers: true,
      actions: [{ id: 'idle', baseRawPath: basePath, keyframes: makeIdleSpec('idle') }],
      outfits: [{ id: 'shifted_skin', label: 'Shifted', composition: 'complete', rawPaths: { idle: completePath } }],
      gear: [],
    });

    const action = bundle.actions.idle as SerializedActionSingle;
    const outfitSet = action.outfits!.shifted_skin!;
    const indices = decodeSpriteIndices(outfitSet.frames[0]!);
    const torsoPixelIndex = indices[40 * cell + 33]!;
    assert.notEqual(torsoPixelIndex, outfitSet.transparentIndex);
    assert.equal(
      outfitSet.groups[torsoPixelIndex],
      'outfit',
      `expected outfit torso pixel above short base to map to "outfit" via self-aligned partIdMask, got "${outfitSet.groups[torsoPixelIndex]}"`,
    );
  });
});

test('multi-direction socketsDerived derives head_top from complete outfit (auto and explicit socketReferenceOutfitId) and rejects unknown ids', async () => {
  await withTempDir(async (dir) => {
    const profile = STUDIO_64_PROFILE;

    // Base head top at y=16 (4px lower than outfit A, 8px lower than outfit B)
    const baseSheet = make2x4StudioSheet((_f, p) => {
      for (let y = 16; y < 58; y += 1) {
        for (let x = 22; x < 42; x += 1) p(x, y, SKIN_MID);
      }
    });
    // Complete outfit A: head top at y=12 (4px taller than base)
    const outfitASheet = make2x4StudioSheet((_f, p) => {
      for (let y = 12; y < 58; y += 1) {
        for (let x = 22; x < 42; x += 1) p(x, y, BLUE);
      }
    });
    // Complete outfit B: head top at y=8 (8px taller than base)
    const outfitBSheet = make2x4StudioSheet((_f, p) => {
      for (let y = 8; y < 58; y += 1) {
        for (let x = 22; x < 42; x += 1) p(x, y, RED);
      }
    });

    const basePath = join(dir, 'studio_base.png');
    const outfitAPath = join(dir, 'studio_a.png');
    const outfitBPath = join(dir, 'studio_b.png');
    await writeFile(basePath, baseSheet);
    await writeFile(outfitAPath, outfitASheet);
    await writeFile(outfitBPath, outfitBSheet);

    const actions = [{
      id: 'walk',
      directions: {
        S: { baseRawPath: basePath },
        E: { baseRawPath: basePath },
        N: { baseRawPath: basePath },
      },
    }];
    const outfits = [
      {
        id: 'paladin_a',
        label: 'Paladin A',
        composition: 'complete' as const,
        directionRawPaths: { walk: { S: outfitAPath, E: outfitAPath, N: outfitAPath } },
      },
      {
        id: 'paladin_b',
        label: 'Paladin B',
        composition: 'complete' as const,
        directionRawPaths: { walk: { S: outfitBPath, E: outfitBPath, N: outfitBPath } },
      },
    ];

    const headOffsetY = profile.sockets.head_top?.offset?.y ?? 0;

    // Auto-selects first complete outfit ('paladin_a', head_top = 12)
    const autoBundle = await compileRigCharacter({
      id: 'w12_sockets_auto',
      profile,
      baseComposition: 'complete',
      actions,
      outfits,
      gear: [],
    });
    const autoViewS = autoBundle.actions.walk!.directions!.S!;
    assert.equal('hairLayers' in autoViewS, false, 'multi-direction view omits hairLayers when omitHairLayers is true');
    assert.equal(autoViewS.sockets[0]!.sockets.head_top!.y, 12 + headOffsetY, 'auto socketReferenceOutfitId picks first complete outfit');

    // Explicit socketReferenceOutfitId selects 'paladin_b' (head_top = 8)
    const explicitBundle = await compileRigCharacter({
      id: 'w12_sockets_explicit',
      profile,
      baseComposition: 'complete',
      socketReferenceOutfitId: 'paladin_b',
      actions,
      outfits,
      gear: [],
    });
    const explicitViewS = explicitBundle.actions.walk!.directions!.S!;
    assert.equal(explicitViewS.sockets[0]!.sockets.head_top!.y, 8 + headOffsetY, 'explicit socketReferenceOutfitId matches target outfit head_top exactly');

    // Verify indexed helper still decodes bundle strips cleanly
    const stripped = serializedToIndexed(explicitViewS.strip, 'original');
    assert.equal(stripped.height, 64);

    // Unknown socketReferenceOutfitId throws a clear error
    await assert.rejects(
      () => compileRigCharacter({
        id: 'w12_sockets_bad',
        profile,
        baseComposition: 'complete',
        socketReferenceOutfitId: 'nonexistent',
        actions,
        outfits,
        gear: [],
      }),
      /socketReferenceOutfitId.*"nonexistent"/,
    );
  });
});

test('compileRigCharacter rejects invalid baseComposition, outfit options, and duplicate outfit ids', async () => {
  await withTempDir(async (dir) => {
    const basePath = join(dir, 'base.png');
    await writeFile(basePath, make2x4StudioSheet((_f, p) => {
      for (let y = 16; y < 58; y += 1) {
        for (let x = 22; x < 42; x += 1) p(x, y, SKIN_MID);
      }
    }));

    const baseInput = {
      id: 'w12_invalid_opts',
      profile: STUDIO_64_PROFILE,
      omitHairLayers: true,
      actions: [{
        id: 'walk',
        directions: {
          S: { baseRawPath: basePath },
          E: { baseRawPath: basePath },
          N: { baseRawPath: basePath },
        },
      }],
      gear: [],
    };

    await assert.rejects(
      () => compileRigCharacter({
        ...baseInput,
        baseComposition: 'hybrid' as 'complete',
        outfits: [],
      }),
      /baseComposition/,
    );

    await assert.rejects(
      () => compileRigCharacter({
        ...baseInput,
        outfits: [{ id: 'a', label: 'A', composition: 'hybrid' as 'complete' }],
      }),
      /composition/,
    );

    for (const badColors of ['20', Number.NaN, 12.5, 4, 30]) {
      await assert.rejects(
        () => compileRigCharacter({
          ...baseInput,
          outfits: [{ id: 'a', label: 'A', paletteColors: badColors as number }],
        }),
        /paletteColors/,
      );
    }

    await assert.rejects(
      () => compileRigCharacter({
        ...baseInput,
        outfits: [
          { id: 'dup', label: 'Dup 1' },
          { id: 'dup', label: 'Dup 2' },
        ],
      }),
      /duplicate outfit id.*"dup"/,
    );
  });
});
