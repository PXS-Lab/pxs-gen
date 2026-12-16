import type { Pxs2DSymbolDef, RGBA } from '@pxs-gen/protocol';

import type { CraftTier } from './detail-density.ts';

export type { CraftTier };

export interface RgbaImage {
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8Array | Uint8ClampedArray;
}

export type ImportColorMode = 'palette' | 'adaptive';

export interface ImportConceptOptions {
  readonly targetSize: CraftTier;
  readonly allowedSlots: readonly string[];
  readonly slotCenters: Readonly<Record<string, RGBA>>;
  readonly colorMode?: ImportColorMode;
  readonly smoothOrphanColorPixels?: boolean;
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
  colorMode: ImportColorMode;
  clusters: number;
  orphanCandidates: number;
  orphanProtected: number;
  orphanSmoothed: number;
  postCleanLCornerFilled: number;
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
  | 'IMPORT_SYMBOL_EXHAUSTED'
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
const TIERS = new Set<number>([48, 72, 128, 256]);

export const SYMBOL_ALPHABET: readonly string[] = [
  ...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
  ...Array.from({ length: 128 }, (_, index) => String.fromCharCode(0x100 + index)),
];

const EPSILON = 216 / 24389;
const KAPPA = 24389 / 27;
const WHITE = [0.95047, 1.0, 1.08883] as const;

type Lab = readonly [number, number, number];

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

export function srgbToLab(rgba: RGBA): Lab {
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

function labToRgba(lab: Lab): RGBA {
  const fy = (lab[0] + 16) / 116;
  const fx = lab[1] / 500 + fy;
  const fz = fy - lab[2] / 200;
  const inv = (value: number): number => {
    const cube = value * value * value;
    return cube > EPSILON ? cube : (116 * value - 16) / KAPPA;
  };
  const x = inv(fx) * WHITE[0];
  const y = (lab[0] > KAPPA * EPSILON ? fy * fy * fy : lab[0] / KAPPA) * WHITE[1];
  const z = inv(fz) * WHITE[2];
  const r = 3.2404542 * x - 1.5371385 * y - 0.4985314 * z;
  const g = -0.969266 * x + 1.8760108 * y + 0.041556 * z;
  const b = 0.0556434 * x - 0.2040259 * y + 1.0572252 * z;
  const encode = (value: number): number => {
    const clamped = Math.max(0, Math.min(1, value));
    const srgb = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
    return Math.max(0, Math.min(255, Math.round(srgb * 255)));
  };
  return [encode(r), encode(g), encode(b), 255];
}

function luminanceAt(image: RgbaImage, x: number, y: number): number {
  const offset = (y * image.width + x) * 4;
  return 0.2126 * image.rgba[offset] + 0.7152 * image.rgba[offset + 1] + 0.0722 * image.rgba[offset + 2];
}

function alphaAt(image: RgbaImage, x: number, y: number): number {
  return image.rgba[(y * image.width + x) * 4 + 3];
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

export function detectPixelGrid(image: RgbaImage): {
  pitch: number;
  offset: readonly [number, number];
  score: number;
  snapDeviation: number;
} {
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
    for (let offset = 0; offset < pitch; offset += 1) {
      let sum = 0;
      for (let x = offset; x < width; x += pitch) sum += columnEnergy[x];
      if (sum > columnBest) {
        columnBest = sum;
        columnOffset = offset;
      }
    }
    let rowBest = -1;
    let rowOffset = 0;
    for (let offset = 0; offset < pitch; offset += 1) {
      let sum = 0;
      for (let y = offset; y < height; y += pitch) sum += rowEnergy[y];
      if (sum > rowBest) {
        rowBest = sum;
        rowOffset = offset;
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
}

function deltaE76(a: Lab, b: Lab): number {
  const dL = a[0] - b[0];
  const da = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dL * dL + da * da + db * db);
}

interface QuantizedPixel {
  readonly lab: Lab;
  readonly slot: string;
  readonly shade: number;
  readonly bucketKey: string;
  cluster: number;
}

function clusterBucket(labs: readonly Lab[]): { centres: Lab[]; assignments: Int32Array } {
  const count = labs.length;
  // Collapse identical Lab values so flat buckets run k-means on distinct colours, not pixels.
  const uniqueLabs: Lab[] = [];
  const weights: number[] = [];
  const uniqueIndexByKey = new Map<string, number>();
  const uniqueOfPixel = new Int32Array(count);
  for (let index = 0; index < count; index += 1) {
    const lab = labs[index];
    const key = `${lab[0]}\u0000${lab[1]}\u0000${lab[2]}`;
    let unique = uniqueIndexByKey.get(key);
    if (unique === undefined) {
      unique = uniqueLabs.length;
      uniqueIndexByKey.set(key, unique);
      uniqueLabs.push(lab);
      weights.push(0);
    }
    weights[unique] += 1;
    uniqueOfPixel[index] = unique;
  }
  const uniqueCount = uniqueLabs.length;
  let diameter = 0;
  outer: for (let i = 0; i < uniqueCount; i += 1) {
    for (let j = i + 1; j < uniqueCount; j += 1) {
      const distance = deltaE76(uniqueLabs[i], uniqueLabs[j]);
      if (distance > diameter) {
        diameter = distance;
        if (diameter > 36) break outer;
      }
    }
  }
  const k = Math.max(1, Math.min(4, Math.ceil(diameter / 12)));
  if (k === 1) {
    const sum: [number, number, number] = [0, 0, 0];
    for (const lab of labs) {
      sum[0] += lab[0];
      sum[1] += lab[1];
      sum[2] += lab[2];
    }
    const centre: Lab = [sum[0] / count, sum[1] / count, sum[2] / count];
    return { centres: [centre], assignments: new Int32Array(count) };
  }

  let seedIndex = 0;
  for (let index = 1; index < uniqueCount; index += 1) {
    if (uniqueLabs[index][0] < uniqueLabs[seedIndex][0]) seedIndex = index;
  }
  const centres: Lab[] = [uniqueLabs[seedIndex]];
  for (let centreIndex = 1; centreIndex < k; centreIndex += 1) {
    let farthestIndex = 0;
    let farthestDistance = -1;
    for (let index = 0; index < uniqueCount; index += 1) {
      let nearest = Number.POSITIVE_INFINITY;
      for (const centre of centres) {
        const distance = deltaE76(uniqueLabs[index], centre);
        if (distance < nearest) nearest = distance;
      }
      if (nearest > farthestDistance) {
        farthestDistance = nearest;
        farthestIndex = index;
      }
    }
    centres.push(uniqueLabs[farthestIndex]);
  }

  const uniqueAssignments = new Int32Array(uniqueCount).fill(-1);
  for (let iteration = 0; iteration < 8; iteration += 1) {
    let changed = false;
    for (let index = 0; index < uniqueCount; index += 1) {
      let best = 0;
      let bestDistance = Number.POSITIVE_INFINITY;
      for (let centreIndex = 0; centreIndex < centres.length; centreIndex += 1) {
        const distance = deltaE76(uniqueLabs[index], centres[centreIndex]);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = centreIndex;
        }
      }
      if (uniqueAssignments[index] !== best) {
        uniqueAssignments[index] = best;
        changed = true;
      }
    }
    const sums = centres.map(() => [0, 0, 0] as [number, number, number]);
    const sizes = new Array<number>(centres.length).fill(0);
    for (let index = 0; index < uniqueCount; index += 1) {
      const cluster = uniqueAssignments[index];
      const lab = uniqueLabs[index];
      const weight = weights[index];
      sums[cluster][0] += lab[0] * weight;
      sums[cluster][1] += lab[1] * weight;
      sums[cluster][2] += lab[2] * weight;
      sizes[cluster] += weight;
    }
    for (let centreIndex = 0; centreIndex < centres.length; centreIndex += 1) {
      if (sizes[centreIndex] === 0) continue;
      centres[centreIndex] = [
        sums[centreIndex][0] / sizes[centreIndex],
        sums[centreIndex][1] / sizes[centreIndex],
        sums[centreIndex][2] / sizes[centreIndex],
      ];
    }
    if (!changed) break;
  }
  const assignments = new Int32Array(count);
  for (let index = 0; index < count; index += 1) {
    assignments[index] = uniqueAssignments[uniqueOfPixel[index]];
  }
  return { centres, assignments };
}

export function quantizeCielab5Tier(
  image: RgbaImage,
  options: Pick<ImportConceptOptions, 'allowedSlots' | 'slotCenters' | 'colorMode'>,
): {
  grid: string[];
  symbols: Record<string, Pxs2DSymbolDef>;
  slotPixelCounts: Record<string, number>;
  clusters: number;
} {
  validateImage(image);
  const { allowedSlots, slotCenters } = options;
  validateSlotCenters(allowedSlots, slotCenters);
  const colorMode = options.colorMode ?? 'adaptive';
  if (colorMode !== 'palette' && colorMode !== 'adaptive') {
    fail('IMPORT_INPUT_INVALID', 'colorMode must be palette or adaptive', { colorMode });
  }
  const centerLabs = allowedSlots.map((slot) => srgbToLab(slotCenters[slot]));
  const pixels: Array<QuantizedPixel | null> = new Array(image.width * image.height).fill(null);
  const buckets = new Map<string, { slot: string; shade: number; pixels: number[] }>();

  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      const base = (y * image.width + x) * 4;
      const alpha = image.rgba[base + 3];
      if (alpha < 128) continue;
      const pixel: RGBA = [image.rgba[base], image.rgba[base + 1], image.rgba[base + 2], alpha];
      const lab = srgbToLab(pixel);
      let bestIndex = 0;
      let bestDelta = Number.POSITIVE_INFINITY;
      for (let index = 0; index < allowedSlots.length; index += 1) {
        const delta = deltaE76(lab, centerLabs[index]);
        if (
          delta < bestDelta - 1e-12
          || (Math.abs(delta - bestDelta) <= 1e-12 && allowedSlots[index] < allowedSlots[bestIndex])
        ) {
          bestDelta = delta;
          bestIndex = index;
        }
      }
      const slot = allowedSlots[bestIndex];
      const dL = lab[0] - centerLabs[bestIndex][0];
      const shade = dL <= -25 ? 5 : dL <= -8 ? 1 : dL <= 8 ? 2 : dL <= 25 ? 3 : 4;
      const bucketKey = `${slot}\u0000${shade}`;
      const pixelIndex = y * image.width + x;
      pixels[pixelIndex] = { lab, slot, shade, bucketKey, cluster: 0 };
      let bucket = buckets.get(bucketKey);
      if (!bucket) {
        bucket = { slot, shade, pixels: [] };
        buckets.set(bucketKey, bucket);
      }
      bucket.pixels.push(pixelIndex);
    }
  }

  const clusterRgba = new Map<string, RGBA>();
  if (colorMode === 'adaptive') {
    for (const [bucketKey, bucket] of buckets) {
      const labs = bucket.pixels.map((pixelIndex) => (pixels[pixelIndex] as QuantizedPixel).lab);
      const { centres, assignments } = clusterBucket(labs);
      bucket.pixels.forEach((pixelIndex, position) => {
        const cluster = assignments[position];
        (pixels[pixelIndex] as QuantizedPixel).cluster = cluster;
        clusterRgba.set(`${bucketKey}\u0000${cluster}`, labToRgba(centres[cluster]));
      });
    }
  }

  const symbols: Record<string, Pxs2DSymbolDef> = {};
  const symbolByColourKey = new Map<string, string>();
  const slotPixelCounts: Record<string, number> = {};
  const grid: string[] = [];
  const emitted = new Set<string>();
  let nextSymbol = 0;
  for (let y = 0; y < image.height; y += 1) {
    let row = '';
    for (let x = 0; x < image.width; x += 1) {
      const pixel = pixels[y * image.width + x];
      if (!pixel) {
        row += '.';
        continue;
      }
      const colourKey = colorMode === 'adaptive'
        ? `${pixel.bucketKey}\u0000${pixel.cluster}`
        : pixel.bucketKey;
      let char = symbolByColourKey.get(colourKey);
      if (!char) {
        if (nextSymbol >= SYMBOL_ALPHABET.length) {
          fail('IMPORT_SYMBOL_EXHAUSTED', `import needs more than ${SYMBOL_ALPHABET.length} symbols`);
        }
        char = SYMBOL_ALPHABET[nextSymbol];
        nextSymbol += 1;
        symbolByColourKey.set(colourKey, char);
        if (colorMode === 'adaptive') {
          const rgba = clusterRgba.get(colourKey);
          if (!rgba) fail('IMPORT_SLOT_UNDEFINED', `missing adaptive cluster colour for ${pixel.slot}/${pixel.shade}`);
          symbols[char] = { kind: 'color', slot: pixel.slot, shade: pixel.shade, rgba };
          emitted.add(colourKey);
        } else {
          symbols[char] = { kind: 'color', slot: pixel.slot, shade: pixel.shade };
          emitted.add(pixel.bucketKey);
        }
      }
      row += char;
      slotPixelCounts[pixel.slot] = (slotPixelCounts[pixel.slot] ?? 0) + 1;
    }
    grid.push(row);
  }
  return { grid, symbols, slotPixelCounts, clusters: emitted.size };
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

function normalizePixelCraftInternal(
  grid: readonly string[],
  symbols: Readonly<Record<string, Pxs2DSymbolDef>>,
  options: {
    spurPolicy: 'remove' | 'keep';
    smoothOrphanColorPixels: boolean;
    maxRounds?: number;
    colorOf?: (symbol: Pxs2DSymbolDef) => RGBA | undefined;
  },
): {
  grid: string[];
  spurRemoved: number;
  lCornerFilled: number;
  orphanCandidates: number;
  orphanProtected: number;
  orphanSmoothed: number;
  postCleanLCornerFilled: number;
} {
  const height = grid.length;
  const width = grid.reduce((max, row) => Math.max(max, row.length), 0);
  if (height === 0 || width === 0) {
    return {
      grid: [...grid],
      spurRemoved: 0,
      lCornerFilled: 0,
      orphanCandidates: 0,
      orphanProtected: 0,
      orphanSmoothed: 0,
      postCleanLCornerFilled: 0,
    };
  }
  const cells: string[] = new Array(width * height).fill('.');
  for (let y = 0; y < height; y += 1) {
    const row = grid[y] ?? '';
    for (let x = 0; x < width; x += 1) cells[y * width + x] = row[x] ?? '.';
  }
  const isOpaqueChar = (char: string | undefined): boolean => char !== undefined && char !== '.' && char !== ' ';
  const opaque = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < width && y < height && isOpaqueChar(cells[y * width + x]);
  const opaqueAt = (source: readonly string[], x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < width && y < height && isOpaqueChar(source[y * width + x]);
  const neighborCount = (x: number, y: number): number =>
    (opaque(x - 1, y) ? 1 : 0) + (opaque(x + 1, y) ? 1 : 0) + (opaque(x, y - 1) ? 1 : 0) + (opaque(x, y + 1) ? 1 : 0);
  let spurRemoved = 0;
  let lCornerFilled = 0;

  const symbolLab = (char: string): Lab => {
    const symbol = symbols[char];
    if (!symbol) return [50, 0, 0];
    const rgba = symbol.rgba ?? options.colorOf?.(symbol);
    if (rgba) return srgbToLab(rgba);
    switch (symbol.shade) {
      case 5:
        return [10, 0, 0];
      case 1:
        return [25, 0, 0];
      case 2:
        return [50, 0, 0];
      case 3:
        return [72, 0, 0];
      case 4:
        return [88, 0, 0];
      default:
        return [50, 0, 0];
    }
  };
  const labCache = new Map<string, Lab>();
  const labOf = (char: string): Lab => {
    let lab = labCache.get(char);
    if (!lab) {
      lab = symbolLab(char);
      labCache.set(char, lab);
    }
    return lab;
  };
  const symbolFor = (char: string): Pxs2DSymbolDef | undefined => symbols[char];
  const isMaterial = (char: string): boolean => {
    if (!isOpaqueChar(char)) return false;
    const symbol = symbolFor(char);
    return symbol !== undefined && symbol.kind !== 'ink' && symbol.shade !== 0 && symbol.slot !== undefined;
  };
  const materialOf = (char: string): string => symbolFor(char)?.slot ?? char;

  let headMinX = width;
  let headMinY = height;
  let headMaxX = -1;
  let headMaxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const char = cells[y * width + x];
      if (isMaterial(char) && materialOf(char) === 'head') {
        if (x < headMinX) headMinX = x;
        if (y < headMinY) headMinY = y;
        if (x > headMaxX) headMaxX = x;
        if (y > headMaxY) headMaxY = y;
      }
    }
  }
  let headBounds = { x0: 0, y0: 0, x1: width, y1: Math.max(1, Math.floor(height / 4)) };
  if (headMaxX >= 0) headBounds = { x0: headMinX, y0: headMinY, x1: headMaxX + 1, y1: headMaxY + 1 };

  const isProtectedOrphan = (x: number, y: number, char: string, neighbourChar: string): boolean => {
    if (!isMaterial(char)) return false;
    if (isMaterial(neighbourChar) && materialOf(neighbourChar) === materialOf(char)) return false;
    const symbol = symbolFor(char) as Pxs2DSymbolDef;
    const inHead = x >= headBounds.x0 && x < headBounds.x1 && y >= headBounds.y0 && y < headBounds.y1;
    return deltaE76(labOf(char), labOf(neighbourChar)) > 25
      || symbol.slot === 'vfx'
      || ((symbol.shade === 4 || symbol.shade === 5) && inHead);
  };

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
        if (isProtectedOrphan(x, y, cells[y * width + x], cells[ny * width + nx])) continue;
        cells[y * width + x] = '.';
        spurRemoved += 1;
        any = true;
      }
    }
    return any;
  };

  const fillLCorners = (): number => {
    let filled = 0;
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
        const firstL = symbolLab(firstChar)[0];
        const secondL = symbolLab(secondChar)[0];
        const chosen = firstL < secondL
          ? firstChar
          : secondL < firstL
            ? secondChar
            : firstCell[0] + firstCell[1] <= secondCell[0] + secondCell[1]
              ? firstChar
              : secondChar;
        cells[best[1] * width + best[0]] = chosen;
        filled += 1;
      }
    }
    return filled;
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
    const filled = fillLCorners();
    if (filled > 0) {
      lCornerFilled += filled;
      changed = true;
    }
    if (!changed) break;
  }

  let orphanCandidates = 0;
  let orphanProtected = 0;
  let orphanSmoothed = 0;

  {
    const snapshot = cells.slice();
    const finite = [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ] as const;
    const writes: Array<[number, string]> = [];
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const char = snapshot[y * width + x];
        if (!isMaterial(char)) continue;
        const neighbours: Array<{ x: number; y: number; char: string; material: string }> = [];
        let hasSameMaterial = false;
        for (const [dx, dy] of finite) {
          const nx = x + dx;
          const ny = y + dy;
          if (!opaqueAt(snapshot, nx, ny)) continue;
          const neighbourChar = snapshot[ny * width + nx];
          const neighbourMaterial = materialOf(neighbourChar);
          if (isMaterial(neighbourChar) && neighbourMaterial === materialOf(char)) hasSameMaterial = true;
          neighbours.push({ x: nx, y: ny, char: neighbourChar, material: neighbourMaterial });
        }
        if (hasSameMaterial) continue;
        orphanCandidates += 1;
        const symbol = symbolFor(char) as Pxs2DSymbolDef;
        const inHead = x >= headBounds.x0 && x < headBounds.x1 && y >= headBounds.y0 && y < headBounds.y1;
        const protectedByColour = neighbours.every((neighbour) => deltaE76(labOf(char), labOf(neighbour.char)) > 25);
        const isProtected = protectedByColour
          || symbol.slot === 'vfx'
          || ((symbol.shade === 4 || symbol.shade === 5) && inHead);
        if (isProtected) {
          orphanProtected += 1;
          continue;
        }
        if (!options.smoothOrphanColorPixels || neighbours.length === 0) continue;
        const frequency = new Map<string, number>();
        for (const neighbour of neighbours) frequency.set(neighbour.material, (frequency.get(neighbour.material) ?? 0) + 1);
        let chosen = neighbours[0];
        let chosenFrequency = frequency.get(chosen.material) ?? 0;
        for (let index = 1; index < neighbours.length; index += 1) {
          const candidate = neighbours[index];
          const candidateFrequency = frequency.get(candidate.material) ?? 0;
          if (
            candidateFrequency > chosenFrequency
            || (candidateFrequency === chosenFrequency
              && (candidate.x < chosen.x || (candidate.x === chosen.x && candidate.y < chosen.y)))
          ) {
            chosen = candidate;
            chosenFrequency = candidateFrequency;
          }
        }
        if (chosen.char !== char) {
          writes.push([y * width + x, chosen.char]);
          orphanSmoothed += 1;
        }
      }
    }
    if (options.smoothOrphanColorPixels) {
      for (const [index, char] of writes) cells[index] = char;
    }
  }

  // Post-clean L-corner pass: smoothing must not leave a diagonal-only contact.
  let postCleanLCornerFilled = 0;
  for (let round = 0; round < maxRounds; round += 1) {
    const filled = fillLCorners();
    if (filled === 0) break;
    postCleanLCornerFilled += filled;
  }
  if (hasLCorner()) {
    fail('IMPORT_NORMALIZE_UNSTABLE', `L-corner remains after ${maxRounds} normalization rounds`);
  }

  const output: string[] = [];
  for (let y = 0; y < height; y += 1) output.push(cells.slice(y * width, (y + 1) * width).join(''));
  return { grid: output, spurRemoved, lCornerFilled, orphanCandidates, orphanProtected, orphanSmoothed, postCleanLCornerFilled };
}

