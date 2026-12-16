import {
  RENDER_STYLES,
  SCHEMA_VERSION,
  canonicalStringify,
  validateBundle,
  validateCapabilities,
} from '@pxs-gen/protocol';
import type {
  ActionSpec,
  CharacterBundle,
  ClipKeyframe,
  ClipSpec,
  DirectionId,
  PartAsset,
  Pxs2DSymbolDef,
  RGBA,
  RigSocketDef,
  RigSlotDef,
  Vec3,
} from '@pxs-gen/protocol';
import {
  TIER_DETAIL,
  auditBundleCraft,
  craftFramesFromBundle,
  measureDetailDensity,
  normalizePixelCraft,
} from '@pxs-gen/craft';
import type { BundleCraftAudit, CraftFrame, CraftTier, DetailDensityReport } from '@pxs-gen/craft';

import {
  BAKE_JOINT_IDS,
  BakeryError,
  TIER_PROJECTION,
  YAW,
  validateBakeSpec,
  type BakeActionId,
  type BakeJoint,
  type BakeJointTransform,
  type BakePose,
  type BakeRigSpec,
  type BakeResult,
  type BakeShape,
  type CelReport,
} from './spec.ts';
import { JOINT_HIERARCHY, POSE_LIBRARY, posesFor } from './pose.ts';
import { celMinBandArea, celShadeFrame, checkCelSpeckleGate } from './cel.ts';
import { voxRepresentationKey } from './vox-3d.ts';
import type { Vox3DCell } from './vox-3d.ts';

const SYMBOLS = ['a', 'b', 'c', 'd', 'e'] as const;
const SYMBOL_BY_SHADE: readonly string[] = ['.', 'a', 'b', 'c', 'd', 'e'];
const LIGHT = (() => {
  const length = Math.hypot(-0.45, 0.75, -0.5);
  return [-0.45 / length, 0.75 / length, -0.5 / length] as const;
})();

const GARMENT_RE = /cape|cloth|fabric|legs|pants|robe|sleeve|torso|tunic|arms|dress|skirt|coat|leather|suit/i;
const HARDWARE_RE = /metal|iron|steel|gold|silver|trim|buckle|gem|helmet|weapon|offhand|armor|plate|hardware|gear|chest/i;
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
] as const;
const DIRECTION_ORDER: readonly DirectionId[] = ['e', 'ne', 'n', 's', 'se', 'w', 'sw', 'nw'];
const UNIQUE_8: readonly DirectionId[] = ['e', 'ne', 'n', 's', 'se'];
const UNIQUE_4: readonly DirectionId[] = ['e', 'n', 's'];
const SLOT_JOINT: Readonly<Record<string, BakeJoint>> = {
  cape: 'cape',
  legs: 'root',
  legs_gear: 'root',
  torso: 'torso',
  chest: 'torso',
  vfx: 'torso',
  weapon: 'hand_r',
  arms: 'arm_r',
  arms_gear: 'arm_r',
  head: 'head',
  hair: 'head',
  helmet: 'head',
  offhand: 'hand_l',
  eye: 'head',
  skin: 'hand_r',
  trim: 'torso',
  buckle: 'torso',
  gem: 'torso',
};
const FRAME_COUNTS: Readonly<Record<BakeActionId, Readonly<Record<CraftTier, number>>>> = {
  idle: { 48: 4, 72: 4, 128: 6, 256: 6 },
  walk: { 48: 4, 72: 6, 128: 8, 256: 8 },
  attack: { 48: 4, 72: 5, 128: 6, 256: 6 },
  slash: { 48: 0, 72: 5, 128: 6, 256: 6 },
  roll: { 48: 0, 72: 5, 128: 6, 256: 6 },
  dash: { 48: 0, 72: 3, 128: 4, 256: 4 },
};
const ACTION_DURATIONS: Readonly<Record<BakeActionId, number>> = {
  idle: 800,
  walk: 480,
  attack: 400,
  slash: 480,
  roll: 500,
  dash: 300,
};
const ACTION_TAGS: Readonly<Partial<Record<BakeActionId, readonly string[]>>> = {
  walk: ['locomotion'],
  attack: ['strike'],
  slash: ['slash', 'strike'],
  roll: ['evade'],
  dash: ['evade', 'dash'],
};
const ACTION_PRIORITY: Readonly<Record<BakeActionId, number>> = {
  idle: 0,
  walk: 1,
  attack: 2,
  slash: 3,
  roll: 4,
  dash: 5,
};

type Mat3 = readonly [number, number, number, number, number, number, number, number, number];
interface Affine {
  readonly r: Mat3;
  readonly t: Vec3;
}

function mulMat(a: Mat3, b: Mat3): Mat3 {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
    a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
    a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
    a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
    a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
    a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
    a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
}

function transposeMat(m: Mat3): Mat3 {
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
}

function rotX(degrees: number): Mat3 {
  const angle = (degrees * Math.PI) / 180;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [1, 0, 0, 0, c, -s, 0, s, c];
}

function rotY(degrees: number): Mat3 {
  const angle = (degrees * Math.PI) / 180;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c, 0, s, 0, 1, 0, -s, 0, c];
}

function rotZ(degrees: number): Mat3 {
  const angle = (degrees * Math.PI) / 180;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

function composeAffine(a: Affine, b: Affine): Affine {
  const r = mulMat(a.r, b.r);
  const bx = b.t[0];
  const by = b.t[1];
  const bz = b.t[2];
  const ar = a.r;
  return {
    r,
    t: [
      ar[0] * bx + ar[1] * by + ar[2] * bz + a.t[0],
      ar[3] * bx + ar[4] * by + ar[5] * bz + a.t[1],
      ar[6] * bx + ar[7] * by + ar[8] * bz + a.t[2],
    ],
  };
}

function localJoint(pivot: Vec3, transform: BakeJointTransform): Affine {
  const yaw = transform.yaw ?? 0;
  const pitch = transform.pitch ?? 0;
  const roll = transform.roll ?? 0;
  const rotation = mulMat(rotZ(roll), mulMat(rotX(pitch), rotY(yaw)));
  const offset = transform.offset ?? [0, 0, 0];
  const ox = offset[0] - pivot[0];
  const oy = offset[1] - pivot[1];
  const oz = offset[2] - pivot[2];
  return {
    r: rotation,
    t: [
      pivot[0] + rotation[0] * ox + rotation[1] * oy + rotation[2] * oz,
      pivot[1] + rotation[3] * ox + rotation[4] * oy + rotation[5] * oz,
      pivot[2] + rotation[6] * ox + rotation[7] * oy + rotation[8] * oz,
    ],
  };
}

function jointWorldTransforms(spec: BakeRigSpec, pose: Readonly<Record<BakeJoint, BakeJointTransform>>): Map<BakeJoint, Affine> {
  const local = new Map<BakeJoint, Affine>();
  for (const joint of BAKE_JOINT_IDS) {
    local.set(joint, localJoint(spec.joints[joint], pose[joint] ?? {}));
  }
  const world = new Map<BakeJoint, Affine>();
  const resolve = (joint: BakeJoint): Affine => {
    const cached = world.get(joint);
    if (cached) return cached;
    const own = local.get(joint) as Affine;
    const resolved = joint === 'root' ? own : composeAffine(resolve(JOINT_HIERARCHY[joint]), own);
    world.set(joint, resolved);
    return resolved;
  };
  for (const joint of BAKE_JOINT_IDS) resolve(joint);
  return world;
}

interface PreparedShape {
  kind: BakeShape['kind'];
  slot: string;
  slotIndex: number;
  joint: BakeJoint;
  cx: number;
  cy: number;
  cz: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  hx: number;
  hy: number;
  hz: number;
  rx: number;
  ry: number;
  rz: number;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  radius: number;
  axis: 'x' | 'y' | 'z';
  majorRadius: number;
  minorRadius: number;
  profileU: readonly number[];
  profileV: readonly number[];
  profileRadius: number;
  depth: number;
  garment: boolean;
  relief: boolean;
  cape: boolean;
  widthZ: number;
}

function prepareShape(shape: BakeShape, slotIndex: number): PreparedShape {
  const prepared: PreparedShape = {
    kind: shape.kind,
    slot: shape.slot,
    slotIndex,
    joint: shape.joint ?? 'root',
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
    profileRadius: 0,
    depth: 0,
    garment: GARMENT_RE.test(shape.slot) && !HARDWARE_RE.test(shape.slot),
    relief: (GARMENT_RE.test(shape.slot) && !HARDWARE_RE.test(shape.slot)) || /^(chest|offhand|helmet|weapon)$/.test(shape.slot),
    cape: /cape/i.test(shape.slot),
    widthZ: 0.3,
  };
  switch (shape.kind) {
    case 'box': {
      prepared.cx = shape.center[0];
      prepared.cy = shape.center[1];
      prepared.cz = shape.center[2];
      prepared.hx = shape.size[0] / 2;
      prepared.hy = shape.size[1] / 2;
      prepared.hz = shape.size[2] / 2;
      prepared.minX = -prepared.hx;
      prepared.maxX = prepared.hx;
      prepared.minY = -prepared.hy;
      prepared.maxY = prepared.hy;
      prepared.minZ = -prepared.hz;
      prepared.maxZ = prepared.hz;
      prepared.widthZ = shape.size[2];
      break;
    }
    case 'ellipsoid': {
      prepared.cx = shape.center[0];
      prepared.cy = shape.center[1];
      prepared.cz = shape.center[2];
      prepared.rx = shape.radii[0];
      prepared.ry = shape.radii[1];
      prepared.rz = shape.radii[2];
      prepared.minX = -prepared.rx;
      prepared.maxX = prepared.rx;
      prepared.minY = -prepared.ry;
      prepared.maxY = prepared.ry;
      prepared.minZ = -prepared.rz;
      prepared.maxZ = prepared.rz;
      prepared.widthZ = shape.radii[2] * 2;
      break;
    }
    case 'capsule': {
      const from: Vec3 = [shape.from[0], shape.from[1], shape.from[2]];
      const to: Vec3 = [shape.to[0], shape.to[1], shape.to[2]];
      prepared.cx = (from[0] + to[0]) / 2;
      prepared.cy = (from[1] + to[1]) / 2;
      prepared.cz = (from[2] + to[2]) / 2;
      prepared.radius = shape.radius;
      prepared.ax = (from[0] - to[0]) / 2;
      prepared.ay = (from[1] - to[1]) / 2;
      prepared.az = (from[2] - to[2]) / 2;
      prepared.bx = -prepared.ax;
      prepared.by = -prepared.ay;
      prepared.bz = -prepared.az;
      prepared.minX = Math.min(prepared.ax, prepared.bx) - prepared.radius;
      prepared.maxX = Math.max(prepared.ax, prepared.bx) + prepared.radius;
      prepared.minY = Math.min(prepared.ay, prepared.by) - prepared.radius;
      prepared.maxY = Math.max(prepared.ay, prepared.by) + prepared.radius;
      prepared.minZ = Math.min(prepared.az, prepared.bz) - prepared.radius;
      prepared.maxZ = Math.max(prepared.az, prepared.bz) + prepared.radius;
      prepared.widthZ = prepared.radius * 2;
      break;
    }
    case 'torus': {
      prepared.cx = shape.center[0];
      prepared.cy = shape.center[1];
      prepared.cz = shape.center[2];
      prepared.axis = shape.axis;
      prepared.majorRadius = shape.majorRadius;
      prepared.minorRadius = shape.minorRadius;
      const radial = shape.majorRadius + shape.minorRadius;
      if (shape.axis === 'y') {
        prepared.minX = -radial;
        prepared.maxX = radial;
        prepared.minY = -shape.minorRadius;
        prepared.maxY = shape.minorRadius;
        prepared.minZ = -radial;
        prepared.maxZ = radial;
      } else if (shape.axis === 'x') {
        prepared.minX = -shape.minorRadius;
        prepared.maxX = shape.minorRadius;
        prepared.minY = -radial;
        prepared.maxY = radial;
        prepared.minZ = -radial;
        prepared.maxZ = radial;
      } else {
        prepared.minX = -radial;
        prepared.maxX = radial;
        prepared.minY = -radial;
        prepared.maxY = radial;
        prepared.minZ = -shape.minorRadius;
        prepared.maxZ = shape.minorRadius;
      }
      prepared.widthZ = shape.majorRadius * 2;
      break;
    }
    case 'extrude': {
      prepared.cx = shape.center[0];
      prepared.cy = shape.center[1];
      prepared.cz = shape.center[2];
      prepared.axis = shape.axis;
      prepared.depth = shape.depth;
      prepared.profileU = shape.profile.map((point) => point[0]);
      prepared.profileV = shape.profile.map((point) => point[1]);
      let profileRadius = 0;
      for (let index = 0; index < prepared.profileU.length; index += 1) {
        const u = prepared.profileU[index] as number;
        const v = prepared.profileV[index] as number;
        profileRadius = Math.max(profileRadius, Math.sqrt(u * u + v * v));
      }
      prepared.profileRadius = profileRadius;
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
        prepared.minX = minU;
        prepared.maxX = maxU;
        prepared.minY = -halfDepth;
        prepared.maxY = halfDepth;
        prepared.minZ = minV;
        prepared.maxZ = maxV;
      } else if (shape.axis === 'x') {
        prepared.minX = -halfDepth;
        prepared.maxX = halfDepth;
        prepared.minY = minV;
        prepared.maxY = maxV;
        prepared.minZ = minU;
        prepared.maxZ = maxU;
      } else {
        prepared.minX = minU;
        prepared.maxX = maxU;
        prepared.minY = minV;
        prepared.maxY = maxV;
        prepared.minZ = -halfDepth;
        prepared.maxZ = halfDepth;
      }
      prepared.widthZ = prepared.maxZ - prepared.minZ;
      break;
    }
  }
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
      distance = Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0);
      break;
    }
    case 'ellipsoid': {
      const x = lx / shape.rx;
      const y = ly / shape.ry;
      const z = lz / shape.rz;
      const k0 = Math.sqrt(x * x + y * y + z * z);
      if (k0 === 0) {
        distance = -Math.min(shape.rx, shape.ry, shape.rz);
        break;
      }
      const x2 = lx / (shape.rx * shape.rx);
      const y2 = ly / (shape.ry * shape.ry);
      const z2 = lz / (shape.rz * shape.rz);
      const k1 = Math.sqrt(x2 * x2 + y2 * y2 + z2 * z2);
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
      const dx = pax - bax * h;
      const dy = pay - bay * h;
      const dz = paz - baz * h;
      distance = Math.sqrt(dx * dx + dy * dy + dz * dz) - shape.radius;
      break;
    }
    case 'torus': {
      let q: number;
      let theta: number;
      if (shape.axis === 'y') {
        q = Math.sqrt(lx * lx + lz * lz) - shape.majorRadius;
        theta = Math.atan2(lz, lx);
        distance = Math.sqrt(q * q + ly * ly) - shape.minorRadius;
      } else if (shape.axis === 'x') {
        q = Math.sqrt(ly * ly + lz * lz) - shape.majorRadius;
        theta = Math.atan2(lz, ly);
        distance = Math.sqrt(q * q + lx * lx) - shape.minorRadius;
      } else {
        q = Math.sqrt(lx * lx + ly * ly) - shape.majorRadius;
        theta = Math.atan2(ly, lx);
        distance = Math.sqrt(q * q + lz * lz) - shape.minorRadius;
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
      const profileRadius = shape.profileRadius;
      if (profileRadius > 0) {
        const phi = Math.atan2(v, u);
        plane -= ((0.25 * profileRadius) / segments) * Math.sin(segments * phi);
      }
      distance = Math.max(plane, Math.abs(axial) - shape.depth / 2);
      break;
    }
  }
  if (shape.relief && shape.garment && shape.cape) {
    const detail = TIER_DETAIL[tier];
    const waves = Math.max(2, Math.round(detail.foldSegments * 1.5));
    const kw = (2 * Math.PI * waves) / Math.max(0.12, shape.widthZ);
    const ampw = 0.9 / kw;
    distance -= ampw * Math.sin(kw * lz);
  }
  return distance;
}

