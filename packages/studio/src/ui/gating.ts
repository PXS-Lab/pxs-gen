/**
 * Capability gating: controls appear only when the asset gives them something to do.
 * Helm-over-gear outfits (coverage: full_head or suppressesHeadgear) disable headgear with a visible reason.
 */

import { actionNames, directionKeys, listHats, listRigHairLayers, listWeapons } from './player.ts';
import type { GearItem, HairLayerName, RigBundle } from './player.ts';
import type { Locale } from './i18n.ts';
import { actionDisplayName, outfitDisplayName, translate } from './i18n.ts';
import { buildCompassModel } from './compass.ts';
import type { CompassModel } from './compass.ts';
import { availablePaletteKeys } from './palette.ts';
import { isRecord } from './guards.ts';

export type ActionCategory = 'locomotion' | 'combat' | 'defense' | 'reaction' | 'other';

export const CATEGORY_ORDER: readonly ActionCategory[] = ['locomotion', 'combat', 'defense', 'reaction', 'other'];

export const ACTION_CATEGORY: Record<string, ActionCategory> = {
  idle: 'locomotion',
  walk: 'locomotion',
  run: 'locomotion',
  walk_exhausted: 'locomotion',
  skid: 'locomotion',
  jump: 'locomotion',
  fall: 'locomotion',
  roll: 'locomotion',
  guard: 'defense',
  parry_recoil: 'defense',
  hit: 'reaction',
  death: 'reaction',
  attack_unarmed: 'combat',
  cast: 'combat',
};

const CATEGORY_LABEL_KEYS: Record<ActionCategory, string> = {
  locomotion: 'catLocomotion',
  combat: 'catCombat',
  defense: 'catDefense',
  reaction: 'catReaction',
  other: 'catOther',
};

export interface ActionMenuItem {
  id: string;
  label: string;
  selected: boolean;
  hasVfx: boolean;
}

export interface ActionMenuGroup {
  id: ActionCategory | 'all';
  label: string;
  labelKey: string;
  items: ActionMenuItem[];
}

export type MotionModel =
  | { kind: 'hidden'; visible: false }
  | { kind: 'static'; visible: true; action: string; label: string }
  | { kind: 'menu'; visible: true; grouped: boolean; groups: ActionMenuGroup[] };

export function actionHasVfx(rig: RigBundle | null | undefined, actionName: string): boolean {
  const action = rig?.actions?.[actionName];
  return Boolean(action?.taxonomy && Array.isArray(action.taxonomy.vfxRefs) && action.taxonomy.vfxRefs.length > 0);
}

export function rigHasAnyVfx(rig: RigBundle | null | undefined): boolean {
  if (!rig || !rig.actions) return false;
  return Object.values(rig.actions).some((action) => Boolean(action?.taxonomy?.vfxRefs && action.taxonomy.vfxRefs.length > 0));
}

export function categoryForAction(rig: RigBundle | null | undefined, actionName: string): ActionCategory {
  const mapped = ACTION_CATEGORY[actionName];
  if (mapped) return mapped;
  const rawTaxonomy: unknown = rig?.actions?.[actionName]?.taxonomy;
  const taxCat = isRecord(rawTaxonomy) && typeof rawTaxonomy.category === 'string' ? rawTaxonomy.category : undefined;
  if (taxCat && (CATEGORY_ORDER as readonly string[]).includes(taxCat)) {
    const known: readonly string[] = CATEGORY_ORDER;
    return known.includes(taxCat) ? (taxCat as ActionCategory) : 'other';
  }
  return 'other';
}

/**
 * Grouped menu data for > 6 actions (Move / Battle / Guard / Hit categories); flat group for 2..6.
 */
