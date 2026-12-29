/// <reference lib="dom" />

/**
 * Shared browser-safe Canvas 2D rig player.
 * Compiled to an IIFE by scripts/build-studio.ts and inlined into every UI view.
 */

export type Rgb = [number, number, number];

export interface IndexedSprite {
  width?: number;
  height?: number;
  transparentIndex?: number;
  indices?: string;
  codec?: string;
  palette?: Rgb[];
  luts?: Record<string, Rgb[]>;
}

export interface LayerFrame extends IndexedSprite {
  frame?: number;
  hair_bangs?: IndexedSprite;
  hair_back?: IndexedSprite;
  hair_top?: IndexedSprite;
}

export interface OutfitLayerSet {
  transparentIndex?: number;
  palette?: Rgb[];
  luts?: Record<string, Rgb[]>;
  frames?: IndexedSprite[];
}

export interface HairLayerSet extends OutfitLayerSet {
  frames?: LayerFrame[];
}

export interface SocketPose {
  x: number;
  y: number;
  z?: number;
  angleDeg?: number;
  layer?: 'back' | 'front';
}

export interface FrameSocketEntry {
  frame?: number;
  sockets?: Record<string, SocketPose>;
}

export interface GearItem {
  id?: string;
  label?: string;
  kind?: string;
  mount?: string;
  socket?: string;
  rotateWithSocket?: boolean;
  defaultAxisDeg?: number;
  anchor?: { x?: number; y?: number };
  offset?: { x?: number; y?: number };
  sprite?: IndexedSprite;
}

export interface ActionDirection {
  strip?: IndexedSprite;
  outfits?: Record<string, OutfitLayerSet>;
  hairLayers?: HairLayerSet;
  sockets?: FrameSocketEntry[];
  zOrder?: readonly string[];
}

export interface VfxRef {
  vfxId: string;
  layer?: string;
  triggerFrame?: number;
  endFrame?: number;
  anchor?: unknown;
  offset?: { x?: number; y?: number };
}

export interface RigAction extends ActionDirection {
  id?: string;
  frameDurationMs?: number;
  loop?: boolean;
  directions?: Record<string, ActionDirection>;
  taxonomy?: { vfxRefs?: VfxRef[] };
  weaponSocket?: string;
}

export interface RigOutfitInfo {
  id?: string;
  label?: string;
  composition?: 'complete' | 'layered';
  coverage?: string;
  headOcclude?: string;
  suppressesHeadgear?: boolean;
}

export interface RigBundle {
  schemaVersion?: string;
  id?: string;
  profile?: string;
  cell?: number;
  viewport?: { width?: number; height?: number; baseOffsetY?: number };
  actions?: Record<string, RigAction>;
  outfits?: Record<string, RigOutfitInfo>;
  defaultOutfit?: string;
  weapons?: Record<string, GearItem>;
  hats?: Record<string, GearItem>;
  slotSchema?: Record<string, unknown>;
  slotOverrides?: Record<string, unknown>;
}

export interface VfxAsset {
  schemaVersion?: string;
  id?: string;
  label?: string;
  frameDurationMs?: number;
  loop?: boolean;
  cell?: number;
  strip?: IndexedSprite;
}

export interface VfxBank {
  schemaVersion?: string;
  assets?: Record<string, VfxAsset>;
}

export const DIRECTION_ORDER = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'] as const;
export const DEFAULT_LUT = 'original';
export const MAX_ZOOM = 6;
export const PLAYBACK_SPEEDS = [0.25, 0.5, 1, 1.5, 2] as const;
export const OUTLINE_PRESETS = ['auto', 'charcoal', 'umber', 'chalk'] as const;
export const MAX_FRAME_DIMENSION = 4096;
export const MAX_STRIP_PIXELS = 16 * 1024 * 1024;
export const MAX_FRAME_COUNT = 4096;
export const MAX_VIEWPORT_DIMENSION = 4096;

export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];
export type OutlinePreset = (typeof OUTLINE_PRESETS)[number] | 'none';
export type GearLayerOverride = 'back' | 'front';
export type HairLayerName = 'hair_back' | 'hair_bangs' | 'hair_top';

export interface GearTweakState {
  dx: number;
  dy: number;
  layer: GearLayerOverride | null;
}

export type HairLayerVisibility = Partial<Record<HairLayerName, boolean>>;

export interface VfxOverlaySpec {
  vfxId: string;
  socket?: string | null;
  layer?: 'back' | 'front';
  triggerFrame?: number;
  dx?: number;
  dy?: number;
}

export interface GearListEntry {
  id: string;
  label: string;
  socket: string;
  kind: 'weapon' | 'hat';
  item: GearItem;
}

export interface InspectPoint {
  id: string;
  label: string;
  x: number;
  y: number;
  layer: 'back' | 'front';
  isGear: boolean;
}

export interface InspectLeaderLabel {
  id: string;
  tag: string;
  side: 'left' | 'right';
  isGear: boolean;
  crossX: number;
  crossY: number;
  elbowX: number;
  anchorX: number;
  pillX: number;
  pillY: number;
  pillW: number;
  pillH: number;
  centerY: number;
}

export interface InspectOverlayLayout {
  pixelGrid: boolean;
  baselineY: number;
  frameX: number;
  frameY: number;
  frameW: number;
  frameH: number;
  labels: InspectLeaderLabel[];
}

export const OUTLINE_HEX_MAP: Record<string, string> = {
  charcoal: '#1c1f26',
  umber: '#3b2616',
  chalk: '#f1efe9',
};

export function clampZoom(value: number, minZoom = 1, maxZoom = MAX_ZOOM): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return minZoom;
  return Math.max(minZoom, Math.min(maxZoom, Math.round(num)));
}

export function resolveOutlineHex(preset: OutlinePreset | null | undefined, backdrop?: string | null): string | null {
  if (!preset || preset === 'none') return null;
  if (preset === 'auto') return backdrop === 'paper' ? '#231a10' : '#090b10';
  return OUTLINE_HEX_MAP[preset] ?? null;
}

function boundedDimension(value: unknown, fallback: number, label: string, max: number): number {
  const parsed = typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
  if (parsed > max) throw new Error(`${label} ${parsed} exceeds the ${max} pixel limit`);
  return parsed;
}

interface StripGeometry {
  cell: number;
  stripWidth: number;
  stripHeight: number;
  frameCount: number;
}

function resolveStripGeometry(rawCell: unknown, strip: IndexedSprite, defaultCell: number, label: string): StripGeometry {
  const fallbackHeight = typeof strip.height === 'number' && Number.isFinite(strip.height) && strip.height > 0 && strip.height <= MAX_FRAME_DIMENSION
    ? Math.floor(strip.height)
    : defaultCell;
  const cell = boundedDimension(rawCell, fallbackHeight, `${label} cell`, MAX_FRAME_DIMENSION);
  const stripWidth = boundedDimension(strip.width, cell, `${label} strip width`, MAX_STRIP_PIXELS);
  const stripHeight = boundedDimension(strip.height, cell, `${label} strip height`, MAX_FRAME_DIMENSION);
  if (stripWidth * stripHeight > MAX_STRIP_PIXELS) {
    throw new Error(`${label} strip dimensions ${stripWidth}x${stripHeight} exceed the ${MAX_STRIP_PIXELS} pixel limit`);
  }
  const frameCount = Math.max(1, Math.floor(stripWidth / cell));
  if (frameCount > MAX_FRAME_COUNT) {
    throw new Error(`${label} frame count ${frameCount} exceeds the ${MAX_FRAME_COUNT} frame limit`);
  }
  return { cell, stripWidth, stripHeight, frameCount };
}

export interface Canvas2DContextLike {
  imageSmoothingEnabled: boolean;
  globalAlpha?: number;
  clearRect(x: number, y: number, w: number, h: number): void;
  drawImage(image: CanvasImageSource, dx: number, dy: number, dw: number, dh: number): void;
  createImageData(width: number, height: number): ImageData;
  getImageData?(sx: number, sy: number, sw: number, sh: number): ImageData;
  putImageData(image: ImageData, dx: number, dy: number): void;
  save?(): void;
  restore?(): void;
  translate?(x: number, y: number): void;
  scale?(x: number, y: number): void;
}

export interface CanvasLike {
  width: number;
  height: number;
  getContext(type: '2d'): Canvas2DContextLike | null;
  toDataURL?(type?: string): string;
  toBlob?(callback: (blob: Blob | null) => void, type?: string): void;
}

export type CanvasFactory = (width: number, height: number) => CanvasLike;

