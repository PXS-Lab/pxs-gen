import type { CharacterBundle, DirectionId, Pxs2DSymbolDef, RGBA } from '@pxs-gen/protocol';
import { SCHEMA_VERSION } from '@pxs-gen/protocol';
import { compilePixelCharacter } from '@pxs-gen/pixel';
import { CraftError, buildShadeLookup, type CraftFrame } from '@pxs-gen/craft';

import type { PocPalette, RgbaImage } from '../lib.ts';

export type { RgbaImage };

export type CraftTier = 48 | 72 | 128 | 256;

export interface ImportConceptOptions {
  readonly targetSize: CraftTier;
  readonly allowedSlots: readonly string[];
  readonly slotCenters: Readonly<Record<string, RGBA>>;
  readonly faceGuard?: 'none' | 'semantic';
  readonly faceRegion?: readonly [number, number, number, number];
  readonly spurPolicy?: 'remove' | 'keep';
}

export interface ImportReport {
  sourceWidth: number;
  sourceHeight: number;
  detectedPitch: number;
  detectedOffset: readonly [number, number];
  snapped: boolean;
  opaqueCount: number;
  slotPixelCounts: Readonly<Record<string, number>>;
  spurRemoved: number;
  lCornerFilled: number;
  touchesBorder: boolean;
  faceGuard: 'none' | 'semantic';
}

export interface ImportConceptResult {
  readonly width: CraftTier;
  readonly height: CraftTier;
  readonly grid: string[];
  readonly symbols: Readonly<Record<string, Pxs2DSymbolDef>>;
  readonly report: ImportReport;
}

export type ImportErrorCode =
  | 'IMPORT_INPUT_INVALID'
  | 'IMPORT_SLOT_UNDEFINED'
  | 'IMPORT_EMPTY'
  | 'IMPORT_FACE_REGION_INVALID'
  | 'IMPORT_NORMALIZE_UNSTABLE';

export class ImportError extends Error {
  readonly code: ImportErrorCode;
  readonly details?: unknown;

  constructor(code: ImportErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'ImportError';
    this.code = code;
    this.details = details;
  }
}

function fail(code: ImportErrorCode, message: string, details?: unknown): never {
  throw new ImportError(code, message, details);
}

const ID_RE = /^[a-z0-9][a-z0-9_.-]{0,63}$/;
const ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const TIERS = new Set<number>([48, 72, 128, 256]);
const DEFAULT_FACE_REGION: readonly [number, number, number, number] = [0.35, 0.08, 0.65, 0.3];

export const CONCEPT_DIRECTIONS: readonly DirectionId[] = ['e', 'ne', 'n', 's', 'se', 'w', 'sw', 'nw'];

const EPSILON = 216 / 24389;
const KAPPA = 24389 / 27;
const WHITE = [0.95047, 1.0, 1.08883] as const;

function validateImage(image: RgbaImage): void {
  if (
    !image
    || !Number.isInteger(image.width)
    || !Number.isInteger(image.height)
    || image.width < 1
    || image.height < 1
    || !image.rgba
    || image.rgba.length !== image.width * image.height * 4
  ) {
    fail('IMPORT_INPUT_INVALID', 'image must have positive integer dimensions and width*height*4 rgba bytes');
  }
}

export function srgbToLab(rgba: RGBA): readonly [number, number, number] {
  const linear = (channel: number): number => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const r = linear(rgba[0]);
  const g = linear(rgba[1]);
  const b = linear(rgba[2]);
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / WHITE[0];
  const y = (0.2126729 * r + 0.7151522 * g + 0.072175 * b) / WHITE[1];
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / WHITE[2];
  const f = (value: number): number => (value > EPSILON ? Math.cbrt(value) : (KAPPA * value + 16) / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function luminanceAt(image: RgbaImage, x: number, y: number): number {
  const offset = (y * image.width + x) * 4;
  return 0.2126 * image.rgba[offset] + 0.7152 * image.rgba[offset + 1] + 0.0722 * image.rgba[offset + 2];
}

function alphaAt(image: RgbaImage, x: number, y: number): number {
  return image.rgba[(y * image.width + x) * 4 + 3];
}

export interface DetectedPixelGrid {
  pitch: number;
  offset: readonly [number, number];
  score: number;
  snapDeviation: number;
}

function lowerMedian(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)];
}

