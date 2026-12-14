/**
 * PixelAlchemist legacy input to `CharacterBundle` adapter.
 *
 * Legacy implicit naming (`animationOverrides`, weapon-class attack fan-out and
 * guard/parry expansion) becomes explicit routing entries and log lines here;
 * legacy `hidesHair` and `attackOnly` become core `hidesSlots` and `visibility`.
 */

import { SCHEMA_VERSION } from '@pxs-gen/protocol';
import type {
  ActionSpec,
  CharacterBundle,
  ClipSpec,
  ColorRamp,
  MaterialPalette,
  MaterialSlotDef,
  PartAsset,
  Pxs2DRepresentation,
  Pxs2DSymbolDef,
  Pxs2DVariant,
  PxsRig2DExtension,
  PxsShading2DExtension,
  RGBA,
  RenderBatch2DDef,
  RigArchetype,
  RigSocketDef,
  RigSlotDef,
  SlotGroup,
  SocketChannelTransform,
} from '@pxs-gen/protocol';

export type LegacyOutlineStyle = 'classic_ink' | 'sel_out_unified' | 'sticker_unified';
export type LegacyLayerGroup = 'cape' | 'legs' | 'torso' | 'bust' | 'head' | 'arms' | 'offhand' | 'weapon' | 'vfx';
export type LegacyBodySlot = 'head' | 'torso' | 'bust' | 'arms' | 'legs';
export type LegacyEquipSlot = 'hair' | 'helmet' | 'chest' | 'arms_gear' | 'legs_gear' | 'cape' | 'weapon' | 'offhand';

export interface LegacyPoint {
  x: number;
  y: number;
}

export interface LegacyLayerTransform {
  dx?: number;
  dy?: number;
  variant?: string;
  partOverride?: string | null;
  hidden?: boolean;
}

export interface LegacyAnimationFrame {
  durationMs: number;
  layers?: Partial<Record<LegacyLayerGroup, LegacyLayerTransform>>;
}

export interface LegacyAnimation {
  id: string;
  uid?: string;
  name?: string;
  loop?: boolean;
  frames: LegacyAnimationFrame[];
}

export interface LegacyColorRamp {
  dark: RGBA;
  mid: RGBA;
  light: RGBA;
  outline?: RGBA;
  deep?: RGBA;
  highlight?: RGBA;
}

export interface LegacyPalette {
  id: string;
  uid?: string;
  name?: string;
  ink?: RGBA;
  stylePreset?: string;
  slots: Record<string, LegacyColorRamp>;
}

export interface LegacySymbolDef {
  kind?: 'ink' | 'color';
  slot?: string;
  shade?: number;
  rgba?: RGBA;
}

export interface LegacyPartVariant {
  anchor?: LegacyPoint;
  grid: string[];
  matter?: unknown;
}

export interface LegacyPart {
  id: string;
  uid?: string;
  name?: string;
  category: string;
  role?: string;
  weaponClass?: string;
  animationOverrides?: Partial<Record<string, string>>;
  anchor: LegacyPoint;
  symbols?: Record<string, LegacySymbolDef>;
  noOutline?: boolean;
  hidesHair?: boolean;
  attackOnly?: boolean;
  grid: string[];
  variants?: Record<string, LegacyPartVariant | undefined>;
  tags?: string[];
  matter?: unknown;
  extensions?: Record<string, unknown>;
}

export interface LegacyRecipe {
  id: string;
  uid?: string;
  name?: string;
  paletteId: string;
  rigProfile?: 'standard' | 'large';
  layerAnchors?: Partial<Record<LegacyLayerGroup, LegacyPoint>>;
  animationMotionScale?: number;
  outlineStyle?: LegacyOutlineStyle;
  cellWidth: number;
  cellHeight: number;
  groundY: number;
  body: Partial<Record<LegacyBodySlot, string>>;
  equipment: Partial<Record<LegacyEquipSlot, string>>;
  animations: string[];
}

export interface LegacyCharacterInput {
  recipe: LegacyRecipe;
  palette: LegacyPalette;
  parts: Record<string, LegacyPart>;
  animations: Record<string, LegacyAnimation>;
  outlineStyleOverride?: LegacyOutlineStyle;
}

export interface RoutingLogEntry {
  logicalId: string;
  actionId: string;
  reason: 'weapon_animation_override' | 'weapon_class_fallback' | 'attack_fanout' | 'guard_fanout' | 'parry_fanout';
}

