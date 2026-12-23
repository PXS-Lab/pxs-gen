import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  LEGACY_ACTION_ALIASES,
  VFX_ID_ALIASES,
  SOCIAL_TAXONOMY,
  createRigPlayer,
  evaluateActionAvailability,
  getComboChain,
  inferActionRequirements,
  inferActionTaxonomy,
  listActionsByCategory,
  resolveActionId,
  type ActionCategory,
  type ActionIntent,
  type ActionStyleVariant,
  type ActionTaxonomySpec,
  type ActionVfxRef,
  type EquipmentSlotLoadout,
  type RigCharacterBundle,
  type SerializedAction,
  type SerializedGear,
  type SocialGroup,
  type WeaponClass,
} from '../src/index.ts';

interface PaContract {
  id: string;
  canonicalId: string;
  category: ActionCategory;
  weaponClass: WeaponClass;
  styleVariant?: ActionStyleVariant;
}

const PA_CONTRACT: readonly PaContract[] = [
  { id: 'idle', canonicalId: 'idle', category: 'locomotion', weaponClass: 'any' },
  { id: 'walk', canonicalId: 'walk', category: 'locomotion', weaponClass: 'any' },
  { id: 'run', canonicalId: 'run', category: 'locomotion', weaponClass: 'any' },
  { id: 'walk_exhausted', canonicalId: 'walk_exhausted', category: 'locomotion', weaponClass: 'any' },
  { id: 'skid', canonicalId: 'skid', category: 'locomotion', weaponClass: 'any' },
  { id: 'jump', canonicalId: 'jump', category: 'locomotion', weaponClass: 'any' },
  { id: 'fall', canonicalId: 'fall', category: 'locomotion', weaponClass: 'any' },
  { id: 'roll', canonicalId: 'roll', category: 'locomotion', weaponClass: 'any' },
  { id: 'guard', canonicalId: 'guard', category: 'defense', weaponClass: 'any' },
  { id: 'parry_recoil', canonicalId: 'parry_recoil', category: 'defense', weaponClass: 'any' },
  { id: 'hit', canonicalId: 'hit', category: 'reaction', weaponClass: 'any' },
  { id: 'death', canonicalId: 'death', category: 'reaction', weaponClass: 'any' },
  { id: 'attack', canonicalId: 'attack', category: 'combat', weaponClass: 'any' },
  { id: 'attack_unarmed', canonicalId: 'attack_unarmed', category: 'combat', weaponClass: 'unarmed' },
  { id: 'attack_sword_1', canonicalId: 'attack_sword_1', category: 'combat', weaponClass: 'sword' },
  { id: 'attack_sword_2', canonicalId: 'attack_sword_2', category: 'combat', weaponClass: 'sword' },
  { id: 'attack_sword_3', canonicalId: 'attack_sword_3', category: 'combat', weaponClass: 'sword' },
  { id: 'attack_heavy', canonicalId: 'attack_heavy', category: 'combat', weaponClass: 'heavy' },
  { id: 'attack_heavy_1', canonicalId: 'attack_heavy_1', category: 'combat', weaponClass: 'heavy' },
  { id: 'attack_heavy_2', canonicalId: 'attack_heavy_2', category: 'combat', weaponClass: 'heavy' },
  { id: 'attack_heavy_spin', canonicalId: 'attack_heavy_spin', category: 'combat', weaponClass: 'heavy' },
  { id: 'attack_bow', canonicalId: 'attack_bow', category: 'combat', weaponClass: 'bow' },
  { id: 'attack_bow_1', canonicalId: 'attack_bow_1', category: 'combat', weaponClass: 'bow' },
  { id: 'attack_bow_2', canonicalId: 'attack_bow_2', category: 'combat', weaponClass: 'bow' },
  { id: 'attack_bow_3', canonicalId: 'attack_bow_3', category: 'combat', weaponClass: 'bow' },
  { id: 'attack_staff', canonicalId: 'attack_staff', category: 'combat', weaponClass: 'staff' },
  { id: 'attack_polearm', canonicalId: 'attack_polearm', category: 'combat', weaponClass: 'polearm' },
  { id: 'attack_dual', canonicalId: 'attack_dual', category: 'combat', weaponClass: 'dual' },
  { id: 'attack_vera_lantern', canonicalId: 'lantern_swing', category: 'combat', weaponClass: 'lantern' },
  { id: 'attack_vera_rapier', canonicalId: 'rapier_thrust', category: 'combat', weaponClass: 'rapier' },
  { id: 'attack_vera_scythe', canonicalId: 'scythe_cleave', category: 'combat', weaponClass: 'scythe' },
  { id: 'attack_vera_whip', canonicalId: 'whip_arc', category: 'combat', weaponClass: 'whip' },
  { id: 'idle_stk', canonicalId: 'idle', category: 'locomotion', weaponClass: 'any', styleVariant: 'sticker' },
  { id: 'walk_stk', canonicalId: 'walk', category: 'locomotion', weaponClass: 'any', styleVariant: 'sticker' },
  { id: 'attack_stk', canonicalId: 'attack', category: 'combat', weaponClass: 'any', styleVariant: 'sticker' },
];