export function normalizePixelCraft(
  grid: readonly string[],
  symbols: Readonly<Record<string, Pxs2DSymbolDef>>,
  options: {
    spurPolicy: 'remove' | 'keep';
    smoothOrphanColorPixels: boolean;
    maxRounds?: number;
    colorOf?: (symbol: Pxs2DSymbolDef) => RGBA | undefined;
  },
): {
  grid: string[];
  spurRemoved: number;
  lCornerFilled: number;
  orphanCandidates: number;
  orphanProtected: number;
  orphanSmoothed: number;
  postCleanLCornerFilled: number;
} {
  return normalizePixelCraftInternal(grid, symbols, options);
}

export function importConceptPng(image: RgbaImage, options: ImportConceptOptions): ImportConceptResult {
  validateImage(image);
  const targetSize = options.targetSize;
  if (!TIERS.has(targetSize)) fail('IMPORT_INPUT_INVALID', 'targetSize must be 48, 72, 128 or 256', { targetSize });
  validateSlotCenters(options.allowedSlots, options.slotCenters);
  const colorMode = options.colorMode ?? 'adaptive';
  if (colorMode !== 'palette' && colorMode !== 'adaptive') {
    fail('IMPORT_INPUT_INVALID', 'colorMode must be palette or adaptive', { colorMode });
  }
  const spurPolicy = options.spurPolicy ?? (targetSize <= 72 ? 'remove' : 'keep');
  if (spurPolicy !== 'remove' && spurPolicy !== 'keep') {
    fail('IMPORT_INPUT_INVALID', 'spurPolicy must be remove or keep', { spurPolicy });
  }
  const smoothOrphanColorPixels = options.smoothOrphanColorPixels ?? true;
  if (typeof smoothOrphanColorPixels !== 'boolean') {
    fail('IMPORT_INPUT_INVALID', 'smoothOrphanColorPixels must be a boolean');
  }

  const detected = detectPixelGrid(image);
  const snapped = detected.pitch > 1;
  const source = snapped ? snapToGrid(image, detected.pitch, detected.offset) : image;
  const downscaled = downscaleContrastAware(source, targetSize);
  const quantized = quantizeCielab5Tier(downscaled, {
    allowedSlots: options.allowedSlots,
    slotCenters: options.slotCenters,
    colorMode,
  });
  const countOpaque = (rows: readonly string[]): number => {
    let count = 0;
    for (const row of rows) for (const char of row) if (char !== '.' && char !== ' ') count += 1;
    return count;
  };
  if (countOpaque(quantized.grid) === 0) fail('IMPORT_EMPTY', 'quantized concept has no opaque pixels');
  const normalized = normalizePixelCraftInternal(quantized.grid, quantized.symbols, {
    spurPolicy,
    smoothOrphanColorPixels,
    colorOf: (symbol) => {
      if (symbol.rgba) return symbol.rgba;
      if (symbol.slot === undefined) return undefined;
      const center = options.slotCenters[symbol.slot];
      if (!center) return undefined;
      return toneColor(center, symbol.shade ?? 2);
    },
  });
  const grid = normalized.grid;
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
      colorMode,
      clusters: quantized.clusters,
      orphanCandidates: normalized.orphanCandidates,
      orphanProtected: normalized.orphanProtected,
      orphanSmoothed: normalized.orphanSmoothed,
      postCleanLCornerFilled: normalized.postCleanLCornerFilled,
    },
  };
}
