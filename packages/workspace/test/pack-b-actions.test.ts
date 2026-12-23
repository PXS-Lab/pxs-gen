import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { inferActionRequirements, resolveActionId } from '../../runtime/src/action-taxonomy.ts';
import type { ActionSpec } from '../src/ik-emitter.ts';
import type { RigCharacterBundle } from '../src/rig-pipeline.ts';

const ACTIONS_DIR = fileURLToPath(new URL('../actions/side_chibi_64', import.meta.url));
const RIG_PATH = fileURLToPath(new URL('../rigs/side_chibi_64_mvp/rig.json', import.meta.url));

type WeaponClass = 'bow' | 'polearm' | 'staff' | 'lantern' | 'rapier' | 'scythe' | 'whip';

interface PackBActionContract {
  id: string;
  frameDurationMs: number;
  loop: boolean;
  weaponClass: WeaponClass;
  canonicalId?: string;
  veraSource?: string;
  combo?: { group: 'bow'; step: number; total: 4; next?: string };
}

const PACK_B_ACTIONS: readonly PackBActionContract[] = [
  { id: 'attack_bow', frameDurationMs: 158, loop: true, weaponClass: 'bow', combo: { group: 'bow', step: 1, total: 4, next: 'attack_bow_1' } },
  { id: 'attack_bow_1', frameDurationMs: 103, loop: false, weaponClass: 'bow', combo: { group: 'bow', step: 2, total: 4, next: 'attack_bow_2' } },
  { id: 'attack_bow_2', frameDurationMs: 88, loop: false, weaponClass: 'bow', combo: { group: 'bow', step: 3, total: 4, next: 'attack_bow_3' } },
  { id: 'attack_bow_3', frameDurationMs: 123, loop: false, weaponClass: 'bow', combo: { group: 'bow', step: 4, total: 4 } },
  { id: 'attack_polearm', frameDurationMs: 131, loop: true, weaponClass: 'polearm' },
  { id: 'attack_staff', frameDurationMs: 163, loop: true, weaponClass: 'staff' },
  { id: 'attack_lantern_swing', frameDurationMs: 129, loop: false, weaponClass: 'lantern', canonicalId: 'lantern_swing', veraSource: 'attack_vera_lantern' },
  { id: 'attack_rapier_thrust', frameDurationMs: 90, loop: false, weaponClass: 'rapier', canonicalId: 'rapier_thrust', veraSource: 'attack_vera_rapier' },
  { id: 'attack_scythe_cleave', frameDurationMs: 135, loop: false, weaponClass: 'scythe', canonicalId: 'scythe_cleave', veraSource: 'attack_vera_scythe' },
  { id: 'attack_whip_arc', frameDurationMs: 114, loop: false, weaponClass: 'whip', canonicalId: 'whip_arc', veraSource: 'attack_vera_whip' },
] as const;

const VERA_IDS = ['attack_vera_lantern', 'attack_vera_rapier', 'attack_vera_scythe', 'attack_vera_whip'] as const;

const POSE_FIELDS = [
  'bob',
  'leanDeg',
  'legRFwd',
  'legLFwd',
  'footRLift',
  'footLLift',
  'toeRPitch',
  'toeLPitch',
  'armRSwing',
  'armLSwing',
  'elbowRBend',
  'elbowLBend',
] as const;

const loadAction = async (id: string): Promise<ActionSpec & { taxonomy?: Record<string, unknown> }> => JSON.parse(
  await readFile(join(ACTIONS_DIR, `${id}.json`), 'utf8'),
) as ActionSpec & { taxonomy?: Record<string, unknown> };

const collectStrings = (value: unknown, out: string[] = []): string[] => {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((entry) => collectStrings(entry, out));
  else if (typeof value === 'object' && value !== null) Object.values(value).forEach((entry) => collectStrings(entry, out));
  return out;
};

test('ten Pack B action files exist with four frames, fixed timing, and source playback semantics', async () => {
  for (const expected of PACK_B_ACTIONS) {
    const action = await loadAction(expected.id);
    assert.equal(action.schemaVersion, 'pxs-action/1', expected.id);
    assert.equal(action.id, expected.id, expected.id);
    assert.equal(action.profile, 'side_chibi_64', expected.id);
    assert.equal(action.direction, 'R', expected.id);
    assert.equal(action.frames.length, 4, `${expected.id} must contain four frames`);
    assert.ok(Number.isInteger(action.frameDurationMs), `${expected.id}.frameDurationMs must be an integer`);
    assert.equal(action.frameDurationMs, expected.frameDurationMs, `${expected.id}.frameDurationMs`);
    assert.equal(action.loop, expected.loop, `${expected.id}.loop`);
    assert.equal(action.weaponSocket, 'hand_R', `${expected.id}.weaponSocket`);
    assert.equal(action.preserveAirLift, false, `${expected.id}.preserveAirLift`);
    for (const [index, frame] of action.frames.entries()) {
      for (const field of POSE_FIELDS) {
        assert.ok(Number.isFinite(frame[field]), `${expected.id} frame ${index} ${field}`);
      }
    }
    const poses = new Set(action.frames.map((frame) => JSON.stringify(frame)));
    assert.ok(poses.size >= 3, `${expected.id} must not repeat a single pose across its four frames`);
  }
});

