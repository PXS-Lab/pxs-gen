/**
 * Normative pxs-gen/2.0 bundle, base and action-library types.
 */

import type {
  ACTION_LIB_VERSION,
  BASE_ID,
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  GENERIC_VFX_IDS,
  LAYER_GROUPS,
  POSE_VARIANTS,
  PRESET_ACTION_IDS,
  SLOT_ANCHORS,
} from './constants.ts';

export type V2SchemaVersion = 'pxs-gen/2.0';
export type ActionExtensionSchemaVersion = 'pxs-action-ext/2.0';

export type BodySlot = typeof BODY_SLOTS[number];
export type EquipmentSlot = typeof EQUIPMENT_SLOTS[number];
export type CharacterSlot = BodySlot | EquipmentSlot;
export type LayerGroup = typeof LAYER_GROUPS[number];
export type PoseVariant = typeof POSE_VARIANTS[number];
export type PresetActionId = typeof PRESET_ACTION_IDS[number];
export type OutlineStyle = 'classic_ink' | 'sel_out_unified';
export type Point2 = readonly [number, number];
export type JointId = 'neck' | 'shoulder_l' | 'shoulder_r' | 'elbow_l' | 'elbow_r' |
  'hip_l' | 'hip_r' | 'knee_l' | 'knee_r';
export type GenericVfxId = typeof GENERIC_VFX_IDS[number];

export type RampTier = 'outline' | 'deep' | 'dark' | 'mid' | 'light' | 'highlight';
/** Length 3 = [dark, mid, light]; length 6 = [outline, deep, dark, mid, light, highlight]. */
export type ColorRamp = readonly [string, string, string]
  | readonly [string, string, string, string, string, string];
export type PaletteMaterial = 'primary' | 'skin' | 'hair' | 'metal' | 'wood' | 'cloth'
  | 'under' | 'trim' | 'accent' | 'gem' | 'glow' | 'vfx' | 'beta';

export interface PoseRaster {
  grid: readonly string[];
  anchor: Point2;
}

export interface PartRaster {
  default: PoseRaster;
  poses?: Readonly<Partial<Record<PoseVariant, PoseRaster>>>;
}

export interface V2Part {
  id: string;
  slot: CharacterSlot | 'vfx';
  raster: PartRaster;
  hidesHair?: boolean;
  noOutline?: boolean;
  attackOnly?: boolean;
  vfxId?: GenericVfxId;
  symbols?: Readonly<Partial<Record<'1' | '2' | '3' | '4' | '5' | '6', PaletteMaterial>>>;
}

export interface V2Palette {
  ramps: Readonly<Record<string, ColorRamp>>;
  materials?: Readonly<Partial<Record<Exclude<PaletteMaterial, 'primary'>, string>>>;
  slotRamps: Readonly<Partial<Record<CharacterSlot, string>>>;
  vfxRamps?: Readonly<Partial<Record<GenericVfxId, string>>>;
  outline: OutlineStyle;
  ink: string;
}

export interface V2Bundle {
  schemaVersion: V2SchemaVersion;
  id: string;
  base: typeof BASE_ID;
  actionLib: typeof ACTION_LIB_VERSION;
  palette: V2Palette;
  parts: Readonly<Partial<Record<CharacterSlot, V2Part>>>;
  vfxParts?: Readonly<Record<string, V2Part>>;
  equipment: Readonly<Partial<Record<EquipmentSlot, string>>>;
  vfx?: Readonly<Partial<Record<GenericVfxId, string>>>;
  actionExtensions?: readonly ActionExtension[];
}

export type LayerTransform = Readonly<{
  dx?: number;
  dy?: number;
  variant?: PoseVariant;
  hidden?: boolean;
  partOverride?: string | null;
}>;

export interface ActionFrame {
  durationMs: number;
  layers: Readonly<Partial<Record<LayerGroup, LayerTransform>>>;
}

export interface ActionExtension {
  schemaVersion: ActionExtensionSchemaVersion;
  id: string;
  name: string;
  loop: boolean;
  frames: readonly ActionFrame[];
  layers?: readonly LayerGroup[];
}

export interface Humanoid64Base {
  id: typeof BASE_ID;
  version: 2;
  canvas: 64;
  groundY: 50;
  bodyParts: Readonly<Record<BodySlot, V2Part>>;
  poses: readonly PoseVariant[];
  layers: readonly LayerGroup[];
  slotAnchors: typeof SLOT_ANCHORS;
  protectedJoints: Readonly<Record<'shoulder_l' | 'shoulder_r' | 'hip_l' | 'hip_r', Point2>>;
  protectedJointRules: Readonly<Record<'shoulder_l' | 'shoulder_r' | 'hip_l' | 'hip_r', {
    forbidden: readonly LayerGroup[];
    conditional: readonly LayerGroup[];
  }>>;
  joints: Readonly<Record<JointId, Point2>>;
  jointAdjacency: readonly (readonly [JointId, JointId])[];
  defaultRamps: Readonly<Record<
    'body_primary' | 'body_shadow' | 'body_skin' | 'body_skin_shadow' | 'vfx',
    ColorRamp
  >>;
  defaultSlotRamps: Readonly<Record<BodySlot, string>>;
}

export interface PresetAction {
  id: PresetActionId;
  name: string;
  loop: boolean;
  tags: readonly string[];
  vfx: readonly GenericVfxId[];
  frames: readonly ActionFrame[];
}
