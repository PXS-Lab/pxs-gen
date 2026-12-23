import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  createRigPlayer,
  resolveSlotSchema,
  type RigCharacterBundle,
  type RigPlayer,
  type RgbaSprite,
  type SlotOverrides,
  type VfxBank,
} from '../src/index.ts';

function readJson<T>(relativePath: string): T {
  return JSON.parse(readFileSync(new URL(relativePath, import.meta.url), 'utf8')) as T;
}

const SIDE = readJson<RigCharacterBundle>('../../workspace/rigs/side_chibi_64_mvp/rig.json');
const COZY = readJson<RigCharacterBundle>('../../workspace/rigs/cozy_48_pilot/rig.json');
const COZY_ISO8 = readJson<RigCharacterBundle>('../../workspace/rigs/cozy_48_iso8/rig.json');
const QUAD = readJson<RigCharacterBundle>('../../workspace/rigs/quad_pet_64_shiba/rig.json');
const SIDE_WITH_HAT = (() => {
  const next = structuredClone(SIDE);
  delete next.slotSchema;
  const grimoire = next.weapons.spirit_grimoire!;
  next.weapons = {
    spirit_grimoire: structuredClone(grimoire),
    iron_sword: {
      ...structuredClone(grimoire),
      id: 'iron_sword',
      label: 'Iron Sword',
      socket: 'hand_R',
      weaponClass: 'sword',
      grip: '1h',
      compatibleSlots: ['hand_R', 'hand_L', 'weapon_float', 'back'],
    },
    crystal_staff: {
      ...structuredClone(grimoire),
      id: 'crystal_staff',
      label: 'Crystal Staff',
      socket: 'hand_R',
      weaponClass: 'staff',
      grip: '1h',
      compatibleSlots: ['hand_R', 'hand_L', 'weapon_float', 'back'],
    },
    knight_greatsword: {
      ...structuredClone(grimoire),
      id: 'knight_greatsword',
      label: 'Knight Greatsword',
      socket: 'hand_R',
      weaponClass: 'heavy',
      grip: '2h',
      compatibleSlots: ['hand_R', 'hand_L'],
    },
    twin_dagger: {
      ...structuredClone(grimoire),
      id: 'twin_dagger',
      label: 'Twin Dagger',
      socket: 'hand_R',
      weaponClass: 'dual',
      grip: '1h',
      compatibleSlots: ['hand_R', 'hand_L', 'weapon_float', 'back'],
    },
  };
  next.outfits = {
    ...next.outfits,
    mage_robe: { id: 'mage_robe', label: 'Mage Robe' },
  };
  for (const action of Object.values(next.actions)) {
    if (action.outfits?.adventurer_tunic) {
      action.outfits.mage_robe = structuredClone(action.outfits.adventurer_tunic);
    }
  }
  const attack = structuredClone(next.actions.attack_unarmed!);
  attack.id = 'attack';
  delete attack.taxonomy;
  attack.weaponSocket = 'hand_R';
  next.actions.attack = attack;
  next.hats.cozy_hat = structuredClone(COZY.hats.cozy_hat!);
  return next;
})();
const VFX_BANK = readJson<VfxBank>('../../workspace/vfx/vfx-bank.json');

function assertSameFrame(actual: RgbaSprite, expected: RgbaSprite, message?: string): void {
  assert.equal(actual.width, expected.width, message);
  assert.equal(actual.height, expected.height, message);
  assert.deepEqual(actual.rgba, expected.rgba, message);
}

