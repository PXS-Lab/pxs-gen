import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  createRigPlayer,
  composeRigFrame,
  DEFAULT_Z_ORDER,
  evaluateActionAvailability as runtimeEvaluateActionAvailability,
  inferActionRequirements as runtimeInferActionRequirements,
  inferActionTaxonomy,
  renderIndexedLayer,
  renderIndexedSprite,
  resolveSlotSchema as runtimeResolveSlotSchema,
  sliceCellFrame,
  transcodeRigBundle,
  type ActionTaxonomy,
  type ActionTaxonomySpec,
  type Attachment,
  type BundleSlotSchema,
  type ComposeOptions,
  type EquipmentSlotId,
  type EquipmentSlotLoadout,
  type HairLayerSprites,
  type RigCharacterBundle,
  type RigPlayer,
  type RgbaSprite,
  type SocketId,
  type SerializedAction,
  type SerializedActionDirection,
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
  wardrobeSlotModels(bundle: RigCharacterBundle, loadout?: EquipmentSlotLoadout): WardrobeSlotModel[];
  slotEditorSlotChoices(bundle: RigCharacterBundle): { id: string; label: string; socket: string }[];
  supportsHairCalibration(bundle: RigCharacterBundle): boolean;
  supportsCarryMode(bundle: RigCharacterBundle): boolean;
  combatLoadoutModel(bundle: RigCharacterBundle, loadout?: EquipmentSlotLoadout): CombatModel;
  nextActionForLoadout(bundle: RigCharacterBundle, currentActionId: string, loadout?: EquipmentSlotLoadout): string;
  firstUnlockedCombatActionId(bundle: RigCharacterBundle, loadout?: EquipmentSlotLoadout): string | null;
  resolveLoadoutUrlParams(
    bundle: RigCharacterBundle,
    params: URLSearchParams | Record<string, string | undefined>,
  ): { loadout: EquipmentSlotLoadout; legacyCarryItemId: string | null };
  writeLoadoutUrlParams(
    search: URLSearchParams,
    state: { loadout: EquipmentSlotLoadout; legacyCarryItemId?: string | null },
  ): URLSearchParams;
  compactOverrides(source: unknown): { slots: Record<string, unknown> } & Record<string, unknown>;
  resolveSlotOverrideEntry(slotId: string, overrides: unknown): { all?: Record<string, unknown>; frames?: Record<string, Record<string, Record<string, unknown>>> } | undefined;
  resolveGearTransform(
    gear: SerializedGear,
    slotId: string,
    socket: { x: number; y: number; angleDeg: number; layer?: string },
    actionId: string,
    frameIndex: number,
    overrides: unknown,
  ): { offsetX: number; offsetY: number; dx: number; dy: number; rotationDeg: number; layer: string };
  slotDisplayOverrideValues(input: {
    target: string;
    slotId: string;
    scope: string;
    overrides: unknown;
    itemEntry?: unknown;
    actionId: string;
    frameIndex: number;
    baseAnchor: { x: number; y: number };
    baseLayer: string;
  }): Record<string, number | string>;
  headerStatsForBundle(bundle: RigCharacterBundle): { sockets: string } & Record<string, unknown>;
  resolveLoadoutAttachments(
    bundle: RigCharacterBundle,
    snapshot: {
      loadout: EquipmentSlotLoadout;
      action: string;
      outfit: string;
      overrides?: unknown;
      hairBangs?: boolean;
      hairBack?: boolean;
      hairTop?: boolean;
      legacyCarryItemId?: string | null;
    },
    frameIndex: number,
    sockets: Record<string, { x: number; y: number; angleDeg: number; z?: number; layer?: string }>,
  ): LoadoutResolution;
}

interface WardrobeSlotModel {
  slotId: string;
  label: string;
  socket: string;
  emptyLabel: string;
  visible: boolean;
  locked: boolean;
  lockReason: string;
  items: { id: string; label: string }[];
}

interface CombatModel {
  fields: { slotId: EquipmentSlotId; label: string; value: string | null; options: { value: string; label: string }[] }[];
  unlockedActions: { id: string; label: string; badge: string; matchedBySlots: EquipmentSlotId[] }[];
  lockedActions: { id: string; label: string; missingReason: string }[];
  lockedCount: number;
}

interface LoadoutResolution {
  attachments: {
    socketId: string;
    slotId: string;
    overrideSlotId: string;
    gear: SerializedGear;
    resolved: {
      offsetX: number;
      offsetY: number;
      anchor: { x: number; y: number };
      rotationDeg: number;
      layer: 'back' | 'front';
      scale: number;
      hairMode: 'helmet' | 'hat' | 'accessory';
    };
  }[];
  hair: {
    headOcclude: string;
    suppressesHeadgear: boolean;
    hatMode: string | null;
    showBangs: boolean;
    showBack: boolean;
    showTop: boolean;
  };
  suppressesHeadgear: boolean;
  headOcclude: string;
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
    ...(grip === undefined ? {} : { grip }),
  };
}

