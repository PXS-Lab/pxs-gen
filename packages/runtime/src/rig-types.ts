/**
 * Serialized `pxs-rig-character/1` contract mirrored for the zero-dep runtime.
 *
 * Structural copy of the workspace rig pipeline/profile/slot types so the
 * runtime package never imports `@pxs-gen/pipeline`. Indexed sprites/layers
 * carry an optional `codec`; omitting it means legacy `raw-b64/1`.
 */

import type { ActionTaxonomySpec, WeaponClass } from './action-taxonomy.ts';
import type { VfxBank, VfxRef } from './vfx-types.ts';

export type RigIndicesCodec = 'raw-b64/1' | 'rle-b64/1';

export type Rgb = readonly [number, number, number];
export type SemanticGroup = 'hair' | 'skin' | 'outfit' | 'accent' | 'outline';
export type PalettePresetName = 'original' | 'ember' | 'frost' | 'forest';

export interface PaletteLutSet {
  original: Rgb[];
  ember: Rgb[];
  frost: Rgb[];
  forest: Rgb[];
  [preset: string]: Rgb[];
}

export type RigProfileId = 'side_chibi_64' | 'chibi_32' | 'chibi_32_iso8' | 'cozy_48' | 'cozy_48_iso8' | 'studio_64' | 'studio_64_iso8' | 'heroic_128' | 'heroic_128_iso8' | 'heroic_256' | 'heroic_256_iso8' | 'quad_pet_64';
export type SocketId = 'hand_R' | 'hand_L' | 'weapon_float' | 'back' | 'head_top' | 'neck' | 'mouth';
export type EquipmentSlotId = 'hand_R' | 'hand_L' | 'weapon_float' | 'back' | 'headgear' | 'neck' | 'mouth';
export type EquipmentSlotLoadout = Partial<Record<EquipmentSlotId, string | null>>;
export type WeaponGrip = '1h' | '2h' | 'offhand' | 'float';
export type SocketLayer = 'back' | 'front';
/** 'helmet' is deprecated and retained for decoder compatibility; prefer outfit headOcclude. */
export type HairOcclusionMode = 'helmet' | 'hat' | 'accessory';
export type WeaponCarryMode = 'float' | 'back' | 'hand';
export type ActionWeaponSocket = 'weapon_float' | 'hand_R';
export type MountKind = 'weapon_grip' | 'weapon_float' | 'headwear' | 'back';
export type RigLayerKey =
  | 'back'
  | 'hair_back'
  | 'base_body'
  | 'outfit'
  | 'hair_bangs'
  | 'hair_top'
  | 'front'
  | 'outline';

/** Direction code (`R`/`L` for side2, `S`/`E`/`N`/`W` for topdown4/iso8). */
export type RigDirection = string;

export interface SocketPose {
  x: number;
  y: number;
  z: number;
  angleDeg: number;
  layer: SocketLayer;
}

export interface FrameSockets {
  frame: number;
  sockets: Partial<Record<SocketId, SocketPose>>;
}

/**
 * Equipment slot declaration. `acceptsGrip`, `acceptsClasses`, and `defaultLayer` are declarative
 * authoring/UI metadata. At runtime, the player enforces `gear.compatibleSlots` when declared,
 * rejects equipping the same non-dual item ID in multiple slots simultaneously, and applies the
 * two locked 2H rules (a 2h weapon in `hand_R` vacates slots with `reservedByTwoHand`, and a 2h
 * `hand_L` assignment vacates `hand_R`).
 */
export interface EquipmentSlotSpec {
  id: EquipmentSlotId;
  label: string;
  socket: SocketId;
  kind: 'weapon' | 'hat' | 'accessory' | 'back';
  acceptsGrip?: readonly WeaponGrip[];
  acceptsClasses?: readonly WeaponClass[];
  /** When true, a two-handed `hand_R` assignment vacates this slot. */
  reservedByTwoHand?: boolean;
  defaultLayer: SocketLayer;
}

export interface BundleSlotSchema {
  sockets: readonly SocketId[];
  equipmentSlots: readonly EquipmentSlotSpec[];
  primaryWeaponSlot: EquipmentSlotId | null;
  supportsSwappableHead: boolean;
}

export interface SerializedIndexedSprite {
  width: number;
  height: number;
  transparentIndex: number;
  /** Base64-encoded palette indices, row-major (see `codec`). */
  indices: string;
  /** Encoding of `indices`; omitted means `raw-b64/1`. */
  codec?: RigIndicesCodec;
  palette: Rgb[];
  groups: SemanticGroup[];
  luts: PaletteLutSet;
}

export interface SerializedIndexedLayer {
  width: number;
  height: number;
  transparentIndex: number;
  /** Base64-encoded palette indices, row-major; indices refer to the parent palette. */
  indices: string;
  /** Encoding of `indices`; omitted means `raw-b64/1`. */
  codec?: RigIndicesCodec;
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
  /** Outfit composition mode; absent defaults to 'layered' for backward compatibility. */
  composition?: 'complete' | 'layered';
  /** Outfit coverage; defaults to 'body'. */
  coverage?: 'body' | 'full_head';
  /** Hair/head occlusion; defaults to 'none' for body and 'full' for full_head. */
  headOcclude?: 'none' | 'top' | 'full';
  /** Suppress headwear attachments; defaults to true for full_head. */
  suppressesHeadgear?: boolean;
}

