/**
 * Lossless NB3 virtual-grid pixel extractor (TypeScript port).
 * Ported from `nb3-pixel-character-craft/tools/extract_nb3_strip.py`
 * (https://github.com/cayden970207/nb3-pixel-character-craft) under the MIT License:
 *
 * MIT License
 * Copyright (c) 2026 nb3-pixel-character-craft contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
 * documentation files (the "Software"), to deal in the Software without restriction, including without limitation
 * the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software,
 * and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
 * WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
 * COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
 * OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 *
 * Zero Python / external runtime dependencies: Uint8Array math + png.ts I/O.
 */

import { decodePng, encodePng } from './png.ts';
import { HEROIC_128_2X4_SLOTS, HEROIC_256_1X2_SLOTS } from './ref-card.ts';

export type Archetype = 'chibi_24' | 'chibi_32' | 'cozy_48' | 'studio_64' | 'heroic_128' | 'heroic_256' | 'side_chibi_64' | 'quad_pet_64';
export type ExtractLayout = 'auto' | '1x2' | '1x4' | '2x4';
export interface RgbaImage { width: number; height: number; rgba: Uint8Array; }
export interface GridRgb { width: number; height: number; rgb: Uint8Array; }
export interface GridConfig1x2 { cell: number; foot_y: number; grid: readonly [number, number]; centers: readonly [number, number]; base_y: number; x_bounds: readonly [number, number, number]; }
export interface GridConfig1x4 { cell: number; foot_y: number; grid: readonly [number, number]; centers: readonly number[]; base_y: number; }
export interface GridConfig2x4 { cell: number; foot_y: number; grid: readonly [number, number]; centers: readonly number[]; row_base_y: readonly number[]; x_bounds: readonly number[]; y_bounds: readonly number[]; }

/** 1x2 4:3 fine-pixel virtual-grid layouts. */
export const ARCH_GRID_1X2: Record<'heroic_256', GridConfig1x2> = {
  heroic_256: {
    cell: 256,
    foot_y: 220,
    grid: HEROIC_256_1X2_SLOTS.grid,
    centers: HEROIC_256_1X2_SLOTS.centers,
    base_y: HEROIC_256_1X2_SLOTS.baseY,
    x_bounds: HEROIC_256_1X2_SLOTS.xBounds,
  },
};

/** 1x4 16:9 virtual-grid layouts (nb3 ARCH_GRID + chibi_24 + heroic_256). */
export const ARCH_GRID: Record<Archetype, GridConfig1x4> = {
  chibi_24: { cell: 24, foot_y: 20, grid: [72, 40], centers: [10, 27, 44, 61], base_y: 34 },
  chibi_32: { cell: 32, foot_y: 27, grid: [96, 54], centers: [13, 36, 59, 82], base_y: 46 },
  cozy_48: { cell: 48, foot_y: 40, grid: [128, 72], centers: [17, 48, 79, 110], base_y: 58 },
  studio_64: { cell: 64, foot_y: 58, grid: [160, 90], centers: [20, 60, 100, 140], base_y: 75 },
  heroic_128: { cell: 128, foot_y: 110, grid: [256, 144], centers: [33, 96, 160, 223], base_y: 127 },
  heroic_256: { cell: 256, foot_y: 220, grid: [512, 288], centers: [66, 192, 320, 446], base_y: 254 },
  side_chibi_64: { cell: 64, foot_y: 59, grid: [192, 108], centers: [24, 72, 120, 168], base_y: 92 },
  quad_pet_64: { cell: 64, foot_y: 51, grid: [200, 150], centers: [25, 75, 125, 175], base_y: 62 },
};

/** 2x4 4:3 single-shot virtual-grid layouts (nb3 ARCH_GRID_2X4 + chibi_24 + heroic_128). */
export const ARCH_GRID_2X4: Record<'chibi_24' | 'chibi_32' | 'cozy_48' | 'studio_64' | 'heroic_128' | 'quad_pet_64', GridConfig2x4> = {
  chibi_24: { cell: 24, foot_y: 20, grid: [78, 58], centers: [10, 29, 48, 67], row_base_y: [25, 54], x_bounds: [0, 20, 39, 58, 78], y_bounds: [0, 29, 58] },
  chibi_32: { cell: 32, foot_y: 27, grid: [104, 78], centers: [14, 39, 64, 89], row_base_y: [35, 73], x_bounds: [0, 26, 52, 78, 104], y_bounds: [0, 39, 78] },
  cozy_48: { cell: 48, foot_y: 40, grid: [140, 105], centers: [18, 53, 88, 123], row_base_y: [48, 100], x_bounds: [0, 35, 70, 105, 140], y_bounds: [0, 52, 105] },
  studio_64: { cell: 64, foot_y: 58, grid: [180, 135], centers: [23, 68, 113, 158], row_base_y: [60, 127], x_bounds: [0, 45, 90, 135, 180], y_bounds: [0, 67, 135] },
  heroic_128: {
    cell: 128,
    foot_y: 110,
    grid: HEROIC_128_2X4_SLOTS.grid,
    centers: HEROIC_128_2X4_SLOTS.centers,
    row_base_y: HEROIC_128_2X4_SLOTS.rowBaseY,
    x_bounds: HEROIC_128_2X4_SLOTS.xBounds,
    y_bounds: HEROIC_128_2X4_SLOTS.yBounds,
  },
  quad_pet_64: { cell: 64, foot_y: 51, grid: [200, 150], centers: [25, 75, 125, 175], row_base_y: [62, 137], x_bounds: [0, 50, 100, 150, 200], y_bounds: [0, 75, 150] },
};

export interface FrameStat { frame: number; h: number; w: number; tx?: number; ty?: number; y0?: number; y1?: number; footY?: number | null; clip?: boolean; }
export interface ExtractTelemetry { archetype: Archetype; layout: '1x2' | '1x4' | '1x4-auto-pitch' | '2x4' | '2x4-quad-fixed-slot'; grid: readonly [number, number]; cell: number; leak_pct: number; var_score: number; floatingFootAlert: boolean; backgroundMode: 'alpha' | 'magenta'; lowPitchAlert: boolean; nativePitch?: readonly [number, number]; lockHead?: { neckY: number; appliedDx: number[] }; frames: FrameStat[]; }
export interface ExtractResult extends ExtractTelemetry { strip: RgbaImage; }
export interface ExtractOptions { archetype: Archetype; layout?: ExtractLayout; autoPitch?: boolean; lockHead?: boolean; headRatio?: number; preserveAirLift?: boolean; }

/** Minimum native pixel-block pitch (px per virtual pixel) before flagging lowPitchAlert. */
export const LOW_PITCH_THRESHOLD = 6.5;
/** Allowed 1px idle breathing/bob tolerance before floatingFootAlert triggers. */
export const FLOATING_FOOT_TOLERANCE_PX = 1;

const SHIFTS = [-0.45, -0.35, -0.25, -0.15, -0.05, 0.05, 0.15, 0.25, 0.35, 0.45] as const;
const HEAD_RATIO_BY_CELL: Record<number, number> = { 24: 0.5, 32: 0.5, 48: 0.52, 64: 0.36, 128: 0.3, 256: 0.3 };
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const isLowPitch = (pitchX: number, pitchY: number): boolean => Math.min(pitchX, pitchY) < LOW_PITCH_THRESHOLD;
/** 2x4 sheets whose native pixel-block pitch is within this many px of the nominal grid keep the fixed-pitch sampler. */
const NATIVE_2X4_PITCH_TOLERANCE = 0.25;
const round2 = (v: number): number => Math.round(v * 100) / 100;
const strongMagenta = (r: number, g: number, b: number): boolean => r > 155 && b > 145 && g < Math.min(r, b) - 48;
const softMagenta = (r: number, g: number, b: number): boolean => r > 135 && b > 125 && g < Math.min(r, b) - 30 && Math.abs(r - b) < 75;

/** Detects native RGBA transparency from the 1px outer border (>= 50% pixels with alpha < 16). */
export function hasTransparentBackground(img: RgbaImage): boolean {
  const { width: W, height: H, rgba } = img;
  if (W < 2 || H < 2) return false;
  let transparent = 0;
  let total = 0;
  for (let x = 0; x < W; x += 1) {
    total += 2;
    if (rgba[x * 4 + 3]! < 16) transparent += 1;
    if (rgba[((H - 1) * W + x) * 4 + 3]! < 16) transparent += 1;
  }
  for (let y = 1; y < H - 1; y += 1) {
    total += 2;
    if (rgba[(y * W) * 4 + 3]! < 16) transparent += 1;
    if (rgba[(y * W + W - 1) * 4 + 3]! < 16) transparent += 1;
  }
  return transparent * 2 >= total;
}

function median9(values: number[]): number {
  for (let i = 1; i < 9; i += 1) { const v = values[i]; let j = i - 1; while (j >= 0 && values[j] > v) { values[j + 1] = values[j]; j -= 1; } values[j + 1] = v; }
  return values[4];
}

interface SampleCfg { edge0: number; edge1: number; fracs: readonly [number, number, number]; }
const SAMPLE_1X4: SampleCfg = { edge0: 0.35, edge1: 0.65, fracs: [0.36, 0.5, 0.64] };
const SAMPLE_SLOT: SampleCfg = { edge0: 0.38, edge1: 0.62, fracs: [0.4, 0.5, 0.6] };
/** Native cells whose 3x3 core deviates more than this are re-centred inside their own block. */
const NATIVE_CORE_MAD_LIMIT = 18;
/** Re-centring radius as a fraction of the native pitch (stays within the sampled inner core). */
const NATIVE_CORE_RADIUS_FRAC = 0.1;
/** Sub-pixel search step for core re-centring as a fraction of the native pitch. */
const NATIVE_CORE_STEP_FRAC = 0.035;

interface CoreSample { mad: number; rgb: [number, number, number]; }

/** 3x3 inner-core median sample of one native cell; `mad` is the mean per-channel mean absolute deviation. */
function sampleNativeCore(img: RgbaImage, cxp: number, cyp: number, stepX: number, stepY: number): CoreSample {
  const { width: W, height: H, rgba: arr } = img;
  const fracs = SAMPLE_SLOT.fracs, samples = new Array<number>(9), med3: [number, number, number] = [0, 0, 0];
  let cellMad = 0;
  for (let ch = 0; ch < 3; ch += 1) {
    for (let j = 0; j < 9; j += 1) {
      const px = clamp(Math.round(cxp + (fracs[j % 3]! - 0.5) * stepX), 0, W - 1);
      const py = clamp(Math.round(cyp + (fracs[(j / 3) | 0]! - 0.5) * stepY), 0, H - 1);
      samples[j] = arr[(py * W + px) * 4 + ch]!;
    }
    const med = median9(samples); let mad = 0;
    for (let j = 0; j < 9; j += 1) mad += Math.abs(samples[j]! - med);
    cellMad += mad / 9; med3[ch] = med;
  }
  return { mad: cellMad / 3, rgb: med3 };
}

/**
 * Samples one native cell; when the rigid-lattice 3x3 core straddles a local edge or
 * anti-aliased transition, re-centres the sample inside the same block (±10% pitch)
 * to return the flat native pixel colour instead of a blended boundary colour.
 */
function sampleNativeCell(img: RgbaImage, cxp: number, cyp: number, stepX: number, stepY: number): CoreSample {
  const core = sampleNativeCore(img, cxp, cyp, stepX, stepY);
  if (core.mad <= NATIVE_CORE_MAD_LIMIT) return core;
  const rX = stepX * NATIVE_CORE_RADIUS_FRAC, rY = stepY * NATIVE_CORE_RADIUS_FRAC;
  const dX = Math.max(0.05, stepX * NATIVE_CORE_STEP_FRAC), dY = Math.max(0.05, stepY * NATIVE_CORE_STEP_FRAC);
  let best = core;
  for (let dv = -rY; dv <= rY + 1e-9; dv += dY) for (let du = -rX; du <= rX + 1e-9; du += dX) {
    if (du === 0 && dv === 0) continue;
    const cand = sampleNativeCore(img, cxp + du, cyp + dv, stepX, stepY);
    if (cand.mad < best.mad - 0.5) best = cand;
  }
  return best;
}

