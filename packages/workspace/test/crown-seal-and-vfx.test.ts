import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { resolveActiveVfx } from '../../runtime/src/vfx-player.ts';
import type { VfxBank, VfxRef } from '../../runtime/src/vfx-types.ts';
import { ARCH_GRID_2X4, extractNb3 } from '../src/extract.ts';
import { decodePng, encodePng } from '../src/png.ts';
import { composeRigFrame } from '../src/rig-compositor.ts';
import type { RgbaSprite } from '../src/rig-compositor.ts';
import {
  COZY_48_ISO8_PROFILE,
  STUDIO_64_ISO8_PROFILE,
  getRigProfile,
  type RigProfile,
} from '../src/rig-profile.ts';
import {
  compileRigCharacter,
  decodeSpriteIndices,
  renderHairLayer,
  renderOutfitLayer,
  renderSerialized,
  resolveActionDirection,
  type RigCharacterBundle,
  type SerializedAction,
  type SerializedActionDirection,
  type SerializedIndexedSprite,
} from '../src/rig-pipeline.ts';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const CARD_SCALE = 8;
const EYE = [18, 18, 28] as const;
const EMERALD = [40, 200, 150] as const;
const SKIN = [246, 200, 160] as const;
const HAIR = [110, 65, 35] as const;
const BODY = [90, 130, 190] as const;
const TUNIC = [120, 150, 190] as const;
const COLLAR = [170, 200, 230] as const;

type Iso8Direction = 'S' | 'SE' | 'E' | 'NE' | 'N';
type RawLayer = 'base' | 'hair' | 'outfit';

interface HeadBounds { x0: number; y0: number; x1: number; y1: number }

function headBounds(profile: RigProfile): HeadBounds {
  const cell = profile.cell;
  const box = profile.headHairSplit.headBox;
  return {
    x0: Math.max(0, Math.floor(box.x0 * cell)),
    y0: Math.max(0, Math.floor(box.y0 * cell)),
    x1: Math.min(cell - 1, Math.ceil(box.x1 * cell) - 1),
    y1: Math.min(cell - 1, Math.ceil(box.y1 * cell) - 1),
  };
}

function sliceCellFrame(strip: RgbaSprite, cell: number, frame: number): RgbaSprite {
  const rgba = new Uint8Array(cell * cell * 4);
  for (let y = 0; y < cell; y += 1) {
    const start = (y * strip.width + frame * cell) * 4;
    rgba.set(strip.rgba.subarray(start, start + cell * 4), y * cell * 4);
  }
  return { width: cell, height: cell, rgba };
}

function isSkinColor(r: number, g: number, b: number): boolean {
  return r > 150 && r > g + 10 && g > b + 5;
}

interface CrownExposure { skin: number; outline: number }

function referenceHeadTopY(profile: RigProfile): number {
  const sideIdentity = Math.round(profile.footY - profile.body.headY - profile.body.headRy);
  if (sideIdentity >= 0 && sideIdentity < profile.cell) return sideIdentity;
  const pitchCos = Math.sqrt(Math.max(0, 1 - profile.perspective.pitchSin * profile.perspective.pitchSin));
  return Math.round(profile.footY - profile.body.headY * pitchCos - profile.body.headRy);
}

function basePaletteColorSets(base: Pick<SerializedIndexedSprite, 'palette' | 'groups'>): {
  skin: Set<number>;
  outline: Set<number>;
} {
  const skin = new Set<number>();
  const outline = new Set<number>();
  for (let i = 0; i < base.palette.length; i += 1) {
    const [r, g, b] = base.palette[i]!;
    const key = (r << 16) | (g << 8) | b;
    if (base.groups[i] === 'skin') skin.add(key);
    else if (base.groups[i] === 'outline') outline.add(key);
  }
  return { skin, outline };
}

function countHairBaseSkinPixels(
  hairLayers: readonly RgbaSprite[],
  base: Pick<SerializedIndexedSprite, 'palette' | 'groups'>,
): number {
  const skinColors = basePaletteColorSets(base).skin;
  let count = 0;
  for (const layer of hairLayers) {
    for (let p = 0; p < layer.rgba.length; p += 4) {
      if (layer.rgba[p + 3]! < 128) continue;
      const key = (layer.rgba[p]! << 16) | (layer.rgba[p + 1]! << 8) | layer.rgba[p + 2]!;
      if (skinColors.has(key)) count += 1;
    }
  }
  return count;
}

/**
 * Semantic crown exposure.
 *
 * Back-facing (N/NE/NW): any composed pixel in head.y0..maxHairY whose RGB matches
 * a serialized base skin/outline palette color is exposed scalp and must be 0.
 *
 * Front-facing (S/SE/E/W/SW): bare-skull exposure means a composed base-palette
 * skin/outline pixel at a position where alignedHair is transparent (alpha < 128,
 * i.e. outside the real hair silhouette). Opaque alignedHair foreground (intentional
 * forehead skin and silhouette outline) is preserved and is NOT exposure. This
 * metric must never drift back to "zero composed base skin/outline in crownBox",
 * which would reject the Owner-approved forehead guard.
 *
 * When `alignedHair` is omitted for shipped bundle-only checks, a composed
 * base-palette pixel is treated as exposure only when it is NOT preserved base
 * output (different from the base frame); raw-aware synthetic tests and the
 * regeneration helper supply alignedHair and enforce the exact definition.
 */
function measureCrownExposure(
  composed: RgbaSprite,
  base: Pick<SerializedIndexedSprite, 'palette' | 'groups'>,
  baseFrame: RgbaSprite,
  profile: RigProfile,
  direction: string,
  headTopY: number,
  alignedHair?: RgbaSprite,
): CrownExposure {
  const cell = profile.cell;
  const head = headBounds(profile);
  const headDy = Math.round(headTopY - referenceHeadTopY(profile));
  const backFacing = direction === 'N' || direction === 'NE' || direction === 'NW';
  const box = backFacing ? profile.headHairSplit.headBox : profile.headHairSplit.crownBox;
  const x0 = Math.max(0, Math.floor(box.x0 * cell));
  const x1 = Math.min(cell - 1, Math.ceil(box.x1 * cell) - 1);
  const y0 = Math.max(0, Math.min(cell, Math.floor(box.y0 * cell) + headDy));
  const neckCut = Math.min(cell, Math.ceil(profile.neckY * cell) + headDy);
  const boxY1 = backFacing ? head.y1 + 1 + headDy : Math.ceil(box.y1 * cell) + headDy;
  const crownEnd = Math.max(y0, Math.min(boxY1, neckCut));
  const { skin: skinColors, outline: outlineColors } = basePaletteColorSets(base);
  let skin = 0, outline = 0;
  for (let y = y0; y < crownEnd; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const p = (y * cell + x) * 4;
      if (composed.rgba[p + 3]! < 128) continue;
      const key = (composed.rgba[p]! << 16) | (composed.rgba[p + 1]! << 8) | composed.rgba[p + 2]!;
      const isSkin = skinColors.has(key);
      if (!isSkin && !outlineColors.has(key)) continue;
      if (!backFacing) {
        if (alignedHair !== undefined) {
          if (alignedHair.rgba[p + 3]! >= 128) continue;
        } else {
          const preserved = baseFrame.rgba[p + 3]! >= 128
            && baseFrame.rgba[p] === composed.rgba[p]
            && baseFrame.rgba[p + 1] === composed.rgba[p + 1]
            && baseFrame.rgba[p + 2] === composed.rgba[p + 2];
          if (preserved) continue;
        }
      }
      if (isSkin) skin += 1;
      else outline += 1;
    }
  }
  return { skin, outline };
}

