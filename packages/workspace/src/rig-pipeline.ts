/**
 * NB3-Rig raw-art compiler.
 *
 * Raw Nano Banana / API PNG sheets -> lossless NB3 extraction -> partIdMask
 * guided semantic indexing + 4 LUT palettes -> runtime rig bundle JSON.
 * Gear stickers are extracted at native virtual-pixel grid first (zero mixels),
 * then nearest-neighbor resized to socket proportions and indexed.
 */

import { readFile } from 'node:fs/promises';

import { decodePng } from './png.ts';
import { extractNb3, removeMagentaAndDefringe, sampleVirtualGrid } from './extract.ts';
import { renderSide2Frame, type ActionSpec, type FrameSockets } from './ik-emitter.ts';
import {
  buildPaletteLuts,
  encodeIndexedPng,
  encodePaletteLut,
  PALETTE_PRESET_NAMES,
  quantizeToIndexed,
  renderIndexedRgba,
  SEMANTIC_GROUPS,
  type IndexedImage,
  type PaletteLutSet,
  type PalettePresetName,
  type Rgb,
  type SemanticGroup,
} from './indexed-palette.ts';
import { resizeNearest, mirrorRgbaX, type GearSprite, type HairLayerSprite, type MountKind, type RgbaSprite } from './rig-compositor.ts';
import type { HairOcclusionMode, HeadHairSplit, RigProfile, RigProfileId, SocketId } from './rig-profile.ts';
import type { SlotOverrides } from './rig-slots.ts';

export interface SerializedIndexedSprite {
  width: number;
  height: number;
  transparentIndex: number;
  /** Base64-encoded Uint8 palette indices, row-major. */
  indices: string;
  palette: Rgb[];
  groups: SemanticGroup[];
  luts: PaletteLutSet;
}

export interface SerializedIndexedLayer {
  width: number;
  height: number;
  transparentIndex: number;
  /** Base64-encoded palette indices, row-major; indices refer to the parent strip palette. */
  indices: string;
}

export interface SerializedHairFrame {
  frame: number;
  hair_bangs: SerializedIndexedLayer;
  hair_back: SerializedIndexedLayer;
  hair_top: SerializedIndexedLayer;
}

export interface SerializedHairLayers {
  /** Both layers share the action strip palette/groups/LUT table. */
  paletteFrom: 'strip';
  frames: SerializedHairFrame[];
}

export interface SerializedAction {
  id: string;
  frameDurationMs: number;
  loop: boolean;
  /** Horizontal 1x4 indexed strip: width = cell*4, height = cell. */
  strip: SerializedIndexedSprite;
  /** Explicit per-frame hair_bangs + hair_back + hair_top layers sharing strip palette indices. */
  hairLayers?: SerializedHairLayers;
  sockets: FrameSockets[];
}

export interface SerializedGear {
  id: string;
  label: string;
  kind: 'weapon' | 'hat';
  mount: MountKind;
  socket: SocketId;
  rotateWithSocket: boolean;
  defaultAxisDeg: number;
  anchor: { x: number; y: number };
  /** Viewport-space offset applied after socket placement. */
  offset: { x: number; y: number };
  nativeSize: [number, number];
  targetSize: [number, number];
  /** Headgear hair occlusion mode; non-headwear gear is 'accessory'. */
  hairMode: HairOcclusionMode;
  sprite: SerializedIndexedSprite;
}

export interface RigTelemetry {
  extraction: Record<string, {
    leak_pct: number;
    var_score: number;
    floatingFootAlert: boolean;
    nativePitch?: readonly [number, number];
    frames: Array<{ frame: number; h: number; w: number; y0?: number; y1?: number; footY?: number | null }>;
  }>;
  gear: Record<string, {
    nativeSize: [number, number];
    targetSize: [number, number];
    step: [number, number];
    leak_pct: number;
  }>;
  palette: {
    colors: number;
    mse: number;
    maxError: number;
    groups: Record<SemanticGroup, number>;
  };
}

export interface RigCharacterBundle {
  schemaVersion: 'pxs-rig-character/1';
  id: string;
  profile: RigProfileId;
  cell: number;
  viewport: { width: number; height: number; baseOffsetY: number };
  actions: Record<string, SerializedAction>;
  weapons: Record<string, SerializedGear>;
  hats: Record<string, SerializedGear>;
  telemetry: RigTelemetry;
  /** Optional persisted slot calibration (applied by Viewer/export runtime). */
  slotOverrides?: SlotOverrides;
}