const SOCIAL_CONTRACT = {
  greet: [
    { id: 'bow', alias: 'uni_bow_greet' },
    { id: 'wave', alias: 'uni_wave_beckon' },
    { id: 'chat', alias: 'uni_chat' },
    { id: 'argue', alias: 'uni_argue' },
  ],
  expression: [
    { id: 'happy', alias: 'uni_happy' },
    { id: 'clap', alias: 'uni_clap_cheer' },
    { id: 'sad', alias: 'uni_sad_sigh' },
    { id: 'surprised', alias: 'uni_surprised' },
  ],
  activity: [
    { id: 'eat', alias: 'uni_eat_bowl' },
    { id: 'snack', alias: 'uni_snack' },
    { id: 'toast', alias: 'uni_toast_tea' },
  ],
  rest: [
    { id: 'stretch', alias: 'uni_stretch_yawn' },
    { id: 'nap', alias: 'uni_nap_desk' },
    { id: 'sleep', alias: 'uni_sleep_bed' },
  ],
} as const satisfies Readonly<Record<SocialGroup, readonly { id: string; alias: string }[]>>;

const NB3_CONTRACT = (Object.keys(SOCIAL_CONTRACT) as (keyof typeof SOCIAL_CONTRACT)[]).flatMap((socialGroup) =>
  SOCIAL_CONTRACT[socialGroup].map(({ id, alias }) => ({
    id: alias,
    canonicalId: id,
    category: 'social' as const,
    socialGroup,
  })),
);

const ALL_CONTRACT = [...PA_CONTRACT, ...NB3_CONTRACT];

const VERA_CONTRACT = [
  { legacyId: 'attack_vera_lantern', canonicalId: 'lantern_swing', weaponClass: 'lantern' },
  { legacyId: 'attack_vera_rapier', canonicalId: 'rapier_thrust', weaponClass: 'rapier' },
  { legacyId: 'attack_vera_scythe', canonicalId: 'scythe_cleave', weaponClass: 'scythe' },
  { legacyId: 'attack_vera_whip', canonicalId: 'whip_arc', weaponClass: 'whip' },
] as const satisfies readonly { legacyId: string; canonicalId: string; weaponClass: WeaponClass }[];

const VFX_CONTRACT = {
  vfx_mercury_rapier_thrust: 'vfx_silver_rapier_thrust',
  vfx_mercury_reabsorb: 'vfx_silver_reabsorb',
  vfx_mercury_scythe_cleave: 'vfx_silver_scythe_cleave',
  vfx_mercury_whip_arc: 'vfx_silver_whip_arc',
} as const;

const COMBO_CONTRACT = {
  sword: ['attack_sword_1', 'attack_sword_2', 'attack_sword_3'],
  heavy: ['attack_heavy', 'attack_heavy_1', 'attack_heavy_2', 'attack_heavy_spin'],
  bow: ['attack_bow', 'attack_bow_1', 'attack_bow_2', 'attack_bow_3'],
} as const;

const SIDE = JSON.parse(
  readFileSync(new URL('../../workspace/rigs/side_chibi_64_mvp/rig.json', import.meta.url), 'utf8'),
) as RigCharacterBundle;
const ACTION_TEMPLATE = SIDE.actions.idle!;

type BundleEntry = readonly [id: string, taxonomy?: ActionTaxonomySpec];

function makeBundle(
  entries: readonly BundleEntry[],
  weapons: Record<string, SerializedGear> = {},
): RigCharacterBundle {
  return {
    ...SIDE,
    id: 'action-taxonomy-test',
    actions: Object.fromEntries(entries.map(([id, taxonomy]) => [
      id,
      { ...ACTION_TEMPLATE, id, ...(taxonomy === undefined ? {} : { taxonomy }) },
    ])) as Record<string, SerializedAction>,
    weapons,
    hats: {},
    outfits: {},
    defaultOutfit: undefined,
    telemetry: {},
    slotOverrides: undefined,
    slotSchema: undefined,
  };
}

function makeWeapon(id: string, weaponClass?: WeaponClass): SerializedGear {
  const base = structuredClone(SIDE.weapons.spirit_grimoire!);
  delete base.weaponClass;
  delete base.grip;
  delete base.compatibleSlots;
  return {
    ...base,
    id,
    label: id,
    socket: 'hand_R',
    ...(weaponClass === undefined ? {} : { weaponClass }),
  };
}

test('legacy aliases and inference cover all 35 PA action IDs', () => {
  for (const expected of PA_CONTRACT) {
    assert.equal(LEGACY_ACTION_ALIASES[expected.id], expected.canonicalId, expected.id);
    const taxonomy = inferActionTaxonomy(expected.id);
    assert.equal(taxonomy.canonicalId, expected.canonicalId, expected.id);
    assert.equal(taxonomy.category, expected.category, expected.id);
    assert.equal(taxonomy.weaponClass, expected.weaponClass, expected.id);
    assert.equal(taxonomy.styleVariant, expected.styleVariant ?? 'default', expected.id);
    assert.ok(taxonomy.aliases.includes(expected.id), `${expected.id} remains an alias`);
    assert.equal(taxonomy.socialGroup, undefined, expected.id);
  }
});