function blockDeviation(image: RgbaImage, pitch: number, offsetX: number, offsetY: number): number {
  const deviations: number[] = [];
  for (let by = offsetY; by + pitch <= image.height; by += pitch) {
    for (let bx = offsetX; bx + pitch <= image.width; bx += pitch) {
      const min = [255, 255, 255, 255];
      const max = [0, 0, 0, 0];
      for (let y = by; y < by + pitch; y += 1) {
        for (let x = bx; x < bx + pitch; x += 1) {
          const base = (y * image.width + x) * 4;
          for (let channel = 0; channel < 4; channel += 1) {
            const value = image.rgba[base + channel];
            if (value < min[channel]) min[channel] = value;
            if (value > max[channel]) max[channel] = value;
          }
        }
      }
      let deviation = 0;
      for (let channel = 0; channel < 4; channel += 1) {
        deviation = Math.max(deviation, max[channel] - min[channel]);
      }
      deviations.push(deviation);
    }
  }
  return deviations.length === 0 ? Number.POSITIVE_INFINITY : lowerMedian(deviations);
}

export function detectPixelGrid(image: RgbaImage): DetectedPixelGrid {
  validateImage(image);
  const { width, height } = image;
  let minAlpha = 255;
  let maxAlpha = 0;
  for (let index = 3; index < image.rgba.length; index += 4) {
    const alpha = image.rgba[index];
    if (alpha < minAlpha) minAlpha = alpha;
    if (alpha > maxAlpha) maxAlpha = alpha;
  }
  const energy = (x: number, y: number): number => (minAlpha === maxAlpha ? luminanceAt(image, x, y) : alphaAt(image, x, y));
  const columnEnergy = new Float64Array(width);
  const rowEnergy = new Float64Array(height);
  let total = 0;
  for (let x = 1; x < width; x += 1) {
    let sum = 0;
    for (let y = 0; y < height; y += 1) sum += Math.abs(energy(x, y) - energy(x - 1, y));
    columnEnergy[x] = sum;
    total += sum;
  }
  for (let y = 1; y < height; y += 1) {
    let sum = 0;
    for (let x = 0; x < width; x += 1) sum += Math.abs(energy(x, y) - energy(x, y - 1));
    rowEnergy[y] = sum;
    total += sum;
  }
  if (total === 0) return { pitch: 1, offset: [0, 0], score: 0, snapDeviation: 0 };

  let bestPitch = 1;
  let bestScore = -1;
  let bestColumnOffset = 0;
  let bestRowOffset = 0;
  // p = 1 always scores 1, so the search runs over p >= 2 and a score below
  // 0.60 falls back to pitch 1 in stage B.
  for (let pitch = 2; pitch <= 16; pitch += 1) {
    let columnBest = -1;
    let columnOffset = 0;
    for (let o = 0; o < pitch; o += 1) {
      let sum = 0;
      for (let x = o; x < width; x += pitch) sum += columnEnergy[x];
      if (sum > columnBest) {
        columnBest = sum;
        columnOffset = o;
      }
    }
    let rowBest = -1;
    let rowOffset = 0;
    for (let o = 0; o < pitch; o += 1) {
      let sum = 0;
      for (let y = o; y < height; y += pitch) sum += rowEnergy[y];
      if (sum > rowBest) {
        rowBest = sum;
        rowOffset = o;
      }
    }
    const score = (columnBest + rowBest) / total;
    if (
      score > bestScore + 1e-9
      || (Math.abs(score - bestScore) <= 1e-9 && pitch > bestPitch)
    ) {
      bestScore = score;
      bestPitch = pitch;
      bestColumnOffset = columnOffset;
      bestRowOffset = rowOffset;
    }
  }

  if (bestPitch > 1 && bestScore >= 0.6) {
    const deviation = blockDeviation(image, bestPitch, bestColumnOffset, bestRowOffset);
    if (deviation <= 24) {
      return { pitch: bestPitch, offset: [bestColumnOffset, bestRowOffset], score: bestScore, snapDeviation: deviation };
    }
  }
  return { pitch: 1, offset: [0, 0], score: 0, snapDeviation: 0 };
}

