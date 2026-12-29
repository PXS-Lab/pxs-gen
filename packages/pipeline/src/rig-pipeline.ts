/**
 * NB3-Rig raw-art compiler.
 *
 * Raw Nano Banana / API PNG sheets -> lossless NB3 extraction -> partIdMask
 * guided semantic indexing + 4 LUT palettes -> runtime rig bundle JSON.
 * Gear stickers are extracted at native virtual-pixel grid first (zero mixels),
 * then nearest-neighbor resized to socket proportions and indexed.
 */

import { readFile } from 'node:fs/promises';

import { decodeRigIndices, encodeRigIndices, type ActionTaxonomySpec, type WeaponClass } from '@pxs-gen/runtime';

import { decodePng } from './png.ts';
import { ARCH_GRID_2X4, extractNb3, FLOATING_FOOT_TOLERANCE_PX, hasTransparentBackground, removeMagentaAndDefringe, sampleVirtualGrid, sampleVirtualGridRgba, type Archetype, type ExtractTelemetry } from './extract.ts';
import { renderSide2Frame, resolveWeaponFloatSocket, type ActionSpec, type FrameSockets, type SocketPose } from './ik-emitter.ts';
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
import { resizeNearest, mirrorRgbaX, type GearSprite, type HairLayerSprite, type MountKind, type RgbaSprite, type RigLayerKey } from './rig-compositor.ts';
import { closeFullHeadSeam, occludeFullHeadBase } from './full-head-outfit.ts';
import { getRigProfile, maxPaletteColorsForProfile, PROFILE_ARCHETYPE, SOCKET_IDS, type ActionWeaponSocket, type BundleSlotSchema, type EquipmentSlotId, type HairOcclusionMode, type HeadHairSplit, type RigProfile, type RigProfileId, type SocketId, type WeaponGrip } from './rig-profile.ts';
import type { RigIndicesCodec, SerializedIndexedLayer, SerializedIndexedSprite } from './rig-types.ts';
import type { SlotOverrides } from './rig-slots.ts';

export type { RigIndicesCodec, SerializedIndexedLayer, SerializedIndexedSprite } from './rig-types.ts';

export { PROFILE_ARCHETYPE };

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
  /** Outfit composition mode; absent defaults to 'layered' for backward compatibility. */
  composition?: 'complete' | 'layered';
  /** Outfit coverage; defaults to 'body'. */
  coverage?: 'body' | 'full_head';
  /** Hair/head occlusion; defaults to 'none' for body and 'full' for full_head. */
  headOcclude?: 'none' | 'top' | 'full';
  /** Suppress headwear attachments; defaults to true for full_head. */
  suppressesHeadgear?: boolean;
}

export type { RigLayerKey } from './rig-compositor.ts';

export interface SerializedActionDirection {
  /** Horizontal Z2 base_body indexed strip (full bald body + head): width = cell*frameCount, height = cell. */
  strip: SerializedIndexedSprite;
  /** Z1/Z4/Z5 hair layers with their own palette/LUT. */
  hairLayers?: SerializedHairLayers;
  /** Z3 independent outfit layers keyed by outfit id; each frame is transparent above neckY. */
  outfits?: Record<string, SerializedLayerSet>;
  sockets: FrameSockets[];
  zOrder?: readonly RigLayerKey[];
}

export interface SerializedActionCommon {
  id: string;
  frameDurationMs: number;
  loop: boolean;
  /** Default weapon socket for this action: walk/idle/run/jump float, attack* hand_R. */
  weaponSocket: ActionWeaponSocket;
  taxonomy?: ActionTaxonomySpec;
}

export interface SerializedActionSingle extends SerializedActionCommon, SerializedActionDirection {
  directions?: undefined;
}

export interface SerializedActionMulti extends SerializedActionCommon {
  /** Canonical-direction views keyed by profile canonical direction code (W is derived by mirror). */
  directions: Record<string, SerializedActionDirection>;
  strip?: undefined;
  hairLayers?: undefined;
  outfits?: undefined;
  sockets?: undefined;
  zOrder?: undefined;
}

export type SerializedAction = SerializedActionSingle | SerializedActionMulti;

export interface ResolvedActionDirection {
  key: string;
  mirrored: boolean;
  view: SerializedActionDirection;
}

/** Resolves an action direction (including mirror-to-canonical views like W -> mirrored E). */
export function resolveActionDirection(
  action: SerializedAction,
  profile: Pick<RigProfile, 'id' | 'directions'>,
  direction: string = profile.directions.canonical[0] ?? '',
): ResolvedActionDirection {
  if (!profile.directions.codes.includes(direction)) {
    throw new Error(`unknown direction "${direction}" for profile "${profile.id}" (expected ${profile.directions.codes.join('/')})`);
  }
  const mirror = profile.directions.mirror.find((entry) => entry.to === direction);
  if (action.directions !== undefined) {
    if (Object.hasOwn(action.directions, direction)) {
      return { key: direction, mirrored: false, view: action.directions[direction]! };
    }
    if (mirror && Object.hasOwn(action.directions, mirror.from)) {
      return { key: mirror.from, mirrored: mirror.flipX, view: action.directions[mirror.from]! };
    }
    throw new Error(`action "${action.id}" has no direction "${direction}" (available: ${Object.keys(action.directions).join('/')})`);
  }
  const canonical = profile.directions.canonical[0];
  if (direction === canonical) {
    return { key: direction, mirrored: false, view: legacyDirectionView(action) };
  }
  if (mirror && mirror.from === canonical) {
    return { key: canonical ?? direction, mirrored: mirror.flipX, view: legacyDirectionView(action) };
  }
  throw new Error(`action "${action.id}" is single-direction and cannot resolve "${direction}"`);
}

function legacyDirectionView(action: SerializedActionSingle): SerializedActionDirection {
  return {
    strip: action.strip,
    ...(action.hairLayers === undefined ? {} : { hairLayers: action.hairLayers }),
    ...(action.outfits === undefined ? {} : { outfits: action.outfits }),
    sockets: action.sockets,
  };
}

export interface SerializedGear {
  id: string;
  label: string;
  kind: 'weapon' | 'hat';
  weaponClass?: WeaponClass;
  grip?: WeaponGrip;
  compatibleSlots?: readonly EquipmentSlotId[];
  mount: MountKind;
  socket: SocketId;
  rotateWithSocket: boolean;
  defaultAxisDeg: number;
  anchor: { x: number; y: number };
  /** Viewport-space offset applied after socket placement. */
  offset: { x: number; y: number };
  nativeSize: [number, number];
  targetSize: [number, number];
  /** Headgear hair occlusion mode; non-headwear gear is 'accessory'. 'helmet' is deprecated and retained for decoder compatibility. */
  hairMode: HairOcclusionMode;
  sprite: SerializedIndexedSprite;
}