test('cast defaults to combat with any weapon class', () => {
  const taxonomy = inferActionTaxonomy('cast');
  assert.equal(taxonomy.canonicalId, 'cast');
  assert.equal(taxonomy.category, 'combat');
  assert.equal(taxonomy.weaponClass, 'any');
});

test('canonical Vera IDs and all four VFX aliases are character-name-free', () => {
  for (const expected of VERA_CONTRACT) {
    assert.equal(LEGACY_ACTION_ALIASES[expected.legacyId], expected.canonicalId);
    const legacy = inferActionTaxonomy(expected.legacyId);
    const canonical = inferActionTaxonomy(expected.canonicalId);
    assert.equal(legacy.canonicalId, expected.canonicalId);
    assert.equal(canonical.canonicalId, expected.canonicalId);
    assert.equal(legacy.weaponClass, expected.weaponClass);
    assert.equal(canonical.weaponClass, expected.weaponClass);
    assert.ok(legacy.aliases.includes(expected.legacyId));
  }

  for (const [legacyId, canonicalId] of Object.entries(VFX_CONTRACT)) {
    assert.equal(VFX_ID_ALIASES[legacyId], canonicalId);
  }
});

test('sticker style is inferred from _stk IDs and explicit style overrides win', () => {
  for (const id of ['idle_stk', 'walk_stk', 'attack_stk']) {
    assert.equal(inferActionTaxonomy(id).styleVariant, 'sticker', id);
  }
  assert.equal(inferActionTaxonomy('idle').styleVariant, 'default');
  assert.equal(inferActionTaxonomy('custom_stk', { category: 'locomotion' }).styleVariant, 'sticker');
  assert.equal(
    inferActionTaxonomy('idle_stk', { category: 'locomotion', styleVariant: 'default' }).styleVariant,
    'default',
  );
});

test('social taxonomy exposes four groups and all 14 NB3 aliases', () => {
  assert.deepEqual(Object.keys(SOCIAL_TAXONOMY).sort(), Object.keys(SOCIAL_CONTRACT).sort());

  for (const socialGroup of Object.keys(SOCIAL_CONTRACT) as (keyof typeof SOCIAL_CONTRACT)[]) {
    const expectedEntries = SOCIAL_CONTRACT[socialGroup];
    const actualEntries: readonly { id: string; aliases: readonly string[] }[] = SOCIAL_TAXONOMY[socialGroup];
    assert.deepEqual(actualEntries.map(({ id }) => id), expectedEntries.map(({ id }) => id));
    for (const expected of expectedEntries) {
      const entry = actualEntries.find(({ id }) => id === expected.id);
      assert.ok(entry?.aliases.includes(expected.alias), expected.alias);
      const taxonomy = inferActionTaxonomy(expected.id);
      assert.equal(taxonomy.canonicalId, expected.id, expected.id);
      assert.equal(taxonomy.category, 'social', expected.id);
      assert.equal(taxonomy.weaponClass, 'any', expected.id);
      assert.equal(taxonomy.socialGroup, socialGroup, expected.id);
    }
  }

  for (const expected of NB3_CONTRACT) {
    assert.equal(LEGACY_ACTION_ALIASES[expected.id], expected.canonicalId, expected.id);
    const taxonomy = inferActionTaxonomy(expected.id);
    assert.equal(taxonomy.canonicalId, expected.canonicalId, expected.id);
    assert.equal(taxonomy.category, 'social', expected.id);
    assert.equal(taxonomy.socialGroup, expected.socialGroup, expected.id);
    assert.equal(taxonomy.weaponClass, 'any', expected.id);
    assert.equal(taxonomy.styleVariant, 'default', expected.id);
    assert.ok(taxonomy.aliases.includes(expected.id), `${expected.id} remains an alias`);
  }
});