export function snapToGrid(image: RgbaImage, pitch: number, offset: readonly [number, number]): RgbaImage {
  validateImage(image);
  if (!Number.isInteger(pitch) || pitch < 1) fail('IMPORT_INPUT_INVALID', 'pitch must be a positive integer', { pitch });
  const offsetX = ((Math.trunc(offset[0]) % pitch) + pitch) % pitch;
  const offsetY = ((Math.trunc(offset[1]) % pitch) + pitch) % pitch;
  if (pitch === 1) {
    return { width: image.width, height: image.height, rgba: new Uint8Array(image.rgba) };
  }
  const columns = image.width > offsetX ? Math.floor((image.width - offsetX) / pitch) : 0;
  const rows = image.height > offsetY ? Math.floor((image.height - offsetY) / pitch) : 0;
  if (columns < 1 || rows < 1) fail('IMPORT_INPUT_INVALID', 'pitch leaves no full blocks in image', { pitch, offset });
  const outWidth = columns * pitch;
  const outHeight = rows * pitch;
  const rgba = new Uint8Array(outWidth * outHeight * 4);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const channels: number[][] = [[], [], [], []];
      for (let dy = 0; dy < pitch; dy += 1) {
        for (let dx = 0; dx < pitch; dx += 1) {
          const base = ((offsetY + row * pitch + dy) * image.width + offsetX + column * pitch + dx) * 4;
          for (let channel = 0; channel < 4; channel += 1) channels[channel].push(image.rgba[base + channel]);
        }
      }
      const median = channels.map((values) => lowerMedian(values));
      for (let dy = 0; dy < pitch; dy += 1) {
        for (let dx = 0; dx < pitch; dx += 1) {
          const target = ((row * pitch + dy) * outWidth + column * pitch + dx) * 4;
          for (let channel = 0; channel < 4; channel += 1) rgba[target + channel] = median[channel];
        }
      }
    }
  }
  return { width: outWidth, height: outHeight, rgba };
}

function roundHalfUp(value: number): number {
  return Math.max(0, Math.min(255, Math.floor(value + 0.5)));
}

export function downscaleContrastAware(image: RgbaImage, size: CraftTier): RgbaImage {
  validateImage(image);
  if (!TIERS.has(size)) fail('IMPORT_INPUT_INVALID', 'target size must be 48, 72, 128 or 256', { size });
  if (image.width === size && image.height === size) return { width: size, height: size, rgba: new Uint8Array(image.rgba) };
  const { width, height, rgba: source } = image;
  const rgba = new Uint8Array(size * size * 4);
  const scaleX = width / size;
  const scaleY = height / size;
  for (let ty = 0; ty < size; ty += 1) {
    const y0 = ty * scaleY;
    const y1 = (ty + 1) * scaleY;
    const iyStart = Math.max(0, Math.floor(y0));
    const iyEnd = Math.min(height, Math.ceil(y1));
    for (let tx = 0; tx < size; tx += 1) {
      const x0 = tx * scaleX;
      const x1 = (tx + 1) * scaleX;
      const ixStart = Math.max(0, Math.floor(x0));
      const ixEnd = Math.min(width, Math.ceil(x1));
      let areaSum = 0;
      let alphaAreaSum = 0;
      for (let sy = iyStart; sy < iyEnd; sy += 1) {
        const overlapY = Math.min(y1, sy + 1) - Math.max(y0, sy);
        if (overlapY <= 0) continue;
        for (let sx = ixStart; sx < ixEnd; sx += 1) {
          const overlapX = Math.min(x1, sx + 1) - Math.max(x0, sx);
          if (overlapX <= 0) continue;
          const area = overlapX * overlapY;
          areaSum += area;
          alphaAreaSum += area * source[(sy * width + sx) * 4 + 3];
        }
      }
      if (areaSum === 0 || alphaAreaSum === 0) continue;
      const meanAlpha = alphaAreaSum / areaSum;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumColorWeight = 0;
      let sumAlphaValue = 0;
      let sumAlphaWeight = 0;
      for (let sy = iyStart; sy < iyEnd; sy += 1) {
        const overlapY = Math.min(y1, sy + 1) - Math.max(y0, sy);
        if (overlapY <= 0) continue;
        for (let sx = ixStart; sx < ixEnd; sx += 1) {
          const overlapX = Math.min(x1, sx + 1) - Math.max(x0, sx);
          if (overlapX <= 0) continue;
          const area = overlapX * overlapY;
          const base = (sy * width + sx) * 4;
          const alpha = source[base + 3];
          const colorWeight = area * alpha * (1 + (2 * Math.abs(alpha - meanAlpha)) / 255);
          sumR += source[base] * colorWeight;
          sumG += source[base + 1] * colorWeight;
          sumB += source[base + 2] * colorWeight;
          sumColorWeight += colorWeight;
          const alphaWeight = area * alpha;
          sumAlphaValue += alpha * alphaWeight;
          sumAlphaWeight += alphaWeight;
        }
      }
      const target = (ty * size + tx) * 4;
      if (sumColorWeight > 0) {
        rgba[target] = roundHalfUp(sumR / sumColorWeight);
        rgba[target + 1] = roundHalfUp(sumG / sumColorWeight);
        rgba[target + 2] = roundHalfUp(sumB / sumColorWeight);
        rgba[target + 3] = roundHalfUp(sumAlphaValue / sumAlphaWeight);
      }
    }
  }
  return { width: size, height: size, rgba };
}

