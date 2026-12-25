import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { inferActionRequirements } from '../../runtime/src/action-taxonomy.ts';
import type { ActionSpec } from '../src/ik-emitter.ts';
import type { RigCharacterBundle } from '../src/rig-pipeline.ts';

const ACTIONS_DIR = fileURLToPath(new URL('../actions/side_chibi_64', import.meta.url));
const RIG_PATH = fileURLToPath(new URL('../rigs/side_chibi_64_mvp/rig.json', import.meta.url));

interface PackAActionContract {
  id: string;
  loop: boolean;
  weaponClass: 'sword' | 'heavy' | 'dual' | 'unarmed';
  combo?: { group: 'sword' | 'heavy'; step: number; total: number; next?: string };
}

const PACK_A_ACTIONS: readonly PackAActionContract[] = [
  {
    id: 'attack_sword_1',
    loop: false,
    weaponClass: 'sword',
    combo: { group: 'sword', step: 1, total: 3, next: 'attack_sword_2' },
  },
  {
    id: 'attack_sword_2',
    loop: false,
    weaponClass: 'sword',
    combo: { group: 'sword', step: 2, total: 3, next: 'attack_sword_3' },
  },
  {
    id: 'attack_sword_3',
    loop: false,
    weaponClass: 'sword',
    combo: { group: 'sword', step: 3, total: 3 },
  },
  {
    id: 'attack_heavy',
    loop: true,
    weaponClass: 'heavy',
    combo: { group: 'heavy', step: 1, total: 4, next: 'attack_heavy_1' },
  },
  {
    id: 'attack_heavy_1',
    loop: false,
    weaponClass: 'heavy',
    combo: { group: 'heavy', step: 2, total: 4, next: 'attack_heavy_2' },
  },
  {
    id: 'attack_heavy_2',
    loop: false,
    weaponClass: 'heavy',
    combo: { group: 'heavy', step: 3, total: 4, next: 'attack_heavy_spin' },
  },
  {
    id: 'attack_heavy_spin',
    loop: true,
    weaponClass: 'heavy',
    combo: { group: 'heavy', step: 4, total: 4 },
  },
  {
    id: 'attack_dual',
    loop: true,
    weaponClass: 'dual',
  },
  {
    id: 'attack_unarmed',
    loop: true,
    weaponClass: 'unarmed',
  },
] as const;

const loadAction = async (id: string): Promise<ActionSpec & { taxonomy?: Record<string, unknown> }> => JSON.parse(
  await readFile(join(ACTIONS_DIR, `${id}.json`), 'utf8'),
) as ActionSpec & { taxonomy?: Record<string, unknown> };

test('nine Pack A action files exist with four frames and playback semantics', async () => {
  for (const expected of PACK_A_ACTIONS) {
    const action = await loadAction(expected.id);
    assert.equal(action.schemaVersion, 'pxs-action/1', expected.id);
    assert.equal(action.id, expected.id, expected.id);
    assert.equal(action.profile, 'side_chibi_64', expected.id);
    assert.equal(action.direction, 'R', expected.id);
    assert.equal(action.frames.length, 4, `${expected.id} must contain four frames`);
    assert.ok(Number.isFinite(action.frameDurationMs) && action.frameDurationMs > 0, `${expected.id}.frameDurationMs`);
    assert.ok(Number.isInteger(action.frameDurationMs), `${expected.id}.frameDurationMs must be an integer`);
    assert.equal(action.loop, expected.loop, `${expected.id}.loop`);
    assert.equal(action.weaponSocket, expected.id === 'attack_unarmed' ? 'weapon_float' : 'hand_R', `${expected.id}.weaponSocket`);
    assert.equal(action.preserveAirLift, false, `${expected.id}.preserveAirLift`);
  }
});

test('Pack A actions declare exact Taxonomy v1 metadata with combo.group chains', async () => {
  for (const expected of PACK_A_ACTIONS) {
    const action = await loadAction(expected.id);
    const taxonomy = action.taxonomy;
    assert.ok(taxonomy, `${expected.id} must declare taxonomy`);
    assert.equal(taxonomy.canonicalId, expected.id, `${expected.id}.taxonomy.canonicalId`);
    assert.equal(taxonomy.category, 'combat', `${expected.id}.taxonomy.category`);
    assert.equal(taxonomy.weaponClass, expected.weaponClass, `${expected.id}.taxonomy.weaponClass`);
    assert.equal(taxonomy.styleVariant, 'default', `${expected.id}.taxonomy.styleVariant`);
    assert.deepEqual(taxonomy.aliases, [expected.id], `${expected.id}.taxonomy.aliases`);
    if (expected.combo === undefined) {
      assert.equal(Object.hasOwn(taxonomy, 'combo'), false, `${expected.id} must omit combo`);
    } else {
      assert.deepEqual(taxonomy.combo, expected.combo, `${expected.id}.taxonomy.combo`);
    }
  }
});

test('shipped MVP rig retains only weapon-independent attack_unarmed from Pack A with authored taxonomy', async () => {
  const rig = JSON.parse(await readFile(RIG_PATH, 'utf8')) as RigCharacterBundle;
  for (const expected of PACK_A_ACTIONS) {
    if (expected.id === 'attack_unarmed') {
      assert.ok(rig.actions[expected.id], `${expected.id} must be compiled`);
      const compiled = rig.actions[expected.id]!.taxonomy;
      assert.ok(compiled, `${expected.id} compiled taxonomy`);
      const { requirements, ...authored } = compiled;
      assert.deepEqual(authored, (await loadAction(expected.id)).taxonomy, `${expected.id} compiled taxonomy`);
      assert.equal(requirements, undefined, `${expected.id} omits serialized requirements`);
      assert.ok(
        inferActionRequirements(expected.id, { ...compiled, requirements: undefined })?.length,
        `${expected.id} inferred requirements`,
      );
    } else {
      assert.equal(Object.hasOwn(rig.actions, expected.id), false, `${expected.id} retired from MVP rig`);
    }
  }
});

test('Pack A authored taxonomies map to expected runtime slot requirements', async () => {
  const expectedRequirements: Record<string, unknown> = {
    attack_sword_1: [[{ slot: 'hand_R', state: 'sword' }]],
    attack_sword_2: [[{ slot: 'hand_R', state: 'sword' }]],
    attack_sword_3: [[{ slot: 'hand_R', state: 'sword' }]],
    attack_heavy: [[{ slot: 'hand_R', state: 'heavy' }]],
    attack_heavy_1: [[{ slot: 'hand_R', state: 'heavy' }]],
    attack_heavy_2: [[{ slot: 'hand_R', state: 'heavy' }]],
    attack_heavy_spin: [[{ slot: 'hand_R', state: 'heavy' }]],
    attack_dual: [[{ slot: 'hand_R', state: 'dual' }, { slot: 'hand_L', state: 'dual' }]],
    attack_unarmed: [[{ slot: 'hand_R', state: 'empty' }, { slot: 'hand_L', state: 'empty' }]],
  };
  for (const expected of PACK_A_ACTIONS) {
    const spec = await loadAction(expected.id);
    assert.deepEqual(
      inferActionRequirements(expected.id, spec.taxonomy as Parameters<typeof inferActionRequirements>[1]),
      expectedRequirements[expected.id],
      `${expected.id} expected inferred requirements`,
    );
  }
});
