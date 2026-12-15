import type {
  CharacterBundle,
  ClipKeyframe,
  ClipSpec,
  DirectionId,
  PartAsset,
  Pxs2DSymbolDef,
  RGBA,
  Vec3,
} from '@pxs-gen/protocol';
import { SCHEMA_VERSION } from '@pxs-gen/protocol';
import { compilePixelCharacter } from '@pxs-gen/pixel';
import {
  CraftError,
  TIER_DETAIL,
  buildShadeLookup,
  type CraftFrame,
  type CraftTier,
  type HeadBounds,
} from '@pxs-gen/craft';

export { TIER_DETAIL };

export type BakeActionId = 'idle' | 'walk' | 'attack' | 'slash' | 'roll' | 'dash';
export const BAKE_ACTIONS: readonly BakeActionId[] = ['idle', 'walk', 'attack', 'slash', 'roll', 'dash'];

export type BakeShape =
  | { kind: 'box'; slot: string; size: Vec3; center: Vec3 }
  | { kind: 'ellipsoid'; slot: string; radii: Vec3; center: Vec3 }
  | { kind: 'capsule'; slot: string; from: Vec3; to: Vec3; radius: number }
  | { kind: 'torus'; slot: string; center: Vec3; axis: 'x' | 'y' | 'z'; majorRadius: number; minorRadius: number }
  | {
      kind: 'extrude';
      slot: string;
      profile: ReadonlyArray<readonly [number, number]>;
      axis: 'x' | 'y' | 'z';
      depth: number;
      center: Vec3;
    };

export interface BakePaletteSlot {
  baseColor: RGBA;
  ramp: { deep: RGBA; dark: RGBA; mid: RGBA; light: RGBA; highlight: RGBA };
}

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
  shapes: ReadonlyArray<BakeShape>;
  palette: { id: string; name: string; ink?: RGBA; slots: Readonly<Record<string, BakePaletteSlot>> };
  equipment: Readonly<Record<string, string>>;
  actions: readonly BakeActionId[];
  seed: number;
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

export const DIRECTION_ORDER: readonly DirectionId[] = ['e', 'ne', 'n', 's', 'se', 'w', 'sw', 'nw'];

const UNIQUE_DIRECTIONS = ['e', 'ne', 'n', 's', 'se'] as const;
type UniqueDirection = (typeof UNIQUE_DIRECTIONS)[number];

const MIRROR_SOURCES: Readonly<Record<'w' | 'sw' | 'nw', UniqueDirection>> = {
  w: 'e',
  sw: 'se',
  nw: 'ne',
};

export const TIER_PROJECTION: Readonly<
  Record<CraftTier, { cellWidth: number; cellHeight: number; groundY: number; pixelsPerUnit: number }>
> = {
  48: { cellWidth: 48, cellHeight: 48, groundY: 44, pixelsPerUnit: 40 },
  72: { cellWidth: 72, cellHeight: 72, groundY: 66, pixelsPerUnit: 60 },
  128: { cellWidth: 128, cellHeight: 128, groundY: 118, pixelsPerUnit: 108 },
  256: { cellWidth: 256, cellHeight: 256, groundY: 240, pixelsPerUnit: 224 },
};

export type TuningId = 0 | 1 | 2;
export type PocActionId = 'idle' | 'attack';

export const POC_ACTIONS: readonly PocActionId[] = ['idle', 'attack'];

export interface PocFrameRow {
  readonly actionId: PocActionId;
  readonly frameIndex: number;
  readonly label: string;
  readonly offsets: Readonly<Record<string, Vec3>>;
}

export const POC_FRAME_ROWS: readonly PocFrameRow[] = [
  { actionId: 'idle', frameIndex: 0, label: 'idle f0', offsets: {} },
  {
    actionId: 'attack',
    frameIndex: 0,
    label: 'attack f0',
    offsets: { arms: [0.02, 0.02, 0], weapon: [0.02, 0.02, 0], offhand: [0.02, 0.02, 0] },
  },
  {
    actionId: 'attack',
    frameIndex: 1,
    label: 'attack f1',
    offsets: { arms: [0.04, -0.02, 0], weapon: [0.1, -0.08, 0], offhand: [0.02, -0.01, 0] },
  },
];

export interface PocBakeResult {
  readonly tier: CraftTier;
  readonly tuning: TuningId;
  readonly spec: BakeRigSpec;
  readonly bundle: CharacterBundle;
  readonly styleId: string;
  readonly frames: Readonly<Record<DirectionId, Readonly<Record<PocActionId, readonly Uint8ClampedArray[]>>>>;
  readonly headBounds: Readonly<Record<DirectionId, HeadBounds>>;
}

const SYMBOL_CHARS = ['a', 'b', 'c', 'd', 'e'] as const;
const SHADE_BY_CHAR: Readonly<Record<string, number>> = { a: 1, b: 2, c: 3, d: 4, e: 5 };
const LIGHT = normalize3(-0.45, 0.75, -0.5);
const GARMENT_RE = /cape|cloth|fabric|legs|pants|robe|sleeve|torso|tunic|arms|dress|skirt|coat|leather|suit/i;
const HARDWARE_RE = /metal|iron|steel|gold|silver|trim|buckle|gem|helmet|weapon|offhand|armor|plate|hardware|gear|chest/i;
const HEAD_SLOTS: Readonly<Record<string, true>> = { head: true, hair: true, helmet: true, eye: true };
const CANONICAL_SLOT_ORDER = [
  'cape',
  'legs',
  'legs_gear',
  'torso',
  'chest',
  'vfx',
  'weapon',
  'arms',
  'arms_gear',
  'head',
  'hair',
  'helmet',
  'offhand',
];
const SLOT_PIVOTS: Readonly<Record<string, Vec3>> = {
  root: [0, 0, 0],
  cape: [0, 0.42, -0.1],
  legs: [0, 0.2, 0],
  torso: [0, 0.43, 0],
  chest: [0, 0.43, 0],
  weapon: [0, 0.4, -0.2],
  arms: [0, 0.67, 0],
  head: [0, 0.71, 0],
  hair: [0, 0.71, 0],
  helmet: [0, 0.71, 0],
  offhand: [0, 0.4, 0.15],
  skin: [0, 0.4, 0],
  eye: [0, 0.71, 0],
  trim: [0, 0.45, 0],
  buckle: [0, 0.45, 0],
  gem: [0, 0.45, 0],
};