export interface SerializedActionDirection {
  /** Horizontal base_body indexed strip: width = cell*frameCount, height = cell. */
  strip: SerializedIndexedSprite;
  /** Hair layers with their own palette/LUT. */
  hairLayers?: SerializedHairLayers;
  /** Outfit layers keyed by outfit id; each frame is transparent above neckY. */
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
  /** Canonical-direction views keyed by direction code (mirrors are derived). */
  directions: Record<string, SerializedActionDirection>;
  strip?: undefined;
  hairLayers?: undefined;
  outfits?: undefined;
  sockets?: undefined;
  zOrder?: undefined;
}

export type SerializedAction = SerializedActionSingle | SerializedActionMulti;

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
  hairMode?: HairOcclusionMode;
  /** Legacy pre-hairMode flag (true -> 'hat', false -> 'accessory'). */
  hidesHairTop?: boolean;
  sprite: SerializedIndexedSprite;
}

export interface RigTelemetry {
  extraction?: Record<string, {
    leak_pct: number;
    var_score: number;
    floatingFootAlert: boolean;
    nativePitch?: readonly [number, number];
    frames: Array<{ frame: number; h: number; w: number; y0?: number; y1?: number; footY?: number | null }>;
  }>;
  gear?: Record<string, {
    nativeSize: [number, number];
    targetSize: [number, number];
    step: [number, number];
    leak_pct: number;
  }>;
  palette?: {
    colors: number;
    mse: number;
    maxError: number;
    groups: Record<SemanticGroup, number>;
  };
  layerAlign?: {
    hair: Record<string, Array<{ dx: number; dy: number }>>;
    outfits: Record<string, Record<string, Array<{ dx: number; dy: number }>>>;
  };
}

export type RigSlotId = 'weapon' | 'weapon_float' | 'headgear' | 'hair_top' | 'hand_R' | 'hand_L' | 'back';

export interface SlotPoint {
  x?: number;
  y?: number;
}

export interface GearAllOverride {
  offset?: SlotPoint;
  anchor?: SlotPoint;
  rotationDeg?: number;
  layer?: SocketLayer;
  scale?: number;
}

export interface ItemAllOverride extends GearAllOverride {
  hairMode?: HairOcclusionMode;
  /** Legacy pre-hairMode flag (true -> 'hat', false -> 'accessory'). */
  hidesHairTop?: boolean;
  /** Weapon carry override: float (weapon_float), back, hand (hand_R). */
  carryMode?: WeaponCarryMode;
}

export interface FrameSlotOverride {
  dx?: number;
  dy?: number;
  angleDeg?: number;
  layer?: SocketLayer;
}

export interface SlotOverride {
  all?: GearAllOverride;
  frames?: Record<string, Record<string, FrameSlotOverride>>;
}

export interface ItemOverride {
  all?: ItemAllOverride;
  frames?: Record<string, Record<string, FrameSlotOverride>>;
}

export interface SlotOverrides {
  schemaVersion: 'pxs-slot-overrides/1';
  slots: Partial<Record<RigSlotId, SlotOverride>>;
  items?: Record<string, ItemOverride>;
  vfx?: Record<string, VfxRef[]>;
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
  /** Outfit catalog (Base only/none is implicit and not listed). */
  outfits: Record<string, SerializedOutfitInfo>;
  defaultOutfit?: string;
  telemetry: RigTelemetry;
  /** Optional anatomical socket/equipment-slot topology; absent means legacy humanoid. */
  slotSchema?: BundleSlotSchema;
  /** Optional persisted slot calibration. */
  slotOverrides?: SlotOverrides;
  /** Optional VFX assets referenced by action taxonomy frames. */
  vfxBank?: VfxBank;
  /** Defaults to true when a VFX bank is present. */
  showVfx?: boolean;
}

export interface RigRenderState {
  actionId: string;
  direction: RigDirection;
  frameIndex: number;
  frameCount: number;
  elapsedMs: number;
  finished: boolean;
}

export interface RigDirectionMirror {
  from: string;
  to: string;
  flipX: boolean;
}

export interface RigDirectionTable {
  codes: readonly string[];
  canonical: readonly string[];
  mirror: readonly RigDirectionMirror[];
}

export interface ResolvedActionDirection {
  key: string;
  mirrored: boolean;
  view: SerializedActionDirection;
}

export interface ResolvedGearTransform {
  dx: number;
  dy: number;
  offsetX: number;
  offsetY: number;
  anchorX: number;
  anchorY: number;
  rotationDeg: number;
  layer: SocketLayer;
  scale: number;
  hairMode: HairOcclusionMode;
}

export interface ResolvedHairTopTransform {
  dx: number;
  dy: number;
  anchor: { x: number; y: number };
  rotationDeg: number;
  layer: SocketLayer;
  scale: number;
  /** True when the effective transform differs from the identity layer placement. */
  active: boolean;
}