test('explicit taxonomy preserves aliases and VFX refs while overriding inferred values', () => {
  const vfxRefs: ActionVfxRef[] = [
    { vfxId: 'vfx_silver_rapier_thrust', layer: 'front', triggerFrame: 2, endFrame: 5, anchor: 'hand_R', offset: { x: 14, y: 0 } },
    { vfxId: 'vfx_silver_reabsorb', layer: 'back', triggerFrame: 6, anchor: { x: 12, y: 8 }, offset: { x: -2, y: 3 } },
  ];
  const aliases = ['custom_rapier', 'legacy_custom_rapier'];
  const taxonomy = inferActionTaxonomy('attack_vera_rapier', {
    canonicalId: 'custom_rapier',
    category: 'combat',
    weaponClass: 'rapier',
    aliases,
    vfxRefs,
  });

  assert.equal(taxonomy.canonicalId, 'custom_rapier');
  assert.equal(taxonomy.category, 'combat');
  assert.equal(taxonomy.weaponClass, 'rapier');
  assert.equal(taxonomy.styleVariant, 'default');
  assert.deepEqual(taxonomy.aliases, aliases);
  assert.deepEqual(taxonomy.vfxRefs, vfxRefs);
  assert.equal(taxonomy.vfxRefs?.[0]!.anchor, 'hand_R');
  assert.deepEqual(taxonomy.vfxRefs?.[0]!.offset, { x: 14, y: 0 });
  assert.deepEqual(taxonomy.vfxRefs?.[1]!.anchor, { x: 12, y: 8 });
  assert.deepEqual(taxonomy.vfxRefs?.[1]!.offset, { x: -2, y: 3 });
  assert.equal(taxonomy.socialGroup, undefined);
  assert.equal(taxonomy.combo, undefined);

  const augmented = inferActionTaxonomy('attack_sword_1', { category: 'combat', vfxRefs });
  assert.deepEqual(augmented.combo, { group: 'sword', step: 1, total: 3, next: 'attack_sword_2' });
  assert.ok(augmented.aliases.includes('attack_sword_1'));
  assert.deepEqual(augmented.vfxRefs, vfxRefs);
  assert.deepEqual(augmented.vfxRefs?.map(({ anchor, offset }) => ({ anchor, offset })), [
    { anchor: 'hand_R', offset: { x: 14, y: 0 } },
    { anchor: { x: 12, y: 8 }, offset: { x: -2, y: 3 } },
  ]);
});

test('resolveActionId prefers exact keys, then canonical aliases, then per-action aliases', () => {
  const legacyOnly = makeBundle([['attack_vera_rapier'], ['uni_wave_beckon']]);
  assert.equal(resolveActionId(legacyOnly, 'rapier_thrust'), 'attack_vera_rapier');
  assert.equal(resolveActionId(legacyOnly, 'wave'), 'uni_wave_beckon');

  const canonicalOnly = makeBundle([['rapier_thrust'], ['wave']]);
  assert.equal(resolveActionId(canonicalOnly, 'attack_vera_rapier'), 'rapier_thrust');
  assert.equal(resolveActionId(canonicalOnly, 'uni_wave_beckon'), 'wave');

  const canonicalAndLegacy = makeBundle([['attack_vera_rapier'], ['rapier_thrust']]);
  assert.equal(resolveActionId(canonicalAndLegacy, 'attack_vera_rapier'), 'attack_vera_rapier');
  assert.equal(resolveActionId(canonicalAndLegacy, 'rapier_thrust'), 'rapier_thrust');

  const exactAlias = makeBundle([
    ['finisher'],
    ['custom_attack', { category: 'combat', aliases: ['finisher'] }],
  ]);
  assert.equal(resolveActionId(exactAlias, 'finisher'), 'finisher');

  const perActionAlias = makeBundle([
    ['custom_attack', { category: 'combat', aliases: ['finisher'] }],
  ]);
  assert.equal(resolveActionId(perActionAlias, 'finisher'), 'custom_attack');
  assert.equal(resolveActionId(perActionAlias, 'missing_alias'), null);
});

test('listActionsByCategory preserves bundle keys and order and omits empty categories', () => {
  const bundle = makeBundle([
    ['attack_sword_2'],
    ['idle'],
    ['uni_wave_beckon'],
    ['guard'],
    ['custom_walk', { category: 'locomotion', aliases: ['stroll'] }],
  ]);

  assert.deepEqual(listActionsByCategory(bundle), {
    combat: ['attack_sword_2'],
    locomotion: ['idle', 'custom_walk'],
    social: ['uni_wave_beckon'],
    defense: ['guard'],
  });
});

test('listActionsByCategory covers all five categories for the 49-action contract', () => {
  const bundle = makeBundle(ALL_CONTRACT.map(({ id }) => [id] as const));
  const listed = listActionsByCategory(bundle);

  assert.deepEqual(Object.keys(listed).sort(), ['combat', 'defense', 'locomotion', 'reaction', 'social']);
  for (const category of Object.keys(listed) as ActionCategory[]) {
    assert.deepEqual(
      listed[category],
      ALL_CONTRACT.filter((entry) => entry.category === category).map(({ id }) => id),
      category,
    );
  }
});

test('sword, heavy and bow inference exposes ordered combo metadata', () => {
  for (const [group, ids] of Object.entries(COMBO_CONTRACT)) {
    ids.forEach((id, index) => {
      const next = index + 1 < ids.length ? ids[index + 1] : undefined;
      assert.deepEqual(inferActionTaxonomy(id).combo, {
        group,
        step: index + 1,
        total: ids.length,
        ...(next === undefined ? {} : { next }),
      });
    });
  }
});

