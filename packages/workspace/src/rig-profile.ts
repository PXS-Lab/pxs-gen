/**
 * Parametric NB3-Rig profile schema (slim side_chibi_64 MVP).
 *
 * Generalizes NB3's hardcoded 64x64 / groundY=50 mannequin constants into one
 * declarative profile so future archetypes (chibi_32, cozy_48, studio_64,
 * heroic_128, quad_pet_64) plug in additively without changing the IK solver.
 */

import { FACE_BUDGET, type FaceBudget } from './ref-card.ts';

export type RigProfileId = 'side_chibi_64' | 'chibi_32' | 'cozy_48' | 'cozy_48_iso8' | 'studio_64' | 'studio_64_iso8' | 'heroic_128' | 'quad_pet_64';
export type PerspectiveKind = 'side2' | 'topdown4' | 'iso8' | 'quad_iso8';
export type SocketId = 'hand_R' | 'hand_L' | 'head_top' | 'back' | 'weapon_float';
export type SocketLayer = 'back' | 'front';
export type HairOcclusionMode = 'helmet' | 'hat' | 'accessory';
export const HAIR_OCCLUSION_MODES: readonly HairOcclusionMode[] = ['helmet', 'hat', 'accessory'];
export type WeaponCarryMode = 'float' | 'back' | 'hand';
export const WEAPON_CARRY_MODES: readonly WeaponCarryMode[] = ['float', 'back', 'hand'];
export type ActionWeaponSocket = 'weapon_float' | 'hand_R';
export const ACTION_WEAPON_SOCKETS: readonly ActionWeaponSocket[] = ['weapon_float', 'hand_R'];
export type CardLayout = '1x4' | '2x4';

export interface VirtualGridSpec {
  layout: CardLayout;
  width: number;
  height: number;
  centers: readonly number[];
  baseY?: number;
  rowBaseY?: readonly number[];
  scale: number;
}

export interface RigPerspective {
  kind: PerspectiveKind;
  /** Pitch sine for iso/topdown projection; 0 for pure 2D side-scroller. */
  pitchSin: number;
  /** Body yaw in degrees; side2 uses 72deg flat-plane body with decoupled head. */
  bodyYawDeg: number;
  /** Head yaw in degrees; 24deg gives the cute 3/4 side face. */
  headYawDeg: number;
}

export interface RigDirections {
  codes: readonly string[];
  canonical: readonly string[];
  mirror: ReadonlyArray<{ from: string; to: string; flipX: boolean }>;
  facingYawDeg: number;
}

export interface RigBody {
  headRx: number;
  headRy: number;
  headRz: number;
  headY: number;
  chestRx: number;
  chestRy: number;
  chestRz: number;
  chestY: number;
  waistRx: number;
  waistRy: number;
  waistRz: number;
  waistY: number;
  hipY: number;
  hipX: number;
  shY: number;
  shX: number;
  creaseDz: number;
  eyeW: number;
  eyeH: number;
  eyeRel: Readonly<Record<number, ReadonlyArray<readonly [number, number]>>>;
}

export interface RigIkParams {
  upperArm: number;
  foreArm: number;
  armRa: number;
  armRb: number;
  handR: number;
  legRa: number;
  legRb: number;
  ankleR: number;
  footR: number;
  toeLen: number;
  ankleY0: number;
  legRestLength: number;
  legL1Factor: number;
  legL2Factor: number;
}

export interface SocketDef {
  layer: SocketLayer;
  mount: 'weapon_grip' | 'headwear' | 'back' | 'weapon_float';
  rotationSource: 'forearm' | 'fixed';
  zBias: number;
  /** For weapon_float this is the offset relative to the character's back socket. */
  offset?: { x?: number; y?: number };
}

export interface RigCapabilities {
  actions: readonly string[];
  weapons: readonly string[];
  hats: readonly string[];
  partIdMask: boolean;
  indexedLut: boolean;
  unifiedOutline: boolean;
}

export interface RigViewport {
  /** Composed preview/export cell (supports headroom for hats and weapons). */
  width: number;
  height: number;
  /** Base extracted 64x64 cell is placed at y = baseOffsetY inside the viewport. */
  baseOffsetY: number;
}