function validateSlotCenters(allowedSlots: readonly string[], slotCenters: Readonly<Record<string, RGBA>>): void {
  if (!Array.isArray(allowedSlots) || allowedSlots.length === 0) fail('IMPORT_INPUT_INVALID', 'allowedSlots must not be empty');
  const seen = new Set<string>();
  for (const slot of allowedSlots) {
    if (typeof slot !== 'string' || !ID_RE.test(slot)) fail('IMPORT_INPUT_INVALID', `invalid slot id "${String(slot)}"`, { slot });
    if (seen.has(slot)) fail('IMPORT_INPUT_INVALID', `duplicate allowed slot "${slot}"`, { slot });
    seen.add(slot);
    const center = slotCenters?.[slot];
    if (!center) fail('IMPORT_SLOT_UNDEFINED', `allowed slot "${slot}" has no slotCenters entry`, { slot });
    if (!Array.isArray(center) || center.length !== 4 || center.some((value) => typeof value !== 'number' || !Number.isFinite(value))) {
      fail('IMPORT_INPUT_INVALID', `slotCenters["${slot}"] must be an RGBA tuple`, { slot });
    }
  }
  if (allowedSlots.length * 5 > ALPHABET.length) fail('IMPORT_INPUT_INVALID', 'too many allowedSlots for the symbol alphabet');
}

export interface QuantizeCielab5TierResult {
  grid: string[];
  symbols: Record<string, Pxs2DSymbolDef>;
  slotPixelCounts: Record<string, number>;
}

export function quantizeCielab5Tier(
  image: RgbaImage,
  options: Pick<ImportConceptOptions, 'allowedSlots' | 'slotCenters'>,
): QuantizeCielab5TierResult {
  validateImage(image);
  const { allowedSlots, slotCenters } = options;
  validateSlotCenters(allowedSlots, slotCenters);
  const centerLabs = allowedSlots.map((slot) => srgbToLab(slotCenters[slot]));
  const symbols: Record<string, Pxs2DSymbolDef> = {};
  const charBySlotShade = new Map<string, string>();
  allowedSlots.forEach((slot, slotIndex) => {
    for (let shade = 1; shade <= 5; shade += 1) {
      const char = ALPHABET[slotIndex * 5 + (shade - 1)];
      symbols[char] = { kind: 'color', slot, shade };
      charBySlotShade.set(`${slot}\u0000${shade}`, char);
    }
  });
  const slotPixelCounts: Record<string, number> = {};
  const grid: string[] = [];
  for (let y = 0; y < image.height; y += 1) {
    let row = '';
    for (let x = 0; x < image.width; x += 1) {
      const base = (y * image.width + x) * 4;
      const alpha = image.rgba[base + 3];
      if (alpha < 128) {
        row += '.';
        continue;
      }
      const pixel: RGBA = [image.rgba[base], image.rgba[base + 1], image.rgba[base + 2], alpha];
      const lab = srgbToLab(pixel);
      let bestIndex = 0;
      let bestDelta = Number.POSITIVE_INFINITY;
      for (let index = 0; index < allowedSlots.length; index += 1) {
        const center = centerLabs[index];
        const dL = lab[0] - center[0];
        const da = lab[1] - center[1];
        const db = lab[2] - center[2];
        const delta = Math.sqrt(dL * dL + da * da + db * db);
        if (
          delta < bestDelta - 1e-9
          || (Math.abs(delta - bestDelta) <= 1e-9 && allowedSlots[index] < allowedSlots[bestIndex])
        ) {
          bestDelta = delta;
          bestIndex = index;
        }
      }
      const slot = allowedSlots[bestIndex];
      const lDiff = lab[0] - centerLabs[bestIndex][0];
      const shade = lDiff <= -25 ? 5 : lDiff <= -8 ? 1 : lDiff <= 8 ? 2 : lDiff <= 25 ? 3 : 4;
      row += charBySlotShade.get(`${slot}\u0000${shade}`) as string;
      slotPixelCounts[slot] = (slotPixelCounts[slot] ?? 0) + 1;
    }
    grid.push(row);
  }
  return { grid, symbols, slotPixelCounts };
}

const FACE_TEMPLATE_48: readonly string[] = [
  'klklklkldkdkdkdk',
  'lklklklkkdkdkdkd',
  'klklklkldkdkdkdk',
  'lklbbbbkkbbbbdkd',
  'klklklkldkdkdkdk',
  'lklkeelkkdeekdkd',
  'klkleilkdkeidkdk',
  'lklklklkkdkdkdkd',
  'klklklksskdkdkdk',
  'lklklklmmdkdkdkd',
  'klklklkldkdkdkdk',
  'lklklklkkdkdkdkd',
];