test('getComboChain orders playable keys and returns a singleton for non-combo actions', () => {
  const comboIds = Object.values(COMBO_CONTRACT).flat();
  const bundle = makeBundle([
    ...[...comboIds].reverse().map((id) => [id] as const),
    ['idle'],
  ]);

  for (const ids of Object.values(COMBO_CONTRACT)) {
    assert.deepEqual(getComboChain(bundle, ids[1]!), [...ids]);
  }
  assert.deepEqual(getComboChain(bundle, 'idle'), ['idle']);

  const partial = makeBundle([['attack_bow_3'], ['idle'], ['attack_bow_1']]);
  assert.deepEqual(getComboChain(partial, 'attack_bow_1'), ['attack_bow_1', 'attack_bow_3']);

  const explicit = makeBundle([
    ['finish_a', {
      category: 'combat',
      aliases: ['custom_finish'],
      combo: { group: 'custom', step: 2, total: 2, next: 'finish_b' },
    }],
    ['finish_b', {
      category: 'combat',
      combo: { group: 'custom', step: 1, total: 2, next: 'finish_a' },
    }],
  ]);
  assert.deepEqual(getComboChain(explicit, 'custom_finish'), ['finish_b', 'finish_a']);
});

test('playIntent routes attacks by sword, staff, bow and any fallback', () => {
  const bundle = makeBundle(
    [['attack'], ['attack_sword_1'], ['attack_staff'], ['attack_bow_1']],
    {
      sword: makeWeapon('sword', 'sword'),
      staff: makeWeapon('staff', 'staff'),
      bow: makeWeapon('bow', 'bow'),
      lantern: makeWeapon('lantern', 'lantern'),
      iron_sword: makeWeapon('iron_sword'),
      sword_looking_staff: makeWeapon('sword_looking_staff'),
      explicit_staff: makeWeapon('staff_looking_sword', 'staff'),
    },
  );
  const player = createRigPlayer(bundle);

  player.setWeapon('sword');
  player.playIntent('attack');
  assert.equal(player.step(0).actionId, 'attack_sword_1');

  player.setWeapon('staff');
  player.playIntent('attack');
  assert.equal(player.step(0).actionId, 'attack_staff');

  player.setWeapon('bow');
  player.playIntent('attack');
  assert.equal(player.step(0).actionId, 'attack_bow_1');

  player.setWeapon('lantern');
  player.playIntent('attack');
  assert.equal(player.step(0).actionId, 'attack');

  player.setWeapon(null);
  player.playIntent('combat');
  assert.equal(player.step(0).actionId, 'attack');

  player.setWeapon('iron_sword');
  player.playIntent('attack');
  assert.equal(player.step(0).actionId, 'attack_sword_1');

  player.setWeapon('sword_looking_staff');
  player.playIntent('attack');
  assert.equal(player.step(0).actionId, 'attack_staff');

  player.setWeapon('explicit_staff');
  player.playIntent('attack');
  assert.equal(player.step(0).actionId, 'attack_staff');

  player.playIntent('attack', { actionId: 'attack_bow_1' });
  assert.equal(player.step(0).actionId, 'attack_bow_1');
});

test('playIntent resolves canonical non-combat intents instead of category order', () => {
  const bundle = makeBundle([
    ['walk'],
    ['run'],
    ['jump'],
    ['guard'],
    ['parry_recoil'],
    ['hit'],
    ['death'],
    ['attack_heavy'],
    ['custom_cast', { category: 'combat', canonicalId: 'cast', weaponClass: 'staff' }],
  ]);
  const player = createRigPlayer(bundle);
  const cases: readonly [ActionIntent, string][] = [
    ['walk', 'walk'],
    ['run', 'run'],
    ['jump', 'jump'],
    ['guard', 'guard'],
    ['parry_recoil', 'parry_recoil'],
    ['hit', 'hit'],
    ['death', 'death'],
    ['attack_heavy', 'attack_heavy'],
    ['cast', 'custom_cast'],
    ['locomotion', 'walk'],
    ['combat', 'attack_heavy'],
  ];

  for (const [intent, expectedId] of cases) {
    player.playIntent(intent);
    assert.equal(player.step(0).actionId, expectedId, intent);
  }
});

test('playIntent applies social group and style filters', () => {
  const bundle = makeBundle([
    ['uni_happy'],
    ['idle'],
    ['idle_stk'],
    ['walk'],
    ['walk_stk'],
    ['uni_stretch_yawn'],
  ]);
  const player = createRigPlayer(bundle);

  player.playIntent('social', { socialGroup: 'expression' });
  assert.equal(player.step(0).actionId, 'uni_happy');

  player.playIntent('social', { socialGroup: 'rest' });
  assert.equal(player.step(0).actionId, 'uni_stretch_yawn');

  player.playIntent('locomotion', { styleVariant: 'sticker' });
  assert.equal(player.step(0).actionId, 'idle_stk');

  assert.throws(
    () => player.playIntent('social', { socialGroup: 'activity' }),
    /Unknown intent: social/,
  );
});

test('playIntent refuses unknown intents and categories with no matching action', () => {
  const player = createRigPlayer(makeBundle([['idle'], ['attack']]));

  assert.throws(() => player.playIntent('dance' as ActionIntent), /Unknown intent: dance/);
  assert.throws(() => player.playIntent('reaction'), /Unknown intent: reaction/);
  assert.throws(() => player.playIntent('social'), /Unknown intent: social/);
});