export function decodeBase64(text: string): Uint8Array {
  const binary = atob(String(text || ''));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function decodeBase64Text(base64: string, maxBytes?: number): string {
  const bytes = decodeBase64(base64);
  if (typeof maxBytes === 'number' && bytes.byteLength > maxBytes) {
    throw new Error(`decoded data is ${bytes.byteLength} bytes, exceeding the ${maxBytes} byte limit`);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function decodeIndices(sprite: IndexedSprite, expectedLength?: number): Uint8Array {
  const codec = typeof sprite.codec === 'string' && sprite.codec.length > 0 ? sprite.codec : 'raw-b64/1';
  const raw = decodeBase64(typeof sprite.indices === 'string' ? sprite.indices : '');
  if (codec === 'raw-b64/1') {
    if (typeof expectedLength === 'number' && raw.length !== expectedLength) {
      throw new Error('raw-b64/1 length mismatch');
    }
    if (raw.length > MAX_STRIP_PIXELS) {
      throw new Error(`decoded sprite length ${raw.length} exceeds the ${MAX_STRIP_PIXELS} pixel limit`);
    }
    return raw;
  }
  if (codec !== 'rle-b64/1') throw new Error('Unsupported indices codec: ' + String(codec));
  if (raw.length % 2 !== 0) throw new Error('rle-b64/1 truncated run/value pair');
  let length: number;
  if (typeof expectedLength === 'number') {
    if (!Number.isInteger(expectedLength) || expectedLength < 0 || expectedLength > MAX_STRIP_PIXELS) {
      throw new Error(`declared sprite length ${expectedLength} exceeds the ${MAX_STRIP_PIXELS} pixel limit`);
    }
    length = expectedLength;
  } else {
    length = rleDecodedLength(raw);
    if (length > MAX_STRIP_PIXELS) {
      throw new Error(`RLE decoded length ${length} exceeds the ${MAX_STRIP_PIXELS} pixel limit`);
    }
  }
  const out = new Uint8Array(length);
  let cursor = 0;
  for (let i = 0; i < raw.length; i += 2) {
    const run = raw[i]!;
    const value = raw[i + 1]!;
    if (run === 0) throw new Error('rle-b64/1 invalid zero run');
    if (cursor + run > length) throw new Error('rle-b64/1 overrun');
    out.fill(value, cursor, cursor + run);
    cursor += run;
  }
  if (cursor !== length) throw new Error('rle-b64/1 decoded length mismatch');
  return out;
}

function rleDecodedLength(raw: Uint8Array): number {
  let total = 0;
  for (let i = 0; i < raw.length; i += 2) total += raw[i]!;
  return total;
}

const DIRECTION_MIRROR_SOURCE: Readonly<Record<string, string>> = { W: 'E', SW: 'SE', NW: 'NE' };

function hasDirStrip(entry: ActionDirection | undefined): entry is ActionDirection & { strip: IndexedSprite } {
  return Boolean(entry && entry.strip && typeof entry.strip.indices === 'string');
}

export function directionMirrorSource(
  action: RigAction | null | undefined,
  directionName: string | null | undefined,
): string | null {
  if (!action || !action.directions || typeof action.directions !== 'object' || !directionName) return null;
  if (Object.prototype.hasOwnProperty.call(action.directions, directionName) && hasDirStrip(action.directions[directionName])) {
    return null;
  }
  const source = Object.prototype.hasOwnProperty.call(DIRECTION_MIRROR_SOURCE, directionName)
    ? DIRECTION_MIRROR_SOURCE[directionName]!
    : '';
  return source && Object.prototype.hasOwnProperty.call(action.directions, source) && hasDirStrip(action.directions[source])
    ? source
    : null;
}

export function directionKeys(action: RigAction | null | undefined): string[] {
  if (!action || !action.directions || typeof action.directions !== 'object') return [];
  const dirs = Object.keys(action.directions).filter((key) => hasDirStrip(action.directions![key]));
  for (const [derived, source] of Object.entries(DIRECTION_MIRROR_SOURCE)) {
    if (!dirs.includes(derived) && Object.prototype.hasOwnProperty.call(action.directions, source) && hasDirStrip(action.directions[source])) {
      dirs.push(derived);
    }
  }
  const ordered: string[] = DIRECTION_ORDER.filter((key) => dirs.includes(key));
  for (const key of dirs) {
    if (!ordered.includes(key)) ordered.push(key);
  }
  return ordered;
}

export function actionNames(rig: RigBundle | null | undefined): string[] {
  return rig && rig.actions && typeof rig.actions === 'object' ? Object.keys(rig.actions) : [];
}

export interface ResolvedView {
  action: RigAction;
  actionName: string;
  directionKey: string | null;
  mirrored: boolean;
  mirrorSource: string | null;
  entry: ActionDirection;
  strip: IndexedSprite;
  outfitSource: Record<string, OutfitLayerSet>;
}

export function resolveView(
  rig: RigBundle,
  actionName?: string | null,
  directionName?: string | null,
): ResolvedView | null {
  const names = actionNames(rig);
  if (names.length === 0) return null;
  const chosen = actionName && names.includes(actionName) ? actionName : (names.includes('idle') ? 'idle' : names[0]!);
  const action = rig.actions![chosen]!;
  if (!action || typeof action !== 'object') return null;
  if (action.strip && typeof action.strip.indices === 'string') {
    return {
      action,
      actionName: chosen,
      directionKey: null,
      mirrored: false,
      mirrorSource: null,
      entry: action,
      strip: action.strip,
      outfitSource: action.outfits && typeof action.outfits === 'object' ? action.outfits : {},
    };
  }
  if (action.directions && typeof action.directions === 'object') {
    const namesForAction = Object.keys(action.directions);
    if (namesForAction.length === 0) return null;
    if (directionName) {
      if (Object.prototype.hasOwnProperty.call(action.directions, directionName) && hasDirStrip(action.directions[directionName])) {
        const entry = action.directions[directionName]!;
        return {
          action,
          actionName: chosen,
          directionKey: directionName,
          mirrored: false,
          mirrorSource: null,
          entry,
          strip: entry.strip,
          outfitSource: entry.outfits && typeof entry.outfits === 'object' ? entry.outfits : (action.outfits || {}),
        };
      }
      const mirrorSrc = directionMirrorSource(action, directionName);
      if (mirrorSrc) {
        const entry = action.directions[mirrorSrc];
        if (hasDirStrip(entry)) {
          return {
            action,
            actionName: chosen,
            directionKey: directionName,
            mirrored: true,
            mirrorSource: mirrorSrc,
            entry,
            strip: entry.strip,
            outfitSource: entry.outfits && typeof entry.outfits === 'object' ? entry.outfits : (action.outfits || {}),
          };
        }
      }
    }
    const preferred = namesForAction.includes('S') ? 'S' : namesForAction[0]!;
    const ordered = [preferred, ...namesForAction.filter((key) => key !== preferred)];
    for (const key of ordered) {
      const entry = action.directions[key];
      if (hasDirStrip(entry)) {
        return {
          action,
          actionName: chosen,
          directionKey: key,
          mirrored: false,
          mirrorSource: null,
          entry,
          strip: entry.strip,
          outfitSource: entry.outfits && typeof entry.outfits === 'object' ? entry.outfits : (action.outfits || {}),
        };
      }
    }
  }
  return null;
}

export interface ResolvedOutfit {
  id: string;
  composition: 'complete' | 'layered';
  set: OutfitLayerSet | null;
}

export function resolveOutfit(
  rig: RigBundle,
  view: ResolvedView,
  requested?: string | null,
): ResolvedOutfit {
  const available = Object.keys(view.outfitSource || {});
  const trimmed = typeof requested === 'string' ? requested.trim() : '';
  let id = '';
  if (trimmed === 'base' || trimmed === 'none') {
    id = '';
  } else if (trimmed && available.includes(trimmed)) {
    id = trimmed;
  } else if (typeof rig.defaultOutfit === 'string' && available.includes(rig.defaultOutfit)) {
    id = rig.defaultOutfit;
  }
  const set = id ? view.outfitSource[id] || null : null;
  if (id && !set) id = '';
  const info = id && rig.outfits ? rig.outfits[id] : undefined;
  const composition: 'complete' | 'layered' = info && info.composition === 'complete' ? 'complete' : 'layered';
  return { id, composition, set };
}

/** Outfit-level LUTs take precedence over strip-level LUTs, then palettes. */
export function selectPalette(
  lutName: string | undefined,
  primary: { luts?: Record<string, Rgb[]>; palette?: Rgb[] } | null | undefined,
  fallback?: { luts?: Record<string, Rgb[]>; palette?: Rgb[] } | null | undefined,
): Rgb[] {
  const name = typeof lutName === 'string' && lutName.length > 0 ? lutName : DEFAULT_LUT;
  const primaryLut = primary && primary.luts ? primary.luts[name] : undefined;
  if (Array.isArray(primaryLut)) return primaryLut;
  const fallbackLut = fallback && fallback.luts ? fallback.luts[name] : undefined;
  if (Array.isArray(fallbackLut)) return fallbackLut;
  if (primary && Array.isArray(primary.palette)) return primary.palette;
  if (fallback && Array.isArray(fallback.palette)) return fallback.palette;
  return [];
}

export type FrameLayerKind = 'base' | 'outfit' | 'hair_back' | 'hair_bangs' | 'hair_top' | 'gear' | 'vfx';

export interface FrameLayer {
  kind: FrameLayerKind;
  width: number;
  height: number;
  indices: Uint8Array;
  palette: Rgb[];
  transparentIndex: number;
  /** Destination offset in frame pixels; defaults to 0,0. */
  x?: number;
  y?: number;
  /** Back layers render before the body, front layers after it. */
  z?: 'back' | 'front';
}

export interface FrameSpec {
  width: number;
  height: number;
  layers: FrameLayer[];
}

export interface FramePlanOptions {
  actionName?: string | null;
  directionName?: string | null;
  outfitName?: string | null;
  lutName?: string | null;
  showWeapon?: boolean;
  showHeadgear?: boolean;
  showVfx?: boolean;
  vfxBank?: VfxBank | null;
  weaponId?: string | null;
  hatId?: string | null;
  gearTweaks?: Record<string, Partial<GearTweakState>> | null;
  hairVisibility?: HairLayerVisibility | null;
  vfxOverlay?: VfxOverlaySpec | null;
  vfxOverlayFrame?: number | null;
}

export interface FramePlan {
  actionName: string;
  directionKey: string | null;
  directionMirrored: boolean;
  outfit: string;
  composition: 'complete' | 'layered';
  lut: string;
  frameCount: number;
  frameDuration: number;
  loop: boolean;
  frameW: number;
  frameH: number;
  source: 'outfit' | 'base' | 'composite';
  outfitIds: string[];
  frames: FrameSpec[];
}

interface DecodedLayerSprite {
  width: number;
  height: number;
  indices: Uint8Array;
  transparentIndex: number;
}

function decodeLayerSprite(sprite: IndexedSprite, fallbackTransparent: number): DecodedLayerSprite {
  const width = boundedDimension(sprite.width, 0, 'sprite width', MAX_FRAME_DIMENSION);
  const height = boundedDimension(sprite.height, 0, 'sprite height', MAX_FRAME_DIMENSION);
  if (!width || !height) throw new Error('indexed sprite is missing width or height');
  if (typeof sprite.indices !== 'string') throw new Error('indexed sprite is missing indices');
  const indices = decodeIndices(sprite, width * height);
  const transparentIndex = typeof sprite.transparentIndex === 'number' ? sprite.transparentIndex : fallbackTransparent;
  return { width, height, indices, transparentIndex };
}

function sliceIndices(
  indices: Uint8Array,
  stripWidth: number,
  xOffset: number,
  width: number,
  height: number,
): Uint8Array {
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const srcX = xOffset + x;
      out[y * width + x] = srcX >= 0 && srcX < stripWidth ? (indices[y * stripWidth + srcX] ?? 0) : 0;
    }
  }
  return out;
}

function socketForFrame(entry: ActionDirection, action: RigAction, frameIndex: number): Record<string, SocketPose> {
  const list = Array.isArray(entry.sockets) && entry.sockets.length > 0
    ? entry.sockets
    : (Array.isArray(action.sockets) ? action.sockets : []);
  if (list.length === 0) return {};
  const match = list.find((candidate) => candidate && candidate.frame === frameIndex + 1)
    || list.find((candidate) => candidate && candidate.frame === frameIndex)
    || list[frameIndex]
    || list[0];
  return match && match.sockets && typeof match.sockets === 'object' ? match.sockets : {};
}

function listRenderableGear(
  pool: Record<string, GearItem> | undefined,
  kind: 'weapon' | 'hat',
): GearListEntry[] {
  if (!pool || typeof pool !== 'object') return [];
  const entries: GearListEntry[] = [];
  for (const key of Object.keys(pool)) {
    const item = pool[key];
    if (!item || !item.sprite || typeof item.sprite.indices !== 'string') continue;
    const id = typeof item.id === 'string' && item.id.length > 0 ? item.id : key;
    const label = typeof item.label === 'string' && item.label.trim().length > 0 ? item.label : id;
    const socket = typeof item.socket === 'string' ? item.socket : '';
    entries.push({ id, label, socket, kind, item });
  }
  return entries;
}

/** Returns all renderable weapon items in `rig.weapons` (including multi-weapon rigs). */
export function listWeapons(rig: RigBundle | null | undefined): GearListEntry[] {
  return listRenderableGear(rig?.weapons, 'weapon');
}

/** Returns all renderable headgear items in `rig.hats`. */
export function listHats(rig: RigBundle | null | undefined): GearListEntry[] {
  return listRenderableGear(rig?.hats, 'hat');
}

/** Lists independent hair layers present on the resolved action/direction view. */
export function listRigHairLayers(
  rig: RigBundle | null | undefined,
  actionName?: string | null,
  directionName?: string | null,
): HairLayerName[] {
  if (!rig) return [];
  const view = resolveView(rig, actionName, directionName);
  const frames = view?.entry.hairLayers?.frames;
  if (!Array.isArray(frames) || frames.length === 0) return [];
  const found: HairLayerName[] = [];
  for (const key of ['hair_back', 'hair_bangs', 'hair_top'] as const) {
    if (frames.some((frame) => Boolean(frame && frame[key] && typeof frame[key]!.indices === 'string'))) {
      found.push(key);
    }
  }
  return found;
}

function pickGearEntry(
  rig: RigBundle,
  action: RigAction,
  pool: Record<string, GearItem> | undefined,
  kind: 'weapon' | 'hat',
  requestedId?: string | null,
): GearListEntry | null {
  const entries = listRenderableGear(pool, kind);
  if (entries.length === 0) return null;
  if (typeof requestedId === 'string' && requestedId.length > 0) {
    const exact = entries.find((entry) => entry.id === requestedId || entry.item === pool?.[requestedId]);
    if (exact) return exact;
  }
  if (kind === 'weapon') {
    const preferredSocket = typeof action.weaponSocket === 'string' ? action.weaponSocket : null;
    if (preferredSocket) {
      const match = entries.find((entry) => entry.socket === preferredSocket);
      if (match) return match;
    }
    const slotSchema = rig.slotSchema;
    const primary = slotSchema && typeof slotSchema.primaryWeaponSlot === 'string' ? slotSchema.primaryWeaponSlot : null;
    if (primary) {
      const match = entries.find((entry) => entry.socket === primary);
      if (match) return match;
    }
  }
  return entries[0]!;
}

interface SlotOvAll {
  offset?: { x?: number; y?: number };
  anchor?: { x?: number; y?: number };
  layer?: GearLayerOverride;
}
interface SlotOvMap {
  schemaVersion?: string;
  slots?: Record<string, { all?: SlotOvAll }>;
  items?: Record<string, { all?: SlotOvAll }>;
  vfx?: Record<string, VfxRef[]>;
}
interface ResolvedGearOv {
  dx: number;
  dy: number;
  ax?: number;
  ay?: number;
  layer?: GearLayerOverride;
}

const asOv = (rig: RigBundle | null | undefined): SlotOvMap | null => {
  const o = rig?.slotOverrides;
  return o && typeof o === 'object' && o.schemaVersion === 'pxs-slot-overrides/1' ? (o as SlotOvMap) : null;
};

const fin = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const layOf = (v: unknown): GearLayerOverride | undefined => (v === 'back' || v === 'front' ? v : undefined);

function resolveGearOv(ov: SlotOvMap | null, entry: GearListEntry): ResolvedGearOv {
  if (!ov) return { dx: 0, dy: 0 };
  const slotId = entry.kind === 'hat' ? 'headgear' : (entry.socket === 'hand_R' ? 'hand_R' : (entry.socket || 'weapon'));
  const sAll = ov.slots?.[slotId]?.all ?? (entry.kind === 'weapon' && slotId === 'hand_R' ? ov.slots?.weapon?.all : undefined);
  const iAll = ov.items?.[entry.id]?.all;
  return {
    dx: fin(sAll?.offset?.x) + fin(iAll?.offset?.x),
    dy: fin(sAll?.offset?.y) + fin(iAll?.offset?.y),
    ax: typeof iAll?.anchor?.x === 'number' ? iAll.anchor.x : (typeof sAll?.anchor?.x === 'number' ? sAll.anchor.x : undefined),
    ay: typeof iAll?.anchor?.y === 'number' ? iAll.anchor.y : (typeof sAll?.anchor?.y === 'number' ? sAll.anchor.y : undefined),
    layer: layOf(iAll?.layer) ?? layOf(sAll?.layer),
  };
}

// shortcut: gear rotation is ignored; all built-in gear declares rotateWithSocket=false. Apply socket angleDeg when a rotating-grip rig ships.
function buildGearLayer(
  gear: GearItem,
  sockets: Record<string, SocketPose>,
  lutName: string,
  fallback: IndexedSprite,
  tweak?: Partial<GearTweakState> | null,
  ov?: ResolvedGearOv | null,
): FrameLayer | null {
  const sprite = gear.sprite;
  if (!sprite || typeof sprite.indices !== 'string') return null;
  const socketId = typeof gear.socket === 'string' ? gear.socket : '';
  const pose = socketId ? sockets[socketId] : undefined;
  if (!pose) return null;
  const decoded = decodeLayerSprite(sprite, typeof sprite.transparentIndex === 'number' ? sprite.transparentIndex : -1);
  const anchorX = ov?.ax ?? (gear.anchor && typeof gear.anchor.x === 'number' ? gear.anchor.x : 0);
  const anchorY = ov?.ay ?? (gear.anchor && typeof gear.anchor.y === 'number' ? gear.anchor.y : 0);
  const offsetX = (gear.offset && typeof gear.offset.x === 'number' ? gear.offset.x : 0) + (ov?.dx ?? 0);
  const offsetY = (gear.offset && typeof gear.offset.y === 'number' ? gear.offset.y : 0) + (ov?.dy ?? 0);
  const tweakDx = fin(tweak?.dx);
  const tweakDy = fin(tweak?.dy);
  const layer = layOf(tweak?.layer) ?? ov?.layer ?? pose.layer ?? (gear.mount === 'headwear' ? 'front' : 'back');
  return {
    kind: 'gear',
    width: decoded.width,
    height: decoded.height,
    indices: decoded.indices,
    palette: selectPalette(lutName, sprite, fallback),
    transparentIndex: decoded.transparentIndex,
    x: Math.round(pose.x + offsetX + tweakDx - anchorX),
    y: Math.round(pose.y + offsetY + tweakDy - anchorY),
    z: layer,
  };
}

function resolveVfxAnchor(
  anchor: unknown,
  sockets: Record<string, SocketPose>,
  frameW: number,
  frameH: number,
): { x: number; y: number } | null {
  if (typeof anchor === 'string') {
    if (anchor === 'origin' || anchor === 'center') return { x: frameW / 2, y: frameH / 2 };
    if (anchor === 'head_top') return sockets.head_top ? { x: sockets.head_top.x, y: sockets.head_top.y } : { x: frameW / 2, y: frameH * 0.22 };
    if (anchor === 'feet') return sockets.feet ? { x: sockets.feet.x, y: sockets.feet.y } : { x: frameW / 2, y: frameH * 0.88 };
    const pose = sockets[anchor];
    if (pose) return { x: pose.x, y: pose.y };
    if (anchor === 'weapon_tip') {
      const fallback = sockets.hand_main || sockets.main_hand || sockets.weapon || sockets.back;
      return fallback ? { x: fallback.x, y: fallback.y } : { x: frameW * 0.65, y: frameH * 0.52 };
    }
    return null;
  }
  if (anchor && typeof anchor === 'object') {
    const pos = anchor as { x?: unknown; y?: unknown };
    return {
      x: typeof pos.x === 'number' ? pos.x : frameW / 2,
      y: typeof pos.y === 'number' ? pos.y : frameH / 2,
    };
  }
  return { x: frameW / 2, y: frameH / 2 };
}

function buildSingleVfxLayer(
  vfxBank: VfxBank | null | undefined,
  ref: VfxRef,
  frameIndex: number,
  sockets: Record<string, SocketPose>,
  lutName: string,
  frameW: number,
  frameH: number,
  explicitFrame?: number | null,
): FrameLayer | null {
  if (!vfxBank || !vfxBank.assets) return null;
  const asset = vfxBank.assets[ref.vfxId];
  const strip = asset && asset.strip;
  if (!asset || !strip || typeof strip.indices !== 'string') return null;
  const { cell, stripWidth, stripHeight, frameCount } = resolveStripGeometry(asset.cell, strip, 32, 'VFX');
  const triggerFrame = typeof ref.triggerFrame === 'number' ? ref.triggerFrame : 0;
  const localFrame = typeof explicitFrame === 'number' && Number.isFinite(explicitFrame)
    ? Math.floor(explicitFrame) - triggerFrame
    : frameIndex - triggerFrame;
  const assetFrame = asset.loop !== false
    ? ((localFrame % frameCount) + frameCount) % frameCount
    : Math.max(0, Math.min(frameCount - 1, localFrame));
  const anchorPos = resolveVfxAnchor(ref.anchor, sockets, frameW, frameH);
  if (!anchorPos) return null;
  const offsetX = ref.offset && typeof ref.offset.x === 'number' ? ref.offset.x : 0;
  const offsetY = ref.offset && typeof ref.offset.y === 'number' ? ref.offset.y : 0;
  const indices = decodeIndices(strip, stripWidth * stripHeight);
  return {
    kind: 'vfx',
    width: cell,
    height: stripHeight,
    indices: sliceIndices(indices, stripWidth, assetFrame * cell, cell, stripHeight),
    palette: selectPalette(lutName, strip, null),
    transparentIndex: typeof strip.transparentIndex === 'number' ? strip.transparentIndex : -1,
    x: Math.round(anchorPos.x - cell / 2 + offsetX),
    y: Math.round(anchorPos.y - stripHeight / 2 + offsetY),
    z: ref.layer === 'front' ? 'front' : 'back',
  };
}

function buildVfxLayers(
  vfxBank: VfxBank | null | undefined,
  action: RigAction,
  frameIndex: number,
  sockets: Record<string, SocketPose>,
  lutName: string,
  frameW: number,
  frameH: number,
  actionId?: string,
  ov?: SlotOvMap | null,
  skipVfxId?: string | null,
): FrameLayer[] {
  if (!vfxBank || !vfxBank.assets) return [];
  const layers: FrameLayer[] = [];
  for (const ref of vfxRefsForFrame(action, frameIndex, ov, actionId)) {
    if (skipVfxId && ref.vfxId === skipVfxId) continue;
    const layer = buildSingleVfxLayer(vfxBank, ref, frameIndex, sockets, lutName, frameW, frameH);
    if (layer) layers.push(layer);
  }
  return layers;
}

export function buildFramePlan(rig: RigBundle, options: FramePlanOptions = {}): FramePlan {
  const view = resolveView(rig, options.actionName, options.directionName);
  if (!view) {
    throw new Error('Action "' + (options.actionName || 'idle') + '" has no decodable strip');
  }
  const action = view.action;
  const strip = view.strip;
  const lutName = typeof options.lutName === 'string' && options.lutName.length > 0 ? options.lutName : DEFAULT_LUT;
  const outfit = resolveOutfit(rig, view, options.outfitName);
  const { cell, stripWidth, stripHeight, frameCount: stripFrameCount } = resolveStripGeometry(rig.cell, strip, 64, 'rig');
  const outfitIds = Object.keys(view.outfitSource || {});
  const frameDuration = typeof action.frameDurationMs === 'number' && action.frameDurationMs > 0 ? action.frameDurationMs : 180;
  const loop = action.loop !== false;
  const ov = asOv(rig);
  const weapon = options.showWeapon === true ? pickGearEntry(rig, action, rig.weapons, 'weapon', options.weaponId) : null;
  const headgear = options.showHeadgear === true ? pickGearEntry(rig, action, rig.hats, 'hat', options.hatId) : null;
  const showVfx = options.showVfx === true && Boolean(options.vfxBank);
  const overlaySpec = options.vfxOverlay && options.vfxOverlay.vfxId && options.vfxBank ? options.vfxOverlay : null;
  const hairVis = options.hairVisibility || null;
  const buildOverlays = (frameIndex: number, width: number, height: number): { back: FrameLayer[]; front: FrameLayer[] } => {
    const sockets = socketForFrame(view.entry, action, frameIndex);
    const back: FrameLayer[] = [];
    const front: FrameLayer[] = [];
    if (showVfx) {
      for (const layer of buildVfxLayers(options.vfxBank, action, frameIndex, sockets, lutName, width, height, view.actionName, ov, overlaySpec?.vfxId)) {
        (layer.z === 'front' ? front : back).push(layer);
      }
    }
    if (overlaySpec) {
      const ovLayer = buildSingleVfxLayer(
        options.vfxBank,
        {
          vfxId: overlaySpec.vfxId,
          layer: overlaySpec.layer === 'back' ? 'back' : 'front',
          triggerFrame: typeof overlaySpec.triggerFrame === 'number' ? overlaySpec.triggerFrame : 0,
          anchor: overlaySpec.socket || 'center',
          offset: { x: overlaySpec.dx ?? 0, y: overlaySpec.dy ?? 0 },
        },
        frameIndex,
        sockets,
        lutName,
        width,
        height,
        options.vfxOverlayFrame,
      );
      if (ovLayer) (ovLayer.z === 'front' ? front : back).push(ovLayer);
    }
    for (const gearEntry of [weapon, headgear]) {
      if (!gearEntry) continue;
      const tweak = options.gearTweaks ? options.gearTweaks[gearEntry.id] : null;
      const layer = buildGearLayer(gearEntry.item, sockets, lutName, strip, tweak, resolveGearOv(ov, gearEntry));
      if (layer) (layer.z === 'front' ? front : back).push(layer);
    }
    return { back, front };
  };

  if (outfit.id && outfit.composition === 'complete' && outfit.set && Array.isArray(outfit.set.frames) && outfit.set.frames.length > 0) {
    if (outfit.set.frames.length > MAX_FRAME_COUNT) {
      throw new Error(`rig frame count ${outfit.set.frames.length} exceeds the ${MAX_FRAME_COUNT} frame limit`);
    }
    const palette = selectPalette(lutName, outfit.set, strip);
    const frames: FrameSpec[] = [];
    let frameW = cell;
    let frameH = stripHeight;
    const fallbackTransparent = typeof outfit.set.transparentIndex === 'number' ? outfit.set.transparentIndex : -1;
    let frameIndex = 0;
    for (const frame of outfit.set.frames) {
      if (!frame || typeof frame.indices !== 'string') continue;
      const decoded = decodeLayerSprite(frame, fallbackTransparent);
      frameW = decoded.width;
      frameH = decoded.height;
      const overlays = buildOverlays(frameIndex, decoded.width, decoded.height);
      frames.push({
        width: decoded.width,
        height: decoded.height,
        layers: [
          ...overlays.back,
          {
            kind: 'outfit',
            width: decoded.width,
            height: decoded.height,
            indices: decoded.indices,
            palette,
            transparentIndex: decoded.transparentIndex,
          },
          ...overlays.front,
        ],
      });
      frameIndex++;
    }
    if (frames.length > 0) {
      return {
        actionName: view.actionName,
        directionKey: view.directionKey,
        directionMirrored: view.mirrored,
        outfit: outfit.id,
        composition: 'complete',
        lut: lutName,
        frameCount: frames.length,
        frameDuration,
        loop,
        frameW,
        frameH,
        source: 'outfit',
        outfitIds,
        frames,
      };
    }
  }

  const baseIndices = decodeIndices(strip, stripWidth * stripHeight);
  const basePalette = selectPalette(lutName, strip, null);
  const baseTransparent = typeof strip.transparentIndex === 'number' ? strip.transparentIndex : -1;
  const outfitSet = outfit.set;
  const outfitPalette = outfitSet ? selectPalette(lutName, outfitSet, strip) : [];
  const hairSet = view.entry.hairLayers;
  const hairPalette = hairSet ? selectPalette(lutName, hairSet, strip) : [];
  const hairFrames = hairSet && Array.isArray(hairSet.frames) ? hairSet.frames : [];
  const outfitFrames = outfitSet && Array.isArray(outfitSet.frames) ? outfitSet.frames : [];
  const hairTransparent = typeof hairSet?.transparentIndex === 'number' ? hairSet.transparentIndex : -1;
  const outfitTransparent = typeof outfitSet?.transparentIndex === 'number' ? outfitSet.transparentIndex : -1;
  const frames: FrameSpec[] = [];
  let planW = cell;
  let planH = stripHeight;

  for (let frameIndex = 0; frameIndex < stripFrameCount; frameIndex++) {
    const layers: FrameLayer[] = [];
    let frameW = cell;
    let frameH = stripHeight;
    const overlays = buildOverlays(frameIndex, cell, stripHeight);
    const track = (width: number, height: number): void => {
      if (width > frameW) frameW = width;
      if (height > frameH) frameH = height;
    };
    const hairFrame = hairFrames[frameIndex]
      || hairFrames.find((candidate) => candidate && candidate.frame === frameIndex + 1);
    const pushHair = (kind: HairLayerName, sprite: IndexedSprite | undefined): void => {
      if (!sprite || typeof sprite.indices !== 'string') return;
      if (hairVis && hairVis[kind] === false) return;
      const decoded = decodeLayerSprite(sprite, hairTransparent);
      layers.push({
        kind,
        width: decoded.width,
        height: decoded.height,
        indices: decoded.indices,
        palette: hairPalette,
        transparentIndex: decoded.transparentIndex,
      });
      track(decoded.width, decoded.height);
    };

    for (const layer of overlays.back) layers.push(layer);
    if (hairFrame) pushHair('hair_back', hairFrame.hair_back);
    layers.push({
      kind: 'base',
      width: cell,
      height: stripHeight,
      indices: sliceIndices(baseIndices, stripWidth, frameIndex * cell, cell, stripHeight),
      palette: basePalette,
      transparentIndex: baseTransparent,
    });
    if (outfit.id && outfitSet && outfitFrames[frameIndex] && typeof outfitFrames[frameIndex]!.indices === 'string') {
      const decoded = decodeLayerSprite(outfitFrames[frameIndex]!, outfitTransparent);
      layers.push({
        kind: 'outfit',
        width: decoded.width,
        height: decoded.height,
        indices: decoded.indices,
        palette: outfitPalette,
        transparentIndex: decoded.transparentIndex,
      });
      track(decoded.width, decoded.height);
    }
    if (hairFrame) {
      pushHair('hair_bangs', hairFrame.hair_bangs);
      pushHair('hair_top', hairFrame.hair_top);
    }
    for (const layer of overlays.front) layers.push(layer);
    if (frameW > planW) planW = frameW;
    if (frameH > planH) planH = frameH;
    frames.push({ width: frameW, height: frameH, layers });
  }

  return {
    actionName: view.actionName,
    directionKey: view.directionKey,
    directionMirrored: view.mirrored,
    outfit: outfit.id,
    composition: 'layered',
    lut: lutName,
    frameCount: frames.length,
    frameDuration,
    loop,
    frameW: planW,
    frameH: planH,
    source: outfit.id ? 'composite' : 'base',
    outfitIds,
    frames,
  };
}

export function documentCanvasFactory(doc?: Document): CanvasFactory {
  return (width: number, height: number): CanvasLike => {
    const target = doc || (typeof document !== 'undefined' ? document : undefined);
    if (!target) throw new Error('document is unavailable for canvas creation');
    const canvas = target.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas as unknown as CanvasLike;
  };
}

export function renderFramePlan(plan: FramePlan, createCanvas: CanvasFactory): CanvasLike[] {
  return plan.frames.map((frame) => {
    boundedDimension(frame.width, 0, 'frame width', MAX_FRAME_DIMENSION);
    boundedDimension(frame.height, 0, 'frame height', MAX_FRAME_DIMENSION);
    const canvas = createCanvas(frame.width, frame.height);
    canvas.width = frame.width;
    canvas.height = frame.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context is unavailable');
    const rgba = new Uint8ClampedArray(frame.width * frame.height * 4);
    for (const layer of frame.layers) {
      const { indices, width, height, palette, transparentIndex } = layer;
      const offX = typeof layer.x === 'number' ? Math.round(layer.x) : 0;
      const offY = typeof layer.y === 'number' ? Math.round(layer.y) : 0;
      const startY = Math.max(0, -offY);
      const endY = Math.min(height, frame.height - offY);
      const startX = Math.max(0, -offX);
      const endX = Math.min(width, frame.width - offX);
      for (let y = startY; y < endY; y++) {
        for (let x = startX; x < endX; x++) {
          const index = indices[y * width + x]!;
          if (index === transparentIndex || index >= palette.length) continue;
          const rgb = palette[index];
          if (!rgb) continue;
          const offset = ((y + offY) * frame.width + (x + offX)) * 4;
          rgba[offset] = rgb[0]!;
          rgba[offset + 1] = rgb[1]!;
          rgba[offset + 2] = rgb[2]!;
          rgba[offset + 3] = 255;
        }
      }
    }
    const image = ctx.createImageData(frame.width, frame.height);
    image.data.set(rgba);
    ctx.putImageData(image, 0, 0);
    return canvas;
  });
}

function parseHexRgb(hex: string): Rgb {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  if (clean.length < 6) return [9, 11, 16];
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

/** 1px unified 4-neighbor alpha outline pass (OD-001 Q3). */
export function applyUnifiedOutline(
  source: CanvasLike,
  colorHex: string,
  createCanvas: CanvasFactory,
): CanvasLike {
  const ctx = source.getContext('2d');
  if (!ctx || typeof ctx.getImageData !== 'function') return source;
  const w = source.width;
  const h = source.height;
  const src = ctx.getImageData(0, 0, w, h).data;
  const out = createCanvas(w, h);
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d');
  if (!octx) return source;
  const dstImg = octx.createImageData(w, h);
  const dst = dstImg.data;
  const [r, g, b] = parseHexRgb(colorHex);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (src[i + 3]! > 0) {
        dst[i] = src[i]!;
        dst[i + 1] = src[i + 1]!;
        dst[i + 2] = src[i + 2]!;
        dst[i + 3] = src[i + 3]!;
      } else {
        const hasNeighbor =
          (x > 0 && src[i - 4 + 3]! > 0) ||
          (x < w - 1 && src[i + 4 + 3]! > 0) ||
          (y > 0 && src[i - w * 4 + 3]! > 0) ||
          (y < h - 1 && src[i + w * 4 + 3]! > 0);
        if (hasNeighbor) {
          dst[i] = r;
          dst[i + 1] = g;
          dst[i + 2] = b;
          dst[i + 3] = 255;
        }
      }
    }
  }
  octx.putImageData(dstImg, 0, 0);
  return out;
}

