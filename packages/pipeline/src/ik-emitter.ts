/**
 * NB3-Rig TypeScript 2-Bone IK Z-buffer emitter.
 *
 * Ported from `nb3-pixel-character-craft/tools/build_mannequin_library.py` and
 * `tools/build_side2_mannequins.py` (https://github.com/cayden970207/nb3-pixel-character-craft)
 * under the MIT License — Copyright (c) 2026 nb3-pixel-character-craft contributors.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of
 * this software and associated documentation files (the "Software"), to deal in
 * the Software without restriction, including without limitation the rights to
 * use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
 * of the Software, and to permit persons to whom the Software is furnished to do
 * so, subject to the following conditions: The above copyright notice and this
 * permission notice shall be included in all copies or substantial portions of
 * the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
 *
 * Renders declarative JSON action keyframes into a 3-greyscale `ref2` 1x4
 * whitebox card (`>=12x` `#FF00FF`), an exact semantic `partIdMask`, and
 * per-frame attachment sockets (`hand_R`/`hand_L`/`head_top`/`back`).
 */

import type { ActionTaxonomySpec } from '@pxs-gen/runtime';

import { encodePng } from './png.ts';
import { LIMB_COLORS } from './ref-card.ts';
import { composeActionCard, type RefCardOutput } from './ref-card.ts';
import type { ArchetypeId } from './ref-card.ts';
import { PROFILE_ARCHETYPE, type ActionWeaponSocket, type CardLayout, type RigProfile, type RigProfileId, type SocketId, type SocketLayer } from './rig-profile.ts';

const DEFAULT_HEAD_FOLLOW = { base: 0.15, slope: 0.002, cap: 0.35 };

export const PART_MASK_LAYERS = ['bg', 'head', 'torso', 'waist', 'arm_R', 'arm_L', 'leg_R', 'leg_L', 'outline'] as const;
export type PartMaskLayer = (typeof PART_MASK_LAYERS)[number];
export type PartMaskId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export const PART_MASK_LEGEND: Readonly<Record<PartMaskLayer, readonly [number, number, number, number]>> = {
  bg: [0, 0, 0, 0],
  head: [255, 64, 64, 255],
  torso: [255, 160, 0, 255],
  waist: [255, 255, 0, 255],
  arm_R: [0, 220, 0, 255],
  arm_L: [0, 220, 220, 255],
  leg_R: [60, 120, 255, 255],
  leg_L: [180, 80, 255, 255],
  outline: [255, 255, 255, 255],
};

const PART_IDS: ReadonlyArray<PartMaskLayer> = PART_MASK_LAYERS;

export interface ActionKeyframe {
  bob?: number;
  airLift?: number;
  leanDeg?: number;
  legRFwd?: number;
  legLFwd?: number;
  footRLift?: number;
  footLLift?: number;
  toeRPitch?: number;
  toeLPitch?: number;
  armRSwing?: number;
  armLSwing?: number;
  elbowRBend?: number;
  elbowLBend?: number;
  headYawDeg?: number;
  bodyYawDeg?: number;
  /** Head-follow curve applied only when |leanDeg| > 15. */
  headFollow?: { base: number; slope: number; cap: number };
}

export interface ActionSpec {
  schemaVersion: 'pxs-action/1';
  id: string;
  profile: RigProfileId;
  direction?: string;
  frameDurationMs: number;
  loop?: boolean;
  /** Default weapon socket for this action: locomotion floats behind, combat grips hand_R. */
  weaponSocket?: ActionWeaponSocket;
  /** Keep airborne frames lifted above the grounded strip baseline during extraction. */
  preserveAirLift?: boolean;
  /** Optional authored taxonomy carried into the compiled rig bundle. */
  taxonomy?: ActionTaxonomySpec;
  frames: readonly ActionKeyframe[];
}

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

export interface ActionSockets {
  schemaVersion: 'pxs-sockets/1';
  profile: RigProfileId;
  actionId: string;
  layout: CardLayout;
  grid: readonly [number, number];
  scale: number;
  cell: number;
  coordinateSpace: 'cell';
  angleConvention: string;
  frames: FrameSockets[];
}

