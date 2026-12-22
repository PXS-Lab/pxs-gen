import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  createRigPlayer,
  evaluateActionAvailability as runtimeEvaluateActionAvailability,
  inferActionRequirements as runtimeInferActionRequirements,
  inferActionTaxonomy,
  resolveSlotSchema as runtimeResolveSlotSchema,
  type ActionTaxonomy,
  type ActionTaxonomySpec,
  type BundleSlotSchema,
  type EquipmentSlotId,
  type EquipmentSlotLoadout,
  type RigCharacterBundle,
  type SerializedAction,
  type SerializedGear,
  type SerializedOutfitInfo,
  type WeaponClass,
} from '@pxs-gen/runtime';

interface AvailabilityResult {
  unlocked: { id: string; matchedBySlots: EquipmentSlotId[] }[];
  locked: { id: string; missingReason: string }[];
}

interface ViewerParityHelpers {
  resolveSlotSchema(bundle: Pick<RigCharacterBundle, 'slotSchema'>): BundleSlotSchema;
  inferActionRequirements(
    actionId: string,
    taxonomy?: ActionTaxonomy | ActionTaxonomySpec,
  ): unknown;
  evaluateActionAvailability(bundle: RigCharacterBundle, loadout: EquipmentSlotLoadout): AvailabilityResult;
  assignEquipmentSlot(
    bundle: RigCharacterBundle,
    loadout: EquipmentSlotLoadout,
    slotId: EquipmentSlotId,
    itemId: string | null,
  ): EquipmentSlotLoadout;
  resolveOutfitDefaults(outfitInfo?: Partial<SerializedOutfitInfo> | null): {
    coverage: string;
    headOcclude: string;
    suppressesHeadgear: boolean;
  };
}

async function loadViewerApp(): Promise<ViewerParityHelpers> {
  return import(new URL('../assets/app.js', import.meta.url).href) as Promise<ViewerParityHelpers>;
}

function loadRig(name: string): RigCharacterBundle {
  return JSON.parse(readFileSync(new URL(`../../workspace/rigs/${name}/rig.json`, import.meta.url), 'utf8')) as RigCharacterBundle;
}

const SIDE = loadRig('side_chibi_64_mvp');
const COZY = loadRig('cozy_48_pilot');
const QUAD = loadRig('quad_pet_64_shiba');
const ACTION_TEMPLATE = SIDE.actions.idle!;

const HANDLESS_QUAD_SCHEMA: BundleSlotSchema = {
  sockets: ['weapon_float', 'back', 'head_top'],
  equipmentSlots: [
    { id: 'weapon_float', label: 'Float Weapon', socket: 'weapon_float', kind: 'weapon', acceptsGrip: ['float'], defaultLayer: 'back' },
    { id: 'back', label: 'Back', socket: 'back', kind: 'back', defaultLayer: 'back' },
    { id: 'headgear', label: 'Headgear', socket: 'head_top', kind: 'hat', defaultLayer: 'front' },
  ],
  primaryWeaponSlot: 'weapon_float',
  supportsSwappableHead: false,
};

function makeWeapon(id: string, weaponClass?: WeaponClass, grip?: SerializedGear['grip']): SerializedGear {
  return {
    ...structuredClone(SIDE.weapons.iron_sword!),
    id,
    label: id,
    ...(weaponClass === undefined ? {} : { weaponClass }),
    ...(grip === undefined ? {} : { grip }),
  };
}

function makeBundle(
  entries: readonly (readonly [string, ActionTaxonomySpec?])[],
  weapons: Record<string, SerializedGear> = {},
  base: RigCharacterBundle = SIDE,
): RigCharacterBundle {
  return {
    ...structuredClone(base),
    id: 'viewer-parity-fixture',
    actions: Object.fromEntries(entries.map(([id, taxonomy]) => [
      id,
      { ...structuredClone(ACTION_TEMPLATE), id, ...(taxonomy === undefined ? {} : { taxonomy }) },
    ])) as Record<string, SerializedAction>,
    weapons,
    hats: {},
    outfits: {},
    defaultOutfit: undefined,
    telemetry: {},
    slotOverrides: undefined,
  };
}