test('direct play and taxonomy-free bundles remain backward compatible', () => {
  const bundle = makeBundle(
    [['idle'], ['walk'], ['attack'], ['attack_sword_1'], ['attack_vera_rapier']],
    { iron_sword: makeWeapon('iron_sword') },
  );
  const player = createRigPlayer(bundle);

  player.play('walk');
  assert.equal(player.step(0).actionId, 'walk');
  player.play('rapier_thrust');
  assert.equal(player.step(0).actionId, 'attack_vera_rapier');
  player.play('attack_vera_rapier');
  assert.equal(player.step(0).actionId, 'attack_vera_rapier');
  assert.throws(() => player.play('missing'), /Unknown action: missing/);

  player.setWeapon('iron_sword');
  player.playIntent('attack');
  assert.equal(player.step(0).actionId, 'attack_sword_1');
  player.playIntent('walk');
  assert.equal(player.step(0).actionId, 'walk');
});

test('inherited object property names are not action aliases', () => {
  const bundle = makeBundle([['idle']]);
  for (const id of ['toString', 'constructor', 'valueOf', '__proto__']) {
    const taxonomy = inferActionTaxonomy(id);
    assert.equal(taxonomy.canonicalId, id, id);
    assert.equal(taxonomy.category, 'locomotion', id);
    assert.equal(taxonomy.weaponClass, 'any', id);
    assert.equal(taxonomy.socialGroup, undefined, id);
    assert.equal(taxonomy.combo, undefined, id);
    assert.equal(resolveActionId(bundle, id), null, id);

    const explicit = inferActionTaxonomy('custom', { category: 'locomotion', canonicalId: id });
    assert.equal(explicit.weaponClass, 'any', id);
    assert.equal(explicit.combo, undefined, id);
  }
});

test('playIntent attack excludes cast while combat includes it', () => {
  const player = createRigPlayer(makeBundle([
    ['cast'],
    ['custom_cast', { category: 'combat', canonicalId: 'cast' }],
    ['attack'],
  ]));

  player.playIntent('attack');
  assert.equal(player.step(0).actionId, 'attack');
  player.playIntent('combat');
  assert.equal(player.step(0).actionId, 'cast');
});

test('inherited weapon IDs fall back to any during intent routing', () => {
  const player = createRigPlayer(makeBundle(
    [['attack'], ['attack_sword_1']],
    { sword: makeWeapon('sword', 'sword') },
  ));

  for (const id of ['constructor', '__proto__']) {
    player.setWeapon(id);
    player.playIntent('attack');
    assert.equal(player.step(0).actionId, 'attack', id);
  }
});

test('inferActionRequirements encodes the locked Gate 0 DNF matrix', () => {
  const infer = (actionId: string) => inferActionRequirements(actionId, inferActionTaxonomy(actionId));

  assert.deepEqual(infer('attack_unarmed'), [[{ slot: 'hand_R', state: 'empty' }, { slot: 'hand_L', state: 'empty' }]]);
  assert.deepEqual(infer('attack_dual'), [[{ slot: 'hand_R', state: 'dual' }, { slot: 'hand_L', state: 'dual' }]]);
  assert.deepEqual(infer('cast'), [
    [{ slot: 'weapon_float', state: 'any_equipped' }],
    [{ slot: 'hand_R', state: ['staff', 'lantern'] }],
    [{ slot: 'hand_L', state: 'lantern' }],
  ]);
  for (const lanternId of ['attack_lantern_swing', 'lantern_swing', 'attack_vera_lantern']) {
    assert.deepEqual(
      infer(lanternId),
      [[{ slot: 'hand_R', state: 'lantern' }], [{ slot: 'hand_L', state: 'lantern' }]],
      lanternId,
    );
  }
  for (const swordId of ['attack_sword_1', 'attack_sword_3']) {
    assert.deepEqual(infer(swordId), [[{ slot: 'hand_R', state: 'sword' }]], swordId);
  }
  assert.deepEqual(infer('attack_heavy_spin'), [[{ slot: 'hand_R', state: 'heavy' }]]);
  assert.deepEqual(infer('attack_bow_2'), [[{ slot: 'hand_R', state: 'bow' }]]);
  assert.deepEqual(infer('attack_polearm'), [[{ slot: 'hand_R', state: 'polearm' }]]);
  assert.deepEqual(infer('attack_staff'), [[{ slot: 'hand_R', state: 'staff' }]]);
  for (const rapierId of ['attack_rapier_thrust', 'rapier_thrust', 'attack_vera_rapier']) {
    assert.deepEqual(infer(rapierId), [[{ slot: 'hand_R', state: 'rapier' }]], rapierId);
  }
  for (const scytheId of ['attack_scythe_cleave', 'scythe_cleave', 'attack_vera_scythe']) {
    assert.deepEqual(infer(scytheId), [[{ slot: 'hand_R', state: 'scythe' }]], scytheId);
  }
  for (const whipId of ['attack_whip_arc', 'whip_arc', 'attack_vera_whip']) {
    assert.deepEqual(infer(whipId), [[{ slot: 'hand_R', state: 'whip' }]], whipId);
  }
  assert.deepEqual(infer('attack'), [[{ slot: 'hand_R', state: 'any_equipped' }]]);
  assert.deepEqual(infer('attack_stk'), [[{ slot: 'hand_R', state: 'any_equipped' }]]);
  assert.equal(infer('idle'), undefined);
  assert.equal(infer('guard'), undefined);
  assert.equal(infer('uni_wave_beckon'), undefined);

  const explicit = [[{ slot: 'hand_L', state: 'lantern' as const }]] as const;
  const taxonomy = inferActionTaxonomy('attack_sword_1', { category: 'combat', requirements: explicit });
  assert.deepEqual(taxonomy.requirements, explicit);
  assert.deepEqual(inferActionRequirements('attack_sword_1', taxonomy), explicit);
});