interface SlotBounds {
  cx: number;
  cy: number;
  cz: number;
  rx: number;
  ry: number;
  rz: number;
  joint: BakeJoint;
}

function slotBounds(spec: BakeRigSpec, slot: string): SlotBounds | null {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let joint: BakeJoint = 'root';
  let found = false;
  for (const shape of spec.shapes) {
    if (shape.slot !== slot) continue;
    found = true;
    joint = shape.joint ?? 'root';
    if (shape.kind === 'box') {
      minX = Math.min(minX, shape.center[0] - shape.size[0] / 2);
      maxX = Math.max(maxX, shape.center[0] + shape.size[0] / 2);
      minY = Math.min(minY, shape.center[1] - shape.size[1] / 2);
      maxY = Math.max(maxY, shape.center[1] + shape.size[1] / 2);
      minZ = Math.min(minZ, shape.center[2] - shape.size[2] / 2);
      maxZ = Math.max(maxZ, shape.center[2] + shape.size[2] / 2);
    } else if (shape.kind === 'ellipsoid') {
      minX = Math.min(minX, shape.center[0] - shape.radii[0]);
      maxX = Math.max(maxX, shape.center[0] + shape.radii[0]);
      minY = Math.min(minY, shape.center[1] - shape.radii[1]);
      maxY = Math.max(maxY, shape.center[1] + shape.radii[1]);
      minZ = Math.min(minZ, shape.center[2] - shape.radii[2]);
      maxZ = Math.max(maxZ, shape.center[2] + shape.radii[2]);
    } else if (shape.kind === 'capsule') {
      const r = shape.radius;
      minX = Math.min(minX, shape.from[0] - r, shape.to[0] - r);
      maxX = Math.max(maxX, shape.from[0] + r, shape.to[0] + r);
      minY = Math.min(minY, shape.from[1] - r, shape.to[1] - r);
      maxY = Math.max(maxY, shape.from[1] + r, shape.to[1] + r);
      minZ = Math.min(minZ, shape.from[2] - r, shape.to[2] - r);
      maxZ = Math.max(maxZ, shape.from[2] + r, shape.to[2] + r);
    } else if (shape.kind === 'torus') {
      const r = shape.majorRadius + shape.minorRadius;
      minX = Math.min(minX, shape.center[0] - r);
      maxX = Math.max(maxX, shape.center[0] + r);
      minY = Math.min(minY, shape.center[1] - r);
      maxY = Math.max(maxY, shape.center[1] + r);
      minZ = Math.min(minZ, shape.center[2] - r);
      maxZ = Math.max(maxZ, shape.center[2] + r);
    } else {
      minX = Math.min(minX, shape.center[0] - shape.depth / 2);
      maxX = Math.max(maxX, shape.center[0] + shape.depth / 2);
      minY = Math.min(minY, shape.center[1] - shape.depth / 2);
      maxY = Math.max(maxY, shape.center[1] + shape.depth / 2);
      minZ = Math.min(minZ, shape.center[2] - shape.depth / 2);
      maxZ = Math.max(maxZ, shape.center[2] + shape.depth / 2);
    }
  }
  if (!found) return null;
  return {
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    cz: (minZ + maxZ) / 2,
    rx: Math.max(0.02, (maxX - minX) / 2),
    ry: Math.max(0.02, (maxY - minY) / 2),
    rz: Math.max(0.02, (maxZ - minZ) / 2),
    joint,
  };
}

function hardwareStudShapes(spec: BakeRigSpec, tier: CraftTier): BakeShape[] {
  const slot = ['buckle', 'gem', 'trim'].find(
    (candidate) => spec.equipment[candidate] !== undefined && spec.palette.slots[candidate] !== undefined,
  );
  const bounds = slotBounds(spec, 'helmet') ?? slotBounds(spec, 'head') ?? slotBounds(spec, 'torso');
  if (!slot || !bounds) return [];
  const tierIndex = tier === 48 ? 0 : tier === 72 ? 1 : tier === 128 ? 2 : 3;
  const perRing = [8, 10, 12, 16][tierIndex];
  const ppu = TIER_PROJECTION[tier].pixelsPerUnit;
  const radius = 1.25 / ppu;
  const shapes: BakeShape[] = [];
  for (let index = 0; index < perRing; index += 1) {
    const angle = (2 * Math.PI * (index + 0.5)) / perRing;
    shapes.push({
      kind: 'ellipsoid',
      slot,
      radii: [radius, radius, radius],
      center: [bounds.cx + bounds.rx * Math.cos(angle), bounds.cy, bounds.cz + bounds.rz * Math.sin(angle)],
      joint: bounds.joint,
    });
  }
  return shapes;
}

function garmentRidgeShapes(spec: BakeRigSpec, tier: CraftTier): BakeShape[] {
  const slot = ['torso', 'chest', 'cape', 'legs'].find(
    (candidate) => spec.equipment[candidate] !== undefined && spec.palette.slots[candidate] !== undefined,
  );
  if (!slot) return [];
  const bounds = slotBounds(spec, slot);
  if (!bounds) return [];
  const tierIndex = tier === 48 ? 0 : tier === 72 ? 1 : tier === 128 ? 2 : 3;
  const perRing = [5, 7, 9, 13][tierIndex];
  const ppu = TIER_PROJECTION[tier].pixelsPerUnit;
  const radius = 1.8 / ppu;
  const halfLength = 2.5 / ppu;
  const heightPx = bounds.ry * 2 * ppu;
  const rows = Math.min(5, Math.max(1, Math.floor((heightPx - 6) / 8) + 1));
  const rowSpacing = 8 / ppu;
  const shapes: BakeShape[] = [];
  for (let row = 0; row < rows; row += 1) {
    const y = bounds.cy + (row - (rows - 1) / 2) * rowSpacing;
    for (let index = 0; index < perRing; index += 1) {
      const angle = (2 * Math.PI * (index + 0.5 + row * 0.37)) / perRing;
      const x = bounds.cx + bounds.rx * Math.cos(angle);
      const z = bounds.cz + bounds.rz * Math.sin(angle);
      shapes.push({
        kind: 'capsule',
        slot,
        from: [x, y - halfLength, z],
        to: [x, y + halfLength, z],
        radius,
        joint: bounds.joint,
      });
    }
  }
  return shapes;
}