function assertRgbaEqual(actual: { rgba: Uint8Array }, expected: { rgba: Uint8Array }, message: string): void {
  assert.equal(actual.rgba.length, expected.rgba.length, `${message}: length`);
  assert.deepEqual(actual.rgba, expected.rgba, message);
}

test('app.js keeps zero bare pxs-gen/* static imports', () => {
  const source = readFileSync(new URL('../assets/app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /(?:^|\n)\s*import\s+(?:[^'"]*from\s*)?['"]pxs-gen\//);
  assert.doesNotMatch(source, /\bfrom\s*['"]pxs-gen\//);
});

test('resolveSlotSchema matches runtime for legacy fallback and explicit handless quadruped schema', async () => {
  const app = await loadViewerApp();
  const legacy = structuredClone(SIDE);
  assert.equal(Object.hasOwn(legacy, 'slotSchema'), false);
  const runtimeLegacy = runtimeResolveSlotSchema(legacy);
  assert.deepEqual(app.resolveSlotSchema(legacy), runtimeLegacy);
  assert.strictEqual(app.resolveSlotSchema(legacy), app.resolveSlotSchema({}), 'fallback schema keeps singleton identity');
  assert.strictEqual(app.resolveSlotSchema(legacy), app.resolveSlotSchema(legacy), 'repeated calls return identical reference');
  assert.deepEqual(app.resolveSlotSchema(legacy).sockets, ['hand_R', 'hand_L', 'weapon_float', 'back', 'head_top']);
  assert.deepEqual(
    app.resolveSlotSchema(legacy).equipmentSlots.map((slot) => slot.id),
    ['hand_R', 'hand_L', 'weapon_float', 'headgear', 'back'],
  );
  assert.equal(app.resolveSlotSchema(legacy).primaryWeaponSlot, 'hand_R');
  assert.equal(app.resolveSlotSchema(legacy).supportsSwappableHead, false);

  const quad = { ...structuredClone(QUAD), slotSchema: structuredClone(HANDLESS_QUAD_SCHEMA) };
  assert.equal(app.resolveSlotSchema(quad), quad.slotSchema);
  assert.equal(app.resolveSlotSchema(quad), runtimeResolveSlotSchema(quad));
  assert.equal(app.resolveSlotSchema(quad).sockets.length, 3);
  assert.deepEqual(
    app.resolveSlotSchema(quad).equipmentSlots.map((slot) => slot.id),
    ['weapon_float', 'back', 'headgear'],
  );

  const nullSchema = { ...legacy, slotSchema: null } as unknown as RigCharacterBundle;
  assert.equal(app.resolveSlotSchema(nullSchema), app.resolveSlotSchema(legacy));
});

test('inferActionRequirements matches runtime across DNF matrix, aliases, non-combat, and explicit specs', async () => {
  const app = await loadViewerApp();
  const actionIds = [
    'idle', 'walk', 'run', 'jump', 'guard', 'parry_recoil', 'hit', 'death',
    'bow', 'wave', 'uni_bow_greet', 'uni_wave_beckon', 'happy', 'uni_happy',
    'attack', 'attack_stk', 'attack_unarmed', 'attack_dual', 'cast',
    'attack_sword_1', 'attack_sword_2', 'attack_sword_3', 'attack_sword_custom',
    'attack_heavy', 'attack_heavy_1', 'attack_heavy_spin', 'attack_bow', 'attack_bow_3',
    'attack_polearm', 'attack_staff',
    'attack_lantern_swing', 'lantern_swing', 'attack_vera_lantern',
    'attack_rapier_thrust', 'rapier_thrust', 'attack_vera_rapier',
    'attack_scythe_cleave', 'scythe_cleave', 'attack_vera_scythe',
    'attack_whip_arc', 'whip_arc', 'attack_vera_whip',
    'attack_unknown_future', 'toString', 'constructor',
  ];
  for (const id of actionIds) {
    assert.deepEqual(
      app.inferActionRequirements(id, undefined),
      runtimeInferActionRequirements(id, undefined as unknown as ActionTaxonomy),
      `no-taxonomy requirements for ${id}`,
    );
    const inferred = inferActionTaxonomy(id);
    assert.deepEqual(app.inferActionRequirements(id, inferred), runtimeInferActionRequirements(id, inferred), `inferred taxonomy for ${id}`);
  }

  const specs: (readonly [string, ActionTaxonomySpec])[] = [
    ['attack_sword_1', { category: 'locomotion' }],
    ['guard', { category: 'defense', requirements: [[{ slot: 'hand_R', state: 'any_equipped' }]] }],
    ['attack_dual', { category: 'combat', requirements: [] }],
    ['attack_sword_1', { category: 'combat', requirements: [[{ slot: 'hand_L', state: 'lantern' }]] }],
    ['custom_blade', { category: 'combat', aliases: ['custom_blade', 'attack_sword_2'] }],
    ['custom_dual', { category: 'combat', aliases: ['attack_dual'] }],
    ['uni_bow_greet', { category: 'social', canonicalId: 'uni_bow_greet' }],
    ['custom_cast', { category: 'combat', canonicalId: 'cast' }],
    ['attack_heavy_custom', { category: 'combat', aliases: [] }],
  ];
  for (const [id, spec] of specs) {
    assert.deepEqual(app.inferActionRequirements(id, spec), runtimeInferActionRequirements(id, spec), `explicit spec for ${id}`);
    const taxonomy = inferActionTaxonomy(id, spec);
    assert.deepEqual(app.inferActionRequirements(id, taxonomy), runtimeInferActionRequirements(id, taxonomy), `resolved taxonomy for ${id}`);
  }

  assert.equal(app.inferActionRequirements('attack_sword_1', { category: 'locomotion' }), undefined);
  assert.deepEqual(
    app.inferActionRequirements('guard', { category: 'defense', requirements: [[{ slot: 'hand_L', state: 'empty' }]] }),
    [[{ slot: 'hand_L', state: 'empty' }]],
  );
});

test('evaluateActionAvailability matches runtime for strict dual, cast OR clauses, unarmed float, and reason copy', async () => {
  const app = await loadViewerApp();
  const weapons: Record<string, SerializedGear> = {
    iron_sword: makeWeapon('iron_sword', 'sword', '1h'),
    twin_dagger: makeWeapon('twin_dagger', 'dual', '1h'),
    great_blade: makeWeapon('great_blade', 'heavy', '2h'),
    hunter_bow: makeWeapon('hunter_bow', 'bow', '2h'),
    steel_halberd: makeWeapon('steel_halberd', 'polearm', '2h'),
    crystal_staff: makeWeapon('crystal_staff', 'staff', '1h'),
    silver_rapier: makeWeapon('silver_rapier', 'rapier', '1h'),
    crescent_scythe: makeWeapon('crescent_scythe', 'scythe', '2h'),
    silver_whip: makeWeapon('silver_whip', 'whip', '1h'),
    soul_lantern: makeWeapon('soul_lantern', 'lantern', '1h'),
    spirit_grimoire: makeWeapon('spirit_grimoire', 'any', 'float'),
    token_class_bow: makeWeapon('ancient-hunter_bow-2', undefined, '1h'),
    token_any_gear: makeWeapon('unclassified_gadget', undefined, '1h'),
  };
  const actionIds = [
    'idle', 'walk', 'guard', 'hit', 'uni_wave_beckon',
    'attack', 'attack_unarmed', 'attack_dual', 'attack_sword_1', 'attack_sword_2',
    'attack_heavy', 'attack_heavy_spin', 'attack_bow', 'attack_polearm', 'attack_staff',
    'attack_lantern_swing', 'lantern_swing', 'attack_rapier_thrust', 'attack_scythe_cleave', 'attack_whip_arc', 'cast',
  ];
  const bundle = makeBundle(actionIds.map((id) => [id] as const), weapons);
  bundle.hats.lantern_hat = { ...makeWeapon('lantern_hat', 'lantern', 'offhand'), kind: 'hat', mount: 'headwear' };
  bundle.actions.custom_clause_order = {
    ...structuredClone(ACTION_TEMPLATE),
    id: 'custom_clause_order',
    taxonomy: {
      category: 'combat',
      requirements: [
        [
          { slot: 'hand_L', state: 'lantern' },
          { slot: 'hand_R', state: 'staff' },
          { slot: 'hand_L', state: 'lantern' },
        ],
        [{ slot: 'weapon_float', state: 'any_equipped' }],
      ],
    },
  };
  bundle.actions.empty_dnf = {
    ...structuredClone(ACTION_TEMPLATE),
    id: 'empty_dnf',
    taxonomy: { category: 'combat', requirements: [] },
  };
  bundle.actions.restricted_guard = {
    ...structuredClone(ACTION_TEMPLATE),
    id: 'restricted_guard',
    taxonomy: { category: 'defense', requirements: [[{ slot: 'hand_R', state: 'sword' }]] },
  };

  const loadouts: EquipmentSlotLoadout[] = [
    {},
    { hand_R: null, hand_L: null, weapon_float: null },
    { hand_R: 'iron_sword', weapon_float: 'spirit_grimoire' },
    { weapon_float: 'spirit_grimoire' },
    { weapon_float: 'iron_sword' },
    { hand_R: 'crystal_staff' },
    { hand_R: 'soul_lantern' },
    { hand_L: 'soul_lantern' },
    { hand_L: 'lantern_hat' },
    { hand_R: 'crystal_staff', hand_L: 'soul_lantern' },
    { hand_R: 'crystal_staff', hand_L: 'soul_lantern', weapon_float: 'spirit_grimoire' },
    { hand_R: 'iron_sword', hand_L: 'twin_dagger' },
    { hand_R: 'twin_dagger', hand_L: 'iron_sword' },
    { hand_R: 'twin_dagger', hand_L: 'twin_dagger' },
    { hand_R: 'token_class_bow' },
    { hand_R: 'token_any_gear' },
    { hand_R: 'missing_item' },
    { hand_R: 'toString' },
    { hand_R: 'constructor' },
    { hand_R: 'iron_sword', hand_L: 'soul_lantern' },
  ];

  for (const loadout of loadouts) {
    const expected = runtimeEvaluateActionAvailability(bundle, loadout);
    const actual = app.evaluateActionAvailability(bundle, loadout);
    assert.deepEqual(actual, expected, `availability mismatch for ${JSON.stringify(loadout)}`);
  }

  const swordAndFloat = app.evaluateActionAvailability(bundle, { hand_R: 'iron_sword', weapon_float: 'spirit_grimoire' });
  assert.ok(swordAndFloat.unlocked.some((entry) => entry.id === 'attack_sword_1' && entry.matchedBySlots.length === 1));
  assert.deepEqual(
    swordAndFloat.unlocked.find((entry) => entry.id === 'cast'),
    { id: 'cast', matchedBySlots: ['weapon_float'] },
    'cast prefers first matched OR clause slot order',
  );
  const staffAndLantern = app.evaluateActionAvailability(bundle, { hand_R: 'crystal_staff', hand_L: 'soul_lantern' });
  assert.deepEqual(staffAndLantern.unlocked.find((entry) => entry.id === 'cast'), { id: 'cast', matchedBySlots: ['hand_R'] });
  assert.deepEqual(staffAndLantern.unlocked.find((entry) => entry.id === 'custom_clause_order'), { id: 'custom_clause_order', matchedBySlots: ['hand_L', 'hand_R'] });

  const emptyHandsFloat = app.evaluateActionAvailability(bundle, { weapon_float: 'spirit_grimoire' });
  assert.deepEqual(emptyHandsFloat.unlocked.find((entry) => entry.id === 'attack_unarmed'), { id: 'attack_unarmed', matchedBySlots: ['hand_R', 'hand_L'] });

  const emptyDnf = emptyHandsFloat.locked.find((entry) => entry.id === 'empty_dnf');
  assert.deepEqual(emptyDnf, { id: 'empty_dnf', missingReason: 'no requirement clause is declared' });
});

test('assignEquipmentSlot matches createRigPlayer two-handed reservation and preserves weapon_float', async () => {
  const app = await loadViewerApp();
  const bundle = structuredClone(SIDE);
  bundle.weapons = {
    iron_sword: makeWeapon('iron_sword', 'sword', '1h'),
    dagger: makeWeapon('dagger', 'dual', '1h'),
    great_blade: makeWeapon('great_blade', 'heavy', '2h'),
    hunter_bow: makeWeapon('hunter_bow', 'bow', '2h'),
    float_grimoire: makeWeapon('float_grimoire', 'any', 'float'),
    float_two_hander: makeWeapon('float_two_hander', 'heavy', '2h'),
  };

  const steps: [EquipmentSlotId, string | null][] = [
    ['hand_L', 'dagger'],
    ['weapon_float', 'float_grimoire'],
    ['back', 'iron_sword'],
    ['hand_R', 'great_blade'],
    ['hand_R', 'iron_sword'],
    ['hand_L', 'dagger'],
    ['hand_R', 'hunter_bow'],
    ['hand_L', 'iron_sword'],
    ['hand_R', 'iron_sword'],
    ['hand_L', 'hunter_bow'],
    ['weapon_float', 'float_two_hander'],
    ['back', 'float_two_hander'],
    ['hand_R', 'dagger'],
    ['weapon_float', 'float_grimoire'],
    ['hand_L', null],
    ['hand_R', null],
    ['weapon_float', null],
  ];

  const player = createRigPlayer(bundle);
  let loadout: EquipmentSlotLoadout = {};
  for (const [slotId, itemId] of steps) {
    const previousLoadout = loadout;
    const snapshot = structuredClone(loadout);
    player.setSlot(slotId, itemId);
    loadout = app.assignEquipmentSlot(bundle, loadout, slotId, itemId);
    assert.deepEqual(loadout, player.getSlots(), `after setSlot(${slotId}, ${itemId})`);
    assert.deepEqual(previousLoadout, snapshot, 'assignEquipmentSlot must not mutate input loadout');
    assert.notEqual(loadout, previousLoadout, 'assignEquipmentSlot returns a fresh loadout object');
  }

  // Convenience setters produce the same loadout via pure helper transitions.
  const aliasPlayer = createRigPlayer(bundle);
  aliasPlayer.setFloatWeapon('float_grimoire');
  aliasPlayer.setOffHand('dagger');
  aliasPlayer.setMainHand('great_blade');
  let aliasLoadout = app.assignEquipmentSlot(bundle, {}, 'weapon_float', 'float_grimoire');
  aliasLoadout = app.assignEquipmentSlot(bundle, aliasLoadout, 'hand_L', 'dagger');
  aliasLoadout = app.assignEquipmentSlot(bundle, aliasLoadout, 'hand_R', 'great_blade');
  assert.deepEqual(aliasLoadout, aliasPlayer.getSlots());
  assert.equal(aliasLoadout.weapon_float, 'float_grimoire');
});

test('assignEquipmentSlot honors custom reservedByTwoHand specs and handless quadruped schema', async () => {
  const app = await loadViewerApp();
  const customBundle = structuredClone(SIDE);
  customBundle.weapons = {
    great_blade: makeWeapon('great_blade', 'heavy', '2h'),
    dagger: makeWeapon('dagger', 'dual', '1h'),
    buckler: { ...makeWeapon('buckler', undefined, 'offhand'), socket: 'back' },
  };
  customBundle.slotSchema = {
    sockets: ['hand_R', 'hand_L', 'weapon_float', 'back', 'head_top'],
    equipmentSlots: [
      { id: 'hand_R', label: 'Main Hand', socket: 'hand_R', kind: 'weapon', defaultLayer: 'front' },
      { id: 'hand_L', label: 'Off Hand', socket: 'hand_L', kind: 'weapon', defaultLayer: 'back' },
      { id: 'weapon_float', label: 'Float Weapon', socket: 'weapon_float', kind: 'weapon', defaultLayer: 'back' },
      { id: 'headgear', label: 'Headgear', socket: 'head_top', kind: 'hat', defaultLayer: 'front' },
      { id: 'back', label: 'Back', socket: 'back', kind: 'back', reservedByTwoHand: true, defaultLayer: 'back' },
    ],
    primaryWeaponSlot: 'hand_R',
    supportsSwappableHead: false,
  } satisfies BundleSlotSchema;

  const customPlayer = createRigPlayer(customBundle);
  let customLoadout: EquipmentSlotLoadout = {};
  for (const [slotId, itemId] of [
    ['hand_L', 'dagger'],
    ['back', 'buckler'],
    ['hand_R', 'great_blade'],
    ['hand_R', 'dagger'],
    ['hand_L', 'great_blade'],
  ] as [EquipmentSlotId, string | null][]) {
    customPlayer.setSlot(slotId, itemId);
    customLoadout = app.assignEquipmentSlot(customBundle, customLoadout, slotId, itemId);
    assert.deepEqual(customLoadout, customPlayer.getSlots());
  }
  assert.equal(customLoadout.hand_L, 'great_blade');
  assert.equal(customLoadout.hand_R, null);

  const leftOnlySchema: BundleSlotSchema = {
    ...customBundle.slotSchema,
    equipmentSlots: customBundle.slotSchema.equipmentSlots.filter((spec) => spec.id !== 'hand_R'),
  };
  const leftOnlyBundle = { ...customBundle, slotSchema: leftOnlySchema };
  const leftOnlyPlayer = createRigPlayer(leftOnlyBundle);
  leftOnlyPlayer.setSlot('hand_L', 'great_blade');
  const leftOnlyLoadout = app.assignEquipmentSlot(leftOnlyBundle, {}, 'hand_L', 'great_blade');
  assert.deepEqual(leftOnlyLoadout, leftOnlyPlayer.getSlots());
  assert.equal(Object.hasOwn(leftOnlyLoadout, 'hand_R'), false);

  const quad = { ...structuredClone(QUAD), slotSchema: structuredClone(HANDLESS_QUAD_SCHEMA) };
  quad.weapons.spirit_bell = makeWeapon('spirit_bell', 'any', 'float');
  const quadPlayer = createRigPlayer(quad);
  let quadLoadout: EquipmentSlotLoadout = {};
  for (const [slotId, itemId] of [
    ['back', 'mini_pack'],
    ['headgear', 'tiny_crown'],
    ['weapon_float', 'spirit_bell'],
  ] as [EquipmentSlotId, string | null][]) {
    quadPlayer.setSlot(slotId, itemId);
    quadLoadout = app.assignEquipmentSlot(quad, quadLoadout, slotId, itemId);
    assert.deepEqual(quadLoadout, quadPlayer.getSlots());
  }
  let playerError: string | undefined;
  try {
    quadPlayer.setSlot('hand_R', 'iron_sword');
  } catch (error) {
    playerError = (error as Error).message;
  }
  assert.throws(() => app.assignEquipmentSlot(quad, quadLoadout, 'hand_R', 'iron_sword'), (error: unknown) => {
    assert.equal((error as Error).message, playerError);
    return true;
  });
});

test('resolveOutfitDefaults matches runtime defaults and explicit overrides', async () => {
  const app = await loadViewerApp();
  const cases: (Partial<SerializedOutfitInfo> | undefined | null)[] = [
    undefined,
    null,
    {},
    { coverage: 'body' },
    { coverage: 'full_head' },
    { coverage: 'full_head', headOcclude: 'none', suppressesHeadgear: false },
    { coverage: 'full_head', headOcclude: 'top' },
    { coverage: 'body', headOcclude: 'full', suppressesHeadgear: true },
    { coverage: 'body', suppressesHeadgear: false },
  ];
  for (const outfitInfo of cases) {
    const coverage = outfitInfo?.coverage ?? 'body';
    const expected = {
      coverage,
      headOcclude: outfitInfo?.headOcclude ?? (coverage === 'full_head' ? 'full' : 'none'),
      suppressesHeadgear: outfitInfo?.suppressesHeadgear ?? (coverage === 'full_head'),
    };
    assert.deepEqual(app.resolveOutfitDefaults(outfitInfo), expected);
  }
});

test('full_head suppression and headgear restoration match createRigPlayer rendering', async () => {
  const app = await loadViewerApp();
  const bundle = structuredClone(SIDE);
  bundle.hats.cozy_hat = structuredClone(COZY.hats.cozy_hat!);
  bundle.outfits = {
    ...bundle.outfits,
    full_helm: { id: 'full_helm', label: 'Full Helm', coverage: 'full_head' },
    full_visible: { id: 'full_visible', label: 'Full Visible', coverage: 'full_head', headOcclude: 'top', suppressesHeadgear: false },
    body_full_occlude: { id: 'body_full_occlude', label: 'Body Full Occlude', coverage: 'body', headOcclude: 'full', suppressesHeadgear: false },
  };

  const referenceFrame = (outfitId: string | null, hatId: string | null) => {
    const player = createRigPlayer(bundle);
    player.setOutfit(outfitId);
    player.setHat(hatId);
    return player.renderFrame();
  };

  const selectedHat = 'cozy_hat';
  let loadout: EquipmentSlotLoadout = app.assignEquipmentSlot(bundle, {}, 'headgear', selectedHat);
  assert.equal(loadout.headgear, selectedHat);

  const sequence: (string | null)[] = [
    'adventurer_tunic',
    'full_helm',
    'adventurer_tunic',
    'full_visible',
    'body_full_occlude',
    'full_helm',
    'mage_robe',
  ];
  const player = createRigPlayer(bundle);
  player.setHat(selectedHat);
  const bodyWithHat = referenceFrame('adventurer_tunic', selectedHat);
  const fullHelmNoHat = referenceFrame('full_helm', null);

  for (const outfitId of sequence) {
    player.setOutfit(outfitId);
    const defaults = app.resolveOutfitDefaults(outfitId === null ? undefined : bundle.outfits?.[outfitId]);
    const expectedHat = defaults.suppressesHeadgear ? null : loadout.headgear ?? null;
    assertRgbaEqual(
      player.renderFrame(),
      referenceFrame(outfitId, expectedHat),
      `rendered frame matches helper-derived suppression for outfit ${String(outfitId)}`,
    );
    assert.equal(player.getSlots().headgear, selectedHat, 'outfit switch never clears selected headgear');
    assert.equal(loadout.headgear, selectedHat);
  }

  player.setOutfit('full_helm');
  assertRgbaEqual(player.renderFrame(), fullHelmNoHat, 'default full_head suppresses headgear');
  player.setOutfit('adventurer_tunic');
  assertRgbaEqual(player.renderFrame(), bodyWithHat, 'switching back to body outfit restores headgear pixels');

  player.setOutfit('full_visible');
  assertRgbaEqual(
    player.renderFrame(),
    referenceFrame('full_visible', selectedHat),
    'suppressesHeadgear false keeps headgear rendered under full_head',
  );
  assert.notDeepEqual(
    player.renderFrame().rgba,
    referenceFrame('full_visible', null).rgba,
    'unsuppressed headgear changes pixels',
  );
});
