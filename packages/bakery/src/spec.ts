import { ID_RE } from '@pxs-gen/protocol';
import type { CharacterBundle, DirectionId, RGBA, Vec3 } from '@pxs-gen/protocol';
import { TIER_DETAIL } from '@pxs-gen/craft';
import type { BundleCraftAudit, CraftTier, DetailDensityReport } from '@pxs-gen/craft';

export type BakeActionId = 'idle' | 'walk' | 'attack' | 'slash' | 'roll' | 'dash';
export const BAKE_ACTIONS: readonly BakeActionId[] = ['idle', 'walk', 'attack', 'slash', 'roll', 'dash'];
export type BakeShape =
  | { kind: 'box'; slot: string; size: Vec3; center: Vec3; joint?: BakeJoint }
  | { kind: 'ellipsoid'; slot: string; radii: Vec3; center: Vec3; joint?: BakeJoint }
  | { kind: 'capsule'; slot: string; from: Vec3; to: Vec3; radius: number; joint?: BakeJoint }
  | { kind: 'torus'; slot: string; center: Vec3; axis: 'x' | 'y' | 'z'; majorRadius: number; minorRadius: number; joint?: BakeJoint }
  | {
      kind: 'extrude';
      slot: string;
      profile: ReadonlyArray<readonly [number, number]>;
      axis: 'x' | 'y' | 'z';
      depth: number;
      center: Vec3;
      joint?: BakeJoint;
    };
export type BakeJoint = 'root' | 'torso' | 'head' | 'arm_r' | 'arm_l' | 'hand_r' | 'hand_l' | 'leg_r' | 'leg_l' | 'cape';
export const BAKE_JOINT_IDS: readonly BakeJoint[] = [
  'root',
  'torso',
  'head',
  'arm_r',
  'arm_l',
  'hand_r',
  'hand_l',
  'leg_r',
  'leg_l',
  'cape',
];
export interface BakeJointTransform {
  readonly offset?: Vec3;
  readonly yaw?: number;
  readonly pitch?: number;
  readonly roll?: number;
}
export type BakePose = Readonly<Record<BakeJoint, BakeJointTransform>>;
export interface BakeRigSpec {
  schema: 'pxs-gen/bake-rig/1';
  id: string;
  tier: CraftTier;
  facing: '4dir' | '8dir';
  proportions: {
    headRatio: number;
    shoulderWidth: number;
    torsoLength: number;
    legLength: number;
    armLength: number;
    capeLength: number;
    ponytailLength: number;
  };
  joints: Readonly<Record<BakeJoint, Vec3>>;
  shapes: ReadonlyArray<BakeShape>;
  palette: {
    id: string;
    name: string;
    ink?: RGBA;
    slots: Readonly<Record<string, { baseColor: RGBA; ramp: { deep: RGBA; dark: RGBA; mid: RGBA; light: RGBA; highlight: RGBA } }>>;
  };
  equipment: Readonly<Record<string, string>>;
  actions: readonly BakeActionId[];
  seed: number;
}
export interface CelReport {
  tier: CraftTier;
  specklePct: number;
  bandsPerSlot: Readonly<Record<string, number>>;
}
export interface BakeResult {
  schema: 'pxs-gen/bake-result/1';
  bundle: CharacterBundle;
  hash: string;
  timingMs: number;
  grids: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>;
  detail: ReadonlyArray<DetailDensityReport>;
  cel: ReadonlyArray<CelReport>;
  craft: BundleCraftAudit;
}
export type BakeryErrorCode =
  | 'BAKE_INPUT_INVALID'
  | 'BAKE_TIER_UNSUPPORTED'
  | 'BAKE_ACTION_UNKNOWN'
  | 'BAKE_SLOT_UNDEFINED'
  | 'BAKE_CRAFT_FAILED'
  | 'BAKE_CEL_SPECKLE'
  | 'MOTION_INPUT_INVALID';

export class BakeryError extends Error {
  readonly code: BakeryErrorCode;
  readonly details?: unknown;

  constructor(code: BakeryErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'BakeryError';
    this.code = code;
    if (details !== undefined) this.details = details;
  }
}

