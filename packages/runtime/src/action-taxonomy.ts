import type { RigCharacterBundle } from './rig-types.ts';

export type ActionCategory = 'locomotion' | 'combat' | 'defense' | 'reaction' | 'social';
export type SocialGroup = 'greet' | 'expression' | 'activity' | 'rest';
export type WeaponClass = 'any' | 'unarmed' | 'sword' | 'heavy' | 'dual' | 'polearm' | 'bow' | 'staff' | 'rapier' | 'scythe' | 'whip' | 'lantern';
export type ActionStyleVariant = 'default' | 'sticker';

export interface ActionCombo {
  group: string;
  step: number;
  total: number;
  next?: string;
}

export interface ActionVfxRef {
  vfxId: string;
  layer: 'back' | 'front';
  triggerFrame: number;
  endFrame?: number;
  offset?: { x: number; y: number };
  anchor?: string | { x: number; y: number };
}

export interface ActionTaxonomySpec {
  canonicalId?: string;
  category: ActionCategory;
  weaponClass?: WeaponClass;
  combo?: ActionCombo;
  styleVariant?: ActionStyleVariant;
  socialGroup?: SocialGroup;
  vfxRefs?: ActionVfxRef[];
  aliases?: string[];
}

export interface ActionTaxonomy {
  canonicalId: string;
  category: ActionCategory;
  weaponClass: WeaponClass;
  styleVariant: ActionStyleVariant;
  aliases: string[];
  combo?: ActionCombo;
  socialGroup?: SocialGroup;
  vfxRefs?: ActionVfxRef[];
}

export const SOCIAL_TAXONOMY: Readonly<Record<SocialGroup, readonly { id: string; aliases: readonly string[] }[]>> = {
  greet: [
    { id: 'bow', aliases: ['uni_bow_greet'] },
    { id: 'wave', aliases: ['uni_wave_beckon'] },
    { id: 'chat', aliases: ['uni_chat'] },
    { id: 'argue', aliases: ['uni_argue'] },
  ],
  expression: [
    { id: 'happy', aliases: ['uni_happy'] },
    { id: 'clap', aliases: ['uni_clap_cheer'] },
    { id: 'sad', aliases: ['uni_sad_sigh'] },
    { id: 'surprised', aliases: ['uni_surprised'] },
  ],
  activity: [
    { id: 'eat', aliases: ['uni_eat_bowl'] },
    { id: 'snack', aliases: ['uni_snack'] },
    { id: 'toast', aliases: ['uni_toast_tea'] },
  ],
  rest: [
    { id: 'stretch', aliases: ['uni_stretch_yawn'] },
    { id: 'nap', aliases: ['uni_nap_desk'] },
    { id: 'sleep', aliases: ['uni_sleep_bed'] },
  ],
};

const SOCIAL_GROUP_BY_ID: Readonly<Record<string, SocialGroup>> = Object.fromEntries(
  (Object.keys(SOCIAL_TAXONOMY) as SocialGroup[]).flatMap((socialGroup) =>
    SOCIAL_TAXONOMY[socialGroup].map(({ id }) => [id, socialGroup] as const),
  ),
);

export const LEGACY_ACTION_ALIASES: Readonly<Record<string, string>> = {
  idle: 'idle',
  walk: 'walk',
  run: 'run',
  walk_exhausted: 'walk_exhausted',
  skid: 'skid',
  jump: 'jump',
  fall: 'fall',
  roll: 'roll',
  guard: 'guard',
  parry_recoil: 'parry_recoil',
  hit: 'hit',
  death: 'death',
  attack: 'attack',
  attack_unarmed: 'attack_unarmed',
  attack_sword_1: 'attack_sword_1',
  attack_sword_2: 'attack_sword_2',
  attack_sword_3: 'attack_sword_3',
  attack_heavy: 'attack_heavy',
  attack_heavy_1: 'attack_heavy_1',
  attack_heavy_2: 'attack_heavy_2',
  attack_heavy_spin: 'attack_heavy_spin',
  attack_bow: 'attack_bow',
  attack_bow_1: 'attack_bow_1',
  attack_bow_2: 'attack_bow_2',
  attack_bow_3: 'attack_bow_3',
  attack_staff: 'attack_staff',
  attack_polearm: 'attack_polearm',
  attack_dual: 'attack_dual',
  attack_vera_lantern: 'lantern_swing',
  attack_vera_rapier: 'rapier_thrust',
  attack_vera_scythe: 'scythe_cleave',
  attack_vera_whip: 'whip_arc',
  idle_stk: 'idle',
  walk_stk: 'walk',
  attack_stk: 'attack',
  ...Object.fromEntries(
    (Object.keys(SOCIAL_TAXONOMY) as SocialGroup[]).flatMap((socialGroup) =>
      SOCIAL_TAXONOMY[socialGroup].flatMap(({ id, aliases }) =>
        aliases.map((alias) => [alias, id] as const),
      ),
    ),
  ),
};

