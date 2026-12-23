import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  evaluateActionAvailability,
  inferActionRequirements,
  inferActionTaxonomy,
  type WeaponClass,
} from '../../runtime/src/action-taxonomy.ts';
import { createRigPlayer } from '../../runtime/src/rig-player.ts';
import type {
  EquipmentSlotId,
  RigCharacterBundle,
  SerializedActionSingle,
  SerializedGear,
} from '../../runtime/src/rig-types.ts';
import type { ActionSpec } from '../src/ik-emitter.ts';
import { decodeSpriteIndices } from '../src/rig-pipeline.ts';
import { SIDE_CHIBI_64_PROFILE } from '../src/rig-profile.ts';

const ACTIONS_DIR = fileURLToPath(new URL('../actions/side_chibi_64', import.meta.url));
const bundle = JSON.parse(await readFile(
  new URL('../rigs/side_chibi_64_mvp/rig.json', import.meta.url),
  'utf8',
)) as RigCharacterBundle;

const MVP_ACTION_IDS = [
  'idle', 'walk', 'run', 'walk_exhausted', 'skid', 'jump', 'fall',
  'roll', 'guard', 'parry_recoil', 'hit', 'death', 'attack_unarmed', 'cast',
] as const;

const LEGACY_COMBAT_ACTION_IDS = [
  'attack', 'attack_bow', 'attack_bow_1', 'attack_bow_2', 'attack_bow_3',
  'attack_dual', 'attack_heavy', 'attack_heavy_1', 'attack_heavy_2', 'attack_heavy_spin',
  'attack_lantern_swing', 'attack_polearm', 'attack_rapier_thrust', 'attack_scythe_cleave',
  'attack_staff', 'attack_sword_1', 'attack_sword_2', 'attack_sword_3',
  'attack_unarmed', 'attack_whip_arc', 'cast',
] as const;