export interface MigrationResult {
  bundle: CharacterBundle;
  log: readonly RoutingLogEntry[];
}

export interface PxsImportResult {
  kind: string;
  part: PartAsset | null;
  extensions: Record<string, unknown>;
}

const STANDARD_LAYER_ANCHORS: Record<LegacyLayerGroup, LegacyPoint> = {
  cape: { x: 0, y: -12 },
  legs: { x: 0, y: -5 },
  torso: { x: 0, y: -10 },
  bust: { x: 0, y: -10 },
  arms: { x: 0, y: -10 },
  head: { x: 0, y: -15 },
  offhand: { x: -6, y: -9 },
  weapon: { x: 6, y: -9 },
  vfx: { x: 6, y: -11 },
};

const LARGE_LAYER_ANCHORS: Record<LegacyLayerGroup, LegacyPoint> = {
  cape: { x: -1, y: -22 },
  legs: { x: 0, y: -10 },
  torso: { x: 0, y: -20 },
  bust: { x: 0, y: -20 },
  arms: { x: 0, y: -20 },
  head: { x: 0, y: -29 },
  offhand: { x: -8, y: -14 },
  weapon: { x: 7, y: -13 },
  vfx: { x: 9, y: -18 },
};

const BODY_LAYER_GROUP: Record<LegacyBodySlot, LegacyLayerGroup> = {
  head: 'head',
  torso: 'torso',
  bust: 'bust',
  arms: 'arms',
  legs: 'legs',
};

const EQUIP_LAYER_GROUP: Record<LegacyEquipSlot, LegacyLayerGroup> = {
  hair: 'head',
  helmet: 'head',
  chest: 'torso',
  arms_gear: 'arms',
  legs_gear: 'legs',
  cape: 'cape',
  weapon: 'weapon',
  offhand: 'offhand',
};

const CATEGORY_PRIMARY: Record<string, string> = {
  body_head: 'skin',
  body_torso: 'undercloth',
  body_bust: 'skin',
  body_arms: 'skin',
  body_legs: 'skin',
  equip_hair: 'hair',
  equip_helmet: 'armor',
  equip_chest: 'armor',
  equip_arms_gear: 'armor',
  equip_legs_gear: 'boots',
  equip_cape: 'cloth',
  equip_weapon: 'metal',
  equip_offhand: 'wood',
  vfx: 'vfx',
};

const CATEGORY_SECONDARY: Record<string, string> = {
  body_head: 'hair',
  body_torso: 'undercloth',
  body_bust: 'skin',
  body_arms: 'undercloth',
  body_legs: 'undercloth',
  equip_hair: 'accent',
  equip_helmet: 'trim',
  equip_chest: 'trim',
  equip_arms_gear: 'trim',
  equip_legs_gear: 'trim',
  equip_cape: 'trim',
  equip_weapon: 'trim',
  equip_offhand: 'trim',
  vfx: 'vfx',
};

const CATEGORY_SLOT: Record<string, string> = {
  body_head: 'head',
  body_torso: 'torso',
  body_bust: 'bust',
  body_arms: 'arms',
  body_legs: 'legs',
  equip_hair: 'hair',
  equip_helmet: 'helmet',
  equip_chest: 'chest',
  equip_arms_gear: 'arms_gear',
  equip_legs_gear: 'legs_gear',
  equip_cape: 'cape',
  equip_weapon: 'weapon',
  equip_offhand: 'offhand',
  vfx: 'vfx',
};