test('Pack B actions declare exact Taxonomy v1 metadata with the bow combo chain', async () => {
  for (const expected of PACK_B_ACTIONS) {
    const action = await loadAction(expected.id);
    const taxonomy = action.taxonomy;
    assert.ok(taxonomy, `${expected.id} must declare taxonomy`);
    assert.equal(taxonomy.canonicalId, expected.canonicalId ?? expected.id, `${expected.id}.taxonomy.canonicalId`);
    assert.equal(taxonomy.category, 'combat', `${expected.id}.taxonomy.category`);
    assert.equal(taxonomy.weaponClass, expected.weaponClass, `${expected.id}.taxonomy.weaponClass`);
    assert.equal(taxonomy.styleVariant, 'default', `${expected.id}.taxonomy.styleVariant`);
    assert.deepEqual(
      taxonomy.aliases,
      expected.veraSource === undefined ? [expected.id] : [expected.id, expected.veraSource],
      `${expected.id}.taxonomy.aliases`,
    );
    if (expected.combo === undefined) {
      assert.equal(Object.hasOwn(taxonomy, 'combo'), false, `${expected.id} must omit combo`);
    } else {
      assert.deepEqual(taxonomy.combo, expected.combo, `${expected.id}.taxonomy.combo`);
    }
  }
});

test('Pack B action IDs are character-neutral and Vera source names appear only in aliases', async () => {
  for (const expected of PACK_B_ACTIONS) {
    const raw = await readFile(join(ACTIONS_DIR, `${expected.id}.json`), 'utf8');
    const action = JSON.parse(raw) as ActionSpec & { taxonomy?: Record<string, unknown> };
    assert.equal(expected.id.includes('vera'), false, `${expected.id} must not contain a character name`);
    assert.equal(action.id, expected.id, `${expected.id} id must be canonical`);
    assert.equal(action.taxonomy?.canonicalId, expected.canonicalId ?? expected.id, `${expected.id} canonicalId must be character-neutral`);
    for (const vera of VERA_IDS) {
      assert.equal(raw.includes(vera), vera === expected.veraSource, `${expected.id} Vera alias placement for ${vera}`);
    }
    const outsideAliases: Record<string, unknown> = { ...action, taxonomy: undefined };
    const taxonomy: Record<string, unknown> = action.taxonomy ?? {};
    const { aliases: _aliases, ...taxonomyWithoutAliases } = taxonomy;
    for (const value of collectStrings([outsideAliases, taxonomyWithoutAliases])) {
      for (const vera of VERA_IDS) assert.notEqual(value, vera, `${expected.id} Vera ID outside taxonomy.aliases`);
    }
  }
});

test('shipped MVP rig retires all weapon-locked Pack B actions', async () => {
  const rig = JSON.parse(await readFile(RIG_PATH, 'utf8')) as RigCharacterBundle;
  for (const expected of PACK_B_ACTIONS) {
    assert.equal(Object.hasOwn(rig.actions, expected.id), false, `${expected.id} retired from MVP rig`);
  }
});

test('synthetic Pack B bundle preserves authored taxonomies and resolves canonical IDs and Vera aliases', async () => {
  const baseRig = JSON.parse(await readFile(RIG_PATH, 'utf8')) as RigCharacterBundle;
  const templateAction = baseRig.actions.cast!;
  const actions: RigCharacterBundle['actions'] = {};
  for (const expected of PACK_B_ACTIONS) {
    const spec = await loadAction(expected.id);
    const taxonomy = spec.taxonomy as NonNullable<typeof templateAction.taxonomy>;
    const requirements = inferActionRequirements(expected.id, { ...taxonomy, requirements: undefined });
    actions[expected.id] = {
      ...structuredClone(templateAction),
      id: expected.id,
      taxonomy: { ...taxonomy, ...(requirements === undefined ? {} : { requirements }) },
    };
  }
  const synthetic: RigCharacterBundle = { ...structuredClone(baseRig), id: 'synthetic_pack_b', actions };

  for (const expected of PACK_B_ACTIONS) {
    assert.ok(synthetic.actions[expected.id], `${expected.id} must be present`);
    const compiled = synthetic.actions[expected.id]!.taxonomy;
    assert.ok(compiled, `${expected.id} compiled taxonomy`);
    const { requirements, ...authored } = compiled;
    assert.deepEqual(authored, (await loadAction(expected.id)).taxonomy, `${expected.id} compiled taxonomy`);
    assert.deepEqual(
      requirements,
      inferActionRequirements(expected.id, { ...compiled, requirements: undefined }),
      `${expected.id} compiled requirements`,
    );
    if (expected.canonicalId === undefined) continue;
    assert.ok(expected.veraSource, `${expected.id} must declare its Vera source alias`);
    assert.equal(resolveActionId(synthetic, expected.canonicalId), expected.id, `${expected.canonicalId} canonical resolution`);
    assert.equal(resolveActionId(synthetic, expected.id), expected.id, `${expected.id} exact-key resolution`);
    assert.equal(resolveActionId(synthetic, expected.veraSource), expected.id, `${expected.veraSource} legacy-alias resolution`);
  }
});