test('createRigPlayer applies initial action, direction, outfit, loadout, weapon, hat, and speed options', () => {
  const configured = createRigPlayer(SIDE_WITH_HAT, {
    action: 'run',
    direction: 'L',
    outfit: 'mage_robe',
    loadout: { weapon_float: 'spirit_grimoire' },
    weapon: 'iron_sword',
    hat: 'cozy_hat',
    speed: 2,
  });
  const reference = createRigPlayer(SIDE_WITH_HAT);
  reference.play('run');
  reference.setDirection('L');
  reference.setOutfit('mage_robe');
  reference.setLoadout({ weapon_float: 'spirit_grimoire' });
  reference.setWeapon('iron_sword');
  reference.setHat('cozy_hat');
  reference.setSpeed(2);

  assert.deepEqual(configured.getSlots(), {
    hand_R: 'iron_sword',
    hand_L: null,
    weapon_float: 'spirit_grimoire',
    headgear: 'cozy_hat',
    back: null,
  });
  assert.deepEqual(configured.getSlots(), reference.getSlots());
  assert.deepEqual(configured.getState(), reference.getState());
  assert.equal(configured.getState().actionId, 'run');
  assert.equal(configured.getState().direction, 'L');

  const configuredStep = configured.step(50);
  const referenceStep = reference.step(50);
  assert.deepEqual(configuredStep, referenceStep);
  assert.equal(configuredStep.elapsedMs, 100);
  assertSameFrame(configured.renderFrame(), reference.renderFrame());

  const defaults = createRigPlayer(SIDE_WITH_HAT, { action: 'run', direction: 'L' });
  defaults.step(50);
  assert.notDeepEqual(defaults.renderFrame().rgba, configured.renderFrame().rgba);
});

test('createRigPlayer applies initial palette, hairMode, carryMode, unifiedOutline, and slotOverrides options', () => {
  const configured = createRigPlayer(SIDE_WITH_HAT, {
    outfit: null,
    weapon: 'iron_sword',
    hat: 'cozy_hat',
    palette: 'ember',
    hairMode: 'helmet',
    carryMode: 'hand',
    unifiedOutline: true,
  });
  const reference = createRigPlayer(SIDE_WITH_HAT);
  reference.setOutfit(null);
  reference.setWeapon('iron_sword');
  reference.setHat('cozy_hat');
  reference.setPalette('ember');
  reference.setHairMode('helmet');
  reference.setCarryMode('hand');
  reference.setUnifiedOutline(true);

  assert.deepEqual(configured.getSlots(), reference.getSlots());
  assertSameFrame(configured.renderFrame(), reference.renderFrame());

  const plain = createRigPlayer(SIDE_WITH_HAT);
  plain.setOutfit(null);
  plain.setWeapon('iron_sword');
  plain.setHat('cozy_hat');
  assert.notDeepEqual(configured.renderFrame().rgba, plain.renderFrame().rgba);

  const slotOverrides: SlotOverrides = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: {},
    items: { iron_sword: { all: { carryMode: 'hand' } } },
  };
  const overridePlayer = createRigPlayer(SIDE_WITH_HAT, {
    outfit: null,
    weapon: 'iron_sword',
    slotOverrides,
  });
  const bundleWithOverrides = structuredClone(SIDE_WITH_HAT);
  bundleWithOverrides.slotOverrides = slotOverrides;
  const overrideReference = createRigPlayer(bundleWithOverrides);
  overrideReference.setOutfit(null);
  overrideReference.setWeapon('iron_sword');
  assertSameFrame(overridePlayer.renderFrame(), overrideReference.renderFrame());

  const carryReference = createRigPlayer(SIDE_WITH_HAT);
  carryReference.setOutfit(null);
  carryReference.setWeapon('iron_sword');
  carryReference.setCarryMode('hand');
  assertSameFrame(overridePlayer.renderFrame(), carryReference.renderFrame());
});

test('createRigPlayer applies initial vfxBank and showVfx options', () => {
  const visible = createRigPlayer(SIDE, { action: 'run', vfxBank: VFX_BANK, showVfx: true });
  const reference = createRigPlayer(SIDE);
  reference.play('run');
  reference.setVfxBank(VFX_BANK);
  reference.setShowVfx(true);
  assertSameFrame(visible.renderFrame(), reference.renderFrame());

  const plain = createRigPlayer(SIDE, { action: 'run' });
  assert.notDeepEqual(visible.renderFrame().rgba, plain.renderFrame().rgba);

  const hidden = createRigPlayer(SIDE, { action: 'run', vfxBank: VFX_BANK, showVfx: false });
  assertSameFrame(hidden.renderFrame(), plain.renderFrame());
});

