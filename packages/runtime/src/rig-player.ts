/**
 * Zero-DOM, zero-dependency deterministic NB3-Rig player.
 *
 * Resolves actions, directions (mirror tables), outfits, hair layers,
 * socket-mounted gear and `pxs-slot-overrides/1` calibration, then composes
 * cell frames through `rig-compositor.ts`.
 */

import {
  composeRigFrame,
  renderIndexedLayer,
  renderIndexedSprite,
  sliceCellFrame,
  DEFAULT_Z_ORDER,
  type Attachment,
  type GearSprite,
  type HairLayerSprites,
  type HairTopTransform,
  type RgbaSprite,
} from './rig-compositor.ts';
import {
  evaluateActionAvailability,
  gearWeaponClass,
  inferActionTaxonomy,
  resolveActionId,
  type ActionCategory,
  type ActionIntent,
  type PlayIntentOptions,
  type WeaponClass,
} from './action-taxonomy.ts';
import type {
  ActionWeaponSocket,
  BundleSlotSchema,
  EquipmentSlotId,
  EquipmentSlotLoadout,
  EquipmentSlotSpec,
  FrameSlotOverride,
  HairOcclusionMode,
  ItemAllOverride,
  ItemOverride,
  PaletteLutSet,
  PalettePresetName,
  ResolvedActionDirection,
  ResolvedGearTransform,
  ResolvedHairTopTransform,
  RigCharacterBundle,
  RigDirection,
  RigDirectionTable,
  RigRenderState,
  RigSlotId,
  Rgb,
  SerializedAction,
  SerializedActionDirection,
  SerializedActionSingle,
  SerializedGear,
  SerializedIndexedLayer,
  SerializedIndexedSprite,
  SlotOverride,
  SlotOverrides,
  SlotPoint,
  SocketId,
  SocketLayer,
  SocketPose,
  WeaponCarryMode,
} from './rig-types.ts';
import type { VfxBank, VfxRef } from './vfx-types.ts';

export interface RigPlayerOptions {
  action?: string;
  direction?: string;
  outfit?: string | null;
  loadout?: EquipmentSlotLoadout;
  weapon?: string | null;
  hat?: string | null;
  palette?: string;
  hairMode?: HairOcclusionMode | null;
  carryMode?: WeaponCarryMode | null;
  unifiedOutline?: boolean;
  vfxBank?: VfxBank;
  showVfx?: boolean;
  speed?: number;
  slotOverrides?: SlotOverrides;
}

export interface ActionAvailability {
  available: boolean;
  matchedBySlots: EquipmentSlotId[];
  missingReason?: string;
}

export interface RigPlayer {
  play(actionId: string): void;
  playIntent(intent: ActionIntent, opts?: PlayIntentOptions): void;
  setDirection(direction: string): RigPlayer;
  setOutfit(outfitId: string | null): RigPlayer;
  setSlot(slotId: EquipmentSlotId, itemId: string | null): RigPlayer;
  setLoadout(loadout: EquipmentSlotLoadout): RigPlayer;
  getSlots(): EquipmentSlotLoadout;
  setMainHand(id: string | null): RigPlayer;
  setOffHand(id: string | null): RigPlayer;
  setFloatWeapon(id: string | null): RigPlayer;
  setBack(id: string | null): RigPlayer;
  setWeapon(weaponId: string | null): RigPlayer;
  setHat(hatId: string | null): RigPlayer;
  setPalette(preset: string): RigPlayer;
  setHairMode(mode: HairOcclusionMode | null): RigPlayer;
  setCarryMode(mode: WeaponCarryMode | null): RigPlayer;
  setUnifiedOutline(on: boolean): RigPlayer;
  setVfxBank(bank: VfxBank | undefined): RigPlayer;
  setShowVfx(on: boolean): RigPlayer;
  setSpeed(speed: number): RigPlayer;
  getState(): RigRenderState;
  getSchema(): BundleSlotSchema;
  getDirections(): readonly RigDirection[];
  getPalettes(): readonly PalettePresetName[];
  getAvailableActions(): Record<string, ActionAvailability>;
  step(dtMs: number): RigRenderState;
  renderFrame(): RgbaSprite;
}

