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
import type { ActionWeaponSocket, HairOcclusionMode, HeadHairSplit, RigProfile, RigProfileId, SocketId } from './rig-profile.ts';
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
  transparentIndex: number;
  palette: Rgb[];
  groups: SemanticGroup[];
  luts: PaletteLutSet;
  frames: SerializedHairFrame[];
}

/** Independent indexed layer family with its own native palette + semantic LUTs. */
export interface SerializedLayerSet {
  transparentIndex: number;
  palette: Rgb[];
  groups: SemanticGroup[];
  luts: PaletteLutSet;
  frames: SerializedIndexedLayer[];
}

export interface SerializedOutfitInfo {
  id: string;
  label: string;
}

export interface SerializedAction {
  id: string;
  frameDurationMs: number;
  loop: boolean;
  /** Horizontal 1x4 Z2 base_body indexed strip (full bald body + head): width = cell*4, height = cell. */
  strip: SerializedIndexedSprite;
  /** Z1/Z4/Z5 hair layers with their own palette/LUT. */
  hairLayers?: SerializedHairLayers;
  /** Z3 independent outfit layers keyed by outfit id; each frame is transparent above neckY. */
  outfits?: Record<string, SerializedLayerSet>;
  /** Default weapon socket for this action: walk/idle/run/jump float, attack* hand_R. */
  weaponSocket: ActionWeaponSocket;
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
  /** 2D face-correlation alignment offsets (px) applied to outfit/hair raw frames. */
  layerAlign?: {
    hair: Record<string, Array<{ dx: number; dy: number }>>;
    outfits: Record<string, Record<string, Array<{ dx: number; dy: number }>>>;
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
  /** Z3 outfit catalog (Base only/none is implicit and not listed). */
  outfits: Record<string, SerializedOutfitInfo>;
  defaultOutfit?: string;
  telemetry: RigTelemetry;
  /** Optional persisted slot calibration (applied by Viewer/export runtime). */
  slotOverrides?: SlotOverrides;
}

export interface RawActionInput {
  id: string;
  /** Hair-bearing raw sheet used only to diff Z1/Z4/Z5 hair layers against baseRawPath. */
  rawPath: string;
  /** Authoritative Z2 bald base_body raw sheet (full head + body, no hair). */
  baseRawPath: string;
  /** Keep airborne frames lifted when extracting base, hair, and outfit sheets. */
  preserveAirLift?: boolean;
  keyframes: ActionSpec;
}

export interface RawOutfitInput {
  id: string;
  label: string;
  /** Per-action raw sheet path (aligned to base_body via 2D face correlation). */
  rawPaths: Record<string, string>;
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
  outfits?: readonly RawOutfitInput[];
  defaultOutfit?: string;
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

/** Renders one indexed layer with a layer-family palette/LUT. */
export function renderIndexedLayer(
  layer: SerializedIndexedLayer,
  set: Pick<SerializedLayerSet, 'palette' | 'luts'>,
  preset: PalettePresetName = 'original',
): RgbaSprite {
  const indices = new Uint8Array(Buffer.from(layer.indices, 'base64'));
  const colors = set.luts[preset] ?? set.palette;
  const rgba = new Uint8Array(layer.width * layer.height * 4);
  for (let i = 0; i < indices.length; i += 1) {
    const idx = indices[i];
    if (idx === undefined || idx === layer.transparentIndex || idx >= colors.length) continue;
    const color = colors[idx];
    rgba[i * 4] = color[0]; rgba[i * 4 + 1] = color[1]; rgba[i * 4 + 2] = color[2]; rgba[i * 4 + 3] = 255;
  }
  return { width: layer.width, height: layer.height, rgba };
}

/** Renders one hair layer with its palette/LUT. */
export function renderHairLayer(layer: SerializedIndexedLayer, hair: Pick<SerializedHairLayers, 'palette' | 'luts'>, preset: PalettePresetName = 'original'): HairLayerSprite {
  return renderIndexedLayer(layer, hair, preset);
}

/** Renders one outfit layer with its own palette/LUT. */
export function renderOutfitLayer(layer: SerializedIndexedLayer, outfit: Pick<SerializedLayerSet, 'palette' | 'luts'>, preset: PalettePresetName = 'original'): RgbaSprite {
  return renderIndexedLayer(layer, outfit, preset);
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

function boxInside(box: { x0: number; y0: number; x1: number; y1: number }, x: number, y: number): boolean {
  return x >= box.x0 && x < box.x1 && y >= box.y0 && y < box.y1;
}

function shiftBoxY(
  box: { x0: number; y0: number; x1: number; y1: number },
  dy: number,
  cell: number,
): { x0: number; y0: number; x1: number; y1: number } {
  return {
    x0: box.x0,
    x1: box.x1,
    y0: Math.max(0, Math.min(cell, box.y0 + dy)),
    y1: Math.max(0, Math.min(cell, box.y1 + dy)),
  };
}

function sampleShiftedFrame(frame: RgbaSprite, dx: number, dy: number, cell: number): RgbaSprite {
  const rgba = new Uint8Array(cell * cell * 4);
  for (let y = 0; y < cell; y += 1) {
    for (let x = 0; x < cell; x += 1) {
      const sx = x + dx, sy = y + dy;
      if (sx < 0 || sx >= cell || sy < 0 || sy >= cell) continue;
      const s = (sy * frame.width + sx) * 4;
      if (frame.rgba[s + 3]! < 128) continue;
      rgba.set(frame.rgba.subarray(s, s + 4), (y * cell + x) * 4);
    }
  }
  return { width: cell, height: cell, rgba };
}

/**
 * 2D face/head correlation: finds integer (dx, dy) such that moving(x+dx, y+dy)
 * matches reference(x, y) over the opaque reference face box. Guarantees 0px layer
 * misalignment relative to base_body's bald head/features.
 */
function alignFrameToReference(
  reference: RgbaSprite,
  moving: RgbaSprite,
  profile: RigProfile,
  cell: number,
  maxShift = 4,
): { dx: number; dy: number } {
  const head = headBoxPixels(profile.headHairSplit.headBox, cell);
  const yStart = Math.max(head.y0, Math.floor(cell * 0.27));
  const yEnd = Math.min(head.y1, Math.ceil(profile.neckY * cell) - 1);
  let best = { dx: 0, dy: 0, score: Infinity, magnitude: Infinity };
  for (let dy = -maxShift; dy <= maxShift; dy += 1) {
    for (let dx = -maxShift; dx <= maxShift; dx += 1) {
      let cost = 0;
      let samples = 0;
      for (let y = yStart; y <= yEnd; y += 1) {
        for (let x = head.x0; x <= head.x1; x += 1) {
          const rp = (y * cell + x) * 4;
          if (reference.rgba[rp + 3]! < 128) continue;
          samples += 1;
          const mx = x + dx, my = y + dy;
          if (mx < 0 || mx >= cell || my < 0 || my >= cell) {
            cost += 765;
            continue;
          }
          const mp = (my * cell + mx) * 4;
          if (moving.rgba[mp + 3]! < 128) {
            cost += 765;
            continue;
          }
          cost += Math.abs(reference.rgba[rp]! - moving.rgba[mp]!)
            + Math.abs(reference.rgba[rp + 1]! - moving.rgba[mp + 1]!)
            + Math.abs(reference.rgba[rp + 2]! - moving.rgba[mp + 2]!);
        }
      }
      if (samples === 0) continue;
      const score = cost / samples;
      const magnitude = Math.abs(dx) + Math.abs(dy);
      if (score < best.score - 1e-9 || (Math.abs(score - best.score) <= 1e-9 && magnitude < best.magnitude)) {
        best = { dx, dy, score, magnitude };
      }
    }
  }
  return { dx: best.dx, dy: best.dy };
}

function emptyCellFrame(cell: number): RgbaSprite {
  return { width: cell, height: cell, rgba: new Uint8Array(cell * cell * 4) };
}

function copyPixel(dst: Uint8Array, dstIndex: number, src: Uint8Array, srcIndex: number): void {
  dst.set(src.subarray(srcIndex, srcIndex + 4), dstIndex);
}

/**
 * Extracts Z1/Z4/Z5 hair layers as the pixel diff between the aligned hair-bearing
 * frame and the Z2 base_body frame inside headBox (above neckY). Any hair pixel that
 * lies inside the opaque bald skull silhouette is assigned to hair_bangs or hair_top
 * (drawn in front of Z2); hair_back only receives outside-silhouette volume, so full
 * hair never exposes bald patches through the skull.
 */
function buildHairLayerFrames(
  base: RgbaSprite,
  alignedHair: RgbaSprite,
  profile: RigProfile,
  cell: number,
  headDy = 0,
): { bangs: RgbaSprite; back: RgbaSprite; top: RgbaSprite } {
  const bangs = emptyCellFrame(cell);
  const back = emptyCellFrame(cell);
  const top = emptyCellFrame(cell);
  const head = shiftBoxY(boxPixels(profile.headHairSplit.headBox, cell), headDy, cell);
  const crown = shiftBoxY(boxPixels(profile.headHairSplit.crownBox, cell), headDy, cell);
  const bangsBox = shiftBoxY(boxPixels(profile.headHairSplit.bangsBox, cell), headDy, cell);
  const backBox = shiftBoxY(boxPixels(profile.headHairSplit.backBox, cell), headDy, cell);
  const maxHairY = Math.min(head.y1, clampIndex(Math.ceil(profile.neckY * cell) + headDy, cell));
  for (let y = head.y0; y < maxHairY; y += 1) {
    for (let x = head.x0; x < head.x1; x += 1) {
      const p = (y * cell + x) * 4;
      if (alignedHair.rgba[p + 3]! < 128) continue;
      const baseOpaque = base.rgba[p + 3]! >= 128;
      if (baseOpaque) {
        const diff = Math.abs(alignedHair.rgba[p]! - base.rgba[p]!)
          + Math.abs(alignedHair.rgba[p + 1]! - base.rgba[p + 1]!)
          + Math.abs(alignedHair.rgba[p + 2]! - base.rgba[p + 2]!);
        if (diff <= 24) continue;
      }
      if (baseOpaque) {
        if (boxInside(crown, x, y)) copyPixel(top.rgba, p, alignedHair.rgba, p);
        else copyPixel(bangs.rgba, p, alignedHair.rgba, p);
      } else if (boxInside(crown, x, y)) {
        copyPixel(top.rgba, p, alignedHair.rgba, p);
      } else if (boxInside(bangsBox, x, y)) {
        copyPixel(bangs.rgba, p, alignedHair.rgba, p);
      } else if (boxInside(backBox, x, y)) {
        copyPixel(back.rgba, p, alignedHair.rgba, p);
      }
    }
  }
  return { bangs, back, top };
}

/**
 * Z3 outfit layer clipped strictly below neckY (transparent above). Any opaque Z2
 * base_body pixel below the neck that falls just outside the outfit raw silhouette
 * (1–2px pose edge noise) is filled from the nearest outfit pixel so tight base
 * clothing/bare feet never leak through.
 */
function buildOutfitLayerFrame(
  alignedRaw: RgbaSprite,
  baseFrame: RgbaSprite,
  profile: RigProfile,
  cell: number,
  headDy = 0,
): RgbaSprite {
  const out = emptyCellFrame(cell);
  const neckCut = Math.min(cell, Math.max(0, Math.ceil(profile.neckY * cell) + headDy));
  for (let y = neckCut; y < cell; y += 1) {
    for (let x = 0; x < cell; x += 1) {
      const p = (y * cell + x) * 4;
      if (alignedRaw.rgba[p + 3]! < 128) continue;
      copyPixel(out.rgba, p, alignedRaw.rgba, p);
    }
  }
  const source = new Uint8Array(out.rgba);
  for (let y = neckCut; y < cell; y += 1) {
    for (let x = 0; x < cell; x += 1) {
      const p = (y * cell + x) * 4;
      if (baseFrame.rgba[p + 3]! < 128 || out.rgba[p + 3]! >= 128) continue;
      let bestDist = Infinity;
      let bestSrc = -1;
      for (let sy = neckCut; sy < cell; sy += 1) {
        for (let sx = 0; sx < cell; sx += 1) {
          const q = (sy * cell + sx) * 4;
          if (source[q + 3]! < 128) continue;
          const dist = (sx - x) ** 2 + (sy - y) ** 2;
          if (dist < bestDist) {
            bestDist = dist;
            bestSrc = q;
          }
        }
      }
      if (bestSrc >= 0) copyPixel(out.rgba, p, source, bestSrc);
    }
  }
  return out;
}

function paletteMeta(indexed: IndexedImage): { palette: Rgb[]; groups: SemanticGroup[]; luts: PaletteLutSet } {
  return {
    palette: indexed.palette.map((entry) => entry.rgb),
    groups: indexed.palette.map((entry) => entry.group),
    luts: buildPaletteLuts(indexed),
  };
}

function makeIndexedLayer(indices: Uint8Array, width: number, height: number, transparentIndex: number): SerializedIndexedLayer {
  return { width, height, transparentIndex, indices: b64Encode(indices) };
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

interface ActionRuntime {
  id: string;
  frameDurationMs: number;
  loop: boolean;
  weaponSocket: ActionWeaponSocket;
  preserveAirLift?: boolean;
  baseStrip: RgbaSprite;
  baseFrames: RgbaSprite[];
  hairAlignedFrames: RgbaSprite[];
  hairLayerFrames: Array<{ bangs: RgbaSprite; back: RgbaSprite; top: RgbaSprite }>;
  frameHeadDys: number[];
  priorIds: Uint8Array[];
  outfitFrames: Record<string, RgbaSprite[]>;
  outfitShifts: Record<string, Array<{ dx: number; dy: number }>>;
  hairShifts: Array<{ dx: number; dy: number }>;
  sockets: FrameSockets[];
  telemetry: RigTelemetry['extraction'][string];
}

function sliceQuantizedFrame(
  quantized: IndexedImage,
  totalWidth: number,
  offsetX: number,
  frameIndex: number,
  cell: number,
): Uint8Array {
  const out = new Uint8Array(cell * cell).fill(quantized.transparentIndex);
  for (let y = 0; y < cell; y += 1) {
    const rowStart = y * totalWidth + offsetX + frameIndex * cell;
    out.set(quantized.indices.subarray(rowStart, rowStart + cell), y * cell);
  }
  return out;
}

/** Compiles raw NB3-Rig art into a serializable layered runtime character bundle. */
export async function compileRigCharacter(input: CompileRigInput): Promise<RigCharacterBundle> {
  const { profile } = input;
  const cell = profile.cell;
  const archetype = profile.id as Parameters<typeof extractNb3>[1]['archetype'];
  const autoPitch = profile.perspective.kind === 'side2';
  const runtime: ActionRuntime[] = [];

  for (const action of input.actions) {
    const preserveAirLift = action.preserveAirLift ?? action.keyframes.preserveAirLift;
    const baseRaw = decodePng(await readFile(action.baseRawPath), { maxDimension: 8192 });
    const extractedBase = extractNb3(baseRaw, { archetype, layout: '1x4', autoPitch, preserveAirLift });
    const baseStrip = extractedBase.strip;
    if (baseStrip.width !== cell * action.keyframes.frames.length || baseStrip.height !== cell) {
      throw new Error(`base strip ${action.baseRawPath} (${baseStrip.width}x${baseStrip.height}) does not match ${action.keyframes.frames.length}x${cell}`);
    }
    const baseFrames = action.keyframes.frames.map((_, f) => sliceFrameFromStrip(baseStrip, cell, f));

    const hairRaw = decodePng(await readFile(action.rawPath), { maxDimension: 8192 });
    const extractedHair = extractNb3(hairRaw, { archetype, layout: '1x4', autoPitch, preserveAirLift });
    if (extractedHair.strip.width !== baseStrip.width || extractedHair.strip.height !== cell) {
      throw new Error(`hair strip ${action.rawPath} (${extractedHair.strip.width}x${extractedHair.strip.height}) does not match base strip`);
    }
    const hairShifts: Array<{ dx: number; dy: number }> = [];
    const hairAlignedFrames: RgbaSprite[] = [];
    for (let f = 0; f < baseFrames.length; f += 1) {
      const moving = sliceFrameFromStrip(extractedHair.strip, cell, f);
      const shift = alignFrameToReference(baseFrames[f]!, moving, profile, cell);
      hairShifts.push(shift);
      hairAlignedFrames.push(sampleShiftedFrame(moving, shift.dx, shift.dy, cell));
    }

    const sockets: FrameSockets[] = [];
    const priorIds: Uint8Array[] = [];
    action.keyframes.frames.forEach((kf, f) => {
      const emitted = renderSide2Frame(kf, profile, f);
      sockets.push({ frame: f + 1, sockets: emitted.sockets });
      priorIds.push(alignPriorMask(emitted.partIds, baseFrames[f]!.rgba, cell));
    });
    const weaponSocket: ActionWeaponSocket = action.keyframes.weaponSocket
      ?? (action.id.startsWith('attack') || action.id.startsWith('cast') ? 'hand_R' : 'weapon_float');

    runtime.push({
      id: action.id,
      frameDurationMs: action.keyframes.frameDurationMs,
      loop: action.keyframes.loop ?? true,
      weaponSocket,
      preserveAirLift,
      baseStrip,
      baseFrames,
      hairAlignedFrames,
      hairLayerFrames: [],
      frameHeadDys: [],
      priorIds,
      outfitFrames: {},
      outfitShifts: {},
      hairShifts,
      sockets,
      telemetry: {
        leak_pct: extractedBase.leak_pct,
        var_score: extractedBase.var_score,
        floatingFootAlert: extractedBase.floatingFootAlert,
        ...(extractedBase.nativePitch ? { nativePitch: extractedBase.nativePitch } : {}),
        frames: extractedBase.frames,
      },
    });
  }
  if (runtime.length === 0) throw new Error('at least one action is required');

  lockHeadTopSockets(runtime.map((entry) => ({ strip: entry.baseStrip, sockets: entry.sockets })), profile, cell);

  // Per-frame head tracking: hair/outfit splits follow each frame's locked head_top.y
  // so airborne/crouched frames keep the collar and chin on the correct side of neckY.
  // Grounded standing reference from profile proportions: side_chibi_64 round(58 - 39.5 - 12.6) = 6,
  // matching the grounded raw walk reference.
  const refHeadTopY = Math.round(profile.footY - profile.body.headY - profile.body.headRy);
  for (const entry of runtime) {
    entry.frameHeadDys = entry.sockets.map((frame) => {
      const headTop = frame.sockets.head_top;
      return headTop ? Math.round(headTop.y - refHeadTopY) : 0;
    });
    entry.hairLayerFrames = entry.baseFrames.map((baseFrame, f) =>
      buildHairLayerFrames(baseFrame, entry.hairAlignedFrames[f]!, profile, cell, entry.frameHeadDys[f]!));
  }

  // --- Z2 base_body quantization (bald body + head, authoritative raw pixels) ---
  const totalBaseWidth = runtime.reduce((sum, entry) => sum + entry.baseStrip.width, 0);
  const combinedBase = new Uint8Array(totalBaseWidth * cell * 4);
  const combinedBasePrior = new Uint8Array(totalBaseWidth * cell);
  let baseCursor = 0;
  for (const entry of runtime) {
    const frameCount = entry.baseFrames.length;
    for (let f = 0; f < frameCount; f += 1) {
      const frame = entry.baseFrames[f]!;
      for (let y = 0; y < cell; y += 1) {
        const dstRow = (y * totalBaseWidth + baseCursor + f * cell) * 4;
        const srcRow = y * cell * 4;
        combinedBase.set(frame.rgba.subarray(srcRow, srcRow + cell * 4), dstRow);
        combinedBasePrior.set(entry.priorIds[f]!.subarray(y * cell, (y + 1) * cell), y * totalBaseWidth + baseCursor + f * cell);
      }
    }
    baseCursor += entry.baseStrip.width;
  }
  const quantizedBase = quantizeToIndexed(combinedBase, totalBaseWidth, cell, {
    colors: 16,
    iterations: 6,
    partIdMask: { ids: combinedBasePrior, width: totalBaseWidth, height: cell },
  });
  const baseMeta = paletteMeta(quantizedBase);

  // --- Z1/Z4/Z5 hair quantization (independent palette/LUT, diff-derived pixels) ---
  const combinedHair = new Uint8Array(totalBaseWidth * cell * 4);
  const combinedHairPrior = new Uint8Array(totalBaseWidth * cell);
  let hairCursor = 0;
  for (const entry of runtime) {
    for (let f = 0; f < entry.hairLayerFrames.length; f += 1) {
      const layers = entry.hairLayerFrames[f]!;
      for (const layer of [layers.bangs, layers.back, layers.top]) {
        for (let p = 0; p < cell * cell; p += 1) {
          const s = p * 4;
          if (layer.rgba[s + 3]! < 128) continue;
          const x = p % cell;
          const y = (p - x) / cell;
          const dst = (y * totalBaseWidth + hairCursor + f * cell + x) * 4;
          combinedHair.set(layer.rgba.subarray(s, s + 4), dst);
          combinedHairPrior[y * totalBaseWidth + hairCursor + f * cell + x] = 1;
        }
      }
    }
    hairCursor += entry.baseStrip.width;
  }
  const quantizedHair = quantizeToIndexed(combinedHair, totalBaseWidth, cell, {
    colors: 12,
    iterations: 6,
    partIdMask: { ids: combinedHairPrior, width: totalBaseWidth, height: cell, layers: ['bg', 'hair'], map: { hair: 'hair' } },
  });
  const hairMeta = paletteMeta(quantizedHair);

  // --- Z3 outfit layers (independent native palette/LUT, strictly transparent above neckY) ---
  const outfitCatalog: Record<string, SerializedOutfitInfo> = {};
  for (const outfit of input.outfits ?? []) {
    outfitCatalog[outfit.id] = { id: outfit.id, label: outfit.label };
    let cursor = 0;
    for (const entry of runtime) {
      const rawPath = outfit.rawPaths[entry.id];
      if (!rawPath) throw new Error(`outfit ${outfit.id} is missing raw sheet for action ${entry.id}`);
      const raw = decodePng(await readFile(rawPath), { maxDimension: 8192 });
      const extracted = extractNb3(raw, { archetype, layout: '1x4', autoPitch, preserveAirLift: entry.preserveAirLift });
      if (extracted.strip.width !== entry.baseStrip.width || extracted.strip.height !== cell) {
        throw new Error(`outfit ${outfit.id} action ${entry.id} raw sheet ${rawPath} (${extracted.strip.width}x${extracted.strip.height}) does not match base strip (${entry.baseStrip.width}x${cell})`);
      }
      const shifts: Array<{ dx: number; dy: number }> = [];
      const frames: RgbaSprite[] = [];
      for (let f = 0; f < entry.baseFrames.length; f += 1) {
        const moving = sliceFrameFromStrip(extracted.strip, cell, f);
        const shift = alignFrameToReference(entry.baseFrames[f]!, moving, profile, cell);
        shifts.push(shift);
        frames.push(buildOutfitLayerFrame(
          sampleShiftedFrame(moving, shift.dx, shift.dy, cell),
          entry.baseFrames[f]!,
          profile,
          cell,
          entry.frameHeadDys[f]!,
        ));
      }
      entry.outfitFrames[outfit.id] = frames;
      entry.outfitShifts[outfit.id] = shifts;
      cursor += entry.baseStrip.width;
    }
  }

  const layerAlign: NonNullable<RigTelemetry['layerAlign']> = { hair: {}, outfits: {} };
  for (const entry of runtime) layerAlign.hair[entry.id] = entry.hairShifts.map((s) => ({ dx: s.dx, dy: s.dy }));
  const gearTelemetry: RigTelemetry['gear'] = {};

  const quantizedOutfits: Record<string, {
    meta: { palette: Rgb[]; groups: SemanticGroup[]; luts: PaletteLutSet };
    perAction: Record<string, SerializedLayerSet>;
  }> = {};
  for (const outfit of input.outfits ?? []) {
    const combinedOutfit = new Uint8Array(totalBaseWidth * cell * 4);
    const combinedOutfitPrior = new Uint8Array(totalBaseWidth * cell);
    let cursor = 0;
    for (const entry of runtime) {
      const frames = entry.outfitFrames[outfit.id] ?? [];
      for (let f = 0; f < frames.length; f += 1) {
        const frame = frames[f]!;
        for (let y = 0; y < cell; y += 1) {
          for (let x = 0; x < cell; x += 1) {
            const s = (y * cell + x) * 4;
            if (frame.rgba[s + 3]! < 128) continue;
            const idx = y * totalBaseWidth + cursor + f * cell + x;
            combinedOutfit.set(frame.rgba.subarray(s, s + 4), idx * 4);
            combinedOutfitPrior[idx] = combinedBasePrior[idx]!;
          }
        }
      }
      cursor += entry.baseStrip.width;
    }
    const quantizedOutfit = quantizeToIndexed(combinedOutfit, totalBaseWidth, cell, {
      colors: 16,
      iterations: 6,
      partIdMask: { ids: combinedOutfitPrior, width: totalBaseWidth, height: cell },
    });
    const meta = paletteMeta(quantizedOutfit);
    const perAction: Record<string, SerializedLayerSet> = {};
    let actionCursor = 0;
    for (const entry of runtime) {
      const frames: SerializedIndexedLayer[] = [];
      for (let f = 0; f < entry.baseFrames.length; f += 1) {
        const indices = sliceQuantizedFrame(quantizedOutfit, totalBaseWidth, actionCursor, f, cell);
        frames.push(makeIndexedLayer(indices, cell, cell, quantizedOutfit.transparentIndex));
      }
      perAction[entry.id] = { transparentIndex: quantizedOutfit.transparentIndex, ...meta, frames };
      actionCursor += entry.baseStrip.width;
    }
    quantizedOutfits[outfit.id] = { meta, perAction };
  }
  for (const entry of runtime) {
    for (const outfit of input.outfits ?? []) {
      const shifts = entry.outfitShifts[outfit.id] ?? [];
      layerAlign.outfits[outfit.id] ??= {};
      layerAlign.outfits[outfit.id]![entry.id] = shifts.map((s) => ({ dx: s.dx, dy: s.dy }));
    }
  }

  // --- Serialize actions ---
  const actions: Record<string, SerializedAction> = {};
  let actionCursor = 0;
  for (const entry of runtime) {
    const width = entry.baseStrip.width;
    const stripIndices = new Uint8Array(width * cell);
    for (let y = 0; y < cell; y += 1) {
      stripIndices.set(quantizedBase.indices.subarray(y * totalBaseWidth + actionCursor, y * totalBaseWidth + actionCursor + width), y * width);
    }
    const strip = serializeIndexed(
      {
        width,
        height: cell,
        transparentIndex: quantizedBase.transparentIndex,
        indices: stripIndices,
        palette: quantizedBase.palette.map((entryPalette) => ({ rgb: entryPalette.rgb, group: entryPalette.group })),
      },
      baseMeta.luts,
    );
    const hairFrames: SerializedHairFrame[] = entry.hairLayerFrames.map((layers, f) => {
      const toLayer = (rgba: Uint8Array): SerializedIndexedLayer => {
        const indices = new Uint8Array(cell * cell).fill(quantizedHair.transparentIndex);
        for (let y = 0; y < cell; y += 1) {
          for (let x = 0; x < cell; x += 1) {
            const p = y * cell + x;
            if (rgba[p * 4 + 3]! < 128) continue;
            indices[p] = quantizedHair.indices[y * totalBaseWidth + actionCursor + f * cell + x]!;
          }
        }
        return makeIndexedLayer(indices, cell, cell, quantizedHair.transparentIndex);
      };
      return {
        frame: f + 1,
        hair_bangs: toLayer(layers.bangs.rgba),
        hair_back: toLayer(layers.back.rgba),
        hair_top: toLayer(layers.top.rgba),
      };
    });
    const hairLayers: SerializedHairLayers = {
      transparentIndex: quantizedHair.transparentIndex,
      ...hairMeta,
      frames: hairFrames,
    };
    const outfits: Record<string, SerializedLayerSet> = {};
    for (const outfit of input.outfits ?? []) {
      const set = quantizedOutfits[outfit.id]?.perAction[entry.id];
      if (set) outfits[outfit.id] = set;
    }
    actions[entry.id] = {
      id: entry.id,
      frameDurationMs: entry.frameDurationMs,
      loop: entry.loop,
      strip,
      hairLayers,
      ...(Object.keys(outfits).length > 0 ? { outfits } : {}),
      weaponSocket: entry.weaponSocket,
      sockets: entry.sockets,
    };
    actionCursor += width;
  }

  // --- Gear stickers (unchanged pipeline) ---
  const weapons: Record<string, SerializedGear> = {};
  const hats: Record<string, SerializedGear> = {};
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
  for (const entry of runtime) extractionTelemetry[entry.id] = entry.telemetry;
  const defaultOutfit = input.defaultOutfit
    ?? (outfitCatalog.adventurer_tunic ? 'adventurer_tunic' : Object.keys(outfitCatalog)[0]);

  return {
    schemaVersion: 'pxs-rig-character/1',
    id: input.id,
    profile: profile.id,
    cell,
    viewport: { width: profile.viewport.width, height: profile.viewport.height, baseOffsetY: profile.viewport.baseOffsetY },
    actions,
    weapons,
    hats,
    outfits: outfitCatalog,
    ...(defaultOutfit === undefined ? {} : { defaultOutfit }),
    telemetry: {
      extraction: extractionTelemetry,
      gear: gearTelemetry,
      palette: {
        colors: quantizedBase.palette.length,
        mse: quantizedBase.telemetry.mse,
        maxError: quantizedBase.telemetry.maxError,
        groups: Object.fromEntries(SEMANTIC_GROUPS.map((g) => [g, quantizedBase.groups[g].length])) as Record<SemanticGroup, number>,
      },
      layerAlign,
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