export interface RigTelemetry {
  extraction: Record<string, {
    leak_pct: number;
    var_score: number;
    floatingFootAlert: boolean;
    backgroundMode?: 'alpha' | 'magenta';
    lowPitchAlert?: boolean;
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
  /** 2D face-correlation or contour/centroid fallback alignment offsets (px) applied to outfit/hair raw frames. */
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
  /** Optional anatomical socket/equipment-slot topology; absent means legacy humanoid. */
  slotSchema?: BundleSlotSchema;
  /** Optional persisted slot calibration (applied by Viewer/export runtime). */
  slotOverrides?: SlotOverrides;
}

export interface RawActionDirectionInput {
  /** Hair-bearing raw sheet used only to diff Z1/Z4/Z5 hair layers against baseRawPath. */
  rawPath?: string;
  /** Authoritative Z2 bald base_body raw sheet (full head + body, no hair). */
  baseRawPath?: string;
  /** Optional per-card hair-bearing raw sheets stitched sequentially for 1x4 multi-direction profiles. */
  rawPaths?: readonly string[];
  /** Optional per-card bald base_body raw sheets stitched sequentially for 1x4 multi-direction profiles. */
  baseRawPaths?: readonly string[];
  /** Optional keyframes; when present, emitter sockets/part mask replace silhouette derivation. */
  keyframes?: ActionSpec;
}

export interface RawActionInput {
  id: string;
  /** Legacy single-direction hair-bearing raw sheet (used when directions is absent). */
  rawPath?: string;
  /** Legacy single-direction bald base_body raw sheet (used when directions is absent). */
  baseRawPath?: string;
  /** Keep airborne frames lifted when extracting base, hair, and outfit sheets. */
  preserveAirLift?: boolean;
  /** Legacy single-direction action keyframes (required when directions is absent). */
  keyframes?: ActionSpec;
  frameDurationMs?: number;
  loop?: boolean;
  weaponSocket?: ActionWeaponSocket;
  /** Multi-direction raw inputs keyed by canonical profile direction codes (S/E/N). */
  directions?: Record<string, RawActionDirectionInput>;
}

export interface RawOutfitInput {
  id: string;
  label: string;
  /** Per-action raw sheet path for legacy single-direction actions. */
  rawPaths?: Record<string, string>;
  /** Per-action, per-direction raw sheet path(s) for multi-direction actions. */
  directionRawPaths?: Record<string, Record<string, string | readonly string[]>>;
  /** Outfit composition mode; defaults to 'layered'. */
  composition?: 'complete' | 'layered';
  /** Target palette size for this outfit; must be an integer in [8, 24] (or [8, 48] for heroic_256*). Defaults to profile max for 'complete', 16 for 'layered'. */
  paletteColors?: number;
  /** Outfit coverage; defaults to 'body'. */
  coverage?: 'body' | 'full_head';
  /** Hair/head occlusion; defaults to 'none' for body and 'full' for full_head. */
  headOcclude?: 'none' | 'top' | 'full';
  /** Suppress headwear attachments; defaults to true for full_head. */
  suppressesHeadgear?: boolean;
}

export interface RawGearInput {
  id: string;
  label: string;
  kind: 'weapon' | 'hat';
  weaponClass?: WeaponClass;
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
  grip?: WeaponGrip;
  compatibleSlots?: readonly EquipmentSlotId[];
}

export interface CompileRigInput {
  id: string;
  profile: RigProfile;
  actions: readonly RawActionInput[];
  outfits?: readonly RawOutfitInput[];
  defaultOutfit?: string;
  gear: readonly RawGearInput[];
  /** Omit hair layer extraction, diffing, quantization, and serialization. Defaults to baseComposition === 'complete'. */
  omitHairLayers?: boolean;
  /** Base strip composition mode. 'complete' defaults base quantization cap to 24 and omits hair layers unless overridden. */
  baseComposition?: 'complete' | 'layered';
  /** Outfit id used to derive silhouette sockets when keyframes are omitted (defaults to first complete outfit). */
  socketReferenceOutfitId?: string;
}

export function decodeSpriteIndices(sprite: Pick<SerializedIndexedSprite, 'width' | 'height' | 'indices' | 'codec'>): Uint8Array {
  return decodeRigIndices(sprite, sprite.width * sprite.height);
}

export function serializeIndexed(sprite: { width: number; height: number; transparentIndex: number; indices: Uint8Array; palette: Array<{ rgb: Rgb; group: SemanticGroup }> }, luts?: PaletteLutSet, codec: RigIndicesCodec = 'rle-b64/1'): SerializedIndexedSprite {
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
    indices: encodeRigIndices(sprite.indices, codec).data,
    codec,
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
  const indices = decodeSpriteIndices(layer);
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
  const yStart = faceRegionTopY(head);
  const yEnd = Math.min(head.y1, cell - 1);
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

/** Detects a genuine compact dark eye pair inside the reference head region. */
function hasFaceFeatures(reference: RgbaSprite, profile: RigProfile, cell: number): boolean {
  const head = headBoxPixels(profile.headHairSplit.headBox, cell);
  const yStart = faceRegionTopY(head);
  const yEnd = Math.min(head.y1, cell - 1);
  if (yEnd < yStart) return false;
  const luminanceAt = (p: number): number => reference.rgba[p]! * 0.299 + reference.rgba[p + 1]! * 0.587 + reference.rgba[p + 2]! * 0.114;
  const opaqueAt = (x: number, y: number): boolean => x >= 0 && x < cell && y >= 0 && y < cell
    && reference.rgba[(y * cell + x) * 4 + 3]! >= 128;
  const faceLums: number[] = [];
  for (let y = yStart; y <= yEnd; y += 1) {
    for (let x = head.x0; x <= head.x1; x += 1) {
      if (!opaqueAt(x, y)) continue;
      faceLums.push(luminanceAt((y * cell + x) * 4));
    }
  }
  if (faceLums.length === 0) return false;
  faceLums.sort((a, b) => a - b);
  const median = faceLums[faceLums.length >> 1]!;
  const dark = new Set<number>();
  for (let y = yStart; y <= yEnd; y += 1) {
    for (let x = head.x0; x <= head.x1; x += 1) {
      if (!opaqueAt(x, y)) continue;
      if (!opaqueAt(x - 1, y) || !opaqueAt(x + 1, y) || !opaqueAt(x, y - 1) || !opaqueAt(x, y + 1)) continue;
      const p = (y * cell + x) * 4;
      const r = reference.rgba[p]!, g = reference.rgba[p + 1]!, b = reference.rgba[p + 2]!;
      const lum = luminanceAt(p);
      if (lum >= median - 45 || lum > 90) continue;
      if (r > g + 25 && r > b + 25) continue; // warm skin/shadow, e.g. (218,130,99)
      if (r > g + 20 && b > g + 20) continue; // magenta-tinted anti-aliased fringe
      dark.add(y * cell + x);
    }
  }
  const maxWidth = Math.max(4, Math.floor(cell * 0.15));
  const maxHeight = Math.max(5, Math.floor(cell * 0.15));
  const visited = new Set<number>();
  const eyes: Array<{ minX: number; maxX: number; minY: number; maxY: number }> = [];
  for (const start of dark) {
    if (visited.has(start)) continue;
    const stack = [start];
    visited.add(start);
    let minX = cell, maxX = -1, minY = cell, maxY = -1, area = 0;
    while (stack.length > 0) {
      const id = stack.pop()!;
      const x = id % cell, y = (id - x) / cell;
      area += 1;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
        if (nx < 0 || nx >= cell || ny < 0 || ny >= cell) continue;
        const nid = ny * cell + nx;
        if (!dark.has(nid) || visited.has(nid)) continue;
        visited.add(nid);
        stack.push(nid);
      }
    }
    const width = maxX - minX + 1;
    const height = maxY - minY + 1;
    if (area >= 2 && area <= 16 && height >= 2 && height >= width && width <= maxWidth && height <= maxHeight) {
      eyes.push({ minX, maxX, minY, maxY });
    }
  }
  const headCenter = (head.x0 + head.x1) / 2;
  const maxMidOffset = Math.max(4, Math.floor((head.x1 - head.x0 + 1) * 0.25));
  const maxCenterDy = Math.max(2, Math.floor(cell * 0.05));
  for (let i = 0; i < eyes.length; i += 1) {
    for (let j = i + 1; j < eyes.length; j += 1) {
      const a = eyes[i]!, b = eyes[j]!;
      const ax = (a.minX + a.maxX) / 2, ay = (a.minY + a.maxY) / 2;
      const bx = (b.minX + b.maxX) / 2, by = (b.minY + b.maxY) / 2;
      if (Math.abs(ay - by) > maxCenterDy) continue;
      if (Math.abs(ax - bx) < 2) continue;
      if (Math.abs((ax + bx) / 2 - headCenter) > maxMidOffset) continue;
      return true;
    }
  }
  return false;
}

const BACK_FACING_DIRECTIONS: Readonly<Record<string, true>> = { N: true, NE: true, NW: true };

/** Back-facing directions show hair over the skull and never have visible eyes. */
function isBackFacingDirection(direction: string | undefined): boolean {
  return direction !== undefined && BACK_FACING_DIRECTIONS[direction.toUpperCase()] === true;
}

/** Back-facing directions never have eyes; other views use detected eye pairs to pick face alignment. */
function usesFaceAlignment(direction: string | undefined, reference: RgbaSprite, profile: RigProfile, cell: number): boolean {
  if (isBackFacingDirection(direction)) return false;
  return hasFaceFeatures(reference, profile, cell);
}

/** Coverage cost per pixel of alignment correction; only clear silhouette evidence outweighs it. */
const CONTOUR_SHIFT_COST = 0.006;

/**
 * Eye-less references align by silhouette recall (how much of the reference the
 * moving layer covers, ignoring extra hair/cloth volume) with head-region color and
 * centroid/bbox tie-breaks so hair crowns cannot drag the body off the base feet.
 * A small shift prior keeps asymmetric hair/robe volume from sliding the grounded
 * body upward just to cover the narrower silhouette of a bald base head.
 */
function alignFrameContourToReference(
  reference: RgbaSprite,
  moving: RgbaSprite,
  profile: RigProfile,
  cell: number,
  maxShift = 4,
  guardBareCrown = false,
  backFacing = false,
): { dx: number; dy: number } {
  const head = headBoxPixels(profile.headHairSplit.headBox, cell);
  const regionY1 = Math.min(cell - 1, Math.max(head.y1, Math.ceil(profile.neckY * cell) - 1));
  const crownEnd = backFacing
    ? Math.min(head.y1 + 1, Math.ceil(profile.neckY * cell))
    : faceRegionTopY(head);
  const refOpaque = new Uint8Array(cell * cell);
  let refCount = 0, refHeadCount = 0, refHeadSumX = 0, refHeadSumY = 0;
  let refCrownCount = 0;
  let refMinX = cell, refMaxX = -1, refMinY = cell, refMaxY = -1;
  for (let y = 0; y < cell; y += 1) {
    for (let x = 0; x < cell; x += 1) {
      if (reference.rgba[(y * cell + x) * 4 + 3]! < 128) continue;
      refOpaque[y * cell + x] = 1;
      refCount += 1;
      if (x >= head.x0 && x <= head.x1 && y >= head.y0 && y <= regionY1) {
        refHeadCount += 1;
        refHeadSumX += x;
        refHeadSumY += y;
        if (x < refMinX) refMinX = x; if (x > refMaxX) refMaxX = x;
        if (y < refMinY) refMinY = y; if (y > refMaxY) refMaxY = y;
      }
      if (guardBareCrown && x >= head.x0 && x <= head.x1 && y >= head.y0 && y < crownEnd) {
        refCrownCount += 1;
      }
    }
  }
  const refCx = refHeadCount > 0 ? refHeadSumX / refHeadCount : 0;
  const refCy = refHeadCount > 0 ? refHeadSumY / refHeadCount : 0;
  let best = { dx: 0, dy: 0, score: -Infinity, magnitude: Infinity };
  for (let dy = -maxShift; dy <= maxShift; dy += 1) {
    for (let dx = -maxShift; dx <= maxShift; dx += 1) {
      let intersection = 0, colorSamples = 0, colorSad = 0;
      let crownExposed = 0;
      let headCount = 0, headSumX = 0, headSumY = 0;
      let minX = cell, maxX = -1, minY = cell, maxY = -1;
      for (let y = 0; y < cell; y += 1) {
        for (let x = 0; x < cell; x += 1) {
          const refO = refOpaque[y * cell + x] === 1;
          const mx = x + dx, my = y + dy;
          const movO = mx >= 0 && mx < cell && my >= 0 && my < cell
            && moving.rgba[(my * cell + mx) * 4 + 3]! >= 128;
          const inHeadRegion = x >= head.x0 && x <= head.x1 && y >= head.y0 && y <= regionY1;
          if (guardBareCrown && refO && !movO && x >= head.x0 && x <= head.x1 && y >= head.y0 && y < crownEnd) {
            crownExposed += 1;
          }
          if (refO && movO) {
            intersection += 1;
            if (inHeadRegion) {
              const rp = (y * cell + x) * 4, mp = (my * cell + mx) * 4;
              colorSad += Math.abs(reference.rgba[rp]! - moving.rgba[mp]!)
                + Math.abs(reference.rgba[rp + 1]! - moving.rgba[mp + 1]!)
                + Math.abs(reference.rgba[rp + 2]! - moving.rgba[mp + 2]!);
              colorSamples += 1;
            }
          }
          if (movO && inHeadRegion) {
            headCount += 1;
            headSumX += x;
            headSumY += y;
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
          }
        }
      }
      const coverage = refCount > 0 ? intersection / refCount : 0;
      const colorPenalty = colorSamples > 0 ? (colorSad / colorSamples) / 765 : 1;
      let centroidDist = 0;
      if (refHeadCount > 0 && headCount > 0) {
        centroidDist = Math.abs(refCx - headSumX / headCount) + Math.abs(refCy - headSumY / headCount);
      }
      let bboxDist = 0;
      if (refMaxX >= 0 && maxX >= 0) {
        bboxDist = Math.abs(refMinX - minX) + Math.abs(refMaxX - maxX) + Math.abs(refMinY - minY) + Math.abs(refMaxY - maxY);
      }
      const crownExposure = guardBareCrown && refCrownCount > 0 ? crownExposed / refCrownCount : 0;
      const magnitude = Math.abs(dx) + Math.abs(dy);
      const score = coverage - colorPenalty * 0.05 - crownExposure * 0.12 - centroidDist * 0.0008 - bboxDist * 0.0004 - magnitude * CONTOUR_SHIFT_COST;
      if (score > best.score + 1e-9 || (Math.abs(score - best.score) <= 1e-9 && magnitude < best.magnitude)) {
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
 * frame and the Z2 base_body frame inside headBox (above neckY). Front-facing hair
 * over the opaque bald skull is assigned to hair_bangs or hair_top (drawn in front
 * of Z2); back-facing hair over the skull goes to hair_back/hair_top so the visible
 * back-of-head volume renders over the base, with hair_back only receiving
 * outside-silhouette volume on front views.
 */
function buildHairLayerFrames(
  base: RgbaSprite,
  alignedHair: RgbaSprite,
  profile: RigProfile,
  cell: number,
  headDy = 0,
  backFacing = false,
): { bangs: RgbaSprite; back: RgbaSprite; top: RgbaSprite } {
  const bangs = emptyCellFrame(cell);
  const back = emptyCellFrame(cell);
  const top = emptyCellFrame(cell);
  const head = shiftBoxY(boxPixels(profile.headHairSplit.headBox, cell), headDy, cell);
  const crown = shiftBoxY(boxPixels(profile.headHairSplit.crownBox, cell), headDy, cell);
  const bangsBox = shiftBoxY(boxPixels(profile.headHairSplit.bangsBox, cell), headDy, cell);
  const backBox = shiftBoxY(boxPixels(profile.headHairSplit.backBox, cell), headDy, cell);
  const maxHairY = Math.min(head.y1, clampIndex(Math.ceil(profile.neckY * cell) + headDy, cell));
  // Multi-direction rigs seal exposed scalp above the face (or across back views)
  // from the nearest hair pixel; side_chibi_64 keeps its legacy diff-only split.
  const multiDirection = profile.directions.canonical.length > 1;
  const faceTop = Math.max(head.y0, Math.floor((head.y0 + head.y1) / 2));
  const sealEndY = multiDirection ? (backFacing ? maxHairY : Math.min(maxHairY, faceTop)) : head.y0;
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
      if (boxInside(crown, x, y)) {
        copyPixel(top.rgba, p, alignedHair.rgba, p);
      } else if (backFacing) {
        copyPixel(back.rgba, p, alignedHair.rgba, p);
      } else if (baseOpaque) {
        copyPixel(bangs.rgba, p, alignedHair.rgba, p);
      } else if (boxInside(bangsBox, x, y)) {
        copyPixel(bangs.rgba, p, alignedHair.rgba, p);
      } else if (boxInside(backBox, x, y)) {
        copyPixel(back.rgba, p, alignedHair.rgba, p);
      }
    }
  }
  if (multiDirection) {
    for (let y = head.y0; y < sealEndY; y += 1) {
      for (let x = head.x0; x < head.x1; x += 1) {
        const p = (y * cell + x) * 4;
        if (base.rgba[p + 3]! < 128) continue;
        if (!backFacing && alignedHair.rgba[p + 3]! >= 128) continue;
        if (top.rgba[p + 3]! >= 128 || bangs.rgba[p + 3]! >= 128 || back.rgba[p + 3]! >= 128) continue;
        let bestDist = Infinity;
        let bestSrc = -1;
        for (let sy = head.y0; sy < maxHairY; sy += 1) {
          for (let sx = head.x0; sx < head.x1; sx += 1) {
            const q = (sy * cell + sx) * 4;
            if (alignedHair.rgba[q + 3]! < 128) continue;
            const sourceHair = base.rgba[q + 3]! < 128
              || Math.abs(alignedHair.rgba[q]! - base.rgba[q]!)
                + Math.abs(alignedHair.rgba[q + 1]! - base.rgba[q + 1]!)
                + Math.abs(alignedHair.rgba[q + 2]! - base.rgba[q + 2]!) > 24;
            if (!sourceHair) continue;
            const dist = (sx - x) ** 2 + (sy - y) ** 2;
            if (dist < bestDist) {
              bestDist = dist;
              bestSrc = q;
            }
          }
        }
        if (bestSrc < 0) continue;
        if (boxInside(crown, x, y)) {
          copyPixel(top.rgba, p, alignedHair.rgba, bestSrc);
        } else if (backFacing) {
          copyPixel(back.rgba, p, alignedHair.rgba, bestSrc);
        } else {
          copyPixel(bangs.rgba, p, alignedHair.rgba, bestSrc);
        }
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
  fullHead = false,
): RgbaSprite {
  const out = emptyCellFrame(cell);
  const neckCut = Math.min(cell, Math.max(0, Math.ceil(profile.neckY * cell) + headDy));
  const copyStartY = fullHead ? 0 : neckCut;
  for (let y = copyStartY; y < cell; y += 1) {
    for (let x = 0; x < cell; x += 1) {
      const p = (y * cell + x) * 4;
      if (alignedRaw.rgba[p + 3]! < 128) continue;
      copyPixel(out.rgba, p, alignedRaw.rgba, p);
    }
  }
  if (fullHead) {
    closeFullHeadSeam(out, baseFrame, neckCut, cell);
    occludeFullHeadBase(out, baseFrame, neckCut, cell);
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
  return { width, height, transparentIndex, indices: encodeRigIndices(indices, 'rle-b64/1').data, codec: 'rle-b64/1' };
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
function detectStickerStep(img: RgbaSprite, alphaMode = false): { stepX: number; stepY: number } {
  const { width: W, height: H, rgba } = img;
  const gx = new Float64Array(W - 1), gy = new Float64Array(H - 1);
  const ch = alphaMode ? 4 : 3;
  for (let x = 0; x < W - 1; x += 1) {
    let sum = 0;
    for (let y = 0; y < H; y += 1) {
      const i = (y * W + x) * 4;
      sum += Math.abs(rgba[i] - rgba[i + 4]) + Math.abs(rgba[i + 1] - rgba[i + 5]) + Math.abs(rgba[i + 2] - rgba[i + 6])
        + (alphaMode ? Math.abs(rgba[i + 3] - rgba[i + 7]) : 0);
    }
    gx[x] = sum / (H * ch);
  }
  for (let y = 0; y < H - 1; y += 1) {
    let sum = 0;
    for (let x = 0; x < W; x += 1) {
      const i = (y * W + x) * 4;
      const j = i + W * 4;
      sum += Math.abs(rgba[i] - rgba[j]) + Math.abs(rgba[i + 1] - rgba[j + 1]) + Math.abs(rgba[i + 2] - rgba[j + 2])
        + (alphaMode ? Math.abs(rgba[i + 3] - rgba[j + 3]) : 0);
    }
    gy[y] = sum / (W * ch);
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
  const alphaMode = hasTransparentBackground(img);
  const { stepX, stepY } = detectStickerStep(img, alphaMode);
  const gridW = Math.round(img.width / stepX);
  const gridH = Math.round(img.height / stepY);
  let nativeFull: RgbaSprite;
  let leak_pct: number;
  if (alphaMode) {
    const sampled = sampleVirtualGridRgba(img, gridW, gridH);
    nativeFull = sampled.image;
    leak_pct = sampled.leak_pct;
  } else {
    const sampled = sampleVirtualGrid(img, gridW, gridH);
    nativeFull = { width: sampled.grid.width, height: sampled.grid.height, rgba: removeMagentaAndDefringe(sampled.grid) };
    leak_pct = sampled.leak_pct;
  }
  const native = trimRgba(nativeFull);
  if (!native) throw new Error(alphaMode ? 'gear sticker is empty after alpha sampling' : 'gear sticker is empty after chroma key');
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

/** Faces sit in the lower half of the head box; keeps topdown heads with low crowns in range. */
function faceRegionTopY(head: HeadBoxPixels): number {
  return Math.max(head.y0, Math.floor((head.y0 + head.y1) / 2));
}

/**
 * Screen-space head-top baseline used to turn each frame's head_top.y into a headDy
 * offset. Profiles with screen-space headY keep the 2D identity; world-space headY
 * (topdown mannequin anatomy) can project above the cell, so use the pitch-projected top.
 */
function referenceHeadTopY(profile: RigProfile): number {
  const sideIdentity = Math.round(profile.footY - profile.body.headY - profile.body.headRy);
  if (sideIdentity >= 0 && sideIdentity < profile.cell) return sideIdentity;
  const pitchCos = Math.sqrt(Math.max(0, 1 - profile.perspective.pitchSin * profile.perspective.pitchSin));
  return Math.round(profile.footY - profile.body.headY * pitchCos - profile.body.headRy);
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

const BACK_VIEW_Z_ORDER: readonly RigLayerKey[] = ['base_body', 'outfit', 'hair_back', 'hair_top', 'back', 'front', 'outline'];

/** Derives sockets from an extracted frame silhouette for topdown4 actions without keyframes. */
function deriveSilhouetteSockets(
  frame: RgbaSprite,
  profile: RigProfile,
  cell: number,
  direction: string,
  actionId: string,
  frameIndex: number,
): FrameSockets {
  const head = headBoxPixels(profile.headHairSplit.headBox, cell);
  let minX = cell, maxX = -1, minY = cell;
  for (let y = head.y0; y <= head.y1; y += 1) {
    for (let x = head.x0; x <= head.x1; x += 1) {
      if (frame.rgba[(y * cell + x) * 4 + 3]! < 128) continue;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y;
    }
  }
  const headTop = maxX < 0
    ? { x: Math.round((head.x0 + head.x1) / 2), y: head.y0 }
    : { x: Math.round((minX + maxX) / 2), y: minY };
  const neckCut = Math.max(0, Math.min(cell - 1, Math.ceil(profile.neckY * cell)));
  const hipScreenY = Math.min(cell - 1, Math.max(neckCut, Math.round(profile.footY - profile.body.hipY)));
  let torsoCount = 0, torsoSumX = 0, torsoSumY = 0;
  for (let y = neckCut; y <= hipScreenY; y += 1) {
    for (let x = 0; x < cell; x += 1) {
      if (frame.rgba[(y * cell + x) * 4 + 3]! < 128) continue;
      torsoCount += 1;
      torsoSumX += x;
      torsoSumY += y;
    }
  }
  const back = torsoCount > 0
    ? { x: Math.round(torsoSumX / torsoCount), y: Math.round(torsoSumY / torsoCount) }
    : { x: Math.round(cell / 2), y: Math.round((neckCut + hipScreenY) / 2) };
  const cx = cell / 2;
  const shoulderY = profile.footY - profile.body.shY;
  const armY = Math.round(shoulderY + profile.ikParams.upperArm + profile.ikParams.foreArm - profile.ikParams.handR * 0.5);
  const lateral = profile.body.shX + profile.ikParams.armRa * 0.5;
  let handRx: number;
  let handLx: number;
  if (direction === 'S') {
    handRx = cx - lateral; handLx = cx + lateral;
  } else if (direction === 'N') {
    handRx = cx + lateral; handLx = cx - lateral;
  } else if (direction === 'W') {
    handRx = cx - profile.body.shX * 0.5; handLx = cx + profile.body.shX * 0.5;
  } else {
    handRx = cx + profile.body.shX * 0.5; handLx = cx - profile.body.shX * 0.5;
  }
  const headOffset = profile.sockets.head_top?.offset ?? {};
  const pose = (id: SocketId, x: number, y: number): SocketPose | undefined => {
    const def = profile.sockets[id];
    return def === undefined ? undefined : {
      x: x,
      y: y,
      z: def.zBias,
      angleDeg: 0,
      layer: def.layer,
    };
  };
  const backSocket = pose('back', back.x, back.y);
  const built: Partial<Record<SocketId, SocketPose>> = {};
  const handR = pose('hand_R', Math.round(handRx), Math.round(armY));
  if (handR !== undefined) built.hand_R = handR;
  const handL = pose('hand_L', Math.round(handLx), Math.round(armY));
  if (handL !== undefined) built.hand_L = handL;
  const headTopPose = pose('head_top', Math.round(headTop.x + (headOffset.x ?? 0)), Math.round(headTop.y + (headOffset.y ?? 0)));
  if (headTopPose !== undefined) built.head_top = headTopPose;
  if (backSocket !== undefined) {
    built.back = backSocket;
    if (profile.sockets.weapon_float !== undefined) {
      built.weapon_float = resolveWeaponFloatSocket(profile, actionId, frameIndex, backSocket, 'silhouette');
    }
  }
  return { frame: 0, sockets: built };
}

interface ActionRuntime {
  id: string;
  key: string;
  direction?: string;
  multiDir: boolean;
  socketsDerived: boolean;
  frameDurationMs: number;
  loop: boolean;
  weaponSocket: ActionWeaponSocket;
  taxonomy?: ActionTaxonomySpec;
  preserveAirLift?: boolean;
  baseStrip: RgbaSprite;
  baseFrames: RgbaSprite[];
  hairAlignedFrames: RgbaSprite[];
  hairLayerFrames: Array<{ bangs: RgbaSprite; back: RgbaSprite; top: RgbaSprite }>;
  frameHeadDys: number[];
  priorIds: Uint8Array[];
  rawPartIds?: Uint8Array[];
  outfitFrames: Record<string, RgbaSprite[]>;
  outfitShifts: Record<string, Array<{ dx: number; dy: number }>>;
  hairShifts: Array<{ dx: number; dy: number }>;
  sockets: FrameSockets[];
  telemetry: RigTelemetry['extraction'][string];
}

function stitchedFloatingFootAlert(footYs: Array<number | null>, cardFrameCounts: readonly number[]): boolean {
  if (footYs.some((v) => v === null)) return true;
  const ys = footYs as number[];
  if (ys.length === 0) return false;
  let cursor = 0;
  for (let i = 0; i < cardFrameCounts.length - 1; i += 1) {
    cursor += cardFrameCounts[i]!;
    if (cursor > 0 && cursor < ys.length && Math.abs(ys[cursor]! - ys[cursor - 1]!) > FLOATING_FOOT_TOLERANCE_PX) {
      return true;
    }
  }
  return ys[0]! - ys[ys.length - 1]! < -FLOATING_FOOT_TOLERANCE_PX;
}

/** Extracts one raw card per path and sequentially stitches card strips (1x2 / 1x4) into one strip. */
async function extractAndStitchCards(
  paths: readonly string[],
  cell: number,
  options: { archetype: Archetype; layout: '1x2' | '1x4' | 'auto'; autoPitch: boolean; preserveAirLift?: boolean },
  label: string,
): Promise<{ strip: RgbaSprite; telemetry: ExtractTelemetry }> {
  if (paths.length === 0) throw new Error(`${label} is missing raw sheet path`);
  const cards: Array<{ path: string; strip: RgbaSprite; frames: number; telemetry: ExtractTelemetry }> = [];
  for (const path of paths) {
    const raw = decodePng(await readFile(path), { maxDimension: 8192 });
    const { strip, ...telemetry } = extractNb3(raw, options);
    const frames = strip.width / cell;
    if (!Number.isInteger(frames) || frames < 1 || strip.height !== cell) {
      throw new Error(`${label} card ${path} (${strip.width}x${strip.height}) does not match ${cell}px cell strip`);
    }
    cards.push({ path, strip, frames, telemetry });
  }
  const frames = cards[0]!.frames;
  for (const card of cards) {
    if (card.frames !== frames) {
      throw new Error(`${label} card frame count mismatch: ${card.path} has ${card.frames} frames but ${cards[0]!.path} has ${frames}`);
    }
  }
  if (cards.length === 1) return { strip: cards[0]!.strip, telemetry: cards[0]!.telemetry };
  const width = cards.reduce((sum, card) => sum + card.strip.width, 0);
  const rgba = new Uint8Array(width * cell * 4);
  let cursor = 0;
  for (const card of cards) {
    const rowBytes = card.strip.width * 4;
    for (let y = 0; y < cell; y += 1) {
      rgba.set(card.strip.rgba.subarray(y * rowBytes, (y + 1) * rowBytes), (y * width + cursor) * 4);
    }
    cursor += card.strip.width;
  }
  const meanScore = (key: 'leak_pct' | 'var_score'): number => {
    const total = cards.reduce((sum, card) => sum + card.telemetry[key], 0);
    return Math.round((total / cards.length) * 100) / 100;
  };
  const stitchedFrames = cards.flatMap((card, cardIndex) =>
    card.telemetry.frames.map((frame, index) => ({ ...frame, frame: cardIndex * frames + index + 1 })));
  return {
    strip: { width, height: cell, rgba },
    telemetry: {
      ...cards[0]!.telemetry,
      leak_pct: meanScore('leak_pct'),
      var_score: meanScore('var_score'),
      floatingFootAlert: cards.some((card) => card.telemetry.floatingFootAlert) || stitchedFloatingFootAlert(stitchedFrames.map((f) => f.footY ?? null), cards.map((card) => card.frames)),
      backgroundMode: cards.every((card) => card.telemetry.backgroundMode === 'alpha') ? 'alpha' : 'magenta',
      lowPitchAlert: cards.some((card) => card.telemetry.lowPitchAlert),
      frames: stitchedFrames,
    },
  };
}

/** Full-frame copy for complete skins and quadrupeds; zero dilation or neckY clipping. */
function copyCompleteOutfitFrame(frame: RgbaSprite, cell: number): RgbaSprite {
  const out = emptyCellFrame(cell);
  for (let p = 0; p < cell * cell; p += 1) {
    const s = p * 4;
    if (frame.rgba[s + 3]! < 128) continue;
    copyPixel(out.rgba, s, frame.rgba, s);
  }
  return out;
}

const copyQuadOutfitFrame = copyCompleteOutfitFrame;

/** Extracts one outfit's raw strip for an action/direction and validates dimensions against the base strip. */
async function extractOutfitRawStrip(
  outfit: RawOutfitInput,
  entry: ActionRuntime,
  profile: RigProfile,
  archetype: Archetype,
  cell: number,
  autoPitch: boolean,
  isQuad: boolean,
): Promise<RgbaSprite> {
  const rawPathValue = entry.multiDir
    ? outfit.directionRawPaths?.[entry.id]?.[entry.direction!]
    : outfit.rawPaths?.[entry.id];
  if (!rawPathValue || (Array.isArray(rawPathValue) && rawPathValue.length === 0)) {
    throw new Error(`outfit ${outfit.id} is missing raw sheet for action ${entry.key}`);
  }
  const layout = entry.multiDir || isQuad ? profile.virtualGrid.layout : '1x4';
  const isMultiCardLayout = layout === '1x4' || layout === '1x2';
  const useAutoLayout = entry.multiDir && layout === '1x4' && !Array.isArray(rawPathValue) && archetype in ARCH_GRID_2X4;
  const extractedStrip = entry.multiDir && isMultiCardLayout && Array.isArray(rawPathValue)
    ? (await extractAndStitchCards(rawPathValue, cell, { archetype, layout: archetype === 'heroic_256' ? 'auto' : '1x4', autoPitch, preserveAirLift: entry.preserveAirLift }, `outfit ${outfit.id} action ${entry.key}`)).strip
    : extractNb3(decodePng(await readFile(rawPathValue as string), { maxDimension: 8192 }), { archetype, layout: useAutoLayout ? 'auto' : layout, autoPitch, preserveAirLift: entry.preserveAirLift }).strip;
  if (extractedStrip.width !== entry.baseStrip.width || extractedStrip.height !== cell) {
    const rawLabel = Array.isArray(rawPathValue) ? rawPathValue.join(', ') : rawPathValue;
    throw new Error(`outfit ${outfit.id} action ${entry.key} raw sheet ${rawLabel} (${extractedStrip.width}x${extractedStrip.height}) does not match base strip (${entry.baseStrip.width}x${cell})`);
  }
  return extractedStrip;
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
  const archetype: Archetype = PROFILE_ARCHETYPE[profile.id] ?? profile.id as Archetype;
  const autoPitch = profile.perspective.kind === 'side2';
  const isQuad = profile.perspective.kind === 'quad_iso8';
  if (
    input.baseComposition !== undefined
    && input.baseComposition !== 'complete'
    && input.baseComposition !== 'layered'
  ) {
    throw new Error(`baseComposition must be "complete" or "layered" (got ${String(input.baseComposition)})`);
  }
  const maxPaletteColors = maxPaletteColorsForProfile(profile.id);
  const omitHairLayers = input.omitHairLayers ?? (input.baseComposition === 'complete');
  const basePaletteColors = input.baseComposition === 'complete' ? maxPaletteColors : 16;
  const outfitsInput = input.outfits ?? [];
  const seenOutfitIds = new Set<string>();
  for (const outfit of outfitsInput) {
    if (seenOutfitIds.has(outfit.id)) {
      throw new Error(`duplicate outfit id "${outfit.id}"`);
    }
    seenOutfitIds.add(outfit.id);
    if (
      outfit.composition !== undefined
      && outfit.composition !== 'complete'
      && outfit.composition !== 'layered'
    ) {
      throw new Error(`outfit "${outfit.id}" composition must be "complete" or "layered" (got ${String(outfit.composition)})`);
    }
    if (
      outfit.paletteColors !== undefined
      && (
        typeof outfit.paletteColors !== 'number'
        || !Number.isFinite(outfit.paletteColors)
        || !Number.isInteger(outfit.paletteColors)
        || outfit.paletteColors < 8
        || outfit.paletteColors > maxPaletteColors
      )
    ) {
      throw new Error(`outfit "${outfit.id}" paletteColors must be an integer between 8 and ${maxPaletteColors} (got ${String(outfit.paletteColors)})`);
    }
  }
  if (input.socketReferenceOutfitId !== undefined) {
    const matched = outfitsInput.some((outfit) => outfit.id === input.socketReferenceOutfitId);
    if (!matched) {
      throw new Error(`socketReferenceOutfitId "${input.socketReferenceOutfitId}" does not match any outfit in input.outfits`);
    }
  }
  const socketRefOutfitId = input.socketReferenceOutfitId
    ?? outfitsInput.find((outfit) => (outfit.composition ?? 'layered') === 'complete')?.id;
  const runtime: ActionRuntime[] = [];
  const canonicalDirections = profile.directions.canonical;

  for (const action of input.actions) {
    const isMulti = action.directions !== undefined;
    const directionInputs: Array<{
      direction?: string;
      rawPath?: string;
      baseRawPath?: string;
      rawPaths?: readonly string[];
      baseRawPaths?: readonly string[];
      keyframes?: ActionSpec;
      key: string;
    }> = [];
    if (isMulti) {
      for (const key of Object.keys(action.directions!)) {
        if (!canonicalDirections.includes(key)) {
          throw new Error(`action "${action.id}" direction "${key}" is not canonical (expected ${canonicalDirections.join('/')})`);
        }
      }
      for (const direction of canonicalDirections) {
        const directionInput = action.directions![direction];
        if (!directionInput) throw new Error(`action "${action.id}" is missing canonical direction "${direction}"`);
        directionInputs.push({
          direction,
          rawPath: directionInput.rawPath,
          baseRawPath: directionInput.baseRawPath,
          ...(directionInput.rawPaths === undefined ? {} : { rawPaths: directionInput.rawPaths }),
          ...(directionInput.baseRawPaths === undefined ? {} : { baseRawPaths: directionInput.baseRawPaths }),
          ...(directionInput.keyframes === undefined ? {} : { keyframes: directionInput.keyframes }),
          key: `${action.id}:${direction}`,
        });
      }
    } else {
      if (!isQuad && !omitHairLayers && !action.rawPath) throw new Error(`action "${action.id}" is missing rawPath`);
      if (!action.baseRawPath) throw new Error(`action "${action.id}" is missing baseRawPath`);
      if (!action.keyframes) throw new Error(`action "${action.id}" requires keyframes when directions is absent`);
      directionInputs.push({
        ...(action.rawPath === undefined ? {} : { rawPath: action.rawPath }),
        baseRawPath: action.baseRawPath,
        keyframes: action.keyframes,
        key: action.id,
      });
    }
    const firstKeyframes = action.keyframes ?? directionInputs.map((entry) => entry.keyframes).find((kf) => kf !== undefined);
    const frameDurationMs = action.frameDurationMs ?? firstKeyframes?.frameDurationMs ?? 150;
    const loop = action.loop ?? firstKeyframes?.loop ?? true;
    const weaponSocket: ActionWeaponSocket = action.weaponSocket ?? firstKeyframes?.weaponSocket
      ?? (action.id.startsWith('attack') || action.id.startsWith('cast') ? 'hand_R' : 'weapon_float');
    const taxonomy = firstKeyframes?.taxonomy;
    const layout = isMulti || isQuad ? profile.virtualGrid.layout : '1x4';
    const isMultiCardLayout = layout === '1x4' || layout === '1x2';
    const firstBaseRawPaths = directionInputs[0]?.baseRawPaths;
    let expectedFrameCount: number | undefined = isMulti
      ? layout === '1x4' && firstBaseRawPaths !== undefined
        ? firstBaseRawPaths.length * 4
        : layout === '1x2' && firstBaseRawPaths !== undefined
          ? undefined
          : layout === '2x4'
            ? 8
            : (firstBaseRawPaths === undefined && archetype in ARCH_GRID_2X4 ? undefined : 4)
      : isQuad ? 8 : directionInputs[0]!.keyframes!.frames.length;

    for (const directionInput of directionInputs) {
      const keyframes = directionInput.keyframes;
      const preserveAirLift = action.preserveAirLift ?? keyframes?.preserveAirLift;
      const extractOptions = { archetype, layout: layout as '1x2' | '1x4' | '2x4', autoPitch, preserveAirLift };
      const basePathLabel = `base strip ${action.id}${directionInput.direction === undefined ? '' : ` direction ${directionInput.direction}`}`;
      let baseStrip: RgbaSprite;
      let extractedBase: ExtractTelemetry;
      if (isMulti && isMultiCardLayout && directionInput.baseRawPaths !== undefined) {
        const stitched = await extractAndStitchCards(directionInput.baseRawPaths, cell, { ...extractOptions, layout: archetype === 'heroic_256' ? 'auto' : '1x4' }, basePathLabel);
        baseStrip = stitched.strip;
        extractedBase = stitched.telemetry;
        const stitchedFrameCount = baseStrip.width / cell;
        if (expectedFrameCount !== undefined && stitchedFrameCount !== expectedFrameCount) {
          throw new Error(`action "${action.id}" direction "${directionInput.direction}" base cards have ${stitchedFrameCount} frames, expected ${expectedFrameCount}`);
        }
        expectedFrameCount ??= stitchedFrameCount;
      } else {
        const baseRawPath = directionInput.baseRawPath;
        if (!baseRawPath) throw new Error(`action "${action.id}"${directionInput.direction === undefined ? '' : ` direction ${directionInput.direction}`} is missing baseRawPath`);
        const baseRaw = decodePng(await readFile(baseRawPath), { maxDimension: 8192 });
        const useAutoLayout = isMulti && layout === '1x4' && directionInput.baseRawPaths === undefined && archetype in ARCH_GRID_2X4;
        const extracted = extractNb3(baseRaw, useAutoLayout ? { ...extractOptions, layout: 'auto' } : extractOptions);
        const { strip, ...telemetry } = extracted;
        extractedBase = telemetry;
        baseStrip = strip;
        if (expectedFrameCount === undefined) {
          const detectedFrameCount = baseStrip.width / cell;
          if (!Number.isInteger(detectedFrameCount) || detectedFrameCount < 1 || baseStrip.height !== cell) {
            throw new Error(`base strip ${baseRawPath} (${baseStrip.width}x${baseStrip.height}) does not match whole ${cell}px frames`);
          }
          expectedFrameCount = detectedFrameCount;
        }
        if (baseStrip.width !== cell * expectedFrameCount || baseStrip.height !== cell) {
          throw new Error(`base strip ${baseRawPath} (${baseStrip.width}x${baseStrip.height}) does not match ${expectedFrameCount}x${cell}`);
        }
      }
      const frameCount = baseStrip.width / cell;
      const baseFrames = Array.from({ length: frameCount }, (_, f) => sliceFrameFromStrip(baseStrip, cell, f));
      if (isMulti && keyframes !== undefined && keyframes.frames.length !== frameCount) {
        throw new Error(`action "${action.id}" direction "${directionInput.direction}" keyframes (${keyframes.frames.length}) do not match ${layout} frame count ${frameCount}`);
      }

      let hairShifts: Array<{ dx: number; dy: number }>;
      let hairAlignedFrames: RgbaSprite[];
      if (omitHairLayers) {
        hairShifts = baseFrames.map(() => ({ dx: 0, dy: 0 }));
        hairAlignedFrames = [];
      } else if (isQuad) {
        const hairPaths = directionInput.rawPaths ?? (directionInput.rawPath === undefined ? [] : [directionInput.rawPath]);
        if (hairPaths.length > 0) {
          const basePaths = directionInput.baseRawPaths ?? (directionInput.baseRawPath === undefined ? [] : [directionInput.baseRawPath]);
          if (hairPaths.length !== basePaths.length || hairPaths.some((path, index) => path !== basePaths[index])) {
            throw new Error(`quad_iso8 action "${action.id}" hair paths must be omitted or equal base paths`);
          }
        }
        hairShifts = baseFrames.map(() => ({ dx: 0, dy: 0 }));
        hairAlignedFrames = [];
      } else {
        const hairStripLabel = `hair strip ${action.id}${directionInput.direction === undefined ? '' : ` direction ${directionInput.direction}`}`;
        let extractedHair: RgbaSprite;
        if (isMulti && isMultiCardLayout && directionInput.rawPaths !== undefined) {
          const stitched = await extractAndStitchCards(directionInput.rawPaths, cell, { ...extractOptions, layout: archetype === 'heroic_256' ? 'auto' : '1x4' }, hairStripLabel);
          extractedHair = stitched.strip;
        } else {
          const hairRawPath = directionInput.rawPath;
          if (!hairRawPath) throw new Error(`action "${action.id}"${directionInput.direction === undefined ? '' : ` direction ${directionInput.direction}`} is missing rawPath`);
          const hairRaw = decodePng(await readFile(hairRawPath), { maxDimension: 8192 });
          const useAutoLayout = isMulti && layout === '1x4' && directionInput.rawPaths === undefined && directionInput.baseRawPaths === undefined && archetype in ARCH_GRID_2X4;
          extractedHair = extractNb3(hairRaw, useAutoLayout ? { ...extractOptions, layout: 'auto' } : extractOptions).strip;
        }
        if (extractedHair.width !== baseStrip.width || extractedHair.height !== cell) {
          throw new Error(`${hairStripLabel} (${extractedHair.width}x${extractedHair.height}) does not match base strip (${baseStrip.width}x${cell})`);
        }
        hairShifts = [];
        hairAlignedFrames = [];
        for (let f = 0; f < baseFrames.length; f += 1) {
          const moving = sliceFrameFromStrip(extractedHair, cell, f);
          const shift = usesFaceAlignment(directionInput.direction, baseFrames[f]!, profile, cell)
            ? alignFrameToReference(baseFrames[f]!, moving, profile, cell)
            : alignFrameContourToReference(
                baseFrames[f]!,
                moving,
                profile,
                cell,
                4,
                profile.directions.canonical.length > 1,
                isBackFacingDirection(directionInput.direction),
              );
          hairShifts.push(shift);
          hairAlignedFrames.push(sampleShiftedFrame(moving, shift.dx, shift.dy, cell));
        }
      }

      const sockets: FrameSockets[] = [];
      const priorIds: Uint8Array[] = [];
      let rawPartIds: Uint8Array[] | undefined;
      const socketsDerived = keyframes === undefined || isQuad;
      if (keyframes !== undefined && !isQuad) {
        rawPartIds = [];
        keyframes.frames.forEach((kf, f) => {
          const emitted = renderSide2Frame(kf, profile, f, action.id);
          sockets.push({ frame: f + 1, sockets: emitted.sockets });
          rawPartIds!.push(emitted.partIds);
          priorIds.push(alignPriorMask(emitted.partIds, baseFrames[f]!.rgba, cell));
        });
      } else {
        for (let f = 0; f < frameCount; f += 1) {
          if (socketRefOutfitId === undefined) {
            const derived = deriveSilhouetteSockets(baseFrames[f]!, profile, cell, directionInput.direction ?? '', action.id, f);
            sockets.push({ ...derived, frame: f + 1 });
          } else {
            // Overwritten below once the socket reference outfit is extracted.
            sockets.push({ frame: f + 1, sockets: {} });
          }
          priorIds.push(new Uint8Array(cell * cell));
        }
      }

      runtime.push({
        id: action.id,
        key: directionInput.key,
        ...(directionInput.direction === undefined ? {} : { direction: directionInput.direction }),
        multiDir: isMulti,
        socketsDerived,
        frameDurationMs,
        loop,
        weaponSocket,
        ...(taxonomy === undefined ? {} : { taxonomy }),
        preserveAirLift,
        baseStrip,
        baseFrames,
        hairAlignedFrames,
        hairLayerFrames: [],
        frameHeadDys: [],
        priorIds,
        ...(rawPartIds === undefined ? {} : { rawPartIds }),
        outfitFrames: {},
        outfitShifts: {},
        hairShifts,
        sockets,
        telemetry: {
          leak_pct: extractedBase.leak_pct,
          var_score: extractedBase.var_score,
          floatingFootAlert: extractedBase.floatingFootAlert,
          backgroundMode: extractedBase.backgroundMode,
          lowPitchAlert: extractedBase.lowPitchAlert,
          ...(extractedBase.nativePitch ? { nativePitch: extractedBase.nativePitch } : {}),
          frames: extractedBase.frames,
        },
      });
    }
  }
  if (runtime.length === 0) throw new Error('at least one action is required');

  const lockedGroups = new Map<string, ActionRuntime[]>();
  for (const entry of runtime) {
    if (entry.socketsDerived) continue;
    const groupKey = entry.multiDir ? (entry.direction ?? '') : '';
    const group = lockedGroups.get(groupKey) ?? [];
    group.push(entry);
    lockedGroups.set(groupKey, group);
  }
  for (const group of lockedGroups.values()) {
    lockHeadTopSockets(group.map((entry) => ({ strip: entry.baseStrip, sockets: entry.sockets })), profile, cell);
  }

  const outfitCatalog: Record<string, SerializedOutfitInfo> = {};
  for (const outfit of outfitsInput) {
    const composition = outfit.composition ?? 'layered';
    const coverage = outfit.coverage ?? 'body';
    const defaultHeadOcclude = coverage === 'full_head' ? 'full' : 'none';
    const defaultSuppressesHeadgear = coverage === 'full_head';
    const info: SerializedOutfitInfo = { id: outfit.id, label: outfit.label };
    if (composition !== 'layered') info.composition = composition;
    if (coverage !== 'body') info.coverage = coverage;
    if (outfit.headOcclude !== undefined && outfit.headOcclude !== defaultHeadOcclude) info.headOcclude = outfit.headOcclude;
    if (outfit.suppressesHeadgear !== undefined && outfit.suppressesHeadgear !== defaultSuppressesHeadgear) info.suppressesHeadgear = outfit.suppressesHeadgear;
    outfitCatalog[outfit.id] = info;
  }

  // Extract complete outfits (and cache raw strip for a layered socketReferenceOutfitId) before socket derivation.
  const preExtractedOutfitStrips = new Map<string, Map<string, RgbaSprite>>();
  for (const outfit of outfitsInput) {
    const isComplete = (outfit.composition ?? 'layered') === 'complete';
    if (!isComplete && outfit.id !== socketRefOutfitId) continue;
    for (const entry of runtime) {
      const extractedStrip = await extractOutfitRawStrip(outfit, entry, profile, archetype, cell, autoPitch, isQuad);
      if (isComplete) {
        const shifts: Array<{ dx: number; dy: number }> = [];
        const frames: RgbaSprite[] = [];
        for (let f = 0; f < entry.baseFrames.length; f += 1) {
          shifts.push({ dx: 0, dy: 0 });
          frames.push(copyCompleteOutfitFrame(sliceFrameFromStrip(extractedStrip, cell, f), cell));
        }
        entry.outfitFrames[outfit.id] = frames;
        entry.outfitShifts[outfit.id] = shifts;
      } else {
        let stripsForOutfit = preExtractedOutfitStrips.get(outfit.id);
        if (stripsForOutfit === undefined) {
          stripsForOutfit = new Map<string, RgbaSprite>();
          preExtractedOutfitStrips.set(outfit.id, stripsForOutfit);
        }
        stripsForOutfit.set(entry.key, extractedStrip);
      }
    }
  }

  // Derive silhouette sockets from the socket reference outfit (when present) before computing frameHeadDys.
  if (socketRefOutfitId !== undefined) {
    for (const entry of runtime) {
      if (!entry.socketsDerived) continue;
      const refOutfitFrames = entry.outfitFrames[socketRefOutfitId];
      const cachedStrip = preExtractedOutfitStrips.get(socketRefOutfitId)?.get(entry.key);
      if (refOutfitFrames && refOutfitFrames.length === entry.baseFrames.length) {
        for (let f = 0; f < entry.baseFrames.length; f += 1) {
          const derived = deriveSilhouetteSockets(refOutfitFrames[f]!, profile, cell, entry.direction ?? '', entry.id, f);
          entry.sockets[f] = { ...derived, frame: f + 1 };
        }
      } else if (cachedStrip) {
        for (let f = 0; f < entry.baseFrames.length; f += 1) {
          const refFrame = sliceFrameFromStrip(cachedStrip, cell, f);
          const derived = deriveSilhouetteSockets(refFrame, profile, cell, entry.direction ?? '', entry.id, f);
          entry.sockets[f] = { ...derived, frame: f + 1 };
        }
      }
    }
  }

  // Per-frame head tracking: hair/outfit splits follow each frame's locked head_top.y
  // so airborne/crouched frames keep the collar and chin on the correct side of neckY.
  const refHeadTopY = referenceHeadTopY(profile);
  for (const entry of runtime) {
    entry.frameHeadDys = entry.sockets.map((frame) => {
      const headTop = frame.sockets.head_top;
      return headTop ? Math.round(headTop.y - refHeadTopY) : 0;
    });
    if (omitHairLayers) {
      entry.hairLayerFrames = [];
    } else {
      entry.hairLayerFrames = isQuad
        ? entry.baseFrames.map(() => ({ bangs: emptyCellFrame(cell), back: emptyCellFrame(cell), top: emptyCellFrame(cell) }))
        : entry.baseFrames.map((baseFrame, f) =>
            buildHairLayerFrames(baseFrame, entry.hairAlignedFrames[f]!, profile, cell, entry.frameHeadDys[f]!, isBackFacingDirection(entry.direction)));
    }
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
    colors: basePaletteColors,
    iterations: 6,
    partIdMask: { ids: combinedBasePrior, width: totalBaseWidth, height: cell },
  });
  const baseMeta = paletteMeta(quantizedBase);

  // --- Z1/Z4/Z5 hair quantization (independent palette/LUT, diff-derived pixels) ---
  let quantizedHair: IndexedImage | null = null;
  let hairMeta: ReturnType<typeof paletteMeta> | null = null;
  if (!omitHairLayers) {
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
    quantizedHair = quantizeToIndexed(combinedHair, totalBaseWidth, cell, {
      colors: 12,
      iterations: 6,
      partIdMask: { ids: combinedHairPrior, width: totalBaseWidth, height: cell, layers: ['bg', 'hair'], map: { hair: 'hair' } },
    });
    hairMeta = paletteMeta(quantizedHair);
  }

  // --- Legacy layered Z3 outfit layers (independent native palette/LUT, strictly transparent above neckY) ---
  for (const outfit of outfitsInput) {
    if ((outfit.composition ?? 'layered') === 'complete') continue;
    const coverage = outfit.coverage ?? 'body';
    const fullHead = coverage === 'full_head';
    for (const entry of runtime) {
      const extractedStrip = preExtractedOutfitStrips.get(outfit.id)?.get(entry.key)
        ?? await extractOutfitRawStrip(outfit, entry, profile, archetype, cell, autoPitch, isQuad);
      const shifts: Array<{ dx: number; dy: number }> = [];
      const frames: RgbaSprite[] = [];
      for (let f = 0; f < entry.baseFrames.length; f += 1) {
        const moving = sliceFrameFromStrip(extractedStrip, cell, f);
        if (isQuad) {
          shifts.push({ dx: 0, dy: 0 });
          frames.push(copyQuadOutfitFrame(moving, cell));
        } else if (fullHead) {
          shifts.push({ dx: 0, dy: 0 });
          frames.push(buildOutfitLayerFrame(
            moving,
            entry.baseFrames[f]!,
            profile,
            cell,
            entry.frameHeadDys[f]!,
            true,
          ));
        } else {
          const shift = usesFaceAlignment(entry.direction, entry.baseFrames[f]!, profile, cell)
            ? alignFrameToReference(entry.baseFrames[f]!, moving, profile, cell)
            : alignFrameContourToReference(entry.baseFrames[f]!, moving, profile, cell);
          shifts.push(shift);
          frames.push(buildOutfitLayerFrame(
            sampleShiftedFrame(moving, shift.dx, shift.dy, cell),
            entry.baseFrames[f]!,
            profile,
            cell,
            entry.frameHeadDys[f]!,
          ));
        }
      }
      entry.outfitFrames[outfit.id] = frames;
      entry.outfitShifts[outfit.id] = shifts;
    }
  }

  const layerAlign: NonNullable<RigTelemetry['layerAlign']> = { hair: {}, outfits: {} };
  for (const entry of runtime) layerAlign.hair[entry.key] = entry.hairShifts.map((s) => ({ dx: s.dx, dy: s.dy }));
  const gearTelemetry: RigTelemetry['gear'] = {};

  const quantizedOutfits: Record<string, {
    meta: { palette: Rgb[]; groups: SemanticGroup[]; luts: PaletteLutSet };
    perAction: Record<string, SerializedLayerSet>;
  }> = {};
  for (const outfit of outfitsInput) {
    const isComplete = (outfit.composition ?? 'layered') === 'complete';
    const combinedOutfit = new Uint8Array(totalBaseWidth * cell * 4);
    const combinedOutfitPrior = new Uint8Array(totalBaseWidth * cell);
    let cursor = 0;
    for (const entry of runtime) {
      const frames = entry.outfitFrames[outfit.id] ?? [];
      for (let f = 0; f < frames.length; f += 1) {
        const frame = frames[f]!;
        const alignedPrior = isComplete && entry.rawPartIds?.[f]
          ? alignPriorMask(entry.rawPartIds[f]!, frame.rgba, cell)
          : undefined;
        for (let y = 0; y < cell; y += 1) {
          for (let x = 0; x < cell; x += 1) {
            const s = (y * cell + x) * 4;
            if (frame.rgba[s + 3]! < 128) continue;
            const idx = y * totalBaseWidth + cursor + f * cell + x;
            combinedOutfit.set(frame.rgba.subarray(s, s + 4), idx * 4);
            if (isComplete) {
              if (alignedPrior !== undefined) {
                combinedOutfitPrior[idx] = alignedPrior[y * cell + x]!;
              }
            } else {
              combinedOutfitPrior[idx] = combinedBasePrior[idx]!;
            }
          }
        }
      }
      cursor += entry.baseStrip.width;
    }
    const quantizedOutfit = quantizeToIndexed(combinedOutfit, totalBaseWidth, cell, {
      colors: outfit.paletteColors ?? (isComplete ? maxPaletteColors : 16),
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
      perAction[entry.key] = { transparentIndex: quantizedOutfit.transparentIndex, ...meta, frames };
      actionCursor += entry.baseStrip.width;
    }
    quantizedOutfits[outfit.id] = { meta, perAction };
  }
  for (const entry of runtime) {
    for (const outfit of outfitsInput) {
      const shifts = entry.outfitShifts[outfit.id] ?? [];
      layerAlign.outfits[outfit.id] ??= {};
      layerAlign.outfits[outfit.id]![entry.key] = shifts.map((s) => ({ dx: s.dx, dy: s.dy }));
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
    const hairLayers: SerializedHairLayers | undefined = quantizedHair && hairMeta
      ? {
          transparentIndex: quantizedHair.transparentIndex,
          ...hairMeta,
          frames: entry.hairLayerFrames.map((layers, f) => {
            const toLayer = (rgba: Uint8Array): SerializedIndexedLayer => {
              const indices = new Uint8Array(cell * cell).fill(quantizedHair!.transparentIndex);
              for (let y = 0; y < cell; y += 1) {
                for (let x = 0; x < cell; x += 1) {
                  const p = y * cell + x;
                  if (rgba[p * 4 + 3]! < 128) continue;
                  indices[p] = quantizedHair!.indices[y * totalBaseWidth + actionCursor + f * cell + x]!;
                }
              }
              return makeIndexedLayer(indices, cell, cell, quantizedHair!.transparentIndex);
            };
            return {
              frame: f + 1,
              hair_bangs: toLayer(layers.bangs.rgba),
              hair_back: toLayer(layers.back.rgba),
              hair_top: toLayer(layers.top.rgba),
            };
          }),
        }
      : undefined;
    const outfits: Record<string, SerializedLayerSet> = {};
    for (const outfit of outfitsInput) {
      const set = quantizedOutfits[outfit.id]?.perAction[entry.key];
      if (set) outfits[outfit.id] = set;
    }
    if (entry.multiDir) {
      const directionView: SerializedActionDirection = {
        strip,
        ...(hairLayers === undefined ? {} : { hairLayers }),
        ...(Object.keys(outfits).length > 0 ? { outfits } : {}),
        sockets: entry.sockets,
        ...(isBackFacingDirection(entry.direction) ? { zOrder: BACK_VIEW_Z_ORDER } : {}),
      };
      const existing = actions[entry.id];
      if (existing !== undefined && existing.directions !== undefined) {
        existing.directions[entry.direction!] = directionView;
      } else {
        actions[entry.id] = {
          id: entry.id,
          frameDurationMs: entry.frameDurationMs,
          loop: entry.loop,
          weaponSocket: entry.weaponSocket,
          ...(entry.taxonomy === undefined ? {} : { taxonomy: entry.taxonomy }),
          directions: { [entry.direction!]: directionView },
        };
      }
    } else {
      actions[entry.id] = {
        id: entry.id,
        frameDurationMs: entry.frameDurationMs,
        loop: entry.loop,
        strip,
        ...(hairLayers === undefined ? {} : { hairLayers }),
        ...(Object.keys(outfits).length > 0 ? { outfits } : {}),
        weaponSocket: entry.weaponSocket,
        ...(entry.taxonomy === undefined ? {} : { taxonomy: entry.taxonomy }),
        sockets: entry.sockets,
      };
    }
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
      ...(rawGear.weaponClass === undefined ? {} : { weaponClass: rawGear.weaponClass }),
      ...(rawGear.grip === undefined ? {} : { grip: rawGear.grip }),
      ...(rawGear.compatibleSlots === undefined ? {} : { compatibleSlots: [...rawGear.compatibleSlots] }),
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
  for (const entry of runtime) extractionTelemetry[entry.key] = entry.telemetry;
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
    slotSchema: {
      sockets: SOCKET_IDS.filter((id) => Object.hasOwn(profile.sockets, id)),
      equipmentSlots: profile.equipmentSlots,
      primaryWeaponSlot: profile.primaryWeaponSlot,
      supportsSwappableHead: false,
    },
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

/** Mirrors each square cell horizontally across the strip's indices in place. */
export function mirrorIndexedCells(indices: Uint8Array, width: number, cell: number): void {
  for (let y = 0; y < Math.floor(indices.length / width); y += 1) {
    for (let frameStart = 0; frameStart < width; frameStart += cell) {
      for (let x = 0; x < Math.floor(cell / 2); x += 1) {
        const a = y * width + frameStart + x;
        const b = y * width + frameStart + cell - 1 - x;
        const tmp = indices[a]!;
        indices[a] = indices[b]!;
        indices[b] = tmp;
      }
    }
  }
}

export function renderIndexedStripPng(bundle: RigCharacterBundle, actionId: string, preset: PalettePresetName, direction?: string): Uint8Array {
  const action = bundle.actions[actionId];
  if (!action) throw new Error(`unknown rig action "${actionId}"`);
  const resolved = resolveActionDirection(action, getRigProfile(bundle.profile), direction);
  const indexed = serializedToIndexed(resolved.view.strip, preset);
  if (resolved.mirrored) mirrorIndexedCells(indexed.indices, indexed.width, bundle.cell);
  return encodeIndexedPng(indexed);
}

export function renderLutPng(bundle: RigCharacterBundle, actionId: string, preset: PalettePresetName, direction?: string): Uint8Array {
  const action = bundle.actions[actionId];
  if (!action) throw new Error(`unknown rig action "${actionId}"`);
  const { view } = resolveActionDirection(action, getRigProfile(bundle.profile), direction);
  const sprite = view.strip;
  return encodePaletteLut(sprite.luts[preset] ?? sprite.palette);
}

export function renderBaseActionStrip(bundle: RigCharacterBundle, actionId: string, preset: PalettePresetName, flipX = false, direction?: string): RgbaSprite {
  const action = bundle.actions[actionId];
  if (!action) throw new Error(`unknown rig action "${actionId}"`);
  const resolved = resolveActionDirection(action, getRigProfile(bundle.profile), direction);
  const rendered = renderSerialized(resolved.view.strip, preset);
  return flipX || resolved.mirrored ? mirrorRgbaX(rendered) : rendered;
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