function normalize3(x: number, y: number, z: number): [number, number, number] {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isRgba(value: unknown): value is RGBA {
  return Array.isArray(value) && value.length === 4 && value.every(isFiniteNumber);
}

function isVec3(value: unknown): value is Vec3 {
  return Array.isArray(value) && value.length === 3 && value.every(isFiniteNumber);
}

function requireFinite(value: unknown, label: string): number {
  if (!isFiniteNumber(value)) throw new Error(`BAKE_INPUT_INVALID: ${label} must be a finite number`);
  return value;
}

function requireVec3(value: unknown, label: string): Vec3 {
  if (!isVec3(value)) throw new Error(`BAKE_INPUT_INVALID: ${label} must be a Vec3`);
  return [value[0], value[1], value[2]];
}

const ID_RE = /^[a-z0-9][a-z0-9_.-]{0,63}$/;

export function validateBakeRigSpec(value: unknown): BakeRigSpec {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('BAKE_INPUT_INVALID: spec must be an object');
  const spec = value as Record<string, unknown>;
  if (spec.schema !== 'pxs-gen/bake-rig/1') throw new Error('BAKE_INPUT_INVALID: schema must be pxs-gen/bake-rig/1');
  if (typeof spec.id !== 'string' || !ID_RE.test(spec.id)) throw new Error('BAKE_INPUT_INVALID: id must match ID_RE');
  if (spec.tier !== 48 && spec.tier !== 72 && spec.tier !== 128 && spec.tier !== 256) {
    throw new Error('BAKE_TIER_UNSUPPORTED: tier must be 48, 72, 128 or 256');
  }
  if (spec.facing !== '4dir' && spec.facing !== '8dir') throw new Error('BAKE_INPUT_INVALID: facing must be 4dir or 8dir');
  const proportions = spec.proportions;
  if (!proportions || typeof proportions !== 'object' || Array.isArray(proportions)) {
    throw new Error('BAKE_INPUT_INVALID: proportions must be an object');
  }
  for (const key of ['headRatio', 'shoulderWidth', 'torsoLength', 'legLength', 'armLength', 'capeLength', 'ponytailLength']) {
    requireFinite((proportions as Record<string, unknown>)[key], `proportions.${key}`);
  }
  const palette = spec.palette;
  if (!palette || typeof palette !== 'object' || Array.isArray(palette)) throw new Error('BAKE_INPUT_INVALID: palette must be an object');
  const paletteRecord = palette as Record<string, unknown>;
  if (typeof paletteRecord.id !== 'string' || !ID_RE.test(paletteRecord.id)) throw new Error('BAKE_INPUT_INVALID: palette.id must match ID_RE');
  if (typeof paletteRecord.name !== 'string') throw new Error('BAKE_INPUT_INVALID: palette.name must be a string');
  if (paletteRecord.ink !== undefined && !isRgba(paletteRecord.ink)) throw new Error('BAKE_INPUT_INVALID: palette.ink must be RGBA');
  const slots = paletteRecord.slots;
  if (!slots || typeof slots !== 'object' || Array.isArray(slots)) throw new Error('BAKE_INPUT_INVALID: palette.slots must be an object');
  const paletteSlots = slots as Record<string, unknown>;
  if (Object.keys(paletteSlots).length === 0) throw new Error('BAKE_INPUT_INVALID: palette.slots must not be empty');
  for (const [slotName, rawSlot] of Object.entries(paletteSlots)) {
    if (!ID_RE.test(slotName)) throw new Error(`BAKE_INPUT_INVALID: palette slot "${slotName}" must match ID_RE`);
    const slot = rawSlot as Record<string, unknown>;
    if (!slot || typeof slot !== 'object' || !isRgba(slot.baseColor)) throw new Error(`BAKE_INPUT_INVALID: palette slot ${slotName} needs baseColor`);
    const ramp = slot.ramp as Record<string, unknown>;
    if (!ramp || typeof ramp !== 'object') throw new Error(`BAKE_INPUT_INVALID: palette slot ${slotName} needs ramp`);
    for (const tone of ['deep', 'dark', 'mid', 'light', 'highlight']) {
      if (!isRgba(ramp[tone])) throw new Error(`BAKE_INPUT_INVALID: palette slot ${slotName} ramp.${tone} must be RGBA`);
    }
  }
  if (!Array.isArray(spec.shapes) || spec.shapes.length === 0) throw new Error('BAKE_INPUT_INVALID: shapes must be a non-empty array');
  for (const [index, rawShape] of spec.shapes.entries()) {
    const shape = rawShape as Record<string, unknown>;
    if (!shape || typeof shape !== 'object') throw new Error(`BAKE_INPUT_INVALID: shapes[${index}] must be an object`);
    if (typeof shape.slot !== 'string' || !(shape.slot in paletteSlots)) {
      throw new Error(`BAKE_SLOT_UNDEFINED: shapes[${index}].slot "${String(shape.slot)}" is not in palette.slots`);
    }
    switch (shape.kind) {
      case 'box': {
        const size = requireVec3(shape.size, `shapes[${index}].size`);
        requireVec3(shape.center, `shapes[${index}].center`);
        if (size.some((entry) => entry <= 0)) throw new Error(`BAKE_INPUT_INVALID: shapes[${index}].size must be positive`);
        break;
      }
      case 'ellipsoid': {
        const radii = requireVec3(shape.radii, `shapes[${index}].radii`);
        requireVec3(shape.center, `shapes[${index}].center`);
        if (radii.some((entry) => entry <= 0)) throw new Error(`BAKE_INPUT_INVALID: shapes[${index}].radii must be positive`);
        break;
      }
      case 'capsule': {
        requireVec3(shape.from, `shapes[${index}].from`);
        requireVec3(shape.to, `shapes[${index}].to`);
        if (requireFinite(shape.radius, `shapes[${index}].radius`) <= 0) throw new Error(`BAKE_INPUT_INVALID: shapes[${index}].radius must be positive`);
        break;
      }
      case 'torus': {
        requireVec3(shape.center, `shapes[${index}].center`);
        if (shape.axis !== 'x' && shape.axis !== 'y' && shape.axis !== 'z') throw new Error(`BAKE_INPUT_INVALID: shapes[${index}].axis invalid`);
        if (requireFinite(shape.majorRadius, `shapes[${index}].majorRadius`) <= 0) throw new Error(`BAKE_INPUT_INVALID: shapes[${index}].majorRadius must be positive`);
        if (requireFinite(shape.minorRadius, `shapes[${index}].minorRadius`) <= 0) throw new Error(`BAKE_INPUT_INVALID: shapes[${index}].minorRadius must be positive`);
        break;
      }
      case 'extrude': {
        if (!Array.isArray(shape.profile) || shape.profile.length < 3) throw new Error(`BAKE_INPUT_INVALID: shapes[${index}].profile needs >= 3 points`);
        for (const [pointIndex, point] of shape.profile.entries()) {
          if (!Array.isArray(point) || point.length !== 2 || !point.every(isFiniteNumber)) {
            throw new Error(`BAKE_INPUT_INVALID: shapes[${index}].profile[${pointIndex}] must be [number, number]`);
          }
        }
        if (shape.axis !== 'x' && shape.axis !== 'y' && shape.axis !== 'z') throw new Error(`BAKE_INPUT_INVALID: shapes[${index}].axis invalid`);
        if (requireFinite(shape.depth, `shapes[${index}].depth`) <= 0) throw new Error(`BAKE_INPUT_INVALID: shapes[${index}].depth must be positive`);
        requireVec3(shape.center, `shapes[${index}].center`);
        break;
      }
      default:
        throw new Error(`BAKE_INPUT_INVALID: shapes[${index}].kind is unknown`);
    }
  }
  const equipment = spec.equipment;
  if (!equipment || typeof equipment !== 'object' || Array.isArray(equipment)) throw new Error('BAKE_INPUT_INVALID: equipment must be an object');
  for (const [slotName, partId] of Object.entries(equipment as Record<string, unknown>)) {
    if (!(slotName in paletteSlots)) throw new Error(`BAKE_SLOT_UNDEFINED: equipment slot "${slotName}" is not in palette.slots`);
    if (typeof partId !== 'string' || !ID_RE.test(partId)) throw new Error(`BAKE_INPUT_INVALID: equipment.${slotName} must be a part id`);
  }
  for (const rawShape of spec.shapes) {
    const slot = (rawShape as BakeShape).slot;
    if (!(slot in (equipment as Record<string, unknown>))) {
      throw new Error(`BAKE_SLOT_UNDEFINED: shape slot "${slot}" has no equipment mapping`);
    }
  }
  if (!Array.isArray(spec.actions) || spec.actions.length === 0) throw new Error('BAKE_INPUT_INVALID: actions must be a non-empty array');
  for (const action of spec.actions) {
    if (!BAKE_ACTIONS.includes(action as BakeActionId)) throw new Error(`BAKE_ACTION_UNKNOWN: action "${String(action)}" is unknown`);
    if (spec.tier === 48 && (action === 'slash' || action === 'roll' || action === 'dash')) {
      throw new Error(`BAKE_ACTION_UNKNOWN: tier 48 forbids "${action}"`);
    }
  }
  if (!Number.isInteger(spec.seed) || (spec.seed as number) < 0 || (spec.seed as number) > 0x7fffffff) {
    throw new Error('BAKE_INPUT_INVALID: seed must be an int32 >= 0');
  }
  return value as BakeRigSpec;
}

interface PreparedShape {
  kind: BakeShape['kind'];
  slot: string;
  slotIndex: number;
  cos: number;
  sin: number;
  cx: number;
  cy: number;
  cz: number;
  // local half extents for the world AABB
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  // box / ellipsoid
  hx: number;
  hy: number;
  hz: number;
  rx: number;
  ry: number;
  rz: number;
  // capsule (local endpoints relative to the rotated center)
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  radius: number;
  // torus
  axis: 'x' | 'y' | 'z';
  majorRadius: number;
  minorRadius: number;
  // extrude
  profileU: readonly number[];
  profileV: readonly number[];
  depth: number;
  garment: boolean;
  relief: boolean;
  cape: boolean;
  widthZ: number;
}

function shapeOffset(offsets: Readonly<Record<string, Vec3>>, slot: string): Vec3 {
  return offsets[slot] ?? [0, 0, 0];
}

function prepareShape(
  shape: BakeShape,
  index: number,
  slotIndex: number,
  cos: number,
  sin: number,
  offsets: Readonly<Record<string, Vec3>>,
): PreparedShape {
  const offset = shapeOffset(offsets, shape.slot);
  const localBounds = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 };
  let center: Vec3;
  const prepared: PreparedShape = {
    kind: shape.kind,
    slot: shape.slot,
    slotIndex,
    cos,
    sin,
    cx: 0,
    cy: 0,
    cz: 0,
    minX: 0,
    maxX: 0,
    minY: 0,
    maxY: 0,
    minZ: 0,
    maxZ: 0,
    hx: 0,
    hy: 0,
    hz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    ax: 0,
    ay: 0,
    az: 0,
    bx: 0,
    by: 0,
    bz: 0,
    radius: 0,
    axis: 'y',
    majorRadius: 0,
    minorRadius: 0,
    profileU: [],
    profileV: [],
    depth: 0,
    garment: GARMENT_RE.test(shape.slot) && !HARDWARE_RE.test(shape.slot),
    relief: (GARMENT_RE.test(shape.slot) && !HARDWARE_RE.test(shape.slot)) || /^(chest|offhand|helmet|weapon)$/.test(shape.slot),
    cape: /cape/i.test(shape.slot),
    widthZ: 0.3,
  };
  switch (shape.kind) {
    case 'box': {
      center = [shape.center[0] + offset[0], shape.center[1] + offset[1], shape.center[2] + offset[2]];
      prepared.hx = shape.size[0] / 2;
      prepared.hy = shape.size[1] / 2;
      prepared.hz = shape.size[2] / 2;
      localBounds.minX = -prepared.hx;
      localBounds.maxX = prepared.hx;
      localBounds.minY = -prepared.hy;
      localBounds.maxY = prepared.hy;
      localBounds.minZ = -prepared.hz;
      localBounds.maxZ = prepared.hz;
      prepared.widthZ = shape.size[2];
      break;
    }
    case 'ellipsoid': {
      center = [shape.center[0] + offset[0], shape.center[1] + offset[1], shape.center[2] + offset[2]];
      prepared.rx = shape.radii[0];
      prepared.ry = shape.radii[1];
      prepared.rz = shape.radii[2];
      localBounds.minX = -prepared.rx;
      localBounds.maxX = prepared.rx;
      localBounds.minY = -prepared.ry;
      localBounds.maxY = prepared.ry;
      localBounds.minZ = -prepared.rz;
      localBounds.maxZ = prepared.rz;
      prepared.widthZ = shape.radii[2] * 2;
      break;
    }
    case 'capsule': {
      const from: Vec3 = [shape.from[0] + offset[0], shape.from[1] + offset[1], shape.from[2] + offset[2]];
      const to: Vec3 = [shape.to[0] + offset[0], shape.to[1] + offset[1], shape.to[2] + offset[2]];
      center = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];
      prepared.radius = shape.radius;
      prepared.ax = (from[0] - to[0]) / 2;
      prepared.ay = (from[1] - to[1]) / 2;
      prepared.az = (from[2] - to[2]) / 2;
      prepared.bx = -prepared.ax;
      prepared.by = -prepared.ay;
      prepared.bz = -prepared.az;
      localBounds.minX = Math.min(prepared.ax, prepared.bx) - prepared.radius;
      localBounds.maxX = Math.max(prepared.ax, prepared.bx) + prepared.radius;
      localBounds.minY = Math.min(prepared.ay, prepared.by) - prepared.radius;
      localBounds.maxY = Math.max(prepared.ay, prepared.by) + prepared.radius;
      localBounds.minZ = Math.min(prepared.az, prepared.bz) - prepared.radius;
      localBounds.maxZ = Math.max(prepared.az, prepared.bz) + prepared.radius;
      prepared.widthZ = prepared.radius * 2;
      break;
    }
    case 'torus': {
      center = [shape.center[0] + offset[0], shape.center[1] + offset[1], shape.center[2] + offset[2]];
      prepared.axis = shape.axis;
      prepared.majorRadius = shape.majorRadius;
      prepared.minorRadius = shape.minorRadius;
      const radial = shape.majorRadius + shape.minorRadius;
      if (shape.axis === 'y') {
        localBounds.minX = -radial;
        localBounds.maxX = radial;
        localBounds.minY = -shape.minorRadius;
        localBounds.maxY = shape.minorRadius;
        localBounds.minZ = -radial;
        localBounds.maxZ = radial;
      } else if (shape.axis === 'x') {
        localBounds.minX = -shape.minorRadius;
        localBounds.maxX = shape.minorRadius;
        localBounds.minY = -radial;
        localBounds.maxY = radial;
        localBounds.minZ = -radial;
        localBounds.maxZ = radial;
      } else {
        localBounds.minX = -radial;
        localBounds.maxX = radial;
        localBounds.minY = -radial;
        localBounds.maxY = radial;
        localBounds.minZ = -shape.minorRadius;
        localBounds.maxZ = shape.minorRadius;
      }
      prepared.widthZ = shape.majorRadius * 2;
      break;
    }
    case 'extrude': {
      center = [shape.center[0] + offset[0], shape.center[1] + offset[1], shape.center[2] + offset[2]];
      prepared.axis = shape.axis;
      prepared.depth = shape.depth;
      prepared.profileU = shape.profile.map((point) => point[0]);
      prepared.profileV = shape.profile.map((point) => point[1]);
      let minU = Infinity;
      let maxU = -Infinity;
      let minV = Infinity;
      let maxV = -Infinity;
      for (const [u, v] of shape.profile) {
        minU = Math.min(minU, u);
        maxU = Math.max(maxU, u);
        minV = Math.min(minV, v);
        maxV = Math.max(maxV, v);
      }
      const halfDepth = shape.depth / 2;
      if (shape.axis === 'y') {
        localBounds.minX = minU;
        localBounds.maxX = maxU;
        localBounds.minY = -halfDepth;
        localBounds.maxY = halfDepth;
        localBounds.minZ = minV;
        localBounds.maxZ = maxV;
      } else if (shape.axis === 'x') {
        localBounds.minX = -halfDepth;
        localBounds.maxX = halfDepth;
        localBounds.minY = minV;
        localBounds.maxY = maxV;
        localBounds.minZ = minU;
        localBounds.maxZ = maxU;
      } else {
        localBounds.minX = minU;
        localBounds.maxX = maxU;
        localBounds.minY = minV;
        localBounds.maxY = maxV;
        localBounds.minZ = -halfDepth;
        localBounds.maxZ = halfDepth;
      }
      prepared.widthZ = localBounds.maxZ - localBounds.minZ;
      break;
    }
  }
  prepared.cx = center[0] * cos + center[2] * sin;
  prepared.cy = center[1];
  prepared.cz = -center[0] * sin + center[2] * cos;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const lx of [localBounds.minX, localBounds.maxX]) {
    for (const ly of [localBounds.minY, localBounds.maxY]) {
      for (const lz of [localBounds.minZ, localBounds.maxZ]) {
        const wx = prepared.cx + lx * cos + lz * sin;
        const wy = prepared.cy + ly;
        const wz = prepared.cz - lx * sin + lz * cos;
        if (wx < minX) minX = wx;
        if (wx > maxX) maxX = wx;
        if (wy < minY) minY = wy;
        if (wy > maxY) maxY = wy;
        if (wz < minZ) minZ = wz;
        if (wz > maxZ) maxZ = wz;
      }
    }
  }
  prepared.minX = minX;
  prepared.maxX = maxX;
  prepared.minY = minY;
  prepared.maxY = maxY;
  prepared.minZ = minZ;
  prepared.maxZ = maxZ;
  void index;
  return prepared;
}