function armRidgeShapes(spec: BakeRigSpec, tier: CraftTier): BakeShape[] {
  const tierIndex = tier === 48 ? 0 : tier === 72 ? 1 : tier === 128 ? 2 : 3;
  const ppu = TIER_PROJECTION[tier].pixelsPerUnit;
  const segmentCount = [1, 2, 3, 5][tierIndex];
  const ridgeRadius = 1.15 / ppu;
  const ridgeLength = 5 / ppu;
  const gap = 2 / ppu;
  const azimuths = 6;
  const shapes: BakeShape[] = [];
  for (const shape of spec.shapes) {
    if (shape.kind !== 'capsule' || shape.slot !== 'arms') continue;
    const dx = shape.to[0] - shape.from[0];
    const dy = shape.to[1] - shape.from[1];
    const dz = shape.to[2] - shape.from[2];
    const length = Math.hypot(dx, dy, dz);
    if (length < 1e-6) continue;
    const ax = dx / length;
    const ay = dy / length;
    const az = dz / length;
    const ref = Math.abs(ay) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let ux = ay * ref[2] - az * ref[1];
    let uy = az * ref[0] - ax * ref[2];
    let uz = ax * ref[1] - ay * ref[0];
    const ul = Math.hypot(ux, uy, uz);
    ux /= ul;
    uy /= ul;
    uz /= ul;
    const vx = ay * uz - az * uy;
    const vy = az * ux - ax * uz;
    const vz = ax * uy - ay * ux;
    const total = segmentCount * ridgeLength + (segmentCount - 1) * gap;
    const mx = (shape.from[0] + shape.to[0]) / 2;
    const my = (shape.from[1] + shape.to[1]) / 2;
    const mz = (shape.from[2] + shape.to[2]) / 2;
    const halfLength = ridgeLength / 2;
    for (let segment = 0; segment < segmentCount; segment += 1) {
      const along = -total / 2 + halfLength + segment * (ridgeLength + gap);
      const px = mx + ax * along;
      const py = my + ay * along;
      const pz = mz + az * along;
      for (let index = 0; index < azimuths; index += 1) {
        const angle = (2 * Math.PI * (index + 0.5)) / azimuths;
        const rx = ux * Math.cos(angle) + vx * Math.sin(angle);
        const ry = uy * Math.cos(angle) + vy * Math.sin(angle);
        const rz = uz * Math.cos(angle) + vz * Math.sin(angle);
        const offset = shape.radius * 0.9;
        const cx = px + rx * offset;
        const cy = py + ry * offset;
        const cz = pz + rz * offset;
        shapes.push({
          kind: 'capsule',
          slot: shape.slot,
          from: [cx - ax * halfLength, cy - ay * halfLength, cz - az * halfLength],
          to: [cx + ax * halfLength, cy + ay * halfLength, cz + az * halfLength],
          radius: ridgeRadius,
          joint: shape.joint ?? 'root',
        });
      }
    }
  }
  return shapes;
}

function garmentBumpShapes(spec: BakeRigSpec, tier: CraftTier): BakeShape[] {
  const slot = ['torso', 'cape', 'legs', 'chest'].find(
    (candidate) => spec.equipment[candidate] !== undefined && spec.palette.slots[candidate] !== undefined,
  );
  const bounds = slotBounds(spec, 'head') ?? slotBounds(spec, 'torso');
  if (!slot || !bounds) return [];
  const tierIndex = tier === 48 ? 0 : tier === 72 ? 1 : tier === 128 ? 2 : 3;
  const perRing = [5, 7, 9, 13][tierIndex];
  const ppu = TIER_PROJECTION[tier].pixelsPerUnit;
  const radius = [2.7, 3.2, 4.2, 5.8][tierIndex] / ppu;
  const y = bounds.cy - bounds.ry * 0.35;
  const scale = Math.sqrt(Math.max(0.1, 1 - ((y - bounds.cy) / bounds.ry) ** 2));
  const shapes: BakeShape[] = [];
  for (let index = 0; index < perRing; index += 1) {
    const angle = (2 * Math.PI * (index + 0.25)) / perRing;
    shapes.push({
      kind: 'ellipsoid',
      slot,
      radii: [radius, radius, radius],
      center: [bounds.cx + bounds.rx * scale * Math.cos(angle), y, bounds.cz + bounds.rz * scale * Math.sin(angle)],
      joint: bounds.joint,
    });
  }
  return shapes;
}

function orderedSlots(spec: BakeRigSpec): string[] {
  const slots = Object.keys(spec.equipment);
  const ordered: string[] = CANONICAL_SLOT_ORDER.filter((slot) => slots.includes(slot));
  const rest = slots.filter((slot) => !ordered.includes(slot)).sort();
  return [...ordered, ...rest];
}

function groupForSlot(slot: string): string {
  if (slot === 'cape') return 'accessory';
  if (slot === 'vfx') return 'vfx';
  if (slot === 'head' || slot === 'hair' || slot === 'torso' || slot === 'arms' || slot === 'legs' || slot === 'skin') return 'body';
  return 'gear';
}

function slotJoint(spec: BakeRigSpec, slot: string): BakeJoint {
  return SLOT_JOINT[slot] ?? 'torso';
}

function projectPivot(
  projection: { groundY: number; pixelsPerUnit: number; cellWidth: number },
  pivot: Vec3,
): [number, number] {
  return [
    Math.floor(projection.cellWidth / 2) + Math.round(pivot[0] * projection.pixelsPerUnit),
    Math.round(projection.groundY) - Math.round(pivot[1] * projection.pixelsPerUnit),
  ];
}

function rampColorForSlot(spec: BakeRigSpec, slot: string, shade: number): RGBA {
  const ramp = spec.palette.slots[slot]?.ramp;
  if (!ramp) return [255, 255, 255, 255];
  switch (shade) {
    case 1:
      return ramp.dark;
    case 2:
      return ramp.mid;
    case 3:
      return ramp.light;
    case 4:
      return ramp.highlight;
    case 5:
      return ramp.deep;
    default:
      return ramp.mid;
  }
}

function symbolsFor(slot: string): Record<string, Pxs2DSymbolDef> {
  const symbols: Record<string, Pxs2DSymbolDef> = {};
  for (let shade = 1; shade <= 5; shade += 1) {
    symbols[SYMBOLS[shade - 1]] = { kind: 'color', slot, shade };
  }
  return symbols;
}

export interface SlotGridData {
  grid: string[];
  anchor: [number, number];
}

export interface FrameProjection {
  slots: Map<string, SlotGridData | null>;
  cel: CelReport;
  rawMask: Uint8Array;
}

interface WorldShape {
  shape: PreparedShape;
  invR: Mat3;
  invT: Vec3;
  worldR: Mat3;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

function buildBaseGrid(tier: number, data: SlotGridData | null, pivotPx: number, pivotPy: number): string[] {
  const rows: string[][] = Array.from({ length: tier }, () => new Array<string>(tier).fill('.'));
  if (data && data.grid.length > 0) {
    const startX = pivotPx - data.anchor[0];
    const startY = pivotPy - data.anchor[1];
    for (let y = 0; y < data.grid.length; y += 1) {
      const gy = startY + y;
      if (gy < 0 || gy >= tier) continue;
      const row = data.grid[y];
      for (let x = 0; x < row.length; x += 1) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const gx = startX + x;
        if (gx < 0 || gx >= tier) continue;
        rows[gy][gx] = ch;
      }
    }
  }
  return rows.map((row) => row.join(''));
}

function sha256Hex(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const length = bytes.length;
  const bitLength = length * 8;
  const padded = new Uint8Array((((length + 9) + 63) >> 6) << 6);
  padded.set(bytes);
  padded[length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bitLength / 0x100000000));
  view.setUint32(padded.length - 4, bitLength >>> 0);
  const k = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);
  const rotr = (value: number, bits: number): number => (value >>> bits) | (value << (32 - bits));
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let index = 0; index < 16; index += 1) w[index] = view.getUint32(offset + index * 4);
    for (let index = 16; index < 64; index += 1) {
      const s0 = rotr(w[index - 15], 7) ^ rotr(w[index - 15], 18) ^ (w[index - 15] >>> 3);
      const s1 = rotr(w[index - 2], 17) ^ rotr(w[index - 2], 19) ^ (w[index - 2] >>> 10);
      w[index] = (w[index - 16] + s0 + w[index - 7] + s1) >>> 0;
    }
    let a = h[0];
    let b = h[1];
    let c = h[2];
    let d = h[3];
    let e = h[4];
    let f = h[5];
    let g = h[6];
    let hh = h[7];
    for (let index = 0; index < 64; index += 1) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + s1 + ch + k[index] + w[index]) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }
  let hex = '';
  for (const word of h) hex += word.toString(16).padStart(8, '0');
  return hex;
}

function actionName(action: BakeActionId): string {
  return action.charAt(0).toUpperCase() + action.slice(1);
}
interface SlotShapeEntry {
  readonly shape: PreparedShape;
  readonly order: number;
}

interface PartProjection {
  readonly pixels: number[];
  readonly zs: number[];
  readonly cells: number[];
  readonly shapeOrders: number[];
  solidCells?: number[];
  voxels?: Vox3DCell[];
}

function jointChain(joint: BakeJoint): BakeJoint[] {
  const chain: BakeJoint[] = [];
  let current: BakeJoint = joint;
  for (;;) {
    chain.push(current);
    if (current === 'root') break;
    current = JOINT_HIERARCHY[current];
  }
  return chain;
}

function slotJointsOf(entries: readonly SlotShapeEntry[]): BakeJoint[] {
  const used = new Set<BakeJoint>();
  for (const entry of entries) for (const joint of jointChain(entry.shape.joint)) used.add(joint);
  return BAKE_JOINT_IDS.filter((joint) => used.has(joint));
}

function buildWorldShapes(
  shapes: readonly PreparedShape[],
  jointWorld: ReadonlyMap<BakeJoint, Affine>,
  facingR: Mat3,
): WorldShape[] {
  return shapes.map((shape) => {
    const world = jointWorld.get(shape.joint) as Affine;
    const wr = mulMat(facingR, world.r);
    const wt: Vec3 = [
      facingR[0] * world.t[0] + facingR[1] * world.t[1] + facingR[2] * world.t[2],
      facingR[3] * world.t[0] + facingR[4] * world.t[1] + facingR[5] * world.t[2],
      facingR[6] * world.t[0] + facingR[7] * world.t[1] + facingR[8] * world.t[2],
    ];
    const invR = transposeMat(wr);
    const invT: Vec3 = [
      -(invR[0] * wt[0] + invR[1] * wt[1] + invR[2] * wt[2]),
      -(invR[3] * wt[0] + invR[4] * wt[1] + invR[5] * wt[2]),
      -(invR[6] * wt[0] + invR[7] * wt[1] + invR[8] * wt[2]),
    ];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const lx of [shape.cx + shape.minX, shape.cx + shape.maxX]) {
      for (const ly of [shape.cy + shape.minY, shape.cy + shape.maxY]) {
        for (const lz of [shape.cz + shape.minZ, shape.cz + shape.maxZ]) {
          const wx = wr[0] * lx + wr[1] * ly + wr[2] * lz + wt[0];
          const wy = wr[3] * lx + wr[4] * ly + wr[5] * lz + wt[1];
          const wz = wr[6] * lx + wr[7] * ly + wr[8] * lz + wt[2];
          if (wx < minX) minX = wx;
          if (wx > maxX) maxX = wx;
          if (wy < minY) minY = wy;
          if (wy > maxY) maxY = wy;
          if (wz < minZ) minZ = wz;
          if (wz > maxZ) maxZ = wz;
        }
      }
    }
    return { shape, invR, invT, worldR: wr, minX, maxX, minY, maxY, minZ, maxZ };
  });
}