test('evaluateActionAvailability resolves the full live-loadout matrix with metadata', () => {
  const weapons: Record<string, SerializedGear> = {
    iron_sword: { ...makeWeapon('iron_sword', 'sword'), grip: '1h' },
    twin_dagger: { ...makeWeapon('twin_dagger', 'dual'), grip: '1h' },
    great_blade: { ...makeWeapon('great_blade', 'heavy'), grip: '2h' },
    hunter_bow: { ...makeWeapon('hunter_bow', 'bow'), grip: '2h' },
    steel_halberd: { ...makeWeapon('steel_halberd', 'polearm'), grip: '2h' },
    crystal_staff: { ...makeWeapon('crystal_staff', 'staff'), grip: '1h' },
    silver_rapier: { ...makeWeapon('silver_rapier', 'rapier'), grip: '1h' },
    crescent_scythe: { ...makeWeapon('crescent_scythe', 'scythe'), grip: '2h' },
    silver_whip: { ...makeWeapon('silver_whip', 'whip'), grip: '1h' },
    soul_lantern: { ...makeWeapon('soul_lantern', 'lantern'), grip: '1h' },
    spirit_grimoire: { ...makeWeapon('spirit_grimoire', 'any'), grip: 'float' },
  };
  const bundle = makeBundle(
    [
      ['idle'],
      ['guard'],
      ['attack'],
      ['attack_unarmed'],
      ['attack_dual'],
      ['attack_sword_1'],
      ['attack_heavy'],
      ['attack_heavy_spin'],
      ['attack_bow'],
      ['attack_bow_2'],
      ['attack_polearm'],
      ['attack_staff'],
      ['attack_rapier_thrust'],
      ['attack_scythe_cleave'],
      ['attack_whip_arc'],
      ['attack_lantern_swing'],
      ['cast'],
    ],
    weapons,
  );
  const evaluate = (loadout: EquipmentSlotLoadout) => {
    const result = evaluateActionAvailability(bundle, loadout);
    return {
      unlocked: Object.fromEntries(result.unlocked.map(({ id, matchedBySlots }) => [id, matchedBySlots])),
      locked: Object.fromEntries(result.locked.map(({ id, missingReason }) => [id, missingReason])),
    };
  };

  const swordAndFloat = evaluate({ hand_R: 'iron_sword', weapon_float: 'spirit_grimoire' });
  assert.deepEqual(Object.keys(swordAndFloat.unlocked).sort(), ['attack', 'attack_sword_1', 'cast', 'guard', 'idle']);
  assert.deepEqual(swordAndFloat.unlocked.attack, ['hand_R']);
  assert.deepEqual(swordAndFloat.unlocked.attack_sword_1, ['hand_R']);
  assert.deepEqual(swordAndFloat.unlocked.cast, ['weapon_float']);
  assert.deepEqual(swordAndFloat.unlocked.idle, []);
  assert.deepEqual(swordAndFloat.unlocked.guard, []);
  assert.match(swordAndFloat.locked.attack_unarmed!, /hand_R must be empty \(current: iron_sword\)/);
  assert.match(swordAndFloat.locked.attack_dual!, /hand_R must be dual \(current: iron_sword \(sword\)\)/);
  assert.match(swordAndFloat.locked.attack_dual!, /hand_L must be dual \(current: empty\)/);
  assert.match(swordAndFloat.locked.attack_lantern_swing!, /hand_R must be lantern \(current: iron_sword \(sword\)\) or hand_L must be lantern \(current: empty\)/);

  const emptyHandsFloat = evaluate({ weapon_float: 'spirit_grimoire' });
  assert.deepEqual(emptyHandsFloat.unlocked.attack_unarmed, ['hand_R', 'hand_L']);
  assert.deepEqual(emptyHandsFloat.unlocked.cast, ['weapon_float']);
  assert.match(emptyHandsFloat.locked.attack!, /hand_R must be any_equipped \(current: empty\)/);
  assert.equal(emptyHandsFloat.unlocked.attack_sword_1, undefined);

  const mixedDual = evaluate({ hand_R: 'iron_sword', hand_L: 'twin_dagger' });
  assert.match(mixedDual.locked.attack_dual!, /hand_R must be dual/);
  const strictDual = evaluate({ hand_R: 'twin_dagger', hand_L: 'twin_dagger' });
  assert.deepEqual(strictDual.unlocked.attack_dual, ['hand_R', 'hand_L']);
  assert.deepEqual(evaluate({ hand_R: 'twin_dagger', hand_L: 'iron_sword' }).locked.attack_dual !== undefined, true);

  const rightLantern = evaluate({ hand_R: 'soul_lantern' });
  assert.deepEqual(rightLantern.unlocked.attack_lantern_swing, ['hand_R']);
  assert.deepEqual(rightLantern.unlocked.cast, ['hand_R']);
  const leftLantern = evaluate({ hand_L: 'soul_lantern' });
  assert.deepEqual(leftLantern.unlocked.attack_lantern_swing, ['hand_L']);
  assert.deepEqual(leftLantern.unlocked.cast, ['hand_L']);
  assert.deepEqual(evaluate({ hand_R: 'crystal_staff' }).unlocked.cast, ['hand_R']);

  const classCases: readonly [string, readonly string[]][] = [
    ['great_blade', ['attack_heavy', 'attack_heavy_spin']],
    ['hunter_bow', ['attack_bow', 'attack_bow_2']],
    ['steel_halberd', ['attack_polearm']],
    ['crystal_staff', ['attack_staff']],
    ['silver_rapier', ['attack_rapier_thrust']],
    ['crescent_scythe', ['attack_scythe_cleave']],
    ['silver_whip', ['attack_whip_arc']],
  ];
  for (const [itemId, expectedActions] of classCases) {
    const evaluation = evaluate({ hand_R: itemId });
    for (const actionId of expectedActions) {
      assert.deepEqual(evaluation.unlocked[actionId], ['hand_R'], `${itemId} unlocks ${actionId}`);
    }
    assert.deepEqual(evaluation.unlocked.attack, ['hand_R'], `${itemId} unlocks generic attack`);
    assert.equal(evaluation.unlocked.attack_sword_1, undefined, `${itemId} does not unlock sword combo`);
  }

  const explicitGuard = makeBundle([
    ['guard', { category: 'defense', requirements: [[{ slot: 'hand_R', state: 'any_equipped' }]] }],
  ], weapons);
  const explicitLocked = evaluateActionAvailability(explicitGuard, {});
  assert.deepEqual(explicitLocked.unlocked, []);
  assert.match(explicitLocked.locked[0]!.missingReason, /hand_R must be any_equipped \(current: empty\)/);
  const explicitUnlocked = evaluateActionAvailability(explicitGuard, { hand_R: 'iron_sword' });
  assert.deepEqual(explicitUnlocked.unlocked, [{ id: 'guard', matchedBySlots: ['hand_R'] }]);
  assert.deepEqual(explicitUnlocked.locked, []);
});

