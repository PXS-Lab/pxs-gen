/**
 * Deterministic reference PNG import: downscale, median-cut quantize, align,
 * crop to the slot region, map to a 3/6-tone ramp and emit equipment parts.
 */

import {
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  GROUND_Y,
  HUMANOID_64_BASE,
  POSE_VARIANTS,
  REQUIRED_LAYER_POSES,
  SLOT_ANCHORS,
  STANDING_HEIGHT,
  type CharacterSlot,
  type ColorRamp,
  type EquipmentSlot,
  type LayerGroup,
  type PoseRaster,
  type PoseVariant,
  type V2Bundle,
  type V2Part,
} from '@pxs-gen/protocol';

import type { GuideBackground } from './guides.ts';
import { decodePng } from './png.ts';
import { SLOT_REGIONS, type SlotRegion } from './slot-regions.ts';
import { WorkspaceError } from './transaction.ts';

export interface ImportOptions {
  background: GuideBackground;
  ramp: 3 | 6;
  characterId: string;
  parts: Readonly<Partial<Record<CharacterSlot, Uint8Array>>>;
  poses: Readonly<Partial<Record<CharacterSlot, Partial<Record<PoseVariant, Uint8Array>>>>>;
  rampNames: Readonly<Partial<Record<CharacterSlot, string>>>;
  fit?: boolean;
  preserveFace?: boolean;
  hidesHair?: boolean;
}

export interface ImportDiagnostic {
  code:
    | 'IMPORT_DRIFT'
    | 'IMPORT_OVERFLOW'
    | 'IMPORT_EMPTY'
    | 'IMPORT_UNMAPPED'
    | 'POSE_COVERAGE_REQUIRED'
    | 'SLOT_NOT_ALLOWED';
  slot: string;
  message: string;
  details?: unknown;
}

export interface ImportResult {
  ok: boolean;
  diagnostics: readonly ImportDiagnostic[];
  bundle: V2Bundle | null;
  parts: readonly {
    slot: CharacterSlot;
    partId: string;
    pose: PoseVariant;
    width: number;
    height: number;
    anchor: [number, number];
    colors: number;
  }[];
}

type Rgb = readonly [number, number, number];

const CANVAS = 64;
const PIXELS = CANVAS * CANVAS;
const MAX_PALETTE = 16;
const KEY_DISTANCE_SQ = 48 * 48;
const FRINGE_DISTANCE_SQ = 96 * 96;
const PROTECTED_JOINT_CELLS = new Uint8Array(PIXELS);
for (const point of Object.values(HUMANOID_64_BASE.protectedJoints)) {
  PROTECTED_JOINT_CELLS[point[1] * CANVAS + point[0]] = 1;
}
const DARK_LUMA = 40;
const SKIN_HUE = [15, 50] as const;
const SKIN_SATURATION = [0.25, 0.75] as const;
const SKIN_LUMA = 120;
const FACE_WINDOW = Object.freeze({ x0: 29, y0: 30, x1: 36, y1: 34 });
const TORSO_BAND = Object.freeze({ x0: 26, y0: 34, x1: 37, y1: 63 });
const DARK_BUCKET = 0;
const ID_MAX_LENGTH = 64;
const ID_RE = new RegExp(`^[a-z0-9][a-z0-9_.-]{0,${String(ID_MAX_LENGTH - 1)}}$`);
const LONGEST_SLOT_PREFIX = `${EQUIPMENT_SLOTS.reduce((longest, slot) => (slot.length > longest.length ? slot : longest), '')}-`;
const MAX_CHARACTER_ID_LENGTH = ID_MAX_LENGTH - LONGEST_SLOT_PREFIX.length;
const RESERVED_RAMPS: Readonly<Record<string, true>> = {
  body_primary: true,
  body_shadow: true,
  body_skin: true,
  body_skin_shadow: true,
  vfx: true,
};
const SLOT_LAYER: Readonly<Record<EquipmentSlot, LayerGroup>> = {
  hair: 'head',
  helmet: 'head',
  chest: 'torso',
  arms_gear: 'arms',
  legs_gear: 'legs',
  cape: 'cape',
  weapon: 'weapon',
  offhand: 'offhand',
};
const CHARACTER_SLOTS: readonly CharacterSlot[] = [...BODY_SLOTS, ...EQUIPMENT_SLOTS];
const CHARACTER_SLOTS_BY_NAME: Readonly<Record<string, true>> = Object.fromEntries(
  CHARACTER_SLOTS.map((slot) => [slot, true]),
);
const POSES_BY_NAME: Readonly<Record<string, true>> = Object.fromEntries(
  POSE_VARIANTS.map((variant) => [variant, true]),
);
const SLOT_PRIORITY: readonly EquipmentSlot[] = [
  'helmet',
  'hair',
  'chest',
  'arms_gear',
  'legs_gear',
  'weapon',
  'offhand',
  'cape',
];
const BAND_PRIORITY: readonly EquipmentSlot[] = [
  'chest',
  'helmet',
  'hair',
  'arms_gear',
  'legs_gear',
  'weapon',
  'offhand',
  'cape',
];
const FIT_SLOTS: Readonly<Record<EquipmentSlot, boolean>> = {
  hair: true,
  helmet: true,
  chest: true,
  arms_gear: true,
  legs_gear: true,
  weapon: false,
  offhand: false,
  cape: false,
};

interface ColorEntry {
  packed: number;
  r: number;
  g: number;
  b: number;
  count: number;
}

interface RampEntry {
  packed: number;
  color: Rgb;
  luma: number;
  hue: number;
  saturation: number;
  count: number;
  bucket?: number;
}

interface QuantizedImage {
  mask: Uint8Array;
  rgb: Uint8Array;
}

interface Crop {
  kept: Uint8Array;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  width: number;
  height: number;
  overflow: number;
  empty: boolean;
}

interface MappedRamp {
  ramp: ColorRamp;
  picked: Rgb[];
  grid: string[];
  colors: number;
}

interface MaskComponent {
  pixels: number[];
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  height: number;
}