function countDarkEyePixels(frame: RgbaSprite, profile: RigProfile, hairLayers?: readonly RgbaSprite[]): number[] {
  const cell = profile.cell;
  const head = headBounds(profile);
  const faceY0 = Math.max(head.y0, Math.floor((head.y0 + head.y1) / 2));
  const faceY1 = Math.min(head.y1, cell - 1);
  const lum = (x: number, y: number): number => {
    const p = (y * cell + x) * 4;
    return frame.rgba[p]! * 0.299 + frame.rgba[p + 1]! * 0.587 + frame.rgba[p + 2]! * 0.114;
  };
  const opaque = (x: number, y: number): boolean => {
    if (x < 0 || x >= cell || y < 0 || y >= cell) return false;
    const p = (y * cell + x) * 4;
    if (frame.rgba[p + 3]! < 128) return false;
    if (hairLayers === undefined) return true;
    for (const layer of hairLayers) if (layer.rgba[p + 3]! >= 128) return false;
    return true;
  };
  const lums: number[] = [];
  for (let y = faceY0; y <= faceY1; y += 1) {
    for (let x = head.x0; x <= head.x1; x += 1) if (opaque(x, y)) lums.push(lum(x, y));
  }
  if (lums.length === 0) return [];
  lums.sort((a, b) => a - b);
  const median = lums[lums.length >> 1]!;
  const dark = new Set<number>();
  for (let y = faceY0; y <= faceY1; y += 1) {
    for (let x = head.x0; x <= head.x1; x += 1) {
      if (!opaque(x, y) || !opaque(x - 1, y) || !opaque(x + 1, y) || !opaque(x, y - 1) || !opaque(x, y + 1)) continue;
      const p = (y * cell + x) * 4;
      const r = frame.rgba[p]!, g = frame.rgba[p + 1]!, b = frame.rgba[p + 2]!;
      const l = lum(x, y);
      if (l >= median - 45 || l > 90) continue;
      if (r > g + 25 && r > b + 25) continue;
      if (r > g + 20 && b > g + 20) continue;
      dark.add(y * cell + x);
    }
  }
  const maxWidth = Math.max(4, Math.floor(cell * 0.15));
  const maxHeight = Math.max(5, Math.floor(cell * 0.15));
  const visited = new Set<number>();
  const comps: Array<{ minX: number; maxX: number; minY: number; maxY: number; area: number }> = [];
  for (const start of dark) {
    if (visited.has(start)) continue;
    const stack = [start];
    visited.add(start);
    let minX = cell, maxX = -1, minY = cell, maxY = -1, area = 0;
    while (stack.length > 0) {
      const id = stack.pop()!;
      const x = id % cell, y = (id - x) / cell;
      area += 1;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
        const nid = ny * cell + nx;
        if (!dark.has(nid) || visited.has(nid)) continue;
        visited.add(nid);
        stack.push(nid);
      }
    }
    const width = maxX - minX + 1;
    const height = maxY - minY + 1;
    if (area >= 2 && area <= 16 && height >= 2 && height >= width && width <= maxWidth && height <= maxHeight) {
      comps.push({ minX, maxX, minY, maxY, area });
    }
  }
  const headCenter = (head.x0 + head.x1) / 2;
  const maxMidOffset = Math.max(4, Math.floor((head.x1 - head.x0 + 1) * 0.25));
  const maxCenterDy = Math.max(2, Math.floor(cell * 0.05));
  const paired = new Set<number>();
  for (let i = 0; i < comps.length; i += 1) {
    for (let j = i + 1; j < comps.length; j += 1) {
      const a = comps[i]!, b = comps[j]!;
      const ax = (a.minX + a.maxX) / 2, ay = (a.minY + a.maxY) / 2;
      const bx = (b.minX + b.maxX) / 2, by = (b.minY + b.maxY) / 2;
      if (Math.abs(ay - by) > maxCenterDy) continue;
      if (Math.abs(ax - bx) < 2) continue;
      if (Math.abs((ax + bx) / 2 - headCenter) > maxMidOffset) continue;
      paired.add(i); paired.add(j);
    }
  }
  const pixels: number[] = [];
  for (const i of paired) pixels.push(comps[i]!.area);
  return pixels;
}

function countEmeraldEyePixels(frame: RgbaSprite, profile: RigProfile, coverLayers?: readonly RgbaSprite[]): number {
  const cell = profile.cell;
  const head = headBounds(profile);
  let count = 0;
  for (let y = head.y0; y <= head.y1; y += 1) {
    for (let x = head.x0; x <= head.x1; x += 1) {
      const p = (y * cell + x) * 4;
      if (frame.rgba[p + 3]! < 128) continue;
      if (coverLayers !== undefined && coverLayers.some((layer) => layer.rgba[p + 3]! >= 128)) continue;
      const r = frame.rgba[p]!, g = frame.rgba[p + 1]!, b = frame.rgba[p + 2]!;
      if (g > r + 30 && g > b && g > 70 && r < 100) count += 1;
    }
  }
  return count;
}

function countFaceSkinPixels(frame: RgbaSprite, profile: RigProfile): number {
  const cell = profile.cell;
  const head = headBounds(profile);
  const faceY0 = Math.max(head.y0, Math.floor((head.y0 + head.y1) / 2));
  const neckCut = Math.min(cell, Math.ceil(profile.neckY * cell));
  let count = 0;
  for (let y = faceY0; y < neckCut; y += 1) {
    for (let x = head.x0; x <= head.x1; x += 1) {
      const p = (y * cell + x) * 4;
      if (frame.rgba[p + 3]! < 128) continue;
      if (isSkinColor(frame.rgba[p]!, frame.rgba[p + 1]!, frame.rgba[p + 2]!)) count += 1;
    }
  }
  return count;
}

/** Synthetic cozy_48_iso8 2x4 raw cards; hair starts below the bald crown so the base compiler leaks crown rows. */
function makeCozyIso8RawSheet(direction: Iso8Direction, layer: RawLayer): Uint8Array {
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
    if (direction === 'S' || direction === 'SE' || direction === 'E') {
      paint(f, 20, 12, 20, 13, EYE);
      paint(f, 26, 12, 26, 13, EYE);
    }
    paint(f, 19, 20, 28, 40, BODY);
    if (layer === 'hair') {
      if (direction === 'NE' || direction === 'N') {
        paint(f, 17, 6, 30, 19, SKIN);
        paint(f, 17, 8, 30, 9, HAIR);
        paint(f, 17, 10, 17, 18, HAIR);
        paint(f, 30, 10, 30, 18, HAIR);
      } else {
        paint(f, 17, 6, 30, 8, [255, 0, 255] as const);
        paint(f, 17, 9, 30, 19, SKIN);
        if (direction === 'S' || direction === 'SE' || direction === 'E') {
          paint(f, 20, 12, 20, 13, EYE);
          paint(f, 26, 12, 26, 13, EYE);
        }
        paint(f, 17, 5, 30, 5, HAIR);
        paint(f, 17, 10, 17, 19, HAIR);
        paint(f, 30, 10, 30, 19, HAIR);
      }
    }
    if (layer === 'outfit') {
      paint(f, 19, 21, 28, 40, TUNIC);
      paint(f, 19, 21, 28, 21, COLLAR);
    }
  }
  return encodePng(width, height, rgba);
}

/** Synthetic studio_64_iso8 2x4 raw cards; hair starts below the bald crown so the base compiler leaks crown rows. */
function makeStudioIso8RawSheet(direction: Iso8Direction, layer: RawLayer): Uint8Array {
  const cfg = ARCH_GRID_2X4.studio_64;
  const scale = CARD_SCALE;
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
    paint(f, 26, 6, 37, 21, SKIN);
    if (direction !== 'NE' && direction !== 'N') {
      paint(f, 29, 16, 30, 18, EMERALD);
      paint(f, 34, 16, 35, 18, EMERALD);
    }
    paint(f, 27, 22, 36, 58, BODY);
    if (layer === 'hair') {
      if (direction === 'NE' || direction === 'N') {
        paint(f, 26, 6, 37, 21, SKIN);
        paint(f, 25, 5, 38, 8, HAIR);
        paint(f, 24, 9, 25, 21, HAIR);
        paint(f, 38, 9, 39, 21, HAIR);
      } else {
        paint(f, 25, 5, 38, 11, [255, 0, 255] as const);
        paint(f, 28, 12, 35, 21, SKIN);
        paint(f, 29, 20, 30, 22, EMERALD);
        paint(f, 34, 20, 35, 22, EMERALD);
        paint(f, 25, 5, 38, 5, HAIR);
        paint(f, 24, 9, 25, 21, HAIR);
        paint(f, 38, 9, 39, 21, HAIR);
      }
    }
    if (layer === 'outfit') {
      paint(f, 26, 22, 37, 58, TUNIC);
      paint(f, 26, 22, 37, 24, COLLAR);
    }
  }
  return encodePng(width, height, rgba);
}

