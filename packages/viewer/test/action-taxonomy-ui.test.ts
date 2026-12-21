import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ASSETS = new URL('../assets/', import.meta.url);

async function assetText(name: string): Promise<string> {
  return readFile(fileURLToPath(new URL(name, ASSETS)), 'utf8');
}

const PA_ACTION_IDS = [
  'idle',
  'walk',
  'run',
  'walk_exhausted',
  'skid',
  'jump',
  'fall',
  'roll',
  'guard',
  'parry_recoil',
  'hit',
  'death',
  'attack',
  'attack_unarmed',
  'attack_sword_1',
  'attack_sword_2',
  'attack_sword_3',
  'attack_heavy',
  'attack_heavy_1',
  'attack_heavy_2',
  'attack_heavy_spin',
  'attack_bow',
  'attack_bow_1',
  'attack_bow_2',
  'attack_bow_3',
  'attack_staff',
  'attack_polearm',
  'attack_dual',
  'attack_vera_lantern',
  'attack_vera_rapier',
  'attack_vera_scythe',
  'attack_vera_whip',
  'idle_stk',
  'walk_stk',
  'attack_stk',
] as const;

const NB3_ACTION_IDS = [
  'uni_bow_greet',
  'uni_wave_beckon',
  'uni_chat',
  'uni_argue',
  'uni_happy',
  'uni_clap_cheer',
  'uni_sad_sigh',
  'uni_surprised',
  'uni_eat_bowl',
  'uni_snack',
  'uni_toast_tea',
  'uni_stretch_yawn',
  'uni_nap_desk',
  'uni_sleep_bed',
] as const;

const ACTION_IDS = [...PA_ACTION_IDS, ...NB3_ACTION_IDS];

type ActionCategory = 'locomotion' | 'combat' | 'defense' | 'reaction' | 'social';
type SocialGroup = 'greet' | 'expression' | 'activity' | 'rest';

interface DeckAction {
  id: string;
  label: string;
}

interface DeckCategory {
  id: ActionCategory;
  actions: DeckAction[];
}

interface DeckGroup {
  id: string;
  kind: 'social' | 'combo';
  folded?: boolean;
  actions: DeckAction[];
}

interface ActionDeckModel {
  categories: DeckCategory[];
  primaryCount: number;
  groups: DeckGroup[];
  visibleActionIds: string[];
}

interface CombatFamily {
  id: string;
  label: string;
  combos: DeckGroup[];
  actions: DeckAction[];
}

interface ViewerAppModule {
  buildActionDeckModel(bundle: unknown, options?: unknown): ActionDeckModel;
  combatActionsForWeapon(bundle: unknown, weaponId: string): string[];
  buildCombatActionTree(bundle: unknown): CombatFamily[];
}

async function loadViewerApp(): Promise<ViewerAppModule> {
  return import(new URL('../assets/app.js', import.meta.url).href) as Promise<ViewerAppModule>;
}

function mock49Bundle() {
  return {
    actions: Object.fromEntries(ACTION_IDS.map((id) => [id, { id, frameDurationMs: 100, loop: false }])),
    weapons: {
      iron_sword: { id: 'iron_sword', weaponClass: 'sword' },
      crystal_staff: { id: 'crystal_staff', weaponClass: 'staff' },
      hunter_bow: { id: 'hunter_bow', weaponClass: 'bow' },
      legacy_sword: { id: 'legacy_sword' },
    },
  };
}

function group(model: ActionDeckModel, kind: DeckGroup['kind'], id: string): DeckGroup {
  const match = model.groups.find((candidate) => candidate.kind === kind && candidate.id === id);
  assert.ok(match, `missing ${kind} group ${id}`);
  return match;
}

async function shippedBundle(rigId: string): Promise<unknown> {
  const manifestUrl = new URL('../assets/rigs-manifest.json', import.meta.url);
  const manifest = JSON.parse(await readFile(manifestUrl, 'utf8')) as {
    rigs: Array<{ id: string; data: string }>;
  };
  const rig = manifest.rigs.find((candidate) => candidate.id === rigId);
  assert.ok(rig, `missing shipped rig ${rigId}`);
  const dataUrl = new URL(`../${rig.data.replace(/^\.\//, '')}`, import.meta.url);
  return JSON.parse(await readFile(fileURLToPath(dataUrl), 'utf8'));
}

test('49-action mock produces five non-empty categories and at most seven primary controls', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.buildActionDeckModel, 'function', 'missing Viewer export: buildActionDeckModel');

  assert.equal(PA_ACTION_IDS.length, 35);
  assert.equal(NB3_ACTION_IDS.length, 14);
  assert.equal(new Set(ACTION_IDS).size, 49);

  const bundle = mock49Bundle();
  const model = app.buildActionDeckModel(bundle);
  assert.deepEqual(
    model.categories.map((category) => category.id),
    ['locomotion', 'combat', 'defense', 'reaction', 'social'],
  );
  assert.equal(model.primaryCount, 5);
  assert.ok(model.primaryCount <= 7);

  const categorizedIds = model.categories.flatMap((category) => {
    assert.ok(category.actions.length > 0, `empty category ${category.id}`);
    return category.actions.map(({ id }) => id);
  });
  const categorizedIdSet: Set<string> = new Set(categorizedIds);
  assert.equal(categorizedIdSet.size, 49);
  assert.deepEqual(categorizedIdSet, new Set(ACTION_IDS));
  assert.ok(model.visibleActionIds.length > 0, 'visible actions must not be empty');
  assert.ok(model.visibleActionIds.every((id) => categorizedIds.includes(id)));
});