function maskComponents(mask: Uint8Array): MaskComponent[] {
  const visited = new Uint8Array(PIXELS);
  const components: MaskComponent[] = [];
  for (let start = 0; start < PIXELS; start += 1) {
    if (mask[start] === 0 || visited[start] !== 0) continue;
    const stack = [start];
    visited[start] = 1;
    const pixels: number[] = [];
    let x0 = CANVAS;
    let y0 = CANVAS;
    let x1 = -1;
    let y1 = -1;
    while (stack.length > 0) {
      const index = stack.pop()!;
      pixels.push(index);
      const x = index % CANVAS;
      const y = (index - x) / CANVAS;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      const neighbors = [
        x > 0 ? index - 1 : -1,
        x < CANVAS - 1 ? index + 1 : -1,
        y > 0 ? index - CANVAS : -1,
        y < CANVAS - 1 ? index + CANVAS : -1,
      ];
      for (const neighbor of neighbors) {
        if (neighbor < 0 || mask[neighbor] === 0 || visited[neighbor] !== 0) continue;
        visited[neighbor] = 1;
        stack.push(neighbor);
      }
    }
    components.push({ pixels, x0, y0, x1, y1, height: y1 - y0 + 1 });
  }
  return components;
}

function fitSilhouette(image: QuantizedImage): QuantizedImage {
  const kept = new Uint8Array(PIXELS);
  let minX = CANVAS;
  let minY = CANVAS;
  let maxX = -1;
  let maxY = -1;
  for (const component of maskComponents(image.mask)) {
    if (component.height <= 2) continue;
    for (const index of component.pixels) kept[index] = 1;
    if (component.x0 < minX) minX = component.x0;
    if (component.y0 < minY) minY = component.y0;
    if (component.x1 > maxX) maxX = component.x1;
    if (component.y1 > maxY) maxY = component.y1;
  }
  if (maxX < 0) return { mask: new Uint8Array(PIXELS), rgb: new Uint8Array(PIXELS * 3) };
  const sourceWidth = maxX - minX + 1;
  const sourceHeight = maxY - minY + 1;
  const targetHeight: number = STANDING_HEIGHT;
  const targetWidth = Math.max(1, Math.round((sourceWidth * targetHeight) / sourceHeight));
  const left = 32 - Math.floor(targetWidth / 2);
  const top = GROUND_Y - targetHeight;
  const mask = new Uint8Array(PIXELS);
  const rgb = new Uint8Array(PIXELS * 3);
  for (let ty = 0; ty < targetHeight; ty += 1) {
    const sy = minY + (targetHeight === 1
      ? Math.floor((sourceHeight - 1) / 2)
      : Math.min(sourceHeight - 1, Math.floor(((ty + 0.5) * sourceHeight) / targetHeight)));
    for (let tx = 0; tx < targetWidth; tx += 1) {
      const sx = minX + (targetWidth === 1
        ? Math.floor((sourceWidth - 1) / 2)
        : Math.min(sourceWidth - 1, Math.floor(((tx + 0.5) * sourceWidth) / targetWidth)));
      const source = sy * CANVAS + sx;
      if (kept[source] === 0) continue;
      const x = left + tx;
      const y = top + ty;
      if (x < 0 || x >= CANVAS || y < 0 || y >= CANVAS) continue;
      const target = y * CANVAS + x;
      mask[target] = 1;
      rgb[target * 3] = image.rgb[source * 3]!;
      rgb[target * 3 + 1] = image.rgb[source * 3 + 1]!;
      rgb[target * 3 + 2] = image.rgb[source * 3 + 2]!;
    }
  }
  return { mask, rgb };
}

function parseKey(background: GuideBackground): Rgb | null {
  if (background === 'transparent') return null;
  if (!/^#[0-9a-fA-F]{6}$/.test(background)) {
    throw new WorkspaceError('IMPORT_INPUT_INVALID', 'import background must be "transparent" or "#rrggbb"', { background });
  }
  return [
    Number.parseInt(background.slice(1, 3), 16),
    Number.parseInt(background.slice(3, 5), 16),
    Number.parseInt(background.slice(5, 7), 16),
  ];
}

function medianCut(entries: readonly ColorEntry[]): Rgb[] {
  if (entries.length === 0) return [];
  let boxes: ColorEntry[][] = [entries.slice()];
  const channelRange = (box: readonly ColorEntry[]): { channel: 'r' | 'g' | 'b'; range: number } => {
    let minR = 255;
    let maxR = 0;
    let minG = 255;
    let maxG = 0;
    let minB = 255;
    let maxB = 0;
    for (const entry of box) {
      if (entry.r < minR) minR = entry.r;
      if (entry.r > maxR) maxR = entry.r;
      if (entry.g < minG) minG = entry.g;
      if (entry.g > maxG) maxG = entry.g;
      if (entry.b < minB) minB = entry.b;
      if (entry.b > maxB) maxB = entry.b;
    }
    const ranges = [maxR - minR, maxG - minG, maxB - minB] as const;
    if (ranges[0] >= ranges[1] && ranges[0] >= ranges[2]) return { channel: 'r', range: ranges[0] };
    if (ranges[1] >= ranges[2]) return { channel: 'g', range: ranges[1] };
    return { channel: 'b', range: ranges[2] };
  };

  while (boxes.length < MAX_PALETTE) {
    let bestIndex = -1;
    let bestRange = 0;
    let bestTotal = -1;
    for (let index = 0; index < boxes.length; index += 1) {
      const box = boxes[index]!;
      if (box.length < 2) continue;
      const { range } = channelRange(box);
      if (range === 0) continue;
      let total = 0;
      for (const entry of box) total += entry.count;
      if (range > bestRange || (range === bestRange && total > bestTotal)) {
        bestIndex = index;
        bestRange = range;
        bestTotal = total;
      }
    }
    if (bestIndex < 0) break;
    const box = boxes[bestIndex]!;
    const { channel } = channelRange(box);
    const sorted = [...box].sort((left, right) =>
      left[channel] - right[channel] || left.packed - right.packed || left.count - right.count);
    let cumulative = 0;
    let split = sorted.length - 1;
    for (let index = 0; index < sorted.length - 1; index += 1) {
      cumulative += sorted[index]!.count;
      if (cumulative * 2 >= bestTotal) {
        split = index + 1;
        break;
      }
    }
    boxes.splice(bestIndex, 1, sorted.slice(0, split), sorted.slice(split));
  }

  const palette: Rgb[] = [];
  const seen = new Set<number>();
  for (const box of boxes) {
    let total = 0;
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    for (const entry of box) {
      total += entry.count;
      sumR += entry.r * entry.count;
      sumG += entry.g * entry.count;
      sumB += entry.b * entry.count;
    }
    const r = Math.round(sumR / total);
    const g = Math.round(sumG / total);
    const b = Math.round(sumB / total);
    const packed = (r << 16) | (g << 8) | b;
    if (seen.has(packed)) continue;
    seen.add(packed);
    palette.push([r, g, b]);
  }
  return palette;
}