function polygonSignedDistance(u: number, v: number, us: readonly number[], vs: readonly number[]): number {
  let inside = false;
  let minDistanceSq = Infinity;
  const count = us.length;
  for (let i = 0, j = count - 1; i < count; j = i, i += 1) {
    const xi = us[i];
    const yi = vs[i];
    const xj = us[j];
    const yj = vs[j];
    const ex = xi - xj;
    const ey = yi - yj;
    const wx = u - xj;
    const wy = v - yj;
    const lengthSq = ex * ex + ey * ey;
    const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, (wx * ex + wy * ey) / lengthSq));
    const dx = wx - ex * t;
    const dy = wy - ey * t;
    const distanceSq = dx * dx + dy * dy;
    if (distanceSq < minDistanceSq) minDistanceSq = distanceSq;
    if ((yi > v) !== (yj > v) && u < ((xj - xi) * (v - yi)) / (yj - yi) + xi) inside = !inside;
  }
  const distance = Math.sqrt(minDistanceSq);
  return inside ? -distance : distance;
}

function shapeDistance(shape: PreparedShape, lx: number, ly: number, lz: number, tier: CraftTier): number {
  let distance: number;
  switch (shape.kind) {
    case 'box': {
      const qx = Math.abs(lx) - shape.hx;
      const qy = Math.abs(ly) - shape.hy;
      const qz = Math.abs(lz) - shape.hz;
      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const oz = Math.max(qz, 0);
      distance = Math.hypot(ox, oy, oz) + Math.min(Math.max(qx, qy, qz), 0);
      break;
    }
    case 'ellipsoid': {
      const x = lx / shape.rx;
      const y = ly / shape.ry;
      const z = lz / shape.rz;
      const k0 = Math.hypot(x, y, z);
      if (k0 === 0) {
        distance = -Math.min(shape.rx, shape.ry, shape.rz);
        break;
      }
      const x2 = lx / (shape.rx * shape.rx);
      const y2 = ly / (shape.ry * shape.ry);
      const z2 = lz / (shape.rz * shape.rz);
      const k1 = Math.hypot(x2, y2, z2);
      distance = k1 === 0 ? -Math.min(shape.rx, shape.ry, shape.rz) : (k0 * (k0 - 1)) / k1;
      break;
    }
    case 'capsule': {
      const pax = lx - shape.ax;
      const pay = ly - shape.ay;
      const paz = lz - shape.az;
      const bax = shape.bx - shape.ax;
      const bay = shape.by - shape.ay;
      const baz = shape.bz - shape.az;
      const lengthSq = bax * bax + bay * bay + baz * baz;
      const h = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / lengthSq));
      distance = Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - shape.radius;
      break;
    }
    case 'torus': {
      let q: number;
      let theta: number;
      if (shape.axis === 'y') {
        q = Math.hypot(lx, lz) - shape.majorRadius;
        theta = Math.atan2(lz, lx);
        distance = Math.hypot(q, ly) - shape.minorRadius;
      } else if (shape.axis === 'x') {
        q = Math.hypot(ly, lz) - shape.majorRadius;
        theta = Math.atan2(lz, ly);
        distance = Math.hypot(q, lx) - shape.minorRadius;
      } else {
        q = Math.hypot(lx, ly) - shape.majorRadius;
        theta = Math.atan2(ly, lx);
        distance = Math.hypot(q, lz) - shape.minorRadius;
      }
      const segments = TIER_DETAIL[tier].boundaryTurns / 4;
      distance -= ((0.25 * shape.majorRadius) / segments) * Math.sin(segments * theta);
      break;
    }
    case 'extrude': {
      let u: number;
      let v: number;
      let axial: number;
      if (shape.axis === 'y') {
        u = lx;
        v = lz;
        axial = ly;
      } else if (shape.axis === 'x') {
        u = lz;
        v = ly;
        axial = lx;
      } else {
        u = lx;
        v = ly;
        axial = lz;
      }
      let plane = polygonSignedDistance(u, v, shape.profileU, shape.profileV);
      const segments = TIER_DETAIL[tier].boundaryTurns / 4;
      let profileRadius = 0;
      for (let index = 0; index < shape.profileU.length; index += 1) {
        profileRadius = Math.max(profileRadius, Math.hypot(shape.profileU[index], shape.profileV[index]));
      }
      if (profileRadius > 0) {
        const phi = Math.atan2(v, u);
        plane -= ((0.25 * profileRadius) / segments) * Math.sin(segments * phi);
      }
      distance = Math.max(plane, Math.abs(axial) - shape.depth / 2);
      break;
    }
  }
  if (shape.relief) {
    const detail = TIER_DETAIL[tier];
    const segments = detail.boundaryTurns / 4;
    const k = (2 * Math.PI * segments) / 0.3;
    const amplitude = (shape.garment ? 0.55 : 0.45) / k;
    // Phase keeps the micro-fold lattice interior on the 48/72 body across all three tuning shifts.
    distance -= amplitude * Math.sin(k * (lx * 0.7 + lz * 0.7) + 2.5) * Math.sin(k * 0.9 * ly);
    if (shape.garment && shape.cape) {
      const waves = Math.max(2, Math.round(detail.foldSegments * 1.5));
      const kw = (2 * Math.PI * waves) / Math.max(0.12, shape.widthZ);
      const ampw = 0.35 / kw;
      distance -= ampw * Math.sin(kw * lz);
    }
  }
  return distance;
}