export interface ActionPartMask {
  width: number;
  height: number;
  ids: Uint8Array;
  rgba: Uint8Array;
  png: Uint8Array;
  legend: typeof PART_MASK_LEGEND;
}

export interface EmittedAction {
  profile: RigProfileId;
  actionId: string;
  frameDurationMs: number;
  loop: boolean;
  card: RefCardOutput;
  partMask: ActionPartMask;
  sockets: ActionSockets;
  meta: Record<string, unknown>;
}

type Rgba = readonly [number, number, number, number];
type Vec3 = readonly [number, number, number];
const DEG = Math.PI / 180;

function localToWorld(lx: number, ly: number, lz: number, yawRad: number): Vec3 {
  const sy = Math.sin(yawRad), cy = Math.cos(yawRad);
  return [lz * sy + lx * cy, ly, lz * cy - lx * sy];
}

function rotXLocal(p: Vec3, cx: number, cy: number, cz: number, deg: number): Vec3 {
  const r = deg * DEG, dy = p[1] - cy, dz = p[2] - cz, c = Math.cos(r), s = Math.sin(r);
  return [p[0], cy + dy * c - dz * s, cz + dy * s + dz * c];
}

/** Analytic exact 2-bone IK in the sagittal (Y, Z) plane, knee bending forward (+Z). */
export function solve2BoneIkYZ(hip: Vec3, ankleIn: Vec3, L1: number, L2: number): readonly [Vec3, Vec3] {
  let dy = ankleIn[1] - hip[1], dz = ankleIn[2] - hip[2];
  let d = Math.hypot(dy, dz);
  const maxD = (L1 + L2) * 0.996, minD = Math.abs(L1 - L2) + 0.5;
  let ankle = ankleIn;
  if (d > maxD && d > 1e-5) {
    const scale = maxD / d;
    dy *= scale;
    dz *= scale;
    ankle = [ankleIn[0], hip[1] + dy, hip[2] + dz];
    d = maxD;
  } else if (d < minD) {
    d = minD;
  }
  const cosA = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const uy = dy / d, uz = dz / d;
  let py = uz, pz = -uy;
  if (pz < 0) { py = -py; pz = -pz; }
  return [[hip[0] + (ankle[0] - hip[0]) * 0.5, hip[1] + L1 * (uy * cosA + py * sinA), hip[2] + L1 * (uz * cosA + pz * sinA)], ankle];
}

class PixelZCanvas {
  readonly w: number;
  readonly h: number;
  readonly cx: number;
  readonly footY: number;
  readonly psin: number;
  readonly pcos: number;
  readonly zbuf: Float32Array;
  readonly pbuf: Uint8Array;
  readonly cbuf: Uint8Array;

  constructor(cell: number, footY: number, pitchSin: number) {
    this.w = cell;
    this.h = cell;
    this.cx = cell * 0.5;
    this.footY = footY;
    this.psin = pitchSin;
    this.pcos = Math.sqrt(1 - pitchSin * pitchSin);
    this.zbuf = new Float32Array(cell * cell).fill(-1e9);
    this.pbuf = new Uint8Array(cell * cell);
    this.cbuf = new Uint8Array(cell * cell * 4);
  }

  project(wx: number, wy: number, wz: number): { sx: number; sy: number; depth: number } {
    return {
      sx: this.cx + wx,
      sy: this.footY - wy * this.pcos + wz * this.psin,
      depth: wz * this.pcos + wy * this.psin,
    };
  }