/** Tints all opaque pixels of `source` with `colorHex`, preserving alpha (used by Onion Skin). */
export function tintCanvas(
  source: CanvasLike,
  colorHex: string,
  createCanvas: CanvasFactory,
): CanvasLike {
  const ctx = source.getContext('2d');
  if (!ctx || typeof ctx.getImageData !== 'function') return source;
  const w = source.width;
  const h = source.height;
  const src = ctx.getImageData(0, 0, w, h).data;
  const out = createCanvas(w, h);
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d');
  if (!octx) return source;
  const dstImg = octx.createImageData(w, h);
  const dst = dstImg.data;
  const [r, g, b] = parseHexRgb(colorHex);
  for (let i = 0; i < src.length; i += 4) {
    if (src[i + 3]! > 0) {
      dst[i] = r;
      dst[i + 1] = g;
      dst[i + 2] = b;
      dst[i + 3] = src[i + 3]!;
    }
  }
  octx.putImageData(dstImg, 0, 0);
  return out;
}

/** Builds a clean structured delta JSON object omitting unmodified defaults. */
export function buildTweakDeltaJson(input: {
  gearId?: string | null;
  dx?: number;
  dy?: number;
  layer?: GearLayerOverride | null;
  outline?: OutlinePreset | null;
  hairLayers?: HairLayerVisibility | null;
}): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (input.gearId) out.gear = input.gearId;
  const dx = typeof input.dx === 'number' && Number.isFinite(input.dx) ? Math.round(input.dx) : 0;
  const dy = typeof input.dy === 'number' && Number.isFinite(input.dy) ? Math.round(input.dy) : 0;
  if (dx !== 0) out.dx = dx;
  if (dy !== 0) out.dy = dy;
  if (input.layer === 'back' || input.layer === 'front') out.layer = input.layer;
  if (input.outline && input.outline !== 'none' && input.outline !== 'auto') out.outline = input.outline;
  if (input.hairLayers) {
    const hidden = (['hair_back', 'hair_bangs', 'hair_top'] as const).filter((k) => input.hairLayers![k] === false);
    if (hidden.length > 0) out.hiddenHairLayers = hidden;
  }
  return out;
}

