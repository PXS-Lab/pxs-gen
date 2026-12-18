/**
 * Indexed palette quantization, 1D LUT PNG encode/decode, runtime palette swap,
 * and Track A hue-clustering mapper to `1/2/3 + #` part JSON.
 *
 * Zero external runtime deps: uses node:zlib + packages/workspace/src/png.ts.
 */

import { deflateSync } from 'node:zlib';

import { decodePng, encodePng } from './png.ts';

export type Rgb = readonly [number, number, number];
export type SemanticGroup = 'hair' | 'skin' | 'outfit' | 'accent' | 'outline';

export const SEMANTIC_GROUPS: readonly SemanticGroup[] = ['hair', 'skin', 'outfit', 'accent', 'outline'];

export interface PaletteEntry {
  index: number;
  rgb: Rgb;
  hex: string;
  group: SemanticGroup;
  count: number;
}

export interface IndexedImage {
  width: number;
  height: number;
  /** Palette index per pixel (0..palette.length-1), or `transparentIndex` for alpha < 128. */
  indices: Uint8Array;
  transparentIndex: number;
  palette: PaletteEntry[];
  groups: Record<SemanticGroup, number[]>;
  telemetry: {
    colors: number;
    mse: number;
    maxError: number;
    opaquePixels: number;
  };
}

export interface QuantizeOptions {
  /** Target palette size, clamped to [8, 24] (or unique opaque color count if smaller). */
  colors?: number;
  iterations?: number;
  sampleLimit?: number;
}