  drawEllipsoid(p0: Vec3, rx: number, ry: number, rz: number, yawRad: number, pid: number, col: Rgba, zBias = 0): void {
    const [wx0, wy0, wz0] = localToWorld(p0[0], p0[1], p0[2], yawRad);
    const { sx: sx0, sy: sy0, depth: d0 } = this.project(wx0, wy0, wz0);
    const rmax = Math.max(rx, ry, rz) + 2;
    const x0 = Math.max(1, Math.floor(sx0 - rmax)), x1 = Math.min(this.w - 2, Math.ceil(sx0 + rmax));
    const y0 = Math.max(1, Math.floor(sy0 - rmax)), y1 = Math.min(this.h - 2, Math.ceil(sy0 + rmax));
    if (x0 > x1 || y0 > y1) return;
    const syw = Math.sin(yawRad), cyw = Math.cos(yawRad);
    const vxL = -this.pcos * syw, vyL = this.psin, vzL = this.pcos * cyw;
    const invRx = 1 / (rx * rx), invRy = 1 / (ry * ry), invRz = 1 / (rz * rz);
    const A = vxL * vxL * invRx + vyL * vyL * invRy + vzL * vzL * invRz;
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const dwx = x + 0.5 - sx0, dy = y + 0.5 - sy0;
        const dwy = -dy * this.pcos, dwz = dy * this.psin;
        const ox = dwx * cyw - dwz * syw, oy = dwy, oz = dwx * syw + dwz * cyw;
        const B = 2 * (ox * vxL * invRx + oy * vyL * invRy + oz * vzL * invRz);
        const C = ox * ox * invRx + oy * oy * invRy + oz * oz * invRz - 1;
        const disc = B * B - 4 * A * C;
        if (disc < 0) continue;
        const zHit = d0 + (-B + Math.sqrt(disc)) / (2 * A) + zBias;
        const idx = y * this.w + x;
        if (zHit > this.zbuf[idx]) {
          this.zbuf[idx] = zHit;
          this.pbuf[idx] = pid;
          this.cbuf[idx * 4] = col[0]; this.cbuf[idx * 4 + 1] = col[1];
          this.cbuf[idx * 4 + 2] = col[2]; this.cbuf[idx * 4 + 3] = col[3];
        }
      }
    }
  }

  drawCapsule(pa: Vec3, pb: Vec3, ra: number, rb: number, yawRad: number, pid: number, col: Rgba, zBias = 0, steps = 14): void {
    for (let i = 0; i <= steps; i += 1) {
      const u = i / steps;
      this.drawEllipsoid(
        [pa[0] + (pb[0] - pa[0]) * u, pa[1] + (pb[1] - pa[1]) * u, pa[2] + (pb[2] - pa[2]) * u],
        ra + (rb - ra) * u, ra + (rb - ra) * u, ra + (rb - ra) * u,
        yawRad, pid, col, zBias,
      );
    }
  }
}

const PID: Record<string, number> = {
  none: 0, head: 1, chest: 2, waist: 3, rArm: 4, lArm: 5, rLeg: 6, lLeg: 7, neck: 8,
};

const COLORS: Record<'outline' | 'left' | 'mid' | 'right', Rgba> = {
  outline: [LIMB_COLORS.outline[0], LIMB_COLORS.outline[1], LIMB_COLORS.outline[2], 255],
  left: [LIMB_COLORS.leftFar[0], LIMB_COLORS.leftFar[1], LIMB_COLORS.leftFar[2], 255],
  mid: [LIMB_COLORS.mid[0], LIMB_COLORS.mid[1], LIMB_COLORS.mid[2], 255],
  right: [LIMB_COLORS.rightNear[0], LIMB_COLORS.rightNear[1], LIMB_COLORS.rightNear[2], 255],
};

const PART_OF_PID: Readonly<Record<number, PartMaskLayer>> = {
  [PID.head]: 'head',
  [PID.neck]: 'torso',
  [PID.chest]: 'torso',
  [PID.waist]: 'waist',
  [PID.rArm]: 'arm_R',
  [PID.lArm]: 'arm_L',
  [PID.rLeg]: 'leg_R',
  [PID.lLeg]: 'leg_L',
};

interface FrameResult {
  rgba: Uint8Array;
  partIds: Uint8Array;
  sockets: Partial<Record<SocketId, SocketPose>>;
}

