/**
 * Deterministic raw-spritesheet slicer/decomposer for pxs-gen/2.0 action
 * extensions. Supports raw sheets, a color-key mask sheet and layered input.
 */
import { composeV2Frame, type V2LayerTransform, type V2ScenePart } from '@pxs-gen/pixel';
import {
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  GROUND_Y,
  HUMANOID_64_BASE,
  LAYER_GROUPS,
  POSE_VARIANTS,
  PRESET_ACTION_IDS,
  resolvePose,
  validateActionExtension,
  type ActionExtension,
  type ActionFrame,
  type CharacterSlot,
  type LayerGroup,
  type PoseRaster,
  type PoseVariant,
  type V2Bundle,
  type V2Part,
} from '@pxs-gen/protocol';

import type { GuideBackground } from './guides.ts';
import { decodePng, encodePng } from './png.ts';
import { WorkspaceError } from './transaction.ts';

const CANVAS = 64;
const PIXELS = CANVAS * CANVAS;
const KEY_DISTANCE_SQ = 48 * 48;
// Protocol files a reviewed PR must touch to admit new closed poses (spec §4.5).
const REQUIRED_PROPOSAL_CHANGES: readonly string[] = [
  'packages/protocol/src/v2/constants.ts POSE_VARIANTS',
  'packages/protocol/src/v2/poses.ts REQUIRED_LAYER_POSES',
  'packages/protocol/src/v2/validate.ts LAYER_VARIANT_WHITELIST',
  'packages/protocol/src/v2/base.ts part poses',
  'packages/protocol/src/v2/actions.ts',
  'docs/protocol-v2.md',
  'scripts/verify-v2-docs.ts POSE_VARIANTS',
];
// Fixed layer color key from spec §4.2.
const MASK_KEY_RGB: Readonly<Record<LayerGroup, readonly [number, number, number]>> = {
  cape: [0xaa, 0x00, 0xff],
  legs: [0xff, 0xff, 0x00],
  torso: [0x00, 0xff, 0xff],
  bust: [0xff, 0x00, 0xff],
  head: [0xff, 0x88, 0x00],
  arms: [0x00, 0xff, 0x00],
  offhand: [0x00, 0x00, 0xff],
  weapon: [0xff, 0x00, 0x00],
  vfx: [0xff, 0xff, 0xff],
};

// Mirrors LAYER_VARIANT_WHITELIST from packages/protocol/src/v2/validate.ts;
// the protocol package does not export it and Task 2 may not edit protocol files.
const LAYER_VARIANT_WHITELIST: Readonly<Record<LayerGroup, readonly PoseVariant[]>> = {
  head: ['default'],
  torso: ['default'],
  legs: ['default', 'walk_a', 'pass_a', 'walk_b', 'pass_b', 'strike'],
  arms: ['default', 'walk_a', 'walk_b', 'windup', 'strike', 'follow', 'thrust', 'guard_low', 'upward'],
  bust: ['default', 'follow', 'walk_a', 'walk_b', 'strike'],
  cape: POSE_VARIANTS,
  offhand: POSE_VARIANTS,
  weapon: POSE_VARIANTS,
  vfx: POSE_VARIANTS,
};

export type SliceDiagnosticCode =
  | 'SLICE_DRIFT'
  | 'SLICE_CLIPPING'
  | 'SLICE_OVERFLOW'
  | 'SLICE_EMPTY'
  | 'POSE_OUTSIDE_CLOSED_SET'
  | 'MASK_AMBIGUOUS';

export interface SliceDiagnostic {
  code: SliceDiagnosticCode;
  frame: number;
  layer?: LayerGroup;
  message: string;
  details?: unknown;
}

export interface SliceLayerReport {
  layer: LayerGroup;
  variant: PoseVariant | null;
  dx: number;
  dy: number;
  f1: number;
}

export interface SliceFrameResult {
  frame: number;
  target: number;
  unexplained: number;
  missing: number;
  layers: readonly SliceLayerReport[];
}

export interface ActionProposalLayer {
  variant?: string;
  dx?: number;
  dy?: number;
  hidden?: true;
}

export interface ActionProposalFrame {
  durationMs: number;
  layers: Record<string, ActionProposalLayer>;
}

export interface ActionProposalSample {
  layer: LayerGroup;
  frame: number;
  path: string;
  png: Uint8Array;
}

export interface ActionProposal {
  schema: 'pxs-action-ext-proposal/1';
  actionId: string;
  name: string;
  frameCount: number;
  loop: boolean;
  durationMs: number;
  basedOnBundle: string;
  openPoses: readonly { layer: LayerGroup; frames: readonly number[]; samplePrefix: string }[];
  frames: readonly ActionProposalFrame[];
  requiredChanges: readonly string[];
  samples: readonly ActionProposalSample[];
}

export interface SliceOptions {
  id: string;
  name: string;
  frames: number;
  layout?: 'strip' | 'grid';
  columns?: number;
  loop?: boolean;
  durationMs?: number;
  align?: number;
  colors?: 4 | 8 | 16;
  pass?: 1 | 2 | 3;
  bg?: GuideBackground;
  mask?: Uint8Array;
  layers?: Readonly<Partial<Record<LayerGroup, Uint8Array>>>;
}

export interface SliceResult {
  ok: boolean;
  manualRedrawShare: number;
  diagnostics: readonly SliceDiagnostic[];
  extension: ActionExtension | null;
  proposal: ActionProposal | null;
  perFrame: readonly SliceFrameResult[];
}

const SLOT_LAYER: Readonly<Record<CharacterSlot | 'vfx', LayerGroup>> = {
  head: 'head',
  torso: 'torso',
  bust: 'bust',
  arms: 'arms',
  legs: 'legs',
  hair: 'head',
  helmet: 'head',
  chest: 'torso',
  arms_gear: 'arms',
  legs_gear: 'legs',
  cape: 'cape',
  weapon: 'weapon',
  offhand: 'offhand',
  vfx: 'vfx',
};

// Raw greedy ownership follows spec §4.3 step 3 paint order back-to-front.
const PROCESS_ORDER: readonly LayerGroup[] = [
  'cape', 'legs', 'torso', 'bust', 'head', 'arms', 'offhand', 'weapon', 'vfx',
];

interface EffectivePart {
  slot: CharacterSlot;
  part: V2Part;
  isBase: boolean;
  sourcePath: string;
}

interface CandidatePixel {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
}

