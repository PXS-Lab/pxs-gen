/**
 * NB3-Rig slot-overrides schema, strict validation, and runtime resolution.
 *
 * `slots.<slotId>` stores shared slot-base calibration; `items.<itemId>` stores
 * per-item intrinsic overrides so moving Knight Helm never shifts Wizard Hat.
 * Saved overrides calibrate socket-mounted gear (weapon/headgear) and the
 * removable hair_top layer.
 */

import {
  HAIR_OCCLUSION_MODES,
  WEAPON_CARRY_MODES,
  type ActionWeaponSocket,
  type HairOcclusionMode,
  type SocketId,
  type SocketLayer,
  type WeaponCarryMode,
} from './rig-profile.ts';

export type RigSlotId = 'weapon' | 'weapon_float' | 'headgear' | 'hair_top' | 'hand_R' | 'hand_L' | 'back';
export const RIG_SLOT_IDS: readonly RigSlotId[] = ['weapon', 'weapon_float', 'headgear', 'hair_top', 'hand_R', 'hand_L', 'back'];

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

export interface ItemAllOverride extends GearAllOverride {
  hairMode?: HairOcclusionMode;
  /** Legacy pre-hairMode flag (true -> 'hat', false -> 'accessory'). */
  hidesHairTop?: boolean;
  /** Weapon carry override: Float (weapon_float), Back (back), Hand (hand_R). */
  carryMode?: WeaponCarryMode;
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

export interface ItemOverride {
  all?: ItemAllOverride;
  frames?: Record<string, Record<string, FrameSlotOverride>>;
}

export interface VfxRef {
  vfxId: string;
  layer: 'back' | 'front';
  triggerFrame: number;
  endFrame?: number;
  offset?: { x: number; y: number };
  anchor?: string | { x: number; y: number };
}

export interface SlotOverrides {
  schemaVersion: 'pxs-slot-overrides/1';
  slots: Partial<Record<RigSlotId, SlotOverride>>;
  items?: Record<string, ItemOverride>;
  vfx?: Record<string, VfxRef[]>;
}

export const SLOT_OVERRIDES_SCHEMA = 'pxs-slot-overrides/1' as const;
const MAX_COORD = 128;
const MAX_ANGLE = 360;
const MIN_SCALE = 0.25;
const MAX_SCALE = 4;
const ACTION_ID_RE = /^[a-zA-Z0-9_-]{1,32}$/;
const ITEM_ID_RE = /^[a-zA-Z0-9_-]{1,32}$/;
const FRAME_KEY_RE = /^(?:0|[1-9][0-9]?)$/;
const FORBIDDEN_KEYS: Record<string, boolean> = { ['__proto__']: true, constructor: true, prototype: true };

export interface SlotValidationIssue {
  path: string;
  message: string;
}

export interface SlotValidationOptions {
  actionIds?: readonly string[];
  itemIds?: readonly string[];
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

function readHairMode(value: unknown, path: string, issues: SlotValidationIssue[]): HairOcclusionMode | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !HAIR_OCCLUSION_MODES.includes(value as HairOcclusionMode)) {
    issues.push({ path, message: 'must be "helmet", "hat", or "accessory"' });
    return undefined;
  }
  return value as HairOcclusionMode;
}

function readCarryMode(value: unknown, path: string, issues: SlotValidationIssue[]): WeaponCarryMode | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !WEAPON_CARRY_MODES.includes(value as WeaponCarryMode)) {
    issues.push({ path, message: 'must be "float", "back", or "hand"' });
    return undefined;
  }
  return value as WeaponCarryMode;
}

function readAllOverride(
  value: unknown,
  path: string,
  issues: SlotValidationIssue[],
  allowHairFields: boolean,
): ItemAllOverride | undefined {
  if (value === undefined) return undefined;
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'must be an object' });
    return undefined;
  }
  const allowed = allowHairFields
    ? ['offset', 'anchor', 'rotationDeg', 'layer', 'scale', 'hairMode', 'hidesHairTop', 'carryMode']
    : ['offset', 'anchor', 'rotationDeg', 'layer', 'scale'];
  rejectUnknownKeys(value, allowed, path, issues);
  const out: ItemAllOverride = {};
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
  if (allowHairFields) {
    const hairMode = readHairMode(value.hairMode, `${path}.hairMode`, issues);
    if (hairMode !== undefined) out.hairMode = hairMode;
    if (Object.hasOwn(value, 'hidesHairTop')) {
      if (typeof value.hidesHairTop !== 'boolean') issues.push({ path: `${path}.hidesHairTop`, message: 'must be a boolean' });
      else out.hidesHairTop = value.hidesHairTop;
    }
    const carryMode = readCarryMode(value.carryMode, `${path}.carryMode`, issues);
    if (carryMode !== undefined) out.carryMode = carryMode;
  }
  return out;
}