function finalizeArt(
  cv: PixelZCanvas,
  profile: RigProfile,
  headCenterWorld: Vec3,
  headYawRad: number,
): { rgba: Uint8Array; partIds: Uint8Array } {
  const w = cv.w, h = cv.h, n = w * h;
  const mask = new Uint8Array(n);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const p = y * w + x;
    if (cv.pbuf[p] === 0) continue;
    let nb = 0;
    if (y > 0 && cv.pbuf[p - w] > 0) nb += 1;
    if (y < h - 1 && cv.pbuf[p + w] > 0) nb += 1;
    if (x > 0 && cv.pbuf[p - 1] > 0) nb += 1;
    if (x < w - 1 && cv.pbuf[p + 1] > 0) nb += 1;
    if (nb <= 1) {
      cv.pbuf[p] = 0; cv.zbuf[p] = -1e9;
      cv.cbuf[p * 4 + 1] = 0; cv.cbuf[p * 4 + 2] = 0; cv.cbuf[p * 4 + 3] = 0; cv.cbuf[p * 4] = 0;
    } else {
      mask[p] = 1;
    }
  }

  const crease = new Uint8Array(n);
  const body = profile.body;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const p = y * w + x;
    if (!mask[p]) continue;
    const pb = cv.pbuf[p];
    for (const [dy, dx] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
      const ny = y + dy, nx = x + dx;
      if (ny < 0 || ny >= h || nx < 0 || nx >= w) continue;
      const q = ny * w + nx;
      if (!mask[q] || cv.pbuf[q] === pb) continue;
      const qb = cv.pbuf[q];
      const chestWaist = (pb === PID.chest && qb === PID.waist) || (pb === PID.waist && qb === PID.chest)
        || (pb === PID.neck && qb === PID.chest) || (pb === PID.chest && qb === PID.neck);
      const headChin = pb !== PID.head && qb === PID.head && dy === -1 && cv.zbuf[q] > cv.zbuf[p] + 1.0;
      const limbSep = !chestWaist && cv.zbuf[q] > cv.zbuf[p] + body.creaseDz;
      if (headChin || limbSep) crease[p] = 1;
    }
  }

  const outerRing = new Uint8Array(n);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const p = y * w + x;
    if (mask[p]) continue;
    if ((x > 0 && mask[p - 1]) || (x < w - 1 && mask[p + 1]) || (y > 0 && mask[p - w]) || (y < h - 1 && mask[p + w])) outerRing[p] = 1;
  }

  // Drop isolated 1px crease specks.
  const dark = new Uint8Array(n);
  for (let p = 0; p < n; p += 1) if (outerRing[p] || crease[p]) dark[p] = 1;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const p = y * w + x;
    if (!crease[p]) continue;
    let nb = 0;
    for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      const ny = y + dy, nx = x + dx;
      if (ny >= 0 && ny < h && nx >= 0 && nx < w && dark[ny * w + nx]) nb += 1;
    }
    if (nb < 1) crease[p] = 0;
  }

  const out = new Uint8Array(n * 4);
  const partIds = new Uint8Array(n);
  const layerId = (name: PartMaskLayer): PartMaskId => PART_IDS.indexOf(name) as PartMaskId;
  for (let p = 0; p < n; p += 1) {
    if (mask[p]) {
      out.set(cv.cbuf.subarray(p * 4, p * 4 + 4), p * 4);
      const layer = PART_OF_PID[cv.pbuf[p]];
      partIds[p] = layer ? layerId(layer) : 0;
    }
  }
  const outlineRGB: Rgba = COLORS.outline;
  for (let p = 0; p < n; p += 1) {
    if (crease[p] || outerRing[p]) {
      out.set(outlineRGB, p * 4);
      partIds[p] = layerId('outline');
    }
  }

  const eyeRel = body.eyeRel[1];
  if (eyeRel && body.eyeW > 0 && body.eyeH > 0) {
    const hc = cv.project(headCenterWorld[0], headCenterWorld[1], headCenterWorld[2]);
    const hcx = Math.round(hc.sx - 0.5), hcy = Math.round(hc.sy - 0.5);
    void headYawRad;
    for (const [dxE, dyE] of eyeRel) {
      const ix = hcx + dxE, iy = hcy + dyE;
      if (ix < 2 || ix >= w - body.eyeW - 1 || iy < 2 || iy >= h - body.eyeH - 1) continue;
      let ok = true;
      for (let yy = iy; yy < iy + body.eyeH && ok; yy += 1) for (let xx = ix; xx < ix + body.eyeW; xx += 1) {
        if (cv.pbuf[yy * w + xx] !== PID.head) { ok = false; break; }
      }
      if (!ok) continue;
      for (let yy = iy; yy < iy + body.eyeH; yy += 1) for (let xx = ix; xx < ix + body.eyeW; xx += 1) {
        const p = yy * w + xx;
        out.set(outlineRGB, p * 4);
        partIds[p] = layerId('outline');
      }
    }
  }
  return { rgba: out, partIds };
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