export const YAW: Readonly<Record<DirectionId, number>> = {
  e: 0,
  ne: Math.PI / 4,
  n: Math.PI / 2,
  nw: (3 * Math.PI) / 4,
  w: Math.PI,
  sw: (-3 * Math.PI) / 4,
  s: -Math.PI / 2,
  se: -Math.PI / 4,
};
export const SHADE_BANDS: readonly [number, number, number, number] = [0.12, 0.3, 0.55, 0.8];

export const TIER_PROJECTION: Readonly<
  Record<CraftTier, { readonly cellWidth: number; readonly cellHeight: number; readonly groundY: number; readonly pixelsPerUnit: number }>
> = {
  48: { cellWidth: 48, cellHeight: 48, groundY: 44, pixelsPerUnit: 40 },
  72: { cellWidth: 72, cellHeight: 72, groundY: 66, pixelsPerUnit: 60 },
  128: { cellWidth: 128, cellHeight: 128, groundY: 118, pixelsPerUnit: 108 },
  256: { cellWidth: 256, cellHeight: 256, groundY: 240, pixelsPerUnit: 224 },
};

export interface FaceDetailMinimum {
  readonly eyeWidth: number;
  readonly eyeHeight: number;
  readonly brow: number;
  readonly nose: number;
  readonly mouth: number;
  readonly cheekShades: number;
  readonly irisHighlight: number;
}
/** Retired r1 face-gate data kept as an inert export only; the baker never gates on it. */
export const FACE_DETAIL: Readonly<Record<CraftTier, Readonly<FaceDetailMinimum>>> = {
  48: { eyeWidth: 2, eyeHeight: 1, brow: 0, nose: 0, mouth: 1, cheekShades: 0, irisHighlight: 0 },
  72: { eyeWidth: 3, eyeHeight: 2, brow: 1, nose: 0, mouth: 1, cheekShades: 0, irisHighlight: 0 },
  128: { eyeWidth: 4, eyeHeight: 3, brow: 1, nose: 1, mouth: 1, cheekShades: 1, irisHighlight: 0 },
  256: { eyeWidth: 6, eyeHeight: 4, brow: 1, nose: 1, mouth: 1, cheekShades: 2, irisHighlight: 1 },
};

const TIERS: readonly number[] = [48, 72, 128, 256];
const PROPORTION_KEYS = [
  'headRatio',
  'shoulderWidth',
  'torsoLength',
  'legLength',
  'armLength',
  'capeLength',
  'ponytailLength',
] as const;
const RAMP_TONES = ['deep', 'dark', 'mid', 'light', 'highlight'] as const;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isVec3(value: unknown): value is Vec3 {
  return Array.isArray(value) && value.length === 3 && value.every(isFiniteNumber);
}