interface LayerCandidate {
  variant: PoseVariant;
  pixels: readonly CandidatePixel[];
}

interface BestMatch {
  variant: PoseVariant;
  dx: number;
  dy: number;
  claimed: number;
  match: number;
  outT: number;
  f1: number;
  clipped: number;
}

interface DirectMatch {
  variant: PoseVariant;
  dx: number;
  dy: number;
  overlap: number;
  match: number;
  outT: number;
  f1: number;
  clipped: number;
}

function invalidGeometry(message: string, details?: unknown): never {
  throw new WorkspaceError('SHEET_INVALID' as never, message, details);
}

function parseBackground(value: GuideBackground | undefined): readonly [number, number, number] | null {
  if (value === undefined || value === 'transparent') return null;
  if (!/^#[0-9a-fA-F]{6}$/.test(value)) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'slice background must be "transparent" or "#rrggbb"', { bg: value });
  }
  return [
    Number.parseInt(value.slice(1, 3), 16),
    Number.parseInt(value.slice(3, 5), 16),
    Number.parseInt(value.slice(5, 7), 16),
  ];
}

function effectiveParts(bundle: V2Bundle): EffectivePart[] {
  const parts: EffectivePart[] = [];
  for (const slot of BODY_SLOTS) {
    const supplied = bundle.parts[slot];
    if (supplied) {
      parts.push({ slot, part: supplied, isBase: false, sourcePath: `/parts/${slot}` });
    } else {
      parts.push({
        slot,
        part: HUMANOID_64_BASE.bodyParts[slot],
        isBase: true,
        sourcePath: `/base/bodyParts/${slot}`,
      });
    }
  }
  for (const slot of EQUIPMENT_SLOTS) {
    const supplied = bundle.parts[slot];
    if (supplied && bundle.equipment[slot] === supplied.id) {
      parts.push({ slot, part: supplied, isBase: false, sourcePath: `/parts/${slot}` });
    }
  }
  return parts;
}

function poseAvailability(part: V2Part): Record<string, PoseRaster> {
  const available: Record<string, PoseRaster> = { default: part.raster.default };
  if (part.raster.poses) {
    for (const pose of Object.keys(part.raster.poses)) {
      const raster = part.raster.poses[pose as PoseVariant];
      if (raster !== undefined) available[pose] = raster;
    }
  }
  return available;
}

function candidateFor(
  layer: LayerGroup,
  variant: PoseVariant,
  parts: readonly EffectivePart[],
  bundle: V2Bundle,
): LayerCandidate | null {
  const layerParts = parts.filter((entry) => SLOT_LAYER[entry.slot] === layer);
  if (layerParts.length === 0) return null;
  const scene: V2ScenePart[] = [];
  for (const entry of layerParts) {
    const resolution = resolvePose(variant, poseAvailability(entry.part));
    if (!resolution) continue;
    const used = resolution.used;
    const raster = used === 'default'
      ? entry.part.raster.default
      : entry.part.raster.poses?.[used] ?? entry.part.raster.default;
    scene.push({
      slot: entry.slot,
      part: entry.part,
      layer,
      isBase: entry.isBase,
      raster,
      dx: 0,
      dy: 0,
      requestedPose: variant,
      resolvedPose: used,
      fallbackSource: used === variant ? 'exact' : entry.isBase ? 'base' : 'part',
      sourcePath: entry.sourcePath,
      noOutline: entry.part.noOutline === true,
    });
  }
  if (scene.length === 0) return null;
  const transforms = {} as Record<LayerGroup, V2LayerTransform>;
  for (const group of LAYER_GROUPS) {
    transforms[group] = {
      dx: 0,
      dy: 0,
      variant: group === layer ? variant : 'default',
      hidden: group !== layer,
      partOverride: null,
    };
  }
  const composed = composeV2Frame(scene, transforms, bundle.palette);
  const pixels: CandidatePixel[] = [];
  for (let index = 0; index < PIXELS; index += 1) {
    const at = index * 4;
    if (composed.rgba[at + 3] === 0) continue;
    pixels.push({
      x: index % CANVAS,
      y: Math.floor(index / CANVAS),
      r: composed.rgba[at]!,
      g: composed.rgba[at + 1]!,
      b: composed.rgba[at + 2]!,
    });
  }
  return { variant, pixels };
}

function layerCandidates(
  layer: LayerGroup,
  parts: readonly EffectivePart[],
  bundle: V2Bundle,
): LayerCandidate[] {
  if (!parts.some((entry) => SLOT_LAYER[entry.slot] === layer)) return [];
  const result: LayerCandidate[] = [];
  for (const variant of LAYER_VARIANT_WHITELIST[layer]) {
    const candidate = candidateFor(layer, variant, parts, bundle);
    if (candidate) result.push(candidate);
  }
  return result;
}

interface DownscaledFrame {
  mask: Uint8Array;
  rgb: Uint8Array;
}

function downscaleCell(
  rgba: Uint8Array,
  sheetWidth: number,
  originX: number,
  originY: number,
  scale: number,
  key: readonly [number, number, number] | null,
): DownscaledFrame {
  const mask = new Uint8Array(PIXELS);
  const rgb = new Uint8Array(PIXELS * 3);
  for (let ty = 0; ty < CANVAS; ty += 1) {
    for (let tx = 0; tx < CANVAS; tx += 1) {
      let foreground = 0;
      let background = 0;
      let topLeftForeground = false;
      const counts = new Map<number, number>();
      for (let oy = 0; oy < scale; oy += 1) {
        for (let ox = 0; ox < scale; ox += 1) {
          const sx = originX + tx * scale + ox;
          const sy = originY + ty * scale + oy;
          const at = (sy * sheetWidth + sx) * 4;
          const r = rgba[at]!;
          const g = rgba[at + 1]!;
          const b = rgba[at + 2]!;
          const a = rgba[at + 3]!;
          let isBackground: boolean;
          if (key === null) {
            isBackground = a < 128;
          } else {
            const dr = r - key[0];
            const dg = g - key[1];
            const db = b - key[2];
            isBackground = a < 128 || dr * dr + dg * dg + db * db <= KEY_DISTANCE_SQ;
          }
          if (oy === 0 && ox === 0) topLeftForeground = !isBackground;
          if (isBackground) {
            background += 1;
          } else {
            foreground += 1;
            const packed = (r << 16) | (g << 8) | b;
            counts.set(packed, (counts.get(packed) ?? 0) + 1);
          }
        }
      }
      const wins = foreground > background || (foreground === background && topLeftForeground);
      if (!wins) continue;
      let bestColor = 0;
      let bestCount = 0;
      for (const [packed, count] of counts) {
        if (count > bestCount) {
          bestCount = count;
          bestColor = packed;
        }
      }
      const index = ty * CANVAS + tx;
      mask[index] = 1;
      rgb[index * 3] = (bestColor >> 16) & 0xff;
      rgb[index * 3 + 1] = (bestColor >> 8) & 0xff;
      rgb[index * 3 + 2] = bestColor & 0xff;
    }
  }
  return { mask, rgb };
}