export const VFX_ID_ALIASES: Readonly<Record<string, string>> = {
  vfx_mercury_rapier_thrust: 'vfx_silver_rapier_thrust',
  vfx_mercury_reabsorb: 'vfx_silver_reabsorb',
  vfx_mercury_scythe_cleave: 'vfx_silver_scythe_cleave',
  vfx_mercury_whip_arc: 'vfx_silver_whip_arc',
};

const COMBO_CHAINS = {
  sword: ['attack_sword_1', 'attack_sword_2', 'attack_sword_3'],
  heavy: ['attack_heavy', 'attack_heavy_1', 'attack_heavy_2', 'attack_heavy_spin'],
  bow: ['attack_bow', 'attack_bow_1', 'attack_bow_2', 'attack_bow_3'],
} as const;

const COMBO_BY_ACTION: Readonly<Record<string, ActionCombo>> = Object.fromEntries(
  (Object.keys(COMBO_CHAINS) as (keyof typeof COMBO_CHAINS)[]).flatMap((group) =>
    COMBO_CHAINS[group].map((id, index) => {
      const next = COMBO_CHAINS[group][index + 1];
      return [id, {
        group,
        step: index + 1,
        total: COMBO_CHAINS[group].length,
        ...(next === undefined ? {} : { next }),
      }] as const;
    }),
  ),
);

const CATEGORY_BY_CANONICAL: Readonly<Record<string, ActionCategory>> = {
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
  cast: 'combat',
  lantern_swing: 'combat',
  rapier_thrust: 'combat',
  scythe_cleave: 'combat',
  whip_arc: 'combat',
};

const WEAPON_CLASS_BY_ACTION: Readonly<Record<string, WeaponClass>> = {
  attack_unarmed: 'unarmed',
  attack_staff: 'staff',
  attack_polearm: 'polearm',
  attack_dual: 'dual',
  attack_vera_lantern: 'lantern',
  attack_vera_rapier: 'rapier',
  attack_vera_scythe: 'scythe',
  attack_vera_whip: 'whip',
  lantern_swing: 'lantern',
  rapier_thrust: 'rapier',
  scythe_cleave: 'scythe',
  whip_arc: 'whip',
};

function inferWeaponClass(actionId: string, canonicalId: string): WeaponClass {
  const explicit = (Object.hasOwn(WEAPON_CLASS_BY_ACTION, canonicalId) ? WEAPON_CLASS_BY_ACTION[canonicalId] : undefined)
    ?? (Object.hasOwn(WEAPON_CLASS_BY_ACTION, actionId) ? WEAPON_CLASS_BY_ACTION[actionId] : undefined);
  if (explicit !== undefined) return explicit;
  if (/^attack_sword(?:_|$)/.test(canonicalId) || /^attack_sword(?:_|$)/.test(actionId)) return 'sword';
  if (/^attack_heavy/.test(canonicalId) || /^attack_heavy/.test(actionId)) return 'heavy';
  if (/^attack_bow(?:_|$)/.test(canonicalId) || /^attack_bow(?:_|$)/.test(actionId)) return 'bow';
  return 'any';
}