export interface RigBoxRatios {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface HeadHairSplit {
  /** Normalized cell box bounding the head/hair region. */
  headBox: RigBoxRatios;
  /** Normalized cell box for upper crown/top tufts (hair_top). */
  crownBox: RigBoxRatios;
  /** Normalized cell box for forehead bangs and inner temple strands (hair_bangs). */
  bangsBox: RigBoxRatios;
  /** Normalized cell box for back-of-head volume, nape and outer side hair (hair_back). */
  backBox: RigBoxRatios;
}

export interface RigProfile {
  schemaVersion: 'rig-profile/1';
  id: RigProfileId;
  cell: number;
  footY: number;
  perspective: RigPerspective;
  directions: RigDirections;
  virtualGrid: VirtualGridSpec;
  viewport: RigViewport;
  faceBudget: FaceBudget;
  headHairSplit: HeadHairSplit;
  /** Normalized y boundary separating head (y < neckY) from clothing/body (y >= neckY). */
  neckY: number;
  /** Phase-shifted per-frame weapon_float vertical bob in px (positive = down). */
  weaponFloatBob: readonly number[];
  body: RigBody;
  ikParams: RigIkParams;
  sockets: Readonly<Record<SocketId, SocketDef>>;
  capabilities: RigCapabilities;
}

export const SIDE_CHIBI_64_PROFILE: RigProfile = {
  schemaVersion: 'rig-profile/1',
  id: 'side_chibi_64',
  cell: 64,
  footY: 58,
  perspective: { kind: 'side2', pitchSin: 0, bodyYawDeg: 72, headYawDeg: 24 },
  directions: {
    codes: ['R', 'L'],
    canonical: ['R'],
    mirror: [{ from: 'R', to: 'L', flipX: true }],
    facingYawDeg: 72,
  },
  virtualGrid: {
    layout: '1x4',
    width: 192,
    height: 108,
    centers: [24, 72, 120, 168],
    baseY: 92,
    scale: 12,
  },
  viewport: { width: 64, height: 80, baseOffsetY: 14 },
  faceBudget: FACE_BUDGET.side_chibi_64,
  headHairSplit: {
    headBox: { x0: 0.18, y0: 0.0, x1: 0.84, y1: 0.55 },
    crownBox: { x0: 0.18, y0: 0.0, x1: 0.84, y1: 0.17 },
    bangsBox: { x0: 0.42, y0: 0.17, x1: 0.66, y1: 0.39 },
    backBox: { x0: 0.18, y0: 0.17, x1: 0.86, y1: 0.55 },
  },
  neckY: 0.5,
  weaponFloatBob: [1, -1, 1, -1],
  body: {
    headRx: 14.4, headRy: 12.6, headRz: 12.6, headY: 39.5,
    chestRx: 5.6, chestRy: 4.4, chestRz: 5.0, chestY: 21.0,
    waistRx: 5.2, waistRy: 3.0, waistRz: 4.8, waistY: 15.2,
    hipY: 12.4, hipX: 2.1, shY: 22.8, shX: 5.6,
    creaseDz: 2.4, eyeW: 3, eyeH: 4, eyeRel: { 1: [[-3, 2], [5, 2]] },
  },
  ikParams: {
    upperArm: 5.0, foreArm: 4.6, armRa: 1.75, armRb: 1.65, handR: 3.0,
    legRa: 2.35, legRb: 2.05, ankleR: 1.9, footR: 2.0, toeLen: 3.8,
    ankleY0: 1.85, legRestLength: 12.4 + 1.0 - 1.85, legL1Factor: 0.54, legL2Factor: 0.51,
  },
  sockets: {
    hand_R: { layer: 'front', mount: 'weapon_grip', rotationSource: 'forearm', zBias: 0.35 },
    hand_L: { layer: 'back', mount: 'weapon_grip', rotationSource: 'forearm', zBias: 0.16 },
    head_top: { layer: 'front', mount: 'headwear', rotationSource: 'fixed', zBias: 0.55, offset: { y: -1 } },
    back: { layer: 'back', mount: 'back', rotationSource: 'fixed', zBias: -0.2 },
    weapon_float: { layer: 'back', mount: 'weapon_float', rotationSource: 'fixed', zBias: -0.4, offset: { x: -10, y: 5 } },
  },
  capabilities: {
    actions: ['idle', 'walk', 'run', 'jump', 'attack', 'hit', 'cast'],
    weapons: ['iron_sword', 'crystal_staff'],
    hats: ['knight_helm', 'wizard_hat'],
    partIdMask: true,
    indexedLut: true,
    unifiedOutline: true,
  },
};

export const COZY_48_PROFILE: RigProfile = {
  schemaVersion: 'rig-profile/1',
  id: 'cozy_48',
  cell: 48,
  footY: 40,
  perspective: { kind: 'topdown4', pitchSin: 0.5, bodyYawDeg: 0, headYawDeg: 0 },
  directions: {
    codes: ['S', 'E', 'N', 'W'],
    canonical: ['S', 'E', 'N'],
    mirror: [{ from: 'E', to: 'W', flipX: true }],
    facingYawDeg: 0,
  },
  virtualGrid: {
    layout: '2x4',
    width: 140,
    height: 105,
    centers: [18, 53, 88, 123],
    rowBaseY: [48, 100],
    scale: 12,
  },
  viewport: { width: 48, height: 60, baseOffsetY: 10 },
  faceBudget: FACE_BUDGET.cozy_48,
  headHairSplit: {
    headBox: { x0: 0.30, y0: 0.08, x1: 0.70, y1: 0.45 },
    crownBox: { x0: 0.30, y0: 0.08, x1: 0.70, y1: 0.18 },
    bangsBox: { x0: 0.38, y0: 0.16, x1: 0.62, y1: 0.32 },
    backBox: { x0: 0.28, y0: 0.12, x1: 0.72, y1: 0.45 },
  },
  neckY: 0.375, // 18px base cut + head tracking keeps the Z3 collar at y=21-22 for extracted head_top 9-10
  weaponFloatBob: [1, -1, 1, -1, 1, -1, 1, -1],
  body: {
    headRx: 6.8, headRy: 6.4, headRz: 6.3, headY: 27.6,
    chestRx: 5.0, chestRy: 3.9, chestRz: 4.1, chestY: 17.8,
    waistRx: 4.8, waistRy: 2.6, waistRz: 4.0, waistY: 13.7,
    hipY: 10.7, hipX: 2.65, shY: 19.2, shX: 5.2,
    creaseDz: 2.7, eyeW: 1, eyeH: 2,
    eyeRel: {
      0: [[-2, 1], [2, 1]],
      1: [[1, 1], [4, 0]],
      2: [[4, 0]],
      6: [[-4, 0]],
      7: [[-1, 1], [-4, 0]],
    },
  },
  ikParams: {
    upperArm: 4.0, foreArm: 3.6, armRa: 2.15, armRb: 1.85, handR: 1.95,
    legRa: 2.55, legRb: 2.2, ankleR: 2.1, footR: 2.1, toeLen: 1.75,
    ankleY0: 2.0, legRestLength: 8.7, legL1Factor: 0.535, legL2Factor: 0.495,
  },
  sockets: {
    hand_R: { layer: 'front', mount: 'weapon_grip', rotationSource: 'forearm', zBias: 0.35 },
    hand_L: { layer: 'back', mount: 'weapon_grip', rotationSource: 'forearm', zBias: 0.16 },
    head_top: { layer: 'front', mount: 'headwear', rotationSource: 'fixed', zBias: 0.55, offset: { y: -1 } },
    back: { layer: 'back', mount: 'back', rotationSource: 'fixed', zBias: -0.2 },
    weapon_float: { layer: 'back', mount: 'weapon_float', rotationSource: 'fixed', zBias: -0.4, offset: { x: -8, y: 4 } },
  },
  capabilities: {
    actions: ['walk'],
    weapons: ['cozy_blade'],
    hats: ['cozy_hat'],
    partIdMask: true,
    indexedLut: true,
    unifiedOutline: true,
  },
};

export const STUDIO_64_PROFILE: RigProfile = {
  schemaVersion: 'rig-profile/1',
  id: 'studio_64',
  cell: 64,
  footY: 58,
  perspective: { kind: 'topdown4', pitchSin: 0.5, bodyYawDeg: 0, headYawDeg: 0 },
  directions: {
    codes: ['S', 'E', 'N', 'W'],
    canonical: ['S', 'E', 'N'],
    mirror: [{ from: 'E', to: 'W', flipX: true }],
    facingYawDeg: 0,
  },
  virtualGrid: {
    layout: '2x4',
    width: 180,
    height: 135,
    centers: [23, 68, 113, 158],
    rowBaseY: [60, 127],
    scale: 12,
  },
  viewport: { width: 64, height: 80, baseOffsetY: 14 },
  faceBudget: FACE_BUDGET.studio_64,
  headHairSplit: {
    headBox: { x0: 0.26, y0: 0.04, x1: 0.74, y1: 0.43 },
    crownBox: { x0: 0.26, y0: 0.04, x1: 0.74, y1: 0.16 },
    bangsBox: { x0: 0.35, y0: 0.12, x1: 0.65, y1: 0.31 },
    backBox: { x0: 0.23, y0: 0.10, x1: 0.77, y1: 0.43 },
  },
  neckY: 0.34, // 22px base cut matches the studio_64 mannequin chin/shoulder seam
  weaponFloatBob: [1, -1, 1, -1, 1, -1, 1, -1],
  body: {
    headRx: 9.25, headRy: 8.95, headRz: 8.85, headY: 50.1,
    chestRx: 7.45, chestRy: 6.7, chestRz: 6.15, chestY: 33.8,
    waistRx: 7.1, waistRy: 4.4, waistRz: 5.95, waistY: 26.1,
    hipY: 20.8, hipX: 4.05, shY: 36.4, shX: 7.7,
    creaseDz: 2.5, eyeW: 2, eyeH: 3,
    eyeRel: {
      0: [[-3, 1], [2, 1]],
      1: [[1, 1], [5, 0]],
      2: [[5, 0]],
      6: [[-6, 0]],
      7: [[-2, 1], [-6, 0]],
    },
  },
  ikParams: {
    upperArm: 7.45, foreArm: 6.9, armRa: 3.35, armRb: 2.75, handR: 2.9,
    legRa: 3.9, legRb: 3.3, ankleR: 2.7, footR: 3.05, toeLen: 3.1,
    ankleY0: 3.1, legRestLength: 17.7, legL1Factor: 0.535, legL2Factor: 0.495,
  },
  sockets: {
    hand_R: { layer: 'front', mount: 'weapon_grip', rotationSource: 'forearm', zBias: 0.35 },
    hand_L: { layer: 'back', mount: 'weapon_grip', rotationSource: 'forearm', zBias: 0.16 },
    // Raw silhouette anchor keeps derived-socket frameHeadDys grounded at the neckY seam.
    head_top: { layer: 'front', mount: 'headwear', rotationSource: 'fixed', zBias: 0.55, offset: { x: 0, y: 0 } },
    back: { layer: 'back', mount: 'back', rotationSource: 'fixed', zBias: -0.2 },
    weapon_float: { layer: 'back', mount: 'weapon_float', rotationSource: 'fixed', zBias: -0.4, offset: { x: -10, y: 4 } },
  },
  capabilities: {
    actions: ['walk'],
    weapons: ['jade_sword'],
    hats: ['jade_crown'],
    partIdMask: true,
    indexedLut: true,
    unifiedOutline: true,
  },
};

export const COZY_48_ISO8_PROFILE: RigProfile = {
  ...structuredClone(COZY_48_PROFILE),
  id: 'cozy_48_iso8',
  perspective: { kind: 'iso8', pitchSin: 0.4472, bodyYawDeg: 0, headYawDeg: 0 },
  directions: {
    codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'],
    canonical: ['S', 'SE', 'E', 'NE', 'N'],
    mirror: [
      { from: 'SE', to: 'SW', flipX: true },
      { from: 'E', to: 'W', flipX: true },
      { from: 'NE', to: 'NW', flipX: true },
    ],
    facingYawDeg: 0,
  },
};

export const STUDIO_64_ISO8_PROFILE: RigProfile = {
  ...structuredClone(STUDIO_64_PROFILE),
  id: 'studio_64_iso8',
  perspective: { kind: 'iso8', pitchSin: 0.4472, bodyYawDeg: 0, headYawDeg: 0 },
  directions: {
    codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'],
    canonical: ['S', 'SE', 'E', 'NE', 'N'],
    mirror: [
      { from: 'SE', to: 'SW', flipX: true },
      { from: 'E', to: 'W', flipX: true },
      { from: 'NE', to: 'NW', flipX: true },
    ],
    facingYawDeg: 0,
  },
  sockets: {
    ...structuredClone(STUDIO_64_PROFILE.sockets),
    // iso8 head-top shift varies by direction; +1y is the calibrated compromise verified by C3 crown-seating across all eight directions.
    head_top: { ...structuredClone(STUDIO_64_PROFILE.sockets.head_top), offset: { x: 0, y: 1 } },
  },
};

export const RIG_PROFILES: Readonly<Partial<Record<RigProfileId, RigProfile>>> = {
  side_chibi_64: SIDE_CHIBI_64_PROFILE,
  cozy_48: COZY_48_PROFILE,
  cozy_48_iso8: COZY_48_ISO8_PROFILE,
  studio_64: STUDIO_64_PROFILE,
  studio_64_iso8: STUDIO_64_ISO8_PROFILE,
};

export function getRigProfile(id: string): RigProfile {
  const profile = RIG_PROFILES[id as RigProfileId];
  if (!profile) throw new Error(`unsupported rig profile: ${id} (supported: ${Object.keys(RIG_PROFILES).join(', ')})`);
  return profile;
}