const FACE_TEMPLATE_TOKENS: Readonly<Record<string, readonly [string, number]>> = {
  k: ['skin', 2],
  l: ['skin', 3],
  d: ['skin', 1],
  s: ['skin', 5],
  e: ['eye', 1],
  i: ['eye', 3],
  b: ['eye', 5],
  m: ['eye', 5],
};

function symbolChar(symbols: Readonly<Record<string, Pxs2DSymbolDef>>, slot: string, shade: number): string {
  for (const [char, def] of Object.entries(symbols)) {
    if (def.slot === slot && def.shade === shade) return char;
  }
  return fail('IMPORT_SLOT_UNDEFINED', `face template needs symbol ${slot}/${shade}`);
}

function mapFaceRegion(
  faceRegion: readonly [number, number, number, number],
  size: CraftTier,
): [number, number, number, number] {
  if (
    !Array.isArray(faceRegion)
    || faceRegion.length !== 4
    || faceRegion.some((value) => typeof value !== 'number' || !Number.isFinite(value))
  ) {
    fail('IMPORT_FACE_REGION_INVALID', 'faceRegion must be four finite normalised numbers');
  }
  const [x0, y0, x1, y1] = faceRegion;
  if (!(x0 > 0 && y0 > 0 && x1 < 1 && y1 < 1 && x0 < x1 && y0 < y1)) {
    fail('IMPORT_FACE_REGION_INVALID', 'faceRegion must satisfy 0 < x0 < x1 < 1 and 0 < y0 < y1 < 1', { faceRegion });
  }
  const rx0 = Math.floor(x0 * size);
  const ry0 = Math.floor(y0 * size);
  const rx1 = Math.min(size - 1, Math.ceil(x1 * size) - 1);
  const ry1 = Math.min(size - 1, Math.ceil(y1 * size) - 1);
  if (rx0 > rx1 || ry0 > ry1) fail('IMPORT_FACE_REGION_INVALID', 'faceRegion maps to an empty pixel rect');
  return [rx0, ry0, rx1, ry1];
}

function applySemanticFaceGuard(
  grid: readonly string[],
  symbols: Readonly<Record<string, Pxs2DSymbolDef>>,
  options: ImportConceptOptions,
  rect: readonly [number, number, number, number],
): string[] {
  const [rx0, ry0, rx1, ry1] = rect;
  const rectWidth = rx1 - rx0 + 1;
  const rectHeight = ry1 - ry0 + 1;
  const rows = grid.map((row) => row.split(''));
  const templateHeight = FACE_TEMPLATE_48.length;
  const templateWidth = FACE_TEMPLATE_48[0].length;
  for (let row = 0; row < rectHeight; row += 1) {
    const templateRow = FACE_TEMPLATE_48[Math.min(templateHeight - 1, Math.floor((row * templateHeight) / rectHeight))];
    for (let column = 0; column < rectWidth; column += 1) {
      const token = templateRow[Math.min(templateWidth - 1, Math.floor((column * templateWidth) / rectWidth))];
      if (token === '.') {
        // The face region is replaced wholesale by an opaque skin patch so
        // the template never severs the silhouette around the face.
        rows[ry0 + row][rx0 + column] = symbolChar(symbols, 'skin', 2);
        continue;
      }
      const mapping = FACE_TEMPLATE_TOKENS[token];
      rows[ry0 + row][rx0 + column] = symbolChar(symbols, mapping[0], mapping[1]);
    }
  }
  return rows.map((row) => row.join(''));
}

export interface NormalizePixelCraftOptions {
  readonly spurPolicy: 'remove' | 'keep';
  readonly colorOf?: (symbol: Pxs2DSymbolDef) => RGBA | undefined;
  /** Test seam for the 8-round stability guard; production callers keep the default. */
  readonly maxRounds?: number;
}

function symbolLStar(symbol: Pxs2DSymbolDef | undefined, options: NormalizePixelCraftOptions): number {
  if (!symbol) return 50;
  const rgba = options.colorOf?.(symbol) ?? symbol.rgba;
  if (rgba) return srgbToLab(rgba)[0];
  switch (symbol.shade) {
    case 5:
      return 10;
    case 1:
      return 25;
    case 2:
      return 50;
    case 3:
      return 72;
    case 4:
      return 88;
    default:
      return 50;
  }
}