const CAST_FRONT_HOVER_XY = [
  [50, 38],
  [50, 30],
  [54, 34],
  [50, 40],
] as const;

/** Resolves the action-aware weapon float while preserving each derivation mode's defaults. */
export function resolveWeaponFloatSocket(
  profile: RigProfile,
  actionId: string,
  frameIndex: number,
  back: SocketPose,
  mode: 'keyframe' | 'silhouette',
): SocketPose {
  const floatDef = profile.sockets.weapon_float ?? { layer: 'back', mount: 'weapon_float', rotationSource: 'fixed', zBias: -0.4 };
  const keyframe = mode === 'keyframe';
  const offsetX = floatDef.offset?.x ?? 0;
  const offsetY = floatDef.offset?.y ?? 0;
  const floatBob = keyframe
    ? profile.weaponFloatBob[frameIndex % Math.max(1, profile.weaponFloatBob.length)] ?? 0
    : 0;
  const castPosition = profile.id === 'side_chibi_64' && actionId === 'cast'
    ? CAST_FRONT_HOVER_XY[frameIndex]
    : undefined;
  return {
    x: castPosition?.[0] ?? (keyframe ? round1(back.x + offsetX) : back.x + offsetX),
    y: castPosition?.[1] ?? (keyframe ? round1(back.y + offsetY + floatBob) : back.y + offsetY),
    z: keyframe ? round1(back.z - 0.4) : floatDef.zBias,
    angleDeg: 0,
    layer: castPosition ? 'front' : floatDef.layer,
  };
}