export function groupActions(
  rigOrActions: RigBundle | readonly string[] | null | undefined,
  currentAction?: string | null,
  locale: Locale = 'en-US',
): ActionMenuGroup[] {
  const rig: RigBundle | null = isRecord(rigOrActions) ? (rigOrActions as unknown as RigBundle) : null;
  const actions: string[] = Array.isArray(rigOrActions)
    ? rigOrActions.filter((name): name is string => typeof name === 'string')
    : actionNames(rig);
  const buckets = new Map<ActionCategory, string[]>();
  for (const name of actions) {
    const cat = categoryForAction(rig, name);
    const list = buckets.get(cat) || [];
    list.push(name);
    buckets.set(cat, list);
  }
  const groups: ActionMenuGroup[] = [];
  for (const cat of CATEGORY_ORDER) {
    const list = buckets.get(cat);
    if (!list || list.length === 0) continue;
    groups.push({
      id: cat,
      label: translate(locale, CATEGORY_LABEL_KEYS[cat]),
      labelKey: CATEGORY_LABEL_KEYS[cat],
      items: list.map((id) => ({ id, label: actionDisplayName(id, locale), selected: id === currentAction, hasVfx: rig ? actionHasVfx(rig, id) : false })),
    });
  }
  return groups;
}

export function buildMotionModel(
  rig: RigBundle | null | undefined,
  options: { actionName?: string | null; locale?: Locale } = {},
): MotionModel {
  const locale = options.locale || 'en-US';
  const actions = actionNames(rig);
  if (actions.length === 0) return { kind: 'hidden', visible: false };
  const current = options.actionName && actions.includes(options.actionName)
    ? options.actionName
    : (actions.includes('idle') ? 'idle' : actions[0]!);
  if (actions.length === 1) {
    return { kind: 'static', visible: true, action: actions[0]!, label: actionDisplayName(actions[0]!, locale) };
  }
  if (actions.length > 6) {
    return { kind: 'menu', visible: true, grouped: true, groups: groupActions(rig, current, locale) };
  }
  return {
    kind: 'menu',
    visible: true,
    grouped: false,
    groups: [{
      id: 'all',
      label: translate(locale, 'motion'),
      labelKey: 'motion',
      items: actions.map((id) => ({ id, label: actionDisplayName(id, locale), selected: id === current, hasVfx: rig ? actionHasVfx(rig, id) : false })),
    }],
  };
}

function hasRenderableGear(pool?: Record<string, GearItem | undefined>): boolean {
  if (!pool || typeof pool !== 'object') return false;
  return Object.values(pool).some((item) => Boolean(item && item.sprite && typeof item.sprite.indices === 'string'));
}

export interface HeadgearGate {
  visible: boolean;
  disabled: boolean;
  suppressedByOutfit: boolean;
  forceOff: boolean;
  reason: 'helm-over-gear' | null;
  tip: string;
  reasonText: string;
}

export function buildHeadgearGate(
  rig: RigBundle | null | undefined,
  options: { outfitName?: string | null; locale?: Locale } = {},
): HeadgearGate {
  const visible = hasRenderableGear(rig?.hats);
  const locale = options.locale || 'en-US';
  const outfitKey = options.outfitName !== undefined
    ? (options.outfitName === 'base' || options.outfitName === 'none' ? '' : (options.outfitName || ''))
    : (rig?.defaultOutfit || '');
  const info = outfitKey && rig?.outfits ? rig.outfits[outfitKey] : undefined;
  const suppressed = Boolean(info && (info.coverage === 'full_head' || info.suppressesHeadgear === true));
  const tip = visible && suppressed ? translate(locale, 'fullHeadHint') : '';
  return {
    visible,
    disabled: visible && suppressed,
    suppressedByOutfit: suppressed,
    forceOff: visible && suppressed,
    reason: suppressed ? 'helm-over-gear' : null,
    tip,
    reasonText: tip,
  };
}

export interface OutfitGate {
  visible: boolean;
  selected: string;
  options: Array<{ id: string; label: string; selected: boolean }>;
}

export function buildOutfitGate(
  rig: RigBundle | null | undefined,
  options: { outfitName?: string | null; locale?: Locale } = {},
): OutfitGate {
  const ids = rig && rig.outfits && typeof rig.outfits === 'object' ? Object.keys(rig.outfits) : [];
  const locale = options.locale || 'en-US';
  const requested = options.outfitName;
  let selected = '';
  if (requested && requested !== 'base' && requested !== 'none' && ids.includes(requested)) selected = requested;
  else if (requested === undefined && rig?.defaultOutfit && ids.includes(rig.defaultOutfit)) selected = rig.defaultOutfit;
  const choices = [{ id: '', label: translate(locale, 'baseOutfit'), selected: selected === '' }];
  for (const id of ids) {
    choices.push({ id, label: outfitDisplayName(id, rig, locale), selected: selected === id });
  }
  return { visible: ids.length > 0, selected, options: ids.length > 0 ? choices : [] };
}