export function normalizePixelCraft(
  grid: readonly string[],
  symbols: Readonly<Record<string, Pxs2DSymbolDef>>,
  options: NormalizePixelCraftOptions,
): { grid: string[]; spurRemoved: number; lCornerFilled: number } {
  const height = grid.length;
  const width = grid.reduce((max, row) => Math.max(max, row.length), 0);
  if (height === 0 || width === 0) return { grid: [...grid], spurRemoved: 0, lCornerFilled: 0 };
  const cells: string[] = new Array(width * height).fill('.');
  for (let y = 0; y < height; y += 1) {
    const row = grid[y] ?? '';
    for (let x = 0; x < width; x += 1) cells[y * width + x] = row[x] ?? '.';
  }
  const opaque = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < width && y < height && cells[y * width + x] !== '.' && cells[y * width + x] !== ' ';
  const neighborCount = (x: number, y: number): number =>
    (opaque(x - 1, y) ? 1 : 0) + (opaque(x + 1, y) ? 1 : 0) + (opaque(x, y - 1) ? 1 : 0) + (opaque(x, y + 1) ? 1 : 0);
  let spurRemoved = 0;
  let lCornerFilled = 0;

  const removeSpurs = (): boolean => {
    if (options.spurPolicy !== 'remove') return false;
    let any = false;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (!opaque(x, y) || neighborCount(x, y) !== 1) continue;
        let nx = x;
        let ny = y;
        if (opaque(x - 1, y)) nx = x - 1;
        else if (opaque(x + 1, y)) nx = x + 1;
        else if (opaque(x, y - 1)) ny = y - 1;
        else if (opaque(x, y + 1)) ny = y + 1;
        if (neighborCount(nx, ny) < 3) continue;
        cells[y * width + x] = '.';
        spurRemoved += 1;
        any = true;
        x -= 2;
        if (x < -1) x = -1;
      }
    }
    return any;
  };

  const fillLCorners = (): boolean => {
    let any = false;
    for (let y = 0; y < height - 1; y += 1) {
      for (let x = 0; x < width - 1; x += 1) {
        const a = opaque(x, y);
        const b = opaque(x + 1, y);
        const c = opaque(x, y + 1);
        const d = opaque(x + 1, y + 1);
        const mainDiagonal = a && d && !b && !c;
        const antiDiagonal = b && c && !a && !d;
        if (!mainDiagonal && !antiDiagonal) continue;
        const candidates: Array<[number, number]> = mainDiagonal ? [[x + 1, y], [x, y + 1]] : [[x, y], [x + 1, y + 1]];
        let best = candidates[0];
        let bestNeighbors = neighborCount(best[0], best[1]);
        for (let index = 1; index < candidates.length; index += 1) {
          const candidate = candidates[index];
          const count = neighborCount(candidate[0], candidate[1]);
          if (count > bestNeighbors || (count === bestNeighbors && (candidate[0] < best[0] || (candidate[0] === best[0] && candidate[1] < best[1])))) {
            best = candidate;
            bestNeighbors = count;
          }
        }
        const firstCell: [number, number] = mainDiagonal ? [x, y] : [x + 1, y];
        const secondCell: [number, number] = mainDiagonal ? [x + 1, y + 1] : [x, y + 1];
        const firstChar = cells[firstCell[1] * width + firstCell[0]];
        const secondChar = cells[secondCell[1] * width + secondCell[0]];
        const firstL = symbolLStar(symbols[firstChar], options);
        const secondL = symbolLStar(symbols[secondChar], options);
        const chosen = firstL < secondL
          ? firstChar
          : secondL < firstL
            ? secondChar
            : firstCell[0] + firstCell[1] <= secondCell[0] + secondCell[1]
              ? firstChar
              : secondChar;
        cells[best[1] * width + best[0]] = chosen;
        lCornerFilled += 1;
        any = true;
      }
    }
    return any;
  };

  const hasLCorner = (): boolean => {
    for (let y = 0; y < height - 1; y += 1) {
      for (let x = 0; x < width - 1; x += 1) {
        const a = opaque(x, y);
        const b = opaque(x + 1, y);
        const c = opaque(x, y + 1);
        const d = opaque(x + 1, y + 1);
        if ((a && d && !b && !c) || (b && c && !a && !d)) return true;
      }
    }
    return false;
  };

  const maxRounds = options.maxRounds ?? 8;
  for (let round = 0; round < maxRounds; round += 1) {
    let changed = false;
    while (removeSpurs()) changed = true;
    if (fillLCorners()) changed = true;
    if (!changed) break;
  }
  if (hasLCorner()) fail('IMPORT_NORMALIZE_UNSTABLE', `L-corner remains after ${maxRounds} normalization rounds`);
  const output: string[] = [];
  for (let y = 0; y < height; y += 1) output.push(cells.slice(y * width, (y + 1) * width).join(''));
  return { grid: output, spurRemoved, lCornerFilled };
}