/** Builds a clean structured VFX binding JSON payload. */
export function buildVfxBindJson(spec: VfxOverlaySpec): Record<string, unknown> {
  const dx = typeof spec.dx === 'number' && Number.isFinite(spec.dx) ? Math.round(spec.dx) : 0;
  const dy = typeof spec.dy === 'number' && Number.isFinite(spec.dy) ? Math.round(spec.dy) : 0;
  const out: Record<string, unknown> = {
    vfxId: spec.vfxId,
    anchor: spec.socket || 'center',
    layer: spec.layer === 'back' ? 'back' : 'front',
    triggerFrame: typeof spec.triggerFrame === 'number' && Number.isFinite(spec.triggerFrame) ? Math.max(0, Math.floor(spec.triggerFrame)) : 0,
  };
  if (dx !== 0 || dy !== 0) out.offset = { x: dx, y: dy };
  return out;
}

/** Computes socket crosshair points in frame pixels for the Review Overlay. */
export function computeInspectPoints(
  rig: RigBundle,
  options: {
    actionName?: string | null;
    directionName?: string | null;
    frameIndex?: number;
    weaponId?: string | null;
    hatId?: string | null;
    showWeapon?: boolean;
    showHeadgear?: boolean;
    gearTweaks?: Record<string, Partial<GearTweakState>> | null;
  } = {},
): InspectPoint[] {
  const view = resolveView(rig, options.actionName, options.directionName);
  if (!view) return [];
  const sockets = socketForFrame(view.entry, view.action, options.frameIndex ?? 0);
  const ov = asOv(rig);
  const activeGearSockets = new Map<string, { gearId: string; ov: ResolvedGearOv; tweak?: Partial<GearTweakState> }>();
  if (options.showWeapon) {
    const w = pickGearEntry(rig, view.action, rig.weapons, 'weapon', options.weaponId);
    if (w && w.socket) activeGearSockets.set(w.socket, { gearId: w.id, ov: resolveGearOv(ov, w), tweak: options.gearTweaks?.[w.id] });
  }
  if (options.showHeadgear) {
    const h = pickGearEntry(rig, view.action, rig.hats, 'hat', options.hatId);
    if (h && h.socket) activeGearSockets.set(h.socket, { gearId: h.id, ov: resolveGearOv(ov, h), tweak: options.gearTweaks?.[h.id] });
  }
  const points: InspectPoint[] = [];
  for (const socketId of Object.keys(sockets)) {
    const pose = sockets[socketId];
    if (!pose) continue;
    const attached = activeGearSockets.get(socketId);
    const dx = (attached?.ov.dx ?? 0) + (attached?.tweak?.dx ?? 0);
    const dy = (attached?.ov.dy ?? 0) + (attached?.tweak?.dy ?? 0);
    points.push({
      id: socketId,
      label: socketId,
      x: pose.x + dx,
      y: pose.y + dy,
      layer: layOf(attached?.tweak?.layer) ?? attached?.ov.layer ?? (pose.layer === 'back' ? 'back' : 'front'),
      isGear: Boolean(attached),
    });
  }
  return points;
}