interface RigCase {
  id: 'cozy_48_iso8' | 'studio_64_iso8';
  profile: RigProfile;
  outfit: string;
  directions: readonly string[];
  usesEmeraldEyes: boolean;
  makeSheet: (direction: Iso8Direction, layer: RawLayer) => Uint8Array;
}

const CASES: readonly RigCase[] = [
  {
    id: 'cozy_48_iso8',
    profile: COZY_48_ISO8_PROFILE,
    outfit: 'cozy_tunic',
    directions: ['NE', 'N', 'SE'],
    usesEmeraldEyes: false,
    makeSheet: makeCozyIso8RawSheet,
  },
  {
    id: 'studio_64_iso8',
    profile: STUDIO_64_ISO8_PROFILE,
    outfit: 'xianxia_robe',
    directions: ['N', 'NE', 'SE'],
    usesEmeraldEyes: true,
    makeSheet: makeStudioIso8RawSheet,
  },
];

async function compileIso8Case(rig: RigCase, rawRoot: string): Promise<RigCharacterBundle> {
  const canonical = rig.profile.directions.canonical;
  const paths = new Map<string, { base: string; hair: string; outfit: string }>();
  for (const direction of canonical) {
    const base = join(rawRoot, `${rig.id}_${direction}_base.png`);
    const hair = join(rawRoot, `${rig.id}_${direction}_hair.png`);
    const outfit = join(rawRoot, `${rig.id}_${direction}_outfit.png`);
    await writeFile(base, rig.makeSheet(direction as Iso8Direction, 'base'));
    await writeFile(hair, rig.makeSheet(direction as Iso8Direction, 'hair'));
    await writeFile(outfit, rig.makeSheet(direction as Iso8Direction, 'outfit'));
    paths.set(direction, { base, hair, outfit });
  }
  const bundle = await compileRigCharacter({
    id: rig.id,
    profile: rig.profile,
    actions: [{
      id: 'walk',
      frameDurationMs: 140,
      loop: true,
      weaponSocket: 'weapon_float',
      directions: Object.fromEntries(canonical.map((direction) => [direction, {
        rawPath: paths.get(direction)!.hair,
        baseRawPath: paths.get(direction)!.base,
      }])),
    }],
    outfits: [{
      id: rig.outfit,
      label: rig.outfit,
      directionRawPaths: { walk: Object.fromEntries(canonical.map((direction) => [direction, paths.get(direction)!.outfit])) },
    }],
    defaultOutfit: rig.outfit,
    gear: [],
  });
  return bundle;
}

function buildAlignedHairFrames(
  rig: RigCase,
  bundle: RigCharacterBundle,
  direction: string,
): RgbaSprite[] {
  const cell = rig.profile.cell;
  const archetype = rig.id === 'cozy_48_iso8' ? 'cozy_48' : 'studio_64';
  const extracted = extractNb3(decodePng(rig.makeSheet(direction as Iso8Direction, 'hair'), { maxDimension: 8192 }), {
    archetype,
    layout: '2x4',
    autoPitch: false,
  });
  assert.equal(extracted.strip.width, cell * 8, `${rig.id} ${direction} synthetic hair strip width`);
  assert.equal(extracted.strip.height, cell, `${rig.id} ${direction} synthetic hair strip height`);
  const shifts = bundle.telemetry.layerAlign?.hair?.[`walk:${direction}`];
  assert.equal(shifts?.length, 8, `${rig.id} ${direction} hair alignment shifts`);
  return Array.from({ length: 8 }, (_, f) => {
    const strip = extracted.strip;
    const { dx, dy } = shifts![f]!;
    const rgba = new Uint8Array(cell * cell * 4);
    for (let y = 0; y < cell; y += 1) {
      for (let x = 0; x < cell; x += 1) {
        const sx = x + dx;
        const sy = y + dy;
        if (sx < 0 || sx >= cell || sy < 0 || sy >= cell) continue;
        const src = (sy * strip.width + f * cell + sx) * 4;
        if (strip.rgba[src + 3]! < 128) continue;
        rgba.set(strip.rgba.subarray(src, src + 4), (y * cell + x) * 4);
      }
    }
    return { width: cell, height: cell, rgba };
  });
}

