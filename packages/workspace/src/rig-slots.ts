/**
 * NB3-Rig slot-overrides schema, strict validation, and runtime resolution.
 *
 * Saved overrides calibrate socket-mounted gear (weapon/headgear) and the
 * removable hair_top layer without mutating the canonical rig bundle.
 */

import type { SocketLayer } from './rig-profile.ts';

export type RigSlotId = 'weapon' | 'headgear' | 'hair_top';
export const RIG_SLOT_IDS: readonly RigSlotId[] = ['weapon', 'headgear', 'hair_top'];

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

export interface SlotOverrides {
  schemaVersion: 'pxs-slot-overrides/1';
  slots: Partial<Record<RigSlotId, SlotOverride>>;
}

export const SLOT_OVERRIDES_SCHEMA = 'pxs-slot-overrides/1' as const;
const MAX_COORD = 64;
const MAX_ANGLE = 360;
const MIN_SCALE = 0.25;
const MAX_SCALE = 4;
const ACTION_ID_RE = /^[a-zA-Z0-9_-]{1,32}$/;
const FRAME_KEY_RE = /^(?:0|[1-9][0-9]?)$/;

export interface SlotValidationIssue {
  path: string;
  message: string;
}

export interface SlotValidationOptions {
  actionIds?: readonly string[];
}

export function emptySlotOverrides(): SlotOverrides {
  return { schemaVersion: SLOT_OVERRIDES_SCHEMA, slots: {} };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function rejectUnknownKeys(value: Record<string, unknown>, allowed: readonly string[], path: string, issues: SlotValidationIssue[]): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) issues.push({ path: `${path}.${key}`, message: 'unknown field' });
  }
}

function readNumber(
  source: Record<string, unknown>,
  key: string,
  min: number,
  max: number,
  path: string,
  issues: SlotValidationIssue[],
): number | undefined {
  if (!Object.hasOwn(source, key)) return undefined;
  const value = source[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    issues.push({ path: `${path}.${key}`, message: 'must be a finite number' });
    return undefined;
  }
  if (value < min || value > max) {
    issues.push({ path: `${path}.${key}`, message: `must be within ${min}..${max}` });
    return undefined;
  }
  return value;
}

function readPoint(value: unknown, path: string, issues: SlotValidationIssue[]): SlotPoint | undefined {
  if (value === undefined) return undefined;
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'must be an object with x/y numbers' });
    return undefined;
  }
  rejectUnknownKeys(value, ['x', 'y'], path, issues);
  const out: SlotPoint = {};
  const x = readNumber(value, 'x', -MAX_COORD, MAX_COORD, path, issues);
  const y = readNumber(value, 'y', -MAX_COORD, MAX_COORD, path, issues);
  if (x !== undefined) out.x = x;
  if (y !== undefined) out.y = y;
  if (Object.keys(value).length === 0) issues.push({ path, message: 'must not be empty' });
  return out;
}

function readLayer(value: unknown, path: string, issues: SlotValidationIssue[]): SocketLayer | undefined {
  if (value === undefined) return undefined;
  if (value !== 'back' && value !== 'front') {
    issues.push({ path, message: 'must be "back" or "front"' });
    return undefined;
  }
  return value;
}

function readAllOverride(value: unknown, path: string, issues: SlotValidationIssue[]): GearAllOverride | undefined {
  if (value === undefined) return undefined;
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'must be an object' });
    return undefined;
  }
  rejectUnknownKeys(value, ['offset', 'anchor', 'rotationDeg', 'layer', 'scale'], path, issues);
  const out: GearAllOverride = {};
  const offset = readPoint(value.offset, `${path}.offset`, issues);
  if (offset !== undefined) out.offset = offset;
  const anchor = readPoint(value.anchor, `${path}.anchor`, issues);
  if (anchor !== undefined) out.anchor = anchor;
  const rotationDeg = readNumber(value, 'rotationDeg', -MAX_ANGLE, MAX_ANGLE, path, issues);
  if (rotationDeg !== undefined) out.rotationDeg = rotationDeg;
  const layer = readLayer(value.layer, `${path}.layer`, issues);
  if (layer !== undefined) out.layer = layer;
  const scale = readNumber(value, 'scale', MIN_SCALE, MAX_SCALE, path, issues);
  if (scale !== undefined) out.scale = scale;
  return out;
}