/**
 * Computes outer non-overlapping capsule positions with elbow leader lines outside the sprite
 * bounding box (left & right margins), plus >= 4x pixel grid flag and foot baseline Y.
 */
export function computeInspectOverlayLayout(
  points: readonly InspectPoint[],
  params: {
    viewportW: number;
    viewportH: number;
    offsetY: number;
    scale: number;
    canvasW?: number;
    canvasH?: number;
    frameW?: number;
    frameH?: number;
    footPixelY?: number;
    flipped?: boolean;
    minTop?: number;
    maxBottom?: number;
    minGap?: number;
    pillHeight?: number;
    margin?: number;
    measureLabel?: (tag: string) => number;
  },
): InspectOverlayLayout {
  const scale = Math.max(0.1, params.scale);
  const frameW = params.frameW ?? params.viewportW;
  const frameH = params.frameH ?? params.viewportH;
  const geom = computeDrawGeometry(params.viewportW, params.viewportH, params.offsetY, scale, frameW, frameH);
  const drawW = params.canvasW ?? geom.canvasW;
  const drawH = params.canvasH ?? geom.canvasH;
  const frameX = Math.round((drawW - geom.drawW) / 2);
  const frameY = Math.round((drawH - geom.canvasH) / 2) + geom.drawY;
  const pillH = params.pillHeight ?? 16;
  const minGap = params.minGap ?? 20;
  const minTop = params.minTop ?? 48;
  const maxBottom = Math.max(minTop + 40, params.maxBottom ?? (drawH - 96));
  const margin = params.margin ?? 8;
  const baselineY = Math.round(frameY + (params.footPixelY ?? frameH) * scale);
  const measure = params.measureLabel ?? ((tag: string) => Math.round(tag.length * 6 + 10));

  const items = points.map((pt) => {
    const localX = params.flipped ? (frameW - pt.x) : pt.x;
    const crossX = Math.round(frameX + localX * scale);
    const crossY = Math.round(frameY + pt.y * scale);
    const tag = `${pt.label} (${Math.round(pt.x)},${Math.round(pt.y)})`;
    const pillW = Math.max(24, Math.round(measure(tag)));
    const side: 'left' | 'right' = localX < frameW / 2 ? 'left' : 'right';
    return { pt, crossX, crossY, tag, pillW, side, centerY: crossY };
  });

  const labels: InspectLeaderLabel[] = [];
  for (const side of ['left', 'right'] as const) {
    const group = items.filter((item) => item.side === side).sort((a, b) => a.crossY - b.crossY);
    if (group.length === 0) continue;
    let prevY = minTop - minGap;
    for (const item of group) {
      item.centerY = Math.max(minTop, Math.max(prevY + minGap, item.crossY));
      prevY = item.centerY;
    }
    let nextY = maxBottom + minGap;
    for (let i = group.length - 1; i >= 0; i--) {
      group[i]!.centerY = Math.min(maxBottom, Math.min(nextY - minGap, group[i]!.centerY));
      nextY = group[i]!.centerY;
    }
    for (const item of group) {
      const pillY = Math.round(item.centerY - pillH / 2);
      const pillX = side === 'left'
        ? Math.max(margin, frameX - 14 - item.pillW)
        : Math.min(drawW - margin - item.pillW, frameX + geom.drawW + 14);
      const anchorX = side === 'left' ? pillX + item.pillW : pillX;
      const elbowX = side === 'left'
        ? Math.max(anchorX + 3, item.crossX - 6)
        : Math.min(anchorX - 3, item.crossX + 6);
      labels.push({
        id: item.pt.id,
        tag: item.tag,
        side,
        isGear: item.pt.isGear,
        crossX: item.crossX,
        crossY: item.crossY,
        elbowX,
        anchorX,
        pillX,
        pillY,
        pillW: item.pillW,
        pillH,
        centerY: item.centerY,
      });
    }
  }

  return {
    pixelGrid: scale >= 4,
    baselineY,
    frameX,
    frameY,
    frameW: geom.drawW,
    frameH: geom.drawH,
    labels,
  };
}

