import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  evaluateActionAvailability,
  inferActionRequirements,
  inferActionTaxonomy,
  type WeaponClass,
} from '../../runtime/src/action-taxonomy.ts';
import { createRigPlayer } from '../../runtime/src/rig-player.ts';
import type { EquipmentSlotId, RigCharacterBundle } from '../../runtime/src/rig-types.ts';
import { decodeSpriteIndices } from '../src/rig-pipeline.ts';
import { SIDE_CHIBI_64_PROFILE } from '../src/rig-profile.ts';

const bundle = JSON.parse(await readFile(
  new URL('../rigs/side_chibi_64_mvp/rig.json', import.meta.url),
  'utf8',
)) as RigCharacterBundle;

const EXPECTED_WEAPONS: Record<string, {
  weaponClass: WeaponClass;
  grip: '1h' | '2h' | 'float';
  compatibleSlots: readonly EquipmentSlotId[];
}> = {
  iron_sword: { weaponClass: 'sword', grip: '1h', compatibleSlots: ['hand_R', 'hand_L', 'weapon_float'] },
  crystal_staff: { weaponClass: 'staff', grip: '1h', compatibleSlots: ['hand_R', 'weapon_float'] },
  twin_dagger: { weaponClass: 'dual', grip: '1h', compatibleSlots: ['hand_R', 'hand_L'] },
  knight_greatsword: { weaponClass: 'heavy', grip: '2h', compatibleSlots: ['hand_R'] },
  hunter_bow: { weaponClass: 'bow', grip: '2h', compatibleSlots: ['hand_R'] },
  steel_halberd: { weaponClass: 'polearm', grip: '2h', compatibleSlots: ['hand_R'] },
  silver_rapier: { weaponClass: 'rapier', grip: '1h', compatibleSlots: ['hand_R', 'hand_L'] },
  crescent_scythe: { weaponClass: 'scythe', grip: '2h', compatibleSlots: ['hand_R'] },
  silver_whip: { weaponClass: 'whip', grip: '1h', compatibleSlots: ['hand_R'] },
  soul_lantern: { weaponClass: 'lantern', grip: '1h', compatibleSlots: ['hand_R', 'hand_L', 'weapon_float'] },
  spirit_grimoire: { weaponClass: 'any', grip: 'float', compatibleSlots: ['weapon_float'] },
};

function unlockedIds(loadout: Partial<Record<EquipmentSlotId, string | null>>): Set<string> {
  return new Set(evaluateActionAvailability(bundle, loadout).unlocked.map((entry) => entry.id));
}


test('MVP bundle ships all eleven weapons with explicit metadata, four LUTs, and non-empty RLE sprites', () => {
  assert.deepEqual(Object.keys(bundle.weapons), Object.keys(EXPECTED_WEAPONS));
  for (const [id, expected] of Object.entries(EXPECTED_WEAPONS)) {
    const gear = bundle.weapons[id]!;
    assert.equal(gear.weaponClass, expected.weaponClass, `${id} weaponClass`);
    assert.equal(gear.grip, expected.grip, `${id} grip`);
    assert.deepEqual(gear.compatibleSlots, expected.compatibleSlots, `${id} compatibleSlots`);
    assert.equal(gear.sprite.codec, 'rle-b64/1', `${id} codec`);
    assert.deepEqual(Object.keys(gear.sprite.luts).sort(), ['ember', 'forest', 'frost', 'original'], `${id} LUTs`);
    const indices = decodeSpriteIndices(gear.sprite);
    assert.equal(indices.length, gear.sprite.width * gear.sprite.height, `${id} decoded length`);
    assert.ok(indices.some((index) => index !== gear.sprite.transparentIndex), `${id} visible pixels`);
  }
  assert.deepEqual(bundle.slotSchema, {
    sockets: ['hand_R', 'hand_L', 'weapon_float', 'back', 'head_top'],
    equipmentSlots: SIDE_CHIBI_64_PROFILE.equipmentSlots,
    primaryWeaponSlot: 'hand_R',
    supportsSwappableHead: false,
  });
});

test('all twenty-one Combat actions carry explicit requirements matching runtime inference', () => {
  const combat = Object.entries(bundle.actions).filter(([id, action]) => inferActionTaxonomy(id, action.taxonomy).category === 'combat');
  assert.equal(combat.length, 21);
  for (const [id, action] of combat) {
    assert.ok(action.taxonomy?.requirements?.length, `${id} explicit requirements`);
    assert.deepEqual(
      action.taxonomy.requirements,
      inferActionRequirements(id, { ...action.taxonomy, requirements: undefined }),
      `${id} requirements`,
    );
  }
});

test('strict dual requires twin daggers in both hands', () => {
  assert.ok(unlockedIds({ hand_R: 'twin_dagger', hand_L: 'twin_dagger' }).has('attack_dual'));
  assert.ok(evaluateActionAvailability(bundle, { hand_R: 'iron_sword', hand_L: 'twin_dagger' })
    .locked.some((entry) => entry.id === 'attack_dual'));
  assert.ok(evaluateActionAvailability(bundle, { hand_R: 'twin_dagger', hand_L: 'iron_sword' })
    .locked.some((entry) => entry.id === 'attack_dual'));
});

test('two-handed weapons vacate hand_L without disturbing spirit_grimoire', () => {
  for (const id of ['knight_greatsword', 'hunter_bow', 'steel_halberd', 'crescent_scythe']) {
    const player = createRigPlayer(bundle);
    player.setOffHand('twin_dagger');
    player.setFloatWeapon('spirit_grimoire');
    player.setMainHand(id);
    assert.deepEqual(player.getSlots(), {
      hand_R: id,
      hand_L: null,
      weapon_float: 'spirit_grimoire',
      headgear: null,
      back: null,
    }, id);
  }
});

test('lantern unlocks swing and cast from either hand', () => {
  for (const slot of ['hand_R', 'hand_L'] as const) {
    const unlocked = unlockedIds({ [slot]: 'soul_lantern' });
    assert.ok(unlocked.has('attack_lantern_swing'), `${slot} lantern swing`);
    assert.ok(unlocked.has('cast'), `${slot} lantern cast`);
  }
});

test('bare hands plus grimoire keep unarmed and cast unlocked', () => {
  const unlocked = unlockedIds({ weapon_float: 'spirit_grimoire' });
  assert.ok(unlocked.has('attack_unarmed'));
  assert.ok(unlocked.has('cast'));
});

test('iron sword plus grimoire unlocks sword combo and cast simultaneously', () => {
  const unlocked = unlockedIds({ hand_R: 'iron_sword', weapon_float: 'spirit_grimoire' });
  assert.ok(unlocked.has('attack_sword_1'));
  assert.ok(unlocked.has('cast'));
});