function readFrameOverride(value: unknown, path: string, issues: SlotValidationIssue[]): FrameSlotOverride | undefined {
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'must be an object' });
    return undefined;
  }
  rejectUnknownKeys(value, ['dx', 'dy', 'angleDeg', 'layer'], path, issues);
  const out: FrameSlotOverride = {};
  const dx = readNumber(value, 'dx', -MAX_COORD, MAX_COORD, path, issues);
  if (dx !== undefined) out.dx = dx;
  const dy = readNumber(value, 'dy', -MAX_COORD, MAX_COORD, path, issues);
  if (dy !== undefined) out.dy = dy;
  const angleDeg = readNumber(value, 'angleDeg', -MAX_ANGLE, MAX_ANGLE, path, issues);
  if (angleDeg !== undefined) out.angleDeg = angleDeg;
  const layer = readLayer(value.layer, `${path}.layer`, issues);
  if (layer !== undefined) out.layer = layer;
  return out;
}

function readSlotOverride(value: unknown, path: string, options: SlotValidationOptions, issues: SlotValidationIssue[]): SlotOverride | undefined {
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'must be an object' });
    return undefined;
  }
  rejectUnknownKeys(value, ['all', 'frames'], path, issues);
  const out: SlotOverride = {};
  const all = readAllOverride(value.all, `${path}.all`, issues);
  if (all !== undefined) out.all = all;
  if (value.frames !== undefined) {
    if (!isPlainObject(value.frames)) {
      issues.push({ path: `${path}.frames`, message: 'must be an object keyed by action id' });
    } else {
      const frames: Record<string, Record<string, FrameSlotOverride>> = {};
      for (const [actionId, actionFrames] of Object.entries(value.frames)) {
        const actionPath = `${path}.frames.${actionId}`;
        if (!ACTION_ID_RE.test(actionId)) {
          issues.push({ path: actionPath, message: 'invalid action id' });
          continue;
        }
        if (options.actionIds !== undefined && !options.actionIds.includes(actionId)) {
          issues.push({ path: actionPath, message: 'unknown action id' });
          continue;
        }
        if (!isPlainObject(actionFrames)) {
          issues.push({ path: actionPath, message: 'must be an object keyed by frame index' });
          continue;
        }
        const perFrame: Record<string, FrameSlotOverride> = {};
        for (const [frameKey, rawFrame] of Object.entries(actionFrames)) {
          const framePath = `${actionPath}.${frameKey}`;
          if (!FRAME_KEY_RE.test(frameKey) || Number(frameKey) > 63) {
            issues.push({ path: framePath, message: 'invalid frame index' });
            continue;
          }
          const frame = readFrameOverride(rawFrame, framePath, issues);
          if (frame !== undefined) perFrame[frameKey] = frame;
        }
        if (Object.keys(perFrame).length > 0) frames[actionId] = perFrame;
      }
      if (Object.keys(frames).length > 0) out.frames = frames;
    }
  }
  return out;
}

/** Strictly validates a slot-overrides payload; throws an Error with `code='SLOTS_INVALID'` and `issues`. */
export function validateSlotOverrides(raw: unknown, options: SlotValidationOptions = {}): SlotOverrides {
  const issues: SlotValidationIssue[] = [];
  if (!isPlainObject(raw)) {
    throw Object.assign(new Error('slot overrides must be a JSON object'), { code: 'SLOTS_INVALID', issues: [{ path: '$', message: 'must be an object' }] });
  }
  rejectUnknownKeys(raw, ['schemaVersion', 'slots'], '$', issues);
  if (raw.schemaVersion !== SLOT_OVERRIDES_SCHEMA) {
    issues.push({ path: '$.schemaVersion', message: `must equal "${SLOT_OVERRIDES_SCHEMA}"` });
  }
  const slotsOut: Partial<Record<RigSlotId, SlotOverride>> = {};
  if (raw.slots !== undefined) {
    if (!isPlainObject(raw.slots)) {
      issues.push({ path: '$.slots', message: 'must be an object' });
    } else {
      for (const [slotId, slotValue] of Object.entries(raw.slots)) {
        if (!RIG_SLOT_IDS.includes(slotId as RigSlotId)) {
          issues.push({ path: `$.slots.${slotId}`, message: `unknown slot id (expected ${RIG_SLOT_IDS.join('/')})` });
          continue;
        }
        const slot = readSlotOverride(slotValue, `$.slots.${slotId}`, options, issues);
        if (slot !== undefined && (slot.all !== undefined || slot.frames !== undefined)) {
          slotsOut[slotId as RigSlotId] = slot;
        }
      }
    }
  }
  if (issues.length > 0) {
    throw Object.assign(new Error(`invalid slot overrides (${issues.length} issue${issues.length === 1 ? '' : 's'})`), { code: 'SLOTS_INVALID', issues });
  }
  return { schemaVersion: SLOT_OVERRIDES_SCHEMA, slots: slotsOut };
}