/** Renders one side2 chibi frame from a declarative action keyframe. */
export function renderSide2Frame(kf: ActionKeyframe, profile: RigProfile, frameIndex: number, actionId: string): FrameResult {
  const body = profile.body, ik = profile.ikParams, cell = profile.cell;
  const footY = profile.footY;
  const headYawDeg = kf.headYawDeg ?? profile.perspective.headYawDeg;
  const bodyYawDeg = kf.bodyYawDeg ?? profile.perspective.bodyYawDeg;
  const headYawRad = headYawDeg * DEG, bodyYawRad = bodyYawDeg * DEG;
  const cv = new PixelZCanvas(cell, footY, profile.perspective.pitchSin);

  const bob = kf.bob ?? 0, airLift = kf.airLift ?? 0, leanDeg = kf.leanDeg ?? 0;
  const hipY = body.hipY + bob + airLift;
  const piv: Vec3 = [0, hipY, 0];
  const xform = (pt: Vec3): Vec3 => rotXLocal(pt, piv[0], piv[1], piv[2], leanDeg);

  const chestC = xform([0, body.chestY + bob + airLift, 0]);
  const waistC = xform([0, body.waistY + bob + airLift, 0]);
  const shoulderC = xform([0, body.shY + bob + airLift, 0]);
  const headPoint: Vec3 = [0, body.headY + bob + airLift, 0.3];
  const leanAbs = Math.abs(leanDeg);
  const headFollow = kf.headFollow ?? DEFAULT_HEAD_FOLLOW;
  const headBody = leanAbs > 15
    ? rotXLocal(headPoint, shoulderC[0], shoulderC[1], shoulderC[2], leanDeg * Math.min(headFollow.cap, headFollow.base + (leanAbs - 15) * headFollow.slope))
    : rotXLocal(headPoint, piv[0], piv[1], piv[2], leanDeg * 0.15);
  const neckEnd: Vec3 = [headBody[0], headBody[1] - body.headRy * 0.55, headBody[2]];
  const headWorld = localToWorld(headBody[0], headBody[1], headBody[2], bodyYawRad);
  const shYaw = Math.sin(headYawRad), chYaw = Math.cos(headYawRad);
  const headLocal: Vec3 = [headWorld[0] * chYaw - headWorld[2] * shYaw, headWorld[1], headWorld[0] * shYaw + headWorld[2] * chYaw];

  const lRest = ik.legRestLength, L1 = lRest * ik.legL1Factor, L2 = lRest * ik.legL2Factor;
  const buildLeg = (side: number, fwd: number, lift: number, toePitch: number) => {
    const hip: Vec3 = [side * body.hipX, hipY, 0];
    const ankleRaw: Vec3 = [side * body.hipX * 0.8, ik.ankleY0 + lift + airLift, fwd];
    const [knee, ankle] = solve2BoneIkYZ(hip, ankleRaw, L1, L2);
    const tp = toePitch * DEG;
    const toe: Vec3 = [ankle[0], Math.max(ik.ankleY0 - 0.1, ankle[1] - 0.08 + ik.toeLen * Math.sin(tp)), ankle[2] + ik.toeLen * Math.cos(tp)];
    return { hip, knee, ankle, toe };
  };
  const rLeg = buildLeg(-1, kf.legRFwd ?? 0, kf.footRLift ?? 0, kf.toeRPitch ?? 0);
  const lLeg = buildLeg(1, kf.legLFwd ?? 0, kf.footLLift ?? 0, kf.toeLPitch ?? 0);

  const buildArm = (side: number, swingDeg: number, elbowDeg: number) => {
    const sh = xform([side * body.shX, body.shY + bob + airLift, 0]);
    const r1 = (swingDeg + leanDeg * 0.25) * DEG;
    const el: Vec3 = [sh[0] + side * 0.9, sh[1] - ik.upperArm * Math.cos(r1), sh[2] + ik.upperArm * Math.sin(r1)];
    const r2 = r1 + elbowDeg * DEG;
    const hand: Vec3 = [el[0] + side * 0.25, el[1] - ik.foreArm * Math.cos(r2), el[2] + ik.foreArm * Math.sin(r2)];
    return { sh, el, hand };
  };
  const rArm = buildArm(-1, kf.armRSwing ?? 0, kf.elbowRBend ?? 14);
  const lArm = buildArm(1, kf.armLSwing ?? 0, kf.elbowLBend ?? 14);

  cv.drawEllipsoid(chestC, body.chestRx, body.chestRy, body.chestRz, bodyYawRad, PID.chest, COLORS.right);
  cv.drawEllipsoid(waistC, body.waistRx, body.waistRy, body.waistRz, bodyYawRad, PID.waist, COLORS.mid, 0.06);
  for (const leg of [rLeg, lLeg]) {
    const isRight = leg === rLeg;
    const pid = isRight ? PID.rLeg : PID.lLeg;
    const col = isRight ? COLORS.right : COLORS.left;
    cv.drawCapsule(leg.hip, leg.knee, ik.legRa, ik.legRb, bodyYawRad, pid, col);
    cv.drawCapsule(leg.knee, leg.ankle, ik.legRb, ik.ankleR, bodyYawRad, pid, col);
    cv.drawCapsule(leg.ankle, leg.toe, ik.footR, ik.footR * 0.9, bodyYawRad, pid, col);
  }
  cv.drawCapsule(rArm.sh, rArm.el, ik.armRa, ik.armRb, bodyYawRad, PID.rArm, COLORS.right, 0.25);
  cv.drawCapsule(rArm.el, rArm.hand, ik.armRb, ik.armRb * 1.05, bodyYawRad, PID.rArm, COLORS.right, 0.28);
  cv.drawEllipsoid(rArm.hand, ik.handR, ik.handR * 0.95, ik.handR, bodyYawRad, PID.rArm, COLORS.right, 0.35);
  cv.drawCapsule(lArm.sh, lArm.el, ik.armRa, ik.armRb, bodyYawRad, PID.lArm, COLORS.left, 0.1);
  cv.drawCapsule(lArm.el, lArm.hand, ik.armRb, ik.armRb * 1.05, bodyYawRad, PID.lArm, COLORS.left, 0.12);
  cv.drawEllipsoid(lArm.hand, ik.handR, ik.handR * 0.95, ik.handR, bodyYawRad, PID.lArm, COLORS.left, 0.16);
  if (Math.abs(leanDeg) > 15) {
    cv.drawCapsule(shoulderC, neckEnd, ik.armRb * 0.8, ik.handR * 0.65, bodyYawRad, PID.neck, COLORS.mid, 0.2);
  }
  cv.drawEllipsoid(headLocal, body.headRx, body.headRy, body.headRz, headYawRad, PID.head, COLORS.mid, 0.55);

  const art = finalizeArt(cv, profile, headWorld, headYawRad);

  // Extraction shifts frame coords +1px down into the 64x64 cell (footY 58 -> 59).
  const cellShiftY = 1;
  const projectLocal = (pt: Vec3): { sx: number; sy: number; depth: number } => {
    const wv = localToWorld(pt[0], pt[1], pt[2], bodyYawRad);
    return cv.project(wv[0], wv[1], wv[2]);
  };
  const makeHandSocket = (arm: typeof rArm, sockId: 'hand_R' | 'hand_L'): SocketPose => {
    const sh = projectLocal(arm.hand), el = projectLocal(arm.el);
    const angle = Math.atan2(sh.sy - el.sy, sh.sx - el.sx) / DEG;
    const def = profile.sockets[sockId] ?? { layer: 'front', mount: 'weapon_grip', rotationSource: 'forearm', zBias: 0.35 };
    return {
      x: round1(sh.sx + (def.offset?.x ?? 0)),
      y: round1(sh.sy + cellShiftY + (def.offset?.y ?? 0)),
      z: round1(sh.depth),
      angleDeg: round1(angle),
      layer: def.layer,
    };
  };
  const headProj = cv.project(headWorld[0], headWorld[1], headWorld[2]);
  const headTopDef = profile.sockets.head_top ?? { layer: 'front', mount: 'headwear', rotationSource: 'fixed', zBias: 0.55 };
  const headTop: SocketPose = {
    x: round1(headProj.sx + (headTopDef.offset?.x ?? 0)),
    y: round1(headProj.sy + cellShiftY - body.headRy * 0.94 + (headTopDef.offset?.y ?? 0)),
    z: round1(headProj.depth),
    angleDeg: 0,
    layer: headTopDef.layer,
  };
  const backLocal: Vec3 = [0, body.chestY + 4, -body.chestRz * 1.1];
  const backProj = projectLocal(backLocal);
  const back: SocketPose = {
    x: round1(backProj.sx),
    y: round1(backProj.sy + cellShiftY),
    z: round1(backProj.depth),
    angleDeg: 0,
    layer: profile.sockets.back?.layer ?? 'back',
  };
  const weaponFloat = resolveWeaponFloatSocket(profile, actionId, frameIndex, back, 'keyframe');
  return {
    rgba: art.rgba,
    partIds: art.partIds,
    sockets: {
      hand_R: makeHandSocket(rArm, 'hand_R'),
      hand_L: makeHandSocket(lArm, 'hand_L'),
      head_top: headTop,
      back,
      weapon_float: weaponFloat,
    },
  };
}