function makeBundle(
  entries: readonly (readonly [string, ActionTaxonomySpec?])[],
  weapons: Record<string, SerializedGear> = {},
  base: RigCharacterBundle = SIDE,
): RigCharacterBundle {
  const next = structuredClone(base);
  if (base === SIDE) delete next.slotSchema;
  return {
    ...next,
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
  delete legacy.slotSchema;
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
  delete bundle.slotSchema;
  bundle.weapons = {
    iron_sword: makeWeapon('iron_sword', 'sword', '1h'),
    off_sword: makeWeapon('off_sword', 'sword', '1h'),
    back_blade: makeWeapon('back_blade', 'sword', '1h'),
    dagger: makeWeapon('dagger', 'dual', '1h'),
    great_blade: makeWeapon('great_blade', 'heavy', '2h'),
    hunter_bow: makeWeapon('hunter_bow', 'bow', '2h'),
    float_grimoire: makeWeapon('float_grimoire', 'any', 'float'),
    float_two_hander: makeWeapon('float_two_hander', 'heavy', '2h'),
    back_two_hander: makeWeapon('back_two_hander', 'heavy', '2h'),
  };

  const steps: [EquipmentSlotId, string | null][] = [
    ['hand_L', 'dagger'],
    ['weapon_float', 'float_grimoire'],
    ['back', 'back_blade'],
    ['hand_R', 'great_blade'],
    ['hand_R', 'iron_sword'],
    ['hand_L', 'dagger'],
    ['hand_R', 'hunter_bow'],
    ['hand_L', 'off_sword'],
    ['hand_R', 'iron_sword'],
    ['hand_L', 'hunter_bow'],
    ['weapon_float', 'float_two_hander'],
    ['back', 'back_two_hander'],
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
  delete bundle.slotSchema;
  delete bundle.outfits.adventurer_tunic?.composition;
  bundle.hats.cozy_hat = structuredClone(COZY.hats.cozy_hat!);
  bundle.outfits = {
    ...bundle.outfits,
    mage_robe: { id: 'mage_robe', label: 'Mage Robe' },
    full_helm: { id: 'full_helm', label: 'Full Helm', coverage: 'full_head' },
    full_visible: { id: 'full_visible', label: 'Full Visible', coverage: 'full_head', headOcclude: 'top', suppressesHeadgear: false },
    body_full_occlude: { id: 'body_full_occlude', label: 'Body Full Occlude', coverage: 'body', headOcclude: 'full', suppressesHeadgear: false },
  };
  for (const action of Object.values(bundle.actions)) {
    if (action.outfits?.adventurer_tunic) {
      action.outfits.mage_robe = structuredClone(action.outfits.adventurer_tunic);
    }
  }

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

function makeHat(id: string, hairMode: 'hat' | 'accessory' = 'accessory'): SerializedGear {
  return {
    ...makeWeapon(id),
    id,
    label: id,
    kind: 'hat',
    socket: 'head_top',
    mount: 'headwear',
    hairMode,
    grip: undefined,
    weaponClass: undefined,
  } as SerializedGear;
}

function makeMultiSlotBundle(): RigCharacterBundle {
  const bundle = structuredClone(SIDE);
  delete bundle.slotSchema;
  const baseWeapon = { ...structuredClone(SIDE.weapons.spirit_grimoire!), socket: 'hand_R' as const };
  delete baseWeapon.weaponClass;
  delete baseWeapon.grip;
  delete baseWeapon.compatibleSlots;
  bundle.weapons = {
    iron_sword: { ...baseWeapon, id: 'iron_sword', label: 'Iron Sword', grip: '1h', weaponClass: 'sword' },
    off_dagger: { ...baseWeapon, id: 'off_dagger', label: 'Dagger', grip: '1h', weaponClass: 'dual' },
    great_blade: { ...baseWeapon, id: 'great_blade', label: 'Great Blade', grip: '2h', weaponClass: 'heavy' },
    float_staff: { ...baseWeapon, id: 'float_staff', label: 'Float Staff', grip: '1h', weaponClass: 'staff', socket: 'weapon_float' },
    pack: { ...baseWeapon, id: 'pack', label: 'Field Pack', grip: undefined, weaponClass: undefined, compatibleSlots: ['back'], socket: 'back', mount: 'back' },
  };
  bundle.hats = { crown: makeHat('crown', 'accessory') };
  bundle.outfits = {
    body_coat: { id: 'body_coat', label: 'Body Coat', coverage: 'body' },
    full_helm: { id: 'full_helm', label: 'Full Helm', coverage: 'full_head' },
    full_top: { id: 'full_top', label: 'Crest Cover', coverage: 'full_head', headOcclude: 'top', suppressesHeadgear: false },
  };
  for (const action of Object.values(bundle.actions)) {
    const views: SerializedActionDirection[] = action.directions
      ? Object.values(action.directions)
      : [action as SerializedActionDirection]; // side_chibi_64 fixture stores single-view fields on the action
    for (const view of views) {
      if (view.outfits?.adventurer_tunic) {
        view.outfits.body_coat = view.outfits.adventurer_tunic;
        view.outfits.full_helm = view.outfits.adventurer_tunic;
        view.outfits.full_top = view.outfits.mage_robe ?? view.outfits.adventurer_tunic;
      }
    }
  }
  bundle.defaultOutfit = undefined;
  return bundle;
}

function studioResolvedFrameRgba(
  resolveAttachments: ViewerParityHelpers['resolveLoadoutAttachments'],
  bundle: RigCharacterBundle,
  actionId: string,
  frameIndex: number,
  snapshot: {
    loadout: EquipmentSlotLoadout;
    outfit: string;
    legacyCarryItemId?: string | null;
  },
  ): { rgba: Uint8Array } {
  const action = bundle.actions[actionId]!;
  const view = (action.directions ? action.directions.R : action) as SerializedActionDirection; // side2 fixture uses single-view layout
  const sockets = view.sockets[frameIndex]!.sockets;
  const resolved = resolveAttachments(bundle, { ...snapshot, action: actionId }, frameIndex, sockets);
  const palette = 'original';
  const base = sliceCellFrame(renderIndexedSprite(view.strip, palette), bundle.cell, frameIndex);
  const hairSet = view.hairLayers;
  const hairFrame = hairSet?.frames?.[frameIndex] ?? hairSet?.frames?.find((entry) => entry.frame === frameIndex + 1);
  let hair: HairLayerSprites | undefined;
  if (hairSet && hairFrame) {
    hair = {
      bangs: renderIndexedLayer(hairFrame.hair_bangs, hairSet, palette),
      back: renderIndexedLayer(hairFrame.hair_back, hairSet, palette),
      top: renderIndexedLayer(hairFrame.hair_top, hairSet, palette),
    };
  }
  const outfitSet = snapshot.outfit && snapshot.outfit !== 'none' ? view.outfits?.[snapshot.outfit] : undefined;
  const outfitFrame = outfitSet?.frames[frameIndex];
  const outfit: RgbaSprite | undefined = outfitSet && outfitFrame ? renderIndexedLayer(outfitFrame, outfitSet, palette) : undefined;
  const attachments: Attachment[] = resolved.attachments.map((att) => ({
    gear: { ...renderIndexedSprite(att.gear.sprite, palette), anchor: att.resolved.anchor, mount: att.gear.mount },
    socket: att.socketId as SocketId,
    layer: att.resolved.layer,
    offset: { x: att.resolved.offsetX, y: att.resolved.offsetY },
    rotationDeg: att.resolved.rotationDeg,
    scale: att.resolved.scale,
    hairMode: att.resolved.hairMode,
  }));
  const options: ComposeOptions = {
    base,
    sockets,
    attachments,
    headOcclude: resolved.hair.headOcclude as ComposeOptions['headOcclude'],
    suppressHeadgear: resolved.hair.suppressesHeadgear,
    hairVisibility: { bangs: resolved.hair.showBangs, back: resolved.hair.showBack, top: resolved.hair.showTop },
    zOrder: view.zOrder ?? DEFAULT_Z_ORDER,
    unifiedOutline: false,
    flipX: false,
    showVfx: false,
  };
  if (outfit) options.outfit = outfit;
  if (hair) options.hair = hair;
  return { rgba: composeRigFrame(options).rgba };
}

test('wardrobe and Slot Editor expose schema-driven slots, 2H lock state, and override slot preservation', async () => {
  const app = await loadViewerApp();
  const bundle = makeMultiSlotBundle();

  const bareHumanoid = app.wardrobeSlotModels(bundle, {});
  const visibleHumanoidLabels = bareHumanoid.filter((model) => model.visible).map((model) => model.label);
  assert.deepEqual(visibleHumanoidLabels, ['Main Hand (R)', 'Off Hand (L)', 'Float Weapon', 'Headgear', 'Back']);
  const noBackWeapons = { ...bundle.weapons };
  delete noBackWeapons.pack;
  const noBackGearBundle: RigCharacterBundle = { ...bundle, weapons: noBackWeapons };
  assert.equal(app.wardrobeSlotModels(noBackGearBundle, {}).find((model) => model.slotId === 'back')?.visible, false, 'Back hidden until compatible items exist');

  const noHatBundle = { ...bundle, hats: {} };
  assert.equal(app.wardrobeSlotModels(noHatBundle, {}).find((model) => model.slotId === 'headgear')?.visible, false);

  const loaded = app.assignEquipmentSlot(bundle, {}, 'hand_R', 'great_blade');
  const lockedModels = app.wardrobeSlotModels(bundle, loaded);
  const offHand = lockedModels.find((model) => model.slotId === 'hand_L')!;
  assert.equal(offHand.locked, true, 'Off Hand (L) reports 2H lock state when hand_R holds 2H');
  assert.match(offHand.lockReason, /two-handed/i);
  const afterOneHand = app.assignEquipmentSlot(bundle, loaded, 'hand_R', 'iron_sword');
  assert.equal(app.wardrobeSlotModels(bundle, afterOneHand).find((model) => model.slotId === 'hand_L')?.locked, false);

  const handless = {
    ...structuredClone(QUAD),
    slotSchema: structuredClone(HANDLESS_QUAD_SCHEMA),
  };
  const quadModels = app.wardrobeSlotModels(handless, {}).filter((model) => model.visible);
  assert.deepEqual(quadModels.map((model) => model.slotId), ['weapon_float', 'back', 'headgear']);
  assert.deepEqual(quadModels.map((model) => model.label), ['Float Weapon', 'Back', 'Headgear']);
  assert.ok(quadModels.every((model) => model.emptyLabel !== 'Bare hand'), 'handless controls never label an empty pool Bare hand');
  assert.doesNotMatch(JSON.stringify(quadModels), /Hand R|Hand L|Bare hand/);
  assert.deepEqual(app.slotEditorSlotChoices(handless).map((choice) => choice.id), ['weapon_float', 'back', 'headgear']);
  assert.equal(app.supportsHairCalibration(handless), false);
  assert.equal(app.supportsCarryMode(handless), false);
  assert.equal(app.headerStatsForBundle(handless).sockets, '3');
  assert.equal(app.headerStatsForBundle(bundle).sockets, '5');

  const compacted = app.compactOverrides({
    slots: {
      weapon: { all: { offset: { x: 1 } } },
      hand_R: { all: { offset: { x: 2 } } },
      hand_L: { all: { rotationDeg: 15 } },
      back: { all: { offset: { y: -3 } } },
    },
  });
  for (const key of ['weapon', 'hand_R', 'hand_L', 'back']) assert.ok(compacted.slots[key], `compactOverrides keeps ${key}`);
});

test('multi-slot simultaneous resolution and float carry fallback match createRigPlayer pixels', async () => {
  const app = await loadViewerApp();
  const bundle = makeMultiSlotBundle();

  const fullLoadout: EquipmentSlotLoadout = {
    hand_R: 'iron_sword',
    hand_L: 'off_dagger',
    weapon_float: 'float_staff',
    back: 'pack',
    headgear: 'crown',
  };
  const resolved = app.resolveLoadoutAttachments(
    bundle,
    { loadout: fullLoadout, action: 'idle', outfit: 'body_coat' },
    0,
    bundle.actions.idle!.sockets![0]!.sockets,
  );
  assert.deepEqual(
    resolved.attachments.map((att) => att.gear.id).sort(),
    ['crown', 'float_staff', 'iron_sword', 'off_dagger', 'pack'],
    'all five equipment slots resolve into simultaneous attachments',
  );

  for (const [actionId, frameIndex] of [['idle', 0], ['walk', 1]] as const) {
    const player = createRigPlayer(bundle);
    player.play(actionId);
    player.setShowVfx(false);
    player.setOutfit('body_coat');
    for (const slotId of ['hand_R', 'hand_L', 'weapon_float', 'back', 'headgear'] as const) {
      player.setSlot(slotId, fullLoadout[slotId] ?? null);
    }
    let playerState = player.step(0);
    for (let guard = 0; playerState.frameIndex !== frameIndex && guard < 64; guard += 1) playerState = player.step(100);
    assert.equal(playerState.frameIndex, frameIndex);
    const actualFrame = playerState.frameIndex;
    const studioRgba = studioResolvedFrameRgba(app.resolveLoadoutAttachments, bundle, actionId, actualFrame, { loadout: fullLoadout, outfit: 'body_coat' });
    assertRgbaEqual(studioRgba, player.renderFrame(), `5-slot simultaneous render parity on ${actionId}`);
  }

  const bareRender = studioResolvedFrameRgba(app.resolveLoadoutAttachments, bundle, 'idle', 0, { loadout: {}, outfit: 'body_coat' });
  assert.notDeepEqual(bareRender, studioResolvedFrameRgba(app.resolveLoadoutAttachments, bundle, 'idle', 0, { loadout: fullLoadout, outfit: 'body_coat' }), 'equipped items change rendered pixels');

  // Legacy float-carry fallback: applies only while weapon_float is empty.
  const legacyPlayer = createRigPlayer(bundle);
  legacyPlayer.play('idle');
  legacyPlayer.setShowVfx(false);
  legacyPlayer.setOutfit('body_coat');
  legacyPlayer.setWeapon('iron_sword');
  legacyPlayer.step(0);
  const carryLoadout: EquipmentSlotLoadout = { hand_R: 'iron_sword', weapon_float: null };
  const carryResolution = app.resolveLoadoutAttachments(
    bundle,
    { loadout: carryLoadout, action: 'idle', outfit: 'body_coat', legacyCarryItemId: 'iron_sword' },
    0,
    bundle.actions.idle!.sockets![0]!.sockets,
  );
  assert.equal(carryResolution.attachments.find((att) => att.gear.id === 'iron_sword')?.socketId, 'weapon_float');
  assertRgbaEqual(
    studioResolvedFrameRgba(app.resolveLoadoutAttachments, bundle, 'idle', 0, { loadout: carryLoadout, outfit: 'body_coat', legacyCarryItemId: 'iron_sword' }),
    legacyPlayer.renderFrame(),
    'legacy float carry parity while weapon_float is empty',
  );

  legacyPlayer.setFloatWeapon('float_staff');
  legacyPlayer.step(0);
  const occupiedCarryLoadout: EquipmentSlotLoadout = { hand_R: 'iron_sword', weapon_float: 'float_staff' };
  const occupiedResolution = app.resolveLoadoutAttachments(
    bundle,
    { loadout: occupiedCarryLoadout, action: 'idle', outfit: 'body_coat', legacyCarryItemId: 'iron_sword' },
    0,
    bundle.actions.idle!.sockets![0]!.sockets,
  );
  assert.equal(occupiedResolution.attachments.find((att) => att.gear.id === 'iron_sword')?.socketId, 'hand_R', 'hand_R returns to hand socket once float slot is occupied');
  assert.equal(occupiedResolution.attachments.find((att) => att.gear.id === 'float_staff')?.socketId, 'weapon_float');
  assertRgbaEqual(
    studioResolvedFrameRgba(app.resolveLoadoutAttachments, bundle, 'idle', 0, { loadout: occupiedCarryLoadout, outfit: 'body_coat', legacyCarryItemId: 'iron_sword' }),
    legacyPlayer.renderFrame(),
    'hand_R and weapon_float render simultaneously without fallback conflict',
  );
});

test('two-handed reservation matches createRigPlayer and never disturbs weapon_float', async () => {
  const app = await loadViewerApp();
  const bundle = makeMultiSlotBundle();
  const player = createRigPlayer(bundle);
  let loadout: EquipmentSlotLoadout = {};

  const steps: [EquipmentSlotId, string | null, string | null][] = [
    ['weapon_float', 'float_staff', 'float_staff'],
    ['hand_R', 'iron_sword', 'float_staff'],
    ['hand_L', 'off_dagger', 'float_staff'],
    ['hand_R', 'great_blade', 'float_staff'],
    ['hand_L', 'off_dagger', 'float_staff'],
    ['hand_R', 'iron_sword', 'float_staff'],
    ['hand_L', 'great_blade', 'float_staff'],
    ['hand_R', 'iron_sword', 'float_staff'],
    ['hand_L', 'off_dagger', 'float_staff'],
    ['back', 'pack', 'float_staff'],
    ['weapon_float', 'float_orb_b', 'float_orb_b'],
  ];
  bundle.weapons.float_orb_b = { ...makeWeapon('float_orb_b', 'staff', '1h'), socket: 'weapon_float' };
  for (const [slotId, itemId, expectedFloat] of steps) {
    loadout = app.assignEquipmentSlot(bundle, loadout, slotId, itemId);
    player.setSlot(slotId, itemId);
    const playerSlots = player.getSlots();
    for (const id of ['hand_R', 'hand_L', 'weapon_float', 'back'] as const) {
      assert.equal(loadout[id] ?? null, playerSlots[id] ?? null, `slot ${id} matches runtime after ${slotId}=${String(itemId)}`);
    }
    assert.equal(loadout.weapon_float ?? null, expectedFloat, 'weapon_float only changes when explicitly assigned');
    const offHandModel = app.wardrobeSlotModels(bundle, loadout).find((model) => model.slotId === 'hand_L')!;
    assert.equal(offHandModel.locked, loadout.hand_R === 'great_blade');
  }
});

function makeCombatBundle(): RigCharacterBundle {
  return makeBundle([
    ['idle'],
    ['attack_unarmed', { category: 'combat', weaponClass: 'unarmed' }],
    ['attack_sword_1', { category: 'combat', weaponClass: 'sword' }],
    ['attack_sword_2', { category: 'combat', weaponClass: 'sword' }],
    ['attack_dual', { category: 'combat', weaponClass: 'dual' }],
    ['attack_staff', { category: 'combat', weaponClass: 'staff' }],
    ['cast', { category: 'combat' }],
  ], {
    iron_sword: { ...makeWeapon('iron_sword', 'sword', '1h'), socket: 'hand_R' },
    twin_blade: { ...makeWeapon('twin_blade', 'dual', '1h'), id: 'twin_blade', socket: 'hand_R' },
    other_dual: { ...makeWeapon('other_dual', 'dual', '1h'), socket: 'hand_L' },
    staff: { ...makeWeapon('staff', 'staff', '1h'), id: 'staff', socket: 'hand_R' },
    lantern: { ...makeWeapon('lantern', 'lantern', '1h'), socket: 'hand_L' },
    float_orb: { ...makeWeapon('float_orb', 'staff', '1h'), socket: 'weapon_float' },
  });
}

test('combat loadout model enforces strict DNF, badges, locked drawer model, and auto-switch', async () => {
  const app = await loadViewerApp();
  const bundle = makeCombatBundle();
  const unlockedIds = (loadout: EquipmentSlotLoadout) => app.combatLoadoutModel(bundle, loadout).unlockedActions.map((a) => a.id);
  const lockedById = (loadout: EquipmentSlotLoadout, id: string) => app.combatLoadoutModel(bundle, loadout).lockedActions.find((a) => a.id === id);

  // Bare hands: Unarmed unlocked with Unarmed badge, dual and sword locked with reason copy.
  const bare = app.combatLoadoutModel(bundle, {});
  assert.ok(unlockedIds({}).includes('attack_unarmed'));
  assert.equal(bare.unlockedActions.find((a) => a.id === 'attack_unarmed')?.badge, 'Unarmed');
  assert.ok(!unlockedIds({}).includes('attack_dual'));
  assert.ok(!unlockedIds({}).includes('attack_sword_1'));
  assert.match(lockedById({}, 'attack_dual')?.missingReason ?? '', /hand_[LR] must be dual/);
  assert.equal(bare.lockedCount, bare.lockedActions.length);
  assert.equal(bare.lockedActions.length > 0, true);
  assert.deepEqual(bare.fields.map((f) => [f.label, f.options[0]?.label]), [
    ['Hand R', 'Bare hand'],
    ['Hand L', 'Bare hand'],
    ['Float', 'None'],
  ]);

  // Sword in R: Sword combo unlocked with R badge; Unarmed now locked.
  const swordOnly = { hand_R: 'iron_sword' };
  assert.ok(unlockedIds(swordOnly).includes('attack_sword_1'));
  assert.equal(app.combatLoadoutModel(bundle, swordOnly).unlockedActions.find((a) => a.id === 'attack_sword_1')?.badge, 'R');
  assert.ok(!unlockedIds(swordOnly).includes('attack_unarmed'));

  // Iron Sword + Float: Sword Combo and Cast unlocked simultaneously; Cast badge Float.
  const swordAndFloat = { hand_R: 'iron_sword', weapon_float: 'float_orb' };
  assert.ok(unlockedIds(swordAndFloat).includes('attack_sword_1'));
  assert.ok(unlockedIds(swordAndFloat).includes('cast'));
  assert.equal(app.combatLoadoutModel(bundle, swordAndFloat).unlockedActions.find((a) => a.id === 'cast')?.badge, 'Float');

  // Strict dual: dual + sword stays locked; dual + dual unlocks with R+L badge.
  assert.ok(!unlockedIds({ hand_R: 'twin_blade', hand_L: 'iron_sword' }).includes('attack_dual'));
  const bothDual = { hand_R: 'twin_blade', hand_L: 'other_dual' };
  assert.ok(unlockedIds(bothDual).includes('attack_dual'));
  assert.equal(app.combatLoadoutModel(bundle, bothDual).unlockedActions.find((a) => a.id === 'attack_dual')?.badge, 'R+L');

  // Cast three runtime OR branches: float alone (also keeps Unarmed unlocked), R staff, L lantern.
  assert.ok(unlockedIds({ weapon_float: 'float_orb' }).includes('attack_unarmed'), 'unarmed stays unlocked with equipped float');
  assert.ok(unlockedIds({ weapon_float: 'float_orb' }).includes('cast'));
  assert.ok(unlockedIds({ hand_R: 'staff' }).includes('cast'));
  assert.ok(unlockedIds({ hand_L: 'lantern' }).includes('cast'));
  assert.ok(!unlockedIds({}).includes('cast'));

  // Non-combat action is untouched by combat loadout filtering.
  assert.equal(app.nextActionForLoadout(bundle, 'idle', swordOnly), 'idle');

  // Invalid current combat action auto-switches to first unlocked combat action.
  const afterInvalidDual = app.nextActionForLoadout(bundle, 'attack_dual', swordOnly);
  assert.equal(afterInvalidDual, app.combatLoadoutModel(bundle, swordOnly).unlockedActions[0]?.id);
  assert.notEqual(afterInvalidDual, 'attack_dual');

  // Action with no remaining unlocked combat choices falls back to unlocked attack_unarmed.
  const onlyUnarmedBundle = makeBundle([
    ['attack_unarmed', { category: 'combat', weaponClass: 'unarmed' }],
    ['attack_sword_1', { category: 'combat', weaponClass: 'sword' }],
  ], { iron_sword: { ...makeWeapon('iron_sword', 'sword', '1h'), socket: 'hand_R' } });
  assert.equal(app.nextActionForLoadout(onlyUnarmedBundle, 'attack_sword_1', {}), 'attack_unarmed');
  assert.equal(app.firstUnlockedCombatActionId(bundle, {}), bare.unlockedActions[0]?.id);
});

test('full-head outfit defaults suppress hair/headgear in compose path and restore on body outfit', async () => {
  const app = await loadViewerApp();
  const bundle = makeMultiSlotBundle();
  const loadout: EquipmentSlotLoadout = { hand_R: 'iron_sword', headgear: 'crown' };
  const sockets = bundle.actions.idle!.sockets![0]!.sockets;

  const bodyFirst = app.resolveLoadoutAttachments(bundle, { loadout, action: 'idle', outfit: 'body_coat' }, 0, sockets);
  assert.ok(bodyFirst.attachments.some((att) => att.gear.id === 'crown'));
  assert.equal(bodyFirst.hair.showBangs, true);
  assert.equal(bodyFirst.hair.showBack, true);
  assert.equal(bodyFirst.hair.showTop, true, 'accessory hairMode keeps top hair visible under body outfit');
  assert.equal(loadout.headgear, 'crown');

  const suppressed = app.resolveLoadoutAttachments(bundle, { loadout, action: 'idle', outfit: 'full_helm' }, 0, sockets);
  assert.equal(suppressed.suppressesHeadgear, true);
  assert.equal(suppressed.attachments.some((att) => att.gear.id === 'crown'), false, 'headgear omitted from compose attachments');
  assert.equal(suppressed.hair.hatMode, null);
  assert.deepEqual([suppressed.hair.showBangs, suppressed.hair.showBack, suppressed.hair.showTop], [false, false, false]);
  assert.equal(loadout.headgear, 'crown', 'selected headgear is preserved in loadout');

  const player = createRigPlayer(bundle);
  player.play('idle');
  player.setShowVfx(false);
  player.setSlot('hand_R', 'iron_sword');
  player.setSlot('headgear', 'crown');
  player.setOutfit('full_helm');
  player.step(0);
  assertRgbaEqual(
    studioResolvedFrameRgba(app.resolveLoadoutAttachments, bundle, 'idle', 0, { loadout, outfit: 'full_helm' }),
    player.renderFrame(),
    'full-head suppression pixel parity with runtime player',
  );
  player.setOutfit('body_coat');
  player.step(0);
  assertRgbaEqual(
    studioResolvedFrameRgba(app.resolveLoadoutAttachments, bundle, 'idle', 0, { loadout, outfit: 'body_coat' }),
    player.renderFrame(),
    'switching back to body outfit restores headgear and hair pixels',
  );

  const customFull = app.resolveOutfitDefaults(bundle.outfits!.full_top);
  assert.equal(customFull.headOcclude, 'top');
  assert.equal(customFull.suppressesHeadgear, false);

  const indexHtml = readFileSync(new URL('../assets/index.html', import.meta.url), 'utf8');
  assert.match(indexHtml, /id="wardrobe-headgear-suppression"[^>]*>Suppressed by helmeted outfit</);
  assert.match(indexHtml, /id="editor-headgear-suppression"[^>]*>Suppressed by helmeted outfit</);
});

interface DemoStubElement {
  id: string;
  value: string;
  textContent: string;
  checked: boolean;
  hidden: boolean;
  disabled: boolean;
  dataset: Record<string, string>;
  style: Record<string, string>;
  children: DemoStubElement[];
  attrs: Record<string, string>;
  listeners: Record<string, ((event: unknown) => void)[]>;
  htmlFor: string;
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
  hasAttribute(name: string): boolean;
  removeAttribute(name: string): void;
  append(...nodes: DemoStubElement[]): void;
  appendChild(node: DemoStubElement): void;
  replaceChildren(...nodes: DemoStubElement[]): void;
  addEventListener(type: string, fn: (event: unknown) => void): void;
  dispatch(type: string): void;
  querySelector(selector: string): DemoStubElement | null;
  rig?: unknown;
  controller?: { player: ReturnType<typeof createRigPlayer> } | null;
  readonly player: RigPlayer | null;
  setAttributeLog: [string, string][];
  _controller: { player: ReturnType<typeof createRigPlayer> } | null;
  _canvas: DemoStubElement;
}

function applyStubAttribute(
  player: ReturnType<typeof createRigPlayer>,
  name: string,
  value: string | null,
  el: DemoStubElement,
): void {
  const present = value !== null && value !== '' ? value : null;
  if (name === 'action') { if (present) player.play(present); }
  else if (name === 'direction') {
    const dir = present ?? player.step(0).direction;
    player.setDirection(dir);
  } else if (name === 'outfit') player.setOutfit(present);
  else if (name === 'weapon') player.setWeapon(present);
  else if (name === 'hat') player.setHat(present);
  else if (name === 'main-hand') player.setMainHand(present);
  else if (name === 'off-hand') player.setOffHand(present);
  else if (name === 'float-weapon') player.setFloatWeapon(present);
  else if (name === 'back') player.setBack(present);
  else if (name === 'palette') player.setPalette(present ?? 'original');
}

async function runDemoScript(options: {
  handlessQuadSchema: BundleSlotSchema;
  sideOverride?: RigCharacterBundle;
}): Promise<{
  snapshot(): Record<string, unknown>;
  stage: DemoStubElement;
  byId(id: string): DemoStubElement;
}> {
  const demoUrl = new URL('../../../examples/rig-canvas2d/index.html', import.meta.url);
  const html = readFileSync(demoUrl, 'utf8');
  const match = html.match(/<script type="module">([\s\S]*?)<\/script>/);
  if (!match) throw new Error('demo module script missing');
  const body = match[1].replace(/^\s*import\s+[\s\S]*?from\s+'[^']+';\s*$/gm, '');

  const elements = new Map<string, DemoStubElement>();
  const createStub = (id: string, tag = 'div'): DemoStubElement => {
    const el: DemoStubElement = {
      id,
      value: '',
      textContent: '',
      checked: false,
      hidden: false,
      disabled: false,
      dataset: {},
      style: {},
      children: [],
      attrs: {},
      listeners: {},
      htmlFor: '',
      setAttributeLog: [],
      _controller: null,
      _canvas: { width: 64, height: 64, style: {} } as unknown as DemoStubElement,
      get player() { return this._controller?.player ?? null; },
      setAttribute(name, value) {
        this.attrs[name] = String(value);
        this.setAttributeLog.push([name, String(value)]);
        if (this._controller && name !== 'scale' && name !== 'flip' && name !== 'paused' && name !== 'show-vfx') {
          applyStubAttribute(this._controller.player, name, String(value), this);
          this._controller.player.step(0);
        }
      },
      getAttribute(name) { return Object.hasOwn(this.attrs, name) ? this.attrs[name] : null; },
      hasAttribute(name) { return Object.hasOwn(this.attrs, name); },
      removeAttribute(name) {
        delete this.attrs[name];
        if (this._controller && name !== 'scale' && name !== 'flip' && name !== 'paused' && name !== 'show-vfx') {
          applyStubAttribute(this._controller.player, name, null, this);
          this._controller.player.step(0);
        }
      },
      append(...nodes) { this.children.push(...nodes); },
      appendChild(node) { this.children.push(node); },
      replaceChildren(...nodes) { this.children = [...nodes]; },
      addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
      dispatch(type) { for (const fn of this.listeners[type] ?? []) fn({ target: this, preventDefault() {} }); },
      querySelector(selector) { return selector === 'canvas' ? this._canvas : null; },
    };
    if (tag === 'pxs-rig') {
      let storedRig: RigCharacterBundle | null = null;
      Object.defineProperty(el, 'controller', { get: () => el._controller });
      Object.defineProperty(el, 'rig', {
        get: () => storedRig,
        set(bundle: RigCharacterBundle | null) {
          storedRig = bundle;
          if (!bundle) { el._controller = null; return; }
          const player = createRigPlayer(bundle);
          const order = ['action', 'direction', 'outfit', 'weapon', 'hat', 'main-hand', 'off-hand', 'float-weapon', 'back', 'palette'];
          for (const name of order) {
            const value = el.getAttribute(name);
            if (name === 'weapon' || name === 'hat' || name === 'main-hand' || name === 'off-hand' || name === 'float-weapon' || name === 'back') {
              if (value !== null) applyStubAttribute(player, name, value, el);
            } else {
              applyStubAttribute(player, name, value, el);
            }
          }
          player.step(0);
          el._controller = { player };
        },
      });
    }
    return el;
  };
  const byId = (id: string): DemoStubElement => {
    let node = elements.get(id);
    if (!node) {
      node = createStub(id, id === 'stage' ? 'pxs-rig' : 'div');
      elements.set(id, node);
    }
    return node;
  };
  byId('unified-outline').checked = true;
  byId('codec-select').value = 'raw-b64/1';
  byId('scale-select').value = '2';

  const documentStub = {
    getElementById: byId,
    createElement: (tag: string) => createStub('', tag),
  };
  const windowStub: { addEventListener(): void; __rigDemo?: { snapshot(): Record<string, unknown> } } = { addEventListener() {} };
  const fetchStub = async (path: string) => {
    const url = new URL(path, demoUrl);
    const rigId = path.split('/').at(-2);
    if (rigId === 'side_chibi_64_mvp' && options.sideOverride) {
      return { ok: true, status: 200, json: async () => structuredClone(options.sideOverride) };
    }
    const parsed = JSON.parse(readFileSync(fileURLToPath(url), 'utf8')) as RigCharacterBundle;
    if (rigId === 'quad_pet_64_shiba') {
      parsed.slotSchema = structuredClone(options.handlessQuadSchema);
    }
    return { ok: true, status: 200, json: async () => parsed };
  };

  const execute = new Function(
    'createRigPlayer',
    'resolveSlotSchema',
    'transcodeRigBundle',
    'definePxsRig',
    'document',
    'window',
    'fetch',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    body,
  );
  execute(
    createRigPlayer,
    runtimeResolveSlotSchema,
    transcodeRigBundle,
    () => true,
    documentStub,
    windowStub,
    fetchStub,
    (cb: (ts: number) => void) => { cb(0); return 0; },
    () => {},
  );

  const status = byId('state-readout');
  for (let turn = 0; turn < 500 && status.dataset.ready !== 'true' && status.dataset.ready !== 'error'; turn += 1) {
    await Promise.resolve();
  }
  const api = windowStub.__rigDemo;
  if (status.dataset.ready !== 'true' || !api) {
    throw new Error(`demo failed to initialize: ready=${String(status.dataset.ready)} text=${status.textContent}`);
  }
  return { snapshot: () => api.snapshot(), stage: byId('stage'), byId };
}

test('canvas demo drops helmet option, drives schema-supported attributes, and preserves eight-rig raw/RLE parity', async () => {
  const demoUrl = new URL('../../../examples/rig-canvas2d/index.html', import.meta.url);
  const html = readFileSync(demoUrl, 'utf8');
  const hairSelect = html.match(/<select id="hair-mode-select">[\s\S]*?<\/select>/)?.[0] ?? '';
  assert.ok(hairSelect.length > 0, 'demo hair-mode-select present');
  assert.doesNotMatch(hairSelect, /helmet/);

  // Synthetic humanoid multi-slot fixture: drive additive main-hand / off-hand attributes and expose slots.
  const humanoidSide = structuredClone(SIDE);
  delete humanoidSide.slotSchema;
  const demoBaseWeapon = { ...structuredClone(SIDE.weapons.spirit_grimoire!), socket: 'hand_R' as const };
  delete demoBaseWeapon.weaponClass;
  delete demoBaseWeapon.grip;
  delete demoBaseWeapon.compatibleSlots;
  humanoidSide.weapons = {
    spirit_grimoire: structuredClone(SIDE.weapons.spirit_grimoire!),
    iron_sword: { ...demoBaseWeapon, id: 'iron_sword', label: 'Iron Sword', grip: '1h', weaponClass: 'sword' },
    silver_rapier: { ...demoBaseWeapon, id: 'silver_rapier', label: 'Silver Rapier', grip: '1h', weaponClass: 'rapier' },
  };
  const humanoidHarness = await runDemoScript({
    handlessQuadSchema: HANDLESS_QUAD_SCHEMA,
    sideOverride: humanoidSide,
  });
  const humanoidInitial = humanoidHarness.snapshot() as { ready: boolean; parity: boolean; errors: string[]; slots: Record<string, string | null> };
  assert.equal(humanoidInitial.ready, true);
  assert.deepEqual(humanoidInitial.errors, []);
  assert.equal(humanoidInitial.parity, true);

  const weaponSelect = humanoidHarness.byId('weapon-select');
  weaponSelect.value = 'iron_sword';
  weaponSelect.dispatch('change');
  const offHandSelect = humanoidHarness.byId('off-hand-select');
  offHandSelect.value = 'silver_rapier';
  offHandSelect.dispatch('change');
  let snap = humanoidHarness.snapshot() as { parity: boolean; slots: Record<string, string | null>; errors: string[] };
  assert.equal(humanoidHarness.stage.attrs['main-hand'], 'iron_sword');
  assert.equal(humanoidHarness.stage.attrs['off-hand'], 'silver_rapier');
  assert.equal(humanoidHarness.stage.attrs.weapon, undefined, 'demo drives additive main-hand instead of legacy weapon attribute');
  assert.equal(snap.slots.hand_R, 'iron_sword');
  assert.equal(snap.slots.hand_L, 'silver_rapier');
  assert.equal(snap.parity, true);

  // Real shipped float-only side_chibi_64_mvp: hand controls hidden, float weapon active.
  const harness = await runDemoScript({ handlessQuadSchema: HANDLESS_QUAD_SCHEMA });
  const initial = harness.snapshot() as { ready: boolean; parity: boolean; errors: string[]; slots: Record<string, string | null> };
  assert.equal(initial.ready, true);
  assert.deepEqual(initial.errors, []);
  assert.equal(initial.parity, true);
  assert.deepEqual(Object.keys(initial.slots), ['weapon_float']);
  assert.equal(harness.byId('weapon-control').hidden, true);
  assert.equal(harness.byId('off-hand-control').hidden, true);
  assert.equal(harness.byId('float-weapon-control').hidden, false);
  const sideFloatSelect = harness.byId('float-weapon-select');
  sideFloatSelect.value = 'spirit_grimoire';
  sideFloatSelect.dispatch('change');
  const sideSnap = harness.snapshot() as { parity: boolean; slots: Record<string, string | null>; errors: string[] };
  assert.equal(sideSnap.slots.weapon_float, 'spirit_grimoire');
  assert.equal(harness.stage.attrs['float-weapon'], 'spirit_grimoire');
  assert.equal(sideSnap.parity, true);

  // Switch to handless quadruped schema: no hand attributes or hand controls, only float/back/headgear.
  harness.stage.setAttributeLog.length = 0;
  const rigSelect = harness.byId('rig-select');
  rigSelect.value = 'quad_pet_64_shiba';
  rigSelect.dispatch('change');
  assert.equal(harness.stage.attrs['main-hand'], undefined, 'handless bundle has no main-hand attribute');
  assert.equal(harness.stage.attrs['off-hand'], undefined, 'handless bundle has no off-hand attribute');
  assert.ok(
    harness.stage.setAttributeLog.every(([name]) => name !== 'main-hand' && name !== 'off-hand'),
    'demo never writes hand attributes while mounting handless bundle',
  );
  assert.equal(harness.byId('weapon-control').hidden, true);
  assert.equal(harness.byId('off-hand-control').hidden, true);
  assert.equal(harness.byId('float-weapon-control').hidden, false);
  assert.equal(harness.byId('back-control').hidden, false);
  assert.equal(harness.byId('hat-control').hidden, false);

  const backSelect = harness.byId('back-select');
  backSelect.value = 'mini_pack';
  backSelect.dispatch('change');
  const floatSelect = harness.byId('float-weapon-select');
  floatSelect.value = 'spirit_bell';
  floatSelect.dispatch('change');
  snap = harness.snapshot() as typeof snap;
  assert.deepEqual(Object.keys(snap.slots).sort(), ['back', 'headgear', 'weapon_float']);
  assert.equal(snap.slots.back, 'mini_pack');
  assert.equal(snap.slots.weapon_float, 'spirit_bell');
  assert.equal(harness.stage.attrs.back, 'mini_pack');
  assert.equal(harness.stage.attrs['float-weapon'], 'spirit_bell');
  assert.equal(snap.parity, true);
  assert.deepEqual(snap.errors, []);

  // Every shipped rig keeps raw-b64/1 vs rle-b64/1 pixel parity inside the demo.
  const rigIds = (rigSelect.children as { value: string }[]).map((option) => option.value);
  assert.equal(rigIds.length, 8);
  for (const rigId of rigIds) {
    rigSelect.value = rigId;
    rigSelect.dispatch('change');
    const codecSelect = harness.byId('codec-select');
    codecSelect.value = 'rle-b64/1';
    codecSelect.dispatch('change');
    const rigSnap = harness.snapshot() as { parity: boolean; parityBytes: number; errors: string[] };
    assert.equal(rigSnap.parity, true, `${rigId} raw/RLE pixel parity holds`);
    assert.ok(rigSnap.parityBytes > 0);
    assert.deepEqual(rigSnap.errors, [], `${rigId} demo records zero errors`);
  }
});

test('explicit mainHand URL round-trip never re-applies legacy float carry, while legacy weapon= stays legacy', async () => {
  const app = await loadViewerApp();
  const bundle = makeMultiSlotBundle();
  const sockets = bundle.actions.idle!.sockets![0]!.sockets;
  const swordSocket = (parsed: { loadout: EquipmentSlotLoadout; legacyCarryItemId: string | null }): string | undefined => (
    app.resolveLoadoutAttachments(
      bundle,
      { loadout: parsed.loadout, action: 'idle', outfit: 'body_coat', legacyCarryItemId: parsed.legacyCarryItemId },
      0,
      sockets,
    ).attachments.find((att) => att.gear.id === 'iron_sword')?.socketId
  );

  // Legacy ?weapon= link opts into legacy carry (idle has weaponSocket=weapon_float, float empty).
  const legacy = app.resolveLoadoutUrlParams(bundle, new URLSearchParams('weapon=iron_sword'));
  assert.equal(legacy.loadout.hand_R, 'iron_sword');
  assert.equal(legacy.legacyCarryItemId, 'iron_sword');
  assert.equal(swordSocket(legacy), 'weapon_float', 'legacy weapon= link still uses float carry fallback');

  // Explicit UI main-hand selection writes mainHand= and never emits weapon= when explicit.
  const explicitState = { loadout: { ...legacy.loadout }, legacyCarryItemId: null as string | null };
  const written = app.writeLoadoutUrlParams(new URLSearchParams(), explicitState);
  assert.equal(written.get('mainHand'), 'iron_sword');
  assert.equal(written.has('weapon'), false, 'explicit state writeUrl never emits weapon=');

  const explicitParsed = app.resolveLoadoutUrlParams(bundle, written);
  assert.equal(explicitParsed.loadout.hand_R, 'iron_sword');
  assert.equal(explicitParsed.legacyCarryItemId, null, 'explicit mainHand parse leaves legacyCarryItemId unset');
  assert.equal(swordSocket(explicitParsed), 'hand_R', 'reopened explicit URL renders sword on hand_R socket');

  // Legacy state round-trips preserving weapon= (and not mainHand=).
  const legacyWritten = app.writeLoadoutUrlParams(new URLSearchParams(), { loadout: legacy.loadout, legacyCarryItemId: legacy.legacyCarryItemId });
  assert.equal(legacyWritten.get('weapon'), 'iron_sword');
  assert.equal(legacyWritten.has('mainHand'), false);
  const legacyReparsed = app.resolveLoadoutUrlParams(bundle, legacyWritten);
  assert.equal(legacyReparsed.legacyCarryItemId, 'iron_sword');
  assert.equal(swordSocket(legacyReparsed), 'weapon_float');

  // When explicit mainHand and legacy weapon both appear, explicit mainHand wins.
  const both = app.resolveLoadoutUrlParams(bundle, new URLSearchParams('mainHand=iron_sword&weapon=great_blade'));
  assert.equal(both.loadout.hand_R, 'iron_sword');
  assert.equal(both.legacyCarryItemId, null);

  // Bare hand (hand_R null, no legacy carry) writes neither weapon= nor mainHand=.
  const bareWritten = app.writeLoadoutUrlParams(new URLSearchParams(), { loadout: {}, legacyCarryItemId: null });
  assert.equal(bareWritten.has('weapon'), false);
  assert.equal(bareWritten.has('mainHand'), false);

  // Legacy weapon=none resolves to a bare loadout with no legacy carry sentinel.
  const noneLegacy = app.resolveLoadoutUrlParams(bundle, new URLSearchParams('weapon=none'));
  assert.equal(noneLegacy.loadout.hand_R, null);
  assert.ok(Object.values(noneLegacy.loadout).every((value) => value === null), 'weapon=none produces a bare loadout');
  assert.equal(noneLegacy.legacyCarryItemId, null, 'weapon=none leaves legacyCarryItemId null');
});

test('BUG-01: shared action/frame merges legacy slots.weapon and canonical slots.hand_R field-by-field in render path', async () => {
  const app = await loadViewerApp();
  const overrides = {
    slots: {
      weapon: {
        all: { offset: { x: 3, y: 4 }, layer: 'back' },
        frames: {
          idle: { '0': { dx: 5, dy: -2, angleDeg: 15, layer: 'back' }, '1': { dx: 7, dy: 1 } },
          attack_sword_1: { '0': { dx: 11, angleDeg: 8 } },
        },
      },
      hand_R: {
        all: { offset: { x: 10 } },
        frames: {
          idle: { '0': { dx: 20 }, '2': { angleDeg: 30 } },
        },
      },
    },
  };

  const merged = app.resolveSlotOverrideEntry('hand_R', overrides);
  assert.deepEqual(merged?.all?.offset, { x: 10, y: 4 });
  assert.deepEqual(merged?.frames?.idle?.['0'], { dx: 20, dy: -2, angleDeg: 15, layer: 'back' }, 'shared frame keeps legacy dy/angleDeg/layer alongside canonical dx');
  assert.deepEqual(merged?.frames?.idle?.['1'], { dx: 7, dy: 1 }, 'legacy-only frame unchanged');
  assert.deepEqual(merged?.frames?.idle?.['2'], { angleDeg: 30 }, 'canonical-only frame unchanged');
  assert.deepEqual(merged?.frames?.attack_sword_1?.['0'], { dx: 11, angleDeg: 8 }, 'legacy-only action frame unchanged');

  // Rendering path (resolveGearTransform) consumes the merged frame fields.
  const bundle = makeMultiSlotBundle();
  const gear = bundle.weapons.iron_sword!;
  const socket = { x: 20, y: 30, angleDeg: 90, layer: 'front' };
  const resolved = app.resolveGearTransform(gear, 'hand_R', socket, 'idle', 0, overrides);
  assert.equal(resolved.dx, 20);
  assert.equal(resolved.dy, -2);
  assert.equal(resolved.layer, 'back');
  assert.equal(resolved.offsetX - gear.offset.x, 10 + 20, 'merged all.offset.x and frame dx both apply');
  assert.equal(resolved.offsetY - gear.offset.y, 4 - 2, 'legacy all.offset.y (4) and frame dy (-2) both survive');
  const canonicalOnlyRotation = app.resolveGearTransform(gear, 'hand_R', socket, 'idle', 0, {
    slots: { hand_R: { frames: { idle: { '0': { dx: 20 } } } } },
  }).rotationDeg;
  assert.equal(resolved.rotationDeg, canonicalOnlyRotation + 15, 'legacy per-frame angleDeg survives in rendered rotation');

  // Non-mutating merge: inputs and canonical stored entry are untouched.
  assert.deepEqual(overrides.slots.hand_R.frames.idle['0'], { dx: 20 });
  assert.equal(overrides.slots.weapon.frames.idle['0']?.dx, 5);
});

test('BUG-02: Slot Editor display helper reads effective resolved overrides while canonical stored entries stay clean', async () => {
  const app = await loadViewerApp();
  const overrides = {
    slots: {
      weapon: {
        all: { offset: { x: 3, y: 4 }, rotationDeg: 2, layer: 'back' },
        frames: { idle: { '0': { dx: 5, dy: -2, angleDeg: 15, layer: 'back' } } },
      },
    },
  };
  const base = {
    target: 'slot',
    slotId: 'hand_R',
    overrides,
    actionId: 'idle',
    frameIndex: 0,
    baseAnchor: { x: 12, y: 18 },
    baseLayer: 'front',
  };

  // Legacy-only weapon override shows up on hand_R slot display/baseline for both scopes.
  assert.deepEqual(app.slotDisplayOverrideValues({ ...base, scope: 'all' }), {
    'offset.x': 3, 'offset.y': 4, 'anchor.x': 12, 'anchor.y': 18, rotationDeg: 2, scale: 1, layer: 'back',
  });
  assert.deepEqual(app.slotDisplayOverrideValues({ ...base, scope: 'frame' }), {
    dx: 5, dy: -2, angleDeg: 15, layer: 'back',
  });

  // Adding canonical hand_R merges display values exactly like resolveSlotOverrideEntry for rendering.
  const bothOverrides = {
    slots: {
      ...overrides.slots,
      hand_R: {
        all: { offset: { x: 10 } },
        frames: { idle: { '0': { dx: 20 } } },
      },
    },
  };
  const bothInput = { ...base, overrides: bothOverrides };
  const bothAll = app.slotDisplayOverrideValues({ ...bothInput, scope: 'all' });
  assert.equal(bothAll['offset.x'], 10);
  assert.equal(bothAll['offset.y'], 4);
  assert.deepEqual(app.slotDisplayOverrideValues({ ...bothInput, scope: 'frame' }), {
    dx: 20, dy: -2, angleDeg: 15, layer: 'back',
  });
  const resolved = app.resolveSlotOverrideEntry('hand_R', bothOverrides);
  const resolvedOffset = resolved?.all?.offset as { x: number } | undefined;
  assert.equal(bothAll['offset.x'], resolvedOffset?.x, 'display matches resolved slot offset used by rendering');

  // Display derivation never duplicates legacy fields into the canonical stored hand_R entry.
  assert.deepEqual(bothOverrides.slots.hand_R.all, { offset: { x: 10 } });
  assert.deepEqual(bothOverrides.slots.hand_R.frames.idle['0'], { dx: 20 });

  // Item-target display still reads item overrides, falling back to resolved slot anchor/layer.
  const itemAll = app.slotDisplayOverrideValues({ ...bothInput, target: 'item', scope: 'all', itemEntry: { all: { offset: { x: 99 } } } });
  assert.equal(itemAll['offset.x'], 99);
});

test('item-target layer display precedence matches render precedence and slot-target stays unchanged', async () => {
  const app = await loadViewerApp();
  const overrides = {
    slots: {
      // Legacy slots.weapon merges into effective hand_R slotBase with all.layer = 'back'.
      weapon: { all: { layer: 'back' } },
      hand_R: {},
    },
  };
  const itemEntry = { all: { layer: 'front' } };
  const baseInput = {
    slotId: 'hand_R',
    overrides,
    actionId: 'idle',
    frameIndex: 0,
    baseAnchor: { x: 0, y: 0 },
    baseLayer: 'front',
  };

  // Item target displays front (itemAll.layer beats legacy slotAll.layer) while slot target stays back.
  assert.equal(app.slotDisplayOverrideValues({ ...baseInput, target: 'item', scope: 'frame', itemEntry }).layer, 'front');
  assert.equal(app.slotDisplayOverrideValues({ ...baseInput, target: 'slot', scope: 'frame' }).layer, 'back');

  // Full precedence chain: itemFrame.layer ?? slotFrame.layer ?? itemAll.layer ?? slotAll.layer ?? baseLayer.
  const fullOverrides = {
    slots: { hand_R: { all: { layer: 'back' }, frames: { idle: { '0': { layer: 'back' } } } } },
  };
  assert.equal(app.slotDisplayOverrideValues({ ...baseInput, overrides: fullOverrides, target: 'item', scope: 'frame', itemEntry }).layer, 'back', 'slotFrame.layer beats itemAll.layer');
  const withItemFrame = app.slotDisplayOverrideValues({
    ...baseInput,
    overrides: { slots: { hand_R: { frames: { idle: { '0': { layer: 'back' } } } } } },
    target: 'item',
    scope: 'frame',
    itemEntry: { all: { layer: 'front' }, frames: { idle: { '0': { layer: 'front' } } } },
  });
  assert.equal(withItemFrame.layer, 'front', 'itemFrame.layer (frame) wins over slotFrame.layer');

  // Compare directly against resolveGearTransform layer for identical inputs.
  const bundle = makeMultiSlotBundle();
  const gear = bundle.weapons.iron_sword!;
  const socket = { x: 20, y: 30, angleDeg: 90, layer: 'front' };
  assert.equal(
    app.slotDisplayOverrideValues({ ...baseInput, target: 'item', scope: 'frame', itemEntry }).layer,
    app.resolveGearTransform(gear, 'hand_R', socket, 'idle', 0, { ...overrides, items: { [gear.id]: itemEntry } }).layer,
    'item display layer equals rendered layer when item and slot both set all.layer',
  );
});