/** Renders frames side-by-side into a horizontal PNG sprite strip canvas at 1x / 2x / 4x. */
export function renderSpriteStripCanvas(
  frames: readonly CanvasLike[],
  options: {
    scale?: number;
    outlineHex?: string | null;
    flipped?: boolean;
    createCanvas?: CanvasFactory;
  } = {},
): CanvasLike {
  if (frames.length === 0) throw new Error('No frames available to export');
  const scale = Math.max(1, Math.min(4, Math.round(options.scale ?? 1)));
  const factory = options.createCanvas || documentCanvasFactory();
  const processed = options.outlineHex
    ? frames.map((frame) => applyUnifiedOutline(frame, options.outlineHex!, factory))
    : frames;
  const frameW = Math.max(...processed.map((f) => f.width));
  const frameH = Math.max(...processed.map((f) => f.height));
  const strip = factory(frameW * processed.length * scale, frameH * scale);
  strip.width = frameW * processed.length * scale;
  strip.height = frameH * scale;
  const ctx = strip.getContext('2d');
  if (!ctx) throw new Error('2D canvas context is unavailable');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, strip.width, strip.height);
  for (let i = 0; i < processed.length; i++) {
    const frame = processed[i]!;
    const dx = i * frameW * scale;
    const canFlip = options.flipped
      && typeof ctx.save === 'function'
      && typeof ctx.translate === 'function'
      && typeof ctx.scale === 'function'
      && typeof ctx.restore === 'function';
    if (canFlip) {
      ctx.save!();
      ctx.translate!(dx + frameW * scale, 0);
      ctx.scale!(-1, 1);
      ctx.drawImage(frame as unknown as CanvasImageSource, 0, 0, frame.width * scale, frame.height * scale);
      ctx.restore!();
    } else {
      ctx.drawImage(frame as unknown as CanvasImageSource, dx, 0, frame.width * scale, frame.height * scale);
    }
  }
  return strip;
}

export function exportSpriteStripDataUrl(
  frames: readonly CanvasLike[],
  options: { scale?: number; outlineHex?: string | null; flipped?: boolean; createCanvas?: CanvasFactory } = {},
): string {
  const strip = renderSpriteStripCanvas(frames, options);
  if (typeof strip.toDataURL !== 'function') throw new Error('Canvas toDataURL is unavailable');
  return strip.toDataURL('image/png');
}

export function exportSpriteStripBlob(
  frames: readonly CanvasLike[],
  options: { scale?: number; outlineHex?: string | null; flipped?: boolean; createCanvas?: CanvasFactory } = {},
): Promise<Blob> {
  const strip = renderSpriteStripCanvas(frames, options);
  return new Promise<Blob>((resolve, reject) => {
    if (typeof strip.toBlob !== 'function') {
      reject(new Error('Canvas toBlob is unavailable'));
      return;
    }
    strip.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('PNG export returned empty blob'));
    }, 'image/png');
  });
}

export interface DecodedVfx {
  id: string;
  label: string;
  frames: CanvasLike[];
  frameDuration: number;
  loop: boolean;
  cell: number;
  frameW: number;
  frameH: number;
  frameCount: number;
}

export function decodeVfxAsset(asset: VfxAsset, lutName: string | undefined, createCanvas: CanvasFactory): DecodedVfx {
  const strip = asset.strip;
  if (!strip || typeof strip.indices !== 'string') throw new Error('VFX asset is missing strip');
  const { cell, stripWidth, stripHeight, frameCount } = resolveStripGeometry(asset.cell, strip, 32, 'VFX');
  const indices = decodeIndices(strip, stripWidth * stripHeight);
  const palette = selectPalette(lutName || DEFAULT_LUT, strip, null);
  const transparentIndex = typeof strip.transparentIndex === 'number' ? strip.transparentIndex : -1;
  const frames: FrameSpec[] = [];
  for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
    frames.push({
      width: cell,
      height: stripHeight,
      layers: [{
        kind: 'vfx',
        width: cell,
        height: stripHeight,
        indices: sliceIndices(indices, stripWidth, frameIndex * cell, cell, stripHeight),
        palette,
        transparentIndex,
      }],
    });
  }
  const plan: FramePlan = {
    actionName: 'vfx',
    directionKey: null,
    directionMirrored: false,
    outfit: '',
    composition: 'layered',
    lut: lutName || DEFAULT_LUT,
    frameCount,
    frameDuration: typeof asset.frameDurationMs === 'number' && asset.frameDurationMs > 0 ? asset.frameDurationMs : 70,
    loop: asset.loop !== false,
    frameW: cell,
    frameH: stripHeight,
    source: 'base',
    outfitIds: [],
    frames,
  };
  return {
    id: typeof asset.id === 'string' ? asset.id : '',
    label: typeof asset.label === 'string' ? asset.label : (typeof asset.id === 'string' ? asset.id : ''),
    frames: renderFramePlan(plan, createCanvas),
    frameDuration: plan.frameDuration,
    loop: plan.loop,
    cell,
    frameW: cell,
    frameH: stripHeight,
    frameCount,
  };
}

export function vfxRefsForFrame(
  action: RigAction | null | undefined,
  frameIndex: number,
  ov?: SlotOvMap | null,
  actionId?: string,
): VfxRef[] {
  const ovVfx = ov?.vfx;
  const refs = actionId && ovVfx && Object.hasOwn(ovVfx, actionId) && Array.isArray(ovVfx[actionId])
    ? ovVfx[actionId]!
    : (action && action.taxonomy && Array.isArray(action.taxonomy.vfxRefs) ? action.taxonomy.vfxRefs : []);
  return refs.filter((ref) => {
    if (!ref || typeof ref.vfxId !== 'string') return false;
    if (typeof ref.triggerFrame === 'number' && frameIndex < ref.triggerFrame) return false;
    if (typeof ref.endFrame === 'number' && frameIndex > ref.endFrame) return false;
    return true;
  });
}

function escapeSnippetAttribute(value: unknown): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export interface IntegrationSnippetInput {
  id?: string;
  action?: string;
  direction?: string;
  palette?: string;
  outfit?: string;
  scale?: number;
  src?: string;
}