const BASE_SYMBOLS: Record<string, LegacySymbolDef> = {
  '#': { kind: 'ink' },
  e: { kind: 'ink' },
  s: { kind: 'color', slot: 'skin', shade: 1 },
  S: { kind: 'color', slot: 'skin', shade: 2 },
  w: { kind: 'color', slot: 'skin', shade: 3 },
  E: { kind: 'color', slot: 'accent', shade: 3 },
  f: { kind: 'color', slot: 'hair', shade: 1 },
  F: { kind: 'color', slot: 'hair', shade: 2 },
  g: { kind: 'color', slot: 'hair', shade: 3 },
  r: { kind: 'color', slot: 'accent', shade: 1 },
  R: { kind: 'color', slot: 'accent', shade: 2 },
  Y: { kind: 'color', slot: 'accent', shade: 3 },
  m: { kind: 'color', slot: 'metal', shade: 1 },
  M: { kind: 'color', slot: 'metal', shade: 2 },
  W: { kind: 'color', slot: 'metal', shade: 3 },
  h: { kind: 'color', slot: 'wood', shade: 1 },
  H: { kind: 'color', slot: 'wood', shade: 2 },
  K: { kind: 'color', slot: 'wood', shade: 3 },
  l: { kind: 'color', slot: 'cloth', shade: 1 },
  L: { kind: 'color', slot: 'cloth', shade: 2 },
  p: { kind: 'color', slot: 'cloth', shade: 3 },
  u: { kind: 'color', slot: 'undercloth', shade: 1 },
  U: { kind: 'color', slot: 'undercloth', shade: 2 },
  v: { kind: 'color', slot: 'vfx', shade: 1 },
  V: { kind: 'color', slot: 'vfx', shade: 2 },
  Z: { kind: 'color', slot: 'vfx', shade: 3 },
};

const FALLBACK_INK: RGBA = [34, 28, 44, 255];

function copyRgba(rgba: RGBA): RGBA {
  return [rgba[0], rgba[1], rgba[2], rgba[3]];
}

function gridChars(grids: readonly (readonly string[])[]): Set<string> {
  const used = new Set<string>();
  for (const grid of grids) {
    for (const row of grid) {
      for (const ch of row) {
        if (ch !== '.' && ch !== ' ') used.add(ch);
      }
    }
  }
  return used;
}

function canonicalSymbols(
  category: string,
  authored?: Record<string, LegacySymbolDef>,
  usedChars?: ReadonlySet<string>,
): Record<string, Pxs2DSymbolDef> {
  const primary = CATEGORY_PRIMARY[category] ?? 'metal';
  const secondary = CATEGORY_SECONDARY[category] ?? 'trim';
  const merged: Record<string, LegacySymbolDef> = {
    ...BASE_SYMBOLS,
    '1': { kind: 'color', slot: primary, shade: 1 },
    '2': { kind: 'color', slot: primary, shade: 2 },
    '3': { kind: 'color', slot: primary, shade: 3 },
    a: { kind: 'color', slot: secondary, shade: 1 },
    b: { kind: 'color', slot: secondary, shade: 2 },
    c: { kind: 'color', slot: secondary, shade: 3 },
    ...(authored ?? {}),
  };
  const out: Record<string, Pxs2DSymbolDef> = {};
  for (const [key, def] of Object.entries(merged)) {
    if (usedChars && !usedChars.has(key)) continue;
    out[key] = {
      ...(def.kind ? { kind: def.kind } : {}),
      ...(def.slot !== undefined ? { slot: def.slot } : {}),
      ...(def.shade !== undefined ? { shade: def.shade } : {}),
      ...(def.rgba ? { rgba: copyRgba(def.rgba) } : {}),
    };
  }
  return out;
}