export function inferActionTaxonomy(actionId: string, spec?: ActionTaxonomySpec): ActionTaxonomy {
  const canonicalId = spec?.canonicalId
    ?? (Object.hasOwn(LEGACY_ACTION_ALIASES, actionId) ? LEGACY_ACTION_ALIASES[actionId] : undefined)
    ?? actionId;
  const inferredSocialGroup = Object.hasOwn(SOCIAL_GROUP_BY_ID, canonicalId) ? SOCIAL_GROUP_BY_ID[canonicalId] : undefined;
  const inferredCategory = Object.hasOwn(CATEGORY_BY_CANONICAL, canonicalId) ? CATEGORY_BY_CANONICAL[canonicalId] : undefined;
  const category = spec?.category ?? (inferredSocialGroup !== undefined
    ? 'social'
    : inferredCategory ?? (canonicalId.startsWith('attack') || actionId.startsWith('attack') ? 'combat' : 'locomotion'));
  const combo = spec?.combo
    ?? (Object.hasOwn(COMBO_BY_ACTION, canonicalId) ? COMBO_BY_ACTION[canonicalId] : undefined)
    ?? (Object.hasOwn(COMBO_BY_ACTION, actionId) ? COMBO_BY_ACTION[actionId] : undefined);
  const socialGroup = category === 'social' ? spec?.socialGroup ?? inferredSocialGroup : undefined;
  const styleVariant = spec?.styleVariant ?? (actionId.endsWith('_stk') || canonicalId.endsWith('_stk') ? 'sticker' : 'default');
  const aliases = spec?.aliases ?? (actionId === canonicalId ? [actionId] : [actionId, canonicalId]);

  return {
    canonicalId,
    category,
    weaponClass: spec?.weaponClass ?? inferWeaponClass(actionId, canonicalId),
    styleVariant,
    aliases,
    ...(combo === undefined ? {} : { combo }),
    ...(socialGroup === undefined ? {} : { socialGroup }),
    ...(spec?.vfxRefs === undefined ? {} : { vfxRefs: spec.vfxRefs }),
  };
}

export function resolveActionId(bundle: RigCharacterBundle, idOrAlias: string): string | null {
  if (Object.hasOwn(bundle.actions, idOrAlias)) return idOrAlias;
  const canonicalId = Object.hasOwn(LEGACY_ACTION_ALIASES, idOrAlias)
    ? LEGACY_ACTION_ALIASES[idOrAlias]
    : idOrAlias;
  if (Object.hasOwn(bundle.actions, canonicalId)) return canonicalId;

  for (const [id, action] of Object.entries(bundle.actions)) {
    if (inferActionTaxonomy(id, action.taxonomy).canonicalId === canonicalId) return id;
  }
  for (const [id, action] of Object.entries(bundle.actions)) {
    const taxonomy = inferActionTaxonomy(id, action.taxonomy);
    if (taxonomy.aliases.includes(idOrAlias) || taxonomy.aliases.includes(canonicalId)) return id;
  }
  return null;
}

export function listActionsByCategory(bundle: RigCharacterBundle): Partial<Record<ActionCategory, string[]>> {
  const result: Partial<Record<ActionCategory, string[]>> = {};
  for (const [id, action] of Object.entries(bundle.actions)) {
    const category = inferActionTaxonomy(id, action.taxonomy).category;
    const ids = result[category];
    if (ids === undefined) result[category] = [id];
    else ids.push(id);
  }
  return result;
}

export function getComboChain(bundle: RigCharacterBundle, actionId: string): string[] {
  const resolvedId = resolveActionId(bundle, actionId);
  if (resolvedId === null) return [actionId];
  const combo = inferActionTaxonomy(resolvedId, bundle.actions[resolvedId]!.taxonomy).combo;
  if (combo === undefined) return [resolvedId];

  return Object.entries(bundle.actions)
    .map(([id, action]) => ({ id, taxonomy: inferActionTaxonomy(id, action.taxonomy) }))
    .filter(({ taxonomy }) => taxonomy.combo?.group === combo.group)
    .sort((left, right) => left.taxonomy.combo!.step - right.taxonomy.combo!.step)
    .map(({ id }) => id);
}

export type ActionIntent = ActionCategory | 'attack' | 'attack_heavy' | 'cast' | 'guard' | 'parry_recoil' | 'hit' | 'death' | 'idle' | 'walk' | 'run' | 'jump';

export interface PlayIntentOptions {
  actionId?: string;
  socialGroup?: SocialGroup;
  styleVariant?: ActionStyleVariant;
}