function readFiniteNumber(source: Record<string, unknown>, key: string, path: string, issues: SlotValidationIssue[]): number | undefined {
  if (!Object.hasOwn(source, key)) {
    issues.push({ path: `${path}.${key}`, message: 'must be a finite number' });
    return undefined;
  }
  const value = source[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    issues.push({ path: `${path}.${key}`, message: 'must be a finite number' });
    return undefined;
  }
  return value;
}

function readVfxPoint(value: unknown, path: string, issues: SlotValidationIssue[]): { x: number; y: number } | undefined {
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'must be an object with finite x/y numbers' });
    return undefined;
  }
  rejectUnknownKeys(value, ['x', 'y'], path, issues);
  const x = readFiniteNumber(value, 'x', path, issues);
  const y = readFiniteNumber(value, 'y', path, issues);
  return x !== undefined && y !== undefined ? { x, y } : undefined;
}

function readVfxRef(value: unknown, path: string, issues: SlotValidationIssue[]): VfxRef | undefined {
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'must be an object' });
    return undefined;
  }
  rejectUnknownKeys(value, ['vfxId', 'layer', 'triggerFrame', 'endFrame', 'offset', 'anchor'], path, issues);
  const vfxId = typeof value.vfxId === 'string' && value.vfxId.length > 0 ? value.vfxId : undefined;
  if (vfxId === undefined) issues.push({ path: `${path}.vfxId`, message: 'must be a non-empty string' });
  const layer = value.layer === 'back' || value.layer === 'front' ? value.layer : undefined;
  if (layer === undefined) issues.push({ path: `${path}.layer`, message: 'must be "back" or "front"' });
  const triggerFrame = typeof value.triggerFrame === 'number' && Number.isInteger(value.triggerFrame) && value.triggerFrame >= 0
    ? value.triggerFrame
    : undefined;
  if (triggerFrame === undefined) issues.push({ path: `${path}.triggerFrame`, message: 'must be a non-negative integer' });
  let endFrame: number | undefined;
  if (value.endFrame !== undefined) {
    if (typeof value.endFrame !== 'number' || !Number.isInteger(value.endFrame) || value.endFrame < 0
      || (triggerFrame !== undefined && value.endFrame < triggerFrame)) {
      issues.push({ path: `${path}.endFrame`, message: 'must be an integer greater than or equal to triggerFrame' });
    } else {
      endFrame = value.endFrame;
    }
  }
  const offset = value.offset === undefined ? undefined : readVfxPoint(value.offset, `${path}.offset`, issues);
  let anchor: string | { x: number; y: number } | undefined;
  if (value.anchor !== undefined) {
    if (typeof value.anchor === 'string') {
      if (value.anchor.length > 0) {
        anchor = value.anchor;
      } else {
        issues.push({ path: `${path}.anchor`, message: 'must be a non-empty string or an object with finite x/y numbers' });
      }
    } else {
      anchor = readVfxPoint(value.anchor, `${path}.anchor`, issues);
    }
  }
  if (vfxId === undefined || layer === undefined || triggerFrame === undefined) return undefined;
  return {
    vfxId,
    layer,
    triggerFrame,
    ...(endFrame === undefined ? {} : { endFrame }),
    ...(offset === undefined ? {} : { offset }),
    ...(anchor === undefined ? {} : { anchor }),
  };
}