/** The single opaque matter copy used by both migration entry points. */
function attachMatter(target: Record<string, unknown>, matter: unknown): void {
  if (matter !== undefined) target['pxs.matter'] = matter;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function readPoint(value: unknown): LegacyPoint | undefined {
  const record = asRecord(value);
  if (!record || typeof record.x !== 'number' || typeof record.y !== 'number') return undefined;
  return { x: record.x, y: record.y };
}

function requirePart(input: LegacyCharacterInput, partId: string): LegacyPart {
  const part = input.parts[partId];
  if (!part) throw new Error(`Legacy part '${partId}' not found`);
  return part;
}

function resolveLayerAnchors(recipe: LegacyRecipe): Record<LegacyLayerGroup, LegacyPoint> {
  const base = recipe.rigProfile === 'large' ? LARGE_LAYER_ANCHORS : STANDARD_LAYER_ANCHORS;
  const overrides = recipe.layerAnchors;
  if (!overrides) return base;
  return {
    cape: overrides.cape ?? base.cape,
    legs: overrides.legs ?? base.legs,
    torso: overrides.torso ?? base.torso,
    bust: overrides.bust ?? base.bust,
    arms: overrides.arms ?? base.arms,
    head: overrides.head ?? base.head,
    offhand: overrides.offhand ?? base.offhand,
    weapon: overrides.weapon ?? base.weapon,
    vfx: overrides.vfx ?? base.vfx,
  };
}

interface SlotPlan {
  slot: string;
  socket: string;
  group: SlotGroup;
  layerGroup: LegacyLayerGroup;
  source: 'body' | 'equipment' | 'vfx' | 'override';
  partId?: string;
}

interface LogicalEntry {
  logicalId: string;
  spec: LegacyAnimation;
  source: 'recipe' | 'attack_fanout' | 'guard_fanout' | 'parry_fanout';
  viaWeaponOverride: boolean;
  viaWeaponFallback: boolean;
}

/** Legacy renderer only consumes partOverride on these layer groups. */
const LAYER_PART_OVERRIDE_GROUPS: Readonly<Partial<Record<LegacyLayerGroup, true>>> = {
  legs: true,
  weapon: true,
  offhand: true,
  vfx: true,
};

function buildFrameSockets(
  frame: LegacyAnimationFrame,
  slotPlans: readonly SlotPlan[],
  motionScale: number,
): Record<string, SocketChannelTransform> {
  const layers = frame.layers ?? {};
  const sockets: Record<string, SocketChannelTransform> = {};
  for (const plan of slotPlans) {
    let dx: number;
    let dy: number;
    let variant: string | undefined;
    let hidden: boolean;
    if (plan.slot === 'bust') {
      const bust = layers.bust;
      const torso = layers.torso;
      if (bust === undefined) {
        // Bust inherits the torso transform, variant and visibility when absent.
        dx = torso?.dx ?? 0;
        dy = torso?.dy ?? 0;
        variant = torso?.variant;
        hidden = Boolean(torso?.hidden);
      } else {
        // An explicit bust entry keeps its own variant/hidden, but missing
        // dx/dy still fall back to the torso delta.
        dx = bust.dx ?? torso?.dx ?? 0;
        dy = bust.dy ?? torso?.dy ?? 0;
        variant = bust.variant;
        hidden = Boolean(bust.hidden);
      }
    } else {
      const layer = layers[plan.layerGroup];
      dx = layer?.dx ?? 0;
      dy = layer?.dy ?? 0;
      variant = layer?.variant;
      hidden = Boolean(layer?.hidden);
    }
    // Pre-round in pixel space and scale back so negative legacy dy rounds like
    // Math.round(dy * motionScale) instead of the projector's negated tie.
    const translateX = motionScale === 0 ? 0 : Math.round(dx * motionScale) / motionScale;
    const translateY = motionScale === 0 ? 0 : -Math.round(dy * motionScale) / motionScale;
    const transform: SocketChannelTransform = {
      translate: [translateX, translateY, 0],
      pose: variant ?? 'default',
    };
    let partOverride: string | null | undefined;

    if (plan.slot === 'legs') {
      if (layers.legs?.partOverride !== undefined) hidden = true;
    } else if (plan.slot === 'legs_override') {
      const raw = layers.legs?.partOverride;
      if (typeof raw === 'string') partOverride = raw;
      else if (raw === null) partOverride = null;
    } else if (plan.slot === 'legs_gear') {
      if (layers.legs?.partOverride !== undefined) hidden = true;
    } else if (plan.slot === 'weapon' || plan.slot === 'offhand') {
      const raw = layers[plan.layerGroup]?.partOverride;
      if (raw !== undefined) partOverride = raw;
    } else if (plan.slot === 'vfx') {
      const raw = layers.vfx?.partOverride;
      partOverride = typeof raw === 'string' ? raw : null;
    }

    if (hidden) transform.hidden = true;
    if (partOverride !== undefined) transform.partOverride = partOverride;
    sockets[plan.socket] = transform;
  }
  return sockets;
}

export function migrateLegacyCharacter(input: LegacyCharacterInput): MigrationResult {
  const { recipe, palette, animations } = input;
  const weaponPart = recipe.equipment.weapon ? requirePart(input, recipe.equipment.weapon) : null;
  const weaponClass = weaponPart ? (weaponPart.weaponClass ?? 'sword') : 'unarmed';

  const resolveSpec = (
    animId: string,
  ): { spec: LegacyAnimation; viaWeaponOverride: boolean; viaWeaponFallback: boolean } => {
    if (weaponPart) {
      const overrideId = weaponPart.animationOverrides?.[animId];
      if (overrideId) {
        const overrideSpec = animations[overrideId];
        if (!overrideSpec) throw new Error(`Legacy animation '${overrideId}' not found`);
        return { spec: overrideSpec, viaWeaponOverride: true, viaWeaponFallback: false };
      }
    }
    if (animId === 'attack') {
      const specific = animations[`attack_${weaponClass}`];
      if (specific) return { spec: specific, viaWeaponOverride: false, viaWeaponFallback: true };
    }
    const spec = animations[animId];
    if (!spec) throw new Error(`Legacy animation '${animId}' not found`);
    return { spec, viaWeaponOverride: false, viaWeaponFallback: false };
  };

  const entries: LogicalEntry[] = [];
  const log: RoutingLogEntry[] = [];
  const seenLogical = new Set<string>();
  const addEntry = (logicalId: string, source: LogicalEntry['source']): LogicalEntry => {
    const resolved = resolveSpec(logicalId);
    const entry: LogicalEntry = { logicalId, source, ...resolved };
    entries.push(entry);
    seenLogical.add(logicalId);
    if (source === 'recipe') {
      if (resolved.viaWeaponOverride && resolved.spec.id !== logicalId) {
        log.push({ logicalId, actionId: resolved.spec.id, reason: 'weapon_animation_override' });
      } else if (resolved.viaWeaponFallback && resolved.spec.id !== logicalId) {
        log.push({ logicalId, actionId: resolved.spec.id, reason: 'weapon_class_fallback' });
      }
    } else if (source === 'attack_fanout') {
      log.push({ logicalId, actionId: resolved.spec.id, reason: 'attack_fanout' });
    } else if (source === 'guard_fanout') {
      log.push({ logicalId, actionId: resolved.spec.id, reason: 'guard_fanout' });
    } else {
      log.push({ logicalId, actionId: resolved.spec.id, reason: 'parry_fanout' });
    }
    return entry;
  };

  for (const animId of recipe.animations) addEntry(animId, 'recipe');
  if (recipe.animations.includes('attack')) {
    const prefix = `attack_${weaponClass}_`;
    for (const key of Object.keys(animations).sort()) {
      if (!key.startsWith(prefix) || seenLogical.has(key)) continue;
      addEntry(key, 'attack_fanout');
    }
  }
  if (recipe.animations.includes('attack') || recipe.animations.includes('hit')) {
    for (const extra of ['guard', 'parry_recoil'] as const) {
      if (seenLogical.has(extra) || !animations[extra]) continue;
      addEntry(extra, extra === 'guard' ? 'guard_fanout' : 'parry_fanout');
    }
  }

  const actionMap: Record<string, string> = {};
  for (const entry of entries) {
    if (entry.viaWeaponFallback && !entry.viaWeaponOverride && entry.spec.id !== entry.logicalId) {
      actionMap[entry.logicalId] = entry.spec.id;
    }
  }

  const anchors = resolveLayerAnchors(recipe);
  const motionScale = recipe.animationMotionScale ?? (recipe.rigProfile === 'large' ? 1.5 : 1);
  const slotPlans: SlotPlan[] = [];
  const partSlot = new Map<string, string>();
  const bindPartSlot = (partId: string, slot: string): void => {
    const existing = partSlot.get(partId);
    if (existing !== undefined && existing !== slot) {
      throw new Error(`Legacy part '${partId}' is bound to multiple slots ('${existing}', '${slot}')`);
    }
    partSlot.set(partId, slot);
  };

  for (const slot of ['torso', 'bust', 'head', 'arms', 'legs'] as const) {
    const partId = recipe.body[slot];
    if (!partId) continue;
    requirePart(input, partId);
    slotPlans.push({ slot, socket: slot, group: 'body', layerGroup: BODY_LAYER_GROUP[slot], source: 'body', partId });
    bindPartSlot(partId, slot);
  }
  for (const slot of ['cape', 'legs_gear', 'chest', 'arms_gear', 'weapon', 'offhand', 'hair', 'helmet'] as const) {
    const partId = recipe.equipment[slot];
    if (!partId) continue;
    requirePart(input, partId);
    slotPlans.push({ slot, socket: slot, group: 'gear', layerGroup: EQUIP_LAYER_GROUP[slot], source: 'equipment', partId });
    bindPartSlot(partId, slot);
  }
  // Legacy draws VFX even under hideEquipment, so its slot is in the body group.
  slotPlans.push({ slot: 'vfx', socket: 'vfx', group: 'body', layerGroup: 'vfx', source: 'vfx' });
  slotPlans.push({ slot: 'legs_override', socket: 'legs_override', group: 'body', layerGroup: 'legs', source: 'override' });

  const overridePartIds = new Set<string>();
  for (const entry of entries) {
    for (const frame of entry.spec.frames) {
      for (const [group, layer] of Object.entries(frame.layers ?? {}) as Array<[LegacyLayerGroup, LegacyLayerTransform]>) {
        if (layer.partOverride !== undefined && LAYER_PART_OVERRIDE_GROUPS[group] !== true) {
          throw new Error(
            `Legacy layer group '${group}' does not support partOverride; legacy applies it only to legs, weapon, offhand and vfx`,
          );
        }
        if (typeof layer.partOverride !== 'string') continue;
        const partId = layer.partOverride;
        requirePart(input, partId);
        overridePartIds.add(partId);
        const slot = group === 'legs' ? 'legs_override' : group;
        const knownSlot = slotPlans.some((plan) => plan.slot === slot);
        if (!knownSlot) throw new Error(`Legacy override '${partId}' targets unknown layer slot '${slot}'`);
        bindPartSlot(partId, slot);
      }
    }
  }

  const weaponOverridePartId = recipe.equipment.weapon;
  for (const partId of new Set([...partSlot.keys(), ...overridePartIds])) {
    const part = requirePart(input, partId);
    if (!part.animationOverrides) continue;
    if (partId !== weaponOverridePartId) {
      throw new Error(
        `Legacy part '${partId}' declares animationOverrides; legacy only applies animationOverrides to the equipped weapon`,
      );
    }
  }

  const anchorsForSlot = (plan: SlotPlan): LegacyPoint => anchors[plan.layerGroup];
  const sockets: Record<string, RigSocketDef> = {};
  const slots: Record<string, RigSlotDef> = {};
  for (const plan of slotPlans) {
    const anchor = anchorsForSlot(plan);
    sockets[plan.socket] = { pivot: [anchor.x, -anchor.y, 0] };
    slots[plan.slot] = { socket: plan.socket, group: plan.group };
  }

  const present = new Set(slotPlans.map((plan) => plan.slot));
  const batches: RenderBatch2DDef[] = [];
  const addBatch = (id: string, batchSlots: string[], extra?: Partial<RenderBatch2DDef>): void => {
    const included = batchSlots.filter((slot) => present.has(slot));
    if (included.length === 0) return;
    batches.push({ id, slots: included, ...(extra ?? {}) });
  };
  addBatch('cape', ['cape']);
  addBatch(
    'core',
    ['torso', 'bust', 'legs'],
    present.has('legs')
      ? { clipRule: { targetSlot: 'legs', edge: 'top', disableWhenTargetOverridden: true } }
      : undefined,
  );
  addBatch('legs_override', ['legs_override']);
  addBatch('legs_gear', ['legs_gear']);
  addBatch('chest', ['chest']);
  addBatch('vfx', ['vfx']);
  addBatch('weapon', ['weapon']);
  addBatch('arms', ['arms', 'arms_gear']);
  addBatch('head', ['head', 'hair']);
  addBatch('helmet', ['helmet']);
  addBatch('offhand', ['offhand']);

  const rig2d: PxsRig2DExtension = {
    defaultProjection: {
      cellWidth: recipe.cellWidth,
      cellHeight: recipe.cellHeight,
      groundY: recipe.groundY,
      pixelsPerUnit: 1,
    },
    batches,
    facingMirrors: { w: true },
  };
  const rig: RigArchetype = {
    id: `${recipe.id}_rig`,
    referenceHeight: recipe.rigProfile === 'large' ? 2 : 1,
    facing: { mode: '2dir', canonicalDirection: 'e' },
    motionScale,
    sockets,
    slots,
    extensions: { 'pxs.rig2d': rig2d },
  };

  const ink = palette.ink ? copyRgba(palette.ink) : copyRgba(FALLBACK_INK);
  const materialSlots: Record<string, MaterialSlotDef> = {};
  const slotRamps: Record<string, ColorRamp> = {};
  for (const [name, ramp] of Object.entries(palette.slots)) {
    materialSlots[name] = { baseColor: copyRgba(ramp.mid) };
    const authored: ColorRamp = {
      dark: copyRgba(ramp.dark),
      mid: copyRgba(ramp.mid),
      light: copyRgba(ramp.light),
    };
    if (ramp.outline) authored.outline = copyRgba(ramp.outline);
    if (ramp.deep) authored.deep = copyRgba(ramp.deep);
    if (ramp.highlight) authored.highlight = copyRgba(ramp.highlight);
    slotRamps[name] = authored;
  }
  const outlineStyle: LegacyOutlineStyle =
    input.outlineStyleOverride ??
    recipe.outlineStyle ??
    (palette.stylePreset === 'sunlit_craft' ? 'sel_out_unified' : 'classic_ink');
  const shading: PxsShading2DExtension = {
    ink,
    defaultOutlineStyle: outlineStyle,
    slotRamps,
  };
  const migratedPalette: MaterialPalette = {
    id: palette.id,
    ...(palette.uid ? { uid: palette.uid } : {}),
    name: palette.name ?? palette.id,
    slots: materialSlots,
    extensions: { 'pxs.shading2d': shading },
  };

  const uniqueSpecs = new Map<string, LegacyAnimation>();
  const attackActionIds = new Set<string>();
  for (const entry of entries) {
    if (!uniqueSpecs.has(entry.spec.id)) uniqueSpecs.set(entry.spec.id, entry.spec);
    // Visibility is semantic: the logical attack (and its fan-out) tags the
    // resolved target even when a weapon override uses a custom animation id.
    if (entry.logicalId.startsWith('attack')) attackActionIds.add(entry.spec.id);
  }
  const actions: Record<string, ActionSpec> = {};
  const clips: Record<string, ClipSpec> = {};
  for (const spec of uniqueSpecs.values()) {
    const tags = spec.id.startsWith('attack') || attackActionIds.has(spec.id) ? ['attack'] : [];
    actions[spec.id] = {
      id: spec.id,
      ...(spec.name ? { name: spec.name } : {}),
      tags,
      priority: 0,
      loop: Boolean(spec.loop),
      clipId: spec.id,
    };
    clips[spec.id] = {
      id: spec.id,
      ...(spec.name ? { name: spec.name } : {}),
      loop: Boolean(spec.loop),
      frames: spec.frames.map((frame) => ({
        durationMs: frame.durationMs,
        sockets: buildFrameSockets(frame, slotPlans, motionScale),
      })),
    };
  }

  const usedPartIds = new Set<string>([...partSlot.keys(), ...overridePartIds]);
  const parts: Record<string, PartAsset> = {};
  for (const partId of [...usedPartIds].sort()) {
    const part = requirePart(input, partId);
    const slot = partSlot.get(partId);
    if (!slot || !present.has(slot)) throw new Error(`Legacy part '${partId}' has no draw slot`);
    const variants: Record<string, Pxs2DVariant> = {};
    for (const [name, variant] of Object.entries(part.variants ?? {})) {
      if (!variant) continue;
      variants[name] = {
        ...(variant.anchor ? { anchor: [variant.anchor.x, variant.anchor.y] } : {}),
        grid: [...variant.grid],
      };
    }
    const symbols = canonicalSymbols(part.category, part.symbols, gridChars([
      part.grid,
      ...Object.values(variants).map((variant) => variant.grid),
    ]));
    const representation: Pxs2DRepresentation = {
      anchor: [part.anchor.x, part.anchor.y],
      symbols,
      grid: [...part.grid],
      noOutline: Boolean(part.noOutline || part.category === 'vfx'),
      ...(slot === 'legs' || slot === 'legs_gear' || slot === 'legs_override' ? { squareBottomCorners: true } : {}),
      ...(Object.keys(variants).length > 0 ? { variants } : {}),
    };

    let actionOverrides: Record<string, string> | undefined;
    if (part.animationOverrides) {
      const filtered: Record<string, string> = {};
      for (const entry of entries) {
        if (entry.viaWeaponOverride && part.animationOverrides[entry.logicalId]) {
          filtered[entry.logicalId] = entry.spec.id;
        }
      }
      if (Object.keys(filtered).length > 0) actionOverrides = filtered;
    }

    const extensions: Record<string, unknown> = { ...(part.extensions ?? {}) };
    attachMatter(extensions, part.matter);
    const asset: PartAsset = {
      id: partId,
      ...(part.uid ? { uid: part.uid } : {}),
      name: part.name ?? partId,
      slot,
      ...(part.tags ? { tags: [...part.tags] } : {}),
      ...(part.hidesHair && present.has('hair') ? { hidesSlots: ['hair'] } : {}),
      ...(part.attackOnly ? { visibility: { whenActionTags: ['attack'], poseNotIn: ['default'] } } : {}),
      ...(actionOverrides ? { actionOverrides } : {}),
      representations: { 'pxs-2d': representation },
      ...(Object.keys(extensions).length > 0 ? { extensions } : {}),
    };
    parts[partId] = asset;
  }

  const equipment: Record<string, string> = {};
  for (const plan of slotPlans) {
    if ((plan.source === 'body' || plan.source === 'equipment') && plan.partId) {
      equipment[plan.slot] = plan.partId;
    }
  }

  const bundle: CharacterBundle = {
    schemaVersion: SCHEMA_VERSION,
    id: recipe.id,
    rig,
    palette: migratedPalette,
    parts,
    actions,
    clips,
    equipment,
    ...(Object.keys(actionMap).length > 0 ? { actionMap } : {}),
  };

  return { bundle, log: [...log] };
}

export function importPxsDocument(doc: unknown): PxsImportResult {
  const record = asRecord(doc);
  if (!record) throw new Error('PXS document must be an object');
  const kind = typeof record.kind === 'string' ? record.kind : 'prop';
  const extensions: Record<string, unknown> = { ...(asRecord(record.extensions) ?? {}) };
  attachMatter(extensions, record.matter);

  if (kind !== 'part') {
    return { kind, part: null, extensions };
  }

  const id = typeof record.id === 'string' ? record.id : '';
  if (!id) throw new Error('PXS part requires an id');
  const category = typeof record.category === 'string' && record.category in CATEGORY_SLOT
    ? record.category
    : 'equip_weapon';
  const slot = CATEGORY_SLOT[category];
  const anchor = readPoint(record.anchor) ?? { x: 0, y: 0 };
  const grid = Array.isArray(record.grid)
    ? record.grid.filter((row): row is string => typeof row === 'string')
    : [];
  const rawSymbols = asRecord(record.symbols);
  const symbols: Record<string, LegacySymbolDef> = {};
  if (rawSymbols) {
    for (const [key, rawDef] of Object.entries(rawSymbols)) {
      const def = asRecord(rawDef);
      if (!def) continue;
      const entry: LegacySymbolDef = {};
      if (def.kind === 'ink' || def.kind === 'color') entry.kind = def.kind;
      if (typeof def.slot === 'string') entry.slot = def.slot;
      if (typeof def.shade === 'number') entry.shade = def.shade;
      if (Array.isArray(def.rgba) && def.rgba.length === 4 && def.rgba.every((value) => typeof value === 'number')) {
        entry.rgba = def.rgba as RGBA;
      }
      symbols[key] = entry;
    }
  }

  const variants: Record<string, Pxs2DVariant> = {};
  const rawVariants = asRecord(record.variants);
  if (rawVariants) {
    for (const [name, rawVariant] of Object.entries(rawVariants)) {
      const variant = asRecord(rawVariant);
      if (!variant) continue;
      const variantAnchor = readPoint(variant.anchor);
      const variantGrid = Array.isArray(variant.grid)
        ? variant.grid.filter((row): row is string => typeof row === 'string')
        : [];
      variants[name] = {
        ...(variantAnchor ? { anchor: [variantAnchor.x, variantAnchor.y] } : {}),
        grid: variantGrid,
      };
    }
  }

  const representation: Pxs2DRepresentation = {
    anchor: [anchor.x, anchor.y],
    symbols: canonicalSymbols(category, symbols, gridChars([
      grid,
      ...Object.values(variants).map((variant) => variant.grid),
    ])),
    grid,
    noOutline: record.noOutline === true,
    ...(Object.keys(variants).length > 0 ? { variants } : {}),
  };
  const tags = Array.isArray(record.tags)
    ? record.tags.filter((tag): tag is string => typeof tag === 'string')
    : undefined;
  const part: PartAsset = {
    id,
    ...(typeof record.uid === 'string' ? { uid: record.uid } : {}),
    name: typeof record.name === 'string' ? record.name : id,
    slot,
    ...(tags ? { tags } : {}),
    ...(record.hidesHair === true ? { hidesSlots: ['hair'] } : {}),
    representations: { 'pxs-2d': representation },
    ...(Object.keys(extensions).length > 0 ? { extensions } : {}),
  };
  return { kind, part, extensions };
}