test('setLoadout applies non-hand slots then hand_R then hand_L with 2H reservation invariants', () => {
  const bundle = structuredClone(SIDE_WITH_HAT);
  const schema = resolveSlotSchema(bundle);
  bundle.slotSchema = {
    ...schema,
    equipmentSlots: schema.equipmentSlots.map((spec) =>
      spec.id === 'back' ? { ...spec, reservedByTwoHand: true } : spec,
    ),
  };
  bundle.weapons.iron_sword = {
    ...bundle.weapons.iron_sword!,
    compatibleSlots: ['hand_R', 'hand_L', 'weapon_float', 'back'],
  };
  bundle.weapons.knight_greatsword = {
    ...bundle.weapons.knight_greatsword!,
    compatibleSlots: ['hand_R', 'hand_L'],
  };

  const mainTwoHand = createRigPlayer(bundle);
  assert.equal(mainTwoHand.setLoadout({
    back: 'iron_sword',
    weapon_float: 'spirit_grimoire',
    hand_R: 'knight_greatsword',
    hand_L: 'iron_sword',
  }), mainTwoHand);
  assert.deepEqual(mainTwoHand.getSlots(), {
    hand_R: 'knight_greatsword',
    hand_L: null,
    weapon_float: 'spirit_grimoire',
    headgear: null,
    back: null,
  });

  const offTwoHand = createRigPlayer(bundle);
  offTwoHand.setLoadout({
    hand_R: 'iron_sword',
    hand_L: 'knight_greatsword',
    weapon_float: 'spirit_grimoire',
  });
  assert.deepEqual(offTwoHand.getSlots(), {
    hand_R: null,
    hand_L: 'knight_greatsword',
    weapon_float: 'spirit_grimoire',
    headgear: null,
    back: null,
  });

  const bothOneHand = createRigPlayer(bundle);
  bothOneHand.setLoadout({ weapon_float: 'spirit_grimoire' });
  bothOneHand.setLoadout({ hand_R: 'iron_sword', hand_L: 'twin_dagger' });
  assert.deepEqual(bothOneHand.getSlots(), {
    hand_R: 'iron_sword',
    hand_L: 'twin_dagger',
    weapon_float: 'spirit_grimoire',
    headgear: null,
    back: null,
  });
});

test('setLoadout rejects unknown slot keys and undeclared profile slots', () => {
  const side = createRigPlayer(SIDE);
  assert.throws(
    () => side.setLoadout({ tail: 'iron_sword' } as unknown as Parameters<RigPlayer['setLoadout']>[0]),
    /slot/i,
  );

  const quad = createRigPlayer(QUAD);
  assert.throws(
    () => quad.setLoadout({ hand_R: 'iron_sword' } as unknown as Parameters<RigPlayer['setLoadout']>[0]),
    /hand_R|slot/i,
  );
});

test('getState returns a pure snapshot without advancing the clock', () => {
  const player = createRigPlayer(SIDE);
  const initial = {
    actionId: 'idle',
    direction: 'R',
    frameIndex: 0,
    frameCount: 4,
    elapsedMs: 0,
    finished: false,
  };
  assert.deepEqual(player.getState(), initial);
  assert.deepEqual(player.getState(), initial);
  assert.deepEqual(player.step(0), initial);

  const stepped = player.step(50);
  assert.equal(stepped.elapsedMs, 50);
  const snapshot = player.getState();
  assert.deepEqual(snapshot, stepped);
  assert.deepEqual(player.getState(), snapshot);

  snapshot.elapsedMs = 999;
  snapshot.actionId = 'walk';
  assert.deepEqual(player.getState(), stepped);
  assert.equal(player.getState().elapsedMs, 50);
});