function loadQuantized(bytes: Uint8Array, key: Rgb | null): QuantizedImage {
  const decoded = decodePng(bytes);
  const { width, height, rgba } = decoded;
  if (width !== height || width < CANVAS || width > 256 || width % CANVAS !== 0) {
    throw new WorkspaceError(
      'PNG_INVALID',
      `import PNG must be square and exactly 64/128/192/256 px, got ${String(width)}x${String(height)}`,
      { width, height },
    );
  }
  const scale = width / CANVAS;
  const mask = new Uint8Array(PIXELS);
  const rawRgb = new Uint8Array(PIXELS * 3);

  const classify = (x: number, y: number): number => {
    const at = (y * width + x) * 4;
    const r = rgba[at]!;
    const g = rgba[at + 1]!;
    const b = rgba[at + 2]!;
    const a = rgba[at + 3]!;
    if (key === null) return a < 128 ? -1 : (r << 16) | (g << 8) | b;
    const dr = r - key[0];
    const dg = g - key[1];
    const db = b - key[2];
    return dr * dr + dg * dg + db * db <= KEY_DISTANCE_SQ ? -1 : (r << 16) | (g << 8) | b;
  };

  for (let ty = 0; ty < CANVAS; ty += 1) {
    for (let tx = 0; tx < CANVAS; tx += 1) {
      let value: number;
      if (scale === 1) {
        value = classify(tx, ty);
      } else {
        let foreground = 0;
        let background = 0;
        let topLeft = -1;
        const counts = new Map<number, number>();
        for (let oy = 0; oy < scale; oy += 1) {
          for (let ox = 0; ox < scale; ox += 1) {
            const sample = classify(tx * scale + ox, ty * scale + oy);
            if (oy === 0 && ox === 0) topLeft = sample;
            if (sample === -1) {
              background += 1;
              continue;
            }
            foreground += 1;
            counts.set(sample, (counts.get(sample) ?? 0) + 1);
          }
        }
        const foregroundWins = foreground > background
          || (foreground === background && topLeft !== -1);
        value = -1;
        if (foregroundWins) {
          let bestCount = 0;
          for (const [candidate, count] of counts) {
            if (count > bestCount) {
              bestCount = count;
              value = candidate;
            }
          }
        }
      }
      if (value === -1) continue;
      const index = ty * CANVAS + tx;
      mask[index] = 1;
      rawRgb[index * 3] = (value >> 16) & 0xff;
      rawRgb[index * 3 + 1] = (value >> 8) & 0xff;
      rawRgb[index * 3 + 2] = value & 0xff;
    }
  }

  if (key !== null) {
    for (let pass = 0; pass < 2; pass += 1) {
      for (let index = 0; index < PIXELS; index += 1) {
        if (mask[index] === 0) continue;
        const dr = rawRgb[index * 3]! - key[0];
        const dg = rawRgb[index * 3 + 1]! - key[1];
        const db = rawRgb[index * 3 + 2]! - key[2];
        if (dr * dr + dg * dg + db * db <= FRINGE_DISTANCE_SQ) mask[index] = 0;
      }
    }
  }
  for (const component of maskComponents(mask)) {
    if (component.pixels.length >= 4) continue;
    for (const index of component.pixels) mask[index] = 0;
  }

  const entries = new Map<number, ColorEntry>();
  for (let index = 0; index < PIXELS; index += 1) {
    if (mask[index] === 0) continue;
    const r = rawRgb[index * 3]!;
    const g = rawRgb[index * 3 + 1]!;
    const b = rawRgb[index * 3 + 2]!;
    const packed = (r << 16) | (g << 8) | b;
    const existing = entries.get(packed);
    if (existing) existing.count += 1;
    else entries.set(packed, { packed, r, g, b, count: 1 });
  }
  const palette = medianCut([...entries.values()]);
  const nearest = new Map<number, number>();
  for (const entry of entries.values()) {
    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let index = 0; index < palette.length; index += 1) {
      const color = palette[index]!;
      const dr = entry.r - color[0];
      const dg = entry.g - color[1];
      const db = entry.b - color[2];
      const distance = dr * dr + dg * dg + db * db;
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    }
    nearest.set(entry.packed, bestIndex);
  }
  const quantized = new Uint8Array(PIXELS * 3);
  for (let index = 0; index < PIXELS; index += 1) {
    if (mask[index] === 0) continue;
    const packed = (rawRgb[index * 3]! << 16) | (rawRgb[index * 3 + 1]! << 8) | rawRgb[index * 3 + 2]!;
    const color = palette[nearest.get(packed) ?? 0]!;
    quantized[index * 3] = color[0];
    quantized[index * 3 + 1] = color[1];
    quantized[index * 3 + 2] = color[2];
  }
  return { mask, rgb: quantized };
}

function regionMask(region: SlotRegion): { mask: Uint8Array; count: number } {
  const mask = new Uint8Array(PIXELS);
  let count = 0;
  for (let y = region.y0; y <= region.y1; y += 1) {
    for (let x = region.x0; x <= region.x1; x += 1) {
      mask[y * CANVAS + x] = 1;
      count += 1;
    }
  }
  return { mask, count };
}

