/**
 * Representation-agnostic character core.
 *
 * Every type here expresses a concept shared by 2D pixels and 3D voxels. Any
 * backend-specific field belongs in `representations[backend]` or in a namespaced
 * `extensions` payload (`extensions.ts`), never on a core object.
 */

import { SCHEMA_VERSION } from './schema-version.ts';

/** Rig-Local canonical space: right-handed, +x forward, +y up, origin at the feet. */
export type Vec3 = [number, number, number];

export type RGBA = [number, number, number, number];

export type DirectionId = 'e' | 'w' | 'n' | 's' | 'ne' | 'nw' | 'se' | 'sw';

/** Describes the Rig-Local canonical space only; projection parameters live in `pxs.rig2d`. */
export interface CoordinateContract {
  handedness: 'right';
  up: '+y';
  forward: '+x';
  origin: 'feet';
  unit: 'reference_height';
}

export const CANONICAL_COORDINATE_CONTRACT: Readonly<CoordinateContract> = Object.freeze({
  handedness: 'right',
  up: '+y',
  forward: '+x',
  origin: 'feet',
  unit: 'reference_height',
});

/** Logical facings only; `pxs.rig2d.facingMirrors` carries the 2D visual mirror. */
export interface FacingSpec {
  mode: '2dir' | '4dir' | '8dir' | '3d';
  canonicalDirection: DirectionId;
  fallbackMap?: Partial<Record<DirectionId, { source: DirectionId }>>;
}

export interface RigSocketDef {
  parent?: string;
  pivot: Vec3;
  inheritTransform?: 'full' | 'position' | 'none';
  inheritPose?: boolean;
}

export type SlotGroup = 'body' | 'gear' | 'accessory' | 'vfx' | (string & {});

export interface RigSlotDef {
  socket: string;
  group: SlotGroup;
  required?: boolean;
  allowedTags?: string[];
  /** Higher wins when several equipped parts override the same logical action. */
  actionOverridePriority?: number;
}

export interface RigArchetype {
  id: string;
  referenceHeight: number;
  facing: FacingSpec;
  /** Scales socket `translate` displacements only; defaults to 1 and is independent of `referenceHeight`. */
  motionScale?: number;
  sockets: Record<string, RigSocketDef>;
  slots: Record<string, RigSlotDef>;
  extensions?: Record<string, unknown>;
}

/** Lowest common denominator of every backend: one semantic color per slot. */
export interface MaterialSlotDef {
  baseColor: RGBA;
  tags?: string[];
  extensions?: Record<string, unknown>;
}

export interface MaterialPalette {
  id: string;
  uid?: string;
  name: string;
  slots: Record<string, MaterialSlotDef>;
  extensions?: Record<string, unknown>;
}

export interface PartVisibilityPredicate {
  /** Visible only when the current action carries one of these tags. */
  whenActionTags?: string[];
  poseIn?: string[];
  poseNotIn?: string[];
  hideWhenEquipmentHidden?: boolean;
}

export interface PartAsset {
  id: string;
  uid?: string;
  name: string;
  /** Slot this part attaches to by default. */
  slot: string;
  tags?: string[];
  /** Slots this part hides while equipped, e.g. a helmet hiding hair. */
  hidesSlots?: string[];
  visibility?: PartVisibilityPredicate;
  asymmetric?: { mirrorPolicy: 'allow' | 'warn' | 'forbid' };
  actionOverrides?: Record<string, string>;
  slotColorOverrides?: Record<string, Partial<MaterialSlotDef>>;
  /** Backend payloads are opaque to core; each backend schema validates its own key. */
  representations: Record<string, unknown>;
  extensions?: Record<string, unknown>;
}

/** Interpolation arrives with the Slice C runtime; `step` is the only supported value. */
export type Easing = 'step' | (string & {});

export interface SocketChannelTransform {
  translate?: Vec3;
  rotate?: Vec3;
  scale?: Vec3;
  pose?: string;
  /** `null` hides the equipped part for this frame; a string replaces it. */
  partOverride?: string | null;
  hidden?: boolean;
  easing?: Easing;
}

export interface ClipKeyframe {
  durationMs: number;
  sockets: Record<string, SocketChannelTransform>;
}

export interface ClipSpec {
  id: string;
  uid?: string;
  name?: string;
  loop: boolean;
  frames: ClipKeyframe[];
  facingClips?: Partial<Record<DirectionId, ClipKeyframe[]>>;
  extensions?: Record<string, unknown>;
}

export interface ActionPhase {
  name: 'windup' | 'active' | 'recover' | (string & {});
  startMs: number;
  endMs: number;
}

export interface ActionEvent {
  id: string;
  atMs: number;
  type: string;
  payload?: Record<string, unknown>;
}

export type ActionVolumeShape =
  | { type: 'box'; center: Vec3; size: Vec3 }
  | { type: 'sphere'; center: Vec3; radius: number };

export interface ActionVolume {
  id: string;
  kind: 'hitbox' | 'hurtbox' | 'interact' | (string & {});
  startMs: number;
  endMs: number;
  socket?: string;
  shape: ActionVolumeShape;
}

export interface ActionCombo {
  windowStartMs: number;
  windowEndMs: number;
  branches: Array<{ inputTag: string; nextActionId: string }>;
}

export interface ClipRule {
  whenPartTags?: string[];
  whenFacing?: DirectionId;
  clipId: string;
}

export interface ActionSpec {
  id: string;
  name?: string;
  tags?: string[];
  priority: number;
  loop: boolean;
  /** Defaults to the resolved clip duration. */
  durationMs?: number;
  maxDurationMs?: number;
  canInterrupt?: boolean | { targetTags?: string[]; lowerPriorityOnly?: boolean };
  interruptibleBy?: boolean | { afterMs?: number; tags?: string[]; higherPriorityOnly?: boolean };
  clipId: string;
  clipRules?: ClipRule[];
  phases?: ActionPhase[];
  events?: ActionEvent[];
  volumes?: ActionVolume[];
  combo?: ActionCombo;
  extensions?: Record<string, unknown>;
}

/** The only compiler input: flat, one record per concept kind. */
export interface CharacterBundle {
  schemaVersion: typeof SCHEMA_VERSION;
  id: string;
  rig: RigArchetype;
  palette: MaterialPalette;
  parts: Record<string, PartAsset>;
  actions: Record<string, ActionSpec>;
  clips: Record<string, ClipSpec>;
  equipment: Record<string, string>;
  actionMap?: Record<string, string>;
}