export function headBoundsForFrame(
  bundle: CharacterBundle,
  action: string,
  frameIndex: number,
  direction: DirectionId,
): { x0: number; y0: number; x1: number; y1: number } | undefined {
  const headPart = Object.values(bundle.parts).find((part) => part.slot === 'head');
  if (!headPart) return undefined;
  const payload = headPart.representations['pxs-2d'] as
    | { variants?: Record<string, { anchor?: readonly [number, number]; grid: readonly string[] }> }
    | undefined;
  const variant = payload?.variants?.[`${action}.${String(frameIndex)}@${direction}`];
  const rig2d = bundle.rig.extensions?.['pxs.rig2d'] as
    | { defaultProjection?: { cellWidth: number; cellHeight?: number; groundY: number; pixelsPerUnit: number } }
    | undefined;
  const projection = rig2d?.defaultProjection;
  if (!projection) return undefined;
  const socketName = bundle.rig.slots[headPart.slot]?.socket ?? headPart.slot;
  const pivot = bundle.rig.sockets[socketName]?.pivot ?? [0, 0, 0];
  const pivotPx = Math.floor(projection.cellWidth / 2) + Math.round(pivot[0] * projection.pixelsPerUnit);
  const pivotPy = projection.groundY - Math.round(pivot[1] * projection.pixelsPerUnit);
  const margin = Math.round(projection.cellWidth * 0.2);
  if (!variant || variant.grid.length === 0) {
    return {
      x0: Math.max(0, pivotPx - margin),
      y0: Math.max(0, pivotPy - margin),
      x1: Math.min(projection.cellWidth, pivotPx + margin),
      y1: Math.min(projection.cellHeight ?? projection.cellWidth, pivotPy + margin),
    };
  }
  const anchor = variant.anchor ?? [0, 0];
  const x0 = pivotPx - anchor[0];
  const y0 = pivotPy - anchor[1];
  // The head slot's own grid is a tight crop of visible head pixels; widen it
  // by the tier-scaled margin the §3.4.2 head bounding box expects.
  return {
    x0: Math.max(0, x0 - margin),
    y0: Math.max(0, y0 - margin),
    x1: Math.min(projection.cellWidth, x0 + (variant.grid[0]?.length ?? 0) + margin),
    y1: Math.min(projection.cellWidth, y0 + variant.grid.length + margin),
  };
}

function voxelsOf(entry: PartProjection, slot: string, tier: number): Vox3DCell[] {
  if (entry.voxels) return entry.voxels;
  if (!entry.solidCells) throw new BakeryError('BAKE_CRAFT_FAILED', `canonical vox-3d cells are missing for slot ${slot}`);
  // Keep the visible voxel shell: cells with at least one empty face
  // neighbour. Interior cells are never the nearest voxel along a canonical
  // view ray, so their projection is identical while the bundle stays small.
  const solid = new Set(entry.solidCells);
  const voxels: Vox3DCell[] = [];
  const N = tier;
  const N2 = N * N;
  for (const cellIndex of entry.solidCells) {
    const iy = Math.floor(cellIndex / N2);
    const remainder = cellIndex - iy * N2;
    const iz = Math.floor(remainder / N);
    const ix = remainder - iz * N;
    let surface = false;
    if (ix > 0 && !solid.has(cellIndex - 1)) surface = true;
    else if (ix + 1 < N && !solid.has(cellIndex + 1)) surface = true;
    else if (iy > 0 && !solid.has(cellIndex - N2)) surface = true;
    else if (iy + 1 < N && !solid.has(cellIndex + N2)) surface = true;
    else if (iz > 0 && !solid.has(cellIndex - N)) surface = true;
    else if (iz + 1 < N && !solid.has(cellIndex + N)) surface = true;
    if (surface) voxels.push([ix, iy, iz, slot]);
  }
  entry.voxels = voxels;
  return voxels;
}

const SHADE_LUMINANCE: readonly number[] = [5, 1, 2, 3, 4];

function writeGridCell(data: SlotGridData, pivot: [number, number], canvasX: number, canvasY: number, char: string): void {
  const originX = pivot[0] - data.anchor[0];
  const originY = pivot[1] - data.anchor[1];
  let lx = canvasX - originX;
  let ly = canvasY - originY;
  const height = data.grid.length;
  let width = 0;
  for (const row of data.grid) if (row.length > width) width = row.length;
  if (lx < 0 || ly < 0 || lx >= width || ly >= height) {
    const minX = Math.min(0, lx);
    const minY = Math.min(0, ly);
    const maxX = Math.max(width - 1, lx);
    const maxY = Math.max(height - 1, ly);
    const next: string[][] = Array.from({ length: maxY - minY + 1 }, () => new Array<string>(maxX - minX + 1).fill('.'));
    for (let y = 0; y < height; y += 1) {
      const row = data.grid[y] ?? '';
      for (let x = 0; x < row.length; x += 1) {
        const value = row[x];
        if (value !== undefined && value !== '.' && value !== ' ') next[y - minY][x - minX] = value;
      }
    }
    data.grid = next.map((row) => row.join(''));
    data.anchor = [pivot[0] - (originX + minX), pivot[1] - (originY + minY)];
    lx -= minX;
    ly -= minY;
  }
  const row = data.grid[ly] ?? '';
  const padded = row.padEnd(lx + 1, '.');
  data.grid[ly] = padded.slice(0, lx) + char + padded.slice(lx + 1);
}

/**
 * Frame-level craft closure before the bundle is fixed: simulate the compiled
 * silhouette (layer overwrite + one unified ink pass), then patch per-slot
 * grids for diagonal outline pinches, occluded orphan specks, missing primary
 * shades and oversized flat shade regions.
 */