export interface RawActionInput {
  id: string;
  rawPath: string;
  keyframes: ActionSpec;
}

export interface RawGearInput {
  id: string;
  label: string;
  kind: 'weapon' | 'hat';
  rawPath: string;
  target: { width?: number; height?: number };
  /** Anchor as fraction of resized sprite dims (continuous coordinates). */
  anchorFraction: { x: number; y: number };
  offset: { x: number; y: number };
  mount: MountKind;
  socket: SocketId;
  rotateWithSocket: boolean;
  defaultAxisDeg?: number;
  /** Headgear occlusion mode (defaults: hat -> 'hat', weapon -> 'accessory'). */
  hairMode?: HairOcclusionMode;
  /** Legacy pre-hairMode flag (true -> 'hat', false -> 'accessory'). */
  hidesHairTop?: boolean;
}

export interface CompileRigInput {
  id: string;
  profile: RigProfile;
  actions: readonly RawActionInput[];
  gear: readonly RawGearInput[];
}

function b64Encode(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64');
}

export function decodeSpriteIndices(sprite: SerializedIndexedSprite): Uint8Array {
  return new Uint8Array(Buffer.from(sprite.indices, 'base64'));
}

export function serializeIndexed(sprite: { width: number; height: number; transparentIndex: number; indices: Uint8Array; palette: Array<{ rgb: Rgb; group: SemanticGroup }> }, luts?: PaletteLutSet): SerializedIndexedSprite {
  const palette = sprite.palette.map((entry) => entry.rgb);
  const indexedLike: IndexedImage = {
    width: sprite.width,
    height: sprite.height,
    indices: sprite.indices,
    transparentIndex: sprite.transparentIndex,
    palette: sprite.palette.map((entry, index) => ({
      index, rgb: entry.rgb, hex: '#000000', group: entry.group, count: 0,
    })),
    groups: { hair: [], skin: [], outfit: [], accent: [], outline: [] },
    telemetry: { colors: palette.length, mse: 0, maxError: 0, opaquePixels: 0 },
  };
  for (const entry of indexedLike.palette) indexedLike.groups[entry.group].push(entry.index);
  return {
    width: sprite.width,
    height: sprite.height,
    transparentIndex: sprite.transparentIndex,
    indices: b64Encode(sprite.indices),
    palette,
    groups: sprite.palette.map((entry) => entry.group),
    luts: luts ?? buildPaletteLuts(indexedLike),
  };
}

export function serializedToIndexed(sprite: SerializedIndexedSprite, preset: PalettePresetName = 'original'): IndexedImage {
  const paletteColors = sprite.luts[preset] ?? sprite.palette;
  const palette = paletteColors.map((rgb, index) => ({
    index,
    rgb,
    hex: `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`,
    group: (sprite.groups[index] ?? 'outfit') as SemanticGroup,
    count: 0,
  }));
  const groups: Record<SemanticGroup, number[]> = { hair: [], skin: [], outfit: [], accent: [], outline: [] };
  for (const entry of palette) groups[entry.group].push(entry.index);
  return {
    width: sprite.width,
    height: sprite.height,
    indices: decodeSpriteIndices(sprite),
    transparentIndex: sprite.transparentIndex,
    palette,
    groups,
    telemetry: { colors: palette.length, mse: 0, maxError: 0, opaquePixels: 0 },
  };
}

export function renderSerialized(sprite: SerializedIndexedSprite, preset: PalettePresetName = 'original'): RgbaSprite {
  const indexed = serializedToIndexed(sprite, preset);
  const out = renderIndexedRgba(indexed, indexed.palette.map((p) => p.rgb));
  return { width: out.width, height: out.height, rgba: out.rgba };
}

