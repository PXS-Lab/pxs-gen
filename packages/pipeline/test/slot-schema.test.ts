import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { encodePng } from '../src/png.ts';
import { emitAction, type ActionSpec } from '../src/ik-emitter.ts';
import { RIG_PROFILES, SIDE_CHIBI_64_PROFILE, type RigProfile, type RigProfileId, type SocketId } from '../src/rig-profile.ts';
import { compileRigCharacter } from '../src/rig-pipeline.ts';
import { validateSlotOverrides } from '../src/rig-slots.ts';

const HUMANOID_IDS: readonly RigProfileId[] = [
  'side_chibi_64', 'chibi_32',
];
const NO_WEAPON_IDS: readonly RigProfileId[] = [
  'cozy_48', 'cozy_48_iso8', 'heroic_128', 'heroic_128_iso8', 'heroic_256', 'heroic_256_iso8',
];
const FLOAT_WEAPON_IDS: readonly RigProfileId[] = [
  'studio_64', 'studio_64_iso8', 'chibi_32_iso8',
];
const HUMANOID_SOCKETS: readonly SocketId[] = ['hand_R', 'hand_L', 'weapon_float', 'back', 'head_top'];
const HUMANOID_SLOTS = ['hand_R', 'hand_L', 'weapon_float', 'headgear', 'back'];

function profile(id: RigProfileId): RigProfile {
  const value = RIG_PROFILES[id];
  assert.ok(value, `${id} registered`);
  return value;
}

test('humanoid profiles declare anatomical sockets and equipment slots', () => {
  for (const id of HUMANOID_IDS) {
    const p = profile(id);
    assert.deepEqual(Object.keys(p.sockets).sort(), [...HUMANOID_SOCKETS].sort(), `${id} sockets`);
    assert.deepEqual(p.equipmentSlots.map((slot) => slot.id).sort(), [...HUMANOID_SLOTS].sort(), `${id} equipment slots`);
    assert.equal(p.primaryWeaponSlot, 'hand_R', `${id} primaryWeaponSlot`);
    for (const slot of p.equipmentSlots) {
      assert.ok(Object.hasOwn(p.sockets, slot.socket), `${id} slot ${slot.id} socket ${slot.socket} declared`);
    }
    const offHand = p.equipmentSlots.find((slot) => slot.id === 'hand_L');
    assert.equal(offHand?.reservedByTwoHand, true, `${id} hand_L reserved by two-hand`);
  }
  for (const id of NO_WEAPON_IDS) {
    const p = profile(id);
    assert.deepEqual(Object.keys(p.sockets).sort(), ['back', 'head_top'], `${id} sockets`);
    assert.deepEqual(p.equipmentSlots.map((slot) => slot.id).sort(), ['back', 'headgear'], `${id} equipment slots`);
    assert.equal(p.primaryWeaponSlot, null, `${id} primaryWeaponSlot`);
    for (const slot of p.equipmentSlots) {
      assert.ok(Object.hasOwn(p.sockets, slot.socket), `${id} slot ${slot.id} socket ${slot.socket} declared`);
    }
  }
  for (const id of FLOAT_WEAPON_IDS) {
    const p = profile(id);
    assert.deepEqual(Object.keys(p.sockets).sort(), ['back', 'head_top', 'weapon_float'], `${id} sockets`);
    assert.deepEqual(p.equipmentSlots.map((slot) => slot.id).sort(), ['back', 'headgear', 'weapon_float'], `${id} equipment slots`);
    assert.equal(p.primaryWeaponSlot, 'weapon_float', `${id} primaryWeaponSlot`);
    for (const slot of p.equipmentSlots) {
      assert.ok(Object.hasOwn(p.sockets, slot.socket), `${id} slot ${slot.id} socket ${slot.socket} declared`);
    }
  }
});

test('quad_pet_64 declares only weapon_float, back, head_top sockets and no hands or hair_top', () => {
  const quad = profile('quad_pet_64');
  assert.deepEqual(Object.keys(quad.sockets).sort(), ['back', 'head_top', 'weapon_float']);
  assert.deepEqual(quad.equipmentSlots.map((slot) => slot.id).sort(), ['back', 'headgear', 'weapon_float']);
  assert.equal(quad.primaryWeaponSlot, 'weapon_float');
  for (const slot of quad.equipmentSlots) {
    assert.ok(Object.hasOwn(quad.sockets, slot.socket), `slot ${slot.id} socket declared`);
  }
  assert.equal(Object.hasOwn(quad.sockets, 'hand_R'), false);
  assert.equal(Object.hasOwn(quad.sockets, 'hand_L'), false);
  assert.equal(quad.equipmentSlots.some((slot) => (slot.id as string) === 'hair_top'), false);
});