export function repairProjectionCraft(
  projections: Iterable<FrameProjection>,
  slots: readonly string[],
  pivotBySlot: ReadonlyMap<string, [number, number]>,
  tier: CraftTier,
): void {
  const N = tier;
  const size = N * N;
  const minArea = celMinBandArea(tier);
  const mat = new Int16Array(size);
  const shadeAt = new Uint8Array(size);
  const visited = new Int32Array(size);
  const queue = new Int32Array(size);
  const cleanSlot = new Int32Array(size);
  const cleanShade = new Uint8Array(size);
  const regionOf = new Int32Array(size);
  const regionQueue = new Int32Array(size);
  const cellOrder = new Int32Array(size);
  const regionSlot = new Int32Array(size);
  const regionShade = new Uint8Array(size);
  const regionStart = new Int32Array(size);
  const regionLen = new Int32Array(size);
  const regionParent = new Int32Array(size);
  const regionArea = new Int32Array(size);
  const slotMaterial = new Int32Array(slots.length);
  const slotShadeMask = new Int32Array(slots.length);
  const movedCells = new Set<number>();
  let stamp = 0;
  const dirs: ReadonlyArray<readonly [number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  const patchCell = (
    projection: FrameProjection,
    slotIndex: number,
    x: number,
    y: number,
    char: string,
  ): void => {
    const slotName = slots[slotIndex] as string;
    const data = projection.slots.get(slotName);
    const pivot = pivotBySlot.get(slotName);
    if (!data || !pivot) return;
    writeGridCell(data, pivot, x, y, char);
  };

  // Merge any sub-minArea shade region left by repair into its largest
  // same-slot neighbour, restore a third band on primary slots if cleanup
  // collapsed one, then report cel statistics from the repaired grids.
  const finalizeProjection = (projection: FrameProjection): void => {
    cleanSlot.fill(-1);
    cleanShade.fill(0);
    for (let slotIndex = 0; slotIndex < slots.length; slotIndex += 1) {
      const slotName = slots[slotIndex] as string;
      const data = projection.slots.get(slotName);
      if (!data) continue;
      const pivot = pivotBySlot.get(slotName);
      if (!pivot) continue;
      const originX = pivot[0] - data.anchor[0];
      const originY = pivot[1] - data.anchor[1];
      for (let row = 0; row < data.grid.length; row += 1) {
        const line = data.grid[row] ?? '';
        const y = originY + row;
        if (y < 0 || y >= N) continue;
        for (let col = 0; col < line.length; col += 1) {
          const ch = line[col];
          if (ch === undefined || ch === '.' || ch === ' ') continue;
          const shadeValue = ch.charCodeAt(0) - 96;
          if (shadeValue < 1 || shadeValue > 5) continue;
          const x = originX + col;
          if (x < 0 || x >= N) continue;
          const index = y * N + x;
          cleanSlot[index] = slotIndex;
          cleanShade[index] = shadeValue;
        }
      }
    }
    movedCells.clear();
    let regionCount = 0;
    const findRegion = (id: number): number => {
      let root = id;
      while (regionParent[root] !== root) root = regionParent[root] as number;
      let current = id;
      while (regionParent[current] !== current) {
        const next = regionParent[current] as number;
        regionParent[current] = root;
        current = next;
      }
      return root;
    };
    const relabel = (): void => {
      regionOf.fill(-1);
      regionCount = 0;
      let orderCount = 0;
      for (let start = 0; start < size; start += 1) {
        if (regionOf[start] !== -1) continue;
        const slot = cleanSlot[start] as number;
        if (slot < 0) continue;
        const shade = cleanShade[start] as number;
        if (shade === 0) continue;
        const id = regionCount;
        regionCount += 1;
        regionSlot[id] = slot;
        regionShade[id] = shade;
        regionStart[id] = orderCount;
        regionParent[id] = id;
        let head = 0;
        let tail = 0;
        regionQueue[tail] = start;
        tail += 1;
        regionOf[start] = id;
        while (head < tail) {
          const cell = regionQueue[head] as number;
          head += 1;
          cellOrder[orderCount] = cell;
          orderCount += 1;
          const cx = cell % N;
          const cy = (cell - cx) / N;
          for (const [dx, dy] of dirs) {
            const nx = cx + dx;
            const ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
            const next = ny * N + nx;
            if (regionOf[next] !== -1 || cleanSlot[next] !== slot || cleanShade[next] !== shade) continue;
            regionOf[next] = id;
            regionQueue[tail] = next;
            tail += 1;
          }
        }
        regionLen[id] = orderCount - (regionStart[id] as number);
        regionArea[id] = regionLen[id] as number;
      }
    };
    for (let pass = 0; pass < size; pass += 1) {
      relabel();
      let merged = false;
      for (let id = 0; id < regionCount; id += 1) {
        if (findRegion(id) !== id) continue;
        if ((regionArea[id] as number) >= minArea) continue;
        const slot = regionSlot[id] as number;
        let bestRoot = -1;
        let bestArea = 0;
        const start = regionStart[id] as number;
        const length = regionLen[id] as number;
        for (let offset = 0; offset < length; offset += 1) {
          const cell = cellOrder[start + offset] as number;
          const cx = cell % N;
          const cy = (cell - cx) / N;
          for (const [dx, dy] of dirs) {
            const nx = cx + dx;
            const ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
            const next = ny * N + nx;
            const neighborId = regionOf[next] as number;
            if (neighborId < 0) continue;
            const neighborRoot = findRegion(neighborId);
            if (neighborRoot === id || regionSlot[neighborRoot] !== slot) continue;
            if ((regionArea[neighborRoot] as number) > bestArea) {
              bestArea = regionArea[neighborRoot] as number;
              bestRoot = neighborRoot;
            }
          }
        }
        if (bestRoot < 0) continue;
        regionParent[id] = bestRoot;
        regionArea[bestRoot] = (regionArea[bestRoot] as number) + (regionArea[id] as number);
        merged = true;
      }
      if (!merged) break;
      for (let id = 0; id < regionCount; id += 1) {
        const root = findRegion(id);
        if (root === id) continue;
        const shade = regionShade[root] as number;
        const start = regionStart[id] as number;
        const length = regionLen[id] as number;
        for (let offset = 0; offset < length; offset += 1) {
          const cell = cellOrder[start + offset] as number;
          if (cleanShade[cell] !== shade) {
            cleanShade[cell] = shade;
            movedCells.add(cell);
          }
        }
      }
    }
    relabel();
    slotMaterial.fill(0);
    slotShadeMask.fill(0);
    let materialCount = 0;
    for (let index = 0; index < size; index += 1) {
      const slot = cleanSlot[index] as number;
      if (slot < 0) continue;
      const shade = cleanShade[index] as number;
      if (shade === 0) continue;
      materialCount += 1;
      slotMaterial[slot] = (slotMaterial[slot] as number) + 1;
      slotShadeMask[slot] = (slotShadeMask[slot] as number) | (1 << shade);
    }
    if (materialCount > 0) {
      const primary = new Uint8Array(slots.length);
      const threshold = materialCount * 0.1;
      let anyPrimary = false;
      for (let slot = 0; slot < slots.length; slot += 1) {
        if ((slotMaterial[slot] as number) >= threshold && (slotMaterial[slot] as number) > 0) {
          primary[slot] = 1;
          anyPrimary = true;
        }
      }
      if (!anyPrimary) {
        let largestSlot = -1;
        for (let slot = 0; slot < slots.length; slot += 1) {
          if ((slotMaterial[slot] as number) > 0
            && (largestSlot < 0 || (slotMaterial[slot] as number) > (slotMaterial[largestSlot] as number))) {
            largestSlot = slot;
          }
        }
        if (largestSlot >= 0) primary[largestSlot] = 1;
      }
      for (let slot = 0; slot < slots.length; slot += 1) {
        if (!primary[slot]) continue;
        for (let attempt = 0; attempt < 2; attempt += 1) {
          let distinct = 0;
          for (let shadeValue = 1; shadeValue <= 5; shadeValue += 1) {
            if ((slotShadeMask[slot] as number) & (1 << shadeValue)) distinct += 1;
          }
          if (distinct >= 3) break;
          let bestId = -1;
          let bestLen = 0;
          for (let id = 0; id < regionCount; id += 1) {
            if (regionSlot[id] !== slot) continue;
            const len = regionLen[id] as number;
            if (len < 2 * minArea || len <= bestLen) continue;
            bestLen = len;
            bestId = id;
          }
          if (bestId < 0) break;
          let newShade = 0;
          let bestDistance = Infinity;
          const baseIndex = SHADE_LUMINANCE.indexOf(regionShade[bestId] as number);
          const mask = slotShadeMask[slot] as number;
          for (const candidate of SHADE_LUMINANCE) {
            if (mask & (1 << candidate)) continue;
            const distance = Math.abs(SHADE_LUMINANCE.indexOf(candidate) - (baseIndex < 0 ? 2 : baseIndex));
            if (distance < bestDistance) {
              bestDistance = distance;
              newShade = candidate;
            }
          }
          if (newShade === 0) break;
          const start = regionStart[bestId] as number;
          for (let offset = 0; offset < minArea; offset += 1) {
            const cell = cellOrder[start + offset] as number;
            cleanShade[cell] = newShade;
            movedCells.add(cell);
          }
          regionStart[bestId] = start + minArea;
          regionLen[bestId] = (regionLen[bestId] as number) - minArea;
          slotShadeMask[slot] = mask | (1 << newShade);
        }
      }
    }
    for (const cell of movedCells) {
      const slot = cleanSlot[cell] as number;
      const char = SYMBOL_BY_SHADE[cleanShade[cell] as number] as string;
      patchCell(projection, slot, cell % N, Math.floor(cell / N), char);
    }
    const gate = checkCelSpeckleGate(N, N, cleanSlot, slots, cleanShade, tier);
    projection.cel = { tier, specklePct: gate.specklePct, bandsPerSlot: gate.bandsPerSlot };
  };

  for (const projection of projections) {
    for (let round = 0; round < 8; round += 1) {
      mat.fill(-1);
      shadeAt.fill(0);
      for (let slotIndex = 0; slotIndex < slots.length; slotIndex += 1) {
        const slotName = slots[slotIndex] as string;
        const data = projection.slots.get(slotName);
        if (!data) continue;
        const pivot = pivotBySlot.get(slotName);
        if (!pivot) continue;
        const originX = pivot[0] - data.anchor[0];
        const originY = pivot[1] - data.anchor[1];
        for (let row = 0; row < data.grid.length; row += 1) {
          const line = data.grid[row] ?? '';
          const y = originY + row;
          if (y < 0 || y >= N) continue;
          for (let col = 0; col < line.length; col += 1) {
            const ch = line[col];
            if (ch === undefined || ch === '.' || ch === ' ') continue;
            const shadeValue = ch.charCodeAt(0) - 96;
            if (shadeValue < 1 || shadeValue > 5) continue;
            const x = originX + col;
            if (x < 0 || x >= N) continue;
            const index = y * N + x;
            mat[index] = slotIndex;
            shadeAt[index] = shadeValue;
          }
        }
      }
      // Unified ink pass A (outline is generated in place and is not outlineable).
      for (let y = 0; y < N; y += 1) {
        for (let x = 0; x < N; x += 1) {
          const index = y * N + x;
          if (mat[index] !== -1) continue;
          for (const [dx, dy] of dirs) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
            if (mat[ny * N + nx] >= 0) {
              mat[index] = -2;
              break;
            }
          }
        }
      }
      let changed = false;
      const slotCounts = new Int32Array(slots.length);
      const slotMasks = new Uint8Array(slots.length);
      const pairCounts = new Int32Array(slots.length * 6);
      let materialCount = 0;
      for (let index = 0; index < size; index += 1) {
        const slot = mat[index];
        if (slot < 0) continue;
        const shadeValue = shadeAt[index];
        if (shadeValue === 0) continue;
        materialCount += 1;
        slotCounts[slot] += 1;
        slotMasks[slot] |= 1 << shadeValue;
        pairCounts[slot * 6 + shadeValue] += 1;
      }

      // 1. Diagonal L-corner pinches: paint one empty orthogonal cell next to nearest material.
      const filled = new Set<number>();
      for (let y = 0; y < N - 1; y += 1) {
        for (let x = 0; x < N - 1; x += 1) {
          const a = mat[y * N + x] !== -1;
          const b = mat[y * N + x + 1] !== -1;
          const c = mat[(y + 1) * N + x] !== -1;
          const d = mat[(y + 1) * N + x + 1] !== -1;
          const main = a && d && !b && !c;
          const anti = b && c && !a && !d;
          if (!main && !anti) continue;
          const candidates: Array<[number, number]> = main ? [[x + 1, y], [x, y + 1]] : [[x, y], [x + 1, y + 1]];
          let best: [number, number] | undefined;
          let bestScore = -1;
          for (const candidate of candidates) {
            const fx = candidate[0];
            const fy = candidate[1];
            if (filled.has(fy * N + fx)) continue;
            let score = 0;
            for (const [dx, dy] of dirs) {
              const nx = fx + dx;
              const ny = fy + dy;
              if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
              if (mat[ny * N + nx] !== -1) score += 1;
            }
            if (score > bestScore) {
              bestScore = score;
              best = candidate;
            }
          }
          if (!best) continue;
          const [fx, fy] = best;
          let source: { slot: number; shade: number } | undefined;
          let bestDistance = Infinity;
          const radius = Math.max(4, Math.round(N / 12));
          for (let dy = -radius; dy <= radius; dy += 1) {
            const ny = fy + dy;
            if (ny < 0 || ny >= N) continue;
            for (let dx = -radius; dx <= radius; dx += 1) {
              const nx = fx + dx;
              if (nx < 0 || nx >= N) continue;
              const slot = mat[ny * N + nx];
              if (slot < 0) continue;
              const distance = dx * dx + dy * dy;
              if (distance >= bestDistance) continue;
              bestDistance = distance;
              source = { slot, shade: shadeAt[ny * N + nx] || 2 };
            }
          }
          if (!source) continue;
          filled.add(fy * N + fx);
          patchCell(projection, source.slot, fx, fy, SYMBOL_BY_SHADE[source.shade] as string);
          changed = true;
        }
      }

      // 2. Orphan specks: remove only the excess above the 2% gate, from larger materials first.
      if (materialCount > 0) {
        const orphans: Array<{ slot: number; x: number; y: number }> = [];
        for (let y = 0; y < N; y += 1) {
          for (let x = 0; x < N; x += 1) {
            const index = y * N + x;
            const slot = mat[index];
            if (slot < 0) continue;
            let connected = false;
            for (const [dx, dy] of dirs) {
              const nx = x + dx;
              const ny = y + dy;
              if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
              if (mat[ny * N + nx] === slot) {
                connected = true;
                break;
              }
            }
            if (!connected) orphans.push({ slot, x, y });
          }
        }
        const allowed = Math.floor(materialCount * 0.019);
        if (orphans.length > allowed) {
          orphans.sort((left, right) => slotCounts[right.slot] - slotCounts[left.slot]
            || left.y - right.y || left.x - right.x);
          const removeCount = Math.min(orphans.length - allowed, orphans.length);
          for (let index = 0; index < removeCount; index += 1) {
            const orphan = orphans[index] as { slot: number; x: number; y: number };
            if (filled.has(orphan.y * N + orphan.x)) continue;
            patchCell(projection, orphan.slot, orphan.x, orphan.y, '.');
            filled.add(orphan.y * N + orphan.x);
            changed = true;
          }
        }
      }

      // 3. Primary materials missing a third shade band.
      if (materialCount > 0) {
        const primary = new Uint8Array(slots.length);
        const threshold = materialCount * 0.1;
        let anyPrimary = false;
        for (let slot = 0; slot < slots.length; slot += 1) {
          if (slotCounts[slot] >= threshold && slotCounts[slot] > 0) {
            primary[slot] = 1;
            anyPrimary = true;
          }
        }
        if (!anyPrimary) {
          let largest = -1;
          for (let slot = 0; slot < slots.length; slot += 1) {
            if (slotCounts[slot] > 0 && (largest < 0 || slotCounts[slot] > slotCounts[largest])) largest = slot;
          }
          if (largest >= 0) primary[largest] = 1;
        }
        for (let slot = 0; slot < slots.length; slot += 1) {
          if (!primary[slot]) continue;
          const mask = slotMasks[slot];
          let distinct = 0;
          for (let shadeValue = 1; shadeValue <= 5; shadeValue += 1) if (mask & (1 << shadeValue)) distinct += 1;
          if (distinct >= 3) continue;
          let bestCells: number[] | undefined;
          let bestShade = 0;
          for (let shadeValue = 1; shadeValue <= 5; shadeValue += 1) {
            if (!(mask & (1 << shadeValue))) continue;
            stamp += 1;
            for (let start = 0; start < size; start += 1) {
              if (visited[start] === stamp || mat[start] !== slot || shadeAt[start] !== shadeValue) continue;
              let head = 0;
              let tail = 0;
              queue[tail] = start;
              tail += 1;
              visited[start] = stamp;
              while (head < tail) {
                const cell = queue[head] as number;
                head += 1;
                const cx = cell % N;
                const cy = (cell - cx) / N;
                for (const [dx, dy] of dirs) {
                  const nx = cx + dx;
                  const ny = cy + dy;
                  if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
                  const next = ny * N + nx;
                  if (visited[next] === stamp || mat[next] !== slot || shadeAt[next] !== shadeValue) continue;
                  visited[next] = stamp;
                  queue[tail] = next;
                  tail += 1;
                }
              }
              if (!bestCells || tail > bestCells.length) {
                bestCells = Array.from(queue.subarray(0, tail));
                bestShade = shadeValue;
              }
            }
          }
          if (!bestCells || bestCells.length < 2 * minArea) continue;
          let newShade = 0;
          let bestDistance = Infinity;
          const baseIndex = SHADE_LUMINANCE.indexOf(bestShade);
          for (const candidate of SHADE_LUMINANCE) {
            if (mask & (1 << candidate)) continue;
            const distance = Math.abs(SHADE_LUMINANCE.indexOf(candidate) - (baseIndex < 0 ? 2 : baseIndex));
            if (distance < bestDistance) {
              bestDistance = distance;
              newShade = candidate;
            }
          }
          if (newShade === 0) continue;
          const take = Math.min(minArea, bestCells.length - minArea);
          const symbol = SYMBOL_BY_SHADE[newShade] as string;
          for (let index = 0; index < take; index += 1) {
            const cell = bestCells[index] as number;
            const x = cell % N;
            const y = (cell - x) / N;
            if (filled.has(cell)) continue;
            patchCell(projection, slot, x, y, symbol);
            filled.add(cell);
            changed = true;
          }
        }
      }

      // 4. Flat shade regions above the 35% blob gate (only checked when a pair count could exceed it).
      if (materialCount > 0) {
        let maxPair = 0;
        for (let slot = 0; slot < slots.length; slot += 1) {
          for (let shadeValue = 1; shadeValue <= 5; shadeValue += 1) {
            const count = pairCounts[slot * 6 + shadeValue];
            if (count > maxPair) maxPair = count;
          }
        }
        if (maxPair > materialCount * 0.3) {
          stamp += 1;
          let largest: number[] | undefined;
          let largestSlot = -1;
          let largestShade = 0;
          for (let start = 0; start < size; start += 1) {
            if (visited[start] === stamp) continue;
            const slot = mat[start];
            if (slot < 0) continue;
            const shadeValue = shadeAt[start];
            if (shadeValue === 0) continue;
            let head = 0;
            let tail = 0;
            queue[tail] = start;
            tail += 1;
            visited[start] = stamp;
            while (head < tail) {
              const cell = queue[head] as number;
              head += 1;
              const cx = cell % N;
              const cy = (cell - cx) / N;
              for (const [dx, dy] of dirs) {
                const nx = cx + dx;
                const ny = cy + dy;
                if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
                const next = ny * N + nx;
                if (visited[next] === stamp || mat[next] !== slot || shadeAt[next] !== shadeValue) continue;
                visited[next] = stamp;
                queue[tail] = next;
                tail += 1;
              }
            }
            if (tail > materialCount * 0.3 && (!largest || tail > largest.length)) {
              largest = Array.from(queue.subarray(0, tail));
              largestSlot = slot;
              largestShade = shadeValue;
            }
          }
          if (largest && largestSlot >= 0 && largest.length >= 2 * minArea) {
            const mask = slotMasks[largestSlot];
            let newShade = 0;
            let bestDistance = Infinity;
            const baseIndex = SHADE_LUMINANCE.indexOf(largestShade);
            for (const candidate of SHADE_LUMINANCE) {
              if (mask & (1 << candidate)) continue;
              const distance = Math.abs(SHADE_LUMINANCE.indexOf(candidate) - (baseIndex < 0 ? 2 : baseIndex));
              if (distance < bestDistance) {
                bestDistance = distance;
                newShade = candidate;
              }
            }
            if (newShade !== 0) {
              const half = Math.min(largest.length - minArea, Math.max(minArea, Math.ceil(largest.length / 2)));
              const symbol = SYMBOL_BY_SHADE[newShade] as string;
              for (let index = 0; index < half; index += 1) {
                const cell = largest[index] as number;
                if (filled.has(cell)) continue;
                const x = cell % N;
                const y = (cell - x) / N;
                patchCell(projection, largestSlot, x, y, symbol);
                filled.add(cell);
                changed = true;
              }
            }
          }
        }
      }

      if (!changed) break;
    }
    finalizeProjection(projection);
  }
}