function toneColor(base: RGBA, shade: number): RGBA {
  const channel = (value: number): number => {
    if (shade === 1) return Math.round(value * 0.7);
    if (shade === 5) return Math.round(value * 0.4);
    if (shade === 3) return Math.round(value + (255 - value) * 0.2);
    if (shade === 4) return Math.round(value + (255 - value) * 0.4);
    return value;
  };
  return [channel(base[0]), channel(base[1]), channel(base[2]), base[3]];
}

export function importConceptPng(image: RgbaImage, options: ImportConceptOptions): ImportConceptResult {
  validateImage(image);
  const targetSize = options.targetSize;
  if (!TIERS.has(targetSize)) fail('IMPORT_INPUT_INVALID', 'targetSize must be 48, 72, 128 or 256', { targetSize });
  validateSlotCenters(options.allowedSlots, options.slotCenters);
  const faceGuard = options.faceGuard ?? 'none';
  if (faceGuard !== 'none' && faceGuard !== 'semantic') fail('IMPORT_INPUT_INVALID', 'faceGuard must be none or semantic');
  const spurPolicy = options.spurPolicy ?? (targetSize <= 72 ? 'remove' : 'keep');
  if (spurPolicy !== 'remove' && spurPolicy !== 'keep') fail('IMPORT_INPUT_INVALID', 'spurPolicy must be remove or keep');
  const faceRegion = options.faceRegion ?? DEFAULT_FACE_REGION;
  let faceRect: readonly [number, number, number, number] | null = null;
  if (faceGuard === 'semantic') {
    if (!options.allowedSlots.includes('skin') || !options.allowedSlots.includes('eye')) {
      fail('IMPORT_SLOT_UNDEFINED', 'semantic faceGuard requires skin and eye in allowedSlots');
    }
    faceRect = mapFaceRegion(faceRegion, targetSize);
  } else if (options.faceRegion !== undefined) {
    mapFaceRegion(faceRegion, targetSize);
  }

  const detected = detectPixelGrid(image);
  const snapped = detected.pitch > 1;
  const source = snapped ? snapToGrid(image, detected.pitch, detected.offset) : image;
  const downscaled = downscaleContrastAware(source, targetSize);
  const quantized = quantizeCielab5Tier(downscaled, {
    allowedSlots: options.allowedSlots,
    slotCenters: options.slotCenters,
  });
  let grid = quantized.grid;
  if (faceGuard === 'semantic' && faceRect) {
    grid = applySemanticFaceGuard(grid, quantized.symbols, options, faceRect);
  }
  const countOpaque = (rows: readonly string[]): number => {
    let count = 0;
    for (const row of rows) for (const char of row) if (char !== '.' && char !== ' ') count += 1;
    return count;
  };
  if (countOpaque(grid) === 0) fail('IMPORT_EMPTY', 'quantized concept has no opaque pixels');
  const normalized = normalizePixelCraft(grid, quantized.symbols, {
    spurPolicy,
    colorOf: (symbol) => {
      if (symbol.rgba) return symbol.rgba;
      if (symbol.slot === undefined) return undefined;
      const center = options.slotCenters[symbol.slot];
      if (!center) return undefined;
      return toneColor(center, symbol.shade ?? 2);
    },
  });
  grid = normalized.grid;
  const opaqueCount = countOpaque(grid);
  if (opaqueCount === 0) fail('IMPORT_EMPTY', 'normalized concept has no opaque pixels');
  const slotPixelCounts: Record<string, number> = {};
  let touchesBorder = false;
  for (let y = 0; y < grid.length; y += 1) {
    const row = grid[y];
    for (let x = 0; x < row.length; x += 1) {
      const char = row[x];
      if (char === '.' || char === ' ') continue;
      const symbol = quantized.symbols[char];
      if (symbol?.slot !== undefined) slotPixelCounts[symbol.slot] = (slotPixelCounts[symbol.slot] ?? 0) + 1;
      if (x < 2 || x >= targetSize - 2 || y < 2 || y >= targetSize - 2) touchesBorder = true;
    }
  }
  return {
    width: targetSize,
    height: targetSize,
    grid,
    symbols: quantized.symbols,
    report: {
      sourceWidth: image.width,
      sourceHeight: image.height,
      detectedPitch: detected.pitch,
      detectedOffset: detected.offset,
      snapped,
      opaqueCount,
      slotPixelCounts,
      spurRemoved: normalized.spurRemoved,
      lCornerFilled: normalized.lCornerFilled,
      touchesBorder,
      faceGuard,
    },
  };
}