/** 10x10 sub-pixel phase search + 3x3 inner-core median sampling for one virtual-grid region. */
function sampleRegion(img: RgbaImage, sx: number, sy: number, vx0: number, vy0: number, sw: number, sh: number, cfg: SampleCfg): { grid: GridRgb; leak_pct: number; var_score: number } {
  const { rgba, width: W, height: H } = img;
  const cols = (f: number, ox: number): Int32Array => Int32Array.from({ length: sw }, (_, x) => clamp(Math.round((vx0 + x + f) * sx + ox), 0, W - 1));
  const rows = (f: number, oy: number): Int32Array => Int32Array.from({ length: sh }, (_, y) => clamp(Math.round((vy0 + y + f) * sy + oy), 0, H - 1));
  const xA = SHIFTS.map((f) => cols(cfg.edge0, f * sx)), xB = SHIFTS.map((f) => cols(cfg.edge1, f * sx));
  const yA = SHIFTS.map((f) => rows(cfg.edge0, f * sy)), yB = SHIFTS.map((f) => rows(cfg.edge1, f * sy));
  let bestScore = Infinity, bestIx = 5, bestIy = 5;
  for (let iy = 0; iy < SHIFTS.length; iy += 1) for (let ix = 0; ix < SHIFTS.length; ix += 1) {
    const ya = yA[iy], yb = yB[iy], xa = xA[ix], xb = xB[ix]; let total = 0;
    for (let y = 0; y < sh; y += 1) {
      const rowA = ya[y] * W, rowB = yb[y] * W;
      for (let x = 0; x < sw; x += 1) {
        const ia = (rowA + xa[x]) * 4, ib = (rowB + xb[x]) * 4, ic = (rowA + xb[x]) * 4, id = (rowB + xa[x]) * 4;
        total += Math.abs(rgba[ia] - rgba[ib]) + Math.abs(rgba[ia + 1] - rgba[ib + 1]) + Math.abs(rgba[ia + 2] - rgba[ib + 2]) + Math.abs(rgba[ic] - rgba[id]) + Math.abs(rgba[ic + 1] - rgba[id + 1]) + Math.abs(rgba[ic + 2] - rgba[id + 2]);
      }
    }
    const score = total / (sw * sh * 3);
    if (score < bestScore) { bestScore = score; bestIx = ix; bestIy = iy; }
  }
  const ox = SHIFTS[bestIx] * sx, oy = SHIFTS[bestIy] * sy, xs = cfg.fracs.map((fx) => cols(fx, ox)), ys = cfg.fracs.map((fy) => rows(fy, oy));
  const rgb = new Uint8Array(sw * sh * 3), samples = new Array<number>(9);
  let leakCells = 0, fgCells = 0;
  for (let y = 0; y < sh; y += 1) for (let x = 0; x < sw; x += 1) {
    let madSum = 0;
    for (let ch = 0; ch < 3; ch += 1) {
      for (let j = 0; j < 9; j += 1) samples[j] = rgba[(ys[Math.floor(j / 3)][y] * W + xs[j % 3][x]) * 4 + ch];
      const med = median9(samples); samples.sort((a, b) => a - b);
      let mad = 0; for (let j = 0; j < 9; j += 1) mad += Math.abs(samples[j] - med);
      madSum += mad / 9; rgb[(y * sw + x) * 3 + ch] = med;
    }
    const o = (y * sw + x) * 3;
    if (!strongMagenta(rgb[o], rgb[o + 1], rgb[o + 2])) { fgCells += 1; if (madSum / 3 > 18) leakCells += 1; }
  }
  return { grid: { width: sw, height: sh, rgb }, leak_pct: fgCells > 0 ? (leakCells / fgCells) * 100 : 0, var_score: bestScore };
}

/**
 * Alpha-aware 3x3 inner-core sample of one native cell.
 * When median alpha < 128, emits (0,0,0,0); otherwise computes R/G/B medians from opaque (a >= 128) pixels only.
 */
function sampleNativeCoreRgba(img: RgbaImage, cxp: number, cyp: number, stepX: number, stepY: number): { mad: number; rgba: [number, number, number, number]; hasSemiAlpha: boolean } {
  const { width: W, height: H, rgba: arr } = img;
  const fracs = SAMPLE_SLOT.fracs;
  const rawA = new Array<number>(9), sortedA = new Array<number>(9);
  const rawR = new Array<number>(9), rawG = new Array<number>(9), rawB = new Array<number>(9);
  let hasSemiAlpha = false;
  for (let j = 0; j < 9; j += 1) {
    const px = clamp(Math.round(cxp + (fracs[j % 3]! - 0.5) * stepX), 0, W - 1);
    const py = clamp(Math.round(cyp + (fracs[(j / 3) | 0]! - 0.5) * stepY), 0, H - 1);
    const o = (py * W + px) * 4;
    const a = arr[o + 3]!;
    rawR[j] = arr[o]!; rawG[j] = arr[o + 1]!; rawB[j] = arr[o + 2]!;
    rawA[j] = a; sortedA[j] = a;
    if (a >= 16 && a < 240) hasSemiAlpha = true;
  }
  const medA = median9(sortedA);
  let madA = 0;
  for (let j = 0; j < 9; j += 1) madA += Math.abs(rawA[j]! - medA);
  madA /= 9;
  if (medA < 128) return { mad: madA, rgba: [0, 0, 0, 0], hasSemiAlpha };
  const rs: number[] = [], gs: number[] = [], bs: number[] = [];
  for (let j = 0; j < 9; j += 1) {
    if (rawA[j]! >= 128) { rs.push(rawR[j]!); gs.push(rawG[j]!); bs.push(rawB[j]!); }
  }
  const med3: [number, number, number] = [Math.round(medianOf(rs)), Math.round(medianOf(gs)), Math.round(medianOf(bs))];
  let madRgb = 0;
  for (let j = 0; j < rs.length; j += 1) {
    madRgb += Math.abs(rs[j]! - med3[0]) + Math.abs(gs[j]! - med3[1]) + Math.abs(bs[j]! - med3[2]);
  }
  const mad = (madRgb / (Math.max(1, rs.length) * 3) * 3 + madA) / 4;
  return { mad, rgba: [med3[0], med3[1], med3[2], 255], hasSemiAlpha };
}

function sampleNativeCellRgba(img: RgbaImage, cxp: number, cyp: number, stepX: number, stepY: number): { mad: number; rgba: [number, number, number, number]; hasSemiAlpha: boolean } {
  const core = sampleNativeCoreRgba(img, cxp, cyp, stepX, stepY);
  if (core.mad <= NATIVE_CORE_MAD_LIMIT && !core.hasSemiAlpha) return core;
  const rX = stepX * NATIVE_CORE_RADIUS_FRAC, rY = stepY * NATIVE_CORE_RADIUS_FRAC;
  const dX = Math.max(0.05, stepX * NATIVE_CORE_STEP_FRAC), dY = Math.max(0.05, stepY * NATIVE_CORE_STEP_FRAC);
  let best = core;
  for (let dv = -rY; dv <= rY + 1e-9; dv += dY) for (let du = -rX; du <= rX + 1e-9; du += dX) {
    if (du === 0 && dv === 0) continue;
    const cand = sampleNativeCoreRgba(img, cxp + du, cyp + dv, stepX, stepY);
    if (cand.mad < best.mad - 0.5) best = cand;
  }
  return best;
}

/** Alpha-aware 10x10 sub-pixel phase search + 3x3 inner-core median sampling for one virtual-grid region. */
function sampleRegionRgba(img: RgbaImage, sx: number, sy: number, vx0: number, vy0: number, sw: number, sh: number, cfg: SampleCfg): { image: RgbaImage; leak_pct: number; var_score: number } {
  const { rgba, width: W, height: H } = img;
  const cols = (f: number, ox: number): Int32Array => Int32Array.from({ length: sw }, (_, x) => clamp(Math.round((vx0 + x + f) * sx + ox), 0, W - 1));
  const rows = (f: number, oy: number): Int32Array => Int32Array.from({ length: sh }, (_, y) => clamp(Math.round((vy0 + y + f) * sy + oy), 0, H - 1));
  const xA = SHIFTS.map((f) => cols(cfg.edge0, f * sx)), xB = SHIFTS.map((f) => cols(cfg.edge1, f * sx));
  const yA = SHIFTS.map((f) => rows(cfg.edge0, f * sy)), yB = SHIFTS.map((f) => rows(cfg.edge1, f * sy));
  let bestScore = Infinity, bestDist = Infinity, bestIx = 5, bestIy = 5;
  for (let iy = 0; iy < SHIFTS.length; iy += 1) for (let ix = 0; ix < SHIFTS.length; ix += 1) {
    const ya = yA[iy], yb = yB[iy], xa = xA[ix], xb = xB[ix]; let total = 0;
    for (let y = 0; y < sh; y += 1) {
      const rowA = ya[y] * W, rowB = yb[y] * W;
      for (let x = 0; x < sw; x += 1) {
        const ia = (rowA + xa[x]) * 4, ib = (rowB + xb[x]) * 4, ic = (rowA + xb[x]) * 4, id = (rowB + xa[x]) * 4;
        total += Math.abs(rgba[ia] - rgba[ib]) + Math.abs(rgba[ia + 1] - rgba[ib + 1]) + Math.abs(rgba[ia + 2] - rgba[ib + 2]) + Math.abs(rgba[ia + 3] - rgba[ib + 3])
          + Math.abs(rgba[ic] - rgba[id]) + Math.abs(rgba[ic + 1] - rgba[id + 1]) + Math.abs(rgba[ic + 2] - rgba[id + 2]) + Math.abs(rgba[ic + 3] - rgba[id + 3]);
      }
    }
    const score = total / (sw * sh * 4);
    const dist = Math.abs(SHIFTS[ix]!) + Math.abs(SHIFTS[iy]!);
    if (score < bestScore || (score === bestScore && dist < bestDist)) { bestScore = score; bestDist = dist; bestIx = ix; bestIy = iy; }
  }
  const ox = SHIFTS[bestIx] * sx, oy = SHIFTS[bestIy] * sy, xs = cfg.fracs.map((fx) => cols(fx, ox)), ys = cfg.fracs.map((fy) => rows(fy, oy));
  const out = new Uint8Array(sw * sh * 4);
  const rawA = new Array<number>(9), sortedA = new Array<number>(9);
  const rawR = new Array<number>(9), rawG = new Array<number>(9), rawB = new Array<number>(9);
  let leakCells = 0, fgCells = 0;
  for (let y = 0; y < sh; y += 1) for (let x = 0; x < sw; x += 1) {
    let hasSemiAlpha = false;
    for (let j = 0; j < 9; j += 1) {
      const k = (ys[Math.floor(j / 3)][y] * W + xs[j % 3][x]) * 4;
      const a = rgba[k + 3]!;
      rawR[j] = rgba[k]!; rawG[j] = rgba[k + 1]!; rawB[j] = rgba[k + 2]!;
      rawA[j] = a; sortedA[j] = a;
      if (a >= 16 && a < 240) hasSemiAlpha = true;
    }
    const medA = median9(sortedA);
    const o = (y * sw + x) * 4;
    if (medA < 128) {
      out[o] = 0; out[o + 1] = 0; out[o + 2] = 0; out[o + 3] = 0;
      continue;
    }
    const rs: number[] = [], gs: number[] = [], bs: number[] = [];
    for (let j = 0; j < 9; j += 1) {
      if (rawA[j]! >= 128) { rs.push(rawR[j]!); gs.push(rawG[j]!); bs.push(rawB[j]!); }
    }
    const medR = Math.round(medianOf(rs)), medG = Math.round(medianOf(gs)), medB = Math.round(medianOf(bs));
    let madSum = 0;
    for (let j = 0; j < rs.length; j += 1) {
      madSum += Math.abs(rs[j]! - medR) + Math.abs(gs[j]! - medG) + Math.abs(bs[j]! - medB);
    }
    const madMean = madSum / (Math.max(1, rs.length) * 3);
    out[o] = medR; out[o + 1] = medG; out[o + 2] = medB; out[o + 3] = 255;
    fgCells += 1;
    if (madMean > 18 || hasSemiAlpha) leakCells += 1;
  }
  return { image: { width: sw, height: sh, rgba: out }, leak_pct: fgCells > 0 ? (leakCells / fgCells) * 100 : 0, var_score: bestScore };
}

/** Alpha-aware 3x3 inner-core median sampling onto the whole RGBA virtual grid + telemetry. */
export function sampleVirtualGridRgba(img: RgbaImage, gw: number, gh: number): { image: RgbaImage; leak_pct: number; var_score: number } {
  return sampleRegionRgba(img, img.width / gw, img.height / gh, 0, 0, gw, gh, SAMPLE_1X4);
}