function toHex(rgb: Rgb): string {
  return `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

function luminance(r: number, g: number, b: number): number {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function nearestIndex(r: number, g: number, b: number, palette: Rgb[]): number {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < palette.length; i += 1) {
    const p = palette[i];
    const dr = r - p[0];
    const dg = g - p[1];
    const db = b - p[2];
    const dist = dr * dr + dg * dg + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
}

function classifyGroup(rgb: Rgb): SemanticGroup {
  const [r, g, b] = rgb;
  const { h, s } = rgbToHsv(r, g, b);
  const lum = luminance(r, g, b);
  if (lum < 0.16 || (lum < 0.24 && s < 0.28)) return 'outline';
  if (h >= 5 && h <= 45 && s >= 0.15 && s <= 0.58 && lum >= 0.42) return 'skin';
  if (h <= 45 && lum < 0.52 && s >= 0.18) return 'hair';
  if (s >= 0.5 && lum >= 0.32) return 'accent';
  if (s < 0.22 && lum < 0.48) return 'hair';
  return 'outfit';
}

/**
 * Optional 8-24 color indexed palette quantizer (deterministic k-means in RGB)
 * mapping clusters to semantic groups hair/skin/outfit/accent/outline.
 */
export function quantizeToIndexed(
  rgba: Uint8Array,
  width: number,
  height: number,
  options: QuantizeOptions = {},
): IndexedImage {
  const total = width * height;
  const targetK = Math.max(8, Math.min(24, Math.round(options.colors ?? 16)));
  const iterations = Math.max(0, Math.min(12, options.iterations ?? 4));
  const sampleLimit = Math.max(256, options.sampleLimit ?? 24000);
  const opaque: number[] = [];
  for (let i = 0; i < total; i += 1) if (rgba[i * 4 + 3] >= 128) opaque.push(i);
  if (opaque.length === 0) {
    const palette: PaletteEntry[] = Array.from({ length: targetK }, (_, index) => ({
      index, rgb: [0, 0, 0], hex: '#000000', group: 'outline', count: 0,
    }));
    const groups: Record<SemanticGroup, number[]> = { hair: [], skin: [], outfit: [], accent: [], outline: palette.map((p) => p.index) };
    return {
      width, height, indices: new Uint8Array(total).fill(targetK), transparentIndex: targetK,
      palette, groups, telemetry: { colors: targetK, mse: 0, maxError: 0, opaquePixels: 0 },
    };
  }

  // Deterministic stratified sample for k-means fitting.
  const step = Math.max(1, Math.floor(opaque.length / sampleLimit));
  const samples: Rgb[] = [];
  for (let i = 0; i < opaque.length; i += step) {
    const p = opaque[i] * 4;
    samples.push([rgba[p], rgba[p + 1], rgba[p + 2]]);
  }
  const unique = new Map<number, Rgb>();
  for (const [r, g, b] of samples) unique.set((r << 16) | (g << 8) | b, [r, g, b]);
  const uniqueColors = [...unique.values()];
  const k = Math.min(targetK, uniqueColors.length);

  // Farthest-point seeding (deterministic): start at mean, then maximize min distance.
  const centroids: Rgb[] = [];
  const mean: [number, number, number] = [0, 0, 0];
  for (const [r, g, b] of samples) {
    mean[0] += r;
    mean[1] += g;
    mean[2] += b;
  }
  centroids.push([Math.round(mean[0] / samples.length), Math.round(mean[1] / samples.length), Math.round(mean[2] / samples.length)]);
  const minDist = new Float64Array(samples.length).fill(Infinity);
  while (centroids.length < k) {
    let farIdx = 0;
    let farDist = -1;
    const last = centroids[centroids.length - 1];
    for (let i = 0; i < samples.length; i += 1) {
      const s = samples[i];
      const d = (s[0] - last[0]) ** 2 + (s[1] - last[1]) ** 2 + (s[2] - last[2]) ** 2;
      if (d < minDist[i]) minDist[i] = d;
      if (minDist[i] > farDist) {
        farDist = minDist[i];
        farIdx = i;
      }
    }
    if (farDist <= 0) break;
    centroids.push([samples[farIdx][0], samples[farIdx][1], samples[farIdx][2]]);
  }

  // Lloyd iterations on the sample set.
  const sums = new Float64Array(k * 4);
  for (let it = 0; it < iterations && centroids.length > 1; it += 1) {
    sums.fill(0);
    for (const s of samples) {
      const idx = nearestIndex(s[0], s[1], s[2], centroids);
      sums[idx * 4] += s[0];
      sums[idx * 4 + 1] += s[1];
      sums[idx * 4 + 2] += s[2];
      sums[idx * 4 + 3] += 1;
    }
    for (let i = 0; i < centroids.length; i += 1) {
      const count = sums[i * 4 + 3];
      if (count > 0) {
        centroids[i] = [
          Math.round(sums[i * 4] / count),
          Math.round(sums[i * 4 + 1] / count),
          Math.round(sums[i * 4 + 2] / count),
        ];
      }
    }
  }

  // Guarantee the documented 8..24 indexed palette size even for low-color sprites.
  while (centroids.length < 8) centroids.push(centroids[centroids.length - 1] ?? [0, 0, 0]);
  // Sort palette by luminance (dark -> light) for stable semantic ordering.
  centroids.sort((a, b) => luminance(a[0], a[1], a[2]) - luminance(b[0], b[1], b[2]));
  const indices = new Uint8Array(total);
  const counts = new Array<number>(centroids.length).fill(0);
  const cache = new Map<number, number>();
  let sqErrSum = 0;
  let maxError = 0;
  for (let i = 0; i < total; i += 1) {
    if (rgba[i * 4 + 3] < 128) {
      indices[i] = centroids.length;
      continue;
    }
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];
    const key = (r << 16) | (g << 8) | b;
    let idx = cache.get(key);
    if (idx === undefined) {
      idx = nearestIndex(r, g, b, centroids);
      cache.set(key, idx);
    }
    indices[i] = idx;
    counts[idx] += 1;
    const c = centroids[idx];
    const dr = r - c[0];
    const dg = g - c[1];
    const db = b - c[2];
    const sq = dr * dr + dg * dg + db * db;
    sqErrSum += sq;
    if (sq > maxError) maxError = sq;
  }

  const palette: PaletteEntry[] = centroids.map((rgb, index) => ({
    index,
    rgb,
    hex: toHex(rgb),
    group: classifyGroup(rgb),
    count: counts[index],
  }));
  const groups: Record<SemanticGroup, number[]> = { hair: [], skin: [], outfit: [], accent: [], outline: [] };
  for (const entry of palette) groups[entry.group].push(entry.index);
  // Guarantee an outline anchor from the darkest cluster if heuristics found none.
  if (groups.outline.length === 0 && palette.length > 0) {
    const darkest = palette.reduce((best, cur) => (luminance(...cur.rgb) < luminance(...best.rgb) ? cur : best), palette[0]);
    for (const g of SEMANTIC_GROUPS) groups[g] = groups[g].filter((i) => i !== darkest.index);
    darkest.group = 'outline';
    groups.outline.push(darkest.index);
  }

  return {
    width,
    height,
    indices,
    transparentIndex: palette.length,
    palette,
    groups,
    telemetry: {
      colors: palette.length,
      mse: sqErrSum / Math.max(1, opaque.length),
      maxError: Math.sqrt(maxError),
      opaquePixels: opaque.length,
    },
  };
}

/** Render an indexed image with its own palette, or with a target palette (same length). */
export function renderIndexedRgba(indexed: IndexedImage, targetPalette?: ReadonlyArray<Rgb>): { width: number; height: number; rgba: Uint8Array } {
  const colors = targetPalette ?? indexed.palette.map((p) => p.rgb);
  if (colors.length !== indexed.palette.length) {
    throw new Error(`target palette length ${colors.length} does not match indexed palette length ${indexed.palette.length}`);
  }
  const out = new Uint8Array(indexed.width * indexed.height * 4);
  for (let i = 0; i < indexed.indices.length; i += 1) {
    const idx = indexed.indices[i];
    if (idx === indexed.transparentIndex || idx >= colors.length) continue;
    const color = colors[idx];
    out[i * 4] = color[0];
    out[i * 4 + 1] = color[1];
    out[i * 4 + 2] = color[2];
    out[i * 4 + 3] = 255;
  }
  return { width: indexed.width, height: indexed.height, rgba: out };
}

/** Runtime palette-swap helper: keep indices, swap colors to the target palette. */
export function applyPaletteSwap(indexed: IndexedImage, targetPalette: ReadonlyArray<Rgb>): { width: number; height: number; rgba: Uint8Array } {
  return renderIndexedRgba(indexed, targetPalette);
}

// --- PNG color-type 3 (indexed) encoder -------------------------------------

const PNG_SIGNATURE = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const name = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

/** Encodes a true palette-indexed PNG (color type 3, 8-bit, PLTE + tRNS). */
export function encodeIndexedPng(indexed: IndexedImage): Uint8Array {
  const { width, height, palette, indices, transparentIndex } = indexed;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 3;
  const plte = Buffer.alloc((palette.length + 1) * 3);
  for (let i = 0; i < palette.length; i += 1) {
    plte[i * 3] = palette[i].rgb[0];
    plte[i * 3 + 1] = palette[i].rgb[1];
    plte[i * 3 + 2] = palette[i].rgb[2];
  }
  const trns = Buffer.alloc(palette.length + 1, 255);
  trns[transparentIndex] = 0;
  const raw = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width + 1)] = 0;
    for (let x = 0; x < width; x += 1) raw[y * (width + 1) + 1 + x] = indices[y * width + x];
  }
  return Uint8Array.from(Buffer.concat([
    PNG_SIGNATURE,
    pngChunk('IHDR', ihdr),
    pngChunk('PLTE', plte),
    pngChunk('tRNS', trns),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', new Uint8Array()),
  ]));
}

// --- 1D LUT palette.png -----------------------------------------------------

/** Encodes a 1D horizontal LUT PNG (width = palette.length, height = 1). */
export function encodePaletteLut(palette: ReadonlyArray<Rgb>): Uint8Array {
  if (palette.length < 1 || palette.length > 256) throw new Error('palette LUT must have 1..256 colors');
  const rgba = new Uint8Array(palette.length * 4);
  for (let i = 0; i < palette.length; i += 1) {
    rgba[i * 4] = palette[i][0];
    rgba[i * 4 + 1] = palette[i][1];
    rgba[i * 4 + 2] = palette[i][2];
    rgba[i * 4 + 3] = 255;
  }
  return encodePng(palette.length, 1, rgba);
}

/** Decodes a 1D LUT palette.png back into RGB entries. */
export function decodePaletteLut(bytes: Uint8Array): Rgb[] {
  const png = decodePng(bytes, { maxDimension: 512 });
  if (png.height !== 1 && png.width !== 1) {
    throw new Error(`palette LUT must be 1D (N x 1 or 1 x N), got ${png.width}x${png.height}`);
  }
  const count = Math.max(png.width, png.height);
  const out: Rgb[] = [];
  for (let i = 0; i < count; i += 1) out.push([png.rgba[i * 4], png.rgba[i * 4 + 1], png.rgba[i * 4 + 2]]);
  return out;
}

// --- Track A hue clustering -> 1/2/3 + # part JSON --------------------------

export type PartSymbol = '.' | '#' | '1' | '2' | '3';

export interface PartJson {
  id: string;
  slot: string;
  anchor: { x: number; y: number };
  grid: string[];
}

export interface PartMapperOptions {
  id: string;
  slot: string;
  anchor?: { x: number; y: number };
  trim?: boolean;
}

/**
 * Maps an extracted isolated part sprite to Track A modular part JSON using
 * hue clustering (dominant material hue) + outline detection + 3-tone luminance tiers.
 * Emits only `1` (dark), `2` (mid), `3` (light), `#` (ink outline), `.` (transparent).
 */
export function partJsonFromRgba(
  image: { width: number; height: number; rgba: Uint8Array },
  options: PartMapperOptions,
): PartJson {
  const { width, height, rgba } = image;
  // Crop transparent border.
  let bx0 = options.trim === false ? 0 : width;
  let by0 = options.trim === false ? 0 : height;
  let bx1 = options.trim === false ? width - 1 : -1;
  let by1 = options.trim === false ? height - 1 : -1;
  if (options.trim !== false) {
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (rgba[(y * width + x) * 4 + 3] >= 128) {
          if (x < bx0) bx0 = x;
          if (x > bx1) bx1 = x;
          if (y < by0) by0 = y;
          if (y > by1) by1 = y;
        }
      }
    }
    if (bx1 < bx0 || by1 < by0) throw new Error('part image has no opaque pixels');
  }
  const outW = bx1 - bx0 + 1;
  const outH = by1 - by0 + 1;
  const isFg = (x: number, y: number): boolean => {
    const sx = bx0 + x;
    const sy = by0 + y;
    return sx >= 0 && sx < width && sy >= 0 && sy < height && rgba[(sy * width + sx) * 4 + 3] >= 128;
  };

  interface Px { lum: number; h: number; s: number; outline: boolean; match: boolean }
  const pixels: Array<Px | null> = new Array(outW * outH).fill(null);
  const hueBins = new Array<number>(12).fill(0);
  for (let y = 0; y < outH; y += 1) {
    for (let x = 0; x < outW; x += 1) {
      if (!isFg(x, y)) continue;
      const si = ((by0 + y) * width + bx0 + x) * 4;
      const r = rgba[si];
      const g = rgba[si + 1];
      const b = rgba[si + 2];
      const lum = luminance(r, g, b);
      const { h, s } = rgbToHsv(r, g, b);
      const boundary = !isFg(x - 1, y) || !isFg(x + 1, y) || !isFg(x, y - 1) || !isFg(x, y + 1);
      const outline = lum < 0.14 || (boundary && lum < 0.30);
      pixels[y * outW + x] = { lum, h, s, outline, match: true };
      if (!outline && s >= 0.15 && lum >= 0.18) {
        const bin = Math.floor(((((h + 15) % 360) + 360) % 360) / 30);
        hueBins[bin] += s * Math.max(0.25, lum);
      }
    }
  }
  // Dominant material hue cluster (hue clustering keeps the primary ramp coherent).
  let dominantBin = 0;
  for (let i = 1; i < 12; i += 1) if (hueBins[i] > hueBins[dominantBin]) dominantBin = i;
  const dominantHue = dominantBin * 30 + 15;
  const hueDistance = (a: number, b: number): number => {
    const d = Math.abs(a - b) % 360;
    return d > 180 ? 360 - d : d;
  };
  const primaryLums: number[] = [];
  const accentLums: number[] = [];
  for (const px of pixels) {
    if (!px || px.outline) continue;
    px.match = px.s < 0.25 || hueDistance(px.h, dominantHue) <= 60;
    (px.match ? primaryLums : accentLums).push(px.lum);
  }
  const lumaClusters = (values: number[]): [number, number, number] => {
    if (values.length === 0) return [0, 0, 1];
    let min = Infinity;
    let max = -Infinity;
    for (const v of values) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
    const span = max - min;
    const centers: [number, number, number] = [min + span / 6, min + span / 2, max - span / 6];
    for (let it = 0; it < 4; it += 1) {
      const sums = [0, 0, 0];
      const counts = [0, 0, 0];
      for (const v of values) {
        const idx = v <= (centers[0] + centers[1]) / 2 ? 0 : v <= (centers[1] + centers[2]) / 2 ? 1 : 2;
        sums[idx] += v;
        counts[idx] += 1;
      }
      for (let i = 0; i < 3; i += 1) if (counts[i] > 0) centers[i] = sums[i] / counts[i];
    }
    return centers;
  };
  const tier = (lum: number, centers: [number, number, number]): '1' | '2' | '3' => {
    const d0 = Math.abs(lum - centers[0]);
    const d1 = Math.abs(lum - centers[1]);
    const d2 = Math.abs(lum - centers[2]);
    return d0 <= d1 && d0 <= d2 ? '1' : d1 <= d2 ? '2' : '3';
  };
  const primaryCenters = lumaClusters(primaryLums);
  const accentCenters = lumaClusters(accentLums);
  const grid: string[] = [];
  for (let y = 0; y < outH; y += 1) {
    let row = '';
    for (let x = 0; x < outW; x += 1) {
      const px = pixels[y * outW + x];
      if (!px) {
        row += '.';
      } else if (px.outline) {
        row += '#';
      } else if (px.match || accentLums.length === 0) {
        row += tier(px.lum, primaryCenters);
      } else {
        row += tier(px.lum, accentCenters);
      }
    }
    grid.push(row);
  }
  return {
    id: options.id,
    slot: options.slot,
    anchor: options.anchor ?? { x: Math.floor(outW / 2), y: Math.floor(outH / 2) },
    grid,
  };
}