export interface CompiledConcept {
  readonly bundle: CharacterBundle;
  readonly styleId: string;
  readonly frames: Readonly<Record<DirectionId, Uint8ClampedArray>>;
  readonly lookup: ReadonlyMap<number, { material: string; shade: number } | null>;
}

export function compileConceptResult(result: ImportConceptResult, palette: PocPalette): CompiledConcept {
  const tier = result.width;
  const symbols = result.symbols;
  for (const symbol of Object.values(symbols)) {
    if (symbol.slot !== undefined && !palette.slots[symbol.slot]) {
      fail('IMPORT_SLOT_UNDEFINED', `palette has no slot "${symbol.slot}"`);
    }
  }
  const paletteSlots = Object.fromEntries(
    Object.entries(palette.slots).map(([slot, entry]) => [slot, { baseColor: entry.baseColor }]),
  );
  const shading = {
    ink: palette.ink ?? [18, 20, 30, 255],
    defaultOutlineStyle: 'sel_out_unified',
    slotRamps: Object.fromEntries(Object.entries(palette.slots).map(([slot, entry]) => [slot, entry.ramp])),
  };
  const socket = 'concept';
  const slot = 'concept';
  const partId = 'concept-part';
  const clipId = 'idle.all';
  const bundle: CharacterBundle = {
    schemaVersion: SCHEMA_VERSION,
    id: 'poc-b-import',
    rig: {
      id: 'poc-b-import.rig',
      referenceHeight: 1,
      facing: { mode: '8dir', canonicalDirection: 'e' },
      sockets: {
        root: { pivot: [0, 0, 0] },
        [socket]: { parent: 'root', pivot: [0, 0, 0] },
      },
      slots: {
        [slot]: { socket, group: 'body' },
      },
      extensions: {
        'pxs.rig2d': {
          defaultProjection: { cellWidth: tier, cellHeight: tier, groundY: 0, pixelsPerUnit: 1 },
          facingMirrors: { w: true, sw: true, nw: true },
          batches: [{ id: slot, slots: [slot] }],
        },
      },
    },
    palette: {
      id: palette.id,
      name: palette.name,
      slots: paletteSlots,
      extensions: { 'pxs.shading2d': shading },
    },
    parts: {
      [partId]: {
        id: partId,
        name: 'Concept Import',
        slot,
        representations: {
          'pxs-2d': {
            anchor: [Math.floor(tier / 2), 0],
            symbols,
            grid: result.grid,
          },
        },
      },
    },
    actions: {
      idle: {
        id: 'idle',
        name: 'Idle',
        priority: 0,
        loop: false,
        clipId,
        clipRules: CONCEPT_DIRECTIONS.map((direction) => ({ whenFacing: direction, clipId })),
      },
    },
    clips: {
      [clipId]: {
        id: clipId,
        loop: false,
        frames: [{ durationMs: 400, sockets: { [socket]: {} } }],
      },
    },
    equipment: { [slot]: partId },
  };
  const lookup = buildShadeLookup(bundle);
  const frames = {} as Record<DirectionId, Uint8ClampedArray>;
  let styleId = 'sel_out_unified';
  for (const direction of CONCEPT_DIRECTIONS) {
    const compiled = compilePixelCharacter(bundle, { facing: direction });
    styleId = compiled.styleId;
    frames[direction] = compiled.frames.idle[0].rgba;
  }
  return { bundle, styleId, frames, lookup };
}

export function craftFrameFromCompiled(
  bundle: CharacterBundle,
  width: number,
  height: number,
  rgba: Uint8Array | Uint8ClampedArray,
  lookup: ReadonlyMap<number, { material: string; shade: number } | null> = buildShadeLookup(bundle),
): CraftFrame {
  if (rgba.length !== width * height * 4) throw new CraftError('CRAFT_INPUT_INVALID', 'rgba length does not match frame dimensions');
  const total = width * height;
  const material = new Array<string | null>(total).fill(null);
  const shade = new Array<number | null>(total).fill(null);
  for (let index = 0; index < total; index += 1) {
    const offset = index * 4;
    if (rgba[offset + 3] === 0) continue;
    const key = ((rgba[offset] << 24) | (rgba[offset + 1] << 16) | (rgba[offset + 2] << 8) | rgba[offset + 3]) >>> 0;
    const entry = lookup.get(key);
    if (!entry) {
      throw new CraftError('CRAFT_LUT_MISS', 'compiled pixel colour has no material/shade lookup entry', { index });
    }
    material[index] = entry.material;
    shade[index] = entry.shade;
  }
  return { width, height, rgba, material, shade };
}