/** Renders one indexed layer with the parent action strip palette/LUT. */
export function renderHairLayer(layer: SerializedIndexedLayer, strip: SerializedIndexedSprite, preset: PalettePresetName = 'original'): HairLayerSprite {
  const indices = new Uint8Array(Buffer.from(layer.indices, 'base64'));
  const colors = strip.luts[preset] ?? strip.palette;
  const rgba = new Uint8Array(layer.width * layer.height * 4);
  const hairMask = new Uint8Array(layer.width * layer.height);
  let outlineColor: Rgb | undefined;
  for (let i = 0; i < indices.length; i += 1) {
    const idx = indices[i];
    if (idx === undefined || idx === layer.transparentIndex || idx >= colors.length) continue;
    const color = colors[idx];
    rgba[i * 4] = color[0]; rgba[i * 4 + 1] = color[1]; rgba[i * 4 + 2] = color[2]; rgba[i * 4 + 3] = 255;
    if (strip.groups[idx] === 'outline') {
      outlineColor ??= color;
    } else {
      hairMask[i] = 1;
    }
  }
  if (outlineColor === undefined) {
    const outlineIdx = strip.groups.findIndex((group) => group === 'outline');
    if (outlineIdx >= 0) outlineColor = colors[outlineIdx];
  }
  return {
    width: layer.width,
    height: layer.height,
    rgba,
    hairMask,
    ...(outlineColor === undefined ? {} : { outlineColor }),
  };
}

function clampIndex(value: number, size: number): number {
  return Math.max(0, Math.min(size, value));
}

function boxPixels(box: HeadHairSplit['crownBox'], cell: number): { x0: number; y0: number; x1: number; y1: number } {
  return {
    x0: clampIndex(Math.floor(box.x0 * cell), cell),
    y0: clampIndex(Math.floor(box.y0 * cell), cell),
    x1: clampIndex(Math.ceil(box.x1 * cell), cell),
    y1: clampIndex(Math.ceil(box.y1 * cell), cell),
  };
}

/**
 * Deterministically splits a quantized action strip into hair_bangs + hair_back +
 * hair_top indexed layers using the hair palette group and profile.headHairSplit boxes.
 * Outlines adjacent to hair are owned by the matching layer so hiding a layer also
 * removes its orphan outline pixels.
 */
export function splitHairLayers(strip: SerializedIndexedSprite, cell: number, split: HeadHairSplit): SerializedHairLayers {
  if (strip.height !== cell || strip.width % cell !== 0) throw new Error(`strip ${strip.width}x${strip.height} does not match cell ${cell}`);
  const source = decodeSpriteIndices(strip);
  const transparentIndex = strip.transparentIndex;
  const hairIndices = new Set<number>();
  for (let i = 0; i < strip.groups.length; i += 1) if (strip.groups[i] === 'hair') hairIndices.add(i);
  const head = boxPixels(split.headBox, cell);
  const crown = boxPixels(split.crownBox, cell);
  const bangs = boxPixels(split.bangsBox, cell);
  const back = boxPixels(split.backBox, cell);
  const inside = (box: { x0: number; y0: number; x1: number; y1: number }, x: number, y: number): boolean => (
    x >= box.x0 && x < box.x1 && y >= box.y0 && y < box.y1
  );
  const frames: SerializedHairFrame[] = [];
  const frameCount = strip.width / cell;
  for (let f = 0; f < frameCount; f += 1) {
    const cellIndices = new Uint8Array(cell * cell).fill(transparentIndex);
    for (let y = 0; y < cell; y += 1) {
      const rowStart = y * strip.width + f * cell;
      cellIndices.set(source.subarray(rowStart, rowStart + cell), y * cell);
    }
    const opaque = (idx: number): boolean => idx !== transparentIndex && idx < strip.palette.length;
    // Layer bits: 1 = hair_bangs, 2 = hair_back, 4 = hair_top.
    const layerId = new Uint8Array(cell * cell);
    for (let y = 0; y < cell; y += 1) {
      for (let x = 0; x < cell; x += 1) {
        const p = y * cell + x;
        const idx = cellIndices[p]!;
        if (!opaque(idx) || !hairIndices.has(idx)) continue;
        if (!inside(head, x, y)) continue;
        if (inside(crown, x, y)) layerId[p] = 4;
        else if (inside(bangs, x, y)) layerId[p] = 1;
        else if (inside(back, x, y)) layerId[p] = 2;
        else layerId[p] = 2;
      }
    }
    const outlineOwner = new Uint8Array(cell * cell);
    for (let y = 0; y < cell; y += 1) {
      for (let x = 0; x < cell; x += 1) {
        const p = y * cell + x;
        const idx = cellIndices[p]!;
        if (!opaque(idx) || hairIndices.has(idx)) continue;
        if (strip.groups[idx] !== 'outline') continue;
        let owners = 0;
        for (let dy = -1; dy <= 1; dy += 1) {
          const ny = y + dy;
          if (ny < 0 || ny >= cell) continue;
          for (let dx = -1; dx <= 1; dx += 1) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            if (nx < 0 || nx >= cell) continue;
            owners |= layerId[ny * cell + nx]!;
          }
        }
        outlineOwner[p] = owners;
      }
    }
    const bangsLayer = new Uint8Array(cell * cell).fill(transparentIndex);
    const backLayer = new Uint8Array(cell * cell).fill(transparentIndex);
    const topLayer = new Uint8Array(cell * cell).fill(transparentIndex);
    for (let p = 0; p < cell * cell; p += 1) {
      const idx = cellIndices[p]!;
      const owners = outlineOwner[p]!;
      if (owners !== 0) {
        if ((owners & 1) !== 0) bangsLayer[p] = idx;
        if ((owners & 2) !== 0) backLayer[p] = idx;
        if ((owners & 4) !== 0) topLayer[p] = idx;
        continue;
      }
      const id = layerId[p]!;
      if (id === 1) bangsLayer[p] = idx;
      else if (id === 2) backLayer[p] = idx;
      else if (id === 4) topLayer[p] = idx;
    }
    const layer = (indices: Uint8Array): SerializedIndexedLayer => ({
      width: cell,
      height: cell,
      transparentIndex,
      indices: b64Encode(indices),
    });
    frames.push({
      frame: f + 1,
      hair_bangs: layer(bangsLayer),
      hair_back: layer(backLayer),
      hair_top: layer(topLayer),
    });
  }
  return { paletteFrom: 'strip', frames };
}