test('compileRigCharacter serializes slotSchema deterministically and carries gear weaponClass/grip/compatibleSlots', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-slot-schema-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const action: ActionSpec = {
    schemaVersion: 'pxs-action/1',
    id: 'walk',
    profile: 'side_chibi_64',
    direction: 'R',
    frameDurationMs: 150,
    loop: true,
    weaponSocket: 'weapon_float',
    frames: [{ bob: 0 }, { bob: 0 }, { bob: 0 }, { bob: 0 }],
  };
  const cardPath = join(root, 'walk.png');
  await writeFile(cardPath, emitAction({ action, profile: SIDE_CHIBI_64_PROFILE }).card.png);
  const gearRgba = new Uint8Array(8 * 8 * 4);
  for (let i = 0; i < 8 * 8; i += 1) gearRgba.set([180, 120, 60, 255], i * 4);
  const gearPath = join(root, 'gear.png');
  await writeFile(gearPath, encodePng(8, 8, gearRgba));
  const compile = () => compileRigCharacter({
    id: 'slot_schema_rig',
    profile: SIDE_CHIBI_64_PROFILE,
    actions: [{ id: 'walk', rawPath: cardPath, baseRawPath: cardPath, keyframes: action }],
    gear: [
      {
        id: 'greatsword', label: 'Greatsword', kind: 'weapon', rawPath: gearPath,
        target: { width: 4, height: 4 }, anchorFraction: { x: 0.5, y: 0.5 }, offset: { x: 0, y: 0 },
        mount: 'weapon_grip', socket: 'hand_R', rotateWithSocket: true,
        weaponClass: 'heavy', grip: '2h', compatibleSlots: ['hand_R'],
      },
      {
        id: 'plain_sword', label: 'Plain Sword', kind: 'weapon', rawPath: gearPath,
        target: { width: 4, height: 4 }, anchorFraction: { x: 0.5, y: 0.5 }, offset: { x: 0, y: 0 },
        mount: 'weapon_grip', socket: 'hand_R', rotateWithSocket: true,
      },
    ],
  });
  const first = await compile();
  const second = await compile();
  assert.deepEqual(first.slotSchema, second.slotSchema, 'slotSchema deterministic');
  assert.deepEqual(first.slotSchema, {
    sockets: ['hand_R', 'hand_L', 'weapon_float', 'back', 'head_top'],
    equipmentSlots: SIDE_CHIBI_64_PROFILE.equipmentSlots,
    primaryWeaponSlot: 'hand_R',
    supportsSwappableHead: false,
  });
  assert.equal(first.weapons.greatsword?.weaponClass, 'heavy');
  assert.equal(first.weapons.greatsword?.grip, '2h');
  assert.deepEqual(first.weapons.greatsword?.compatibleSlots, ['hand_R']);
  assert.equal(Object.hasOwn(first.weapons.plain_sword!, 'weaponClass'), false);
  assert.equal(Object.hasOwn(first.weapons.plain_sword!, 'grip'), false);
  assert.equal(Object.hasOwn(first.weapons.plain_sword!, 'compatibleSlots'), false);
});

test('validateSlotOverrides accepts hand_R, hand_L, back alongside legacy ids and rejects unknown ids', () => {
  const valid = validateSlotOverrides({
    schemaVersion: 'pxs-slot-overrides/1',
    slots: {
      hand_R: { all: { rotationDeg: 5 } },
      hand_L: { all: { offset: { x: 1 } } },
      back: { all: { scale: 1.1 } },
      weapon: { all: { offset: { y: 1 } } },
      weapon_float: { all: { layer: 'front' } },
      headgear: { all: { offset: { y: 2 } } },
      hair_top: { all: { rotationDeg: 1 } },
    },
  });
  assert.deepEqual(Object.keys(valid.slots).sort(), ['back', 'hair_top', 'hand_L', 'hand_R', 'headgear', 'weapon', 'weapon_float']);
  assert.throws(
    () => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', slots: { tail: { all: { offset: { x: 1 } } } } }),
    { code: 'SLOTS_INVALID' },
  );
});