function isRgba(value: unknown): value is RGBA {
  return Array.isArray(value) && value.length === 4 && value.every(isFiniteNumber);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(code: BakeryErrorCode, message: string, details?: unknown): never {
  throw new BakeryError(code, message, details);
}

function requireVec3(value: unknown, label: string): Vec3 {
  if (!isVec3(value)) fail('BAKE_INPUT_INVALID', `${label} must be a Vec3 of finite numbers`, { field: label });
  return value;
}

function requireFinite(value: unknown, label: string): number {
  if (!isFiniteNumber(value)) fail('BAKE_INPUT_INVALID', `${label} must be a finite number`, { field: label });
  return value;
}

export function validateBakeSpec(value: unknown): BakeRigSpec {
  if (!isRecord(value)) fail('BAKE_INPUT_INVALID', 'spec must be an object');
  if (value.schema !== 'pxs-gen/bake-rig/1') fail('BAKE_INPUT_INVALID', 'schema must be pxs-gen/bake-rig/1');
  if (typeof value.id !== 'string' || !ID_RE.test(value.id)) fail('BAKE_INPUT_INVALID', 'id must match ID_RE');
  if (!TIERS.includes(value.tier as number)) fail('BAKE_TIER_UNSUPPORTED', 'tier must be 48, 72, 128 or 256', { tier: value.tier });
  if (value.facing !== '4dir' && value.facing !== '8dir') fail('BAKE_INPUT_INVALID', 'facing must be 4dir or 8dir');

  if (!isRecord(value.proportions)) fail('BAKE_INPUT_INVALID', 'proportions must be an object');
  for (const key of PROPORTION_KEYS) requireFinite(value.proportions[key], `proportions.${key}`);

  if (!isRecord(value.joints)) fail('BAKE_INPUT_INVALID', 'joints must be an object with every joint pivot');
  for (const key of Object.keys(value.joints)) {
    if (!BAKE_JOINT_IDS.includes(key as BakeJoint)) fail('BAKE_INPUT_INVALID', `unknown joint "${key}"`, { joint: key });
  }
  for (const joint of BAKE_JOINT_IDS) requireVec3(value.joints[joint], `joints.${joint}`);

  const palette = value.palette;
  if (!isRecord(palette)) fail('BAKE_INPUT_INVALID', 'palette must be an object');
  if (typeof palette.id !== 'string' || !ID_RE.test(palette.id)) fail('BAKE_INPUT_INVALID', 'palette.id must match ID_RE');
  if (typeof palette.name !== 'string') fail('BAKE_INPUT_INVALID', 'palette.name must be a string');
  if (palette.ink !== undefined && !isRgba(palette.ink)) fail('BAKE_INPUT_INVALID', 'palette.ink must be RGBA');
  if (!isRecord(palette.slots)) fail('BAKE_INPUT_INVALID', 'palette.slots must be an object');
  const paletteSlots = palette.slots;
  if (Object.keys(paletteSlots).length === 0) fail('BAKE_INPUT_INVALID', 'palette.slots must not be empty');
  for (const [slotName, rawSlot] of Object.entries(paletteSlots)) {
    if (!ID_RE.test(slotName)) fail('BAKE_INPUT_INVALID', `palette slot "${slotName}" must match ID_RE`);
    if (!isRecord(rawSlot)) fail('BAKE_INPUT_INVALID', `palette slot ${slotName} must be an object`);
    if (!isRgba(rawSlot.baseColor)) fail('BAKE_INPUT_INVALID', `palette slot ${slotName} needs baseColor`);
    if (!isRecord(rawSlot.ramp)) fail('BAKE_INPUT_INVALID', `palette slot ${slotName} needs ramp`);
    for (const tone of RAMP_TONES) {
      if (!isRgba(rawSlot.ramp[tone])) fail('BAKE_INPUT_INVALID', `palette slot ${slotName} ramp.${tone} must be RGBA`);
    }
  }

  if (!Array.isArray(value.shapes) || value.shapes.length === 0) fail('BAKE_INPUT_INVALID', 'shapes must be a non-empty array');
  for (const [index, rawShape] of value.shapes.entries()) {
    if (!isRecord(rawShape)) fail('BAKE_INPUT_INVALID', `shapes[${index}] must be an object`);
    if (typeof rawShape.slot !== 'string' || !(rawShape.slot in paletteSlots)) {
      fail('BAKE_SLOT_UNDEFINED', `shapes[${index}].slot "${String(rawShape.slot)}" is not in palette.slots`);
    }
    if (rawShape.joint !== undefined && !BAKE_JOINT_IDS.includes(rawShape.joint as BakeJoint)) {
      fail('BAKE_INPUT_INVALID', `shapes[${index}].joint "${String(rawShape.joint)}" is unknown`, { joint: rawShape.joint });
    }
    switch (rawShape.kind) {
      case 'box': {
        const size = requireVec3(rawShape.size, `shapes[${index}].size`);
        requireVec3(rawShape.center, `shapes[${index}].center`);
        if (size.some((entry) => entry <= 0)) fail('BAKE_INPUT_INVALID', `shapes[${index}].size must be positive`);
        break;
      }
      case 'ellipsoid': {
        const radii = requireVec3(rawShape.radii, `shapes[${index}].radii`);
        requireVec3(rawShape.center, `shapes[${index}].center`);
        if (radii.some((entry) => entry <= 0)) fail('BAKE_INPUT_INVALID', `shapes[${index}].radii must be positive`);
        break;
      }
      case 'capsule': {
        requireVec3(rawShape.from, `shapes[${index}].from`);
        requireVec3(rawShape.to, `shapes[${index}].to`);
        if (requireFinite(rawShape.radius, `shapes[${index}].radius`) <= 0) {
          fail('BAKE_INPUT_INVALID', `shapes[${index}].radius must be positive`);
        }
        break;
      }
      case 'torus': {
        requireVec3(rawShape.center, `shapes[${index}].center`);
        if (rawShape.axis !== 'x' && rawShape.axis !== 'y' && rawShape.axis !== 'z') {
          fail('BAKE_INPUT_INVALID', `shapes[${index}].axis invalid`);
        }
        if (requireFinite(rawShape.majorRadius, `shapes[${index}].majorRadius`) <= 0) {
          fail('BAKE_INPUT_INVALID', `shapes[${index}].majorRadius must be positive`);
        }
        if (requireFinite(rawShape.minorRadius, `shapes[${index}].minorRadius`) <= 0) {
          fail('BAKE_INPUT_INVALID', `shapes[${index}].minorRadius must be positive`);
        }
        break;
      }
      case 'extrude': {
        if (!Array.isArray(rawShape.profile) || rawShape.profile.length < 3) {
          fail('BAKE_INPUT_INVALID', `shapes[${index}].profile needs >= 3 points`);
        }
        for (const [pointIndex, point] of rawShape.profile.entries()) {
          if (!Array.isArray(point) || point.length !== 2 || !point.every(isFiniteNumber)) {
            fail('BAKE_INPUT_INVALID', `shapes[${index}].profile[${pointIndex}] must be [number, number]`);
          }
        }
        if (rawShape.axis !== 'x' && rawShape.axis !== 'y' && rawShape.axis !== 'z') {
          fail('BAKE_INPUT_INVALID', `shapes[${index}].axis invalid`);
        }
        if (requireFinite(rawShape.depth, `shapes[${index}].depth`) <= 0) {
          fail('BAKE_INPUT_INVALID', `shapes[${index}].depth must be positive`);
        }
        requireVec3(rawShape.center, `shapes[${index}].center`);
        break;
      }
      default:
        fail('BAKE_INPUT_INVALID', `shapes[${index}].kind is unknown`);
    }
  }

  if (!isRecord(value.equipment)) fail('BAKE_INPUT_INVALID', 'equipment must be an object');
  const equipment = value.equipment;
  const seenParts = new Set<string>();
  for (const [slotName, partId] of Object.entries(equipment)) {
    if (!(slotName in paletteSlots)) fail('BAKE_SLOT_UNDEFINED', `equipment slot "${slotName}" is not in palette.slots`);
    if (typeof partId !== 'string' || !ID_RE.test(partId)) {
      fail('BAKE_INPUT_INVALID', `equipment.${slotName} must be a part id`);
    }
    if (seenParts.has(partId)) fail('BAKE_INPUT_INVALID', `equipment part id "${partId}" is duplicated`);
    seenParts.add(partId);
  }
  for (const rawShape of value.shapes) {
    if (!isRecord(rawShape) || typeof rawShape.slot !== 'string' || !(rawShape.slot in equipment)) {
      fail('BAKE_SLOT_UNDEFINED', `shape slot "${String(isRecord(rawShape) ? rawShape.slot : undefined)}" has no equipment mapping`);
    }
  }

  if (!Array.isArray(value.actions) || value.actions.length === 0) fail('BAKE_INPUT_INVALID', 'actions must be a non-empty array');
  const seenActions = new Set<string>();
  for (const action of value.actions) {
    if (!BAKE_ACTIONS.includes(action as BakeActionId)) fail('BAKE_ACTION_UNKNOWN', `action "${String(action)}" is unknown`);
    if (seenActions.has(action as string)) fail('BAKE_INPUT_INVALID', `action "${String(action)}" is duplicated`);
    seenActions.add(action as string);
    if (value.tier === 48 && (action === 'slash' || action === 'roll' || action === 'dash')) {
      fail('BAKE_ACTION_UNKNOWN', `tier 48 forbids "${String(action)}"`);
    }
  }
  if (typeof value.seed !== 'number' || !Number.isInteger(value.seed) || value.seed < 0 || value.seed > 0x7fffffff) {
    fail('BAKE_INPUT_INVALID', 'seed must be an int32 >= 0');
  }
  return value as unknown as BakeRigSpec;
}

export { TIER_DETAIL };