function trimRgba(img: RgbaSprite): RgbaSprite | null {
  let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
  for (let y = 0; y < img.height; y += 1) {
    for (let x = 0; x < img.width; x += 1) {
      if (img.rgba[(y * img.width + x) * 4 + 3] < 128) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return null;
  const width = x1 - x0 + 1, height = y1 - y0 + 1;
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const start = ((y0 + y) * img.width + x0) * 4;
    rgba.set(img.rgba.subarray(start, start + width * 4), y * width * 4);
  }
  return { width, height, rgba };
}

/** Detects the native virtual-pixel pitch of a crisp AI sticker image via gradient autocorrelation. */
function detectStickerStep(img: RgbaSprite): { stepX: number; stepY: number } {
  const { width: W, height: H, rgba } = img;
  const gx = new Float64Array(W - 1), gy = new Float64Array(H - 1);
  for (let x = 0; x < W - 1; x += 1) {
    let sum = 0;
    for (let y = 0; y < H; y += 1) {
      const i = (y * W + x) * 4;
      sum += Math.abs(rgba[i] - rgba[i + 4]) + Math.abs(rgba[i + 1] - rgba[i + 5]) + Math.abs(rgba[i + 2] - rgba[i + 6]);
    }
    gx[x] = sum / (H * 3);
  }
  for (let y = 0; y < H - 1; y += 1) {
    let sum = 0;
    for (let x = 0; x < W; x += 1) {
      const i = (y * W + x) * 4;
      sum += Math.abs(rgba[i] - rgba[i + W * 4]) + Math.abs(rgba[i + 1] - rgba[i + W * 4 + 1]) + Math.abs(rgba[i + 2] - rgba[i + W * 4 + 2]);
    }
    gy[y] = sum / (W * 3);
  }
  const best = (profile: Float64Array, maxStep: number): number => {
    let bestP = 1, bestScore = -Infinity;
    const hi = Math.min(48, maxStep, Math.floor(profile.length / 4));
    for (let p = 4; p <= hi; p += 1) {
      let sum = 0, n = 0;
      for (let i = 0; i < profile.length - p; i += 1) { sum += profile[i] * profile[i + p]; n += 1; }
      const score = n > 0 ? sum / n : 0;
      if (score > bestScore) { bestScore = score; bestP = p; }
    }
    return bestP;
  };
  return { stepX: best(gx, Math.floor(W / 16)), stepY: best(gy, Math.floor(H / 16)) };
}

/** Extracts one sticker at native virtual grid first, then nearest-resizes to target proportions. */
export function extractGearSticker(
  img: RgbaSprite,
  target: { width?: number; height?: number },
): { native: RgbaSprite; resized: RgbaSprite; step: [number, number]; leak_pct: number; nativeGrid: [number, number] } {
  const { stepX, stepY } = detectStickerStep(img);
  const gridW = Math.round(img.width / stepX);
  const gridH = Math.round(img.height / stepY);
  const { grid, leak_pct } = sampleVirtualGrid(img, gridW, gridH);
  const nativeFull: RgbaSprite = { width: grid.width, height: grid.height, rgba: removeMagentaAndDefringe(grid) };
  const native = trimRgba(nativeFull);
  if (!native) throw new Error('gear sticker is empty after chroma key');
  const targetW = target.width ?? Math.max(1, Math.round((native.width * (target.height ?? native.height)) / native.height));
  const targetH = target.height ?? Math.max(1, Math.round((native.height * targetW) / native.width));
  const resized = resizeNearest(native, targetW, targetH);
  return { native, resized, step: [stepX, stepY], leak_pct, nativeGrid: [gridW, gridH] };
}

function bboxFromAlpha(rgba: Uint8Array, width: number, height: number): { x0: number; y0: number; x1: number; y1: number } | null {
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (rgba[(y * width + x) * 4 + 3] < 128) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}

function bboxFromIds(ids: Uint8Array, width: number, height: number): { x0: number; y0: number; x1: number; y1: number } | null {
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (ids[y * width + x] === 0) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}

/** Maps emitter per-frame partId mask into the extracted cell by normalized bbox fit. */
function alignPriorMask(sourceIds: Uint8Array, targetRgba: Uint8Array, cell: number): Uint8Array {
  const out = new Uint8Array(cell * cell);
  const sb = bboxFromIds(sourceIds, cell, cell);
  const tb = bboxFromAlpha(targetRgba, cell, cell);
  if (!sb || !tb) return out;
  const sw = sb.x1 - sb.x0 + 1, sh = sb.y1 - sb.y0 + 1;
  const tw = tb.x1 - tb.x0 + 1, th = tb.y1 - tb.y0 + 1;
  for (let y = tb.y0; y <= tb.y1; y += 1) {
    for (let x = tb.x0; x <= tb.x1; x += 1) {
      if (targetRgba[(y * cell + x) * 4 + 3] < 128) continue;
      const u = (x - tb.x0 + 0.5) / tw;
      const v = (y - tb.y0 + 0.5) / th;
      const sx = Math.min(cell - 1, sb.x0 + Math.floor(u * sw));
      const sy = Math.min(cell - 1, sb.y0 + Math.floor(v * sh));
      const id = sourceIds[sy * cell + sx];
      if (id > 0) out[y * cell + x] = id;
    }
  }
  return out;
}

function sliceFrameFromStrip(strip: RgbaSprite, cell: number, index: number): RgbaSprite {
  const rgba = new Uint8Array(cell * cell * 4);
  for (let y = 0; y < cell; y += 1) {
    const start = (y * strip.width + index * cell) * 4;
    rgba.set(strip.rgba.subarray(start, start + cell * 4), y * cell * 4);
  }
  return { width: cell, height: cell, rgba };
}

interface HeadBoxPixels { x0: number; y0: number; x1: number; y1: number }

function headBoxPixels(box: HeadHairSplit['headBox'], cell: number): HeadBoxPixels {
  return {
    x0: Math.max(0, Math.floor(box.x0 * cell)),
    y0: Math.max(0, Math.floor(box.y0 * cell)),
    x1: Math.min(cell - 1, Math.ceil(box.x1 * cell) - 1),
    y1: Math.min(cell - 1, Math.ceil(box.y1 * cell) - 1),
  };
}

/** Measures the actual extracted head silhouette anchor (center x, top y) in frame 0. */
function headAnchorFromFrame(frame: RgbaSprite, box: HeadHairSplit['headBox'], cell: number): { x: number; y: number } {
  const b = headBoxPixels(box, cell);
  let minX = cell, maxX = -1, minY = cell;
  for (let y = b.y0; y <= b.y1; y += 1) {
    for (let x = b.x0; x <= b.x1; x += 1) {
      if (frame.rgba[(y * cell + x) * 4 + 3]! < 128) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
    }
  }
  if (maxX < 0) return { x: Math.round(cell / 2), y: b.y0 };
  return { x: Math.round((minX + maxX) / 2), y: minY };
}

/** 2D head-region correlation: integer translation (dx, dy) of moving relative to reference. */
function measureHeadShift(
  reference: RgbaSprite,
  moving: RgbaSprite,
  box: HeadHairSplit['headBox'],
  cell: number,
  maxShift = 6,
): { dx: number; dy: number } {
  const b = headBoxPixels(box, cell);
  let best = { dx: 0, dy: 0, score: Infinity, magnitude: Infinity };
  for (let dy = -maxShift; dy <= maxShift; dy += 1) {
    for (let dx = -maxShift; dx <= maxShift; dx += 1) {
      let sad = 0;
      let samples = 0;
      for (let y = b.y0; y <= b.y1; y += 1) {
        const my = y + dy;
        for (let x = b.x0; x <= b.x1; x += 1) {
          const rp = (y * cell + x) * 4;
          if (reference.rgba[rp + 3]! < 128) continue;
          const mx = x + dx;
          if (mx < 0 || mx >= cell || my < 0 || my >= cell) {
            sad += 700;
            samples += 1;
            continue;
          }
          const mp = (my * cell + mx) * 4;
          if (moving.rgba[mp + 3]! < 128) {
            sad += 700;
            samples += 1;
            continue;
          }
          sad += Math.abs(reference.rgba[rp]! - moving.rgba[mp]!)
            + Math.abs(reference.rgba[rp + 1]! - moving.rgba[mp + 1]!)
            + Math.abs(reference.rgba[rp + 2]! - moving.rgba[mp + 2]!);
          samples += 1;
        }
      }
      if (samples === 0) continue;
      const score = sad / samples;
      const magnitude = Math.abs(dx) + Math.abs(dy);
      if (score < best.score - 1e-9 || (Math.abs(score - best.score) <= 1e-9 && magnitude < best.magnitude)) {
        best = { dx, dy, score, magnitude };
      }
    }
  }
  return { dx: best.dx, dy: best.dy };
}

/**
 * Locks head_top sockets to the actual extracted head pixels instead of IK torso lean.
 * Action 0 frame 0 supplies the base head anchor; later actions align to it via
 * cross-action head correlation so walk <-> attack keeps headgear locked to the eyes.
 */
function lockHeadTopSockets(
  actions: ReadonlyArray<{ strip: RgbaSprite; sockets: FrameSockets[] }>,
  profile: RigProfile,
  cell: number,
): void {
  if (actions.length === 0) return;
  const box = profile.headHairSplit.headBox;
  const referenceFrame = sliceFrameFromStrip(actions[0]!.strip, cell, 0);
  const base = headAnchorFromFrame(referenceFrame, box, cell);
  for (let a = 0; a < actions.length; a += 1) {
    const action = actions[a]!;
    const frame0 = a === 0 ? referenceFrame : sliceFrameFromStrip(action.strip, cell, 0);
    const actionShift = a === 0 ? { dx: 0, dy: 0 } : measureHeadShift(referenceFrame, frame0, box, cell);
    for (let f = 0; f < action.sockets.length; f += 1) {
      const frame = f === 0 ? frame0 : sliceFrameFromStrip(action.strip, cell, f);
      const shift = f === 0 ? { dx: 0, dy: 0 } : measureHeadShift(frame0, frame, box, cell);
      const headTop = action.sockets[f]?.sockets.head_top;
      if (!headTop) continue;
      headTop.x = base.x + actionShift.dx + shift.dx;
      headTop.y = base.y + actionShift.dy + shift.dy;
    }
  }
}

/** Compiles raw NB3-Rig art into a serializable runtime character bundle. */
export async function compileRigCharacter(input: CompileRigInput): Promise<RigCharacterBundle> {
  const { profile } = input;
  const cell = profile.cell;
  const actionResults: Array<{ id: string; frameDurationMs: number; loop: boolean; strip: RgbaSprite; priorIds: Uint8Array; sockets: FrameSockets[]; telemetry: RigTelemetry['extraction'][string] }> = [];

  for (const action of input.actions) {
    const raw = decodePng(await readFile(action.rawPath), { maxDimension: 8192 });
    const extracted = extractNb3(raw, {
      archetype: profile.id as Parameters<typeof extractNb3>[1]['archetype'],
      layout: '1x4',
      autoPitch: profile.perspective.kind === 'side2',
    });
    const strip = extracted.strip;
    const priorIds = new Uint8Array(strip.width * strip.height);
    const sockets: FrameSockets[] = [];
    for (let f = 0; f < action.keyframes.frames.length; f += 1) {
      const emitter = renderSide2Frame(action.keyframes.frames[f]!, profile);
      const frame = sliceFrameFromStrip(strip, cell, f);
      const aligned = alignPriorMask(emitter.partIds, frame.rgba, cell);
      for (let y = 0; y < cell; y += 1) {
        priorIds.set(aligned.subarray(y * cell, (y + 1) * cell), y * strip.width + f * cell);
      }
      sockets.push({ frame: f + 1, sockets: emitter.sockets });
    }
    actionResults.push({
      id: action.id,
      frameDurationMs: action.keyframes.frameDurationMs,
      loop: action.keyframes.loop ?? true,
      strip,
      priorIds,
      sockets,
      telemetry: {
        leak_pct: extracted.leak_pct,
        var_score: extracted.var_score,
        floatingFootAlert: extracted.floatingFootAlert,
        ...(extracted.nativePitch ? { nativePitch: extracted.nativePitch } : {}),
        frames: extracted.frames,
      },
    });
  }
  if (actionResults.length === 0) throw new Error('at least one action is required');
  lockHeadTopSockets(actionResults, profile, cell);

  // Quantize all base action strips together so every action shares one palette/LUT table.
  const totalBaseWidth = actionResults.reduce((sum, a) => sum + a.strip.width, 0);
  const baseHeight = cell;
  const combined = new Uint8Array(totalBaseWidth * baseHeight * 4);
  const combinedMask = new Uint8Array(totalBaseWidth * baseHeight);
  let cursorX = 0;
  for (const action of actionResults) {
    for (let y = 0; y < baseHeight; y += 1) {
      const srcStart = y * action.strip.width * 4;
      combined.set(action.strip.rgba.subarray(srcStart, srcStart + action.strip.width * 4), (y * totalBaseWidth + cursorX) * 4);
      combinedMask.set(action.priorIds.subarray(y * action.strip.width, (y + 1) * action.strip.width), y * totalBaseWidth + cursorX);
    }
    cursorX += action.strip.width;
  }
  const quantized = quantizeToIndexed(combined, totalBaseWidth, baseHeight, {
    colors: 16,
    iterations: 6,
    partIdMask: { ids: combinedMask, width: totalBaseWidth, height: baseHeight },
  });
  const luts = buildPaletteLuts(quantized);
  const paletteEntries = quantized.palette.map((entry) => ({ rgb: entry.rgb, group: entry.group }));

  const actions: Record<string, SerializedAction> = {};
  let offsetX = 0;
  for (const action of actionResults) {
    const w = action.strip.width, h = action.strip.height;
    const indices = new Uint8Array(w * h);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) indices[y * w + x] = quantized.indices[y * totalBaseWidth + offsetX + x]!;
    }
    const strip = serializeIndexed({ width: w, height: h, transparentIndex: quantized.transparentIndex, indices, palette: paletteEntries }, luts);
    actions[action.id] = {
      id: action.id,
      frameDurationMs: action.frameDurationMs,
      loop: action.loop,
      strip,
      hairLayers: splitHairLayers(strip, cell, profile.headHairSplit),
      sockets: action.sockets,
    };
    offsetX += w;
  }

  const weapons: Record<string, SerializedGear> = {};
  const hats: Record<string, SerializedGear> = {};
  const gearTelemetry: RigTelemetry['gear'] = {};
  for (const rawGear of input.gear) {
    const rawImg = decodePng(await readFile(rawGear.rawPath), { maxDimension: 8192 });
    const img: RgbaSprite = { width: rawImg.width, height: rawImg.height, rgba: rawImg.rgba };
    const extracted = extractGearSticker(img, rawGear.target);
    const indexed = quantizeToIndexed(extracted.resized.rgba, extracted.resized.width, extracted.resized.height, { colors: 16, iterations: 6 });
    const gearLuts = buildPaletteLuts(indexed);
    const serialized = serializeIndexed(
      { width: indexed.width, height: indexed.height, transparentIndex: indexed.transparentIndex, indices: indexed.indices, palette: indexed.palette.map((e) => ({ rgb: e.rgb, group: e.group })) },
      gearLuts,
    );
    const gear: SerializedGear = {
      id: rawGear.id,
      label: rawGear.label,
      kind: rawGear.kind,
      mount: rawGear.mount,
      socket: rawGear.socket,
      rotateWithSocket: rawGear.rotateWithSocket,
      defaultAxisDeg: rawGear.defaultAxisDeg ?? -90,
      anchor: { x: extracted.resized.width * rawGear.anchorFraction.x, y: extracted.resized.height * rawGear.anchorFraction.y },
      offset: rawGear.offset,
      nativeSize: [extracted.native.width, extracted.native.height],
      targetSize: [extracted.resized.width, extracted.resized.height],
      hairMode: rawGear.hairMode
        ?? (rawGear.hidesHairTop === true ? 'hat' : rawGear.hidesHairTop === false ? 'accessory' : rawGear.kind === 'hat' ? 'hat' : 'accessory'),
      sprite: serialized,
    };
    if (rawGear.kind === 'weapon') weapons[rawGear.id] = gear;
    else hats[rawGear.id] = gear;
    gearTelemetry[rawGear.id] = {
      nativeSize: gear.nativeSize,
      targetSize: gear.targetSize,
      step: extracted.step,
      leak_pct: extracted.leak_pct,
    };
  }

  const extractionTelemetry: RigTelemetry['extraction'] = {};
  for (const action of actionResults) extractionTelemetry[action.id] = action.telemetry;

  return {
    schemaVersion: 'pxs-rig-character/1',
    id: input.id,
    profile: profile.id,
    cell,
    viewport: { width: profile.viewport.width, height: profile.viewport.height, baseOffsetY: profile.viewport.baseOffsetY },
    actions,
    weapons,
    hats,
    telemetry: {
      extraction: extractionTelemetry,
      gear: gearTelemetry,
      palette: {
        colors: quantized.palette.length,
        mse: quantized.telemetry.mse,
        maxError: quantized.telemetry.maxError,
        groups: Object.fromEntries(SEMANTIC_GROUPS.map((g) => [g, quantized.groups[g].length])) as Record<SemanticGroup, number>,
      },
    },
  };
}