function shapeWorldDistance(shape: PreparedShape, x: number, y: number, z: number, tier: CraftTier): number {
  const dx = x - shape.cx;
  const dy = y - shape.cy;
  const dz = z - shape.cz;
  const lx = dx * shape.cos - dz * shape.sin;
  const lz = dx * shape.sin + dz * shape.cos;
  return shapeDistance(shape, lx, dy, lz, tier);
}

function projectPivot(projection: { groundY: number; pixelsPerUnit: number; cellWidth: number }, pivot: Vec3): { px: number; py: number } {
  return {
    px: Math.floor(projection.cellWidth / 2) + Math.round(pivot[0] * projection.pixelsPerUnit),
    py: Math.floor(projection.groundY) - Math.round(pivot[1] * projection.pixelsPerUnit),
  };
}

function tuningParams(tuning: TuningId): { bands: [number, number, number, number]; aoWeight: number } {
  if (tuning === 1) return { bands: SHADE_BANDS.map((value) => value - 0.04) as [number, number, number, number], aoWeight: 0.3 };
  if (tuning === 2) return { bands: SHADE_BANDS.map((value) => value + 0.04) as [number, number, number, number], aoWeight: 0.35 };
  return { bands: [SHADE_BANDS[0], SHADE_BANDS[1], SHADE_BANDS[2], SHADE_BANDS[3]], aoWeight: 0.3 };
}

