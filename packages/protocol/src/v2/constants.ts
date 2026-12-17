/**
 * Immutable pxs-gen/2.0 constants.
 *
 * Every exported object/array is recursively frozen so callers cannot mutate
 * the fixed canvas, slot, layer, pose, action or VFX vocabulary.
 */

export const CANVAS_SIZE = 64 as const;
export const GROUND_Y = 50 as const;
export const BODY_GUIDE_SIZE = 32 as const;
export const BODY_GUIDE_ORIGIN = Object.freeze([16, 18] as const);
export const BASE_ID = 'humanoid-64' as const;
export const ACTION_LIB_VERSION = '2.0.0' as const;
export const ACTION_LIB_ID = 'humanoid-64-actions@2.0.0' as const;
export const STANDING_HEIGHT = 24 as const;

export const BODY_SLOTS = Object.freeze([
  'head', 'torso', 'bust', 'arms', 'legs',
] as const);

export const EQUIPMENT_SLOTS = Object.freeze([
  'hair', 'helmet', 'chest', 'arms_gear', 'legs_gear', 'cape', 'weapon', 'offhand',
] as const);

export const LAYER_GROUPS = Object.freeze([
  'cape', 'legs', 'torso', 'bust', 'head', 'arms', 'offhand', 'weapon', 'vfx',
] as const);

export const POSE_VARIANTS = Object.freeze([
  'default', 'idle_a', 'idle_b', 'walk_a', 'pass_a', 'walk_b', 'pass_b',
  'windup', 'strike', 'follow', 'thrust', 'guard_low', 'upward', 'back_swing',
] as const);

export const PRESET_ACTION_IDS = Object.freeze([
  'idle', 'walk', 'run', 'walk_exhausted', 'skid', 'jump', 'fall', 'roll',
  'guard', 'parry_recoil', 'hit', 'death',
  'attack', 'attack_unarmed', 'attack_sword_1', 'attack_sword_2', 'attack_sword_3',
  'attack_heavy', 'attack_heavy_1', 'attack_heavy_2', 'attack_heavy_spin',
  'attack_bow', 'attack_bow_1', 'attack_bow_2', 'attack_bow_3',
  'attack_staff', 'attack_polearm', 'attack_dual',
] as const);

export const GENERIC_VFX_IDS = Object.freeze([
  'vfx_slash_after', 'vfx_slash_arc', 'vfx_heavy_smash', 'vfx_arrow_shot',
  'vfx_cast_charge', 'vfx_cast_burst', 'vfx_punch_burst', 'vfx_lance_thrust',
  'vfx_dual_cross', 'vfx_sprint_legs', 'vfx_sprint_wind', 'vfx_roll_ball',
  'vfx_skid_dust', 'vfx_exhaust_sweat',
] as const);

export const SLOT_ANCHORS = Object.freeze({
  cape: Object.freeze([0, -12] as const),
  legs: Object.freeze([0, -5] as const),
  torso: Object.freeze([0, -10] as const),
  bust: Object.freeze([0, -10] as const),
  arms: Object.freeze([0, -10] as const),
  head: Object.freeze([0, -15] as const),
  hair: Object.freeze([0, -15] as const),
  helmet: Object.freeze([0, -15] as const),
  chest: Object.freeze([0, -10] as const),
  arms_gear: Object.freeze([0, -10] as const),
  legs_gear: Object.freeze([0, -5] as const),
  offhand: Object.freeze([-6, -9] as const),
  weapon: Object.freeze([6, -9] as const),
  vfx: Object.freeze([6, -11] as const),
} as const);

export const COMPOSITOR_PASSES = Object.freeze([
  'cape', 'body_merged', 'legs_gear', 'chest', 'vfx',
  'weapon', 'arms_merged', 'head_hair_merged', 'helmet', 'offhand',
] as const);

/** Recursively freeze a JSON-compatible value. */
export function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (!Object.isFrozen(value)) Object.freeze(value);
  for (const key of Object.keys(value as Record<string, unknown>)) {
    deepFreeze((value as Record<string, unknown>)[key]);
  }
  return value;
}