function findShift(mask: Uint8Array, target: Uint8Array, targetCount: number): { dx: number; dy: number } {
  const offsets: Array<readonly [number, number]> = [];
  for (let dx = -2; dx <= 2; dx += 1) {
    for (let dy = -2; dy <= 2; dy += 1) offsets.push([dx, dy]);
  }
  offsets.sort((left, right) =>
    (Math.abs(left[0]) + Math.abs(left[1])) - (Math.abs(right[0]) + Math.abs(right[1]))
    || left[1] - right[1]
    || left[0] - right[0]);

  let sourceForeground = 0;
  for (let index = 0; index < PIXELS; index += 1) {
    if (mask[index] !== 0) sourceForeground += 1;
  }
  let bestDx = 0;
  let bestDy = 0;
  let bestIou = -1;
  for (const [dx, dy] of offsets) {
    let intersection = 0;
    for (let y = 0; y < CANVAS; y += 1) {
      const sy = y - dy;
      if (sy < 0 || sy >= CANVAS) continue;
      for (let x = 0; x < CANVAS; x += 1) {
        const sx = x - dx;
        if (sx < 0 || sx >= CANVAS) continue;
        if (mask[sy * CANVAS + sx] === 0) continue;
        if (target[y * CANVAS + x] !== 0) intersection += 1;
      }
    }
    const union = sourceForeground + targetCount - intersection;
    const iou = union === 0 ? 0 : intersection / union;
    if (iou > bestIou) {
      bestIou = iou;
      bestDx = dx;
      bestDy = dy;
      if (iou === 1) break;
    }
  }
  return { dx: bestDx, dy: bestDy };
}

function shiftRaster(image: QuantizedImage, dx: number, dy: number): { image: QuantizedImage; offCanvas: number } {
  if (dx === 0 && dy === 0) return { image, offCanvas: 0 };
  const mask = new Uint8Array(PIXELS);
  const rgb = new Uint8Array(PIXELS * 3);
  let offCanvas = 0;
  for (let sy = 0; sy < CANVAS; sy += 1) {
    for (let sx = 0; sx < CANVAS; sx += 1) {
      const source = sy * CANVAS + sx;
      if (image.mask[source] === 0) continue;
      const x = sx + dx;
      const y = sy + dy;
      if (x < 0 || x >= CANVAS || y < 0 || y >= CANVAS) {
        offCanvas += 1;
        continue;
      }
      const target = y * CANVAS + x;
      mask[target] = 1;
      rgb[target * 3] = image.rgb[source * 3]!;
      rgb[target * 3 + 1] = image.rgb[source * 3 + 1]!;
      rgb[target * 3 + 2] = image.rgb[source * 3 + 2]!;
    }
  }
  return { image: { mask, rgb }, offCanvas };
}

function resolveOwnership(rasters: ReadonlyMap<EquipmentSlot, QuantizedImage>): Map<EquipmentSlot, Uint8Array> {
  const owner = new Int8Array(PIXELS).fill(-1);
  for (let y = 0; y < CANVAS; y += 1) {
    for (let x = 0; x < CANVAS; x += 1) {
      const index = y * CANVAS + x;
      const inBand = y >= TORSO_BAND.y0 && y <= TORSO_BAND.y1 && x >= TORSO_BAND.x0 && x <= TORSO_BAND.x1;
      const order = inBand ? BAND_PRIORITY : SLOT_PRIORITY;
      for (const slot of order) {
        const raster = rasters.get(slot);
        if (raster === undefined || raster.mask[index] === 0) continue;
        const region = SLOT_REGIONS[slot];
        if (x < region.x0 || x > region.x1 || y < region.y0 || y > region.y1) continue;
        owner[index] = SLOT_PRIORITY.indexOf(slot);
        break;
      }
    }
  }
  const owned = new Map<EquipmentSlot, Uint8Array>();
  for (const [slot, raster] of rasters) {
    const priority = SLOT_PRIORITY.indexOf(slot);
    const region = SLOT_REGIONS[slot];
    const mask = new Uint8Array(raster.mask);
    for (const [otherSlot, otherRaster] of rasters) {
      if (otherSlot === slot) continue;
      const otherRegion = SLOT_REGIONS[otherSlot];
      for (let y = Math.max(region.y0, otherRegion.y0); y <= Math.min(region.y1, otherRegion.y1); y += 1) {
        for (let x = Math.max(region.x0, otherRegion.x0); x <= Math.min(region.x1, otherRegion.x1); x += 1) {
          const index = y * CANVAS + x;
          if (mask[index] === 0 || otherRaster.mask[index] === 0) continue;
          const pixelOwner = owner[index]!;
          if (pixelOwner !== -1 && pixelOwner !== priority) mask[index] = 0;
        }
      }
    }
    owned.set(slot, mask);
  }
  return owned;
}

function clearFaceWindow(mask: Uint8Array): void {
  for (let y = FACE_WINDOW.y0; y <= FACE_WINDOW.y1; y += 1) {
    for (let x = FACE_WINDOW.x0; x <= FACE_WINDOW.x1; x += 1) mask[y * CANVAS + x] = 0;
  }
}

function cropToRegion(
  mask: Uint8Array,
  region: SlotRegion,
  anchor: readonly [number, number],
  offCanvas = 0,
): Crop {
  const kept = new Uint8Array(PIXELS);
  let overflow = offCanvas;
  let x0 = CANVAS;
  let y0 = CANVAS;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < CANVAS; y += 1) {
    for (let x = 0; x < CANVAS; x += 1) {
      if (mask[y * CANVAS + x] === 0) continue;
      if (x < region.x0 || x > region.x1 || y < region.y0 || y > region.y1) {
        overflow += 1;
        continue;
      }
      if (PROTECTED_JOINT_CELLS[y * CANVAS + x] !== 0) continue;
      kept[y * CANVAS + x] = 1;
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) {
    return { kept, x0: 0, y0: 0, x1: 0, y1: 0, width: 0, height: 0, overflow, empty: true };
  }
  if (anchor[0] < x0) x0 = anchor[0];
  if (anchor[0] > x1) x1 = anchor[0];
  if (anchor[1] < y0) y0 = anchor[1];
  if (anchor[1] > y1) y1 = anchor[1];
  return { kept, x0, y0, x1, y1, width: x1 - x0 + 1, height: y1 - y0 + 1, overflow, empty: false };
}