export function buildIntegrationSnippet(input: IntegrationSnippetInput): { html: string; js: string } {
  const rigId = String(input.id ?? 'rig');
  const source = input.src || `/api/rigs/${encodeURIComponent(rigId)}`;
  const domId = `pxs-rig-${rigId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const scaleValue = Number.isFinite(Number(input.scale)) && Number(input.scale) > 0 ? Number(input.scale) : 4;
  const action = String(input.action ?? 'idle');
  const direction = String(input.direction ?? 'S');
  const palette = String(input.palette ?? DEFAULT_LUT);
  const outfit = String(input.outfit ?? 'none');
  const htmlAttrs = [
    `id="${escapeSnippetAttribute(domId)}"`,
    `src="${escapeSnippetAttribute(source)}"`,
    `action="${escapeSnippetAttribute(action)}"`,
    `direction="${escapeSnippetAttribute(direction)}"`,
    `palette="${escapeSnippetAttribute(palette)}"`,
    `outfit="${escapeSnippetAttribute(outfit)}"`,
    `scale="${escapeSnippetAttribute(scaleValue)}"`,
  ].join(' ');
  const mountOptions = [
    `action: ${JSON.stringify(action)}`,
    `direction: ${JSON.stringify(direction)}`,
    `palette: ${JSON.stringify(palette)}`,
    `outfit: ${JSON.stringify(outfit)}`,
    `scale: ${scaleValue}`,
  ].join(', ');
  const js = [
    "import { loadRig, mountRig } from 'pxs-gen';",
    `const bundle = await loadRig(${JSON.stringify(source)});`,
    "const canvas = document.createElement('canvas');",
    `canvas.id = ${JSON.stringify(`${domId}-canvas`)};`,
    'document.body.append(canvas);',
    `mountRig(canvas, bundle, { ${mountOptions} });`,
  ].join('\n');
  return { html: `<pxs-rig ${htmlAttrs}></pxs-rig>`, js };
}

export function frameIndexAt(elapsed: number, frameDuration: number, frameCount: number, loop: boolean): number {
  if (frameCount <= 0) return 0;
  const duration = Math.max(1, frameDuration);
  const raw = Math.floor(elapsed / duration);
  if (loop) return ((raw % frameCount) + frameCount) % frameCount;
  return Math.max(0, Math.min(raw, frameCount - 1));
}

export interface PlaybackStep {
  elapsed: number;
  playing: boolean;
}

export function advancePlayback(
  elapsed: number,
  delta: number,
  frameDuration: number,
  frameCount: number,
  loop: boolean,
  playing: boolean,
): PlaybackStep {
  if (!playing || frameCount <= 0) return { elapsed, playing };
  let nextElapsed = elapsed + delta;
  let nextPlaying: boolean = playing;
  if (!loop) {
    const lastStart = Math.max(0, frameCount - 1) * frameDuration;
    if (nextElapsed >= lastStart + frameDuration) {
      nextElapsed = lastStart;
      nextPlaying = false;
    }
  }
  return { elapsed: nextElapsed, playing: nextPlaying };
}

export interface ViewportSize {
  viewportW: number;
  viewportH: number;
  offsetY: number;
}

export function computeViewport(rig: RigBundle): ViewportSize {
  const viewport = rig.viewport && typeof rig.viewport === 'object' ? rig.viewport : {};
  const cell = typeof rig.cell === 'number' && Number.isFinite(rig.cell) && rig.cell > 0
    ? Math.min(MAX_FRAME_DIMENSION, Math.floor(rig.cell))
    : 64;
  const rawWidth = typeof viewport.width === 'number' && Number.isFinite(viewport.width) && viewport.width > 0 ? viewport.width : cell;
  const rawHeight = typeof viewport.height === 'number' && Number.isFinite(viewport.height) && viewport.height > 0 ? viewport.height : rawWidth;
  const viewportW = Math.min(MAX_VIEWPORT_DIMENSION, rawWidth);
  const viewportH = Math.min(MAX_VIEWPORT_DIMENSION, rawHeight);
  const rawOffset = typeof viewport.baseOffsetY === 'number' && Number.isFinite(viewport.baseOffsetY) ? viewport.baseOffsetY : 0;
  const offsetY = Math.max(-MAX_VIEWPORT_DIMENSION, Math.min(MAX_VIEWPORT_DIMENSION, rawOffset));
  return { viewportW, viewportH, offsetY };
}

export function defaultScaleForViewport(viewportW: number, viewportH: number, maxCanvas = 240, maxScale = 6): number {
  return Math.max(1, Math.min(maxScale, Math.floor(maxCanvas / Math.max(1, viewportW, viewportH))));
}

export interface DrawGeometry extends ViewportSize {
  scale: number;
  canvasW: number;
  canvasH: number;
  frameW: number;
  frameH: number;
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
}

export function computeDrawGeometry(
  viewportW: number,
  viewportH: number,
  offsetY: number,
  scale: number,
  frameW: number,
  frameH: number,
): DrawGeometry {
  const safeScale = Math.max(0.1, scale);
  return {
    viewportW,
    viewportH,
    offsetY,
    scale: safeScale,
    canvasW: Math.max(1, Math.round(viewportW * safeScale)),
    canvasH: Math.max(1, Math.round(viewportH * safeScale)),
    frameW,
    frameH,
    drawX: Math.max(0, Math.round(((viewportW - frameW) / 2) * safeScale)),
    drawY: Math.round(offsetY * safeScale),
    drawW: Math.max(1, Math.round(frameW * safeScale)),
    drawH: Math.max(1, Math.round(frameH * safeScale)),
  };
}

export interface RigPlayerOptions {
  document?: Document;
  createCanvas?: CanvasFactory;
  maxScale?: number;
  minScale?: number;
  scale?: number;
  vfxBank?: VfxBank | null;
  onFrame?: (frameIndex: number, frameCount: number) => void;
}

export interface SetRigOptions {
  actionName?: string | null;
  directionName?: string | null;
  outfitName?: string | null;
  lutName?: string | null;
  keepScale?: boolean;
}

interface CachedFrames {
  plan: FramePlan;
  frames: CanvasLike[];
}

export class RigPlayer {
  readonly canvas: CanvasLike;
  readonly ctx: Canvas2DContextLike;
  private readonly createCanvas: CanvasFactory;
  private readonly maxScale: number;
  private readonly minScale: number;
  private readonly onFrame?: (frameIndex: number, frameCount: number) => void;
  rig: RigBundle | null = null;
  actionName: string | null = null;
  directionKey: string | null = null;
  requestedOutfit = '';
  lut = DEFAULT_LUT;
  scale = 1;
  playing = true;
  flipped = false;
  directionMirrored = false;
  playbackSpeed = 1;

  get effectiveFlipped(): boolean {
    return this.directionMirrored !== this.flipped;
  }
  forceLoop = false;
  showWeapon = false;
  showHeadgear = false;
  showVfx = false;
  weaponId: string | null = null;
  hatId: string | null = null;
  onionSkin = false;
  onionPrevColor = '#38bdf8';
  onionNextColor = '#f59e0b';
  outlinePreset: OutlinePreset = 'none';
  outlineBackdrop = 'darkroom';
  gearTweaks: Record<string, GearTweakState> = {};
  comparingOriginal = false;
  hairVisibility: HairLayerVisibility = {};
  vfxOverlay: VfxOverlaySpec | null = null;
  vfxOverlayFrame: number | null = null;
  vfxBank: VfxBank | null = null;
  elapsed = 0;
  lastTs = 0;
  raf = 0;
  plan: FramePlan | null = null;
  frames: CanvasLike[] = [];
  frameDuration = 180;
  loop = true;
  frameW = 0;
  frameH = 0;
  viewportW = 64;
  viewportH = 64;
  offsetY = 0;
  private cache = new Map<string, CachedFrames>();
  private postCache = new Map<string, CanvasLike>();

  constructor(canvas: CanvasLike, options: RigPlayerOptions = {}) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context is unavailable');
    this.ctx = ctx;
    this.createCanvas = options.createCanvas || documentCanvasFactory(options.document);
    this.maxScale = typeof options.maxScale === 'number' && options.maxScale > 0 ? options.maxScale : MAX_ZOOM;
    this.minScale = typeof options.minScale === 'number' && options.minScale > 0 ? options.minScale : 1;
    this.scale = typeof options.scale === 'number' && options.scale > 0 ? options.scale : 1;
    this.vfxBank = options.vfxBank ?? null;
    this.onFrame = options.onFrame;
  }

  setRig(rig: RigBundle, options: SetRigOptions = {}): void {
    const actions = actionNames(rig);
    if (actions.length === 0) throw new Error('rig has no actions');
    this.stop();
    this.rig = rig;
    this.cache.clear();
    this.postCache.clear();
    this.weaponId = null;
    this.hatId = null;
    this.gearTweaks = {};
    this.comparingOriginal = false;
    this.hairVisibility = {};
    this.vfxOverlay = null;
    this.vfxOverlayFrame = null;
    const actionName = options.actionName && actions.includes(options.actionName)
      ? options.actionName
      : (actions.includes('idle') ? 'idle' : actions[0]!);
    const geom = computeViewport(rig);
    this.viewportW = geom.viewportW;
    this.viewportH = geom.viewportH;
    this.offsetY = geom.offsetY;
    this.lut = options.lutName || DEFAULT_LUT;
    this.requestedOutfit = options.outfitName || '';
    this.actionName = actionName;
    this.directionKey = this.pickDirection(actionName, options.directionName || null);
    this.directionMirrored = false;
    if (!options.keepScale) {
      this.scale = Math.max(this.minScale, Math.min(this.maxScale, defaultScaleForViewport(this.viewportW, this.viewportH, 240, this.maxScale)));
    }
    this.elapsed = 0;
    this.lastTs = 0;
    this.playing = true;
    this.applyFrames();
    this.draw();
  }

  private pickDirection(actionName: string, preferred: string | null): string | null {
    const action = this.rig && this.rig.actions ? this.rig.actions[actionName] : undefined;
    const dirs = directionKeys(action);
    if (dirs.length === 0) return null;
    if (preferred && dirs.includes(preferred)) return preferred;
    return dirs.includes('S') ? 'S' : dirs[0]!;
  }

  actions(): string[] {
    return actionNames(this.rig);
  }

  directions(): string[] {
    const action = this.rig && this.rig.actions && this.actionName ? this.rig.actions[this.actionName] : undefined;
    return directionKeys(action);
  }

  outfits(): string[] {
    return this.plan ? this.plan.outfitIds.slice() : [];
  }

  resolvedOutfit(): string {
    return this.plan ? this.plan.outfit : '';
  }

  resolvedComposition(): 'complete' | 'layered' {
    return this.plan ? this.plan.composition : 'layered';
  }

  frameCount(): number {
    return this.frames.length;
  }

  selectAction(name: string): void {
    if (!this.rig) return;
    if (!this.actions().includes(name)) return;
    this.actionName = name;
    this.directionKey = this.pickDirection(name, this.directionKey);
    this.elapsed = 0;
    this.lastTs = 0;
    this.applyFrames();
    this.draw();
  }

  selectDirection(key: string, options?: { preserveElapsed?: boolean }): void {
    if (!this.rig || !this.actionName) return;
    if (!this.directions().includes(key)) return;
    this.directionKey = key;
    if (options?.preserveElapsed === true) {
      this.applyFrames();
      const total = Math.max(1, this.frames.length * this.frameDuration);
      if (this.elapsed >= total) this.elapsed %= total;
    } else {
      this.elapsed = 0;
      this.lastTs = 0;
      this.applyFrames();
    }
    this.draw();
  }

  selectOutfit(name: string): void {
    this.requestedOutfit = name || '';
    this.elapsed = 0;
    this.lastTs = 0;
    this.applyFrames();
    this.draw();
  }

  selectLut(name: string): void {
    this.lut = name || DEFAULT_LUT;
    this.elapsed = 0;
    this.lastTs = 0;
    this.applyFrames();
    this.draw();
  }

  setScale(scale: number): void {
    const parsed = Number(scale);
    if (!Number.isFinite(parsed) || parsed < this.minScale) return;
    this.scale = Math.min(this.maxScale, parsed);
    this.draw();
  }

  setShowWeapon(value: boolean): void {
    this.showWeapon = Boolean(value);
    this.refreshFrames();
  }

  setShowHeadgear(value: boolean): void {
    this.showHeadgear = Boolean(value);
    this.refreshFrames();
  }

  setShowVfx(value: boolean): void {
    this.showVfx = Boolean(value);
    this.refreshFrames();
  }

  listWeapons(): GearListEntry[] {
    return listWeapons(this.rig);
  }

  setWeaponId(id: string | null): void {
    this.weaponId = id && id.length > 0 ? id : null;
    this.showWeapon = Boolean(this.weaponId);
    this.refreshFrames(true);
  }

  setHatId(id: string | null): void {
    this.hatId = id && id.length > 0 ? id : null;
    this.showHeadgear = Boolean(this.hatId);
    this.refreshFrames(true);
  }

  setPlaybackSpeed(speed: number): void {
    const num = Number(speed);
    if (!Number.isFinite(num) || num <= 0) return;
    this.playbackSpeed = Math.max(0.1, Math.min(4, num));
  }

  setForceLoop(enabled: boolean): void {
    this.forceLoop = Boolean(enabled);
  }

  effectiveLoop(): boolean {
    return this.loop || this.forceLoop;
  }

  setOnionSkin(enabled: boolean): void {
    this.onionSkin = Boolean(enabled);
    this.draw();
  }

  setOnionColors(prevHex: string, nextHex: string): void {
    if (prevHex) this.onionPrevColor = prevHex;
    if (nextHex) this.onionNextColor = nextHex;
    this.postCache.clear();
    if (this.onionSkin) this.draw();
  }

  setOutlinePreset(preset: OutlinePreset, backdrop?: string): void {
    this.outlinePreset = preset;
    if (backdrop) this.outlineBackdrop = backdrop;
    this.postCache.clear();
    this.draw();
  }

  setOutlineBackdrop(backdrop: string): void {
    if (this.outlineBackdrop === backdrop) return;
    this.outlineBackdrop = backdrop;
    if (this.outlinePreset === 'auto') {
      this.postCache.clear();
      this.draw();
    }
  }

  setGearTweak(gearId: string, tweak: Partial<GearTweakState>): void {
    const prev = this.gearTweaks[gearId] || { dx: 0, dy: 0, layer: null };
    this.gearTweaks[gearId] = {
      dx: typeof tweak.dx === 'number' && Number.isFinite(tweak.dx) ? Math.round(tweak.dx) : prev.dx,
      dy: typeof tweak.dy === 'number' && Number.isFinite(tweak.dy) ? Math.round(tweak.dy) : prev.dy,
      layer: tweak.layer !== undefined ? tweak.layer : prev.layer,
    };
    this.refreshFrames(true);
  }

  resetGearTweak(gearId: string): void {
    delete this.gearTweaks[gearId];
    this.refreshFrames(true);
  }

  clearGearTweaks(): void {
    this.gearTweaks = {};
    this.refreshFrames(true);
  }

  setComparingOriginal(comparing: boolean): void {
    const next = Boolean(comparing);
    if (this.comparingOriginal === next) return;
    this.comparingOriginal = next;
    this.refreshFrames(true);
  }

  setHairLayerVisibility(layer: HairLayerName, visible: boolean): void {
    this.hairVisibility[layer] = Boolean(visible);
    this.refreshFrames(true);
  }

  setVfxOverlay(spec: VfxOverlaySpec | null): void {
    this.vfxOverlay = spec && spec.vfxId ? { ...spec } : null;
    this.refreshFrames(true);
  }

  setVfxOverlayFrame(frame: number | null): void {
    this.vfxOverlayFrame = typeof frame === 'number' && Number.isFinite(frame) ? Math.floor(frame) : null;
    if (this.vfxOverlay) this.refreshFrames(true);
  }

  getInspectPoints(): InspectPoint[] {
    if (!this.rig) return [];
    return computeInspectPoints(this.rig, {
      actionName: this.actionName,
      directionName: this.directionKey,
      frameIndex: this.currentFrameIndex(),
      weaponId: this.weaponId,
      hatId: this.hatId,
      showWeapon: this.showWeapon,
      showHeadgear: this.showHeadgear,
      gearTweaks: this.comparingOriginal ? null : this.gearTweaks,
    });
  }

  exportSpriteStrip(scale: 1 | 2 | 4 = 1): CanvasLike {
    const outlineHex = this.comparingOriginal ? null : resolveOutlineHex(this.outlinePreset, this.outlineBackdrop);
    return renderSpriteStripCanvas(this.frames, {
      scale,
      outlineHex,
      flipped: this.effectiveFlipped,
      createCanvas: this.createCanvas,
    });
  }

  exportSpriteStripDataUrl(scale: 1 | 2 | 4 = 1): string {
    const outlineHex = this.comparingOriginal ? null : resolveOutlineHex(this.outlinePreset, this.outlineBackdrop);
    return exportSpriteStripDataUrl(this.frames, {
      scale,
      outlineHex,
      flipped: this.effectiveFlipped,
      createCanvas: this.createCanvas,
    });
  }

  setFlip(value: boolean): void {
    this.flipped = Boolean(value);
    this.draw();
  }

  toggleFlip(): boolean {
    this.flipped = !this.flipped;
    this.draw();
    return this.flipped;
  }

  private refreshFrames(preserveElapsed = false): void {
    if (!preserveElapsed) {
      this.elapsed = 0;
      this.lastTs = 0;
    }
    this.postCache.clear();
    this.applyFrames();
    this.draw();
  }

  private currentCacheKey(): string {
    const tweakKey = this.comparingOriginal ? 'orig' : JSON.stringify(this.gearTweaks);
    const hairKey = JSON.stringify(this.hairVisibility);
    const ovKey = this.vfxOverlay ? `${this.vfxOverlay.vfxId}:${this.vfxOverlay.socket || ''}:${this.vfxOverlay.layer || ''}:${this.vfxOverlay.triggerFrame || 0}:${this.vfxOverlay.dx || 0}:${this.vfxOverlay.dy || 0}:${this.vfxOverlayFrame ?? ''}` : '-';
    return [
      this.actionName,
      this.directionKey || '-',
      this.lut,
      this.requestedOutfit || '-',
      this.showWeapon ? `w:${this.weaponId || '*'}` : '-',
      this.showHeadgear ? `h:${this.hatId || '*'}` : '-',
      this.showVfx ? 'v' : '-',
      tweakKey,
      hairKey,
      ovKey,
    ].join('|');
  }

  private applyFrames(): void {
    if (!this.rig || !this.actionName) return;
    const key = this.currentCacheKey();
    let entry = this.cache.get(key);
    if (!entry) {
      if (this.cache.size > 24) this.cache.clear();
      const plan = buildFramePlan(this.rig, {
        actionName: this.actionName,
        directionName: this.directionKey,
        outfitName: this.requestedOutfit,
        lutName: this.lut,
        showWeapon: this.showWeapon,
        showHeadgear: this.showHeadgear,
        showVfx: this.showVfx,
        vfxBank: this.vfxBank,
        weaponId: this.weaponId,
        hatId: this.hatId,
        gearTweaks: this.comparingOriginal ? null : this.gearTweaks,
        hairVisibility: this.hairVisibility,
        vfxOverlay: this.vfxOverlay,
        vfxOverlayFrame: this.vfxOverlayFrame,
      });
      const frames = renderFramePlan(plan, this.createCanvas);
      entry = { plan, frames };
      this.cache.set(key, entry);
    }
    this.plan = entry.plan;
    this.frames = entry.frames;
    this.frameDuration = entry.plan.frameDuration;
    this.loop = entry.plan.loop;
    this.frameW = entry.plan.frameW;
    this.frameH = entry.plan.frameH;
    this.directionMirrored = entry.plan.directionMirrored;
    if (entry.plan.directionKey && entry.plan.directionKey !== this.directionKey) {
      this.directionKey = entry.plan.directionKey;
    }
  }

  currentFrameIndex(): number {
    return frameIndexAt(this.elapsed, this.frameDuration, this.frames.length, this.effectiveLoop());
  }

  private postFrame(kind: 'outline' | 'prev' | 'next', index: number, source: CanvasLike, colorHex: string): CanvasLike {
    const cacheKey = `${kind}|${this.currentCacheKey()}|${index}|${colorHex}`;
    const hit = this.postCache.get(cacheKey);
    if (hit) return hit;
    if (this.postCache.size > 48) this.postCache.clear();
    const out = kind === 'outline'
      ? applyUnifiedOutline(source, colorHex, this.createCanvas)
      : tintCanvas(source, colorHex, this.createCanvas);
    this.postCache.set(cacheKey, out);
    return out;
  }

  draw(): void {
    if (this.frames.length === 0) return;
    const count = this.frames.length;
    const index = Math.max(0, Math.min(count - 1, this.currentFrameIndex()));
    const rawFrame = this.frames[index]!;
    const outlineHex = this.comparingOriginal ? null : resolveOutlineHex(this.outlinePreset, this.outlineBackdrop);
    const frame = outlineHex ? this.postFrame('outline', index, rawFrame, outlineHex) : rawFrame;
    const geom = computeDrawGeometry(this.viewportW, this.viewportH, this.offsetY, this.scale, this.frameW, this.frameH);
    if (this.canvas.width !== geom.canvasW || this.canvas.height !== geom.canvasH) {
      this.canvas.width = geom.canvasW;
      this.canvas.height = geom.canvasH;
    }
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.clearRect(0, 0, geom.canvasW, geom.canvasH);
    const canFlip = this.effectiveFlipped
      && typeof this.ctx.save === 'function'
      && typeof this.ctx.translate === 'function'
      && typeof this.ctx.scale === 'function'
      && typeof this.ctx.restore === 'function';
    if (canFlip) {
      this.ctx.save!();
      this.ctx.translate!(geom.canvasW, 0);
      this.ctx.scale!(-1, 1);
    }
    const hasAlpha = typeof this.ctx.globalAlpha === 'number';
    if (this.onionSkin && count > 1) {
      const prevIdx = (index - 1 + count) % count;
      const nextIdx = (index + 1) % count;
      const prevTinted = this.postFrame('prev', prevIdx, this.frames[prevIdx]!, this.onionPrevColor);
      const nextTinted = this.postFrame('next', nextIdx, this.frames[nextIdx]!, this.onionNextColor);
      if (hasAlpha) this.ctx.globalAlpha = 0.34;
      this.ctx.drawImage(prevTinted as unknown as CanvasImageSource, geom.drawX, geom.drawY, geom.drawW, geom.drawH);
      if (hasAlpha) this.ctx.globalAlpha = 0.28;
      this.ctx.drawImage(nextTinted as unknown as CanvasImageSource, geom.drawX, geom.drawY, geom.drawW, geom.drawH);
      if (hasAlpha) this.ctx.globalAlpha = 1;
    }
    this.ctx.drawImage(frame as unknown as CanvasImageSource, geom.drawX, geom.drawY, geom.drawW, geom.drawH);
    if (canFlip) this.ctx.restore!();
    if (this.onFrame) this.onFrame(index, count);
  }

  play(): boolean {
    if (!this.playing) {
      const count = this.frames.length;
      if (!this.effectiveLoop() && this.elapsed >= this.frameDuration * Math.max(0, count - 1)) this.elapsed = 0;
      this.lastTs = 0;
    }
    this.playing = true;
    this.startLoop();
    return true;
  }

  pause(): boolean {
    this.playing = false;
    return false;
  }

  toggle(): boolean {
    return this.playing ? this.pause() : this.play();
  }

  stepFrame(delta = 1): void {
    this.playing = false;
    const count = this.frames.length;
    if (count === 0) return;
    const current = this.currentFrameIndex();
    const next = ((current + delta) % count + count) % count;
    this.elapsed = next * this.frameDuration;
    this.lastTs = 0;
    this.draw();
  }

  seekFrame(index: number, keepPlaying = false): void {
    if (!keepPlaying) this.playing = false;
    const count = this.frames.length;
    if (count === 0) return;
    const target = Math.max(0, Math.min(count - 1, Math.floor(index)));
    this.elapsed = target * this.frameDuration;
    this.lastTs = 0;
    this.draw();
  }

  setFrameIndex(index: number, keepPlaying = false): void {
    this.seekFrame(index, keepPlaying);
  }

  startLoop(): void {
    if (this.raf || !this.rig) return;
    if (typeof requestAnimationFrame !== 'function') return;
    this.raf = requestAnimationFrame((timestamp) => this.tick(timestamp));
  }

  tick(timestamp: number): void {
    this.raf = 0;
    if (this.lastTs === 0) this.lastTs = timestamp;
    const delta = Math.min(250, Math.max(0, timestamp - this.lastTs));
    this.lastTs = timestamp;
    if (this.playing && this.frames.length > 0) {
      const before = this.currentFrameIndex();
      const step = advancePlayback(
        this.elapsed,
        delta * this.playbackSpeed,
        this.frameDuration,
        this.frames.length,
        this.effectiveLoop(),
        this.playing,
      );
      this.elapsed = step.elapsed;
      this.playing = step.playing;
      const after = this.currentFrameIndex();
      if (after !== before || !this.playing) this.draw();
    }
    if (this.rig && this.playing) {
      this.raf = requestAnimationFrame((nextTimestamp) => this.tick(nextTimestamp));
    }
  }

  stop(): void {
    if (this.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
}