test('crown seal falsifier (alignedHair-transparent definition): (a) back bare scalp seals from real hair, (b) front transparent protrusion seals, (c) front opaque forehead skin is preserved and never copied into hair', async (t) => {
  const rawRoot = await mkdtemp(join(tmpdir(), 'pxs-crown-seal-'));
  t.after(() => rm(rawRoot, { recursive: true, force: true }));
  for (const rig of CASES) {
    const bundle = await compileIso8Case(rig, rawRoot);
    const cell = rig.profile.cell;
    const head = headBounds(rig.profile);
    const action = bundle.actions.walk as Extract<SerializedAction, { directions: Record<string, SerializedActionDirection> }>;
    assert.ok(action?.directions, `${rig.id} has multi-direction walk action`);

    for (const direction of rig.directions) {
      const view = action.directions[direction]!;
      const baseStrip = renderSerialized(view.strip, 'original');
      const alignedHairs = buildAlignedHairFrames(rig, bundle, direction);
      const { skin: skinColors, outline: outlineColors } = basePaletteColorSets(view.strip);
      const backFacing = direction === 'N' || direction === 'NE' || direction === 'NW';
      let directionSealed = 0;
      let directionPreservedForehead = 0;
      for (let f = 0; f < view.sockets.length; f += 1) {
        const base = sliceCellFrame(baseStrip, cell, f);
        const alignedHair = alignedHairs[f]!;
        const hairFrame = view.hairLayers!.frames[f]!;
        const hair = {
          bangs: renderHairLayer(hairFrame.hair_bangs, view.hairLayers!, 'original'),
          back: renderHairLayer(hairFrame.hair_back, view.hairLayers!, 'original'),
          top: renderHairLayer(hairFrame.hair_top, view.hairLayers!, 'original'),
        };
        const outfitSet = view.outfits![rig.outfit]!;
        const outfit = renderOutfitLayer(outfitSet.frames[f]!, outfitSet, 'original');
        const composed = composeRigFrame({
          base,
          outfit,
          hair,
          ...(view.zOrder === undefined ? {} : { zOrder: view.zOrder }),
        });
        const exposure = measureCrownExposure(
          composed, view.strip, base, rig.profile, direction, view.sockets[f]!.sockets.head_top!.y, alignedHair,
        );
        assert.equal(
          exposure.skin,
          0,
          `${rig.id} ${direction} frame ${f + 1}: exposed bare-skull crown skin=${exposure.skin}`,
        );
        assert.equal(
          exposure.outline,
          0,
          `${rig.id} ${direction} frame ${f + 1}: exposed bare-skull crown outline=${exposure.outline}`,
        );

        const coverLayers = [hair.top, hair.bangs, hair.back, outfit];
        if (backFacing) {
          assert.equal(countEmeraldEyePixels(composed, rig.profile, coverLayers), 0, `${rig.id} ${direction} frame ${f + 1}: back view has zero emerald eye pixels`);
          assert.equal(countEmeraldEyePixels(base, rig.profile), 0, `${rig.id} ${direction} frame ${f + 1}: back view base has zero emerald eye pixels`);
        } else if (rig.usesEmeraldEyes) {
          const baseEmerald = countEmeraldEyePixels(base, rig.profile);
          const composedEmerald = countEmeraldEyePixels(composed, rig.profile);
          const uncoveredEmerald = countEmeraldEyePixels(composed, rig.profile, coverLayers);
          assert.ok(baseEmerald > 0, `${rig.id} ${direction} frame ${f + 1}: base face preserves emerald eyes (base=${baseEmerald})`);
          assert.ok(
            composedEmerald > 0,
            `${rig.id} ${direction} frame ${f + 1}: composed face preserves emerald eyes (base=${baseEmerald} composed=${composedEmerald} uncovered=${uncoveredEmerald})`,
          );
        } else {
          assert.ok(countDarkEyePixels(base, rig.profile).length > 0, `${rig.id} ${direction} frame ${f + 1}: base face preserves dark eyes`);
          assert.ok(countFaceSkinPixels(composed, rig.profile) > 0, `${rig.id} ${direction} frame ${f + 1}: composed face preserves skin`);
        }
        const hairSkin = countHairBaseSkinPixels([hair.top, hair.bangs, hair.back], view.strip);
        assert.equal(
          hairSkin,
          0,
          `${rig.id} ${direction} frame ${f + 1}: hair layers copied ${hairSkin} base-skin pixels`,
        );
        let sealed = 0;
        let preservedForeheadSkin = 0;
        const localHeadDy = Math.round(view.sockets[f]!.sockets.head_top!.y - referenceHeadTopY(rig.profile));
        const scanY0 = Math.max(0, head.y0 + localHeadDy);
        const scanY1 = Math.min(cell, head.y1 + 1 + localHeadDy);
        for (let y = scanY0; y < scanY1; y += 1) {
          for (let x = head.x0; x <= head.x1; x += 1) {
            const p = (y * cell + x) * 4;
            if (base.rgba[p + 3]! < 128) continue;
            const baseKey = (base.rgba[p]! << 16) | (base.rgba[p + 1]! << 8) | base.rgba[p + 2]!;
            const baseSkin = skinColors.has(baseKey);
            const baseOutline = outlineColors.has(baseKey);
            if (!baseSkin && !baseOutline) continue;
            const composedKey = (composed.rgba[p]! << 16) | (composed.rgba[p + 1]! << 8) | composed.rgba[p + 2]!;
            const hairCovered = hair.top.rgba[p + 3]! >= 128
              || hair.bangs.rgba[p + 3]! >= 128
              || hair.back.rgba[p + 3]! >= 128;
            if (backFacing || alignedHair.rgba[p + 3]! < 128) {
              // (a) back bare scalp (opaque or transparent alignedHair) and (b) front
              // transparent bald protrusion must both be sealed from real hair.
              if (hairCovered && composed.rgba[p + 3]! >= 128 && !skinColors.has(composedKey) && !outlineColors.has(composedKey)) {
                sealed += 1;
              }
            } else if (!backFacing && baseSkin
              && composed.rgba[p + 3]! >= 128
              && composedKey === baseKey
              && !hairCovered) {
              // (c): opaque diff<=24 forehead skin stays in composed output, never in hair layers.
              preservedForeheadSkin += 1;
            }
          }
        }
        directionSealed += sealed;
        directionPreservedForehead += preservedForeheadSkin;
        if (!backFacing) {
          assert.ok(countFaceSkinPixels(composed, rig.profile) > 0, `${rig.id} ${direction} frame ${f + 1}: face skin remains visible`);
        }
      }
      assert.ok(
        directionSealed > 0,
        `${rig.id} ${direction}: expected real hair to seal bare scalp${backFacing ? ' (a)' : ' / transparent protrusion (b)'}`,
      );
      if (!backFacing) {
        assert.ok(
          directionPreservedForehead > 0,
          `${rig.id} ${direction}: expected opaque forehead skin preserved and not copied into hair (c)`,
        );
      }
    }
  }
});

const SHIPPED_RIGS = [
  {
    id: 'cozy_48_pilot',
    viewer: 'cozy48-pilot-data.json',
    outfit: 'cozy_tunic',
    layers: 101,
    weapons: ['cozy_blade'],
    hats: ['cozy_hat'],
    hatOffsets: { cozy_hat: { x: 0, y: 0 } },
    backFacing: ['N'],
  },
  {
    id: 'cozy_48_iso8',
    viewer: 'cozy48-iso8-data.json',
    outfit: 'cozy_tunic',
    layers: 167,
    weapons: ['cozy_blade'],
    hats: ['cozy_hat'],
    hatOffsets: { cozy_hat: { x: 0, y: 4 } },
    backFacing: ['NE', 'N', 'NW'],
  },
  {
    id: 'studio_64_pilot',
    viewer: 'studio64-pilot-data.json',
    outfit: 'xianxia_robe',
    layers: 101,
    weapons: ['jade_sword'],
    hats: ['jade_crown'],
    hatOffsets: { jade_crown: { x: 0, y: 0 } },
    backFacing: ['N'],
  },
  {
    id: 'studio_64_iso8',
    viewer: 'studio64-iso8-data.json',
    outfit: 'xianxia_robe',
    layers: 167,
    weapons: ['jade_sword'],
    hats: ['jade_crown'],
    hatOffsets: { jade_crown: { x: 0, y: 1 } },
    backFacing: ['NE', 'N', 'NW'],
  },
] as const;

function sliceSerializedFrame(strip: RgbaSprite, cell: number, frame: number): RgbaSprite {
  const rgba = new Uint8Array(cell * cell * 4);
  for (let y = 0; y < cell; y += 1) {
    const start = (y * strip.width + frame * cell) * 4;
    rgba.set(strip.rgba.subarray(start, start + cell * 4), y * cell * 4);
  }
  return { width: cell, height: cell, rgba };
}