export function gearToSprite(gear: SerializedGear, preset: PalettePresetName): GearSprite {
  const rendered = renderSerialized(gear.sprite, preset);
  return {
    ...rendered,
    anchor: { ...gear.anchor },
    mount: gear.mount,
    rotateWithSocket: gear.rotateWithSocket,
    defaultAxisDeg: gear.defaultAxisDeg,
    hairMode: gear.hairMode,
  };
}

// --- Export helpers --------------------------------------------------------

export function renderIndexedStripPng(bundle: RigCharacterBundle, actionId: string, preset: PalettePresetName): Uint8Array {
  const action = bundle.actions[actionId];
  if (!action) throw new Error(`unknown rig action "${actionId}"`);
  return encodeIndexedPng(serializedToIndexed(action.strip, preset));
}

export function renderLutPng(bundle: RigCharacterBundle, actionId: string, preset: PalettePresetName): Uint8Array {
  const action = bundle.actions[actionId];
  if (!action) throw new Error(`unknown rig action "${actionId}"`);
  const sprite = action.strip;
  return encodePaletteLut(sprite.luts[preset] ?? sprite.palette);
}

export function renderBaseActionStrip(bundle: RigCharacterBundle, actionId: string, preset: PalettePresetName, flipX = false): RgbaSprite {
  const action = bundle.actions[actionId];
  if (!action) throw new Error(`unknown rig action "${actionId}"`);
  const rendered = renderSerialized(action.strip, preset);
  return flipX ? mirrorRgbaX(rendered) : rendered;
}

export {
  applySlotOverrides,
  emptySlotOverrides,
  resolveGearSlot,
  resolveHairTopSlot,
  validateSlotOverrides,
  RIG_SLOT_IDS,
  SLOT_OVERRIDES_SCHEMA,
} from './rig-slots.ts';
export type { SlotOverrides } from './rig-slots.ts';

// Keep imports referenced for consumers extending the pipeline.
export const RIG_PRESET_NAMES = PALETTE_PRESET_NAMES;
export type { GearSprite };