test('playIntent chooses unlocked actions first and keeps the legacy fallback when none unlock', () => {
  const weapons: Record<string, SerializedGear> = {
    iron_sword: { ...makeWeapon('iron_sword', 'sword'), grip: '1h' },
    soul_lantern: { ...makeWeapon('soul_lantern', 'lantern'), grip: '1h' },
    spirit_grimoire: { ...makeWeapon('spirit_grimoire', 'any'), grip: 'float' },
  };
  const bundle = makeBundle(
    [['idle'], ['attack_sword_1'], ['attack_unarmed'], ['attack_lantern_swing'], ['attack'], ['cast']],
    weapons,
  );
  const player = createRigPlayer(bundle);

  player.setOffHand('soul_lantern');
  player.playIntent('attack');
  assert.equal(player.step(0).actionId, 'attack_lantern_swing');

  player.setMainHand('iron_sword');
  player.setFloatWeapon('spirit_grimoire');
  player.setOffHand(null);
  player.playIntent('attack');
  assert.equal(player.step(0).actionId, 'attack_sword_1');
  player.playIntent('cast');
  assert.equal(player.step(0).actionId, 'cast');

  const legacy = createRigPlayer(makeBundle(
    [['attack_sword_1'], ['attack'], ['cast']],
    weapons,
  ));
  legacy.playIntent('attack');
  assert.equal(legacy.step(0).actionId, 'attack');
  legacy.playIntent('cast');
  assert.equal(legacy.step(0).actionId, 'cast');
  legacy.playIntent('attack', { actionId: 'attack_sword_1' });
  assert.equal(legacy.step(0).actionId, 'attack_sword_1');
});

test('playIntent attack selects attack_unarmed with empty hands even when weapon_float is occupied', () => {
  const bundle = makeBundle(
    [['attack'], ['attack_unarmed']],
    { spirit_grimoire: { ...makeWeapon('spirit_grimoire', 'any'), grip: 'float' } },
  );
  const player = createRigPlayer(bundle);
  player.playIntent('attack');
  assert.equal(player.step(0).actionId, 'attack_unarmed');

  player.setFloatWeapon('spirit_grimoire');
  player.play('attack');
  player.playIntent('attack');
  assert.equal(player.step(0).actionId, 'attack_unarmed');
});