function shadeFromT(t: number, bands: readonly [number, number, number, number]): number {
  if (t >= bands[3]) return 4;
  if (t >= bands[2]) return 3;
  if (t >= bands[1]) return 2;
  if (t >= bands[0]) return 1;
  return 5;
}

function shadeChar(shade: number): string {
  return SYMBOL_CHARS[shade - 1] ?? '.';
}

function cellsToGrid(cells: readonly string[], width: number, height: number): string[] {
  const rows: string[] = new Array(height);
  for (let y = 0; y < height; y += 1) rows[y] = cells.slice(y * width, (y + 1) * width).join('');
  return rows;
}

function gridToCells(grid: readonly string[], width: number, height: number): string[] {
  const cells: string[] = new Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const row = grid[y] ?? '';
    for (let x = 0; x < width; x += 1) cells[y * width + x] = row[x] ?? '.';
  }
  return cells;
}

function isOpaqueCell(char: string): boolean {
  return char !== '.' && char !== ' ';
}

export interface NormalizePixelCraftOptions {
  readonly spurPolicy: 'remove' | 'keep';
  readonly colorOf?: (symbol: Pxs2DSymbolDef) => RGBA | undefined;
}

export interface NormalizePixelCraftResult {
  grid: string[];
  spurRemoved: number;
  lCornerFilled: number;
}

function symbolDarkness(symbol: Pxs2DSymbolDef | undefined, options: NormalizePixelCraftOptions): number {
  if (!symbol) return 0.5;
  const rgba = options.colorOf?.(symbol);
  if (rgba) return 0.2126 * rgba[0] + 0.7152 * rgba[1] + 0.0722 * rgba[2];
  if (symbol.rgba) return 0.2126 * symbol.rgba[0] + 0.7152 * symbol.rgba[1] + 0.0722 * symbol.rgba[2];
  if (symbol.kind === 'ink') return 0;
  switch (symbol.shade) {
    case 5:
    case 1:
      return 60;
    case 2:
      return 120;
    case 3:
      return 180;
    case 4:
      return 220;
    default:
      return 120;
  }
}

export function normalizePixelCraft(
  grid: readonly string[],
  symbols: Readonly<Record<string, Pxs2DSymbolDef>>,
  options: NormalizePixelCraftOptions,
): NormalizePixelCraftResult {
  const height = grid.length;
  const width = grid.reduce((max, row) => Math.max(max, row.length), 0);
  if (height === 0 || width === 0) return { grid: [...grid], spurRemoved: 0, lCornerFilled: 0 };
  const cells = gridToCells(grid, width, height);
  const at = (x: number, y: number): string => cells[y * width + x];
  const opaque = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < width && y < height && isOpaqueCell(at(x, y));
  const neighborCount = (x: number, y: number): number => {
    let count = 0;
    if (opaque(x - 1, y)) count += 1;
    if (opaque(x + 1, y)) count += 1;
    if (opaque(x, y - 1)) count += 1;
    if (opaque(x, y + 1)) count += 1;
    return count;
  };
  let spurRemoved = 0;
  let lCornerFilled = 0;

  const removeSpurs = (): boolean => {
    if (options.spurPolicy !== 'remove') return false;
    let any = false;
    let changed = true;
    while (changed) {
      changed = false;
      for (let y = 0; y < height && !changed; y += 1) {
        for (let x = 0; x < width; x += 1) {
          if (!opaque(x, y)) continue;
          if (neighborCount(x, y) !== 1) continue;
          let nx = x;
          let ny = y;
          if (opaque(x - 1, y)) nx = x - 1;
          else if (opaque(x + 1, y)) nx = x + 1;
          else if (opaque(x, y - 1)) ny = y - 1;
          else if (opaque(x, y + 1)) ny = y + 1;
          else continue;
          if (neighborCount(nx, ny) < 3) continue;
          cells[y * width + x] = '.';
          spurRemoved += 1;
          any = true;
          changed = true;
          break;
        }
      }
    }
    return any;
  };

  const hasLCorner = (): boolean => {
    for (let y = 0; y < height - 1; y += 1) {
      for (let x = 0; x < width - 1; x += 1) {
        const a = opaque(x, y);
        const b = opaque(x + 1, y);
        const c = opaque(x, y + 1);
        const d = opaque(x + 1, y + 1);
        if ((a && d && !b && !c) || (b && c && !a && !d)) return true;
      }
    }
    return false;
  };

  const fillLCorners = (): boolean => {
    let any = false;
    for (let y = 0; y < height - 1; y += 1) {
      for (let x = 0; x < width - 1; x += 1) {
        const a = opaque(x, y);
        const b = opaque(x + 1, y);
        const c = opaque(x, y + 1);
        const d = opaque(x + 1, y + 1);
        const mainDiagonal = a && d && !b && !c;
        const antiDiagonal = b && c && !a && !d;
        if (!mainDiagonal && !antiDiagonal) continue;
        const candidates: Array<[number, number]> = mainDiagonal ? [[x + 1, y], [x, y + 1]] : [[x, y], [x + 1, y + 1]];
        let best = candidates[0];
        let bestNeighbors = neighborCount(best[0], best[1]);
        for (let index = 1; index < candidates.length; index += 1) {
          const candidate = candidates[index];
          const count = neighborCount(candidate[0], candidate[1]);
          if (count > bestNeighbors || (count === bestNeighbors && (candidate[0] < best[0] || (candidate[0] === best[0] && candidate[1] < best[1])))) {
            best = candidate;
            bestNeighbors = count;
          }
        }
        const first: [number, number] = mainDiagonal ? [x, y] : [x + 1, y];
        const second: [number, number] = mainDiagonal ? [x + 1, y + 1] : [x, y + 1];
        const firstChar = at(first[0], first[1]);
        const secondChar = at(second[0], second[1]);
        const firstDark = symbolDarkness(symbols[firstChar], options);
        const secondDark = symbolDarkness(symbols[secondChar], options);
        const chosen =
          firstDark < secondDark
            ? firstChar
            : secondDark < firstDark
              ? secondChar
              : first[0] + first[1] <= second[0] + second[1]
                ? firstChar
                : secondChar;
        cells[best[1] * width + best[0]] = chosen;
        lCornerFilled += 1;
        any = true;
      }
    }
    return any;
  };

  for (let round = 0; round < 8; round += 1) {
    let changed = removeSpurs();
    if (fillLCorners()) changed = true;
    if (!changed) break;
  }
  if (hasLCorner()) throw new Error(`IMPORT_NORMALIZE_UNSTABLE: L-corner remains after 8 normalization rounds`);
  return { grid: cellsToGrid(cells, width, height), spurRemoved, lCornerFilled };
}

function rampColorForSlot(spec: BakeRigSpec, slot: string, shade: number): RGBA | undefined {
  const entry = spec.palette.slots[slot];
  if (!entry) return undefined;
  switch (shade) {
    case 1:
      return entry.ramp.dark;
    case 2:
      return entry.ramp.mid;
    case 3:
      return entry.ramp.light;
    case 4:
      return entry.ramp.highlight;
    case 5:
      return entry.ramp.deep;
    default:
      return undefined;
  }
}

interface SlotGridData {
  readonly trimmed: string[];
  readonly anchor: [number, number];
}

interface FrameProjection {
  readonly grids: Map<string, SlotGridData>;
  readonly headBox: { minX: number; minY: number; maxX: number; maxY: number } | null;
}