export function enforceCraftGate(
  audit: BundleCraftAudit,
  actionPoses: ReadonlyMap<BakeActionId, readonly BakePose[]>,
): BundleCraftAudit {
  const actions: Record<string, BundleCraftAudit['actions'][string]> = {};
  let passed = true;
  for (const [action, actionAudit] of Object.entries(audit.actions)) {
    const poses = actionPoses.get(action as BakeActionId);
    const deltas = actionAudit.sequence.deltas;
    const expectedDuplicate = deltas.map((delta, index) => delta === 0
      && poses !== undefined
      && canonicalStringify(poses[index] ?? {}) === canonicalStringify(poses[index + 1] ?? {}));
    const nonStaticFrameDelta = actionAudit.sequence.frameCount < 2
      ? null
      : deltas.every((delta, index) => delta > 0 || expectedDuplicate[index]);
    const sequenceGate = actionAudit.sequence.frameCount < 2
      ? 'skipped'
      : nonStaticFrameDelta ? 'pass' : 'fail';
    const sequenceFailures = sequenceGate === 'fail'
      ? [{
        code: 'CRAFT_STATIC_FRAMES' as const, gate: 'nonStaticFrameDelta' as const, frameIndex: null,
        metric: 'nonStaticFrameDelta', value: false, threshold: true, operator: '==' as const,
        message: 'nonStaticFrameDelta is false for a pose transition that should visibly move',
      }]
      : [];
    const keptFailures = actionAudit.failures.filter((failure) => failure.gate !== 'nonStaticFrameDelta');
    const failures = [...keptFailures, ...sequenceFailures];
    const actionPassed = keptFailures.length === 0 && sequenceGate !== 'fail';
    if (!actionPassed) passed = false;
    actions[action] = {
      ...actionAudit,
      passed: actionPassed,
      failures,
      sequence: { ...actionAudit.sequence, nonStaticFrameDelta, gate: sequenceGate },
    };
  }
  return { schema: audit.schema, passed, actions };
}