/** Encodes a semantic partId ID grid as the documented legend RGBA PNG. */
export function encodePartMask(gridIds: Uint8Array, width: number, height: number): ActionPartMask {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < gridIds.length; i += 1) {
    const layer = PART_IDS[gridIds[i]];
    if (!layer) continue;
    const col = PART_MASK_LEGEND[layer];
    rgba.set(col, i * 4);
  }
  return { width, height, ids: gridIds, rgba, png: encodePng(width, height, rgba), legend: PART_MASK_LEGEND };
}

export interface EmitActionOptions {
  action: ActionSpec;
  profile: RigProfile;
  scale?: number;
}

/** Emits a ref2 action card (1x4 four-keyframe or 2x4 eight-keyframe), semantic partIdMask, sockets, and meta. */
export function emitAction(options: EmitActionOptions): EmittedAction {
  const { action, profile } = options;
  const vg = profile.virtualGrid;
  if (profile.perspective.kind === 'quad_iso8') {
    throw new Error(`action emitter does not support quad_iso8 profile ${profile.id}`);
  }
  if (vg.layout === '1x2') {
    throw new Error(`action emitter does not support 1x2 layout for profile ${profile.id}`);
  }
  const expectedFrames = vg.layout === '2x4' ? 8 : 4;
  if (action.frames.length !== expectedFrames) {
    throw new Error(`action emitter expects ${vg.layout} profile with ${expectedFrames} keyframes, got ${vg.layout} / ${action.frames.length}`);
  }
  if (vg.layout === '1x4' && vg.baseY === undefined) {
    throw new Error(`1x4 emitter requires virtualGrid.baseY for profile ${profile.id}`);
  }
  if (vg.layout === '2x4' && vg.rowBaseY === undefined) {
    throw new Error(`2x4 emitter requires virtualGrid.rowBaseY for profile ${profile.id}`);
  }
  const gridW = vg.width, gridH = vg.height, cell = profile.cell;
  const gridRgba = new Uint8Array(gridW * gridH * 4);
  const maskIds = new Uint8Array(gridW * gridH);
  const frames: FrameSockets[] = [];
  const origX = vg.centers[0]! - cell / 2;

  action.frames.forEach((kf, fi) => {
    const result = renderSide2Frame(kf, profile, fi, action.id);
    frames.push({ frame: fi + 1, sockets: result.sockets });
    const col = fi % 4;
    const row = Math.floor(fi / 4);
    const rowBaseY = vg.layout === '1x4' ? vg.baseY! : vg.rowBaseY![row]!;
    const ox = vg.layout === '1x4' ? origX + fi * (vg.centers[1]! - vg.centers[0]!) : vg.centers[col]! - cell / 2;
    const origY = rowBaseY - profile.footY;
    for (let y = 0; y < cell; y += 1) {
      const gy = Math.round(origY) + y;
      if (gy < 0 || gy >= gridH) continue;
      for (let x = 0; x < cell; x += 1) {
        const gx = Math.round(ox) + x;
        if (gx < 0 || gx >= gridW) continue;
        const si = (y * cell + x) * 4;
        if (result.rgba[si + 3] === 0) continue;
        const di = (gy * gridW + gx) * 4;
        gridRgba.set(result.rgba.subarray(si, si + 4), di);
        maskIds[gy * gridW + gx] = result.partIds[y * cell + x];
      }
    }
  });

  const scale = options.scale ?? vg.scale;
  const layout = vg.layout;
  const card = composeActionCard({
    archetype: (PROFILE_ARCHETYPE[profile.id] ?? profile.id) as ArchetypeId,
    actionId: action.id,
    layout,
    grid: { width: gridW, height: gridH, rgba: gridRgba },
    scale,
  });
  const partMask = encodePartMask(maskIds, gridW, gridH);
  const sockets: ActionSockets = {
    schemaVersion: 'pxs-sockets/1',
    profile: profile.id,
    actionId: action.id,
    layout,
    grid: [gridW, gridH],
    scale,
    cell,
    coordinateSpace: 'cell',
    angleConvention: 'screen clockwise degrees; 0 = +X right, 90 = +Y down (forearm direction)',
    frames,
  };
  const meta: Record<string, unknown> = {
    ...card.meta,
    actionId: action.id,
    profile: profile.id,
    frameDurationMs: action.frameDurationMs,
    loop: action.loop ?? true,
    partMaskLayers: PART_MASK_LEGEND,
    partMaskSize: [gridW, gridH],
    cardSize: [card.image.width, card.image.height],
    extractedCell: { cell, footY: profile.footY },
    socketSpace: `${cell}x${cell} extracted cell`,
  };
  return {
    profile: profile.id,
    actionId: action.id,
    frameDurationMs: action.frameDurationMs,
    loop: action.loop ?? true,
    card,
    partMask,
    sockets,
    meta,
  };
}