test('introspection exposes schema, directions, palettes, and loadout-aware actions', () => {
  const side = createRigPlayer(SIDE);
  assert.deepEqual(side.getSchema(), SIDE.slotSchema);
  assert.deepEqual(side.getSchema(), resolveSlotSchema(SIDE));
  assert.equal(side.getSchema().primaryWeaponSlot, 'weapon_float');
  assert.deepEqual(side.getSchema().equipmentSlots.map((slot) => slot.id), ['weapon_float']);

  const cozy = createRigPlayer(COZY);
  assert.deepEqual(cozy.getSchema(), resolveSlotSchema(COZY));
  assert.equal(cozy.getSchema().primaryWeaponSlot, null);
  assert.equal(createRigPlayer(QUAD).getSchema().primaryWeaponSlot, 'weapon_float');

  assert.deepEqual(side.getDirections(), ['R', 'L']);
  assert.deepEqual(cozy.getDirections(), ['S', 'E', 'N', 'W']);
  assert.deepEqual(createRigPlayer(COZY_ISO8).getDirections(), ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW']);

  assert.deepEqual([...side.getPalettes()].sort(), ['ember', 'forest', 'frost', 'original']);
  assert.deepEqual([...cozy.getPalettes()].sort(), ['ember', 'forest', 'frost', 'original']);

  const legacySide = createRigPlayer(SIDE_WITH_HAT);
  const idleActions = legacySide.getAvailableActions();
  assert.deepEqual(Object.keys(idleActions).sort(), Object.keys(SIDE_WITH_HAT.actions).sort());
  assert.equal(idleActions.idle!.available, true);
  assert.deepEqual(idleActions.idle!.matchedBySlots, []);
  assert.equal(idleActions.attack!.available, false);
  assert.match(idleActions.attack!.missingReason ?? '', /hand_R must be any_equipped/);
  assert.equal(idleActions.attack_unarmed!.available, true);
  assert.deepEqual(idleActions.attack_unarmed!.matchedBySlots, ['hand_R', 'hand_L']);

  legacySide.setLoadout({ hand_R: 'iron_sword', weapon_float: 'spirit_grimoire' });
  const armedActions = legacySide.getAvailableActions();
  assert.equal(armedActions.attack!.available, true);
  assert.deepEqual(armedActions.attack!.matchedBySlots, ['hand_R']);
  assert.equal(armedActions.cast!.available, true);
  assert.deepEqual(armedActions.cast!.matchedBySlots, ['weapon_float']);
  assert.equal(armedActions.attack_unarmed!.available, false);
  assert.match(armedActions.attack_unarmed!.missingReason ?? '', /hand_R must be empty/);
});

test('mutating setters are chainable and return the same player', () => {
  const player = createRigPlayer(SIDE_WITH_HAT);
  const results = [
    player.setDirection('L'),
    player.setOutfit('mage_robe'),
    player.setSlot('hand_R', 'iron_sword'),
    player.setLoadout({ hand_L: 'twin_dagger', weapon_float: 'spirit_grimoire' }),
    player.setMainHand('iron_sword'),
    player.setOffHand('twin_dagger'),
    player.setFloatWeapon('spirit_grimoire'),
    player.setBack(null),
    player.setWeapon('crystal_staff'),
    player.setHat('cozy_hat'),
    player.setPalette('ember'),
    player.setHairMode('hat'),
    player.setCarryMode('back'),
    player.setUnifiedOutline(true),
    player.setVfxBank(VFX_BANK),
    player.setShowVfx(false),
    player.setSpeed(1.5),
  ];
  for (const result of results) assert.equal(result, player);

  const chained = player
    .setDirection('R')
    .setPalette('original')
    .setUnifiedOutline(false)
    .setSpeed(1);
  assert.equal(chained, player);
});