function readVfxOverrides(
  value: unknown,
  path: string,
  options: SlotValidationOptions,
  issues: SlotValidationIssue[],
): Record<string, VfxRef[]> | undefined {
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'must be an object keyed by action id' });
    return undefined;
  }
  const out: Record<string, VfxRef[]> = {};
  for (const [actionId, rawRefs] of Object.entries(value)) {
    const actionPath = `${path}.${actionId}`;
    if (Object.hasOwn(FORBIDDEN_KEYS, actionId) || !ACTION_ID_RE.test(actionId)) {
      issues.push({ path: actionPath, message: 'invalid action id' });
      continue;
    }
    if (options.actionIds !== undefined && !options.actionIds.includes(actionId)) {
      issues.push({ path: actionPath, message: 'unknown action id' });
      continue;
    }
    if (!Array.isArray(rawRefs)) {
      issues.push({ path: actionPath, message: 'must be an array of VFX refs' });
      continue;
    }
    const refs: VfxRef[] = [];
    rawRefs.forEach((rawRef, index) => {
      const ref = readVfxRef(rawRef, `${actionPath}.${index}`, issues);
      if (ref !== undefined) refs.push(ref);
    });
    out[actionId] = refs;
  }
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

function readOverride(
  value: unknown,
  path: string,
  options: SlotValidationOptions,
  issues: SlotValidationIssue[],
  allowHidesHairTop: boolean,
): ItemOverride | undefined {
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'must be an object' });
    return undefined;
  }
  rejectUnknownKeys(value, ['all', 'frames'], path, issues);
  const out: ItemOverride = {};
  const all = readAllOverride(value.all, `${path}.all`, issues, allowHidesHairTop);
  if (all !== undefined) out.all = all;
  if (value.frames !== undefined) {
    if (!isPlainObject(value.frames)) {
      issues.push({ path: `${path}.frames`, message: 'must be an object keyed by action id' });
    } else {
      const frames: Record<string, Record<string, FrameSlotOverride>> = {};
      for (const [actionId, actionFrames] of Object.entries(value.frames)) {
        const actionPath = `${path}.frames.${actionId}`;
        if (Object.hasOwn(FORBIDDEN_KEYS, actionId) || !ACTION_ID_RE.test(actionId)) {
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
  rejectUnknownKeys(raw, ['schemaVersion', 'slots', 'items', 'vfx'], '$', issues);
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
        const slot = readOverride(slotValue, `$.slots.${slotId}`, options, issues, false);
        if (slot !== undefined && (slot.all !== undefined || slot.frames !== undefined)) {
          slotsOut[slotId as RigSlotId] = slot;
        }
      }
    }
  }
  const itemsOut: Record<string, ItemOverride> = {};
  if (raw.items !== undefined) {
    if (!isPlainObject(raw.items)) {
      issues.push({ path: '$.items', message: 'must be an object keyed by item id' });
    } else {
      for (const [itemId, itemValue] of Object.entries(raw.items)) {
        const itemPath = `$.items.${itemId}`;
        if (Object.hasOwn(FORBIDDEN_KEYS, itemId) || !ITEM_ID_RE.test(itemId)) {
          issues.push({ path: itemPath, message: 'invalid item id' });
          continue;
        }
        if (options.itemIds !== undefined && !options.itemIds.includes(itemId)) {
          issues.push({ path: itemPath, message: 'unknown item id' });
          continue;
        }
        const item = readOverride(itemValue, itemPath, options, issues, true);
        if (item !== undefined && (item.all !== undefined || item.frames !== undefined)) {
          itemsOut[itemId] = item;
        }
      }
    }
  }
  const vfxOut = raw.vfx === undefined ? undefined : readVfxOverrides(raw.vfx, '$.vfx', options, issues);
  if (issues.length > 0) {
    throw Object.assign(new Error(`invalid slot overrides (${issues.length} issue${issues.length === 1 ? '' : 's'})`), { code: 'SLOTS_INVALID', issues });
  }
  return {
    schemaVersion: SLOT_OVERRIDES_SCHEMA,
    slots: slotsOut,
    ...(Object.keys(itemsOut).length > 0 ? { items: itemsOut } : {}),
    ...(vfxOut !== undefined && Object.keys(vfxOut).length > 0 ? { vfx: vfxOut } : {}),
  };
}

/** Attaches validated overrides to a rig bundle without mutating the input. */
export function applySlotOverrides<T extends { slotOverrides?: SlotOverrides }>(
  bundle: T,
  overrides: SlotOverrides | unknown,
  options: SlotValidationOptions = {},
): T {
  return { ...bundle, slotOverrides: validateSlotOverrides(overrides, options) };
}