function toHex(color: Rgb): string {
  return `#${color.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

function lumaOf(color: Rgb): number {
  return 0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2];
}

function distinctColorCount(crop: Crop, rgb: Uint8Array): number {
  const seen = new Set<number>();
  for (let y = crop.y0; y <= crop.y1; y += 1) {
    for (let x = crop.x0; x <= crop.x1; x += 1) {
      const index = y * CANVAS + x;
      if (crop.kept[index] === 0) continue;
      seen.add((rgb[index * 3]! << 16) | (rgb[index * 3 + 1]! << 8) | rgb[index * 3 + 2]!);
    }
  }
  return seen.size;
}

function selectRampColors(
  crop: Crop,
  rgb: Uint8Array,
  rampSize: 3 | 6,
): { picked: Rgb[]; colors: number } | null {
  const counts = new Map<number, RampEntry>();
  let totalPixels = 0;
  for (let y = crop.y0; y <= crop.y1; y += 1) {
    for (let x = crop.x0; x <= crop.x1; x += 1) {
      const index = y * CANVAS + x;
      if (crop.kept[index] === 0) continue;
      const color: Rgb = [rgb[index * 3]!, rgb[index * 3 + 1]!, rgb[index * 3 + 2]!];
      const packed = (color[0] << 16) | (color[1] << 8) | color[2];
      totalPixels += 1;
      const existing = counts.get(packed);
      if (existing) {
        existing.count += 1;
        continue;
      }
      const max = Math.max(color[0], color[1], color[2]);
      const min = Math.min(color[0], color[1], color[2]);
      const delta = max - min;
      const saturation = max === 0 ? 0 : delta / max;
      let hue = 0;
      if (delta > 0) {
        if (max === color[0]) hue = ((color[1] - color[2]) / delta) * 60;
        else if (max === color[1]) hue = ((color[2] - color[0]) / delta + 2) * 60;
        else hue = ((color[0] - color[1]) / delta + 4) * 60;
        if (hue < 0) hue += 360;
      }
      counts.set(packed, { packed, color, luma: lumaOf(color), hue, saturation, count: 1 });
    }
  }
  const entries = [...counts.values()];
  if (entries.length < rampSize) return null;
  const bucketWeights = new Array<number>(13).fill(0);
  let darkPixels = 0;
  for (const entry of entries) {
    const bucket = entry.luma < DARK_LUMA
      ? DARK_BUCKET
      : entry.saturation >= 0.25
        ? 1 + (Math.floor(entry.hue / 30) % 12)
        : DARK_BUCKET;
    entry.bucket = bucket;
    bucketWeights[bucket]! += entry.count;
    if (entry.luma < DARK_LUMA) darkPixels += entry.count;
  }
  let chosen = DARK_BUCKET;
  for (let bucket = 1; bucket <= 12; bucket += 1) {
    if (bucketWeights[bucket]! > bucketWeights[chosen]!) chosen = bucket;
  }
  if (darkPixels * 2 > totalPixels) chosen = DARK_BUCKET;
  const remaining = chosen === DARK_BUCKET
    ? entries
    : entries.filter((entry) => {
      if (entry.bucket === chosen) return true;
      if (entry.luma < DARK_LUMA) return false;
      const skinLike = entry.hue >= SKIN_HUE[0] && entry.hue <= SKIN_HUE[1]
        && entry.saturation >= SKIN_SATURATION[0] && entry.saturation <= SKIN_SATURATION[1]
        && entry.luma > SKIN_LUMA;
      return !skinLike;
    });
  const sorted = remaining
    .slice()
    .sort((left, right) => left.luma - right.luma || left.packed - right.packed);
  const lumas = new Set(sorted.map((entry) => entry.luma));
  if (sorted.length < rampSize || lumas.size < rampSize) return null;
  const tierLastIndex: number[] = [];
  let tier = -1;
  let tierLuma = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < sorted.length; index += 1) {
    const entry = sorted[index]!;
    if (entry.luma !== tierLuma) {
      tier += 1;
      tierLuma = entry.luma;
      tierLastIndex.push(index);
    } else {
      tierLastIndex[tier] = index;
    }
  }
  const total = sorted.reduce((sum, entry) => sum + entry.count, 0);
  const picked: typeof sorted = [];
  let cursor = -1;
  let previousLuma = Number.NEGATIVE_INFINITY;
  for (let step = 0; step < rampSize; step += 1) {
    const remainingAfter = rampSize - 1 - step;
    const maxOrdinal = tier - remainingAfter;
    if (maxOrdinal < 0) return null;
    const maxIndex = tierLastIndex[maxOrdinal]!;
    let minIndex = cursor + 1;
    while (minIndex < sorted.length && sorted[minIndex]!.luma <= previousLuma) minIndex += 1;
    if (minIndex > maxIndex) return null;
    const target = (step * (total - 1)) / (rampSize - 1);
    let cumulative = 0;
    let weightedIndex = sorted.length - 1;
    for (let index = 0; index < sorted.length; index += 1) {
      cumulative += sorted[index]!.count;
      if (cumulative > target) {
        weightedIndex = index;
        break;
      }
    }
    const index = Math.min(Math.max(weightedIndex, minIndex), maxIndex);
    picked.push(sorted[index]!);
    cursor = index;
    previousLuma = sorted[index]!.luma;
  }
  for (let step = 1; step < picked.length; step += 1) {
    if (picked[step]!.luma <= picked[step - 1]!.luma) return null;
  }
  return { picked: picked.map((entry) => entry.color), colors: entries.length };
}

function mapRamp(crop: Crop, rgb: Uint8Array, rampSize: 3 | 6): MappedRamp | null {
  const selection = selectRampColors(crop, rgb, rampSize);
  if (selection === null) return null;
  const pickedColors = selection.picked;
  const ramp = pickedColors.map(toHex) as unknown as ColorRamp;
  const grid: string[] = [];
  for (let y = crop.y0; y <= crop.y1; y += 1) {
    let row = '';
    for (let x = crop.x0; x <= crop.x1; x += 1) {
      const index = y * CANVAS + x;
      if (crop.kept[index] === 0) {
        row += '.';
        continue;
      }
      const r = rgb[index * 3]!;
      const g = rgb[index * 3 + 1]!;
      const b = rgb[index * 3 + 2]!;
      let bestIndex = 0;
      let bestDistance = Number.POSITIVE_INFINITY;
      for (let step = 0; step < pickedColors.length; step += 1) {
        const color = pickedColors[step]!;
        const dr = r - color[0];
        const dg = g - color[1];
        const db = b - color[2];
        const distance = dr * dr + dg * dg + db * db;
        if (distance < bestDistance) {
          bestDistance = distance;
          bestIndex = step;
        }
      }
      row += String(bestIndex + 1);
    }
    grid.push(row);
  }
  return { ramp, picked: pickedColors, grid, colors: selection.colors };
}

function mapPoseGrid(crop: Crop, rgb: Uint8Array, picked: readonly Rgb[]): string[] {
  const grid: string[] = [];
  for (let y = crop.y0; y <= crop.y1; y += 1) {
    let row = '';
    for (let x = crop.x0; x <= crop.x1; x += 1) {
      const index = y * CANVAS + x;
      if (crop.kept[index] === 0) {
        row += '.';
        continue;
      }
      const r = rgb[index * 3]!;
      const g = rgb[index * 3 + 1]!;
      const b = rgb[index * 3 + 2]!;
      let bestIndex = 0;
      let bestDistance = Number.POSITIVE_INFINITY;
      for (let step = 0; step < picked.length; step += 1) {
        const color = picked[step]!;
        const dr = r - color[0];
        const dg = g - color[1];
        const db = b - color[2];
        const distance = dr * dr + dg * dg + db * db;
        if (distance < bestDistance) {
          bestDistance = distance;
          bestIndex = step;
        }
      }
      row += String(bestIndex + 1);
    }
    grid.push(row);
  }
  return grid;
}

function assertCharacterSlot(rawSlot: string): CharacterSlot {
  if (!Object.hasOwn(CHARACTER_SLOTS_BY_NAME, rawSlot)) {
    throw new WorkspaceError('IMPORT_INPUT_INVALID', `unknown character slot "${rawSlot}"`, {
      slot: rawSlot,
      allowed: CHARACTER_SLOTS,
    });
  }
  return rawSlot as CharacterSlot;
}

function assertRampName(name: string): void {
  if (!ID_RE.test(name) || Object.hasOwn(RESERVED_RAMPS, name)) {
    throw new WorkspaceError('IMPORT_INPUT_INVALID', `invalid ramp name "${name}"`, { rampName: name });
  }
}

/** Convert supplied reference PNGs into delta-only equipment parts on a copy of the base bundle. */
export function convertPngToParts(base: V2Bundle, options: ImportOptions): ImportResult {
  const key = parseKey(options.background);
  if (options.ramp !== 3 && options.ramp !== 6) {
    throw new WorkspaceError('IMPORT_INPUT_INVALID', 'import ramp must be 3 or 6', { ramp: options.ramp });
  }
  if (options.characterId.length > MAX_CHARACTER_ID_LENGTH) {
    throw new WorkspaceError(
      'IMPORT_INPUT_INVALID',
      `character id must be at most ${String(MAX_CHARACTER_ID_LENGTH)} characters so derived part and ramp ids (longest prefix "${LONGEST_SLOT_PREFIX}") stay within ${String(ID_MAX_LENGTH)} characters`,
      { characterId: options.characterId, maxLength: MAX_CHARACTER_ID_LENGTH },
    );
  }
  if (!ID_RE.test(options.characterId)) {
    throw new WorkspaceError('IMPORT_INPUT_INVALID', `invalid character id "${options.characterId}"`, {
      characterId: options.characterId,
    });
  }

  const fit = options.fit === true;
  const preserveFace = options.preserveFace !== false;
  const hidesHair = options.hidesHair !== false;
  const defaultImages = new Map<CharacterSlot, Uint8Array>();
  for (const [rawSlot, bytes] of Object.entries(options.parts)) {
    if (bytes === undefined) continue;
    defaultImages.set(assertCharacterSlot(rawSlot), bytes);
  }
  const poseImages = new Map<CharacterSlot, Map<PoseVariant, Uint8Array>>();
  for (const [rawSlot, variants] of Object.entries(options.poses)) {
    if (variants === undefined) continue;
    const slot = assertCharacterSlot(rawSlot);
    let slotVariants = poseImages.get(slot);
    if (!slotVariants) {
      slotVariants = new Map();
      poseImages.set(slot, slotVariants);
    }
    for (const [rawVariant, bytes] of Object.entries(variants)) {
      if (bytes === undefined) continue;
      if (!Object.hasOwn(POSES_BY_NAME, rawVariant) || rawVariant === 'default') {
        throw new WorkspaceError('IMPORT_INPUT_INVALID', `unknown pose variant "${rawVariant}"`, {
          slot,
          variant: rawVariant,
          allowed: POSE_VARIANTS.filter((variant) => variant !== 'default'),
        });
      }
      slotVariants.set(rawVariant as PoseVariant, bytes);
    }
  }

  const chosenRampNames = new Map<EquipmentSlot, string>();
  for (const slot of EQUIPMENT_SLOTS) {
    if (!defaultImages.has(slot)) continue;
    const name = options.rampNames[slot] ?? `${slot}_${options.characterId}`;
    assertRampName(name);
    for (const [otherSlot, otherName] of chosenRampNames) {
      if (otherName === name) {
        throw new WorkspaceError(
          'IMPORT_INPUT_INVALID',
          `ramp name "${name}" for slot "${slot}" collides with imported slot "${otherSlot}"`,
          { slot, rampName: name, conflictSlot: otherSlot },
        );
      }
    }
    for (const [rawOther, existingName] of Object.entries(base.palette.slotRamps)) {
      if (rawOther === slot || existingName !== name) continue;
      throw new WorkspaceError(
        'IMPORT_INPUT_INVALID',
        `ramp name "${name}" for slot "${slot}" is already used by slot "${rawOther}"`,
        { slot, rampName: name, conflictSlot: rawOther },
      );
    }
    chosenRampNames.set(slot, name);
  }

  const diagnostics: ImportDiagnostic[] = [];
  let errorCount = 0;
  const report = (diagnostic: ImportDiagnostic): void => {
    diagnostics.push(diagnostic);
    if (diagnostic.code !== 'IMPORT_DRIFT' && diagnostic.code !== 'IMPORT_OVERFLOW') errorCount += 1;
  };
  const partInfos: ImportResult['parts'][number][] = [];
  const bundle = structuredClone(base);
  bundle.id = options.characterId;
  let emittedSlots = 0;

  for (const slot of BODY_SLOTS) {
    const hasDefault = defaultImages.has(slot);
    const poseMap = poseImages.get(slot);
    const hasPoses = poseMap !== undefined && poseMap.size > 0;
    if (!hasDefault && !hasPoses) continue;
    report({
      code: 'SLOT_NOT_ALLOWED',
      slot,
      message: `body slot "${slot}" cannot be imported; only equipment slots are allowed`,
    });
  }

  const alignedDefaults = new Map<EquipmentSlot, {
    shift: { dx: number; dy: number };
    raster: QuantizedImage;
    offCanvas: number;
  }>();
  for (const slot of EQUIPMENT_SLOTS) {
    const bytes = defaultImages.get(slot);
    if (bytes === undefined) continue;
    const loaded = loadQuantized(bytes, key);
    if (fit && FIT_SLOTS[slot]) {
      alignedDefaults.set(slot, { shift: { dx: 0, dy: 0 }, raster: fitSilhouette(loaded), offCanvas: 0 });
      continue;
    }
    const region = SLOT_REGIONS[slot];
    const regionTarget = regionMask(region);
    const shift = findShift(loaded.mask, regionTarget.mask, regionTarget.count);
    const shifted = shiftRaster(loaded, shift.dx, shift.dy);
    alignedDefaults.set(slot, { shift, raster: shifted.image, offCanvas: shifted.offCanvas });
  }
  const alignedRasters = new Map<EquipmentSlot, QuantizedImage>();
  for (const [slot, entry] of alignedDefaults) alignedRasters.set(slot, entry.raster);
  const ownedMasks = resolveOwnership(alignedRasters);
  const slotAnchorOf = (slot: EquipmentSlot): readonly [number, number] =>
    [32 + SLOT_ANCHORS[slot][0], GROUND_Y + SLOT_ANCHORS[slot][1]] as const;
  const defaultCrops = new Map<EquipmentSlot, Crop>();
  for (const [slot, entry] of alignedDefaults) {
    const mask = ownedMasks.get(slot)!;
    if (slot === 'hair' && preserveFace) clearFaceWindow(mask);
    defaultCrops.set(slot, cropToRegion(mask, SLOT_REGIONS[slot], slotAnchorOf(slot), entry.offCanvas));
  }
  interface AlignedPose {
    shift: { dx: number; dy: number };
    raster: QuantizedImage;
    offCanvas: number;
  }
  const alignedPoses = new Map<EquipmentSlot, Map<PoseVariant, AlignedPose>>();
  for (const slot of alignedDefaults.keys()) {
    const variantMap = poseImages.get(slot);
    if (variantMap === undefined) continue;
    const defaultCrop = defaultCrops.get(slot)!;
    let defaultKeptCount = 0;
    for (let index = 0; index < PIXELS; index += 1) defaultKeptCount += defaultCrop.kept[index]!;
    const poses = new Map<PoseVariant, AlignedPose>();
    for (const [variant, bytes] of variantMap) {
      const loaded = loadQuantized(bytes, key);
      if (fit && FIT_SLOTS[slot]) {
        poses.set(variant, { shift: { dx: 0, dy: 0 }, raster: fitSilhouette(loaded), offCanvas: 0 });
        continue;
      }
      const shift = findShift(loaded.mask, defaultCrop.kept, defaultKeptCount);
      const shifted = shiftRaster(loaded, shift.dx, shift.dy);
      poses.set(variant, { shift, raster: shifted.image, offCanvas: shifted.offCanvas });
    }
    alignedPoses.set(slot, poses);
  }
  const ownedPoseMasks = new Map<PoseVariant, Map<EquipmentSlot, Uint8Array>>();
  const poseOwnership = (variant: PoseVariant): Map<EquipmentSlot, Uint8Array> => {
    const cached = ownedPoseMasks.get(variant);
    if (cached !== undefined) return cached;
    const rasters = new Map<EquipmentSlot, QuantizedImage>();
    for (const [slot, entry] of alignedDefaults) {
      const pose = alignedPoses.get(slot)?.get(variant);
      rasters.set(slot, pose === undefined ? entry.raster : pose.raster);
    }
    const owned = resolveOwnership(rasters);
    ownedPoseMasks.set(variant, owned);
    return owned;
  };

  for (const equipmentSlot of EQUIPMENT_SLOTS) {
    const hasDefault = defaultImages.has(equipmentSlot);
    const poseMap = poseImages.get(equipmentSlot);
    const hasPoses = poseMap !== undefined && poseMap.size > 0;
    if (!hasDefault && !hasPoses) continue;
    const errorsBeforeSlot = errorCount;

    const defaultBytes = defaultImages.get(equipmentSlot);
    if (defaultBytes === undefined) {
      report({
        code: 'IMPORT_EMPTY',
        slot: equipmentSlot,
        message: `slot "${equipmentSlot}" requires a default PNG in --parts`,
      });
      continue;
    }
    const aligned = alignedDefaults.get(equipmentSlot)!;
    if (aligned.shift.dx !== 0 || aligned.shift.dy !== 0) {
      report({
        code: 'IMPORT_DRIFT',
        slot: equipmentSlot,
        message: `slot "${equipmentSlot}" aligned by (${String(aligned.shift.dx)}, ${String(aligned.shift.dy)})`,
        details: { dx: aligned.shift.dx, dy: aligned.shift.dy },
      });
    }

    const region = SLOT_REGIONS[equipmentSlot];
    const slotAnchor = slotAnchorOf(equipmentSlot);
    const defaultRaster = aligned.raster;
    const defaultCrop = defaultCrops.get(equipmentSlot)!;
    if (defaultCrop.overflow > 0) {
      report({
        code: 'IMPORT_OVERFLOW',
        slot: equipmentSlot,
        message: `slot "${equipmentSlot}" dropped ${String(defaultCrop.overflow)} foreground pixel(s) outside its region`,
        details: { count: defaultCrop.overflow },
      });
    }
    if (defaultCrop.empty) {
      report({
        code: 'IMPORT_EMPTY',
        slot: equipmentSlot,
        message: `slot "${equipmentSlot}" has no foreground pixels inside its region`,
      });
      continue;
    }
    const mapped = mapRamp(defaultCrop, defaultRaster.rgb, options.ramp);
    if (mapped === null) {
      report({
        code: 'IMPORT_UNMAPPED',
        slot: equipmentSlot,
        message: `slot "${equipmentSlot}" has fewer than ${String(options.ramp)} distinct-luma colors for a ${String(options.ramp)}-tone ramp`,
      });
      continue;
    }

    const required = REQUIRED_LAYER_POSES[SLOT_LAYER[equipmentSlot]];
    const missing = required.filter((variant) => poseMap?.get(variant) === undefined);
    if (missing.length > 0) {
      report({
        code: 'POSE_COVERAGE_REQUIRED',
        slot: equipmentSlot,
        message: `slot "${equipmentSlot}" is missing required pose variant(s): ${missing.join(', ')}`,
        details: { missing },
      });
      continue;
    }

    let defaultKeptCount = 0;
    for (let index = 0; index < PIXELS; index += 1) defaultKeptCount += defaultCrop.kept[index]!;
    const anchor = [
      slotAnchor[0] - defaultCrop.x0,
      slotAnchor[1] - defaultCrop.y0,
    ] as [number, number];
    const partId = `${equipmentSlot}-${options.characterId}`;
    if (!ID_RE.test(partId)) {
      throw new WorkspaceError('IMPORT_INPUT_INVALID', `invalid part id "${partId}"`, { partId });
    }
    const slotParts: ImportResult['parts'][number][] = [{
      slot: equipmentSlot,
      partId,
      pose: 'default',
      width: defaultCrop.width,
      height: defaultCrop.height,
      anchor: [anchor[0], anchor[1]],
      colors: mapped.colors,
    }];
    const rasterPoses: Partial<Record<PoseVariant, PoseRaster>> = {};
    const defaultRasterPose: PoseRaster = { grid: mapped.grid, anchor: [anchor[0], anchor[1]] };

    for (const variant of POSE_VARIANTS) {
      if (variant === 'default') continue;
      if (poseMap?.get(variant) === undefined) continue;
      const alignedPose = alignedPoses.get(equipmentSlot)?.get(variant);
      if (alignedPose === undefined) continue;
      const { shift, raster } = alignedPose;
      if (shift.dx !== 0 || shift.dy !== 0) {
        report({
          code: 'IMPORT_DRIFT',
          slot: equipmentSlot,
          message: `slot "${equipmentSlot}" pose "${variant}" aligned by (${String(shift.dx)}, ${String(shift.dy)})`,
          details: { dx: shift.dx, dy: shift.dy },
        });
      }
      const poseMask = poseOwnership(variant).get(equipmentSlot)!;
      if (equipmentSlot === 'hair' && preserveFace) clearFaceWindow(poseMask);
      const crop = cropToRegion(poseMask, region, slotAnchor, alignedPose.offCanvas);
      if (crop.overflow > 0) {
        report({
          code: 'IMPORT_OVERFLOW',
          slot: equipmentSlot,
          message: `slot "${equipmentSlot}" pose "${variant}" dropped ${String(crop.overflow)} foreground pixel(s) outside its region`,
          details: { count: crop.overflow },
        });
      }
      if (crop.empty) {
        report({
          code: 'IMPORT_EMPTY',
          slot: equipmentSlot,
          message: `slot "${equipmentSlot}" pose "${variant}" has no foreground pixels inside its region`,
        });
        continue;
      }
      const poseAnchor = [
        slotAnchor[0] - crop.x0,
        slotAnchor[1] - crop.y0,
      ] as [number, number];
      rasterPoses[variant] = {
        grid: mapPoseGrid(crop, raster.rgb, mapped.picked),
        anchor: [poseAnchor[0], poseAnchor[1]],
      };
      slotParts.push({
        slot: equipmentSlot,
        partId,
        pose: variant,
        width: crop.width,
        height: crop.height,
        anchor: [poseAnchor[0], poseAnchor[1]],
        colors: distinctColorCount(crop, raster.rgb),
      });
    }
    if (errorCount !== errorsBeforeSlot) continue;

    const rampName = chosenRampNames.get(equipmentSlot)!;
    const part: V2Part = {
      id: partId,
      slot: equipmentSlot,
      raster: {
        default: defaultRasterPose,
        ...(Object.keys(rasterPoses).length > 0 ? { poses: rasterPoses } : {}),
      },
      ...(equipmentSlot === 'helmet' && hidesHair ? { hidesHair: true } : {}),
    };
    bundle.parts = { ...bundle.parts, [equipmentSlot]: part };
    bundle.equipment = { ...bundle.equipment, [equipmentSlot]: partId };
    bundle.palette = {
      ...bundle.palette,
      ramps: { ...bundle.palette.ramps, [rampName]: mapped.ramp },
      slotRamps: { ...bundle.palette.slotRamps, [equipmentSlot]: rampName },
    };
    partInfos.push(...slotParts);
    emittedSlots += 1;
  }

  const ok = errorCount === 0 && emittedSlots > 0;
  return {
    ok,
    diagnostics,
    bundle: ok ? bundle : null,
    parts: partInfos,
  };
}