test('social actions fold into four canonical groups without losing playable actions', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.buildActionDeckModel, 'function', 'missing Viewer export: buildActionDeckModel');

  const model = app.buildActionDeckModel(mock49Bundle());
  const socialGroups = model.groups.filter((candidate) => candidate.kind === 'social');
  assert.deepEqual(
    socialGroups.map(({ id }) => id),
    ['greet', 'expression', 'activity', 'rest'],
  );

  const expected: Record<SocialGroup, readonly string[]> = {
    greet: ['uni_bow_greet', 'uni_wave_beckon', 'uni_chat', 'uni_argue'],
    expression: ['uni_happy', 'uni_clap_cheer', 'uni_sad_sigh', 'uni_surprised'],
    activity: ['uni_eat_bowl', 'uni_snack', 'uni_toast_tea'],
    rest: ['uni_stretch_yawn', 'uni_nap_desk', 'uni_sleep_bed'],
  };
  for (const [id, actionIds] of Object.entries(expected)) {
    const social = group(model, 'social', id);
    assert.equal(social.folded, true, `${id} social group must start folded`);
    assert.deepEqual(
      social.actions.map((entry) => entry.id),
      actionIds,
    );
  }
});

test('sword, heavy and bow combos stay folded with every actual bundle key selectable', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.buildActionDeckModel, 'function', 'missing Viewer export: buildActionDeckModel');

  const model = app.buildActionDeckModel(mock49Bundle());
  const expected = {
    sword: ['attack_sword_1', 'attack_sword_2', 'attack_sword_3'],
    heavy: ['attack_heavy', 'attack_heavy_1', 'attack_heavy_2', 'attack_heavy_spin'],
    bow: ['attack_bow', 'attack_bow_1', 'attack_bow_2', 'attack_bow_3'],
  };
  assert.deepEqual(
    model.groups.filter((candidate) => candidate.kind === 'combo').map(({ id }) => id),
    ['sword', 'heavy', 'bow'],
  );
  for (const [id, actionIds] of Object.entries(expected)) {
    const combo = group(model, 'combo', id);
    assert.equal(combo.folded, true, `${id} combo must start folded`);
    assert.deepEqual(combo.actions.map((entry) => entry.id), actionIds);
  }
});

test('deck labels use canonical social and character-name-free combat names', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.buildActionDeckModel, 'function', 'missing Viewer export: buildActionDeckModel');

  const model = app.buildActionDeckModel(mock49Bundle());
  const labels = new Map(model.categories.flatMap((category) => category.actions.map((entry) => [entry.id, entry.label])));
  const expected = {
    attack_vera_lantern: 'Lantern Swing',
    attack_vera_rapier: 'Rapier Thrust',
    attack_vera_scythe: 'Scythe Cleave',
    attack_vera_whip: 'Whip Arc',
    idle_stk: 'Idle',
    walk_stk: 'Walk',
    attack_stk: 'Attack',
    uni_bow_greet: 'Bow',
    uni_wave_beckon: 'Wave',
    uni_chat: 'Chat',
    uni_argue: 'Argue',
    uni_happy: 'Happy',
    uni_clap_cheer: 'Clap',
    uni_sad_sigh: 'Sad',
    uni_surprised: 'Surprised',
    uni_eat_bowl: 'Eat',
    uni_snack: 'Snack',
    uni_toast_tea: 'Toast',
    uni_stretch_yawn: 'Stretch',
    uni_nap_desk: 'Nap',
    uni_sleep_bed: 'Sleep',
  };
  for (const [id, label] of Object.entries(expected)) {
    assert.equal(labels.get(id), label, `canonical label for ${id}`);
    assert.doesNotMatch(labels.get(id) ?? '', /vera|mercury/i);
  }
});

test('explicit action labels override canonical display labels', async () => {
  const app = await loadViewerApp();
  const model = app.buildActionDeckModel({ actions: { idle_stk: { label: 'Custom Idle' } } });
  assert.equal(model.categories[0]?.actions[0]?.label, 'Custom Idle');
});