/** 3x3 inner-core median sampling onto the whole virtual grid + telemetry. */
export function sampleVirtualGrid(img: RgbaImage, gw: number, gh: number): { grid: GridRgb; leak_pct: number; var_score: number } {
  return sampleRegion(img, img.width / gw, img.height / gh, 0, 0, gw, gh, SAMPLE_1X4);
}

/** Flood-fill #FF00FF chroma-key + 1px fringe despill + enclosed strong-magenta removal. */
export function removeMagentaAndDefringe(grid: GridRgb): Uint8Array {
  const { width: gw, height: gh, rgb } = grid, n = gw * gh;
  const strong = new Uint8Array(n), soft = new Uint8Array(n), bg = new Uint8Array(n), queue = new Int32Array(n);
  for (let i = 0; i < n; i += 1) {
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
    if (strongMagenta(r, g, b)) strong[i] = 1; if (softMagenta(r, g, b)) soft[i] = 1;
  }
  let tail = 0;
  const enqueue = (i: number): void => { if (!bg[i] && (strong[i] || soft[i])) { bg[i] = 1; queue[tail++] = i; } };
  for (let x = 0; x < gw; x += 1) { enqueue(x); enqueue((gh - 1) * gw + x); }
  for (let y = 0; y < gh; y += 1) { enqueue(y * gw); enqueue(y * gw + gw - 1); }
  for (let head = 0; head < tail; head += 1) {
    const cur = queue[head], y = Math.floor(cur / gw), x = cur - y * gw;
    if (y > 0) enqueue(cur - gw); if (y < gh - 1) enqueue(cur + gw); if (x > 0) enqueue(cur - 1); if (x < gw - 1) enqueue(cur + 1);
  }
  for (let i = 0; i < n; i += 1) if (strong[i]) bg[i] = 1;
  for (let y = 0; y < gh; y += 1) for (let x = 0; x < gw; x += 1) {
    const i = y * gw + x;
    if (bg[i] || !((x > 0 && bg[i - 1]) || (x < gw - 1 && bg[i + 1]) || (y > 0 && bg[i - gw]) || (y < gh - 1 && bg[i + gw]))) continue;
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
    if (r > 105 && b > 95 && g < Math.min(r, b) - 22 && Math.abs(r - b) < 75) bg[i] = 1;
  }
  const rgba = new Uint8Array(n * 4);
  for (let y = 0; y < gh; y += 1) for (let x = 0; x < gw; x += 1) {
    const i = y * gw + x;
    const nb = (x > 0 && !bg[i - 1] ? 1 : 0) + (x < gw - 1 && !bg[i + 1] ? 1 : 0) + (y > 0 && !bg[i - gw] ? 1 : 0) + (y < gh - 1 && !bg[i + gw] ? 1 : 0);
    if (!bg[i] && nb >= 1) rgba[i * 4 + 3] = 255;
    rgba[i * 4] = rgb[i * 3]; rgba[i * 4 + 1] = rgb[i * 3 + 1]; rgba[i * 4 + 2] = rgb[i * 3 + 2];
  }
  return rgba;
}

interface Component { area: number; touchEdge: boolean; touchLR: boolean; pixels: number[]; }

function components8(rgba: Uint8Array, w: number, h: number): Component[] {
  const visited = new Uint8Array(w * h), out: Component[] = [];
  for (let start = 0; start < w * h; start += 1) {
    if (visited[start] || rgba[start * 4 + 3] === 0) continue;
    visited[start] = 1;
    const queue = [start], pixels: number[] = [];
    let area = 0, touchEdge = false, touchLR = false;
    for (let head = 0; head < queue.length; head += 1) {
      const cur = queue[head], cy = Math.floor(cur / w), cx = cur - cy * w;
      area += 1; pixels.push(cur);
      if (cy === 0 || cy === h - 1 || cx === 0 || cx === w - 1) touchEdge = true;
      if (cx === 0 || cx === w - 1) touchLR = true;
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const ny = cy + dy, nx = cx + dx;
        if (ny < 0 || ny >= h || nx < 0 || nx >= w) continue;
        const ni = ny * w + nx;
        if (!visited[ni] && rgba[ni * 4 + 3] > 0) { visited[ni] = 1; queue.push(ni); }
      }
    }
    out.push({ area, touchEdge, touchLR, pixels });
  }
  return out;
}

function pruneSlivers(rgba: Uint8Array, w: number, h: number, edgeMode: 'lr' | 'edge', floorArea: number): void {
  const comps = components8(rgba, w, h), maxArea = Math.max(0, ...comps.map((c) => c.area));
  for (const comp of comps) {
    const touches = edgeMode === 'lr' ? comp.touchLR : comp.touchEdge;
    if ((touches && comp.area < Math.max(floorArea, Math.floor(maxArea * 0.12))) || (edgeMode === 'edge' && comp.area <= 2)) for (const p of comp.pixels) rgba[p * 4 + 3] = 0;
  }
}

function bboxOf(rgba: Uint8Array, w: number, h: number): { x0: number; y0: number; x1: number; y1: number } | null {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    if (rgba[(y * w + x) * 4 + 3] === 0) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < x0 ? null : { x0, y0, x1, y1 };
}

function medianOf(values: number[]): number { values.sort((a, b) => a - b); const mid = values.length >> 1; return values.length % 2 === 1 ? values[mid] : (values[mid - 1] + values[mid]) / 2; }

function floatingFootAlert(footYs: Array<number | null>): boolean {
  if (footYs.some((v) => v === null)) return true;
  const ys = footYs as number[];
  const tol = -FLOATING_FOOT_TOLERANCE_PX;
  if (ys.length === 8) return ys[4]! - ys[3]! < tol || ys[0]! - ys[7]! < tol;
  if (ys.length === 4) return ys[0]! - ys[3]! < tol;
  if (ys.length === 2) return Math.abs(ys[1]! - ys[0]!) > FLOATING_FOOT_TOLERANCE_PX;
  return false;
}

function copyCropIntoCell(dest: Uint8Array, destX0: number, cellW: number, cellH: number, src: Uint8Array, srcW: number, crop: { x0: number; y0: number; w: number; h: number }, dx: number, dy: number): void {
  for (let y = 0; y < crop.h; y += 1) {
    const ty = dy + y; if (ty < 0 || ty >= cellH) continue;
    for (let x = 0; x < crop.w; x += 1) {
      const tx = dx + x, s = ((crop.y0 + y) * srcW + crop.x0 + x) * 4;
      if (tx < 0 || tx >= cellW || src[s + 3] === 0) continue;
      const d = (ty * cellW + destX0 + tx) * 4;
      dest[d] = src[s]; dest[d + 1] = src[s + 1]; dest[d + 2] = src[s + 2]; dest[d + 3] = src[s + 3];
    }
  }
}

function extract2Frames(img: RgbaImage, archetype: keyof typeof ARCH_GRID_1X2, alphaMode = false): ExtractResult {
  const cfg = ARCH_GRID_1X2[archetype], { cell } = cfg, [gw, gh] = cfg.grid;
  const sx = img.width / gw, sy = img.height / gh;
  let rgba: Uint8Array;
  let leak_pct: number;
  let var_score: number;
  if (alphaMode) {
    const sampled = sampleRegionRgba(img, sx, sy, 0, 0, gw, gh, SAMPLE_1X4);
    rgba = sampled.image.rgba; leak_pct = sampled.leak_pct; var_score = sampled.var_score;
  } else {
    const sampled = sampleVirtualGrid(img, gw, gh);
    rgba = removeMagentaAndDefringe(sampled.grid); leak_pct = sampled.leak_pct; var_score = sampled.var_score;
  }
  const stripRgba = new Uint8Array(cell * 2 * cell * 4), frames: FrameStat[] = [];
  for (let i = 0; i < 2; i += 1) {
    const x0 = cfg.x_bounds[i]!, x1 = cfg.x_bounds[i + 1]!, sw = x1 - x0, sh = gh;
    const slot = new Uint8Array(sw * sh * 4);
    for (let y = 0; y < sh; y += 1) slot.set(rgba.subarray((y * gw + x0) * 4, (y * gw + x1) * 4), y * sw * 4);
    pruneSlivers(slot, sw, sh, 'lr', 90);
    const box = bboxOf(slot, sw, sh);
    if (!box) { frames.push({ frame: i + 1, h: 0, w: 0, footY: null }); continue; }
    const fh = box.y1 - box.y0 + 1, fw = box.x1 - box.x0 + 1;
    const coreY0 = Math.max(0, Math.round(fh * 0.38)), coreY1 = Math.min(fh, Math.max(coreY0 + 4, Math.round(fh * 0.7)));
    const coreXs: number[] = [];
    for (let y = box.y0 + coreY0; y < Math.min(sh, box.y0 + coreY1); y += 1) for (let x = box.x0; x <= box.x1; x += 1) if (slot[(y * sw + x) * 4 + 3] > 0) coreXs.push(x - box.x0);
    const headCx = coreXs.length > 0 ? medianOf(coreXs) : fw / 2;
    const tx = clamp(Math.round(cell / 2 - headCx), 1, Math.max(1, cell - 1 - fw)), ty = clamp(box.y0 + (cfg.foot_y - cfg.base_y), 1, Math.max(1, cell - 1 - fh));
    copyCropIntoCell(stripRgba, i * cell, cell * 2, cell, slot, sw, { x0: box.x0, y0: box.y0, w: fw, h: fh }, tx, ty);
    const footY = ty + fh - 1;
    frames.push({ frame: i + 1, h: fh, w: fw, tx, ty, y0: ty, y1: footY, footY });
  }
  return { archetype, layout: '1x2', grid: cfg.grid, cell, leak_pct: round2(leak_pct), var_score: round2(var_score), floatingFootAlert: floatingFootAlert(frames.map((f) => f.footY ?? null)), backgroundMode: alphaMode ? 'alpha' : 'magenta', lowPitchAlert: isLowPitch(sx, sy), nativePitch: [round2(sx), round2(sy)], frames, strip: { width: cell * 2, height: cell, rgba: stripRgba } };
}

function extract4Frames(img: RgbaImage, archetype: Archetype, alphaMode = false): ExtractResult {
  const cfg = ARCH_GRID[archetype], { cell } = cfg, [gw, gh] = cfg.grid;
  const sx = img.width / gw, sy = img.height / gh;
  let rgba: Uint8Array;
  let leak_pct: number;
  let var_score: number;
  if (alphaMode) {
    const sampled = sampleRegionRgba(img, sx, sy, 0, 0, gw, gh, SAMPLE_1X4);
    rgba = sampled.image.rgba; leak_pct = sampled.leak_pct; var_score = sampled.var_score;
  } else {
    const sampled = sampleVirtualGrid(img, gw, gh);
    rgba = removeMagentaAndDefringe(sampled.grid); leak_pct = sampled.leak_pct; var_score = sampled.var_score;
  }
  const bounds = [0, Math.floor((cfg.centers[0] + cfg.centers[1]) / 2), Math.floor((cfg.centers[1] + cfg.centers[2]) / 2), Math.floor((cfg.centers[2] + cfg.centers[3]) / 2), gw];
  const stripRgba = new Uint8Array(cell * 4 * cell * 4), frames: FrameStat[] = [];
  for (let i = 0; i < 4; i += 1) {
    const x0 = bounds[i], x1 = bounds[i + 1], sw = x1 - x0, sh = gh;
    const slot = new Uint8Array(sw * sh * 4);
    for (let y = 0; y < sh; y += 1) slot.set(rgba.subarray((y * gw + x0) * 4, (y * gw + x1) * 4), y * sw * 4);
    pruneSlivers(slot, sw, sh, 'lr', 45);
    const box = bboxOf(slot, sw, sh);
    if (!box) { frames.push({ frame: i + 1, h: 0, w: 0, footY: null }); continue; }
    const fh = box.y1 - box.y0 + 1, fw = box.x1 - box.x0 + 1;
    const coreY0 = Math.max(0, Math.round(fh * 0.38)), coreY1 = Math.min(fh, Math.max(coreY0 + 4, Math.round(fh * 0.7)));
    const coreXs: number[] = [];
    for (let y = box.y0 + coreY0; y < Math.min(sh, box.y0 + coreY1); y += 1) for (let x = box.x0; x <= box.x1; x += 1) if (slot[(y * sw + x) * 4 + 3] > 0) coreXs.push(x - box.x0);
    const headCx = coreXs.length > 0 ? medianOf(coreXs) : fw / 2;
    const tx = clamp(Math.round(cell / 2 - headCx), 1, Math.max(1, cell - 1 - fw)), ty = clamp(box.y0 + (cfg.foot_y - cfg.base_y), 1, Math.max(1, cell - 1 - fh));
    copyCropIntoCell(stripRgba, i * cell, cell * 4, cell, slot, sw, { x0: box.x0, y0: box.y0, w: fw, h: fh }, tx, ty);
    const footY = ty + fh - 1;
    frames.push({ frame: i + 1, h: fh, w: fw, tx, ty, y0: ty, y1: footY, footY });
  }
  return { archetype, layout: '1x4', grid: cfg.grid, cell, leak_pct: round2(leak_pct), var_score: round2(var_score), floatingFootAlert: floatingFootAlert(frames.map((f) => f.footY ?? null)), backgroundMode: alphaMode ? 'alpha' : 'magenta', lowPitchAlert: isLowPitch(sx, sy), frames, strip: { width: cell * 4, height: cell, rgba: stripRgba } };
}