function maskCount(mask: Uint8Array): number {
  let total = 0;
  for (let index = 0; index < PIXELS; index += 1) if (mask[index] === 1) total += 1;
  return total;
}

function shiftMask(mask: Uint8Array, dx: number, dy: number): Uint8Array {
  const shifted = new Uint8Array(PIXELS);
  for (let y = 0; y < CANVAS; y += 1) {
    for (let x = 0; x < CANVAS; x += 1) {
      if (mask[y * CANVAS + x] === 0) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= CANVAS || ny < 0 || ny >= CANVAS) continue;
      shifted[ny * CANVAS + nx] = 1;
    }
  }
  return shifted;
}

function classifyMaskPixel(r: number, g: number, b: number, a: number): { label: number; ambiguous: boolean } {
  if (a < 128 || (r === 0 && g === 0 && b === 0)) return { label: 0, ambiguous: false };
  let nearest = 0;
  let nearestSq = Number.POSITIVE_INFINITY;
  for (let index = 0; index < LAYER_GROUPS.length; index += 1) {
    const key = MASK_KEY_RGB[LAYER_GROUPS[index]!];
    const dr = r - key[0];
    const dg = g - key[1];
    const db = b - key[2];
    const distanceSq = dr * dr + dg * dg + db * db;
    if (distanceSq < nearestSq) {
      nearestSq = distanceSq;
      nearest = index + 1;
    }
  }
  if (nearestSq > KEY_DISTANCE_SQ) return { label: 0, ambiguous: true };
  return { label: nearest, ambiguous: false };
}

function classifyMaskCell(
  rgba: Uint8Array,
  maskWidth: number,
  originX: number,
  originY: number,
  scale: number,
): { layers: Record<LayerGroup, Uint8Array>; ambiguous: number } {
  const layers = {} as Record<LayerGroup, Uint8Array>;
  for (const layer of LAYER_GROUPS) layers[layer] = new Uint8Array(PIXELS);
  let ambiguous = 0;
  const counts = new Int32Array(LAYER_GROUPS.length + 1);
  for (let ty = 0; ty < CANVAS; ty += 1) {
    for (let tx = 0; tx < CANVAS; tx += 1) {
      counts.fill(0);
      let topLeftLabel = 0;
      for (let oy = 0; oy < scale; oy += 1) {
        for (let ox = 0; ox < scale; ox += 1) {
          const sx = originX + tx * scale + ox;
          const sy = originY + ty * scale + oy;
          const at = (sy * maskWidth + sx) * 4;
          const classified = classifyMaskPixel(rgba[at]!, rgba[at + 1]!, rgba[at + 2]!, rgba[at + 3]!);
          if (classified.ambiguous) ambiguous += 1;
          if (oy === 0 && ox === 0) topLeftLabel = classified.label;
          counts[classified.label] += 1;
        }
      }
      let bestLabel = 0;
      let bestCount = -1;
      for (let label = 0; label < counts.length; label += 1) {
        if (counts[label]! > bestCount) {
          bestCount = counts[label]!;
          bestLabel = label;
        }
      }
      if (counts[topLeftLabel] === bestCount) bestLabel = topLeftLabel;
      if (bestLabel > 0) layers[LAYER_GROUPS[bestLabel - 1]!][ty * CANVAS + tx] = 1;
    }
  }
  return { layers, ambiguous };
}