test('weapon combat choices put the matching weapon class before generic attacks', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.combatActionsForWeapon, 'function', 'missing Viewer export: combatActionsForWeapon');

  const bundle = mock49Bundle();
  const cases = [
    { weaponId: 'iron_sword', first: 'attack_sword_1', matching: ['attack_sword_1', 'attack_sword_2', 'attack_sword_3'] },
    { weaponId: 'crystal_staff', first: 'attack_staff', matching: ['attack_staff'] },
    { weaponId: 'hunter_bow', first: 'attack_bow', matching: ['attack_bow', 'attack_bow_1', 'attack_bow_2', 'attack_bow_3'] },
    { weaponId: 'legacy_sword', first: 'attack_sword_1', matching: ['attack_sword_1', 'attack_sword_2', 'attack_sword_3'] },
  ];
  for (const { weaponId, first, matching } of cases) {
    const actionIds = app.combatActionsForWeapon(bundle, weaponId);
    assert.equal(actionIds[0], first, `${weaponId} selects its matching combat class first`);
    const genericIndex = actionIds.indexOf('attack');
    assert.ok(genericIndex >= matching.length, `${weaponId} keeps generic attack after specific matches`);
    assert.deepEqual(actionIds.slice(0, matching.length), matching);
  }
});

test('shipped thirty-three-action and one-action bundles omit every empty category', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.buildActionDeckModel, 'function', 'missing Viewer export: buildActionDeckModel');

  const cases = [
    { rigId: 'side_chibi_64_mvp', actionCount: 33, categories: ['locomotion', 'combat', 'defense', 'reaction'] },
    { rigId: 'cozy_48_pilot', actionCount: 1, categories: ['locomotion'] },
    { rigId: 'studio_64_pilot', actionCount: 1, categories: ['locomotion'] },
  ];
  for (const { rigId, actionCount, categories } of cases) {
    const bundle = await shippedBundle(rigId) as { actions: Record<string, unknown> };
    assert.equal(Object.keys(bundle.actions).length, actionCount, `${rigId} fixture action count`);
    const model = app.buildActionDeckModel(bundle);
    assert.deepEqual(model.categories.map((category) => category.id), categories, rigId);
    assert.equal(model.primaryCount, categories.length, rigId);
    assert.ok(model.categories.every((category) => category.actions.length > 0), `${rigId} has an empty category`);
  }
});

test('combat action tree keeps weapon-family order, combo folds and every combat action once', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.buildCombatActionTree, 'function', 'missing Viewer export: buildCombatActionTree');
  const model = app.buildActionDeckModel(mock49Bundle());
  const combat = model.categories.find((category) => category.id === 'combat');
  assert.ok(combat, 'combat category present');
  const tree = app.buildCombatActionTree(mock49Bundle());
  assert.deepEqual(tree.map((family) => family.id), [
    'any', 'sword', 'heavy', 'bow', 'unarmed', 'staff', 'polearm', 'dual', 'lantern', 'rapier', 'scythe', 'whip',
  ]);
  assert.deepEqual(tree.map((family) => family.label), [
    'Intent', 'Sword', 'Heavy', 'Bow', 'Unarmed', 'Staff', 'Polearm', 'Dual', 'Lantern', 'Rapier', 'Scythe', 'Whip',
  ]);
  const combos = tree.flatMap((family) => family.combos.map((combo) => ({ family: family.id, ...combo })));
  assert.deepEqual(combos.map((combo) => combo.id), ['sword', 'heavy', 'bow'], 'combo group order preserved');
  assert.ok(combos.every((combo) => combo.folded === true && combo.kind === 'combo'), 'combo folds preserved');
  assert.deepEqual(combos[0]?.actions.map((entry) => entry.id), ['attack_sword_1', 'attack_sword_2', 'attack_sword_3']);
  assert.equal(combos[0]?.family, 'sword');
  const renderedIds = tree.flatMap((family) => [
    ...family.actions.map((entry) => entry.id),
    ...family.combos.flatMap((combo) => combo.actions.map((entry) => entry.id)),
  ]);
  assert.equal(renderedIds.length, combat.actions.length, 'every combat action appears exactly once');
  assert.deepEqual(new Set(renderedIds), new Set(combat.actions.map((entry) => entry.id)));
  const labels = new Map(tree.flatMap((family) => [
    ...family.actions,
    ...family.combos.flatMap((combo) => combo.actions),
  ].map((entry) => [entry.id, entry.label])));
  assert.equal(labels.get('attack_vera_lantern'), 'Lantern Swing');
  assert.equal(labels.get('attack'), 'Attack');

  const source = await assetText('app.js');
  assert.ok(!source.includes('action-filters') && !source.includes('action-filter'), 'flat Combat filter chips removed');
  assert.match(source, /buildCombatActionTree\(bundle\)/, 'Combat uses the weapon-family/intent tree');
  assert.match(source, /el\('section', 'action-family'\)/, 'tree renders weapon-family sections');
  const css = await assetText('styles.css');
  assert.ok(!css.includes('.action-filters') && !css.includes('.action-filter'), 'flat filter CSS removed');
  const treeRule = css.match(/\.action-tree\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(treeRule, /text-align:\s*left/, 'combat tree is left-aligned');
  const familyRule = css.match(/\.action-family\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(familyRule, /justify-items:\s*stretch/, 'family rows stretch from the left edge');
});