/** NumPy `np.round` / Python `round` half-even rounding for double values. */
function roundHalfEven(value: number): number {
  const floor = Math.floor(value);
  const diff = value - floor;
  if (diff > 0.5) return floor + 1;
  if (diff < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

function roundHalfEvenDigits(value: number, digits: number): number {
  const factor = 10 ** digits;
  return roundHalfEven(value * factor) / factor;
}

/** Exact port of `extract_8_frames_quad_2x4` (NB3 V3 fixed-slot 200x150 quadruped extractor), with alpha-first support. */
function extract8FramesQuad2x4(img: RgbaImage, alphaMode = false): ExtractResult {
  const gw = 200, gh = 150, cell = 64;
  const { width: W, height: H, rgba: arr } = img;
  const px = W / gw, py = H / gh;
  const f32 = Math.fround;
  const chCount = alphaMode ? 4 : 3;

  const gx = new Float32Array(Math.max(0, W - 1));
  for (let x = 0; x < W - 1; x += 1) {
    let sum = 0;
    for (let y = 0; y < H; y += 1) {
      const i = (y * W + x) * 4;
      sum = f32(sum + f32(Math.abs(f32(arr[i] - arr[i + 4]))));
      sum = f32(sum + f32(Math.abs(f32(arr[i + 1] - arr[i + 5]))));
      sum = f32(sum + f32(Math.abs(f32(arr[i + 2] - arr[i + 6]))));
      if (alphaMode) sum = f32(sum + f32(Math.abs(f32(arr[i + 3] - arr[i + 7]))));
    }
    gx[x] = f32(sum / Math.max(1, H * chCount));
  }
  const gy = new Float32Array(Math.max(0, H - 1));
  for (let y = 0; y < H - 1; y += 1) {
    let sum = 0;
    for (let x = 0; x < W; x += 1) {
      const i = (y * W + x) * 4;
      sum = f32(sum + f32(Math.abs(f32(arr[i] - arr[i + W * 4]))));
      sum = f32(sum + f32(Math.abs(f32(arr[i + 1] - arr[i + W * 4 + 1]))));
      sum = f32(sum + f32(Math.abs(f32(arr[i + 2] - arr[i + W * 4 + 2]))));
      if (alphaMode) sum = f32(sum + f32(Math.abs(f32(arr[i + 3] - arr[i + W * 4 + 3]))));
    }
    gy[y] = f32(sum / Math.max(1, W * chCount));
  }

  const phases = (halfSpan: number): number[] => {
    const start = -halfSpan, stop = halfSpan, step = (stop - start) / 32;
    return Array.from({ length: 33 }, (_, i) => (i === 32 ? stop : start + i * step));
  };
  let bestOx = 0, bestSx = -1;
  for (const ox of phases(px * 0.48)) {
    let sum = 0, count = 0;
    for (let k = 1; k < gw; k += 1) {
      const idx = Math.trunc(roundHalfEven(k * px + ox));
      if (idx >= 0 && idx < gx.length) { sum = f32(sum + gx[idx]); count += 1; }
    }
    const s = count > 0 ? f32(sum / count) : NaN;
    if (s > bestSx) { bestSx = s; bestOx = ox; }
  }
  let bestOy = 0, bestSy = -1;
  for (const oy of phases(py * 0.48)) {
    let sum = 0, count = 0;
    for (let k = 1; k < gh; k += 1) {
      const idx = Math.trunc(roundHalfEven(k * py + oy));
      if (idx >= 0 && idx < gy.length) { sum = f32(sum + gy[idx]); count += 1; }
    }
    const s = count > 0 ? f32(sum / count) : NaN;
    if (s > bestSy) { bestSy = s; bestOy = oy; }
  }

  const rgba = new Uint8Array(gw * gh * 4);
  const cellLeak = alphaMode ? new Uint8Array(gw * gh) : null;
  let varSum = 0, varCells = 0;
  const dxH = Math.max(1, Math.trunc(roundHalfEven(px * 0.22)));
  const dyH = Math.max(1, Math.trunc(roundHalfEven(py * 0.22)));

  if (alphaMode) {
    for (let yI = 0; yI < gh; yI += 1) {
      const cy = Math.trunc(roundHalfEven((yI + 0.5) * py + bestOy));
      const y0 = Math.max(0, cy - dyH), y1 = Math.min(H, cy + dyH + 1);
      for (let xI = 0; xI < gw; xI += 1) {
        const cx = Math.trunc(roundHalfEven((xI + 0.5) * px + bestOx));
        const x0 = Math.max(0, cx - dxH), x1 = Math.min(W, cx + dxH + 1);
        const as: number[] = [], rs: number[] = [], gs: number[] = [], bs: number[] = [];
        let hasSemi = false;
        for (let y = y0; y < y1; y += 1) {
          for (let x = x0; x < x1; x += 1) {
            const i = (y * W + x) * 4;
            const a = arr[i + 3]!;
            as.push(a);
            if (a >= 16 && a < 240) hasSemi = true;
            if (a >= 128) { rs.push(arr[i]!); gs.push(arr[i + 1]!); bs.push(arr[i + 2]!); }
          }
        }
        const cellIdx = yI * gw + xI;
        const o = cellIdx * 4;
        if (as.length === 0) continue;
        as.sort((a, b) => a - b);
        const aMid = as.length >> 1;
        const medA = as.length % 2 === 1 ? as[aMid]! : Math.trunc((as[aMid - 1]! + as[aMid]!) / 2);
        let aMad = 0;
        for (let j = 0; j < as.length; j += 1) aMad += Math.abs(as[j]! - medA);
        if (medA < 128 || rs.length === 0) {
          rgba[o] = 0; rgba[o + 1] = 0; rgba[o + 2] = 0; rgba[o + 3] = 0;
          varSum += aMad / as.length;
          varCells += 1;
          continue;
        }
        rs.sort((a, b) => a - b); gs.sort((a, b) => a - b); bs.sort((a, b) => a - b);
        const mid = rs.length >> 1;
        const mr = rs.length % 2 === 1 ? rs[mid]! : Math.trunc((rs[mid - 1]! + rs[mid]!) / 2);
        const mg = gs.length % 2 === 1 ? gs[mid]! : Math.trunc((gs[mid - 1]! + gs[mid]!) / 2);
        const mb = bs.length % 2 === 1 ? bs[mid]! : Math.trunc((bs[mid - 1]! + bs[mid]!) / 2);
        rgba[o] = mr; rgba[o + 1] = mg; rgba[o + 2] = mb; rgba[o + 3] = 255;
        let madSum = 0;
        for (let j = 0; j < rs.length; j += 1) {
          madSum += Math.abs(rs[j]! - mr) + Math.abs(gs[j]! - mg) + Math.abs(bs[j]! - mb);
        }
        const rgbMadMean = madSum / (rs.length * 3);
        varSum += (rgbMadMean * 3 + aMad / as.length) / 4;
        varCells += 1;
        if (hasSemi || rgbMadMean > 18) cellLeak![cellIdx] = 1;
      }
    }
  } else {
    const vgrid = new Uint8Array(gw * gh * 3);
    for (let yI = 0; yI < gh; yI += 1) {
      const cy = Math.trunc(roundHalfEven((yI + 0.5) * py + bestOy));
      const y0 = Math.max(0, cy - dyH), y1 = Math.min(H, cy + dyH + 1);
      for (let xI = 0; xI < gw; xI += 1) {
        const cx = Math.trunc(roundHalfEven((xI + 0.5) * px + bestOx));
        const x0 = Math.max(0, cx - dxH), x1 = Math.min(W, cx + dxH + 1);
        const rs: number[] = [], gs: number[] = [], bs: number[] = [];
        for (let y = y0; y < y1; y += 1) {
          for (let x = x0; x < x1; x += 1) {
            const i = (y * W + x) * 4;
            rs.push(arr[i]); gs.push(arr[i + 1]); bs.push(arr[i + 2]);
          }
        }
        const o = (yI * gw + xI) * 3;
        if (rs.length === 0) continue;
        rs.sort((a, b) => a - b); gs.sort((a, b) => a - b); bs.sort((a, b) => a - b);
        const mid = rs.length >> 1;
        if (rs.length % 2 === 1) {
          vgrid[o] = rs[mid]; vgrid[o + 1] = gs[mid]; vgrid[o + 2] = bs[mid];
        } else {
          vgrid[o] = Math.trunc((rs[mid - 1] + rs[mid]) / 2);
          vgrid[o + 1] = Math.trunc((gs[mid - 1] + gs[mid]) / 2);
          vgrid[o + 2] = Math.trunc((bs[mid - 1] + bs[mid]) / 2);
        }
        let madSum = 0;
        for (let j = 0; j < rs.length; j += 1) {
          madSum += Math.abs(rs[j] - vgrid[o]) + Math.abs(gs[j] - vgrid[o + 1]) + Math.abs(bs[j] - vgrid[o + 2]);
        }
        varSum += madSum / (rs.length * 3);
        varCells += 1;
      }
    }

    const rCh = new Uint8Array(gw * gh), gCh = new Uint8Array(gw * gh), bCh = new Uint8Array(gw * gh);
    for (let i = 0; i < gw * gh; i += 1) {
      const r = vgrid[i * 3], g = vgrid[i * 3 + 1], b = vgrid[i * 3 + 2];
      rCh[i] = r; gCh[i] = g; bCh[i] = b;
      const mag = r > 165 && b > 155 && g < 105 && r - g > 85 && b - g > 75;
      rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b; rgba[i * 4 + 3] = mag ? 0 : 255;
    }

    const wrapIdx = (y: number, x: number): number => ((y + gh) % gh) * gw + ((x + gw) % gw);
    const passAdj = (snap: Uint8Array, y: number, x: number): boolean =>
      snap[wrapIdx(y - 1, x)] === 1 || snap[wrapIdx(y + 1, x)] === 1
      || snap[wrapIdx(y, x - 1)] === 1 || snap[wrapIdx(y, x + 1)] === 1;
    const snapshot = (): Uint8Array => {
      const snap = new Uint8Array(gw * gh);
      for (let i = 0; i < gw * gh; i += 1) snap[i] = rgba[i * 4 + 3] === 0 ? 1 : 0;
      return snap;
    };

    // Second pass: clean soft magenta fringe adjacent to transparent background.
    let bgSnap = snapshot();
    for (let y = 0; y < gh; y += 1) {
      for (let x = 0; x < gw; x += 1) {
        const i = y * gw + x;
        if (bgSnap[i] === 1 || !passAdj(bgSnap, y, x)) continue;
        if (rCh[i] > 135 && bCh[i] > 125 && gCh[i] < 85 && bCh[i] - gCh[i] > 55) rgba[i * 4 + 3] = 0;
      }
    }

    // Despill purple/magenta cast on outer dark-brown / charcoal outlines.
    bgSnap = snapshot();
    for (let y = 0; y < gh; y += 1) {
      for (let x = 0; x < gw; x += 1) {
        const i = y * gw + x;
        if (bgSnap[i] === 1 || !passAdj(bgSnap, y, x)) continue;
        const er = rCh[i], eg = gCh[i], eb = bCh[i];
        if (!(eb > eg + 12 && eg < 105 && er < 170)) continue;
        rgba[i * 4 + 2] = Math.min(eb, eg + 6);
        if (er > 115 && eg < 60) rgba[i * 4] = Math.min(er, 92);
      }
    }
  }

  // Remove 1px isolated speckles in background.
  const wrapIdx = (y: number, x: number): number => ((y + gh) % gh) * gw + ((x + gw) % gw);
  const fgSnap = new Uint8Array(gw * gh);
  for (let i = 0; i < gw * gh; i += 1) fgSnap[i] = rgba[i * 4 + 3] > 0 ? 1 : 0;
  for (let y = 0; y < gh; y += 1) {
    for (let x = 0; x < gw; x += 1) {
      const i = y * gw + x;
      if (fgSnap[i] === 0) continue;
      const nb = fgSnap[wrapIdx(y - 1, x)] + fgSnap[wrapIdx(y + 1, x)]
        + fgSnap[wrapIdx(y, x - 1)] + fgSnap[wrapIdx(y, x + 1)];
      if (nb === 0) rgba[i * 4 + 3] = 0;
    }
  }

  const stripRgba = new Uint8Array(cell * 8 * cell * 4);
  const frames: FrameStat[] = [];
  let leakPx = 0, totalFg = 0;
  const oxSlot = 7, oySlot = -11;
  const sx0 = Math.max(0, -oxSlot), sx1 = Math.min(50, cell - oxSlot);
  const sy0 = Math.max(0, -oySlot), sy1 = Math.min(75, cell - oySlot);
  for (let f = 0; f < 8; f += 1) {
    const rF = Math.floor(f / 4), cF = f % 4;
    const slotX = cF * 50, slotY = rF * 75;
    const tile = new Uint8Array(cell * cell * 4);
    const tileLeak = alphaMode ? new Uint8Array(cell * cell) : null;
    for (let sy = sy0; sy < sy1; sy += 1) {
      const dy = sy + oySlot;
      for (let sx = sx0; sx < sx1; sx += 1) {
        const dx = sx + oxSlot;
        const srcCell = (slotY + sy) * gw + slotX + sx;
        const s = srcCell * 4, d = (dy * cell + dx) * 4;
        tile[d] = rgba[s]; tile[d + 1] = rgba[s + 1]; tile[d + 2] = rgba[s + 2]; tile[d + 3] = rgba[s + 3];
        if (tileLeak && cellLeak![srcCell] === 1) tileLeak[dy * cell + dx] = 1;
      }
    }
    let minX = cell, maxX = -1, minY = cell, maxY = -1, fg = 0, clipped = false;
    for (let y = 0; y < cell; y += 1) {
      for (let x = 0; x < cell; x += 1) {
        const p = y * cell + x;
        const i = p * 4;
        if (tile[i + 3] === 0) continue;
        fg += 1;
        if (alphaMode) {
          if (tileLeak![p] === 1) leakPx += 1;
        } else if (tile[i] > 180 && tile[i + 2] > 165 && tile[i + 1] < 95) {
          leakPx += 1;
        }
        if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (x === 0 || x === cell - 1 || y === 0 || y === cell - 1) clipped = true;
      }
    }
    totalFg += fg;
    frames.push({ frame: f + 1, w: fg > 0 ? maxX - minX + 1 : 0, h: fg > 0 ? maxY - minY + 1 : 0, clip: clipped, footY: fg > 0 ? maxY : null });
    for (let y = 0; y < cell; y += 1) {
      stripRgba.set(tile.subarray(y * cell * 4, (y + 1) * cell * 4), (y * cell * 8 + f * cell) * 4);
    }
  }

  return {
    archetype: 'quad_pet_64', layout: '2x4-quad-fixed-slot',
    grid: [gw, gh], cell,
    leak_pct: roundHalfEvenDigits(100.0 * leakPx / Math.max(1, totalFg), 2),
    var_score: roundHalfEvenDigits(varCells > 0 ? varSum / varCells : 0, 2),
    floatingFootAlert: floatingFootAlert(frames.map((frame) => frame.footY ?? null)),
    backgroundMode: alphaMode ? 'alpha' : 'magenta',
    lowPitchAlert: isLowPitch(px, py),
    nativePitch: [roundHalfEvenDigits(px, 3), roundHalfEvenDigits(py, 3)],
    frames, strip: { width: cell * 8, height: cell, rgba: stripRgba },
  };
}

function extract8Frames2x4(img: RgbaImage, archetype: Exclude<keyof typeof ARCH_GRID_2X4, 'quad_pet_64'>, alphaMode = false): ExtractResult {
  const cfg = ARCH_GRID_2X4[archetype], { cell } = cfg, [gw, gh] = cfg.grid;
  const sx = img.width / gw, sy = img.height / gh;
  const { gx, gy } = gradientProfiles(img, alphaMode);
  const nativeX = detectNativePeriod(gx, Math.max(4, sx * 0.8), sx * 1.28, 401, 'sum');
  const nativeY = detectNativePeriod(gy, Math.max(4, sy * 0.8), sy * 1.28, 401, 'sum');
  if (Math.abs(nativeX - sx) > NATIVE_2X4_PITCH_TOLERANCE || Math.abs(nativeY - sy) > NATIVE_2X4_PITCH_TOLERANCE) {
    return extract8Frames2x4Native(img, archetype, nativeX, nativeY, alphaMode);
  }
  const stripRgba = new Uint8Array(cell * 8 * cell * 4), frames: FrameStat[] = [], leaks: number[] = [], vars: number[] = [];
  for (let f = 0; f < 8; f += 1) {
    const r = Math.floor(f / 4), c = f % 4, vx0 = cfg.x_bounds[c], vy0 = cfg.y_bounds[r];
    const rw = cfg.x_bounds[c + 1] - vx0, rh = cfg.y_bounds[r + 1] - vy0;
    let sw: number, sh: number, slot: Uint8Array;
    if (alphaMode) {
      const sampled = sampleRegionRgba(img, sx, sy, vx0, vy0, rw, rh, SAMPLE_SLOT);
      leaks.push(sampled.leak_pct); vars.push(sampled.var_score);
      sw = sampled.image.width; sh = sampled.image.height; slot = sampled.image.rgba;
    } else {
      const sampled = sampleRegion(img, sx, sy, vx0, vy0, rw, rh, SAMPLE_SLOT);
      leaks.push(sampled.leak_pct); vars.push(sampled.var_score);
      sw = sampled.grid.width; sh = sampled.grid.height; slot = removeMagentaAndDefringe(sampled.grid);
      for (let y = 0; y < sh; y += 1) for (let x = 0; x < sw; x += 1) {
        const i = y * sw + x;
        if (slot[i * 4 + 3] === 0) continue;
        const touch = (x > 0 && slot[(i - 1) * 4 + 3] === 0) || (x < sw - 1 && slot[(i + 1) * 4 + 3] === 0) || (y > 0 && slot[(i - sw) * 4 + 3] === 0) || (y < sh - 1 && slot[(i + sw) * 4 + 3] === 0);
        if (!touch) continue;
        const sr = slot[i * 4], sg = slot[i * 4 + 1], sb = slot[i * 4 + 2];
        if (sr > 95 && sb > 95 && sg < Math.min(sr, sb) - 26 && Math.abs(sr - sb) < 65) slot[i * 4 + 3] = 0;
      }
    }
    pruneSlivers(slot, sw, sh, 'edge', 40);
    const box = bboxOf(slot, sw, sh);
    if (!box) { frames.push({ frame: f + 1, h: 0, w: 0, footY: null }); continue; }
    const fw = box.x1 - box.x0 + 1, fh = box.y1 - box.y0 + 1;
    const tx = clamp(vx0 + box.x0 - cfg.centers[c] + Math.floor(cell / 2), 0, Math.max(0, cell - fw)), ty = clamp(vy0 + box.y0 - cfg.row_base_y[r] + cfg.foot_y, 0, Math.max(0, cell - fh));
    copyCropIntoCell(stripRgba, f * cell, cell * 8, cell, slot, sw, { x0: box.x0, y0: box.y0, w: fw, h: fh }, tx, ty);
    const footY = ty + fh - 1;
    frames.push({ frame: f + 1, h: fh, w: fw, tx, ty, y0: ty, y1: footY, footY });
  }
  return { archetype, layout: '2x4', grid: cfg.grid, cell, leak_pct: round2(leaks.reduce((a, b) => a + b, 0) / Math.max(1, leaks.length)), var_score: round2(vars.reduce((a, b) => a + b, 0) / Math.max(1, vars.length)), floatingFootAlert: floatingFootAlert(frames.map((f) => f.footY ?? null)), backgroundMode: alphaMode ? 'alpha' : 'magenta', lowPitchAlert: isLowPitch(sx, sy), frames, strip: { width: cell * 8, height: cell, rgba: stripRgba } };
}

function foregroundBounds(img: RgbaImage, xLo: number, yLo: number, xHi: number, yHi: number, alphaMode = false): { x0: number; y0: number; x1: number; y1: number } | null {
  let x0 = xHi + 1, y0 = yHi + 1, x1 = -1, y1 = -1;
  for (let y = yLo; y <= yHi; y += 1) for (let x = xLo; x <= xHi; x += 1) {
    const i = (y * img.width + x) * 4;
    if (alphaMode ? img.rgba[i + 3]! < 16 : strongMagenta(img.rgba[i], img.rgba[i + 1], img.rgba[i + 2])) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < x0 ? null : { x0, y0, x1, y1 };
}

/** Samples one 2x4 slot silhouette at its true native block pitch with 3x3 core medians. */
function sampleNativeSlot(img: RgbaImage, box: { x0: number; y0: number; x1: number; y1: number }, stepX: number, stepY: number, alphaMode = false): { grid?: GridRgb; image?: RgbaImage; leak_pct: number; var_score: number; originX: number } {
  const { width: W, height: H, rgba: arr } = img;
  const vw = Math.max(1, Math.round((box.x1 - box.x0 + 1) / stepX));
  const vh = Math.max(1, Math.round((box.y1 - box.y0 + 1) / stepY));
  const cx = (box.x0 + box.x1 + 1) / 2, cy = (box.y0 + box.y1 + 1) / 2;
  const fracs = SAMPLE_SLOT.fracs;
  const luma = new Array<number>(9);
  const alphas = alphaMode ? new Array<number>(9) : null;
  const samplePhaseScore = (u: number, v: number): number => {
    let madSum = 0;
    for (let y = 0; y < vh; y += 1) {
      const cyp = cy + v + (y - (vh - 1) / 2) * stepY;
      for (let x = 0; x < vw; x += 1) {
        const cxp = cx + u + (x - (vw - 1) / 2) * stepX;
        for (let j = 0; j < 9; j += 1) {
          const px = clamp(Math.round(cxp + (fracs[j % 3] - 0.5) * stepX), 0, W - 1);
          const py = clamp(Math.round(cyp + (fracs[(j / 3) | 0] - 0.5) * stepY), 0, H - 1);
          const i = (py * W + px) * 4;
          luma[j] = arr[i] * 0.299 + arr[i + 1] * 0.587 + arr[i + 2] * 0.114;
          if (alphas) alphas[j] = arr[i + 3]!;
        }
        const med = median9(luma);
        let mad = 0;
        for (let j = 0; j < 9; j += 1) mad += Math.abs(luma[j] - med);
        madSum += mad;
        if (alphas) {
          const medA = median9(alphas);
          let aMad = 0;
          for (let j = 0; j < 9; j += 1) aMad += Math.abs(alphas[j]! - medA);
          madSum += aMad;
        }
      }
    }
    return madSum;
  };
  // Coarse 12x12 lattice phase scan, then 9x9 local refinement to ~step/48 precision.
  // Flat MAD plateaus (crisp uniform blocks) resolve to the phase closest to zero, i.e. block centres.
  const COARSE = 12, FINE = 9;
  let u = 0, v = 0, best = Infinity, bestDist2 = Infinity;
  for (let iu = 0; iu < COARSE; iu += 1) for (let iv = 0; iv < COARSE; iv += 1) {
    const cu = ((iu + 0.5) / COARSE - 0.5) * stepX, cv = ((iv + 0.5) / COARSE - 0.5) * stepY;
    const score = samplePhaseScore(cu, cv);
    const dist2 = cu * cu + cv * cv;
    if (score < best || (score === best && dist2 < bestDist2)) { best = score; bestDist2 = dist2; u = cu; v = cv; }
  }
  const spanX = stepX / COARSE, spanY = stepY / COARSE, refineU = u, refineV = v;
  for (let ju = 0; ju < FINE; ju += 1) for (let jv = 0; jv < FINE; jv += 1) {
    const fu = refineU + ((ju - (FINE - 1) / 2) / ((FINE - 1) / 2)) * spanX;
    const fv = refineV + ((jv - (FINE - 1) / 2) / ((FINE - 1) / 2)) * spanY;
    const score = samplePhaseScore(fu, fv);
    const dist2 = fu * fu + fv * fv;
    if (score < best || (score === best && dist2 < bestDist2)) { best = score; bestDist2 = dist2; u = fu; v = fv; }
  }
  let fgCells = 0, leakCells = 0;
  let rgb: Uint8Array | undefined;
  let rgbaOut: Uint8Array | undefined;
  if (alphaMode) {
    rgbaOut = new Uint8Array(vw * vh * 4);
    for (let y = 0; y < vh; y += 1) {
      const cyp = cy + v + (y - (vh - 1) / 2) * stepY;
      for (let x = 0; x < vw; x += 1) {
        const cxp = cx + u + (x - (vw - 1) / 2) * stepX;
        const core = sampleNativeCellRgba(img, cxp, cyp, stepX, stepY);
        const o = (y * vw + x) * 4;
        rgbaOut[o] = core.rgba[0]; rgbaOut[o + 1] = core.rgba[1]; rgbaOut[o + 2] = core.rgba[2]; rgbaOut[o + 3] = core.rgba[3];
        if (core.rgba[3] >= 128) {
          fgCells += 1;
          if (core.mad > NATIVE_CORE_MAD_LIMIT || core.hasSemiAlpha) leakCells += 1;
        }
      }
    }
  } else {
    rgb = new Uint8Array(vw * vh * 3);
    for (let y = 0; y < vh; y += 1) {
      const cyp = cy + v + (y - (vh - 1) / 2) * stepY;
      for (let x = 0; x < vw; x += 1) {
        const cxp = cx + u + (x - (vw - 1) / 2) * stepX;
        const core = sampleNativeCell(img, cxp, cyp, stepX, stepY);
        const o = (y * vw + x) * 3;
        rgb[o] = core.rgb[0]; rgb[o + 1] = core.rgb[1]; rgb[o + 2] = core.rgb[2];
        if (!strongMagenta(core.rgb[0], core.rgb[1], core.rgb[2])) {
          fgCells += 1;
          if (core.mad > NATIVE_CORE_MAD_LIMIT) leakCells += 1;
        }
      }
    }
  }
  let residual = 0;
  for (let y = 0; y < vh; y += 1) {
    const cyp = cy + v + (y - (vh - 1) / 2) * stepY;
    for (let x = 0; x < vw; x += 1) {
      const cxp = cx + u + (x - (vw - 1) / 2) * stepX;
      const ix0 = clamp(Math.round(cxp + (SAMPLE_SLOT.edge0 - 0.5) * stepX), 0, W - 1);
      const ix1 = clamp(Math.round(cxp + (SAMPLE_SLOT.edge1 - 0.5) * stepX), 0, W - 1);
      const iy0 = clamp(Math.round(cyp + (SAMPLE_SLOT.edge0 - 0.5) * stepY), 0, H - 1);
      const iy1 = clamp(Math.round(cyp + (SAMPLE_SLOT.edge1 - 0.5) * stepY), 0, H - 1);
      const ia = (iy0 * W + ix0) * 4, ib = (iy1 * W + ix1) * 4, ic = (iy0 * W + ix1) * 4, id = (iy1 * W + ix0) * 4;
      residual += Math.abs(arr[ia] - arr[ib]) + Math.abs(arr[ia + 1] - arr[ib + 1]) + Math.abs(arr[ia + 2] - arr[ib + 2])
        + Math.abs(arr[ic] - arr[id]) + Math.abs(arr[ic + 1] - arr[id + 1]) + Math.abs(arr[ic + 2] - arr[id + 2]);
      if (alphaMode) residual += Math.abs(arr[ia + 3] - arr[ib + 3]) + Math.abs(arr[ic + 3] - arr[id + 3]);
    }
  }
  return {
    ...(rgbaOut ? { image: { width: vw, height: vh, rgba: rgbaOut } } : { grid: { width: vw, height: vh, rgb: rgb! } }),
    leak_pct: fgCells > 0 ? (leakCells / fgCells) * 100 : 0,
    var_score: residual / (vw * vh * (alphaMode ? 4 : 3)),
    // Raw left edge of virtual pixel 0 including the fitted phase u; rawBox.x0 alone drifts by up to half a native step.
    originX: cx + u - (vw * stepX) / 2,
  };
}

/** 2x4 extraction for off-nominal native block pitch: sample each slot on its true pitch, normalize to nominal cell scale, and preserve each frame's ground offset from its row baseline. */
function extract8Frames2x4Native(img: RgbaImage, archetype: keyof typeof ARCH_GRID_2X4, stepX: number, stepY: number, alphaMode = false): ExtractResult {
  const cfg = ARCH_GRID_2X4[archetype], { cell } = cfg, [gw, gh] = cfg.grid;
  const sx = img.width / gw, sy = img.height / gh;
  const stripRgba = new Uint8Array(cell * 8 * cell * 4), frames: FrameStat[] = [], leaks: number[] = [], vars: number[] = [];
  for (let f = 0; f < 8; f += 1) {
    const r = Math.floor(f / 4), c = f % 4;
    const xLo = clamp(Math.round(cfg.x_bounds[c] * sx), 0, img.width - 1);
    const xHi = clamp(Math.round(cfg.x_bounds[c + 1] * sx) - 1, 0, img.width - 1);
    const yLo = clamp(Math.round(cfg.y_bounds[r] * sy), 0, img.height - 1);
    const yHi = clamp(Math.round(cfg.y_bounds[r + 1] * sy) - 1, 0, img.height - 1);
    const rawBox = foregroundBounds(img, xLo, yLo, xHi, yHi, alphaMode);
    if (!rawBox) { leaks.push(0); vars.push(0); frames.push({ frame: f + 1, h: 0, w: 0, footY: null }); continue; }
    const sampled = sampleNativeSlot(img, rawBox, stepX, stepY, alphaMode);
    leaks.push(sampled.leak_pct); vars.push(sampled.var_score);
    let sw: number, sh: number, slot: Uint8Array;
    if (alphaMode) {
      sw = sampled.image!.width; sh = sampled.image!.height; slot = sampled.image!.rgba;
    } else {
      sw = sampled.grid!.width; sh = sampled.grid!.height; slot = removeMagentaAndDefringe(sampled.grid!);
      for (let y = 0; y < sh; y += 1) for (let x = 0; x < sw; x += 1) {
        const i = y * sw + x;
        if (slot[i * 4 + 3] === 0) continue;
        const touch = (x > 0 && slot[(i - 1) * 4 + 3] === 0) || (x < sw - 1 && slot[(i + 1) * 4 + 3] === 0) || (y > 0 && slot[(i - sw) * 4 + 3] === 0) || (y < sh - 1 && slot[(i + sw) * 4 + 3] === 0);
        if (!touch) continue;
        const sr = slot[i * 4], sg = slot[i * 4 + 1], sb = slot[i * 4 + 2];
        if (sr > 95 && sb > 95 && sg < Math.min(sr, sb) - 26 && Math.abs(sr - sb) < 65) slot[i * 4 + 3] = 0;
      }
    }
    pruneSlivers(slot, sw, sh, 'edge', 40);
    const box = bboxOf(slot, sw, sh);
    if (!box) { frames.push({ frame: f + 1, h: 0, w: 0, footY: null }); continue; }
    const fw0 = box.x1 - box.x0 + 1, fh0 = box.y1 - box.y0 + 1;
    // Resample native blocks to the nominal virtual-grid scale so auto-pitch frames match fixed-pitch frame size.
    const fw = Math.max(1, Math.round(fw0 * stepX / sx)), fh = Math.max(1, Math.round(fh0 * stepY / sy));
    // Preserve each frame's slot-relative x: map the sampled bbox centre back to nominal grid units and offset from the slot centre.
    const nativeCenter = (sampled.originX + (box.x0 + fw0 / 2) * stepX) / sx;
    const centerOffset = Math.round(nativeCenter - cfg.centers[c]!);
    const tx = clamp(Math.round((cell - fw) / 2) + centerOffset, 0, Math.max(0, cell - fw));
    const groundOffset = Math.floor((rawBox.y1 - cfg.row_base_y[r] * sy) / sy);
    const ty = clamp(cfg.foot_y + groundOffset - fh + 1, 0, Math.max(0, cell - fh));
    for (let y = 0; y < fh; y += 1) for (let x = 0; x < fw; x += 1) {
      const dx = tx + x, dy = ty + y;
      if (dx < 0 || dx >= cell || dy < 0 || dy >= cell) continue;
      const bsx = box.x0 + Math.min(fw0 - 1, Math.floor((x * fw0) / fw));
      const bsy = box.y0 + Math.min(fh0 - 1, Math.floor((y * fh0) / fh));
      const s = (bsy * sw + bsx) * 4, d = (dy * cell * 8 + f * cell + dx) * 4;
      stripRgba[d] = slot[s]!; stripRgba[d + 1] = slot[s + 1]!; stripRgba[d + 2] = slot[s + 2]!; stripRgba[d + 3] = slot[s + 3]!;
    }
    const footY = ty + fh - 1;
    frames.push({ frame: f + 1, h: fh, w: fw, tx, ty, y0: ty, y1: footY, footY });
  }
  return {
    archetype, layout: '2x4', grid: cfg.grid, cell,
    leak_pct: round2(leaks.reduce((a, b) => a + b, 0) / Math.max(1, leaks.length)),
    var_score: round2(vars.reduce((a, b) => a + b, 0) / Math.max(1, vars.length)),
    floatingFootAlert: floatingFootAlert(frames.map((f) => f.footY ?? null)),
    backgroundMode: alphaMode ? 'alpha' : 'magenta',
    lowPitchAlert: isLowPitch(stepX, stepY),
    nativePitch: [round2(stepX), round2(stepY)],
    frames,
    strip: { width: cell * 8, height: cell, rgba: stripRgba },
  };
}

function detectNativePeriod(grad: Float32Array, pMin: number, pMax: number, n = 201, aggregate: 'mean' | 'sum' = 'mean'): number {
  const L = grad.length; let bestScore = -Infinity, bestP = (pMin + pMax) / 2;
  for (let k = 0; k < n; k += 1) {
    const p = pMin + ((pMax - pMin) * k) / (n - 1); let mx = -Infinity;
    for (let j = 0; j < 12; j += 1) {
      let sum = 0, count = 0;
      for (let v = (j * p) / 12; v < L; v += p) { sum += grad[clamp(Math.round(v), 0, L - 1)]; count += 1; }
      if (count === 0) continue;
      const score = aggregate === 'sum' ? sum : sum / count;
      if (score > mx) mx = score;
    }
    if (mx > bestScore) { bestScore = mx; bestP = p; }
  }
  return bestP;
}

/** Auto-pitch slot chroma key: border flood, strong pass, 1px fringe strip, fringe tint cleanup. */
function keyAutoSlot(slot: Uint8Array, vw: number, vh: number): Uint8Array {
  const n = vw * vh, bg = new Uint8Array(n), mag = new Uint8Array(n), queue = new Int32Array(n);
  for (let p = 0; p < n; p += 1) { const r = slot[p * 3], g = slot[p * 3 + 1], b = slot[p * 3 + 2]; if (r > 135 && b > 135 && g < Math.min(r, b) - 48 && Math.abs(r - b) < 75) mag[p] = 1; }
  let tail = 0;
  const enqueue = (p: number): void => { if (!bg[p] && mag[p]) { bg[p] = 1; queue[tail++] = p; } };
  for (let y = 0; y < vh; y += 1) { enqueue(y * vw); enqueue(y * vw + vw - 1); }
  for (let x = 0; x < vw; x += 1) { enqueue(x); enqueue((vh - 1) * vw + x); }
  for (let head = 0; head < tail; head += 1) {
    const cur = queue[head], y = Math.floor(cur / vw), x = cur - y * vw;
    if (y > 0) enqueue(cur - vw); if (y < vh - 1) enqueue(cur + vw); if (x > 0) enqueue(cur - 1); if (x < vw - 1) enqueue(cur + 1);
  }
  const touchesBg = (p: number): boolean => { const y = Math.floor(p / vw), x = p - y * vw; return (x > 0 && bg[p - 1] === 1) || (x < vw - 1 && bg[p + 1] === 1) || (y > 0 && bg[p - vw] === 1) || (y < vh - 1 && bg[p + vw] === 1); };
  for (let p = 0; p < n; p += 1) {
    if (bg[p]) continue;
    const r = slot[p * 3], g = slot[p * 3 + 1], b = slot[p * 3 + 2];
    if (r > 165 && b > 165 && g < Math.min(r, b) - 42 && Math.abs(r - b) < 55) bg[p] = 1;
  }
  for (let p = 0; p < n; p += 1) {
    if (bg[p] || !touchesBg(p)) continue;
    const r = slot[p * 3], g = slot[p * 3 + 1], b = slot[p * 3 + 2];
    if (r > 110 && b > 110 && g < Math.min(r, b) - 32 && Math.abs(r - b) < 65) bg[p] = 1;
  }
  for (let p = 0; p < n; p += 1) {
    if (bg[p] || !touchesBg(p)) continue;
    const r = slot[p * 3], g = slot[p * 3 + 1], b = slot[p * 3 + 2];
    if (r < 120 && b < 120 && g < 40 && r > g + 20 && b > g + 20) { slot[p * 3] = 20; slot[p * 3 + 1] = 16; slot[p * 3 + 2] = 16; }
    else if (r >= 120 && r < 190 && g < 65 && b > g + 30 && r > g + 65) { slot[p * 3] = 54; slot[p * 3 + 1] = 30; slot[p * 3 + 2] = 26; }
  }
  return bg;
}

function alignAutoStrip(stripRgba: Uint8Array, cell: number): void {
  const frame0 = readStripFrame(stripRgba, cell, 0);
  const f0 = bboxOf(frame0, cell, cell);
  if (!f0) return;
  const hBand = Math.max(8, Math.floor((f0.y1 - f0.y0) * 0.45));
  for (let fi = 1; fi < 4; fi += 1) {
    const frame = readStripFrame(stripRgba, cell, fi), fb = bboxOf(frame, cell, cell);
    if (!fb || fb.y0 + hBand > cell) continue;
    let bestDx = 0, bestErr = Infinity;
    for (let dx = -2; dx <= 2; dx += 1) {
      let both = 0, union = 0, colDiff = 0;
      for (let y = 0; y < hBand; y += 1) for (let x = 0; x < cell; x += 1) {
        const ri = ((f0.y0 + y) * cell + x) * 4, ci = ((fb.y0 + y) * cell + (((x - dx) % cell) + cell) % cell) * 4, rOn = frame0[ri + 3] > 0, cOn = frame[ci + 3] > 0;
        if (rOn || cOn) union += 1;
        if (rOn && cOn) { both += 1; colDiff += Math.abs(frame0[ri] - frame[ci]) + Math.abs(frame0[ri + 1] - frame[ci + 1]) + Math.abs(frame0[ri + 2] - frame[ci + 2]); }
      }
      if (union === 0) continue;
      const err = (both > 0 ? colDiff / (both * 3) : 255) + (1 - both / union) * 255 * 1.5;
      if (err < bestErr) { bestErr = err; bestDx = dx; }
    }
    if (bestDx !== 0) {
      const copy = new Uint8Array(frame);
      for (let y = 0; y < cell; y += 1) for (let x = 0; x < cell; x += 1) { const d = (y * cell + x) * 4, s = (y * cell + (((x - bestDx) % cell) + cell) % cell) * 4; frame[d] = copy[s]; frame[d + 1] = copy[s + 1]; frame[d + 2] = copy[s + 2]; frame[d + 3] = copy[s + 3]; }
      writeStripFrame(stripRgba, cell, fi, frame);
    }
  }
}

/** Per-column and per-row mean gradient magnitudes (RGB or RGBA) for native-pitch autocorrelation. */
function gradientProfiles(img: RgbaImage, alphaMode = false): { gx: Float32Array; gy: Float32Array } {
  const { width: W, height: H, rgba: arr } = img;
  const gx = new Float32Array(W - 1), gy = new Float32Array(H - 1);
  const ch = alphaMode ? 4 : 3;
  for (let x = 0; x < W - 1; x += 1) {
    let sum = 0;
    for (let y = 0; y < H; y += 1) {
      const i = (y * W + x) * 4;
      sum += Math.abs(arr[i] - arr[i + 4]) + Math.abs(arr[i + 1] - arr[i + 5]) + Math.abs(arr[i + 2] - arr[i + 6])
        + (alphaMode ? Math.abs(arr[i + 3] - arr[i + 7]) : 0);
    }
    gx[x] = sum / (H * ch);
  }
  for (let y = 0; y < H - 1; y += 1) {
    let sum = 0;
    for (let x = 0; x < W; x += 1) {
      const i = (y * W + x) * 4;
      const j = i + W * 4;
      sum += Math.abs(arr[i] - arr[j]) + Math.abs(arr[i + 1] - arr[j + 1]) + Math.abs(arr[i + 2] - arr[j + 2])
        + (alphaMode ? Math.abs(arr[i + 3] - arr[j + 3]) : 0);
    }
    gy[y] = sum / (W * ch);
  }
  return { gx, gy };
}

function extract4FramesAutoPitch(img: RgbaImage, archetype: Archetype, preserveAirLift = false, alphaMode = false): ExtractResult {
  const meta = ARCH_GRID[archetype], { cell, foot_y: footY, grid } = meta, [gw, gh] = grid;
  const { width: W, height: H, rgba: arr } = img, nomX = W / gw, nomY = H / gh;
  const { gx, gy } = gradientProfiles(img, alphaMode);
  const stepX = detectNativePeriod(gx, Math.max(4, nomX * 0.8), nomX * 1.28, 201);
  const stepY = detectNativePeriod(gy, Math.max(4, nomY * 0.8), nomY * 1.28, 201);
  const slotWRaw = Math.floor(W / 4), vw = Math.min(cell - 4, Math.round(slotWRaw / stepX + 4)), vh = Math.min(cell, Math.round(62));
  const stripRgba = new Uint8Array(cell * 4 * cell * 4), leaks: number[] = [], vars: number[] = [];
  const frameStats: Array<FrameStat | undefined> = new Array(4);
  const pending: Array<{
    slot: Uint8Array; bg: Uint8Array; x0s: number; x1s: number; y0s: number; y1s: number; dx: number; liftVpx: number;
  } | null> = new Array(4).fill(null);
  const isBg = (k: number): boolean => (alphaMode ? arr[k + 3]! < 16 : arr[k]! > 200 && arr[k + 2]! > 200 && arr[k + 1]! < 60);
  // Air-lifted cards record each frame's offset above the strip baseline while sampling inside its own bbox so tall frames are never pre-cropped.
  let stripMaxY = -Infinity;
  if (preserveAirLift) {
    for (let i = 0; i < 4; i += 1) {
      const sxLo = i * slotWRaw, sxHi = (i + 1) * slotWRaw - 1;
      for (let y = 0; y < H; y += 1) for (let x = sxLo; x <= sxHi; x += 1) {
        if (isBg((y * W + x) * 4)) continue;
        if (y > stripMaxY) stripMaxY = y;
      }
    }
  }
  for (let i = 0; i < 4; i += 1) {
    const sxLo = i * slotWRaw, sxHi = (i + 1) * slotWRaw - 1;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let y = 0; y < H; y += 1) for (let x = sxLo; x <= sxHi; x += 1) {
      if (isBg((y * W + x) * 4)) continue;
      const lx = x - sxLo;
      if (lx < minX) minX = lx; if (lx > maxX) maxX = lx; if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    if (maxX < minX) { frameStats[i] = { frame: i + 1, h: 0, w: 0, footY: null }; continue; }
    const xOrigin = sxLo + 0.5 * (minX + maxX) - vw * 0.5 * stepX, yOrigin = maxY + 0.5 - (vh - 2) * stepY;
    const xsByIx = Array.from({ length: 16 }, (_, ix) => Int32Array.from({ length: vw }, (_, x) => clamp(Math.round(xOrigin + (x + (ix + 0.5) / 16) * stepX), sxLo, sxHi)));
    const ysByIy = Array.from({ length: 16 }, (_, iy) => Int32Array.from({ length: vh }, (_, y) => clamp(Math.round(yOrigin + (y + (iy + 0.5) / 16) * stepY), 0, H - 1)));
    let bestScore = -Infinity, bestIx = 8, bestIy = 8;
    for (let ix = 0; ix < 16; ix += 1) for (let iy = 0; iy < 16; iy += 1) {
      const xs = xsByIx[ix], ys = ysByIy[iy];
      let outline = 0, fringe = 0;
      for (let y = 0; y < vh; y += 1) {
        const row = ys[y] * W;
        for (let x = 0; x < vw; x += 1) {
          const k = (row + xs[x]) * 4, r = arr[k], g = arr[k + 1], b = arr[k + 2], a = arr[k + 3];
          if (alphaMode) {
            if (a >= 128 && r < 45 && g < 45 && b < 45) outline += 1;
            if (a >= 16 && a < 240) fringe += 1;
          } else {
            if (r < 45 && g < 45 && b < 45) outline += 1;
            if (!(r > 220 && g < 40 && b > 220) && r > 125 && b > 125 && g < Math.min(r, b) - 40) fringe += 1;
          }
        }
      }
      const score = outline * 1.4 - fringe * 7;
      if (score > bestScore) { bestScore = score; bestIx = ix; bestIy = iy; }
    }
    const ox = (bestIx + 0.5) / 16, oy = (bestIy + 0.5) / 16, slot = new Uint8Array(vw * vh * 3);
    let bg: Uint8Array;
    let fgCount = 0, leakCount = 0, x0s = vw, x1s = -1, y0s = vh, y1s = -1;
    if (alphaMode) {
      bg = new Uint8Array(vw * vh);
      for (let x = 0; x < vw; x += 1) {
        const raw = xOrigin + (x + ox) * stepX, outOfSlot = raw < sxLo || raw > sxHi, sx = clamp(Math.round(raw), sxLo, sxHi);
        for (let y = 0; y < vh; y += 1) {
          const p = y * vw + x, o = p * 3;
          if (outOfSlot) { bg[p] = 1; continue; }
          const k = (clamp(Math.round(yOrigin + (y + oy) * stepY), 0, H - 1) * W + sx) * 4;
          const a = arr[k + 3]!;
          if (a < 128) { bg[p] = 1; continue; }
          slot[o] = arr[k]!; slot[o + 1] = arr[k + 1]!; slot[o + 2] = arr[k + 2]!;
          fgCount += 1;
          if (a < 240) leakCount += 1;
          if (x < x0s) x0s = x; if (x > x1s) x1s = x; if (y < y0s) y0s = y; if (y > y1s) y1s = y;
        }
      }
    } else {
      for (let x = 0; x < vw; x += 1) {
        const raw = xOrigin + (x + ox) * stepX, outOfSlot = raw < sxLo || raw > sxHi, sx = clamp(Math.round(raw), sxLo, sxHi);
        for (let y = 0; y < vh; y += 1) {
          const o = (y * vw + x) * 3;
          if (outOfSlot) { slot[o] = 255; slot[o + 1] = 0; slot[o + 2] = 255; }
          else { const k = (clamp(Math.round(yOrigin + (y + oy) * stepY), 0, H - 1) * W + sx) * 4; slot[o] = arr[k]; slot[o + 1] = arr[k + 1]; slot[o + 2] = arr[k + 2]; }
        }
      }
      const rawSlot = slot.slice();
      bg = keyAutoSlot(slot, vw, vh);
      for (let y = 0; y < vh; y += 1) for (let x = 0; x < vw; x += 1) {
        const p = y * vw + x;
        if (bg[p]) continue;
        fgCount += 1;
        const r = rawSlot[p * 3], g = rawSlot[p * 3 + 1], b = rawSlot[p * 3 + 2];
        if (r > 155 && b > 155 && g < Math.min(r, b) - 55 && Math.abs(r - b) < 55) leakCount += 1;
        if (x < x0s) x0s = x; if (x > x1s) x1s = x; if (y < y0s) y0s = y; if (y > y1s) y1s = y;
      }
    }
    leaks.push(fgCount > 0 ? (100 * leakCount) / fgCount : 0);
    let vSum = 0, vCount = 0;
    for (let y = 0; y < vh; y += 1) {
      const ya = clamp(Math.round(yOrigin + (y + oy + 0.36) * stepY), 0, H - 1), yb = clamp(Math.round(yOrigin + (y + oy + 0.64) * stepY), 0, H - 1);
      for (let x = 0; x < vw; x += 1) {
        const xa = clamp(Math.round(xOrigin + (x + ox + 0.36) * stepX), 0, W - 1), xb = clamp(Math.round(xOrigin + (x + ox + 0.64) * stepX), 0, W - 1);
        const ia = (ya * W + xa) * 4, ib = (yb * W + xb) * 4;
        vSum += Math.abs(arr[ia] - arr[ib]) + Math.abs(arr[ia + 1] - arr[ib + 1]) + Math.abs(arr[ia + 2] - arr[ib + 2])
          + (alphaMode ? Math.abs(arr[ia + 3] - arr[ib + 3]) : 0);
        vCount += alphaMode ? 4 : 3;
      }
    }
    vars.push(vCount > 0 ? vSum / vCount : 0);
    if (fgCount === 0) { frameStats[i] = { frame: i + 1, h: 0, w: 0, footY: null }; continue; }
    const bandH = Math.max(2, Math.floor((y1s - y0s) * 0.35));
    let hxSum = 0, hxCount = 0;
    for (let y = y0s; y < Math.min(vh, y0s + bandH); y += 1) for (let x = x0s; x <= x1s; x += 1) if (!bg[y * vw + x]) { hxSum += x; hxCount += 1; }
    const dx = Math.round(cell * 0.5 - (hxCount > 0 ? hxSum / hxCount : 0));
    const liftVpx = preserveAirLift ? Math.round((stripMaxY - maxY) / stepY) : 0;
    pending[i] = { slot, bg, x0s, x1s, y0s, y1s, dx, liftVpx };
  }
  for (let i = 0; i < 4; i += 1) {
    const entry = pending[i];
    if (!entry) continue;
    const rawDy = preserveAirLift ? footY - entry.y1s - entry.liftVpx : footY - entry.y1s;
    const dy = Math.max(rawDy, -entry.y0s);
    const cellRgba = new Uint8Array(cell * cell * 4);
    for (let y = entry.y0s; y <= entry.y1s; y += 1) {
      const ty = y + dy;
      if (ty < 0 || ty >= cell) continue;
      for (let x = entry.x0s; x <= entry.x1s; x += 1) {
        const tx = x + entry.dx, p = y * vw + x;
        if (tx < 0 || tx >= cell || entry.bg[p]) continue;
        const d = (ty * cell + tx) * 4;
        cellRgba[d] = entry.slot[p * 3]; cellRgba[d + 1] = entry.slot[p * 3 + 1]; cellRgba[d + 2] = entry.slot[p * 3 + 2]; cellRgba[d + 3] = 255;
      }
    }
    writeStripFrame(stripRgba, cell, i, cellRgba);
    const cb = bboxOf(cellRgba, cell, cell);
    frameStats[i] = { frame: i + 1, h: cb ? cb.y1 - cb.y0 + 1 : 0, w: cb ? cb.x1 - cb.x0 + 1 : 0, y0: cb ? cb.y0 : 0, y1: cb ? cb.y1 : 0, footY: cb ? cb.y1 : null };
  }
  const frames = frameStats.filter((f): f is FrameStat => f !== undefined);
  alignAutoStrip(stripRgba, cell);
  return {
    archetype, layout: '1x4-auto-pitch', grid: meta.grid, cell,
    leak_pct: round2(leaks.reduce((a, b) => a + b, 0) / Math.max(1, leaks.length)),
    var_score: round2(vars.reduce((a, b) => a + b, 0) / Math.max(1, vars.length)),
    floatingFootAlert: floatingFootAlert(frames.map((f) => f.footY ?? null)),
    backgroundMode: alphaMode ? 'alpha' : 'magenta',
    lowPitchAlert: isLowPitch(stepX, stepY),
    nativePitch: [round2(stepX), round2(stepY)], frames,
    strip: { width: cell * 4, height: cell, rgba: stripRgba },
  };
}

function readStripFrame(stripRgba: Uint8Array, cell: number, index: number, width = cell * 4): Uint8Array {
  const out = new Uint8Array(cell * cell * 4);
  for (let y = 0; y < cell; y += 1) {
    const start = (y * width + index * cell) * 4;
    out.set(stripRgba.subarray(start, start + cell * 4), y * cell * 4);
  }
  return out;
}

function writeStripFrame(stripRgba: Uint8Array, cell: number, index: number, frame: Uint8Array, width = cell * 4): void {
  for (let y = 0; y < cell; y += 1) {
    stripRgba.set(frame.subarray(y * cell * 4, (y + 1) * cell * 4), (y * width + index * cell) * 4);
  }
}

function shiftPixels(src: Uint8Array, w: number, h: number, dx: number, dy: number): Uint8Array {
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    const sy = y - dy; if (sy < 0 || sy >= h) continue;
    for (let x = 0; x < w; x += 1) {
      const sx = x - dx; if (sx < 0 || sx >= w) continue;
      const s = (sy * w + sx) * 4, d = (y * w + x) * 4;
      out[d] = src[s]; out[d + 1] = src[s + 1]; out[d + 2] = src[s + 2]; out[d + 3] = src[s + 3];
    }
  }
  return out;
}

function findCoreDx(ref: Uint8Array, cur: Uint8Array, cell: number, refY0: number, curY0: number, refH: number, maxShift = 2): number {
  const bandStart = Math.round(refH * 0.35), bandEnd = Math.round(refH * 0.72);
  const bh = Math.min(Math.min(cell, refY0 + bandEnd) - (refY0 + bandStart), Math.min(cell, curY0 + bandEnd) - (curY0 + bandStart));
  if (bh < 4) return 0;
  const ry0 = refY0 + bandStart, cy0 = curY0 + bandStart;
  let bestDx = 0, bestCost = Infinity;
  for (let dx = -maxShift; dx <= maxShift; dx += 1) {
    let union = 0, xor = 0, rgbDiff = 0;
    for (let y = 0; y < bh; y += 1) for (let x = 0; x < cell; x += 1) {
      const rOn = ref[((ry0 + y) * cell + x) * 4 + 3] > 0, sx = x - dx;
      const cOn = sx >= 0 && sx < cell && cur[((cy0 + y) * cell + sx) * 4 + 3] > 0;
      if (rOn || cOn) union += 1; if (rOn !== cOn) xor += 1;
      if (rOn && cOn) { const ri = ((ry0 + y) * cell + x) * 4, ci = ((cy0 + y) * cell + sx) * 4; rgbDiff += Math.abs(ref[ri] - cur[ci]) + Math.abs(ref[ri + 1] - cur[ci + 1]) + Math.abs(ref[ri + 2] - cur[ci + 2]); }
    }
    if (union === 0) continue;
    const cost = (xor * 140 + rgbDiff) / union + Math.abs(dx) * 0.15;
    if (cost < bestCost) { bestCost = cost; bestDx = dx; }
  }
  return bestDx;
}

function autoDetectNeckY(ref: Uint8Array, cell: number, y0: number, refH: number, ratio: number): number {
  const searchLo = Math.max(y0 + 4, y0 + Math.round(refH * Math.max(0.24, ratio - 0.1))), searchHi = Math.min(cell - 4, y0 + Math.round(refH * Math.min(0.58, ratio + 0.08)));
  const rowWidth = (y: number): number => { let c = 0; for (let x = 0; x < cell; x += 1) if (ref[(y * cell + x) * 4 + 3] > 0) c += 1; return c; };
  let bestY = y0 + Math.round(refH * ratio), bestScore = Infinity; const targetY = y0 + refH * ratio;
  for (let y = searchLo; y <= searchHi; y += 1) {
    const wCur = rowWidth(y); let above = 0, aboveN = 0, below = 0, belowN = 0;
    for (let yy = Math.max(y0, y - 3); yy < y; yy += 1) { above += rowWidth(yy); aboveN += 1; }
    for (let yy = y + 1; yy < Math.min(cell, y + 4); yy += 1) { below += rowWidth(yy); belowN += 1; }
    const score = wCur - 0.5 * ((aboveN > 0 ? above / aboveN : wCur) + (belowN > 0 ? below / belowN : wCur)) + Math.abs(y - targetY) * 0.45;
    if (score < bestScore) { bestScore = score; bestY = y; }
  }
  return bestY;
}

/** Optional rigid head/hat lock (stabilize_strip.py port) + whole-body core-band X alignment. */
function stabilizeStrip(strip: RgbaImage, cell: number, lockHead: boolean, headRatioOverride?: number): { strip: RgbaImage; neckY: number | null; appliedDx: number[] } {
  const n = Math.floor(strip.width / cell), headRatio = headRatioOverride ?? HEAD_RATIO_BY_CELL[cell] ?? 0.4;
  const frames = Array.from({ length: n }, (_, i) => readStripFrame(strip.rgba, cell, i, strip.width));
  const boxes = frames.map((fr) => bboxOf(fr, cell, cell)), y0s = boxes.map((b) => (b ? b.y0 : 0)), hs = boxes.map((b) => (b ? b.y1 - b.y0 + 1 : 0));
  const ref = frames[0], appliedDx: number[] = [], aligned: Uint8Array[] = [];
  for (let i = 0; i < n; i += 1) {
    if (i === 0) { appliedDx.push(0); aligned.push(frames[0].slice()); continue; }
    const dx = findCoreDx(ref, frames[i], cell, y0s[0], y0s[i], hs[0], 2);
    appliedDx.push(dx); aligned.push(dx === 0 ? frames[i].slice() : shiftPixels(frames[i], cell, cell, dx, 0));
  }
  let neckY: number | null = null;
  if (lockHead) {
    neckY = autoDetectNeckY(aligned[0], cell, y0s[0], hs[0], headRatio);
    for (let i = 1; i < n; i += 1) {
      const bob = y0s[i] - y0s[0], cur = aligned[i], clearEnd = Math.max(0, Math.min(cell, neckY + bob));
      for (let p = 0; p < clearEnd * cell * 4; p += 1) cur[p] = 0;
      for (let y = 0; y <= neckY; y += 1) {
        const ty = y + bob; if (ty < 0 || ty >= cell) continue;
        for (let x = 0; x < cell; x += 1) {
          const s = (y * cell + x) * 4, d = (ty * cell + x) * 4; if (aligned[0][s + 3] === 0) continue;
          cur[d] = aligned[0][s]; cur[d + 1] = aligned[0][s + 1]; cur[d + 2] = aligned[0][s + 2]; cur[d + 3] = aligned[0][s + 3];
        }
      }
    }
  }
  const out = new Uint8Array(n * cell * cell * 4);
  for (let i = 0; i < n; i += 1) writeStripFrame(out, cell, i, aligned[i], strip.width);
  return { strip: { width: cell * n, height: cell, rgba: out }, neckY, appliedDx };
}

/** Full extractor: auto-detects 2x4 vs 1x2 vs 1x4, auto-pitch for side_chibi_64, optional lock-head. */
export function extractNb3(img: RgbaImage, options: ExtractOptions): ExtractResult {
  const { archetype } = options;
  const alphaMode = hasTransparentBackground(img);
  let layout = options.layout ?? 'auto';
  if (archetype === 'quad_pet_64' && (layout === '1x4' || layout === '1x2')) throw new Error(`${layout} layout unsupported for archetype quad_pet_64 (use auto or 2x4)`);
  if (layout === 'auto') {
    if (img.width / Math.max(1, img.height) < 1.5) {
      layout = archetype in ARCH_GRID_2X4 ? '2x4' : archetype in ARCH_GRID_1X2 ? '1x2' : '1x4';
    } else {
      layout = '1x4';
    }
  }
  let result: ExtractResult;
  if (archetype === 'quad_pet_64') result = extract8FramesQuad2x4(img, alphaMode);
  else if (layout === '1x2') {
    if (!(archetype in ARCH_GRID_1X2)) throw new Error(`1x2 layout unsupported for archetype ${archetype}`);
    result = extract2Frames(img, archetype as keyof typeof ARCH_GRID_1X2, alphaMode);
  } else if (layout === '2x4') {
    if (!(archetype in ARCH_GRID_2X4)) throw new Error(`2x4 layout unsupported for archetype ${archetype}`);
    result = extract8Frames2x4(img, archetype as Exclude<keyof typeof ARCH_GRID_2X4, 'quad_pet_64'>, alphaMode);
  } else if (options.autoPitch || archetype === 'side_chibi_64') result = extract4FramesAutoPitch(img, archetype, options.preserveAirLift === true, alphaMode);
  else result = extract4Frames(img, archetype, alphaMode);
  if (options.lockHead) {
    const locked = stabilizeStrip(result.strip, result.cell, true, options.headRatio);
    result = { ...result, lockHead: { neckY: locked.neckY ?? 0, appliedDx: locked.appliedDx }, strip: locked.strip };
  }
  return result;
}

export function extractFromPng(pngBytes: Uint8Array, options: ExtractOptions): ExtractResult {
  return extractNb3(decodePng(pngBytes, { maxDimension: 8192 }), options);
}

export function encodeRgbaPng(img: RgbaImage): Uint8Array {
  return encodePng(img.width, img.height, img.rgba);
}