const LEGACY_EXPECTED_WEAPONS: Record<string, {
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

async function buildMultiSlotFixture(): Promise<RigCharacterBundle> {
  const baseAction = bundle.actions.cast as SerializedActionSingle;
  const templateWeapon = bundle.weapons.spirit_grimoire!;
  const weapons: Record<string, SerializedGear> = {};
  for (const [id, spec] of Object.entries(LEGACY_EXPECTED_WEAPONS)) {
    weapons[id] = {
      ...structuredClone(templateWeapon),
      id,
      label: id,
      weaponClass: spec.weaponClass,
      grip: spec.grip,
      compatibleSlots: [...spec.compatibleSlots],
      socket: spec.grip === 'float' ? 'weapon_float' : 'hand_R',
      mount: spec.grip === 'float' ? 'weapon_float' as SerializedGear['mount'] : 'weapon_grip',
    };
  }
  const actions: Record<string, SerializedActionSingle> = {};
  for (const id of LEGACY_COMBAT_ACTION_IDS) {
    const spec = JSON.parse(await readFile(join(ACTIONS_DIR, `${id}.json`), 'utf8')) as ActionSpec;
    const baseTaxonomy = inferActionTaxonomy(id, spec.taxonomy);
    const requirements = inferActionRequirements(id, { ...baseTaxonomy, requirements: undefined });
    actions[id] = {
      ...structuredClone(baseAction),
      id,
      weaponSocket: id === 'cast' ? 'weapon_float' : 'hand_R',
      taxonomy: {
        ...baseTaxonomy,
        ...(requirements === undefined ? {} : { requirements }),
      },
    };
  }
  return {
    ...structuredClone(bundle),
    id: 'synthetic_multi_slot_fixture',
    actions,
    weapons,
    slotSchema: {
      sockets: ['hand_R', 'hand_L', 'weapon_float', 'back', 'head_top'],
      equipmentSlots: SIDE_CHIBI_64_PROFILE.equipmentSlots,
      primaryWeaponSlot: 'hand_R',
      supportsSwappableHead: false,
    },
  };
}

const multiSlotFixture = await buildMultiSlotFixture();

function unlockedIds(
  target: RigCharacterBundle,
  loadout: Partial<Record<EquipmentSlotId, string | null>>,
): Set<string> {
  return new Set(evaluateActionAvailability(target, loadout).unlocked.map((entry) => entry.id));
}

test('MVP bundle ships float-only spirit_grimoire, complete 24-color adventurer_tunic, zero hairLayers/hats, and 14 actions', () => {
  assert.deepEqual(Object.keys(bundle.actions), [...MVP_ACTION_IDS]);
  assert.deepEqual(Object.keys(bundle.weapons), ['spirit_grimoire']);
  assert.deepEqual(Object.keys(bundle.hats), []);
  assert.deepEqual(bundle.outfits, {
    adventurer_tunic: { id: 'adventurer_tunic', label: 'Adventurer Tunic', composition: 'complete' },
  });
  assert.equal(bundle.defaultOutfit, 'adventurer_tunic');

  const grimoire = bundle.weapons.spirit_grimoire!;
  assert.equal(grimoire.weaponClass, 'any');
  assert.equal(grimoire.grip, 'float');
  assert.deepEqual(grimoire.compatibleSlots, ['weapon_float']);
  assert.equal(grimoire.socket, 'weapon_float');
  assert.equal(grimoire.sprite.codec, 'rle-b64/1');
  assert.deepEqual(Object.keys(grimoire.sprite.luts).sort(), ['ember', 'forest', 'frost', 'original']);
  const indices = decodeSpriteIndices(grimoire.sprite);
  assert.equal(indices.length, grimoire.sprite.width * grimoire.sprite.height);
  assert.ok(indices.some((index) => index !== grimoire.sprite.transparentIndex));

  assert.deepEqual(bundle.slotSchema, {
    sockets: ['weapon_float'],
    equipmentSlots: [
      {
        id: 'weapon_float',
        label: 'Float Weapon',
        socket: 'weapon_float',
        kind: 'weapon',
        acceptsGrip: ['float'],
        defaultLayer: 'back',
      },
    ],
    primaryWeaponSlot: 'weapon_float',
    supportsSwappableHead: false,
  });

  for (const id of MVP_ACTION_IDS) {
    const action = bundle.actions[id] as SerializedActionSingle;
    assert.equal(action.weaponSocket, 'weapon_float', `${id} weaponSocket`);
    assert.equal(action.hairLayers, undefined, `${id} omits hairLayers`);
    assert.deepEqual(Object.keys(action.outfits ?? {}), ['adventurer_tunic'], `${id} outfit key`);
    assert.equal(action.outfits!.adventurer_tunic!.palette.length, 24, `${id} outfit palette size`);
    assert.equal(action.outfits!.adventurer_tunic!.frames.length, 4, `${id} outfit frame count`);
  }
});

test('shipped Combat actions infer runtime requirements cleanly', () => {
  const combat = Object.entries(bundle.actions)
    .filter(([id, action]) => inferActionTaxonomy(id, action.taxonomy).category === 'combat');
  assert.deepEqual(combat.map(([id]) => id), ['attack_unarmed', 'cast']);
  for (const [id, action] of combat) {
    const req = inferActionRequirements(id, { ...(action.taxonomy ?? { category: 'combat' }), requirements: undefined });
    assert.ok(req?.length, `${id} inferred requirements`);
  }
});

test('synthetic multi-slot fixture preserves all twenty-one Combat actions with explicit requirements', () => {
  const combat = Object.entries(multiSlotFixture.actions)
    .filter(([id, action]) => inferActionTaxonomy(id, action.taxonomy).category === 'combat');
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

test('strict dual requires twin daggers in both hands (synthetic multi-slot fixture)', () => {
  assert.ok(unlockedIds(multiSlotFixture, { hand_R: 'twin_dagger', hand_L: 'twin_dagger' }).has('attack_dual'));
  assert.ok(evaluateActionAvailability(multiSlotFixture, { hand_R: 'iron_sword', hand_L: 'twin_dagger' })
    .locked.some((entry) => entry.id === 'attack_dual'));
  assert.ok(evaluateActionAvailability(multiSlotFixture, { hand_R: 'twin_dagger', hand_L: 'iron_sword' })
    .locked.some((entry) => entry.id === 'attack_dual'));
});

test('two-handed weapons vacate hand_L without disturbing spirit_grimoire (synthetic multi-slot fixture)', () => {
  for (const id of ['knight_greatsword', 'hunter_bow', 'steel_halberd', 'crescent_scythe']) {
    const player = createRigPlayer(multiSlotFixture);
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

test('lantern unlocks swing and cast from either hand (synthetic multi-slot fixture)', () => {
  for (const slot of ['hand_R', 'hand_L'] as const) {
    const unlocked = unlockedIds(multiSlotFixture, { [slot]: 'soul_lantern' });
    assert.ok(unlocked.has('attack_lantern_swing'), `${slot} lantern swing`);
    assert.ok(unlocked.has('cast'), `${slot} lantern cast`);
  }
});

test('bare hands plus grimoire keep unarmed and cast unlocked', () => {
  const unlocked = unlockedIds(bundle, { weapon_float: 'spirit_grimoire' });
  assert.ok(unlocked.has('attack_unarmed'));
  assert.ok(unlocked.has('cast'));
});

test('iron sword plus grimoire unlocks sword combo and cast simultaneously (synthetic multi-slot fixture)', () => {
  const unlocked = unlockedIds(multiSlotFixture, { hand_R: 'iron_sword', weapon_float: 'spirit_grimoire' });
  assert.ok(unlocked.has('attack_sword_1'));
  assert.ok(unlocked.has('cast'));
});