function collectShippedSprites(value: unknown): SerializedIndexedSprite[] {
  const out: SerializedIndexedSprite[] = [];
  const visit = (node: unknown): void => {
    if (node === null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    const object = node as Record<string, unknown>;
    if (typeof object.indices === 'string') out.push(object as unknown as SerializedIndexedSprite);
    else Object.values(object).forEach(visit);
  };
  visit(value);
  return out;
}

test('shipped multi-direction rigs expose zero back crown pixels, zero introduced front crown pixels, zero copied hair skin, keep back views eye-less, mirrors exact, and gear contracts unchanged', async (t) => {
  for (const spec of SHIPPED_RIGS) {
    await t.test(spec.id, async () => {
      const rigPath = join(REPO_ROOT, `packages/workspace/rigs/${spec.id}/rig.json`);
      const viewerPath = join(REPO_ROOT, `packages/viewer/assets/${spec.viewer}`);
      const [rigText, viewerBytes] = await Promise.all([readFile(rigPath, 'utf8'), readFile(viewerPath)]);
      assert.equal(rigText, JSON.stringify(JSON.parse(rigText)), `${spec.id} compact JSON`);
      assert.equal(Buffer.compare(Buffer.from(rigText), viewerBytes), 0, `${spec.id} Viewer data byte-identical`);
      const bundle = JSON.parse(rigText) as RigCharacterBundle;
      const profile = getRigProfile(bundle.profile);
      const cell = profile.cell;
      const action = bundle.actions.walk as Extract<SerializedAction, { directions: Record<string, SerializedActionDirection> }>;
      assert.ok(action?.directions, `${spec.id} walk directions`);

      // Compact rle-b64/1 payloads and declared layer count.
      const sprites = collectShippedSprites(bundle);
      assert.equal(sprites.length, spec.layers, `${spec.id} layer count`);
      for (const sprite of sprites) {
        assert.equal(sprite.codec, 'rle-b64/1', `${spec.id} sprite codec`);
        assert.equal(decodeSpriteIndices(sprite).byteLength, sprite.width * sprite.height, `${spec.id} sprite decode size`);
      }

      // Gear / hat / outfit contracts.
      assert.deepEqual(Object.keys(bundle.weapons), [...spec.weapons], `${spec.id} weapons`);
      assert.deepEqual(Object.keys(bundle.hats), [...spec.hats], `${spec.id} hats`);
      for (const hatId of spec.hats) {
        assert.deepEqual(
          bundle.hats[hatId]!.offset,
          (spec.hatOffsets as Record<string, { x: number; y: number }>)[hatId],
          `${spec.id} ${hatId} offset unchanged`,
        );
        assert.equal(bundle.hats[hatId]!.mount, 'headwear', `${spec.id} ${hatId} mount`);
        assert.equal(bundle.hats[hatId]!.socket, 'head_top', `${spec.id} ${hatId} socket`);
        assert.equal(bundle.hats[hatId]!.rotateWithSocket, false, `${spec.id} ${hatId} rotation`);
      }
      for (const weaponId of spec.weapons) {
        assert.equal(bundle.weapons[weaponId]!.mount, 'weapon_grip', `${spec.id} ${weaponId} mount`);
        assert.equal(bundle.weapons[weaponId]!.socket, 'weapon_float', `${spec.id} ${weaponId} socket`);
        assert.deepEqual(bundle.weapons[weaponId]!.offset, { x: 0, y: 0 }, `${spec.id} ${weaponId} offset`);
      }
      assert.deepEqual(Object.keys(bundle.outfits), [spec.outfit], `${spec.id} outfit catalog`);
      assert.equal(bundle.defaultOutfit, spec.outfit, `${spec.id} default outfit`);
      assert.deepEqual(bundle.viewport, {
        width: profile.viewport.width,
        height: profile.viewport.height,
        baseOffsetY: profile.viewport.baseOffsetY,
      }, `${spec.id} viewport unchanged`);

      const renderCanonicalFrame = (view: SerializedActionDirection, frame: number) => {
        const base = sliceSerializedFrame(
          renderSerialized(view.strip, 'original'), cell, frame,
        );
        const hairFrame = view.hairLayers!.frames[frame]!;
        const hair = {
          bangs: renderHairLayer(hairFrame.hair_bangs, view.hairLayers!, 'original'),
          back: renderHairLayer(hairFrame.hair_back, view.hairLayers!, 'original'),
          top: renderHairLayer(hairFrame.hair_top, view.hairLayers!, 'original'),
        };
        const outfitSet = view.outfits![spec.outfit]!;
        const outfit = renderOutfitLayer(outfitSet.frames[frame]!, outfitSet, 'original');
        const composed = composeRigFrame({
          base,
          outfit,
          hair,
          ...(view.zOrder === undefined ? {} : { zOrder: view.zOrder }),
        });
        return { base, hair, outfit, composed };
      };

      // Zero bare-skull crown exposure and eye checks on every stored canonical view/frame.
      for (const direction of profile.directions.canonical) {
        const view = action.directions[direction]!;
        assert.equal(view.sockets.length, 8, `${spec.id} ${direction} frame count`);
        const backFacing = (spec.backFacing as readonly string[]).includes(direction);
        for (let f = 0; f < view.sockets.length; f += 1) {
          const { base, hair, outfit, composed } = renderCanonicalFrame(view, f);
          // Front bundles do not retain raw alignedHair; the raw-aware helper enforces
          // the exact alignedHair-transparent definition, while this artifact check
          // rejects any base-palette crown color introduced over base and any hair-skin copy.
          const exposure = measureCrownExposure(
            composed, view.strip, base, profile, direction, view.sockets[f]!.sockets.head_top!.y,
          );
          assert.equal(
            exposure.skin,
            0,
            `${spec.id} ${direction} frame ${f + 1}: exposed bare-skull crown skin=${exposure.skin}`,
          );
          assert.equal(
            exposure.outline,
            0,
            `${spec.id} ${direction} frame ${f + 1}: exposed bare-skull crown outline=${exposure.outline}`,
          );
          const hairSkin = countHairBaseSkinPixels([hair.top, hair.bangs, hair.back], view.strip);
          assert.equal(
            hairSkin,
            0,
            `${spec.id} ${direction} frame ${f + 1}: hair layers copied ${hairSkin} base-skin pixels`,
          );
          const broughtOutline = (() => {
            const { outline: outlineColors } = basePaletteColorSets(view.strip);
            let count = 0;
            for (const layer of [hair.top, hair.bangs, hair.back]) {
              for (let p = 0; p < layer.rgba.length; p += 4) {
                if (layer.rgba[p + 3]! < 128) continue;
                const key = (layer.rgba[p]! << 16) | (layer.rgba[p + 1]! << 8) | layer.rgba[p + 2]!;
                if (outlineColors.has(key)) count += 1;
              }
            }
            return count;
          })();
          assert.equal(
            broughtOutline,
            0,
            `${spec.id} ${direction} frame ${f + 1}: hair layers copied ${broughtOutline} base-outline pixels`,
          );
          const coverLayers = [hair.top, hair.bangs, hair.back, outfit];
          if (backFacing) {
            assert.equal(
              countEmeraldEyePixels(composed, profile, coverLayers),
              0,
              `${spec.id} ${direction} frame ${f + 1}: back view has zero emerald eye pixels`,
            );
            assert.deepEqual(
              countDarkEyePixels(composed, profile, coverLayers),
              [],
              `${spec.id} ${direction} frame ${f + 1}: back view has zero dark eye pixels`,
            );
            assert.equal(
              countEmeraldEyePixels(base, profile),
              0,
              `${spec.id} ${direction} frame ${f + 1}: back view base has zero emerald eye pixels`,
            );
          } else {
            assert.ok(
              countFaceSkinPixels(composed, profile) > 0,
              `${spec.id} ${direction} frame ${f + 1}: face skin remains visible`,
            );
          }
        }
      }

      // Exact mirrors: every declared mirror target resolves to its canonical source with flipX.
      for (const mirror of profile.directions.mirror) {
        const resolved = resolveActionDirection(action, profile, mirror.to);
        assert.equal(resolved.key, mirror.from, `${spec.id} ${mirror.to} source`);
        assert.equal(resolved.mirrored, mirror.flipX, `${spec.id} ${mirror.to} mirrored`);
        assert.equal(resolved.view, action.directions[mirror.from], `${spec.id} ${mirror.to} view reuse`);
        assert.equal(Object.hasOwn(action.directions, mirror.to), false, `${spec.id} ${mirror.to} derived`);
      }
    });
  }
});

test('studio_64_pilot E/W frame 8 (37..39,10) crown pixels are absent from hair_bangs and not the old skin-like relabel', async () => {
  const rigPath = join(REPO_ROOT, 'packages/workspace/rigs/studio_64_pilot/rig.json');
  const bundle = JSON.parse(await readFile(rigPath, 'utf8')) as RigCharacterBundle;
  const profile = getRigProfile(bundle.profile);
  const cell = profile.cell;
  const action = bundle.actions.walk as Extract<SerializedAction, { directions: Record<string, SerializedActionDirection> }>;
  const view = action.directions.E!;
  const frame = 7;
  const base = sliceSerializedFrame(renderSerialized(view.strip, 'original'), cell, frame);
  const hairFrame = view.hairLayers!.frames[frame]!;
  const hair = {
    bangs: renderHairLayer(hairFrame.hair_bangs, view.hairLayers!, 'original'),
    back: renderHairLayer(hairFrame.hair_back, view.hairLayers!, 'original'),
    top: renderHairLayer(hairFrame.hair_top, view.hairLayers!, 'original'),
  };
  const outfitSet = view.outfits!.xianxia_robe!;
  const outfit = renderOutfitLayer(outfitSet.frames[frame]!, outfitSet, 'original');
  const composed = composeRigFrame({
    base,
    outfit,
    hair,
    ...(view.zOrder === undefined ? {} : { zOrder: view.zOrder }),
  });

  for (const x of [37, 38, 39]) {
    const p = (10 * cell + x) * 4;
    const composedRgb = [composed.rgba[p]!, composed.rgba[p + 1]!, composed.rgba[p + 2]!] as const;
    const baseRgb = [base.rgba[p]!, base.rgba[p + 1]!, base.rgba[p + 2]!] as const;
    assert.ok(
      hair.bangs.rgba[p + 3]! < 128,
      `studio_64_pilot E frame 8 (${x},10) present in hair_bangs`,
    );
    assert.notDeepEqual(
      composedRgb,
      [247, 197, 158],
      `studio_64_pilot E frame 8 (${x},10) keeps old skin-like hair color`,
    );
    assert.deepEqual(
      composedRgb,
      baseRgb,
      `studio_64_pilot E frame 8 (${x},10) preserves base forehead skin`,
    );
  }

  // W is derived by exact flipX from E: W (24..26,10) maps back to E (37..39,10).
  const resolvedW = resolveActionDirection(action, profile, 'W');
  assert.equal(resolvedW.key, 'E', 'studio_64_pilot W resolves to stored E view');
  assert.equal(resolvedW.mirrored, true, 'studio_64_pilot W is flipX');
  assert.equal(resolvedW.view, view, 'studio_64_pilot W reuses E view');
  for (const wx of [24, 25, 26]) {
    const ex = cell - 1 - wx;
    const p = (10 * cell + ex) * 4;
    assert.ok(
      hair.bangs.rgba[p + 3]! < 128,
      `studio_64_pilot W frame 8 mirrored (${wx},10) -> E (${ex},10) present in hair_bangs`,
    );
  }
});

type AnchoredVfxRef = VfxRef & {
  anchor: NonNullable<VfxRef['anchor']>;
  offset: NonNullable<VfxRef['offset']>;
};

const SIDE_CHIBI_VFX_REFS: Record<string, AnchoredVfxRef[]> = {
  attack_sword_1: [{ vfxId: 'vfx_slash_arc', layer: 'front', triggerFrame: 1, endFrame: 2, anchor: 'hand_R', offset: { x: 12, y: 0 } }],
  attack_sword_2: [{ vfxId: 'vfx_slash_arc', layer: 'front', triggerFrame: 1, endFrame: 2, anchor: 'hand_R', offset: { x: 12, y: 0 } }],
  attack_sword_3: [{ vfxId: 'vfx_slash_after', layer: 'front', triggerFrame: 2, endFrame: 3, anchor: 'hand_R', offset: { x: 12, y: 2 } }],
  cast: [
    { vfxId: 'vfx_cast_charge', layer: 'back', triggerFrame: 0, endFrame: 1, anchor: 'weapon_float', offset: { x: -2, y: 0 } },
    { vfxId: 'vfx_cast_burst', layer: 'front', triggerFrame: 2, endFrame: 3, anchor: 'weapon_float', offset: { x: -6, y: 0 } },
  ],
  roll: [{ vfxId: 'vfx_roll_ball', layer: 'back', triggerFrame: 0, endFrame: 3, anchor: { x: 32, y: 46 }, offset: { x: 0, y: 0 } }],
  skid: [{ vfxId: 'vfx_skid_dust', layer: 'back', triggerFrame: 0, endFrame: 2, anchor: { x: 24, y: 54 }, offset: { x: 0, y: 0 } }],
  attack_bow_1: [{ vfxId: 'vfx_arrow_shot', layer: 'front', triggerFrame: 1, endFrame: 2, anchor: 'hand_L', offset: { x: 12, y: 0 } }],
  attack_bow_2: [{ vfxId: 'vfx_arrow_shot', layer: 'front', triggerFrame: 1, endFrame: 2, anchor: 'hand_L', offset: { x: 12, y: 0 } }],
  attack_dual: [{ vfxId: 'vfx_dual_cross', layer: 'front', triggerFrame: 1, endFrame: 2, anchor: 'hand_R', offset: { x: 12, y: 0 } }],
  walk_exhausted: [{ vfxId: 'vfx_exhaust_sweat', layer: 'front', triggerFrame: 1, endFrame: 3, anchor: 'head_top', offset: { x: 12, y: 10 } }],
  attack_heavy: [{ vfxId: 'vfx_heavy_smash', layer: 'front', triggerFrame: 2, endFrame: 3, anchor: 'hand_R', offset: { x: 10, y: 8 } }],
  attack_polearm: [{ vfxId: 'vfx_lance_thrust', layer: 'front', triggerFrame: 1, endFrame: 2, anchor: 'hand_R', offset: { x: 14, y: 0 } }],
  attack_unarmed: [{ vfxId: 'vfx_punch_burst', layer: 'front', triggerFrame: 1, endFrame: 2, anchor: 'hand_R', offset: { x: 12, y: 0 } }],
  run: [
    { vfxId: 'vfx_sprint_legs', layer: 'back', triggerFrame: 0, endFrame: 3, anchor: { x: 32, y: 52 }, offset: { x: 0, y: 0 } },
    { vfxId: 'vfx_sprint_wind', layer: 'back', triggerFrame: 0, endFrame: 3, anchor: 'back', offset: { x: -12, y: 0 } },
  ],
  attack_lantern_swing: [{ vfxId: 'vfx_torch_flame_stk', layer: 'front', triggerFrame: 0, endFrame: 3, anchor: 'hand_R', offset: { x: 10, y: -2 } }],
  attack_rapier_thrust: [
    { vfxId: 'vfx_silver_rapier_thrust', layer: 'front', triggerFrame: 1, endFrame: 2, anchor: 'hand_R', offset: { x: 14, y: 0 } },
    { vfxId: 'vfx_silver_reabsorb', layer: 'front', triggerFrame: 3, endFrame: 3, anchor: 'hand_R', offset: { x: 6, y: 0 } },
  ],
  attack_scythe_cleave: [{ vfxId: 'vfx_silver_scythe_cleave', layer: 'front', triggerFrame: 1, endFrame: 3, anchor: 'hand_R', offset: { x: 12, y: 4 } }],
  attack_whip_arc: [{ vfxId: 'vfx_silver_whip_arc', layer: 'front', triggerFrame: 1, endFrame: 3, anchor: 'hand_R', offset: { x: 12, y: 2 } }],
  attack_staff: [{ vfxId: 'vfx_cast_burst', layer: 'front', triggerFrame: 2, endFrame: 3, anchor: 'hand_R', offset: { x: 12, y: 0 } }],
};

const SIDE_CHIBI_ACTION_SHA256: Record<string, string> = {
  attack: '67b216ba894b60fa388c18ad0e08aab5a28b7edc2f55b599b4be9a6057d8d84f',
  attack_bow: '662ec31ab12f56ead4ae963ce6170f4690eb82b498d6760783b9ac5eaa8fb1eb',
  attack_bow_1: 'acc42007fe296ee0466b9d9fe59de5eb5a18c018a9489465a1f1379af7075cf5',
  attack_bow_2: '1df16bbbbac1fb5dc3d3540c38d18bfac7eca3efd09d9a8864f889fa28e9185c',
  attack_bow_3: 'b33035447a146c4fb9298b23e62363d202dcc7557800a53258f6d96941693478',
  attack_dual: '84b7f745cd8e37e456c27de0a5adec0629c0ee9b09cb1c32864563c05ae079fc',
  attack_heavy: '1c2de67c159d6267be39554c7b98d55e2275b98621f3f1ab454b2e041912bc44',
  attack_heavy_1: 'ec9395641b0b9dd8f454e298a6367e756854e79ab440802237bf577fb890cf23',
  attack_heavy_2: '2a33fa3d8a517a2d93869d234b699f21b7ab38e0663f7ffd619e628fc349a2a3',
  attack_heavy_spin: 'a8d1e03944f66debfbb07136018d3e187ccb28be9dc46b20fefd0eabc2fb72a6',
  attack_lantern_swing: '04ad748a98981ba50565a0a5057633e1e7ceac0a8a3e7a102742d9f62d419ac1',
  attack_polearm: '08f7511188adbdaf79bfa9f12e8f8cca60af2cdbfe522686d3d095290b93beff',
  attack_rapier_thrust: 'e3dc84ce9da52ddad53ce72997d1b01f6fc5d938677b1344bc7fb9b1e1ea35f2',
  attack_scythe_cleave: '73a57695f5403d977ffccc8f12434fdddc1cc0457291db41c808030c7616b7ca',
  attack_staff: '2059b74cc0f9c5b9023a504e6cd3af9f5810c8032a61cfc7e5ecd0bdbeb3994c',
  attack_sword_1: '4c8e3940fb87f0e8e0f06c28069c985e4866f823162a29cfc9e9ebf4b0734128',
  attack_sword_2: 'ae9d1ad4773e48f863ef278f3f40c4a09e7dbe2052cf5868f1ea96a47b3099cd',
  attack_sword_3: 'aeddab373236e219e7b8724b7358d7b9616b13eb5e5c9b12d69c920fff1bcf6e',
  attack_unarmed: '03a13c435271cbbdbcdc73e14857d264f5af5c6276a03c8d3799c867949e835c',
  attack_whip_arc: 'c0d26cb85dd7bbd267abe3e377d8fac1f980022ab84296c2722f3bc92f7d8b84',
  cast: '4d017786c45e8d1979073f4adfac6d87d617ac89cdae3cec961b921d7eb887a6',
  death: 'f343f7616759eec1b8f49a528a99c6213311803ee346ed2ab5b3ccce41887227',
  fall: 'a20a736857249e5092b3957d74d4bd1730b68a7d121bfb02fb824a03b85407aa',
  guard: 'c45081225c4c728fb1023a08577b6b630336b46c9f610702ddb9afa68c99cf86',
  hit: 'ad526d4e0d52107f2498a4a47d209f78e26b93d1e65ec04199ea5d48422f473e',
  idle: '6b901d98db8564032876cc9ed18f284d4864834e95edba3a14c07b1064297102',
  jump: 'c1a15ca9de54538504366e94a98c24672221acc76186168a741c1172129d23e4',
  parry_recoil: 'c7869d83c439d08b3958c0fd5ce8adcda14aedcef9e23f64298472ce3222dcb1',
  roll: 'c6899506d617fc31f4633f37cec435165636c2b555631aa7194c44deab921500',
  run: 'c563198669b7147de43b6ffb73c75da9337114198178ef6abd05e941da26210b',
  skid: 'efb56205a1f4c8571bc3f7cd03dbbbb6deee0619a713b79fbe762196dec8a361',
  walk: 'cb1a1b6b767e49a17dd1d21be78327dc61648929520393a3e5740aa1623d662f',
  walk_exhausted: 'e69c242e7eb6ccab11a97fc99e762934983fe9d5213f9cb8dc22f17b9bda05ae',
};

const SIDE_CHIBI_ACTION_PIXEL_SHA256: Record<string, string> = {
  attack: '0fe3951eaa2239c8514f9f6f8f5f180bb18712b9e46d716349e0e0ccd37382ba',
  attack_bow: 'd696745cf36a6309cd50ab814406eb977aac02281d5d6655aa0875d800773bf9',
  attack_bow_1: '86c485216327bbafe93c43e5cd4f20f47b87f5149b365d1b25a9b6b930450fc0',
  attack_bow_2: '0b8ed2906545d61f33526148b543d56d33e36766e058e93e60ccc11411418283',
  attack_bow_3: 'db5d564ba8fd8ebbd80927ee7b71fbf5dc9648233ba8f687aeb18856dd8078ee',
  attack_dual: 'fc7fa87b858bdf7fe4196cf94e00c7d3b54395fcd58ad9df50734ed028bb67ea',
  attack_heavy: '81f6053822780a4b6550e8b18cbd3f784efa82b62c07ac775b2a3df9adff2dea',
  attack_heavy_1: '0f4011051cb6d3029074fa2990878d629e79aa64126f4a6176fbb8e918e2c8a9',
  attack_heavy_2: 'fc84fa61727aabdcca8a3ff23b8b94b41cab7d5c46eac545a6ae53b19b566518',
  attack_heavy_spin: '860c32cc5442ac21f0f9edf3bcb21c77f8d949ea7aedfcb2ff2d3516b4ba071c',
  attack_lantern_swing: '3653591da97a0a8d71ed044c2f9a13db1179f2d3fe2e70acd844f46ad376ee86',
  attack_polearm: '2853e0dfc99a5c94253aa17ecc1fa983631fb044cd5a19df1f6b5e1bdbf18e56',
  attack_rapier_thrust: '6467a2209eab33f7b1f9a9aef172d45ceb4232128a95e5fdd447ae7567acfcb8',
  attack_scythe_cleave: '40e12423b2426f3e8a2c3b6f7f3fd146ff4d32b41de9eca3a7c409c97cd3a799',
  attack_staff: '06b054b8589151ad3caf691bb6d25d248b178e3b148eb293eed1f4ddedc21082',
  attack_sword_1: '29faca5c3b419cfcb67db25d5b8da7e885c7879f428bc55b66f789841892268b',
  attack_sword_2: '3af29917070b1a019ccd9cc48dc50e39cc293bfa281b237d9e9bcbd32796ae28',
  attack_sword_3: '321e4283e6efe5a90b4f57a65878c277225beceffdd1c36f5e49ef7ebe45a0ff',
  attack_unarmed: 'e116739940b902ab342d6d9c060ee0e289c3fdf197c03f424717d9b6b34adae2',
  attack_whip_arc: 'c51655bab4f66c79b988b7d00841ded512d66994f7ff119efccb06beea18374a',
  cast: 'cdcc18426e31f3231449f9291a984fd2407cc2ed58d4a030d2a8bf39860d7008',
  death: 'fded7d71a1c4821d3b3c73af11ae693db0d41eeda8302916a27263acadef778f',
  fall: '0f329dc481338ff5f357455171ee3bbce857aa166a70b841ab01929dcb8abb9d',
  guard: '890722204ca5a0aae27e242905b65966eaa95e336328a17eb50aabfbd2478122',
  hit: '7be4e34d3680a4594104d2307b305aa951aaf8e67c4349a19a594933eb4641c4',
  idle: '7ee5506cef53d497b97aa0f6b36782cb39d02e25af8a5d389db69e49b87b812f',
  jump: '0adc30043ebb9094f9b71d78ac687cdaf9b6cd33db79035760e031f8d9e9f15b',
  parry_recoil: 'fa828983a05def7825ec44d44e8afb5b12207832dbce5416535e1e17a54942cc',
  roll: 'bcd3a280848406409161fc61f37f54ff77d855e3eea838df0303cecc962694ae',
  run: 'f5926f0110851179df82bbd6c71d8ce9bec86d1cb16426f2d874f54b8b4ee3ef',
  skid: '3f64c530f6cb26cc37db9908ba9a9fdf0c678522a8253228697552851bbc0694',
  walk: '304f496d1e9625b5fc05bd90f16169b1c33f9c99155fb59dc919fa3681be471e',
  walk_exhausted: '2e92638a985c6789f6086951e04fd0127f985e0880b9d6f0b19bb4759d3b3c4c',
};

const SIDE_CHIBI_RIG_NON_TAXONOMY_SHA256 = '72254d92f6b709506e9a505c8960568e08e21e017c7a5a717f00c0a6746546b1';
const SIDE_CHIBI_ALL_PIXEL_SHA256 = 'ec75f8f0e6d5a9b2ff9c75a7411cac59f5fbf9ab67fd8b2cc2d2dd3aa5407c24';
const SIDE_CHIBI_NON_WEAPON_PIXEL_SHA256 = '2814ef2e191c40ae8005a56924c29b53c6eda3de994b13402dddcbc317b644c6';
const SIDE_CHIBI_EXISTING_WEAPON_PIXEL_SHA256 = 'c24a30027f92065642201f2d6d1ad701c276af7014714bb3c60dfcd7308c6391';

interface SideChibiActionSpec {
  frames: unknown[];
  taxonomy?: { vfxRefs?: AnchoredVfxRef[] };
}

const sha256 = (value: unknown): string => createHash('sha256')
  .update(typeof value === 'string' ? value : JSON.stringify(value))
  .digest('hex');

function withoutTaxonomy(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutTaxonomy);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => key !== 'taxonomy')
    .map(([key, child]) => [key, withoutTaxonomy(child)]));
}