const PROFILE_DIRECTIONS: Readonly<Record<string, RigDirectionTable>> = {
  side_chibi_64: {
    codes: ['R', 'L'],
    canonical: ['R'],
    mirror: [{ from: 'R', to: 'L', flipX: true }],
  },
  cozy_48: {
    codes: ['S', 'E', 'N', 'W'],
    canonical: ['S', 'E', 'N'],
    mirror: [{ from: 'E', to: 'W', flipX: true }],
  },
  cozy_48_iso8: {
    codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'],
    canonical: ['S', 'SE', 'E', 'NE', 'N'],
    mirror: [
      { from: 'SE', to: 'SW', flipX: true },
      { from: 'E', to: 'W', flipX: true },
      { from: 'NE', to: 'NW', flipX: true },
    ],
  },
  studio_64: {
    codes: ['S', 'E', 'N', 'W'],
    canonical: ['S', 'E', 'N'],
    mirror: [{ from: 'E', to: 'W', flipX: true }],
  },
  studio_64_iso8: {
    codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'],
    canonical: ['S', 'SE', 'E', 'NE', 'N'],
    mirror: [
      { from: 'SE', to: 'SW', flipX: true },
      { from: 'E', to: 'W', flipX: true },
      { from: 'NE', to: 'NW', flipX: true },
    ],
  },
  chibi_32: {
    codes: ['S', 'E', 'N', 'W'],
    canonical: ['S', 'E', 'N'],
    mirror: [{ from: 'E', to: 'W', flipX: true }],
  },
  chibi_32_iso8: {
    codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'],
    canonical: ['S', 'SE', 'E', 'NE', 'N'],
    mirror: [
      { from: 'SE', to: 'SW', flipX: true },
      { from: 'E', to: 'W', flipX: true },
      { from: 'NE', to: 'NW', flipX: true },
    ],
  },
  heroic_128: {
    codes: ['S', 'E', 'N', 'W'],
    canonical: ['S', 'E', 'N'],
    mirror: [{ from: 'E', to: 'W', flipX: true }],
  },
  heroic_128_iso8: {
    codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'],
    canonical: ['S', 'SE', 'E', 'NE', 'N'],
    mirror: [
      { from: 'SE', to: 'SW', flipX: true },
      { from: 'E', to: 'W', flipX: true },
      { from: 'NE', to: 'NW', flipX: true },
    ],
  },
  heroic_256: {
    codes: ['S', 'E', 'N', 'W'],
    canonical: ['S', 'E', 'N'],
    mirror: [{ from: 'E', to: 'W', flipX: true }],
  },
  heroic_256_iso8: {
    codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'],
    canonical: ['S', 'SE', 'E', 'NE', 'N'],
    mirror: [
      { from: 'SE', to: 'SW', flipX: true },
      { from: 'E', to: 'W', flipX: true },
      { from: 'NE', to: 'NW', flipX: true },
    ],
  },
  quad_pet_64: {
    codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'],
    canonical: ['S', 'SE', 'E', 'NE', 'N'],
    mirror: [
      { from: 'SE', to: 'SW', flipX: true },
      { from: 'E', to: 'W', flipX: true },
      { from: 'NE', to: 'NW', flipX: true },
    ],
  },
};

const RIG_SLOT_IDS: readonly RigSlotId[] = ['weapon', 'weapon_float', 'headgear', 'hair_top', 'hand_R', 'hand_L', 'back'];
const LEGACY_SLOT_SCHEMA: BundleSlotSchema = {
  sockets: ['hand_R', 'hand_L', 'weapon_float', 'back', 'head_top'],
  equipmentSlots: [
    { id: 'hand_R', label: 'Main Hand', socket: 'hand_R', kind: 'weapon', acceptsGrip: ['1h', '2h'], defaultLayer: 'front' },
    { id: 'hand_L', label: 'Off Hand', socket: 'hand_L', kind: 'weapon', acceptsGrip: ['1h', 'offhand'], reservedByTwoHand: true, defaultLayer: 'back' },
    { id: 'weapon_float', label: 'Float Weapon', socket: 'weapon_float', kind: 'weapon', acceptsGrip: ['float'], defaultLayer: 'back' },
    { id: 'headgear', label: 'Headgear', socket: 'head_top', kind: 'hat', defaultLayer: 'front' },
    { id: 'back', label: 'Back', socket: 'back', kind: 'back', defaultLayer: 'back' },
  ],
  primaryWeaponSlot: 'hand_R',
  supportsSwappableHead: false,
};

/**
 * Returns the serialized slot schema or the deterministic legacy humanoid fallback for every
 * pre-schema bundle. The humanoid fallback is intentional for shipped quads too until Gate 2B
 * recompiles them with an explicit schema.
 */
export function resolveSlotSchema(bundle: Pick<RigCharacterBundle, 'slotSchema'>): BundleSlotSchema {
  return bundle.slotSchema ?? LEGACY_SLOT_SCHEMA;
}
const HAIR_OCCLUSION_MODES: readonly HairOcclusionMode[] = ['helmet', 'hat', 'accessory'];
const WEAPON_CARRY_MODES: readonly WeaponCarryMode[] = ['float', 'back', 'hand'];
const PALETTE_PRESETS: readonly PalettePresetName[] = ['original', 'ember', 'frost', 'forest'];
const SLOT_OVERRIDES_SCHEMA = 'pxs-slot-overrides/1' as const;
const MAX_COORD = 128;
const MAX_ANGLE = 360;
const MIN_SCALE = 0.25;
const MAX_SCALE = 4;
const ACTION_ID_RE = /^[a-zA-Z0-9_-]{1,32}$/;
const ITEM_ID_RE = /^[a-zA-Z0-9_-]{1,32}$/;
const FRAME_KEY_RE = /^(?:0|[1-9][0-9]?)$/;
const FORBIDDEN_KEYS: Record<string, boolean> = { ['__proto__']: true, constructor: true, prototype: true };
const ACTION_CATEGORIES: Readonly<Record<string, true>> = {
  locomotion: true,
  combat: true,
  defense: true,
  reaction: true,
  social: true,
} satisfies Readonly<Record<ActionCategory, true>>;
const CANONICAL_INTENTS: Readonly<Record<string, true>> = {
  attack: true,
  attack_heavy: true,
  cast: true,
  guard: true,
  parry_recoil: true,
  hit: true,
  death: true,
  idle: true,
  walk: true,
  run: true,
  jump: true,
} satisfies Readonly<Record<Exclude<ActionIntent, ActionCategory>, true>>;
const RENDER_SLOT_ORDER: readonly EquipmentSlotId[] = ['hand_R', 'hand_L', 'weapon_float', 'back', 'headgear', 'neck', 'mouth'];