export interface GearSlotGeometry {
  offset: { x: number; y: number };
  anchor: { x: number; y: number };
  rotateWithSocket: boolean;
  defaultAxisDeg: number;
  scale?: number;
  hairMode?: HairOcclusionMode;
  hidesHairTop?: boolean;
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
  hairMode: HairOcclusionMode;
}

/** Resolves slot-base + per-item all-frame/per-frame overrides for one socketed gear attachment. */
export function resolveGearSlot(
  overrides: SlotOverrides | undefined,
  slotId: Exclude<RigSlotId, 'hair_top'>,
  gear: GearSlotGeometry,
  socket: GearSlotSocket,
  actionId: string,
  frameIndex: number,
  itemId?: string,
): ResolvedGearTransform {
  const slot = overrides?.slots[slotId];
  const slotAll = slot?.all;
  const slotFrame = slot?.frames?.[actionId]?.[String(frameIndex)];
  const item = itemId === undefined ? undefined : overrides?.items?.[itemId];
  const itemAll = item?.all;
  const itemFrame = item?.frames?.[actionId]?.[String(frameIndex)];
  const dx = (slotFrame?.dx ?? 0) + (itemFrame?.dx ?? 0);
  const dy = (slotFrame?.dy ?? 0) + (itemFrame?.dy ?? 0);
  const offsetX = gear.offset.x + (itemAll?.offset?.x ?? 0) + (slotAll?.offset?.x ?? 0) + dx;
  const offsetY = gear.offset.y + (itemAll?.offset?.y ?? 0) + (slotAll?.offset?.y ?? 0) + dy;
  const anchorX = itemAll?.anchor?.x ?? slotAll?.anchor?.x ?? gear.anchor.x;
  const anchorY = itemAll?.anchor?.y ?? slotAll?.anchor?.y ?? gear.anchor.y;
  const rotatesWithForearm = slotId !== 'weapon_float' && gear.rotateWithSocket;
  const baseRotation = rotatesWithForearm ? socket.angleDeg - gear.defaultAxisDeg : 0;
  const rotationDeg = baseRotation + (itemAll?.rotationDeg ?? 0) + (slotAll?.rotationDeg ?? 0) + (slotFrame?.angleDeg ?? 0) + (itemFrame?.angleDeg ?? 0);
  const layer = itemFrame?.layer ?? slotFrame?.layer ?? itemAll?.layer ?? slotAll?.layer ?? socket.layer;
  const scale = (gear.scale ?? 1) * (itemAll?.scale ?? 1) * (slotAll?.scale ?? 1);
  const gearMode = gear.hairMode
    ?? (gear.hidesHairTop === true ? 'hat' : gear.hidesHairTop === false ? 'accessory' : undefined);
  const legacyItemMode = itemAll?.hidesHairTop === undefined
    ? undefined
    : itemAll.hidesHairTop ? 'hat' : 'accessory';
  const hairMode = itemAll?.hairMode ?? legacyItemMode ?? gearMode ?? 'accessory';
  return { dx, dy, offsetX, offsetY, anchorX, anchorY, rotationDeg, layer, scale, hairMode };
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

export function defaultWeaponCarry(actionSocket: ActionWeaponSocket | undefined): WeaponCarryMode {
  return actionSocket === 'hand_R' ? 'hand' : 'float';
}

/** Resolves per-item carry override, falling back to the action's weaponSocket. */
export function resolveWeaponCarry(
  overrides: SlotOverrides | undefined,
  itemId: string | undefined,
  actionSocket: ActionWeaponSocket | undefined,
): WeaponCarryMode {
  return (itemId === undefined ? undefined : overrides?.items?.[itemId]?.all?.carryMode) ?? defaultWeaponCarry(actionSocket);
}

export function weaponSocketForCarry(mode: WeaponCarryMode): SocketId {
  return mode === 'hand' ? 'hand_R' : mode === 'back' ? 'back' : 'weapon_float';
}

export function weaponSlotForCarry(mode: WeaponCarryMode): RigSlotId {
  return mode === 'hand' ? 'weapon' : 'weapon_float';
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