function withoutRequirements(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutRequirements);
  if (value === null || typeof value !== 'object') return value;
  const result: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (key === 'requirements') continue;
    const next = withoutRequirements(child);
    if (next !== undefined) result[key] = next;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

function collectIndices(value: unknown, path: string, out: Array<[string, string]> = []): Array<[string, string]> {
  if (Array.isArray(value)) {
    value.forEach((child, index) => collectIndices(child, `${path}[${index}]`, out));
    return out;
  }
  if (value === null || typeof value !== 'object') return out;
  for (const [key, child] of Object.entries(value)) {
    if (key === 'indices' && typeof child === 'string') out.push([`${path}.${key}`, child]);
    else collectIndices(child, `${path}.${key}`, out);
  }
  return out;
}

async function loadSideChibiActions(): Promise<Record<string, SideChibiActionSpec>> {
  const ids = Object.keys(SIDE_CHIBI_ACTION_SHA256);
  return Object.fromEntries(await Promise.all(ids.map(async (id) => [
    id,
    JSON.parse(await readFile(join(REPO_ROOT, `packages/workspace/actions/side_chibi_64/${id}.json`), 'utf8')) as SideChibiActionSpec,
  ])));
}

test('side-chibi VFX taxonomy binds nineteen rig actions and resolves every shipped asset at runtime', async () => {
  const [rig, bank, specs] = await Promise.all([
    readFile(join(REPO_ROOT, 'packages/workspace/rigs/side_chibi_64_mvp/rig.json'), 'utf8')
      .then((text) => JSON.parse(text) as RigCharacterBundle),
    readFile(join(REPO_ROOT, 'packages/viewer/assets/vfx-bank.json'), 'utf8')
      .then((text) => JSON.parse(text) as VfxBank),
    loadSideChibiActions(),
  ]);
  const boundIds = Object.keys(rig.actions).filter((id) => (rig.actions[id]!.taxonomy?.vfxRefs?.length ?? 0) > 0);
  assert.ok(boundIds.length >= 16, 'at least sixteen side-chibi actions must bind VFX');
  assert.equal(boundIds.length, 19);
  assert.deepEqual([...boundIds].sort(), Object.keys(SIDE_CHIBI_VFX_REFS).sort());
  const boundSpecIds = Object.keys(specs).filter((id) => (specs[id]!.taxonomy?.vfxRefs?.length ?? 0) > 0);
  assert.equal(boundSpecIds.length, 19);
  assert.deepEqual([...boundSpecIds].sort(), Object.keys(SIDE_CHIBI_VFX_REFS).sort());
  for (const id of Object.keys(specs)) {
    assert.deepEqual(withoutRequirements(rig.actions[id]!.taxonomy), specs[id]!.taxonomy, `${id} source/compiled taxonomy parity`);
  }

  const usedIds = new Set<string>();
  for (const [id, refs] of Object.entries(SIDE_CHIBI_VFX_REFS)) {
    const spec = specs[id]!;
    const rigTaxonomy = rig.actions[id]!.taxonomy;
    assert.deepEqual(spec.taxonomy?.vfxRefs, refs, `${id} action VFX refs`);
    assert.deepEqual(withoutRequirements(rigTaxonomy), spec.taxonomy, `${id} rig/action taxonomy parity`);
    for (const ref of refs) {
      usedIds.add(ref.vfxId);
      assert.ok(Object.hasOwn(ref, 'anchor'), `${id} ${ref.vfxId} anchor`);
      assert.ok(Object.hasOwn(ref, 'offset'), `${id} ${ref.vfxId} offset`);
      assert.ok(Object.hasOwn(bank.assets, ref.vfxId), `${id} resolves ${ref.vfxId}`);
      assert.ok(Number.isInteger(ref.triggerFrame) && ref.triggerFrame >= 0, `${id} triggerFrame`);
      assert.ok(ref.endFrame !== undefined && Number.isInteger(ref.endFrame), `${id} endFrame`);
      assert.ok(ref.endFrame! >= ref.triggerFrame && ref.endFrame! < spec.frames.length, `${id} frame range`);
      for (const frame of new Set([ref.triggerFrame, ref.endFrame!])) {
        const resolved = resolveActiveVfx(bank, id, frame, 'R', [ref]);
        assert.equal(resolved.length, 1, `${id} ${ref.vfxId} frame ${frame}`);
        assert.equal(resolved[0]!.asset.id, ref.vfxId);
        assert.equal(resolved[0]!.layer, ref.layer);
        assert.deepEqual(resolved[0]!.anchor, ref.anchor, `${id} ${ref.vfxId} anchor parity`);
        assert.deepEqual(resolved[0]!.offset, ref.offset, `${id} ${ref.vfxId} offset parity`);
      }
    }
  }
  assert.deepEqual([...usedIds].sort(), Object.keys(bank.assets).sort(), 'all shipped VFX assets are used');
});