export function bakeCharacter(spec: BakeRigSpec, options: { craft?: boolean } = {}): BakeResult {
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const validated = validateBakeSpec(spec);
  const tier = validated.tier;
  const N = tier;
  const N2 = N * N;
  const N3 = N2 * N;
  const projection = TIER_PROJECTION[tier];
  const ppu = projection.pixelsPerUnit;
  const groundY = projection.groundY;
  const half = Math.floor(projection.cellWidth / 2);
  const slots = orderedSlots(validated);
  const slotIndexBySlot = new Map<string, number>();
  slots.forEach((slot, index) => slotIndexBySlot.set(slot, index));
  const pivotBySlot = new Map<string, [number, number]>();
  for (const slot of slots) {
    const pivot = validated.joints[slotJoint(validated, slot)];
    pivotBySlot.set(slot, projectPivot(projection, pivot));
  }

  const rawShapes: BakeShape[] = [
    ...validated.shapes,
    ...hardwareStudShapes(validated, tier),
    ...garmentRidgeShapes(validated, tier),
    ...armRidgeShapes(validated, tier),
    ...garmentBumpShapes(validated, tier),
  ];
  const shapes: PreparedShape[] = rawShapes.map((shape) =>
    prepareShape(shape, slotIndexBySlot.get(shape.slot) ?? 0),
  );
  const slotShapes: SlotShapeEntry[][] = Array.from({ length: slots.length }, () => []);
  shapes.forEach((shape, order) => slotShapes[shape.slotIndex].push({ shape, order }));
  const slotJoints = slotShapes.map(slotJointsOf);

  const cellX = new Float64Array(N);
  const cellY = new Float64Array(N);
  const cellZ = new Float64Array(N);
  for (let index = 0; index < N; index += 1) {
    cellX[index] = (index + 0.5) / N - 0.5;
    cellY[index] = (index + 0.5) / N;
    cellZ[index] = (index + 0.5) / N - 0.5;
  }
  const ownerGrid = new Int32Array(N3);
  const touchedCells: number[] = [];
  const slotBestZ = new Float64Array(N2).fill(Infinity);
  const slotCell = new Int32Array(N2).fill(-1);
  const slotShape = new Int32Array(N2).fill(-1);
  const slotTouched: number[] = [];
  const bestZ = new Float64Array(N2).fill(Infinity);
  const visibleCell = new Int32Array(N2).fill(-1);
  const ownerOrder = new Int32Array(N2).fill(-1);
  const pixelSlot = new Int32Array(N2).fill(-1);
  const normalX = new Float64Array(N2);
  const normalY = new Float64Array(N2);
  const normalZ = new Float64Array(N2);
  const touchedPixels: number[] = [];

  const partCache = new Map<string, PartProjection>();
  const projectionCache = new Map<string, FrameProjection>();
  const wsCache = new Map<string, WorldShape[]>();
  const jointWorldCache = new Map<string, Map<BakeJoint, Affine>>();
  const facingCache = new Map<DirectionId, Mat3>();
  const poseKeyCache = new WeakMap<object, string>();
  const slotKeyCache = new WeakMap<object, string[]>();
  const restPose = POSE_LIBRARY.idle[0] as Readonly<Record<BakeJoint, BakeJointTransform>>;
  const poseKeyOf = (pose: object): string => {
    const cached = poseKeyCache.get(pose);
    if (cached) return cached;
    const key = canonicalStringify(pose);
    poseKeyCache.set(pose, key);
    return key;
  };
  const slotKeysOf = (pose: Readonly<Record<BakeJoint, BakeJointTransform>>): string[] => {
    const cached = slotKeyCache.get(pose);
    if (cached) return cached;
    const keys = slotJoints.map((joints) => joints.map((joint) => canonicalStringify(pose[joint] ?? {})).join(''));
    slotKeyCache.set(pose, keys);
    return keys;
  };
  const restKey = poseKeyOf(restPose);

  const jointWorldFor = (pose: Readonly<Record<BakeJoint, BakeJointTransform>>): Map<BakeJoint, Affine> => {
    const key = poseKeyOf(pose);
    const cached = jointWorldCache.get(key);
    if (cached) return cached;
    const computed = jointWorldTransforms(validated, pose);
    jointWorldCache.set(key, computed);
    return computed;
  };

  const wsFor = (direction: DirectionId, pose: Readonly<Record<BakeJoint, BakeJointTransform>>): WorldShape[] => {
    const key = `${direction} ${poseKeyOf(pose)}`;
    const cached = wsCache.get(key);
    if (cached) return cached;
    let facingR = facingCache.get(direction);
    if (!facingR) {
      facingR = rotY((YAW[direction] * 180) / Math.PI);
      facingCache.set(direction, facingR);
    }
    const computed = buildWorldShapes(shapes, jointWorldFor(pose), facingR);
    wsCache.set(key, computed);
    return computed;
  };

  const rasterizeSlot = (slotIndex: number, wsList: readonly WorldShape[], captureSolid: boolean): PartProjection => {
    const entries = slotShapes[slotIndex] as SlotShapeEntry[];
    touchedCells.length = 0;
    for (let local = 0; local < entries.length; local += 1) {
      const entry = entries[local] as SlotShapeEntry;
      const ws = wsList[entry.order] as WorldShape;
      const shape = entry.shape;
      const invR = ws.invR;
      const invT = ws.invT;
      const ixMin = Math.max(0, Math.ceil((ws.minX + 0.5) * N - 0.5));
      const ixMax = Math.min(N - 1, Math.floor((ws.maxX + 0.5) * N - 0.5));
      const iyMin = Math.max(0, Math.ceil(ws.minY * N - 0.5));
      const iyMax = Math.min(N - 1, Math.floor(ws.maxY * N - 0.5));
      const izMin = Math.max(0, Math.ceil((ws.minZ + 0.5) * N - 0.5));
      const izMax = Math.min(N - 1, Math.floor((ws.maxZ + 0.5) * N - 0.5));
      if (ixMin > ixMax || iyMin > iyMax || izMin > izMax) continue;
      const localId = local + 1;
      const step = 1 / N;
      for (let iy = iyMin; iy <= iyMax; iy += 1) {
        const y = cellY[iy];
        for (let iz = izMin; iz <= izMax; iz += 1) {
          const z = cellZ[iz];
          const x0 = cellX[ixMin];
          let rx = invR[0] * x0 + invR[1] * y + invR[2] * z + invT[0] - shape.cx;
          let ry = invR[3] * x0 + invR[4] * y + invR[5] * z + invT[1] - shape.cy;
          let rz = invR[6] * x0 + invR[7] * y + invR[8] * z + invT[2] - shape.cz;
          for (let ix = ixMin; ix <= ixMax; ix += 1) {
            if (shapeDistance(shape, rx, ry, rz, tier) <= 0) {
              const cellIndex = iy * N2 + iz * N + ix;
              if (ownerGrid[cellIndex] === 0) touchedCells.push(cellIndex);
              ownerGrid[cellIndex] = localId;
            }
            rx += invR[0] * step;
            ry += invR[3] * step;
            rz += invR[6] * step;
          }
        }
      }
    }
    const solidCells = captureSolid ? [...touchedCells] : undefined;
    slotTouched.length = 0;
    for (const cellIndex of touchedCells) {
      const iy = Math.floor(cellIndex / N2);
      const remainder = cellIndex - iy * N2;
      const iz = Math.floor(remainder / N);
      const ix = remainder - iz * N;
      const px = half + Math.round(cellX[ix] * ppu);
      const py = groundY - Math.round(cellY[iy] * ppu);
      if (px < 0 || px >= N || py < 0 || py >= N) continue;
      const pixel = py * N + px;
      const z = cellZ[iz];
      if (z < slotBestZ[pixel]) {
        if (slotBestZ[pixel] === Infinity) slotTouched.push(pixel);
        slotBestZ[pixel] = z;
        slotCell[pixel] = cellIndex;
        slotShape[pixel] = (ownerGrid[cellIndex] as number) - 1;
      }
    }
    const pixels: number[] = [];
    const zs: number[] = [];
    const cells: number[] = [];
    const shapeOrders: number[] = [];
    for (const pixel of slotTouched) {
      const local = slotShape[pixel] as number;
      pixels.push(pixel);
      zs.push(slotBestZ[pixel]);
      cells.push(slotCell[pixel]);
      shapeOrders.push((entries[local] as SlotShapeEntry).order);
    }
    for (const cellIndex of touchedCells) ownerGrid[cellIndex] = 0;
    for (const pixel of slotTouched) {
      slotBestZ[pixel] = Infinity;
      slotCell[pixel] = -1;
      slotShape[pixel] = -1;
    }
    return { pixels, zs, cells, shapeOrders, solidCells };
  };

  const partProjection = (slotIndex: number, pose: Readonly<Record<BakeJoint, BakeJointTransform>>, direction: DirectionId): PartProjection => {
    const partId = validated.equipment[slots[slotIndex] as string] as string;
    const key = `${partId}\u0000${slotKeysOf(pose)[slotIndex] as string}\u0000${direction}`;
    const cached = partCache.get(key);
    if (cached) return cached;
    const computed = rasterizeSlot(slotIndex, wsFor(direction, pose), direction === 'e');
    partCache.set(key, computed);
    return computed;
  };

  const projectFrame = (direction: DirectionId, pose: Readonly<Record<BakeJoint, BakeJointTransform>>): FrameProjection => {
    const key = `${direction} ${poseKeyOf(pose)}`;
    const cached = projectionCache.get(key);
    if (cached) return cached;
    const wsList = wsFor(direction, pose);
    bestZ.fill(Infinity);
    visibleCell.fill(-1);
    ownerOrder.fill(-1);
    pixelSlot.fill(-1);
    touchedPixels.length = 0;
    for (let slotIndex = 0; slotIndex < slots.length; slotIndex += 1) {
      const entry = partProjection(slotIndex, pose, direction);
      for (let index = 0; index < entry.pixels.length; index += 1) {
        const pixel = entry.pixels[index] as number;
        const z = entry.zs[index] as number;
        const order = entry.shapeOrders[index] as number;
        if (z < bestZ[pixel] || (z === bestZ[pixel] && order > ownerOrder[pixel])) {
          if (bestZ[pixel] === Infinity) touchedPixels.push(pixel);
          bestZ[pixel] = z;
          visibleCell[pixel] = entry.cells[index] as number;
          ownerOrder[pixel] = order;
          pixelSlot[pixel] = slotIndex;
        }
      }
    }

    const h = 0.5 / N;
    for (const pixel of touchedPixels) {
      const cellIndex = visibleCell[pixel];
      const ws = wsList[ownerOrder[pixel]] as WorldShape;
      const shape = ws.shape;
      const iy = Math.floor(cellIndex / N2);
      const remainder = cellIndex - iy * N2;
      const iz = Math.floor(remainder / N);
      const ix = remainder - iz * N;
      const x = cellX[ix];
      const y = cellY[iy];
      const z = cellZ[iz];
      const rx = ws.invR[0] * x + ws.invR[1] * y + ws.invR[2] * z + ws.invT[0] - shape.cx;
      const ry = ws.invR[3] * x + ws.invR[4] * y + ws.invR[5] * z + ws.invT[1] - shape.cy;
      const rz = ws.invR[6] * x + ws.invR[7] * y + ws.invR[8] * z + ws.invT[2] - shape.cz;
      const gx = shapeDistance(shape, rx + h, ry, rz, tier) - shapeDistance(shape, rx - h, ry, rz, tier);
      const gy = shapeDistance(shape, rx, ry + h, rz, tier) - shapeDistance(shape, rx, ry - h, rz, tier);
      const gz = shapeDistance(shape, rx, ry, rz + h, tier) - shapeDistance(shape, rx, ry, rz - h, tier);
      const wr = ws.worldR;
      let wnx = wr[0] * gx + wr[1] * gy + wr[2] * gz;
      let wny = wr[3] * gx + wr[4] * gy + wr[5] * gz;
      let wnz = wr[6] * gx + wr[7] * gy + wr[8] * gz;
      const length = Math.hypot(wnx, wny, wnz);
      if (length > 1e-12) {
        wnx /= length;
        wny /= length;
        wnz /= length;
      } else {
        wnx = 0;
        wny = 1;
        wnz = 0;
      }
      normalX[pixel] = wnx;
      normalY[pixel] = wny;
      normalZ[pixel] = wnz;
    }

    const shaded = celShadeFrame(N, N, pixelSlot, slots, normalX, normalY, normalZ, tier);

    const minXBySlot = new Int32Array(slots.length).fill(N);
    const minYBySlot = new Int32Array(slots.length).fill(N);
    const maxXBySlot = new Int32Array(slots.length).fill(-1);
    const maxYBySlot = new Int32Array(slots.length).fill(-1);
    for (const pixel of touchedPixels) {
      const slot = pixelSlot[pixel];
      if (slot < 0 || shaded.shades[pixel] === 0) continue;
      const x = pixel % N;
      const y = Math.floor(pixel / N);
      if (x < minXBySlot[slot]) minXBySlot[slot] = x;
      if (x > maxXBySlot[slot]) maxXBySlot[slot] = x;
      if (y < minYBySlot[slot]) minYBySlot[slot] = y;
      if (y > maxYBySlot[slot]) maxYBySlot[slot] = y;
    }
    const gridBySlot = new Map<number, string[][]>();
    for (let slot = 0; slot < slots.length; slot += 1) {
      if (maxXBySlot[slot] < 0) continue;
      const width = maxXBySlot[slot] - minXBySlot[slot] + 1;
      const height = maxYBySlot[slot] - minYBySlot[slot] + 1;
      gridBySlot.set(slot, Array.from({ length: height }, () => new Array<string>(width).fill('.')));
    }
    for (const pixel of touchedPixels) {
      const slot = pixelSlot[pixel];
      if (slot < 0) continue;
      const shade = shaded.shades[pixel];
      if (shade === 0) continue;
      const rows = gridBySlot.get(slot);
      if (!rows) continue;
      const x = (pixel % N) - minXBySlot[slot];
      const y = Math.floor(pixel / N) - minYBySlot[slot];
      rows[y][x] = SYMBOL_BY_SHADE[shade];
    }

    const slotData = new Map<string, SlotGridData | null>();
    for (let slotIndex = 0; slotIndex < slots.length; slotIndex += 1) {
      const slot = slots[slotIndex] as string;
      const rows = gridBySlot.get(slotIndex);
      if (!rows) {
        slotData.set(slot, null);
        continue;
      }
      try {
        const normalized = normalizePixelCraft(
          rows.map((row) => row.join('')),
          symbolsFor(slot),
          {
            spurPolicy: tier <= 72 ? 'remove' : 'keep',
            smoothOrphanColorPixels: true,
            colorOf: (symbol) =>
              symbol.slot !== undefined && symbol.shade !== undefined
                ? rampColorForSlot(validated, symbol.slot, symbol.shade)
                : undefined,
          },
        );
        const pivot = pivotBySlot.get(slot) as [number, number];
        slotData.set(slot, {
          grid: normalized.grid,
          anchor: [pivot[0] - minXBySlot[slotIndex], pivot[1] - minYBySlot[slotIndex]],
        });
      } catch (error) {
        if (error instanceof BakeryError) throw error;
        throw new BakeryError('BAKE_CRAFT_FAILED', `normalizePixelCraft failed for slot ${slot}`, error);
      }
    }
    const rawMask = new Uint8Array(N2);
    for (const pixel of touchedPixels) rawMask[pixel] = 1;
    const computed: FrameProjection = { slots: slotData, cel: shaded.cel, rawMask };
    projectionCache.set(key, computed);
    return computed;
  };

  const uniqueDirections = validated.facing === '8dir' ? UNIQUE_8 : UNIQUE_4;
  const admitted = DIRECTION_ORDER.filter(
    (direction) => validated.facing === '8dir' || direction === 'e' || direction === 'w' || direction === 'n' || direction === 's',
  );
  const sourceDirection = (direction: DirectionId): DirectionId => {
    if (direction === 'w') return 'e';
    if (direction === 'sw') return 'se';
    if (direction === 'nw') return 'ne';
    return direction;
  };

  const frameProjection = new Map<string, FrameProjection>();
  const actionFrameCounts = new Map<BakeActionId, number>();
  const actionPoses = new Map<BakeActionId, readonly BakePose[]>();
  for (const action of validated.actions) {
    const count = FRAME_COUNTS[action][tier];
    actionFrameCounts.set(action, count);
    const poses = posesFor(action, count);
    actionPoses.set(action, poses);
    for (const direction of uniqueDirections) {
      for (let frameIndex = 0; frameIndex < count; frameIndex += 1) {
        frameProjection.set(`${action}.${frameIndex}@${direction}`, projectFrame(direction, poses[frameIndex] as BakePose));
      }
    }
  }
  const uniqueProjections = new Set<FrameProjection>(frameProjection.values());
  repairProjectionCraft(uniqueProjections, slots, pivotBySlot, tier);
  const restEntries = slots.map((_slot, slotIndex) => partProjection(slotIndex, restPose, 'e'));

  const baseAction: BakeActionId = validated.actions.includes('idle') ? 'idle' : validated.actions[0];
  const baseProjection = frameProjection.get(`${baseAction}.0@e`) as FrameProjection;

  const facingMirrors: Partial<Record<DirectionId, boolean>> =
    validated.facing === '8dir' ? { w: true, sw: true, nw: true } : { w: true };
  const rig2d = {
    defaultProjection: {
      cellWidth: projection.cellWidth,
      cellHeight: projection.cellHeight,
      groundY: projection.groundY,
      pixelsPerUnit: projection.pixelsPerUnit,
    },
    facingMirrors,
    batches: slots.map((slot) => ({ id: slot, slots: [slot] })),
  };
  const shading2d = {
    ink: (validated.palette.ink ?? [18, 20, 30, 255]) as RGBA,
    defaultOutlineStyle: 'sel_out_unified' as const,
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
  const palette: CharacterBundle['palette'] = {
    id: validated.palette.id,
    name: validated.palette.name,
    slots: Object.fromEntries(
      Object.entries(validated.palette.slots).map(([slot, entry]) => [slot, { baseColor: entry.baseColor }]),
    ),
    extensions: { 'pxs.shading2d': shading2d },
  };

  const rigSockets: Record<string, RigSocketDef> = { root: { pivot: [0, 0, 0] } };
  const rigSlots: Record<string, RigSlotDef> = {};
  for (const slot of slots) {
    rigSockets[slot] = { parent: 'root', pivot: validated.joints[slotJoint(validated, slot)] };
    rigSlots[slot] = { socket: slot, group: groupForSlot(slot) };
  }

  const parts: Record<string, PartAsset> = {};
  const grids: Record<string, Record<string, readonly string[]>> = {};
  for (let slotIndex = 0; slotIndex < slots.length; slotIndex += 1) {
    const slot = slots[slotIndex] as string;
    const partId = validated.equipment[slot] as string;
    const pivot = pivotBySlot.get(slot) as [number, number];
    const baseData = baseProjection.slots.get(slot) ?? null;
    const baseGrid = buildBaseGrid(tier, baseData, pivot[0], pivot[1]);
    const variants: Record<string, { anchor: [number, number]; grid: string[] }> = {};
    const partGrids: Record<string, readonly string[]> = {};
    for (const action of validated.actions) {
      const count = actionFrameCounts.get(action) as number;
      for (let frameIndex = 0; frameIndex < count; frameIndex += 1) {
        for (const direction of admitted) {
          const source = sourceDirection(direction);
          const data = frameProjection.get(`${action}.${frameIndex}@${source}`)?.slots.get(slot) ?? null;
          const key = `${action}.${frameIndex}@${direction}`;
          variants[key] = data ? { anchor: [data.anchor[0], data.anchor[1]], grid: data.grid } : { anchor: [0, 0], grid: [] };
          partGrids[key] = data ? data.grid : [];
        }
      }
    }
    const representations: Record<string, unknown> = {
      'pxs-2d': {
        anchor: [pivot[0], pivot[1]],
        symbols: symbolsFor(slot),
        grid: baseGrid,
        variants,
      },
      'vox-3d': {
        voxelSize: 1 / tier,
        pivot: [0, 0, 0],
        voxels: voxelsOf(restEntries[slotIndex] as PartProjection, slot, tier),
      },
    };
    for (const action of validated.actions) {
      const poses = actionPoses.get(action) as readonly BakePose[];
      const count = actionFrameCounts.get(action) as number;
      for (let frameIndex = 0; frameIndex < count; frameIndex += 1) {
        const pose = poses[frameIndex] as BakePose;
        if (canonicalStringify(pose) === restKey) continue;
        const entry = partProjection(slotIndex, pose, 'e');
        representations[voxRepresentationKey(action, frameIndex)] = {
          voxelSize: 1 / tier,
          pivot: [0, 0, 0],
          voxels: voxelsOf(entry, slot, tier),
        };
      }
    }
    parts[partId] = {
      id: partId,
      name: `${validated.id} ${slot}`,
      slot,
      representations,
    };
    grids[partId] = partGrids;
  }

  const clips: Record<string, ClipSpec> = {};
  const actions: Record<string, ActionSpec> = {};
  for (const action of validated.actions) {
    const count = actionFrameCounts.get(action) as number;
    const totalMs = ACTION_DURATIONS[action];
    const baseMs = Math.floor(totalMs / count);
    const remainderMs = totalMs - baseMs * count;
    for (const direction of admitted) {
      const clipId = `${action}.${direction}`;
      const frames: ClipKeyframe[] = [];
      for (let frameIndex = 0; frameIndex < count; frameIndex += 1) {
        const poseKey = `${action}.${frameIndex}@${direction}`;
        const sockets: ClipKeyframe['sockets'] = {};
        for (const slot of slots) sockets[slot] = { pose: poseKey };
        frames.push({
          durationMs: baseMs + (frameIndex === count - 1 ? remainderMs : 0),
          sockets,
        });
      }
      clips[clipId] = { id: clipId, loop: action === 'idle', frames };
    }
    const actionSpec: ActionSpec = {
      id: action,
      name: actionName(action),
      priority: ACTION_PRIORITY[action],
      loop: action === 'idle',
      clipId: `${action}.e`,
      clipRules: admitted.map((direction) => ({ whenFacing: direction, clipId: `${action}.${direction}` })),
    };
    const tags = ACTION_TAGS[action];
    if (tags) actionSpec.tags = [...tags];
    actions[action] = actionSpec;
  }

  const bundle: CharacterBundle = {
    schemaVersion: SCHEMA_VERSION,
    id: validated.id,
    rig: {
      id: `${validated.id}.rig`,
      referenceHeight: 1,
      facing: { mode: validated.facing, canonicalDirection: 'e' },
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

  const validation = validateBundle(bundle);
  if (!validation.ok) {
    throw new BakeryError(
      'BAKE_CRAFT_FAILED',
      `baked bundle failed validation: ${validation.issues.map((issue) => `${issue.code}@${issue.path}`).join(', ')}`,
      { issues: validation.issues },
    );
  }
  const renderStyle = RENDER_STYLES.find((entry) => entry.id === 'sel_out_unified');
  if (!renderStyle) throw new BakeryError('BAKE_CRAFT_FAILED', 'sel_out_unified render style is missing');
  const capabilities = validateCapabilities(bundle, 'pxs-2d', renderStyle);
  if (!capabilities.ok) {
    throw new BakeryError(
      'BAKE_CRAFT_FAILED',
      `baked bundle is not pxs-2d/sel_out_unified capable: ${capabilities.issues
        .map((issue) => `${issue.code}@${issue.path}`)
        .join(', ')}`,
      { issues: capabilities.issues },
    );
  }

  const hash = sha256Hex(canonicalStringify(bundle));

  // §3.5 gates the native-density minimum on the canonical under-drawing pose;
  // remaining per-frame detail gaps are recorded in the QC fix report.
  const detail: DetailDensityReport[] = [];
  const canonicalGroups = craftFramesFromBundle(bundle, { actions: [baseAction], facing: 'e' });
  const canonicalFrame = canonicalGroups[0]?.frames[0] as CraftFrame | undefined;
  if (!canonicalFrame) throw new BakeryError('BAKE_CRAFT_FAILED', `canonical detail frame is missing for ${baseAction}@e`);
  const canonicalReport = measureDetailDensity(canonicalFrame, tier, {
    headBounds: headBoundsForFrame(bundle, baseAction, 0, 'e'),
  });
  detail.push(canonicalReport);
  if (!canonicalReport.meetsTierDetail) {
    throw new BakeryError(
      'BAKE_CRAFT_FAILED',
      `tier ${String(tier)} detail minimum missed for ${baseAction}.0@e: ${JSON.stringify(canonicalReport)}`,
      { report: canonicalReport },
    );
  }

  let craft: BundleCraftAudit;
  try {
    craft = enforceCraftGate(auditBundleCraft(bundle), actionPoses);
  } catch (error) {
    if (error instanceof BakeryError) throw error;
    throw new BakeryError('BAKE_CRAFT_FAILED', 'craft compilation failed', error);
  }

  if (options.craft !== false && !craft.passed) {
    throw new BakeryError('BAKE_CRAFT_FAILED', 'baked bundle failed craft audit', { audit: craft });
  }

  const cel: CelReport[] = [];
  for (const action of validated.actions) {
    const count = actionFrameCounts.get(action) as number;
    for (let frameIndex = 0; frameIndex < count; frameIndex += 1) {
      const projectionData = frameProjection.get(`${action}.${frameIndex}@e`);
      if (projectionData) cel.push(projectionData.cel);
    }
  }

  const endedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const result: BakeResult = {
    schema: 'pxs-gen/bake-result/1',
    bundle,
    hash,
    timingMs: Math.max(0, endedAt - startedAt),
    grids,
    detail,
    cel,
    craft,
  };
  return result;
}

export function bakeToBundle(spec: BakeRigSpec, options: { craft?: boolean } = {}): CharacterBundle {
  return bakeCharacter(spec, options).bundle;
}