interface SlotValidationIssue {
  path: string;
  message: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSlotLayer(value: unknown): value is SocketLayer {
  return value === 'back' || value === 'front';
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
  if (!isSlotLayer(value)) {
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
  actionIds: readonly string[] | undefined,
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
    if (actionIds !== undefined && !actionIds.includes(actionId)) {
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

/** Strictly validates `pxs-slot-overrides/1`; throws an Error with `code='SLOTS_INVALID'` and `issues`. */
function validateSlotOverrides(raw: unknown, actionIds?: readonly string[]): SlotOverrides {
  const issues: SlotValidationIssue[] = [];
  const invalid = (message: string): Error => Object.assign(new Error(message), { code: 'SLOTS_INVALID', issues });
  if (!isPlainObject(raw)) {
    issues.push({ path: '$', message: 'must be an object' });
    throw invalid('slot overrides must be a JSON object');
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
        const slot = readOverride(slotValue, `$.slots.${slotId}`, issues, false);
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
        const item = readOverride(itemValue, itemPath, issues, true);
        if (item !== undefined && (item.all !== undefined || item.frames !== undefined)) {
          itemsOut[itemId] = item;
        }
      }
    }
  }
  const vfxOut = raw.vfx === undefined ? undefined : readVfxOverrides(raw.vfx, '$.vfx', actionIds, issues);
  if (issues.length > 0) {
    throw invalid(`invalid slot overrides (${issues.length} issue${issues.length === 1 ? '' : 's'})`);
  }
  return {
    schemaVersion: SLOT_OVERRIDES_SCHEMA,
    slots: slotsOut,
    ...(Object.keys(itemsOut).length > 0 ? { items: itemsOut } : {}),
    ...(vfxOut !== undefined && Object.keys(vfxOut).length > 0 ? { vfx: vfxOut } : {}),
  };
}

function legacyDirectionView(action: SerializedActionSingle): SerializedActionDirection {
  return {
    strip: action.strip,
    ...(action.hairLayers === undefined ? {} : { hairLayers: action.hairLayers }),
    ...(action.outfits === undefined ? {} : { outfits: action.outfits }),
    sockets: action.sockets,
    ...(action.zOrder === undefined ? {} : { zOrder: action.zOrder }),
  };
}

function resolveActionDirection(
  action: SerializedAction,
  profileId: string,
  directions: RigDirectionTable,
  direction: string,
): ResolvedActionDirection {
  if (!directions.codes.includes(direction)) {
    throw new Error(`unknown direction "${direction}" for profile "${profileId}" (expected ${directions.codes.join('/')})`);
  }
  const mirror = directions.mirror.find((entry) => entry.to === direction);
  if (action.directions !== undefined) {
    if (Object.hasOwn(action.directions, direction)) {
      return { key: direction, mirrored: false, view: action.directions[direction]! };
    }
    if (mirror && Object.hasOwn(action.directions, mirror.from)) {
      return { key: mirror.from, mirrored: mirror.flipX, view: action.directions[mirror.from]! };
    }
    throw new Error(`action "${action.id}" has no direction "${direction}" (available: ${Object.keys(action.directions).join('/')})`);
  }
  const canonical = directions.canonical[0];
  if (direction === canonical) {
    return { key: direction, mirrored: false, view: legacyDirectionView(action) };
  }
  if (mirror && mirror.from === canonical) {
    return { key: canonical ?? direction, mirrored: mirror.flipX, view: legacyDirectionView(action) };
  }
  throw new Error(`action "${action.id}" is single-direction and cannot resolve "${direction}"`);
}

function defaultWeaponCarry(actionSocket: ActionWeaponSocket | undefined): WeaponCarryMode {
  return actionSocket === 'hand_R' ? 'hand' : 'float';
}

function resolveGearSlot(
  overrides: SlotOverrides | undefined,
  slotId: Exclude<RigSlotId, 'hair_top'> | undefined,
  gear: SerializedGear,
  socket: SocketPose,
  actionId: string,
  frameIndex: number,
): ResolvedGearTransform {
  const slot = slotId === undefined ? undefined : overrides?.slots[slotId];
  const slotAll = slot?.all;
  const slotFrame = slot?.frames?.[actionId]?.[String(frameIndex)];
  const item = overrides?.items?.[gear.id];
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
  const scale = (itemAll?.scale ?? 1) * (slotAll?.scale ?? 1);
  const gearMode = gear.hairMode
    ?? (gear.hidesHairTop === true ? 'hat' : gear.hidesHairTop === false ? 'accessory' : undefined);
  const legacyItemMode = itemAll?.hidesHairTop === undefined
    ? undefined
    : itemAll.hidesHairTop ? 'hat' : 'accessory';
  const hairMode = itemAll?.hairMode ?? legacyItemMode ?? gearMode ?? 'accessory';
  return { dx, dy, offsetX, offsetY, anchorX, anchorY, rotationDeg, layer, scale, hairMode };
}

function resolveHairTopSlot(
  overrides: SlotOverrides | undefined,
  actionId: string,
  frameIndex: number,
): ResolvedHairTopTransform {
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

export function createRigPlayer(bundle: RigCharacterBundle, options?: RigPlayerOptions): RigPlayer {
  const directions = PROFILE_DIRECTIONS[bundle.profile];
  if (!directions) {
    throw new Error(`unsupported rig profile: "${bundle.profile}"`);
  }
  const actionIds = Object.keys(bundle.actions);
  const defaultAction = Object.hasOwn(bundle.actions, 'idle') ? 'idle' : actionIds[0];
  if (defaultAction === undefined) {
    throw new Error(`rig bundle "${bundle.id}" has no actions`);
  }
  const rawOverrides = options?.slotOverrides ?? bundle.slotOverrides;
  const overrides = rawOverrides === undefined ? undefined : validateSlotOverrides(rawOverrides, actionIds);
  const slotSchema = resolveSlotSchema(bundle);
  const slotSpecs = new Map<EquipmentSlotId, EquipmentSlotSpec>(
    slotSchema.equipmentSlots.map((spec) => [spec.id, spec]),
  );
  const slots: EquipmentSlotLoadout = {};
  for (const spec of slotSchema.equipmentSlots) slots[spec.id] = null;

  let actionId = defaultAction;
  let direction = directions.canonical[0] ?? directions.codes[0]!;
  let outfitId: string | null = bundle.defaultOutfit ?? null;
  let legacyCarryItemId: string | null = null;
  let palette = 'original';
  let hairModeOverride: HairOcclusionMode | null = null;
  let carryModeOverride: WeaponCarryMode | null = null;
  let unifiedOutline = false;
  let vfxBank = bundle.vfxBank;
  let showVfx = bundle.showVfx ?? true;
  let speed = 1;
  let elapsedMs = 0;
  let finished = false;

  // Layer sprites are immutable per bundle/preset; composed frames stay fresh each call.
  const spriteCache = new WeakMap<object, Map<string, RgbaSprite>>();
  const layerCache = new WeakMap<object, Map<string, RgbaSprite>>();
  const cached = (cache: WeakMap<object, Map<string, RgbaSprite>>, key: object, preset: string, render: () => RgbaSprite): RgbaSprite => {
    let byPreset = cache.get(key);
    if (!byPreset) {
      byPreset = new Map();
      cache.set(key, byPreset);
    }
    let sprite = byPreset.get(preset);
    if (!sprite) {
      sprite = render();
      byPreset.set(preset, sprite);
    }
    return sprite;
  };
  const renderSpriteCached = (sprite: SerializedIndexedSprite): RgbaSprite => cached(
    spriteCache, sprite, palette, () => renderIndexedSprite(sprite, palette),
  );
  const renderLayerCached = (layer: SerializedIndexedLayer, set: { palette: readonly Rgb[]; luts: PaletteLutSet }): RgbaSprite => cached(
    layerCache, layer, palette, () => renderIndexedLayer(layer, set, palette),
  );

  const resolveView = (): { action: SerializedAction; resolved: ResolvedActionDirection; frameCount: number } => {
    const action = bundle.actions[actionId];
    if (!action) throw new Error(`Unknown action: ${actionId}`);
    if (!Number.isFinite(action.frameDurationMs) || action.frameDurationMs <= 0) {
      throw new Error(`action "${actionId}" has invalid frameDurationMs ${String(action.frameDurationMs)}`);
    }
    const resolved = resolveActionDirection(action, bundle.profile, directions, direction);
    const frameCount = resolved.view.sockets.length;
    if (frameCount <= 0) {
      throw new Error(`action "${actionId}" direction "${direction}" has no frames`);
    }
    return { action, resolved, frameCount };
  };

  const frameIndexFor = (elapsed: number, durationMs: number, frameCount: number, loop: boolean): number => {
    const index = Math.floor(elapsed / durationMs);
    return loop ? index % frameCount : Math.min(frameCount - 1, index);
  };

  function play(nextActionId: string): void {
    const resolvedActionId = resolveActionId(bundle, nextActionId);
    if (resolvedActionId === null) {
      throw new Error(`Unknown action: ${nextActionId}`);
    }
    if (actionId === resolvedActionId && !finished) return;
    actionId = resolvedActionId;
    elapsedMs = 0;
    finished = false;
  }

  const findGear = (itemId: string): SerializedGear | undefined => {
    if (Object.hasOwn(bundle.weapons, itemId)) return bundle.weapons[itemId];
    if (Object.hasOwn(bundle.hats, itemId)) return bundle.hats[itemId];
    return undefined;
  };

  function equippedWeaponClass(): WeaponClass {
    for (const slotId of ['hand_R', 'hand_L', 'weapon_float'] as const) {
      if (!slotSpecs.has(slotId)) continue;
      const itemId = slots[slotId] ?? null;
      if (itemId === null) continue;
      const gear = findGear(itemId);
      if (gear !== undefined) return gearWeaponClass(gear);
    }
    return 'any';
  }

  function playIntent(intent: ActionIntent, opts?: PlayIntentOptions): void {
    const categoryIntent = ACTION_CATEGORIES[intent] === true;
    if (!categoryIntent && CANONICAL_INTENTS[intent] !== true) {
      throw new Error(`Unknown intent: ${intent}`);
    }
    if (opts?.actionId !== undefined) {
      play(opts.actionId);
      return;
    }

    const availability = evaluateActionAvailability(bundle, slots);
    const unlockedIds = new Set(availability.unlocked.map((entry) => entry.id));
    const candidates: { id: string; weaponClass: WeaponClass }[] = [];
    for (const [id, action] of Object.entries(bundle.actions)) {
      const taxonomy = inferActionTaxonomy(id, action.taxonomy);
      const matches = categoryIntent
        ? taxonomy.category === intent
        : intent === 'attack'
          ? taxonomy.category === 'combat' && taxonomy.canonicalId !== 'cast'
          : taxonomy.canonicalId === intent;
      if (!matches) continue;
      if (opts?.socialGroup !== undefined && taxonomy.socialGroup !== opts.socialGroup) continue;
      if (opts?.styleVariant !== undefined && taxonomy.styleVariant !== opts.styleVariant) continue;
      candidates.push({ id, weaponClass: taxonomy.weaponClass });
    }
    if (candidates.length === 0) {
      throw new Error(`Unknown intent: ${intent}`);
    }

    const unlockedCandidates = candidates.filter((candidate) => unlockedIds.has(candidate.id));
    const pool = unlockedCandidates.length > 0 ? unlockedCandidates : candidates;
    let selected = pool[0]!;
    if (intent === 'attack' || intent === 'combat' || intent === 'attack_heavy' || intent === 'cast') {
      const weaponClass = equippedWeaponClass();
      selected = pool.find((candidate) => candidate.weaponClass === weaponClass)
        ?? pool.find((candidate) => candidate.weaponClass === 'any')
        ?? selected;
    }
    play(selected.id);
  }

  function setDirection(nextDirection: string): RigPlayer {
    if (!directions.codes.includes(nextDirection)) {
      throw new Error(`unknown direction "${nextDirection}" for profile "${bundle.profile}" (expected ${directions.codes.join('/')})`);
    }
    direction = nextDirection;
    return player;
  }

  function setOutfit(id: string | null): RigPlayer {
    outfitId = id;
    return player;
  }

  const isTwoHanded = (itemId: string): boolean => findGear(itemId)?.grip === '2h';

  function assertCompatibleSlot(slotId: EquipmentSlotId, itemId: string | null): void {
    if (itemId === null) return;
    const gear = findGear(itemId);
    if (gear?.compatibleSlots !== undefined && !gear.compatibleSlots.includes(slotId)) {
      throw new Error(`item "${itemId}" is not compatible with slot "${slotId}" (allowed: ${gear.compatibleSlots.join('/')})`);
    }
  }

  function assertNoDuplicateNonDualItems(candidateSlots: EquipmentSlotLoadout): void {
    const slotsByItem = new Map<string, EquipmentSlotId[]>();
    for (const [slotId, itemId] of Object.entries(candidateSlots) as [EquipmentSlotId, string | null | undefined][]) {
      if (itemId === null || itemId === undefined) continue;
      const list = slotsByItem.get(itemId);
      if (list === undefined) slotsByItem.set(itemId, [slotId]);
      else list.push(slotId);
    }
    for (const [itemId, matchingSlots] of slotsByItem) {
      if (matchingSlots.length < 2) continue;
      const gear = findGear(itemId);
      if (gear === undefined || gearWeaponClass(gear) !== 'dual') {
        throw new Error(`item "${itemId}" cannot be equipped simultaneously in multiple slots (${matchingSlots.join(', ')})`);
      }
    }
  }

  function applySlotAssignment(candidate: EquipmentSlotLoadout, slotId: EquipmentSlotId, itemId: string | null): void {
    if (!slotSpecs.has(slotId)) {
      throw new Error(`unsupported equipment slot "${slotId}" for profile "${bundle.profile}"`);
    }
    assertCompatibleSlot(slotId, itemId);
    candidate[slotId] = itemId;
    if (slotId === 'hand_R' && itemId !== null && isTwoHanded(itemId)) {
      for (const spec of slotSchema.equipmentSlots) {
        if (spec.reservedByTwoHand === true && spec.id !== slotId) candidate[spec.id] = null;
      }
    }
    if (slotId === 'hand_L' && itemId !== null && slotSpecs.has('hand_R')) {
      const mainId = candidate.hand_R ?? null;
      if (isTwoHanded(itemId) || (mainId !== null && isTwoHanded(mainId))) candidate.hand_R = null;
    }
    assertNoDuplicateNonDualItems(candidate);
  }

  function setSlot(slotId: EquipmentSlotId, itemId: string | null): RigPlayer {
    const candidate: EquipmentSlotLoadout = { ...slots };
    applySlotAssignment(candidate, slotId, itemId);
    Object.assign(slots, candidate);
    if (slotId === 'hand_R') legacyCarryItemId = null;
    if (slotId === 'hand_L' && itemId !== null && isTwoHanded(itemId)) legacyCarryItemId = null;
    return player;
  }

  function setLoadout(loadout: EquipmentSlotLoadout): RigPlayer {
    const entries = Object.entries(loadout) as [EquipmentSlotId, string | null | undefined][];
    for (const [slotId] of entries) {
      if (!slotSpecs.has(slotId)) {
        throw new Error(`unsupported equipment slot "${slotId}" for profile "${bundle.profile}"`);
      }
    }
    for (const [slotId, itemId] of entries) {
      assertCompatibleSlot(slotId, itemId ?? null);
    }
    const candidate: EquipmentSlotLoadout = { ...slots };
    let nextLegacyCarryItemId = legacyCarryItemId;
    for (const [slotId, itemId] of entries) {
      if (slotId === 'hand_R' || slotId === 'hand_L') continue;
      candidate[slotId] = itemId ?? null;
    }
    for (const slotId of ['hand_R', 'hand_L'] as const) {
      if (Object.hasOwn(loadout, slotId)) candidate[slotId] = loadout[slotId] ?? null;
    }
    if (Object.hasOwn(loadout, 'hand_R')) nextLegacyCarryItemId = null;
    if (Object.hasOwn(loadout, 'hand_L')) {
      const offId = candidate.hand_L ?? null;
      if (offId !== null && isTwoHanded(offId)) nextLegacyCarryItemId = null;
    }
    const mainId = candidate.hand_R ?? null;
    if (mainId !== null && isTwoHanded(mainId)) {
      for (const spec of slotSchema.equipmentSlots) {
        if (spec.reservedByTwoHand === true && spec.id !== 'hand_R') candidate[spec.id] = null;
      }
      nextLegacyCarryItemId = null;
    } else {
      const offId = candidate.hand_L ?? null;
      if (offId !== null && isTwoHanded(offId)) {
        candidate.hand_R = null;
        nextLegacyCarryItemId = null;
      }
    }
    assertNoDuplicateNonDualItems(candidate);
    Object.assign(slots, candidate);
    legacyCarryItemId = nextLegacyCarryItemId;
    return player;
  }

  function getSlots(): EquipmentSlotLoadout {
    return { ...slots };
  }

  function setMainHand(id: string | null): RigPlayer {
    return setSlot('hand_R', id);
  }

  function setOffHand(id: string | null): RigPlayer {
    return setSlot('hand_L', id);
  }

  function setFloatWeapon(id: string | null): RigPlayer {
    return setSlot('weapon_float', id);
  }

  function setBack(id: string | null): RigPlayer {
    return setSlot('back', id);
  }

  function setWeapon(id: string | null): RigPlayer {
    const primarySlot = slotSchema.primaryWeaponSlot ?? (slotSpecs.has('hand_R') ? 'hand_R' : 'weapon_float');
    const candidate: EquipmentSlotLoadout = { ...slots };
    applySlotAssignment(candidate, primarySlot, id);
    Object.assign(slots, candidate);
    legacyCarryItemId = primarySlot === 'hand_R' && id !== null ? id : null;
    return player;
  }

  function setHat(id: string | null): RigPlayer {
    const candidate: EquipmentSlotLoadout = { ...slots };
    applySlotAssignment(candidate, 'headgear', id);
    Object.assign(slots, candidate);
    return player;
  }

  function setPalette(preset: string): RigPlayer {
    palette = preset;
    return player;
  }

  function setHairMode(mode: HairOcclusionMode | null): RigPlayer {
    hairModeOverride = mode;
    return player;
  }

  function setCarryMode(mode: WeaponCarryMode | null): RigPlayer {
    carryModeOverride = mode;
    return player;
  }

  function setUnifiedOutline(on: boolean): RigPlayer {
    unifiedOutline = on;
    return player;
  }

  function setVfxBank(bank: VfxBank | undefined): RigPlayer {
    vfxBank = bank;
    return player;
  }

  function setShowVfx(on: boolean): RigPlayer {
    showVfx = on;
    return player;
  }

  function setSpeed(nextSpeed: number): RigPlayer {
    if (typeof nextSpeed !== 'number' || !Number.isFinite(nextSpeed) || nextSpeed <= 0) {
      throw new RangeError(`speed must be a positive finite number (got ${String(nextSpeed)})`);
    }
    speed = nextSpeed;
    return player;
  }

  function currentState(): RigRenderState {
    const { action, frameCount } = resolveView();
    const frameIndex = frameIndexFor(elapsedMs, action.frameDurationMs, frameCount, action.loop);
    return {
      actionId,
      direction,
      frameIndex,
      frameCount,
      elapsedMs,
      finished: !action.loop && elapsedMs >= frameCount * action.frameDurationMs,
    };
  }

  function getState(): RigRenderState {
    return currentState();
  }

  function getSchema(): BundleSlotSchema {
    return slotSchema;
  }

  function getDirections(): readonly RigDirection[] {
    return [...directions.codes];
  }

  function getPalettes(): readonly PalettePresetName[] {
    return [...PALETTE_PRESETS];
  }

  function getAvailableActions(): Record<string, ActionAvailability> {
    const availability = evaluateActionAvailability(bundle, slots);
    const result: Record<string, ActionAvailability> = {};
    for (const entry of availability.unlocked) {
      result[entry.id] = { available: true, matchedBySlots: entry.matchedBySlots };
    }
    for (const entry of availability.locked) {
      result[entry.id] = { available: false, matchedBySlots: [], missingReason: entry.missingReason };
    }
    return result;
  }

  function step(dtMs: number): RigRenderState {
    const delta = Number.isFinite(dtMs) ? Math.max(0, dtMs) * speed : 0;
    elapsedMs += delta;
    const state = currentState();
    finished = state.finished;
    return state;
  }

  function renderFrame(): RgbaSprite {
    const { action, resolved, frameCount } = resolveView();
    const view = resolved.view;
    const frameIndex = frameIndexFor(elapsedMs, action.frameDurationMs, frameCount, action.loop);
    const frame = view.sockets[frameIndex];
    if (!frame) throw new Error(`action "${actionId}" direction "${direction}" missing frame ${frameIndex}`);
    const cell = bundle.cell;
    const baseCell = sliceCellFrame(renderSpriteCached(view.strip), cell, frameIndex);
    const sockets = frame.sockets;

    let outfit: RgbaSprite | undefined;
    const outfitSet = outfitId !== null && view.outfits !== undefined && Object.hasOwn(view.outfits, outfitId)
      ? view.outfits[outfitId]
      : undefined;
    const outfitFrame = outfitSet?.frames[frameIndex];
    if (outfitSet && outfitFrame) {
      outfit = renderLayerCached(outfitFrame, outfitSet);
    }
    const outfitInfo = outfitId !== null && bundle.outfits !== undefined && Object.hasOwn(bundle.outfits, outfitId)
      ? bundle.outfits[outfitId]
      : undefined;
    const isCompleteSkin = outfit !== undefined && outfitInfo?.composition === 'complete';
    const outfitCoverage = outfitInfo?.coverage ?? 'body';
    const headOcclude = outfitInfo?.headOcclude ?? (outfitCoverage === 'full_head' ? 'full' : 'none');
    const suppressHeadgear = outfitInfo?.suppressesHeadgear ?? (outfitCoverage === 'full_head');

    let hair: HairLayerSprites | undefined;
    if (!isCompleteSkin) {
      const hairSet = view.hairLayers;
      const hairFrame = hairSet?.frames?.[frameIndex] ?? hairSet?.frames?.find((entry) => entry.frame === frameIndex + 1);
      if (hairSet && hairFrame) {
        hair = {
          bangs: renderLayerCached(hairFrame.hair_bangs, hairSet),
          back: renderLayerCached(hairFrame.hair_back, hairSet),
          top: renderLayerCached(hairFrame.hair_top, hairSet),
        };
      }
    }

    const attachments: Attachment[] = [];
    let hatResolvedMode: HairOcclusionMode | null = null;
    const toAttachment = (gear: SerializedGear, socketId: SocketId, resolvedGear: ResolvedGearTransform, hairMode: HairOcclusionMode): Attachment => {
      const rendered = renderSpriteCached(gear.sprite);
      const gearSprite: GearSprite = {
        ...rendered,
        anchor: { x: resolvedGear.anchorX, y: resolvedGear.anchorY },
        mount: gear.mount,
        rotateWithSocket: gear.rotateWithSocket,
        defaultAxisDeg: gear.defaultAxisDeg,
        hairMode,
      };
      return {
        gear: gearSprite,
        socket: socketId,
        layer: resolvedGear.layer,
        offset: { x: resolvedGear.offsetX, y: resolvedGear.offsetY },
        rotationDeg: resolvedGear.rotationDeg,
        scale: resolvedGear.scale,
        hairMode,
      };
    };

    for (const slotId of RENDER_SLOT_ORDER) {
      const spec = slotSpecs.get(slotId);
      if (spec === undefined) continue;
      const itemId = slots[slotId] ?? null;
      if (itemId === null) continue;
      const gear = findGear(itemId);
      if (gear === undefined) continue;
      let socketId: SocketId = spec.socket;
      let overrideSlotId: Exclude<RigSlotId, 'hair_top'> | undefined = slotId === 'neck' || slotId === 'mouth' ? undefined : slotId;
      if (
        slotId === 'hand_R'
        && legacyCarryItemId !== null
        && itemId === legacyCarryItemId
        && slotSchema.primaryWeaponSlot === 'hand_R'
        && (slots.weapon_float ?? null) === null
      ) {
        const carry = carryModeOverride
          ?? overrides?.items?.[gear.id]?.all?.carryMode
          ?? defaultWeaponCarry(action.weaponSocket);
        socketId = carry === 'hand' ? 'hand_R' : carry === 'back' ? 'back' : 'weapon_float';
        overrideSlotId = carry === 'hand' ? 'weapon' : 'weapon_float';
      }
      const socket = sockets[socketId];
      if (!socket) continue;
      const resolvedGear = resolveGearSlot(overrides, overrideSlotId, gear, socket, actionId, frameIndex);
      if (spec.kind === 'hat') {
        if (suppressHeadgear) continue;
        hatResolvedMode = resolvedGear.hairMode;
        const effectiveHatMode = hairModeOverride ?? resolvedGear.hairMode;
        attachments.push(toAttachment(gear, socketId, resolvedGear, effectiveHatMode));
      } else {
        attachments.push(toAttachment(gear, socketId, resolvedGear, resolvedGear.hairMode));
      }
    }

    const effectiveHairMode = hairModeOverride ?? hatResolvedMode;
    const fullOcclusion = headOcclude === 'full';
    const hairTop = resolveHairTopSlot(overrides, actionId, frameIndex);
    const hairTopTransform: HairTopTransform = {
      dx: hairTop.dx,
      dy: hairTop.dy,
      anchor: hairTop.anchor,
      rotationDeg: hairTop.rotationDeg,
      layer: hairTop.layer,
      scale: hairTop.scale,
    };

    return composeRigFrame({
      base: baseCell,
      sockets,
      attachments,
      ...(outfit === undefined ? {} : { outfit }),
      ...(isCompleteSkin ? { completeSkin: true } : {}),
      ...(hair === undefined ? {} : { hair }),
      headOcclude,
      suppressHeadgear,
      hairVisibility: {
        bangs: !fullOcclusion,
        back: !fullOcclusion && effectiveHairMode !== 'helmet',
        top: !fullOcclusion && (effectiveHairMode === null || effectiveHairMode === 'accessory'),
      },
      ...(hair === undefined || !hairTop.active ? {} : { hairTop: hairTopTransform }),
      zOrder: view.zOrder ?? DEFAULT_Z_ORDER,
      unifiedOutline,
      flipX: resolved.mirrored,
      vfxBank,
      vfxRefs: (overrides?.vfx !== undefined && Object.hasOwn(overrides.vfx, actionId) ? overrides.vfx[actionId] : undefined)
        ?? action.taxonomy?.vfxRefs ?? [],
      actionId,
      frameIndex,
      direction,
      showVfx,
      palette,
    });
  }

  const player: RigPlayer = {
    play,
    playIntent,
    setDirection,
    setOutfit,
    setSlot,
    setLoadout,
    getSlots,
    setMainHand,
    setOffHand,
    setFloatWeapon,
    setBack,
    setWeapon,
    setHat,
    setPalette,
    setHairMode,
    setCarryMode,
    setUnifiedOutline,
    setVfxBank,
    setShowVfx,
    setSpeed,
    getState,
    getSchema,
    getDirections,
    getPalettes,
    getAvailableActions,
    step,
    renderFrame,
  };

  if (options !== undefined) {
    if (options.action !== undefined) play(options.action);
    if (options.direction !== undefined) setDirection(options.direction);
    if (options.outfit !== undefined) setOutfit(options.outfit);
    if (options.loadout !== undefined) setLoadout(options.loadout);
    if (options.weapon !== undefined) setWeapon(options.weapon);
    if (options.hat !== undefined) setHat(options.hat);
    if (options.palette !== undefined) setPalette(options.palette);
    if (options.hairMode !== undefined) setHairMode(options.hairMode);
    if (options.carryMode !== undefined) setCarryMode(options.carryMode);
    if (options.unifiedOutline !== undefined) setUnifiedOutline(options.unifiedOutline);
    if (options.vfxBank !== undefined) setVfxBank(options.vfxBank);
    if (options.showVfx !== undefined) setShowVfx(options.showVfx);
    if (options.speed !== undefined) setSpeed(options.speed);
  }
  return player;
}