test('side-chibi VFX metadata preserves every action field and indexed pixel payload baseline', async () => {
  const [rig, specs] = await Promise.all([
    readFile(join(REPO_ROOT, 'packages/workspace/rigs/side_chibi_64_mvp/rig.json'), 'utf8')
      .then((text) => JSON.parse(text) as RigCharacterBundle),
    loadSideChibiActions(),
  ]);
  const ids = Object.keys(SIDE_CHIBI_ACTION_SHA256);
  assert.deepEqual(Object.keys(rig.actions).sort(), ids);
  assert.deepEqual(Object.keys(specs).sort(), ids);
  for (const id of ids) {
    assert.equal(sha256(withoutTaxonomy(specs[id])), SIDE_CHIBI_ACTION_SHA256[id], `${id} non-taxonomy fields`);
    const payloads = collectIndices(rig.actions[id], `actions.${id}`);
    assert.equal(payloads.length, 21, `${id} indexed payload count`);
    assert.equal(sha256(payloads), SIDE_CHIBI_ACTION_PIXEL_SHA256[id], `${id} pixel payloads`);
  }
  const allPayloads = collectIndices(rig, 'rig');
  assert.equal(allPayloads.length, 704, 'all side-chibi indexed payloads');
  assert.equal(sha256(allPayloads), SIDE_CHIBI_ALL_PIXEL_SHA256, 'all side-chibi pixel payloads');
  const allSprites = collectShippedSprites(rig);
  const weaponSprites = new Set(Object.values(rig.weapons).map((gear) => gear.sprite));
  const nonWeaponSprites = allSprites.filter((sprite) => !weaponSprites.has(sprite));
  assert.equal(nonWeaponSprites.length, 693, 'preserved non-weapon indexed payloads');
  assert.equal(sha256(nonWeaponSprites), SIDE_CHIBI_NON_WEAPON_PIXEL_SHA256, 'preserved non-weapon pixel payloads');
  assert.equal(
    sha256([rig.weapons.iron_sword!.sprite, rig.weapons.crystal_staff!.sprite]),
    SIDE_CHIBI_EXISTING_WEAPON_PIXEL_SHA256,
    'preserved existing weapon pixel payloads',
  );
  assert.equal(sha256(withoutTaxonomy(rig)), SIDE_CHIBI_RIG_NON_TAXONOMY_SHA256, 'rig non-taxonomy fields');
});

test('side-chibi VFX metadata keeps compact rle-b64/1 rig and Viewer bytes identical', async () => {
  const [rigPath, viewerPath] = [
    join(REPO_ROOT, 'packages/workspace/rigs/side_chibi_64_mvp/rig.json'),
    join(REPO_ROOT, 'packages/viewer/assets/mvp-data.json'),
  ];
  const [rigText, viewerBytes] = await Promise.all([readFile(rigPath, 'utf8'), readFile(viewerPath)]);
  const rig = JSON.parse(rigText) as RigCharacterBundle;
  assert.equal(rigText, JSON.stringify(rig), 'compact rig JSON');
  assert.equal(Buffer.compare(Buffer.from(rigText), viewerBytes), 0, 'Viewer byte parity');
  const sprites = collectShippedSprites(rig);
  assert.equal(sprites.length, 704);
  for (const sprite of sprites) assert.equal(sprite.codec, 'rle-b64/1');
});