function maskBounds(mask: Uint8Array): { x0: number; y0: number; x1: number; y1: number; count: number } {
  let x0 = CANVAS;
  let y0 = CANVAS;
  let x1 = -1;
  let y1 = -1;
  let count = 0;
  for (let y = 0; y < CANVAS; y += 1) {
    for (let x = 0; x < CANVAS; x += 1) {
      if (mask[y * CANVAS + x] === 0) continue;
      count += 1;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return { x0, y0, x1, y1, count };
}

function shiftFrame(frame: DownscaledFrame, dx: number, dy: number): DownscaledFrame {
  const mask = new Uint8Array(PIXELS);
  const rgb = new Uint8Array(PIXELS * 3);
  for (let y = 0; y < CANVAS; y += 1) {
    for (let x = 0; x < CANVAS; x += 1) {
      const index = y * CANVAS + x;
      if (frame.mask[index] === 0) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= CANVAS || ny < 0 || ny >= CANVAS) continue;
      const to = ny * CANVAS + nx;
      mask[to] = 1;
      rgb[to * 3] = frame.rgb[index * 3]!;
      rgb[to * 3 + 1] = frame.rgb[index * 3 + 1]!;
      rgb[to * 3 + 2] = frame.rgb[index * 3 + 2]!;
    }
  }
  return { mask, rgb };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function alignFrame(frame: DownscaledFrame, align: number): {
  aligned: DownscaledFrame;
  dx: number;
  dy: number;
  sourceBounds: { x0: number; y0: number; x1: number; y1: number; count: number };
} {
  const sourceBounds = maskBounds(frame.mask);
  const centerX = Math.floor((sourceBounds.x0 + sourceBounds.x1 + 1) / 2);
  const dx = clamp(32 - centerX, -align, align);
  const dy = clamp(GROUND_Y - 1 - sourceBounds.y1, -align, align);
  return { aligned: shiftFrame(frame, dx, dy), dx, dy, sourceBounds };
}

function isBetterMatch(candidate: BestMatch, best: BestMatch, variantIndex: number, bestVariantIndex: number): boolean {
  if (candidate.f1 !== best.f1) return candidate.f1 > best.f1;
  if (candidate.match !== best.match) return candidate.match > best.match;
  if (candidate.claimed !== best.claimed) return candidate.claimed > best.claimed;
  const dist = Math.abs(candidate.dx) + Math.abs(candidate.dy);
  const bestDist = Math.abs(best.dx) + Math.abs(best.dy);
  if (dist !== bestDist) return dist < bestDist;
  if (variantIndex !== bestVariantIndex) return variantIndex < bestVariantIndex;
  if (candidate.dx !== best.dx) return candidate.dx < best.dx;
  return candidate.dy < best.dy;
}

function isBetterDirect(candidate: DirectMatch, best: DirectMatch, variantIndex: number, bestVariantIndex: number): boolean {
  if (candidate.f1 !== best.f1) return candidate.f1 > best.f1;
  if (candidate.match !== best.match) return candidate.match > best.match;
  if (candidate.overlap !== best.overlap) return candidate.overlap > best.overlap;
  const candidateDx = Math.abs(candidate.dx);
  const bestDx = Math.abs(best.dx);
  if (candidateDx !== bestDx) return candidateDx < bestDx;
  const candidateDy = Math.abs(candidate.dy);
  const bestDy = Math.abs(best.dy);
  if (candidateDy !== bestDy) return candidateDy < bestDy;
  if (variantIndex !== bestVariantIndex) return variantIndex < bestVariantIndex;
  if (candidate.dx !== best.dx) return candidate.dx < best.dx;
  return candidate.dy < best.dy;
}

function evaluateDirectCandidate(
  candidate: LayerCandidate,
  dx: number,
  dy: number,
  targetMask: Uint8Array,
  targetCount: number,
  directCovered: Uint8Array,
  targetRgb: Uint8Array,
): DirectMatch {
  let overlap = 0;
  let match = 0;
  let outT = 0;
  let clipped = 0;
  for (const pixel of candidate.pixels) {
    const nx = pixel.x + dx;
    const ny = pixel.y + dy;
    if (nx < 0 || nx >= CANVAS || ny < 0 || ny >= CANVAS) {
      clipped += 1;
      continue;
    }
    const index = ny * CANVAS + nx;
    if (targetMask[index] === 1) {
      overlap += 1;
      if (
        targetRgb[index * 3] === pixel.r
        && targetRgb[index * 3 + 1] === pixel.g
        && targetRgb[index * 3 + 2] === pixel.b
      ) {
        match += 1;
      }
    } else if (directCovered[index] === 0) {
      // Silhouette pixels over another layer's target are occluded, not redraw.
      outT += 1;
    }
  }
  const visible = overlap + outT;
  const f1 = visible === 0 || targetCount === 0 ? 0 : (2 * overlap) / (visible + targetCount);
  return { variant: candidate.variant, dx, dy, overlap, match, outT, f1, clipped };
}

function evaluateCandidate(
  candidate: LayerCandidate,
  dx: number,
  dy: number,
  remaining: Uint8Array,
  priorSupport: Uint8Array,
  targetCount: number,
  targetRgb: Uint8Array,
): BestMatch {
  let claimed = 0;
  let match = 0;
  let clipped = 0;
  for (const pixel of candidate.pixels) {
    const nx = pixel.x + dx;
    const ny = pixel.y + dy;
    if (nx < 0 || nx >= CANVAS || ny < 0 || ny >= CANVAS) {
      clipped += 1;
      continue;
    }
    const index = ny * CANVAS + nx;
    if (remaining[index] !== 1 || priorSupport[index] !== 1) continue;
    claimed += 1;
    if (
      targetRgb[index * 3] === pixel.r
      && targetRgb[index * 3 + 1] === pixel.g
      && targetRgb[index * 3 + 2] === pixel.b
    ) {
      match += 1;
    }
  }
  // Harmonic F1 = 2P/(|S| + |L|) between the shifted silhouette S and raw layer target L.
  const silhouetteSize = candidate.pixels.length;
  const f1 = claimed === 0 || targetCount === 0 || silhouetteSize === 0
    ? 0
    : (2 * claimed) / (silhouetteSize + targetCount);
  return { variant: candidate.variant, dx, dy, claimed, match, outT: silhouetteSize - claimed, f1, clipped };
}

interface QuantizeEntry {
  packed: number;
  r: number;
  g: number;
  b: number;
  count: number;
}

function medianCutPalette(entries: readonly QuantizeEntry[], maxColors: number): readonly (readonly [number, number, number])[] {
  if (entries.length === 0) return [];
  const boxes: QuantizeEntry[][] = [entries.slice()];
  const channelRange = (box: readonly QuantizeEntry[]): { channel: 'r' | 'g' | 'b'; range: number } => {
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
  while (boxes.length < maxColors) {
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
  const palette: (readonly [number, number, number])[] = [];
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

function quantizeFrameRgb(
  mask: Uint8Array,
  rgb: Uint8Array,
  maxColors: number,
): { rgb: Uint8Array; mapColor: (r: number, g: number, b: number) => readonly [number, number, number] } {
  const entries = new Map<number, QuantizeEntry>();
  for (let index = 0; index < PIXELS; index += 1) {
    if (mask[index] !== 1) continue;
    const r = rgb[index * 3]!;
    const g = rgb[index * 3 + 1]!;
    const b = rgb[index * 3 + 2]!;
    const packed = (r << 16) | (g << 8) | b;
    const existing = entries.get(packed);
    if (existing) existing.count += 1;
    else entries.set(packed, { packed, r, g, b, count: 1 });
  }
  const palette = medianCutPalette([...entries.values()], maxColors);
  const nearest = (r: number, g: number, b: number): readonly [number, number, number] => {
    let best = palette[0]!;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const color of palette) {
      const dr = r - color[0];
      const dg = g - color[1];
      const db = b - color[2];
      const distance = dr * dr + dg * dg + db * db;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = color;
      }
    }
    return best;
  };
  const cache = new Map<number, readonly [number, number, number]>();
  const mapColor = (r: number, g: number, b: number): readonly [number, number, number] => {
    if (palette.length === 0) return [r, g, b];
    const packed = (r << 16) | (g << 8) | b;
    const existing = cache.get(packed);
    if (existing) return existing;
    const mapped = nearest(r, g, b);
    cache.set(packed, mapped);
    return mapped;
  };
  const quantized = new Uint8Array(PIXELS * 3);
  for (let index = 0; index < PIXELS; index += 1) {
    if (mask[index] !== 1) continue;
    const mapped = mapColor(rgb[index * 3]!, rgb[index * 3 + 1]!, rgb[index * 3 + 2]!);
    quantized[index * 3] = mapped[0];
    quantized[index * 3 + 1] = mapped[1];
    quantized[index * 3 + 2] = mapped[2];
  }
  return { rgb: quantized, mapColor };
}

function mapCandidatesForFrame(
  candidatesByLayer: ReadonlyMap<LayerGroup, readonly LayerCandidate[]>,
  mapColor: (r: number, g: number, b: number) => readonly [number, number, number],
): Map<LayerGroup, readonly LayerCandidate[]> {
  const mapped = new Map<LayerGroup, readonly LayerCandidate[]>();
  for (const [layer, candidates] of candidatesByLayer) {
    mapped.set(layer, candidates.map((candidate) => ({
      variant: candidate.variant,
      pixels: candidate.pixels.map((pixel) => {
        const color = mapColor(pixel.r, pixel.g, pixel.b);
        return { x: pixel.x, y: pixel.y, r: color[0], g: color[1], b: color[2] };
      }),
    })));
  }
  return mapped;
}

function emptyFrameLayers(): SliceLayerReport[] {
  return LAYER_GROUPS.map((layer) => ({ layer, variant: null, dx: 0, dy: 0, f1: 0 }));
}

function encodeOpenPoseSample(
  layer: LayerGroup,
  frame: number,
  mask: Uint8Array,
  rgb: Uint8Array,
  sourceMask: Uint8Array,
): ActionProposalSample {
  const rgba = new Uint8Array(PIXELS * 4);
  for (let index = 0; index < PIXELS; index += 1) {
    if (mask[index] !== 1 || sourceMask[index] !== 1) continue;
    const at = index * 4;
    rgba[at] = rgb[index * 3]!;
    rgba[at + 1] = rgb[index * 3 + 1]!;
    rgba[at + 2] = rgb[index * 3 + 2]!;
    rgba[at + 3] = 255;
  }
  return { layer, frame, path: `open-poses/${layer}-${frame}.png`, png: encodePng(CANVAS, CANVAS, rgba) };
}

export function sliceActionSheet(bundle: V2Bundle, sheet: Uint8Array, options: SliceOptions): SliceResult {
  const { id, name } = options;
  if (!/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(id) || (PRESET_ACTION_IDS as readonly string[]).includes(id)) {
    throw new WorkspaceError(
      'WORKSPACE_INVALID',
      'slice action id must match ^[a-z0-9][a-z0-9_.-]{0,63}$ and must not be a preset id',
      { id },
    );
  }
  if (typeof name !== 'string' || name.trim().length === 0) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'slice action name must not be empty', { name });
  }
  const frames = options.frames;
  if (!Number.isSafeInteger(frames) || frames < 1 || frames > 256) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'slice frames must be an integer between 1 and 256', { frames });
  }
  const durationMs = options.durationMs ?? 140;
  if (!Number.isSafeInteger(durationMs) || durationMs < 1 || durationMs > 1000) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'slice durationMs must be an integer between 1 and 1000', { durationMs });
  }
  const loop = options.loop ?? true;
  const pass = options.pass ?? 1;
  if (pass !== 1 && pass !== 2 && pass !== 3) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'slice pass must be 1, 2 or 3', { pass });
  }
  let align = options.align ?? 2;
  let colors = options.colors ?? 16;
  if (pass === 2) align = 4;
  if (pass === 3) {
    align = 8;
    colors = 8;
  }
  if (!Number.isSafeInteger(align) || align < 0 || align > 8) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'slice align must be an integer between 0 and 8', { align });
  }
  if (colors !== 4 && colors !== 8 && colors !== 16) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'slice colors must be 4, 8 or 16', { colors });
  }
  const layout = options.layout ?? 'strip';
  if (layout !== 'strip' && layout !== 'grid') {
    throw new WorkspaceError('WORKSPACE_INVALID', 'slice layout must be strip or grid', { layout });
  }
  const bg = parseBackground(options.bg);

  const decoded = decodePng(sheet, { maxDimension: 4096 });
  const { width, height, rgba } = decoded;
  let columns = frames;
  let rows = 1;
  let scale = 1;
  if (layout === 'strip') {
    if (height <= 0 || height % CANVAS !== 0) {
      invalidGeometry('strip sheet height must be a positive multiple of 64', { width, height });
    }
    scale = height / CANVAS;
    if (!Number.isSafeInteger(scale) || width !== scale * frames * CANVAS) {
      invalidGeometry(
        `strip sheet geometry ${width}x${height} does not match ${frames} frames at scale ${scale}`,
        { width, height, frames, layout },
      );
    }
    columns = frames;
    rows = 1;
  } else {
    columns = options.columns ?? frames;
    if (!Number.isSafeInteger(columns) || columns < 1) {
      invalidGeometry('grid columns must be a positive integer', { columns });
    }
    rows = Math.ceil(frames / columns);
    const colDenominator = columns * CANVAS;
    const rowDenominator = rows * CANVAS;
    if (width % colDenominator !== 0 || height % rowDenominator !== 0) {
      invalidGeometry(
        `grid sheet geometry ${width}x${height} does not match ${frames} frames in ${columns} columns`,
        { width, height, frames, columns, rows },
      );
    }
    const xScale = width / colDenominator;
    const yScale = height / rowDenominator;
    if (xScale !== yScale || !Number.isSafeInteger(xScale) || xScale < 1) {
      invalidGeometry(
        `grid sheet geometry ${width}x${height} has a non-uniform scale for ${columns} columns`,
        { width, height, frames, columns, rows, xScale, yScale },
      );
    }
    scale = xScale;
  }

  const maskInput = options.mask === undefined ? null : decodePng(options.mask, { maxDimension: 4096 });
  if (maskInput && (maskInput.width !== width || maskInput.height !== height)) {
    invalidGeometry('mask sheet dimensions must match the sprite sheet', {
      mask: { width: maskInput.width, height: maskInput.height },
      sheet: { width, height },
    });
  }
  const layeredInputs: { layer: LayerGroup; rgba: Uint8Array }[] = [];
  if (options.layers !== undefined) {
    for (const layer of LAYER_GROUPS) {
      const bytes = options.layers[layer];
      if (bytes === undefined) continue;
      const decodedLayer = decodePng(bytes, { maxDimension: 4096 });
      if (decodedLayer.width !== width || decodedLayer.height !== height) {
        invalidGeometry(`layer "${layer}" sheet dimensions must match the sprite sheet`, {
          layer,
          sheet: { width: decodedLayer.width, height: decodedLayer.height },
          source: { width, height },
        });
      }
      layeredInputs.push({ layer, rgba: decodedLayer.rgba });
    }
  }

  const parts = effectiveParts(bundle);
  const candidatesByLayer = new Map<LayerGroup, readonly LayerCandidate[]>();
  for (const layer of LAYER_GROUPS) {
    candidatesByLayer.set(layer, layerCandidates(layer, parts, bundle));
  }
  const extensionGroups = LAYER_GROUPS.filter((layer) => (candidatesByLayer.get(layer)?.length ?? 0) > 0);
  // Raw layer prior support: union of allowed candidate silhouettes over the
  // bounded layer-transform offsets, so preset action bobs stay in their own
  // layer's target while unrelated body regions remain excluded.
  const rawMinDx = -Math.min(align, 20);
  const rawMaxDx = Math.min(align, 9);
  const rawMinDy = -Math.min(align, 6);
  const rawMaxDy = Math.min(align, 10);
  const priorSupports = new Map<LayerGroup, Uint8Array>();
  for (const layer of LAYER_GROUPS) {
    const diff = new Int32Array((CANVAS + 1) * (CANVAS + 1));
    for (const candidate of candidatesByLayer.get(layer) ?? []) {
      for (const pixel of candidate.pixels) {
        const x0 = Math.max(0, pixel.x + rawMinDx);
        const x1 = Math.min(CANVAS - 1, pixel.x + rawMaxDx) + 1;
        const y0 = Math.max(0, pixel.y + rawMinDy);
        const y1 = Math.min(CANVAS - 1, pixel.y + rawMaxDy) + 1;
        if (x0 >= x1 || y0 >= y1) continue;
        diff[y0 * (CANVAS + 1) + x0] += 1;
        diff[y0 * (CANVAS + 1) + x1] -= 1;
        diff[y1 * (CANVAS + 1) + x0] -= 1;
        diff[y1 * (CANVAS + 1) + x1] += 1;
      }
    }
    const support = new Uint8Array(PIXELS);
    for (let y = 0; y < CANVAS; y += 1) {
      for (let x = 0; x < CANVAS; x += 1) {
        const above = y > 0 ? diff[(y - 1) * (CANVAS + 1) + x]! : 0;
        const left = x > 0 ? diff[y * (CANVAS + 1) + x - 1]! : 0;
        const diag = y > 0 && x > 0 ? diff[(y - 1) * (CANVAS + 1) + x - 1]! : 0;
        const value = diff[y * (CANVAS + 1) + x]! + above + left - diag;
        diff[y * (CANVAS + 1) + x] = value;
        if (value > 0) support[y * CANVAS + x] = 1;
      }
    }
    priorSupports.set(layer, support);
  }

  const diagnostics: SliceDiagnostic[] = [];
  const perFrame: SliceFrameResult[] = [];
  const frameMatches: (Record<string, SliceLayerReport> | null)[] = [];
  const frameEmpty: boolean[] = [];
  const frameOpen: (Map<LayerGroup, { dx: number; dy: number }> | null)[] = [];
  const samples: ActionProposalSample[] = [];
  let totalTarget = 0;
  let totalUnexplained = 0;
  let totalMissing = 0;
  let openPose = false;
  let emptyFrames = 0;

  for (let frameIndex = 0; frameIndex < frames; frameIndex += 1) {
    const row = Math.floor(frameIndex / columns);
    const column = frameIndex % columns;
    const originX = column * CANVAS * scale;
    const originY = row * CANVAS * scale;
    const maskCell = maskInput === null
      ? null
      : classifyMaskCell(maskInput.rgba, width, originX, originY, scale);
    if (maskCell !== null && maskCell.ambiguous > 0) {
      diagnostics.push({
        code: 'MASK_AMBIGUOUS',
        frame: frameIndex,
        message: `mask has ${maskCell.ambiguous} pixels farther than 48 from every layer key`,
        details: { count: maskCell.ambiguous },
      });
    }
    const downscaled = downscaleCell(rgba, width, originX, originY, scale, bg);
    if (maskCount(downscaled.mask) === 0) {
      emptyFrames += 1;
      frameEmpty.push(true);
      frameMatches.push(null);
      frameOpen.push(null);
      diagnostics.push({
        code: 'SLICE_EMPTY',
        frame: frameIndex,
        message: 'frame contains no foreground pixels',
      });
      perFrame.push({
        frame: frameIndex,
        target: 0,
        unexplained: 0,
        missing: 0,
        layers: emptyFrameLayers(),
      });
      continue;
    }
    const alignedInfo = alignFrame(downscaled, align);
    const aligned = alignedInfo.aligned;
    const quantized = quantizeFrameRgb(aligned.mask, aligned.rgb, colors);
    const frameCandidatesByLayer = mapCandidatesForFrame(candidatesByLayer, quantized.mapColor);
    const bounds = alignedInfo.sourceBounds;
    if (bounds.x0 === 0 || bounds.y0 === 0 || bounds.x1 === CANVAS - 1 || bounds.y1 === CANVAS - 1) {
      diagnostics.push({
        code: 'SLICE_OVERFLOW',
        frame: frameIndex,
        message: 'foreground touches the 64x64 frame border',
        details: { x0: bounds.x0, y0: bounds.y0, x1: bounds.x1, y1: bounds.y1 },
      });
    }
    if (alignedInfo.dx !== 0 || alignedInfo.dy !== 0) {
      diagnostics.push({
        code: 'SLICE_DRIFT',
        frame: frameIndex,
        message: `frame aligned by dx=${alignedInfo.dx} dy=${alignedInfo.dy}`,
        details: { dx: alignedInfo.dx, dy: alignedInfo.dy },
      });
    }

    const directTargets = new Map<LayerGroup, Uint8Array>();
    if (maskCell !== null) {
      for (const layer of LAYER_GROUPS) {
        directTargets.set(layer, shiftMask(maskCell.layers[layer], alignedInfo.dx, alignedInfo.dy));
      }
    }
    const layeredFrames = new Map<LayerGroup, DownscaledFrame>();
    for (const layered of layeredInputs) {
      const cell = downscaleCell(layered.rgba, width, originX, originY, scale, bg);
      const shifted = shiftFrame(cell, alignedInfo.dx, alignedInfo.dy);
      directTargets.set(layered.layer, shifted.mask);
      layeredFrames.set(layered.layer, shifted);
    }
    const directCovered = new Uint8Array(PIXELS);
    for (const target of directTargets.values()) {
      for (let index = 0; index < PIXELS; index += 1) {
        if (target[index] === 1) directCovered[index] = 1;
      }
    }
    const remaining = new Uint8Array(aligned.mask);
    for (let index = 0; index < PIXELS; index += 1) {
      if (directCovered[index] === 1) remaining[index] = 0;
    }
    const unionMask = new Uint8Array(PIXELS);
    const matches = new Map<LayerGroup, SliceLayerReport>();
    const openMap = new Map<LayerGroup, { dx: number; dy: number }>();
    const minDx = -Math.min(align, 20);
    const maxDx = Math.min(align, 9);
    const minDy = -Math.min(align, 6);
    const maxDy = Math.min(align, 10);

    for (const layer of LAYER_GROUPS) {
      const target = directTargets.get(layer);
      if (target === undefined) continue;
      const targetCountLayer = maskCount(target);
      const candidates = frameCandidatesByLayer.get(layer) ?? [];
      if (candidates.length === 0 || targetCountLayer < 4) {
        matches.set(layer, { layer, variant: null, dx: 0, dy: 0, f1: 0 });
        continue;
      }
      let best: DirectMatch | null = null;
      let bestVariantIndex = -1;
      for (let variantIndex = 0; variantIndex < candidates.length; variantIndex += 1) {
        const candidate = candidates[variantIndex]!;
        for (let dy = minDy; dy <= maxDy; dy += 1) {
          for (let dx = minDx; dx <= maxDx; dx += 1) {
            const match = evaluateDirectCandidate(candidate, dx, dy, target, targetCountLayer, directCovered, quantized.rgb);
            if (!best || isBetterDirect(match, best, variantIndex, bestVariantIndex)) {
              best = match;
              bestVariantIndex = variantIndex;
            }
          }
        }
      }
      if (!best) {
        matches.set(layer, { layer, variant: null, dx: 0, dy: 0, f1: 0 });
        continue;
      }
      const chosenDirect = candidates[bestVariantIndex]!;
      for (const pixel of chosenDirect.pixels) {
        const nx = pixel.x + best.dx;
        const ny = pixel.y + best.dy;
        if (nx < 0 || nx >= CANVAS || ny < 0 || ny >= CANVAS) continue;
        unionMask[ny * CANVAS + nx] = 1;
      }
      if (targetCountLayer >= 16 && best.f1 < 0.5) {
        openPose = true;
        openMap.set(layer, { dx: best.dx, dy: best.dy });
        const layerFrame = layeredFrames.get(layer);
        if (layerFrame) {
          samples.push(encodeOpenPoseSample(layer, frameIndex, target, layerFrame.rgb, layerFrame.mask));
        } else {
          samples.push(encodeOpenPoseSample(layer, frameIndex, target, aligned.rgb, aligned.mask));
        }
        diagnostics.push({
          code: 'POSE_OUTSIDE_CLOSED_SET',
          frame: frameIndex,
          layer,
          message: `layer "${layer}" best closed-pose F1 ${best.f1.toFixed(3)} is below 0.5`,
          details: { variant: best.variant, dx: best.dx, dy: best.dy, f1: best.f1, pixels: targetCountLayer },
        });
      }
      if (best.clipped > 0) {
        diagnostics.push({
          code: 'SLICE_CLIPPING',
          frame: frameIndex,
          layer,
          message: `layer "${layer}" silhouette clipped ${best.clipped} pixels at the frame edge`,
          details: { count: best.clipped },
        });
      }
      matches.set(layer, {
        layer,
        variant: best.variant,
        dx: best.dx,
        dy: best.dy,
        f1: best.f1,
      });
    }

    for (const layer of PROCESS_ORDER) {
      if (directTargets.has(layer)) continue;
      const candidates = frameCandidatesByLayer.get(layer) ?? [];
      if (candidates.length === 0) {
        matches.set(layer, { layer, variant: null, dx: 0, dy: 0, f1: 0 });
        continue;
      }
      const priorSupport = priorSupports.get(layer)!;
      let targetCount = 0;
      for (let index = 0; index < PIXELS; index += 1) {
        if (remaining[index] === 1 && priorSupport[index] === 1) targetCount += 1;
      }
      let best: BestMatch | null = null;
      let bestVariantIndex = -1;
      for (let variantIndex = 0; variantIndex < candidates.length; variantIndex += 1) {
        const candidate = candidates[variantIndex]!;
        for (let dy = minDy; dy <= maxDy; dy += 1) {
          for (let dx = minDx; dx <= maxDx; dx += 1) {
            const match = evaluateCandidate(
              candidate,
              dx,
              dy,
              remaining,
              priorSupport,
              targetCount,
              quantized.rgb,
            );
            if (!best || isBetterMatch(match, best, variantIndex, bestVariantIndex)) {
              best = match;
              bestVariantIndex = variantIndex;
            }
          }
        }
      }
      if (!best) {
        matches.set(layer, { layer, variant: null, dx: 0, dy: 0, f1: 0 });
        continue;
      }
      if (targetCount < 4 || best.f1 < (targetCount < 16 ? 0.25 : 0.3)) {
        matches.set(layer, { layer, variant: null, dx: 0, dy: 0, f1: best.f1 });
        continue;
      }
      if (targetCount >= 16 && best.f1 < 0.5) {
        openPose = true;
        const sampleMask = new Uint8Array(PIXELS);
        for (const pixel of candidates[bestVariantIndex]!.pixels) {
          const nx = pixel.x + best.dx;
          const ny = pixel.y + best.dy;
          if (nx < 0 || nx >= CANVAS || ny < 0 || ny >= CANVAS) continue;
          const index = ny * CANVAS + nx;
          if (remaining[index] === 1 && priorSupport[index] === 1) sampleMask[index] = 1;
        }
        openMap.set(layer, { dx: best.dx, dy: best.dy });
        samples.push(encodeOpenPoseSample(layer, frameIndex, sampleMask, aligned.rgb, aligned.mask));
        diagnostics.push({
          code: 'POSE_OUTSIDE_CLOSED_SET',
          frame: frameIndex,
          layer,
          message: `layer "${layer}" best closed-pose F1 ${best.f1.toFixed(3)} is below 0.5`,
          details: { variant: best.variant, dx: best.dx, dy: best.dy, f1: best.f1, pixels: targetCount },
        });
      }
      const chosenCandidate = candidates[bestVariantIndex]!;
      let clipped = 0;
      for (const pixel of chosenCandidate.pixels) {
        const nx = pixel.x + best.dx;
        const ny = pixel.y + best.dy;
        if (nx < 0 || nx >= CANVAS || ny < 0 || ny >= CANVAS) {
          clipped += 1;
          continue;
        }
        const index = ny * CANVAS + nx;
        if (remaining[index] !== 1 || priorSupport[index] !== 1) continue;
        unionMask[index] = 1;
        remaining[index] = 0;
      }
      if (clipped > 0) {
        diagnostics.push({
          code: 'SLICE_CLIPPING',
          frame: frameIndex,
          layer,
          message: `layer "${layer}" silhouette clipped ${clipped} pixels at the frame edge`,
          details: { count: clipped },
        });
      }
      matches.set(layer, {
        layer,
        variant: best.variant,
        dx: best.dx,
        dy: best.dy,
        f1: best.f1,
      });
    }

    let unexplained = 0;
    let missing = 0;
    for (let index = 0; index < PIXELS; index += 1) {
      if (aligned.mask[index] === 1 && unionMask[index] === 0) unexplained += 1;
      else if (aligned.mask[index] === 0 && unionMask[index] === 1) missing += 1;
    }
    const targetCount = maskCount(aligned.mask);
    totalTarget += targetCount;
    totalUnexplained += unexplained;
    totalMissing += missing;
    frameEmpty.push(false);
    frameOpen.push(openMap.size === 0 ? null : openMap);
    const orderedMatches: Record<string, SliceLayerReport> = {};
    for (const layer of LAYER_GROUPS) {
      orderedMatches[layer] = matches.get(layer) ?? { layer, variant: null, dx: 0, dy: 0, f1: 0 };
    }
    frameMatches.push(orderedMatches);
    perFrame.push({
      frame: frameIndex,
      target: targetCount,
      unexplained,
      missing,
      layers: LAYER_GROUPS.map((layer) => orderedMatches[layer]!),
    });
  }

  const manualRedrawShare = totalTarget === 0
    ? 1
    : (totalUnexplained + totalMissing) / totalTarget;
  const ok = !openPose && emptyFrames < frames;
  let extension: ActionExtension | null = null;
  if (ok) {
    const extFrames: ActionFrame[] = [];
    for (let frameIndex = 0; frameIndex < frames; frameIndex += 1) {
      const layers: Record<string, Record<string, unknown>> = {};
      if (frameEmpty[frameIndex]) {
        for (const layer of extensionGroups) layers[layer] = { hidden: true };
      } else {
        const frameMatch = frameMatches[frameIndex]!;
        for (const layer of extensionGroups) {
          const report = frameMatch[layer];
          if (!report || report.variant === null) {
            layers[layer] = { hidden: true };
          } else {
            const transform: Record<string, unknown> = {};
            if (report.variant !== 'default') transform.variant = report.variant;
            if (report.dx !== 0) transform.dx = report.dx;
            if (report.dy !== 0) transform.dy = report.dy;
            layers[layer] = transform;
          }
        }
      }
      extFrames.push({ durationMs, layers });
    }
    const candidateExtension = {
      schemaVersion: 'pxs-action-ext/2.0',
      id,
      name,
      loop,
      frames: extFrames,
      layers: extensionGroups,
    } as ActionExtension;
    const validation = validateActionExtension(candidateExtension, { presetIds: PRESET_ACTION_IDS });
    if (!validation.ok) {
      throw new WorkspaceError('WORKSPACE_INVALID', 'generated action extension failed validation', {
        issues: validation.issues,
      });
    }
    extension = candidateExtension;
  }

  let proposal: ActionProposal | null = null;
  if (openPose) {
    const openFramesByLayer = new Map<LayerGroup, number[]>();
    const placeholderByKey = new Map<string, string>();
    for (let frameIndex = 0; frameIndex < frames; frameIndex += 1) {
      const openMap = frameOpen[frameIndex];
      if (!openMap) continue;
      for (const layer of LAYER_GROUPS) {
        if (!openMap.has(layer)) continue;
        const openFrames = openFramesByLayer.get(layer) ?? [];
        openFrames.push(frameIndex);
        openFramesByLayer.set(layer, openFrames);
        placeholderByKey.set(`${frameIndex}:${layer}`, `${layer}_open_${openFrames.length}`);
      }
    }
    const openPoses = LAYER_GROUPS
      .filter((layer) => openFramesByLayer.has(layer))
      .map((layer) => ({
        layer,
        frames: openFramesByLayer.get(layer)!,
        samplePrefix: `open-poses/${layer}`,
      }));
    const proposalFrames: ActionProposalFrame[] = [];
    for (let frameIndex = 0; frameIndex < frames; frameIndex += 1) {
      const layers: Record<string, ActionProposalLayer> = {};
      const openMap = frameOpen[frameIndex];
      if (frameEmpty[frameIndex]) {
        for (const layer of extensionGroups) layers[layer] = { hidden: true };
      } else {
        const frameMatch = frameMatches[frameIndex]!;
        for (const layer of extensionGroups) {
          const report = frameMatch[layer];
          const placeholder = placeholderByKey.get(`${frameIndex}:${layer}`);
          if (!report || report.variant === null) {
            layers[layer] = { hidden: true };
          } else if (placeholder !== undefined) {
            const open = openMap?.get(layer);
            layers[layer] = {
              variant: placeholder,
              dx: open?.dx ?? report.dx,
              dy: open?.dy ?? report.dy,
            };
          } else {
            const transform: ActionProposalLayer = {};
            if (report.variant !== 'default') transform.variant = report.variant;
            if (report.dx !== 0) transform.dx = report.dx;
            if (report.dy !== 0) transform.dy = report.dy;
            layers[layer] = transform;
          }
        }
      }
      proposalFrames.push({ durationMs, layers });
    }
    proposal = {
      schema: 'pxs-action-ext-proposal/1',
      actionId: id,
      name,
      frameCount: frames,
      loop,
      durationMs,
      basedOnBundle: bundle.id,
      openPoses,
      frames: proposalFrames,
      requiredChanges: REQUIRED_PROPOSAL_CHANGES,
      samples,
    };
  }

  return {
    ok,
    manualRedrawShare,
    diagnostics,
    extension,
    proposal,
    perFrame,
  };
}