function bakeFrameProjection(
  spec: BakeRigSpec,
  tier: CraftTier,
  direction: DirectionId,
  frameOffsets: Readonly<Record<string, Vec3>>,
  slotOrder: readonly string[],
  slotIndexBySlot: ReadonlyMap<string, number>,
  bands: readonly [number, number, number, number],
  aoWeight: number,
  ownerGrid: Int16Array,
  solidCells: number[],
  movingSlots: Readonly<Record<string, true>>,
  staticShapeCache: Map<string, number[]>,
): FrameProjection {
  const N = tier;
  const N2 = N * N;
  const projection = TIER_PROJECTION[tier];
  const ppu = projection.pixelsPerUnit;
  const groundY = projection.groundY;
  const half = Math.floor(projection.cellWidth / 2);
  const yaw = YAW[direction];
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);

  const shapes = spec.shapes.map((shape, index) =>
    prepareShape(shape, index, slotIndexBySlot.get(shape.slot) ?? 0, cos, sin, frameOffsets),
  );

  const cellX = new Float64Array(N);
  const cellY = new Float64Array(N);
  const cellZ = new Float64Array(N);
  for (let index = 0; index < N; index += 1) {
    cellX[index] = (index + 0.5) / N - 0.5;
    cellY[index] = (index + 0.5) / N;
    cellZ[index] = (index + 0.5) / N - 0.5;
  }

  solidCells.length = 0;
  for (let shapeIndex = 0; shapeIndex < shapes.length; shapeIndex += 1) {
    const shape = shapes[shapeIndex];
    const ownerId = shapeIndex + 1;
    const isStatic = movingSlots[shape.slot] !== true;
    const cacheKey = `${direction}:${shapeIndex}`;
    if (isStatic) {
      const cached = staticShapeCache.get(cacheKey);
      if (cached) {
        for (const cellIndex of cached) {
          if (ownerGrid[cellIndex] === 0) solidCells.push(cellIndex);
          ownerGrid[cellIndex] = ownerId;
        }
        continue;
      }
    }
    const cellsForCache: number[] | null = isStatic ? [] : null;
    const ixMin = Math.max(0, Math.ceil((shape.minX + 0.5) * N - 0.5));
    const ixMax = Math.min(N - 1, Math.floor((shape.maxX + 0.5) * N - 0.5));
    const iyMin = Math.max(0, Math.ceil(shape.minY * N - 0.5));
    const iyMax = Math.min(N - 1, Math.floor(shape.maxY * N - 0.5));
    const izMin = Math.max(0, Math.ceil((shape.minZ + 0.5) * N - 0.5));
    const izMax = Math.min(N - 1, Math.floor((shape.maxZ + 0.5) * N - 0.5));
    for (let iy = iyMin; iy <= iyMax; iy += 1) {
      const y = cellY[iy];
      const yBase = iy * N2;
      for (let iz = izMin; iz <= izMax; iz += 1) {
        const z = cellZ[iz];
        const yzBase = yBase + iz * N;
        for (let ix = ixMin; ix <= ixMax; ix += 1) {
          const distance = shapeWorldDistance(shape, cellX[ix], y, z, tier);
          if (distance > 0) continue;
          const cellIndex = yzBase + ix;
          if (cellsForCache) cellsForCache.push(cellIndex);
          if (ownerGrid[cellIndex] === 0) solidCells.push(cellIndex);
          ownerGrid[cellIndex] = ownerId;
        }
      }
    }
    if (cellsForCache) staticShapeCache.set(cacheKey, cellsForCache);
  }

  const pixelCount = N2;
  const bestZ = new Float32Array(pixelCount).fill(Infinity);
  const visibleIndex = new Int32Array(pixelCount).fill(-1);
  const touchedPixels: number[] = [];
  for (const cellIndex of solidCells) {
    const iy = Math.floor(cellIndex / N2);
    const remainder = cellIndex - iy * N2;
    const iz = Math.floor(remainder / N);
    const ix = remainder - iz * N;
    const x = cellX[ix];
    const y = cellY[iy];
    const z = cellZ[iz];
    const px = half + Math.round(x * ppu);
    const py = groundY - Math.round(y * ppu);
    if (px < 0 || px >= N || py < 0 || py >= N) continue;
    const pixel = py * N + px;
    if (visibleIndex[pixel] === -1) touchedPixels.push(pixel);
    if (z < bestZ[pixel]) {
      bestZ[pixel] = z;
      visibleIndex[pixel] = cellIndex;
    }
  }

  const slotShades = new Map<number, Uint8Array>();
  let headMinX = Infinity;
  let headMinY = Infinity;
  let headMaxX = -Infinity;
  let headMaxY = -Infinity;
  const h = 0.5 / N;
  for (const pixel of touchedPixels) {
    const cellIndex = visibleIndex[pixel];
    if (cellIndex < 0) continue;
    const px = pixel % N;
    const py = Math.floor(pixel / N);
    const ownerId = ownerGrid[cellIndex];
    const shape = shapes[ownerId - 1];
    const iy = Math.floor(cellIndex / N2);
    const remainder = cellIndex - iy * N2;
    const iz = Math.floor(remainder / N);
    const ix = remainder - iz * N;
    const x = cellX[ix];
    const y = cellY[iy];
    const z = cellZ[iz];
    const gradX = shapeWorldDistance(shape, x + h, y, z, tier) - shapeWorldDistance(shape, x - h, y, z, tier);
    const gradY = shapeWorldDistance(shape, x, y + h, z, tier) - shapeWorldDistance(shape, x, y - h, z, tier);
    const gradZ = shapeWorldDistance(shape, x, y, z + h, tier) - shapeWorldDistance(shape, x, y, z - h, tier);
    const gradientLength = Math.hypot(gradX, gradY, gradZ);
    let nx = 0;
    let ny = 1;
    let nz = 0;
    if (gradientLength > 0) {
      nx = gradX / gradientLength;
      ny = gradY / gradientLength;
      nz = gradZ / gradientLength;
    }
    let solidNeighbors = 0;
    if (ix > 0 && ownerGrid[cellIndex - 1] > 0) solidNeighbors += 1;
    if (ix < N - 1 && ownerGrid[cellIndex + 1] > 0) solidNeighbors += 1;
    if (iy > 0 && ownerGrid[cellIndex - N2] > 0) solidNeighbors += 1;
    if (iy < N - 1 && ownerGrid[cellIndex + N2] > 0) solidNeighbors += 1;
    if (iz > 0 && ownerGrid[cellIndex - N] > 0) solidNeighbors += 1;
    if (iz < N - 1 && ownerGrid[cellIndex + N] > 0) solidNeighbors += 1;
    const diffuse = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
    const t = (1 - aoWeight) * diffuse + aoWeight * (1 - solidNeighbors / 6);
    const shade = shadeFromT(t, bands);
    let shades = slotShades.get(shape.slotIndex);
    if (!shades) {
      shades = new Uint8Array(pixelCount);
      slotShades.set(shape.slotIndex, shades);
    }
    shades[pixel] = shade;
    if (HEAD_SLOTS[shape.slot] === true) {
      if (px < headMinX) headMinX = px;
      if (px > headMaxX) headMaxX = px;
      if (py < headMinY) headMinY = py;
      if (py > headMaxY) headMaxY = py;
    }
  }

  for (const cellIndex of solidCells) ownerGrid[cellIndex] = 0;

  const grids = new Map<string, SlotGridData>();
  const symbolsFor = (slot: string): Record<string, Pxs2DSymbolDef> => {
    const symbols: Record<string, Pxs2DSymbolDef> = {};
    for (let shade = 1; shade <= 5; shade += 1) {
      symbols[SYMBOL_CHARS[shade - 1]] = { kind: 'color', slot, shade };
    }
    return symbols;
  };
  for (let slotIndex = 0; slotIndex < slotOrder.length; slotIndex += 1) {
    const slot = slotOrder[slotIndex];
    const shades = slotShades.get(slotIndex);
    if (!shades) continue;
    let minX: number = N;
    let minY: number = N;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < N; y += 1) {
      const rowOffset = y * N;
      for (let x = 0; x < N; x += 1) {
        if (shades[rowOffset + x] === 0) continue;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    if (maxX < 0) continue;
    const cropped: string[] = [];
    for (let y = minY; y <= maxY; y += 1) {
      const parts: string[] = [];
      const rowOffset = y * N;
      for (let x = minX; x <= maxX; x += 1) {
        const shade = shades[rowOffset + x];
        parts.push(shade === 0 ? '.' : shadeChar(shade));
      }
      cropped.push(parts.join(''));
    }
    const symbols = symbolsFor(slot);
    const normalized = normalizePixelCraft(cropped, symbols, {
      spurPolicy: tier <= 72 ? 'remove' : 'keep',
      colorOf: (symbol) => (symbol.slot ? rampColorForSlot(spec, symbol.slot, symbol.shade ?? 2) : undefined),
    });
    const pivot = projectPivot(projection, SLOT_PIVOTS[slot] ?? [0, 0.5, 0]);
    grids.set(slot, { trimmed: normalized.grid, anchor: [pivot.px - minX, pivot.py - minY] });
  }

  const headBox =
    headMaxX >= 0
      ? { minX: headMinX, minY: headMinY, maxX: headMaxX, maxY: headMaxY }
      : null;
  return { grids, headBox };
}