export interface GearOption {
  id: string;
  label: string;
  socket: string;
  selected: boolean;
}

const GEAR_ZH: Record<string, string> = {
  spirit_grimoire: '灵能法典',
  mini_pack: '迷你背包',
  spirit_bell: '灵铃',
  tiny_crown: '迷你王冠',
  paladin_circlet: '圣骑头环',
  jade_sword: '玉剑',
  jade_crown: '玉冠',
  chibi_wand: 'Q版法杖',
  chibi_beret: '贝雷帽',
  cozy_hat: '暖绒帽',
};

export function gearLabel(id: string, item?: GearItem | null, locale: Locale = 'en-US'): string {
  if (locale === 'zh-CN' && GEAR_ZH[id]) return GEAR_ZH[id]!;
  if (item && typeof item.label === 'string' && item.label.trim().length > 0) return item.label;
  return id.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function listWeaponOptions(
  rig: RigBundle | null | undefined,
  options: { selectedId?: string | null; locale?: Locale } = {},
): GearOption[] {
  const locale = options.locale || 'en-US';
  return listWeapons(rig).map((entry) => ({
    id: entry.id,
    label: gearLabel(entry.id, entry.item, locale),
    socket: entry.socket,
    selected: options.selectedId === entry.id,
  }));
}

export function listHatOptions(
  rig: RigBundle | null | undefined,
  options: { selectedId?: string | null; locale?: Locale } = {},
): GearOption[] {
  const locale = options.locale || 'en-US';
  return listHats(rig).map((entry) => ({
    id: entry.id,
    label: gearLabel(entry.id, entry.item, locale),
    socket: entry.socket,
    selected: options.selectedId === entry.id,
  }));
}

export function listHairLayers(
  rig: RigBundle | null | undefined,
  actionName?: string | null,
  directionName?: string | null,
): HairLayerName[] {
  return listRigHairLayers(rig, actionName, directionName);
}

export function hasHairLayers(
  rig: RigBundle | null | undefined,
  actionName?: string | null,
  directionName?: string | null,
): boolean {
  return listRigHairLayers(rig, actionName, directionName).length > 0;
}

export interface CapabilityGating {
  motion: MotionModel;
  direction: { visible: boolean; available: string[] };
  compass: CompassModel;
  palette: { visible: true; keys: string[] };
  outfit: OutfitGate;
  weapon: { visible: boolean; options: GearOption[]; count: number };
  headgear: HeadgearGate;
  vfx: { visible: boolean; actionHasVfx: boolean; tip: string };
}

export function buildCapabilityGating(
  rig: RigBundle | null | undefined,
  options: { actionName?: string | null; directionName?: string | null; outfitName?: string | null; locale?: Locale } = {},
): CapabilityGating {
  const locale = options.locale || 'en-US';
  const actions = actionNames(rig);
  const actionName = options.actionName && actions.includes(options.actionName)
    ? options.actionName
    : (actions.includes('idle') ? 'idle' : actions[0] || null);
  const dirs = directionKeys(actionName && rig?.actions ? rig.actions[actionName] : undefined);
  const currentDirection = dirs.includes(options.directionName || '')
    ? (options.directionName as string)
    : (dirs.includes('S') ? 'S' : (dirs[0] ?? null));
  const compass = buildCompassModel(dirs, currentDirection);
  const outfit = buildOutfitGate(rig, { outfitName: options.outfitName, locale });
  const headgear = buildHeadgearGate(rig, { outfitName: outfit.selected || null, locale });
  const weaponOptions = listWeaponOptions(rig, { locale });
  const hasHere = actionName ? actionHasVfx(rig, actionName) : false;
  return {
    motion: buildMotionModel(rig, { actionName, locale }),
    direction: { visible: !compass.hidden, available: dirs },
    compass,
    palette: { visible: true, keys: availablePaletteKeys(rig) },
    outfit,
    weapon: { visible: weaponOptions.length > 0, options: weaponOptions, count: weaponOptions.length },
    headgear,
    vfx: {
      visible: rigHasAnyVfx(rig),
      actionHasVfx: hasHere,
      tip: hasHere ? translate(locale, 'vfxHintOn') : translate(locale, 'vfxHintIdle'),
    },
  };
}