/** Attaches validated overrides to a rig bundle without mutating the input. */
export function applySlotOverrides<T extends { slotOverrides?: SlotOverrides }>(bundle: T, overrides: SlotOverrides | unknown): T {
  return { ...bundle, slotOverrides: validateSlotOverrides(overrides) };
}

export interface GearSlotGeometry {
  offset: { x: number; y: number };
  anchor: { x: number; y: number };
  rotateWithSocket: boolean;
  defaultAxisDeg: number;
  scale?: number;
}

export interface GearSlotSocket {
  x: number;
  y: number;
  angleDeg: number;
  layer: SocketLayer;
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
}

/** Resolves all-frame + per-frame overrides for one socketed gear attachment. */
export function resolveGearSlot(
  overrides: SlotOverrides | undefined,
  slotId: Exclude<RigSlotId, 'hair_top'>,
  gear: GearSlotGeometry,
  socket: GearSlotSocket,
  actionId: string,
  frameIndex: number,
): ResolvedGearTransform {
  const slot = overrides?.slots[slotId];
  const all = slot?.all;
  const frame = slot?.frames?.[actionId]?.[String(frameIndex)];
  const dx = frame?.dx ?? 0;
  const dy = frame?.dy ?? 0;
  const offsetX = gear.offset.x + (all?.offset?.x ?? 0) + dx;
  const offsetY = gear.offset.y + (all?.offset?.y ?? 0) + dy;
  const anchorX = all?.anchor?.x ?? gear.anchor.x;
  const anchorY = all?.anchor?.y ?? gear.anchor.y;
  const baseRotation = gear.rotateWithSocket ? socket.angleDeg - gear.defaultAxisDeg : 0;
  const rotationDeg = baseRotation + (all?.rotationDeg ?? 0) + (frame?.angleDeg ?? 0);
  const layer = frame?.layer ?? all?.layer ?? socket.layer;
  const scale = (gear.scale ?? 1) * (all?.scale ?? 1);
  return { dx, dy, offsetX, offsetY, anchorX, anchorY, rotationDeg, layer, scale };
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

/** Resolves slot calibration for the removable hair_top layer (cell origin = 0,0). */
export function resolveHairTopSlot(overrides: SlotOverrides | undefined, actionId: string, frameIndex: number): ResolvedHairTopTransform {
  const slot = overrides?.slots.hair_top;
  const all = slot?.all;
  const frame = slot?.frames?.[actionId]?.[String(frameIndex)];
  const dx = (all?.offset?.x ?? 0) + (frame?.dx ?? 0);
  const dy = (all?.offset?.y ?? 0) + (frame?.dy ?? 0);
  const anchor = { x: all?.anchor?.x ?? 0, y: all?.anchor?.y ?? 0 };
  const rotationDeg = (all?.rotationDeg ?? 0) + (frame?.angleDeg ?? 0);
  const layer = frame?.layer ?? all?.layer ?? 'front';
  const scale = all?.scale ?? 1;
  const active = dx !== 0 || dy !== 0 || anchor.x !== 0 || anchor.y !== 0 || rotationDeg !== 0 || layer !== 'front' || scale !== 1;
  return { dx, dy, anchor, rotationDeg, layer, scale, active };
}