function mirrorRgba(rgba: Uint8ClampedArray, size: number): Uint8ClampedArray {
  const mirrored = new Uint8ClampedArray(rgba.length);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const source = (y * size + x) * 4;
      const target = (y * size + (size - 1 - x)) * 4;
      mirrored[target] = rgba[source];
      mirrored[target + 1] = rgba[source + 1];
      mirrored[target + 2] = rgba[source + 2];
      mirrored[target + 3] = rgba[source + 3];
    }
  }
  return mirrored;
}

function orderedSlots(spec: BakeRigSpec): string[] {
  const slots = Object.keys(spec.equipment);
  const ordered = CANONICAL_SLOT_ORDER.filter((slot) => slots.includes(slot));
  const rest = slots.filter((slot) => !ordered.includes(slot)).sort();
  return [...ordered, ...rest];
}

function groupForSlot(slot: string): string {
  if (slot === 'cape') return 'accessory';
  if (slot === 'vfx') return 'vfx';
  if (slot === 'head' || slot === 'hair' || slot === 'torso' || slot === 'arms' || slot === 'legs' || slot === 'skin') return 'body';
  return 'gear';
}

function frameKeyOf(actionId: PocActionId, frameIndex: number): string {
  return `${actionId}.${frameIndex}`;
}

function hardwareStudShapes(spec: BakeRigSpec, tier: CraftTier): BakeShape[] {
  if (!spec.equipment.buckle || !spec.palette.slots.buckle) return [];
  const ppu = TIER_PROJECTION[tier].pixelsPerUnit;
  const spacing = 5 / ppu;
  const radius = 1.5 / tier;
  const cx = 0.075;
  const cy = 0.6;
  const rx = 0.06;
  const ry = 0.115;
  const rz = 0.135;
  const shapes: BakeShape[] = [];
  const yStart = Math.ceil(0.52 / spacing) * spacing;
  const zStart = Math.ceil(-0.11 / spacing);
  for (let y = yStart; y <= 0.68 + 1e-9; y += spacing) {
    for (let zIndex = zStart; zIndex * spacing <= 0.11 + 1e-9; zIndex += 1) {
      const z = zIndex * spacing;
      const q = ((y - cy) / ry) ** 2 + (z / rz) ** 2;
      if (q < 0.02 || q > 0.72) continue;
      const x = cx + rx * Math.sqrt(1 - q);
      shapes.push({ kind: 'ellipsoid', slot: 'buckle', radii: [radius, radius, radius], center: [x + radius * 0.3, y, z] });
    }
  }
  return shapes;
}

