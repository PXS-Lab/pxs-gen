/** Public pxs-gen/2.0 protocol surface. */
export type {
  ActionExtension,
  ActionExtensionSchemaVersion,
  ActionFrame,
  BodySlot,
  CharacterSlot,
  ColorRamp,
  EquipmentSlot,
  GenericVfxId,
  Humanoid64Base,
  JointId,
  LayerGroup,
  LayerTransform,
  OutlineStyle,
  PaletteMaterial,
  PartRaster,
  Point2,
  PoseRaster,
  PoseVariant,
  PresetAction,
  PresetActionId,
  RampTier,
  V2Bundle,
  V2Palette,
  V2Part,
  V2SchemaVersion,
} from './types.ts';

export {
  ACTION_LIB_ID,
  ACTION_LIB_VERSION,
  BASE_ID,
  BODY_GUIDE_ORIGIN,
  BODY_GUIDE_SIZE,
  BODY_SLOTS,
  CANVAS_SIZE,
  COMPOSITOR_PASSES,
  EQUIPMENT_SLOTS,
  GENERIC_VFX_IDS,
  GROUND_Y,
  LAYER_GROUPS,
  POSE_VARIANTS,
  PRESET_ACTION_IDS,
  SLOT_ANCHORS,
  STANDING_HEIGHT,
} from './constants.ts';

export { HUMANOID_64_BASE } from './base.ts';
export { ACTION_LIBRARY } from './actions.ts';
export { GENERIC_VFX_LIBRARY } from './vfx.ts';
export { REQUIRED_LAYER_POSES } from './poses.ts';
export { createHumanoid64WhiteboxBundle } from './whitebox.ts';

export {
  V2ValidationError,
  validateV2Bundle,
} from './validate.ts';
export type {
  ActionExtensionValidationContext,
  V2Issue,
  V2IssueCode,
  V2ValidationResult,
} from './validate.ts';
export { validateActionExtension } from './extensions.ts';

export {
  resolvePose,
  resolveV2Bundle,
} from './fallback.ts';
export type {
  PoseCoverageEntry,
  PoseFallback,
  ResolvedAction,
  ResolvedBundle,
  ResolvedFrame,
  ResolvedLayerState,
} from './fallback.ts';