export function bakePocRig(spec: BakeRigSpec, options: { tuning?: TuningId } = {}): PocBakeResult {
  const validated = validateBakeRigSpec(spec);
  const tuning = options.tuning ?? 0;
  const tier = validated.tier;
  const N = tier;
  const projection = TIER_PROJECTION[tier];
  const { bands, aoWeight } = tuningParams(tuning);
  const slots = orderedSlots(validated);
  const slotIndexBySlot = new Map<string, number>();
  slots.forEach((slot, index) => slotIndexBySlot.set(slot, index));

  const ownerGrid = new Int16Array(N * N * N);
  const solidCells: number[] = [];
  const variantData = new Map<string, Map<string, SlotGridData>>();
  const baseFull = new Map<string, string[]>();
  const headBoxes = new Map<string, { minX: number; minY: number; maxX: number; maxY: number }>();
  const movingSlots: Record<string, true> = {};
  for (const row of POC_FRAME_ROWS) {
    for (const [slot, offset] of Object.entries(row.offsets)) {
      if (offset.some((value) => value !== 0)) movingSlots[slot] = true;
    }
  }
  const staticShapeCache = new Map<string, number[]>();
  const workingSpec: BakeRigSpec = {
    ...validated,
    shapes: [...validated.shapes, ...hardwareStudShapes(validated, tier)],
  };

  for (const direction of UNIQUE_DIRECTIONS) {
    const perFrame = new Map<string, SlotGridData>();
    for (const row of POC_FRAME_ROWS) {
      const frameProjection = bakeFrameProjection(
        workingSpec,
        tier,
        direction,
        row.offsets,
        slots,
        slotIndexBySlot,
        bands,
        aoWeight,
        ownerGrid,
        solidCells,
        movingSlots,
        staticShapeCache,
      );
      for (const [slot, data] of frameProjection.grids) perFrame.set(`${frameKeyOf(row.actionId, row.frameIndex)}:${slot}`, data);
      if (direction === 'e' && row.actionId === 'idle' && row.frameIndex === 0) {
        if (frameProjection.headBox) headBoxes.set(direction, frameProjection.headBox);
        for (const [slot, data] of frameProjection.grids) {
          if (data.trimmed.length === 0) continue;
          const pivot = projectPivot(TIER_PROJECTION[tier], SLOT_PIVOTS[slot] ?? [0, 0.5, 0]);
          const startX = pivot.px - data.anchor[0];
          const startY = pivot.py - data.anchor[1];
          const rows: string[] = [];
          for (let y = 0; y < N; y += 1) {
            const localY = y - startY;
            if (localY < 0 || localY >= data.trimmed.length) {
              rows.push('.'.repeat(N));
              continue;
            }
            const row = data.trimmed[localY];
            rows.push('.'.repeat(startX) + row + '.'.repeat(N - startX - row.length));
          }
          baseFull.set(slot, rows);
        }
      }
    }
    variantData.set(direction, perFrame);
  }

  const socketNames = slots;
  const rigSockets: Record<string, { parent?: string; pivot: Vec3 }> = { root: { pivot: [0, 0, 0] } };
  const rigSlots: Record<string, { socket: string; group: string }> = {};
  for (const slot of slots) {
    rigSockets[slot] = { parent: 'root', pivot: SLOT_PIVOTS[slot] ?? [0, 0.5, 0] };
    rigSlots[slot] = { socket: slot, group: groupForSlot(slot) };
  }
  const rig2d = {
    defaultProjection: {
      cellWidth: N,
      cellHeight: N,
      groundY: projection.groundY,
      pixelsPerUnit: projection.pixelsPerUnit,
    },
    facingMirrors: { w: true, sw: true, nw: true },
    batches: slots.map((slot) => ({ id: slot, slots: [slot] })),
  };
  const shading2d = {
    ink: validated.palette.ink ?? [18, 20, 30, 255],
    defaultOutlineStyle: 'sel_out_unified',
    slotRamps: Object.fromEntries(
      Object.entries(validated.palette.slots).map(([slot, entry]) => [
        slot,
        {
          deep: entry.ramp.deep,
          dark: entry.ramp.dark,
          mid: entry.ramp.mid,
          light: entry.ramp.light,
          highlight: entry.ramp.highlight,
        },
      ]),
    ),
  };
  const palette = {
    id: validated.palette.id,
    name: validated.palette.name,
    slots: Object.fromEntries(Object.entries(validated.palette.slots).map(([slot, entry]) => [slot, { baseColor: entry.baseColor }])),
    extensions: { 'pxs.shading2d': shading2d },
  };

  const parts: Record<string, PartAsset> = {};
  for (const slot of slots) {
    const partId = validated.equipment[slot];
    const pivot = projectPivot(projection, SLOT_PIVOTS[slot] ?? [0, 0.5, 0]);
    const symbols: Record<string, Pxs2DSymbolDef> = {};
    for (let shade = 1; shade <= 5; shade += 1) symbols[SYMBOL_CHARS[shade - 1]] = { kind: 'color', slot, shade };
    const variants: Record<string, { anchor: [number, number]; grid: string[] }> = {};
    for (const direction of UNIQUE_DIRECTIONS) {
      const perFrame = variantData.get(direction) as Map<string, SlotGridData>;
      for (const row of POC_FRAME_ROWS) {
        const key = `${frameKeyOf(row.actionId, row.frameIndex)}@${direction}`;
        const data = perFrame.get(`${frameKeyOf(row.actionId, row.frameIndex)}:${slot}`);
        variants[key] = data ? { anchor: data.anchor, grid: data.trimmed } : { anchor: [0, 0], grid: [] };
      }
    }
    const baseGrid = baseFull.get(slot) ?? [];
    parts[partId] = {
      id: partId,
      name: `${validated.id} ${slot}`,
      slot,
      representations: {
        'pxs-2d': {
          anchor: [pivot.px, pivot.py],
          symbols,
          grid: baseGrid,
          variants,
        },
      },
    };
  }

  const actionsToBuild = POC_ACTIONS.filter((action) => validated.actions.includes(action));
  if (actionsToBuild.length === 0) throw new Error('BAKE_INPUT_INVALID: POC A needs idle and/or attack actions');
  const clips: Record<string, ClipSpec> = {};
  const actions: CharacterBundle['actions'] = {};
  for (const actionId of actionsToBuild) {
    const rows = POC_FRAME_ROWS.filter((row) => row.actionId === actionId);
    for (const direction of DIRECTION_ORDER) {
      const sourceDirection = direction === 'w' || direction === 'sw' || direction === 'nw' ? MIRROR_SOURCES[direction] : direction;
      const clipId = `${actionId}.${direction}`;
      const frames: ClipKeyframe[] = rows.map((row) => ({
        durationMs: actionId === 'idle' ? 320 : row.frameIndex === 0 ? 120 : 80,
        sockets: Object.fromEntries(
          socketNames.map((socket) => [socket, { pose: `${frameKeyOf(row.actionId, row.frameIndex)}@${sourceDirection}` }]),
        ),
      }));
      clips[clipId] = { id: clipId, loop: actionId === 'idle', frames };
    }
    actions[actionId] = {
      id: actionId,
      name: actionId === 'idle' ? 'Idle' : 'Attack',
      priority: actionId === 'attack' ? 2 : 0,
      loop: actionId === 'idle',
      clipId: `${actionId}.e`,
      clipRules: DIRECTION_ORDER.map((direction) => ({ whenFacing: direction, clipId: `${actionId}.${direction}` })),
    };
  }

  const bundle: CharacterBundle = {
    schemaVersion: SCHEMA_VERSION,
    id: validated.id,
    rig: {
      id: `${validated.id}.rig`,
      referenceHeight: 1,
      facing: { mode: '8dir', canonicalDirection: 'e' },
      sockets: rigSockets,
      slots: rigSlots,
      extensions: { 'pxs.rig2d': rig2d },
    },
    palette,
    parts,
    actions,
    clips,
    equipment: { ...validated.equipment },
  };

  const frames = {} as Record<DirectionId, Record<PocActionId, Uint8ClampedArray[]>>;
  let styleId = 'sel_out_unified';
  for (const direction of UNIQUE_DIRECTIONS) {
    const compiled = compilePixelCharacter(bundle, { facing: direction });
    styleId = compiled.styleId;
    const directionFrames = {} as Record<PocActionId, Uint8ClampedArray[]>;
    for (const actionId of actionsToBuild) {
      const compiledFrames = compiled.frames[actionId];
      directionFrames[actionId] = compiledFrames.map((frame) => {
        if (frame.width !== N || frame.height !== N) {
          throw new Error(`BAKE_INPUT_INVALID: compiled frame ${frame.width}x${frame.height} != ${N}`);
        }
        return frame.rgba;
      });
    }
    frames[direction] = directionFrames;
  }
  for (const [direction, source] of Object.entries(MIRROR_SOURCES) as Array<['w' | 'sw' | 'nw', UniqueDirection]>) {
    const sourceFrames = frames[source];
    const mirrored = {} as Record<PocActionId, Uint8ClampedArray[]>;
    for (const actionId of actionsToBuild) {
      mirrored[actionId] = sourceFrames[actionId].map((rgba) => mirrorRgba(rgba, N));
    }
    frames[direction] = mirrored;
  }

  const headBounds = {} as Record<DirectionId, HeadBounds>;
  for (const direction of UNIQUE_DIRECTIONS) {
    const box = headBoxes.get(direction) ?? { minX: 0, minY: 0, maxX: N - 1, maxY: Math.floor(N / 4) };
    headBounds[direction] = {
      x0: Math.max(0, box.minX - 2),
      y0: Math.max(0, box.minY - 2),
      x1: Math.min(N, box.maxX + 3),
      y1: Math.min(N, box.maxY + 3),
    };
  }
  for (const [direction, source] of Object.entries(MIRROR_SOURCES) as Array<['w' | 'sw' | 'nw', UniqueDirection]>) {
    const box = headBounds[source];
    headBounds[direction] = { x0: N - box.x1, y0: box.y0, x1: N - box.x0, y1: box.y1 };
  }

  return { tier, tuning, spec: validated, bundle, styleId, frames, headBounds };
}

export function craftFrameForCompiled(
  bundle: CharacterBundle,
  width: number,
  height: number,
  rgba: Uint8Array | Uint8ClampedArray,
  lookup: ReadonlyMap<number, { material: string; shade: number } | null> = buildShadeLookup(bundle),
): CraftFrame {
  if (rgba.length !== width * height * 4) throw new CraftError('CRAFT_INPUT_INVALID', 'rgba length does not match frame dimensions');
  const total = width * height;
  const material = new Array<string | null>(total).fill(null);
  const shade = new Array<number | null>(total).fill(null);
  for (let index = 0; index < total; index += 1) {
    const offset = index * 4;
    if (rgba[offset + 3] === 0) continue;
    const key = ((rgba[offset] << 24) | (rgba[offset + 1] << 16) | (rgba[offset + 2] << 8) | rgba[offset + 3]) >>> 0;
    const entry = lookup.get(key);
    if (!entry) {
      throw new CraftError('CRAFT_LUT_MISS', 'compiled pixel colour has no material/shade lookup entry', {
        index,
        x: index % width,
        y: Math.floor(index / width),
        rgba: [rgba[offset], rgba[offset + 1], rgba[offset + 2], rgba[offset + 3]],
      });
    }
    material[index] = entry.material;
    shade[index] = entry.shade;
  }
  return { width, height, rgba, material, shade };
}

