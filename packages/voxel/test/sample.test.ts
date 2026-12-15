import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

import { sampleClipState } from '@pxs-gen/protocol';
import type { CharacterBundle, DirectionId } from '@pxs-gen/protocol';
import { sampleVoxelCharacter as fixtureSampleVoxelCharacter } from '@pxs-gen/voxel-fixture';

import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';
import { sampleVoxelCharacter } from '../src/index.ts';

const cloneShared = (): CharacterBundle => structuredClone(SHARED_BUNDLE) as unknown as CharacterBundle;

const assertFixtureParity = (
  bundle: CharacterBundle,
  actionId: string,
  elapsedMs: number,
  options: { facing?: DirectionId; hideEquipment?: boolean } = {},
) => {
  const actual = sampleVoxelCharacter(bundle, actionId, elapsedMs, options);
  const expected = fixtureSampleVoxelCharacter(bundle, actionId, elapsedMs, options);
  assert.deepEqual(actual.state, expected.state);
  assert.deepEqual(actual.voxels, expected.voxels);
  assert.equal(actual.sampleSha256, expected.sampleSha256);
  assert.equal(
    actual.sampleSha256,
    createHash('sha256').update(JSON.stringify(actual.voxels)).digest('hex'),
  );
  assert.ok(Array.isArray(actual.order));
  return actual;
};

test('matches voxel-fixture for SHARED_BUNDLE, both facings and every greet frame', () => {
  for (const facing of [undefined, 'e', 'w'] as const) {
    for (const elapsed of [0, 50, 100, 150, 199]) {
      assertFixtureParity(SHARED_BUNDLE, 'greet', elapsed, facing === undefined ? {} : { facing });
    }
  }
  const bundle = cloneShared();
  bundle.clips.greet!.facingClips = {
    w: [
      { durationMs: 100, sockets: { arm: { pose: 'ready', translate: [0.5, 0, 0] } } },
      { durationMs: 100, sockets: { arm: { pose: 'strike', translate: [0.75, 0, 0] } } },
    ],
  };
  for (const facing of ['e', 'w'] as const) {
    for (const elapsed of [0, 100]) {
      assertFixtureParity(bundle as CharacterBundle, 'greet', elapsed, { facing });
    }
  }
  assert.notDeepEqual(
    sampleVoxelCharacter(bundle as CharacterBundle, 'greet', 0, { facing: 'e' }).voxels,
    sampleVoxelCharacter(bundle as CharacterBundle, 'greet', 0, { facing: 'w' }).voxels,
  );
});

test('matches voxel-fixture under defaultShading pbr', () => {
  const bundle = cloneShared();
  const pbr = bundle.palette.extensions!['pxs.pbr'] as {
    defaultShading: string;
    slotParams: { armor: { emissive: number[] } };
  };
  pbr.defaultShading = 'pbr';
  pbr.slotParams.armor.emissive = [100, 200, 100, 0];
  for (const elapsed of [0, 100]) {
    assertFixtureParity(bundle, 'greet', elapsed);
  }
});

function nestedTransformBundle(mode: 'position' | 'none'): CharacterBundle {
  const bundle = cloneShared();
  bundle.rig.slots.body.required = false;
  bundle.rig.sockets.root.pivot = [0, 0, 0];
  bundle.rig.sockets.probe = { parent: 'torso', pivot: [0.5, 0, 0], inheritTransform: mode };
  bundle.rig.slots.arm.socket = 'probe';
  bundle.rig.motionScale = 1.5;
  bundle.equipment = { arm: 'arm' };
  bundle.parts.arm.representations['vox-3d'] = {
    pivot: [0, 0, 0],
    voxelSize: 0.25,
    voxels: [
      [0, 0, 0, 'armor'],
      [1, 0, 0, 'armor'],
    ],
  };
  bundle.clips.greet.frames = [
    {
      durationMs: 100,
      sockets: {
        root: { translate: [0.1, 0, 0], rotate: [0, 0.2, 0] },
        torso: { translate: [0.25, 0, 0], rotate: [0.1, 0, Math.PI / 2], scale: [2, 2, 2] },
      },
    },
  ];
  return bundle;
}

test('matches voxel-fixture for inheritTransform position and none with nested rotation, scale and motionScale 1.5', () => {
  const position = assertFixtureParity(nestedTransformBundle('position'), 'greet', 0);
  const none = assertFixtureParity(nestedTransformBundle('none'), 'greet', 0);
  assert.notDeepEqual(position.voxels, none.voxels);
});

test('matches voxel-fixture with mixed per-part voxelSize', () => {
  const bundle = cloneShared();
  bundle.parts.body.representations['vox-3d'] = {
    pivot: [0, 0, 0],
    voxelSize: 0.5,
    voxels: [[1, 0, 0, 'armor']],
  };
  bundle.parts.head.representations['vox-3d'] = {
    pivot: [0, 0, 0],
    voxelSize: 0.125,
    voxels: [[2, 0, 0, 'skin']],
  };
  bundle.parts.arm.representations['vox-3d'] = {
    pivot: [0, 0, 0],
    voxelSize: 0.25,
    voxels: [[3, 0, 0, 'armor']],
  };
  for (const elapsed of [0, 100]) {
    assertFixtureParity(bundle as CharacterBundle, 'greet', elapsed);
  }
});

test('matches voxel-fixture with hideEquipment and orders only drawn slots', () => {
  const hidden = assertFixtureParity(SHARED_BUNDLE, 'greet', 0, { hideEquipment: true });
  assert.deepEqual(hidden.order, ['body:body', 'head:head']);
  const visible = assertFixtureParity(SHARED_BUNDLE, 'greet', 0);
  assert.deepEqual(visible.order, ['body:body', 'head:head', 'arm:arm']);
});

test('matches voxel-fixture with partOverride string/null and hidden sockets', () => {
  const bundle = cloneShared();
  bundle.clips.greet.frames = [
    { durationMs: 100, sockets: { arm: { partOverride: 'head' } } },
    { durationMs: 100, sockets: { arm: { partOverride: null } } },
    { durationMs: 100, sockets: { arm: { hidden: true } } },
  ];
  const overridden = assertFixtureParity(bundle as CharacterBundle, 'greet', 0);
  assert.deepEqual(overridden.order, ['body:body', 'arm:head', 'head:head']);
  const nulled = assertFixtureParity(bundle as CharacterBundle, 'greet', 100);
  assert.deepEqual(nulled.order, ['body:body', 'head:head']);
  const hidden = assertFixtureParity(bundle as CharacterBundle, 'greet', 200);
  assert.deepEqual(hidden.order, ['body:body', 'head:head']);
});

test('order follows transparentSortOrder ranking then part id then slot name', () => {
  assert.deepEqual(assertFixtureParity(SHARED_BUNDLE, 'greet', 0).order, ['body:body', 'head:head', 'arm:arm']);

  const reordered = cloneShared();
  reordered.rig.extensions!['pxs.rig3d'] = { transparentSortOrder: ['arm', 'body'] };
  assert.deepEqual(assertFixtureParity(reordered, 'greet', 0).order, [
    'arm:arm',
    'body:body',
    'head:head',
  ]);

  const unlisted = cloneShared();
  delete unlisted.rig.extensions!['pxs.rig3d'];
  assert.deepEqual(assertFixtureParity(unlisted, 'greet', 0).order, [
    'arm:arm',
    'body:body',
    'head:head',
  ]);

  const tied = cloneShared();
  tied.clips.greet.frames = [
    { durationMs: 100, sockets: { torso: { partOverride: 'head' }, arm: { partOverride: 'head' } } },
  ];
  assert.deepEqual(assertFixtureParity(tied as CharacterBundle, 'greet', 0).order, [
    'arm:head',
    'body:head',
    'head:head',
  ]);
});

test('equipment override replaces the equipped map and feeds hidesSlots', () => {
  const unequipArm = assertFixtureParity(SHARED_BUNDLE, 'greet', 0, {});
  assert.deepEqual(unequipArm.order, ['body:body', 'head:head', 'arm:arm']);
  const equipment = { body: 'body', head: 'head' };
  const withoutArm = sampleVoxelCharacter(SHARED_BUNDLE, 'greet', 0, { equipment });
  const expectedBundle = cloneShared();
  expectedBundle.equipment = equipment;
  const expected = fixtureSampleVoxelCharacter(expectedBundle as CharacterBundle, 'greet', 0);
  assert.deepEqual(withoutArm.state, expected.state);
  assert.deepEqual(withoutArm.voxels, expected.voxels);
  assert.equal(withoutArm.sampleSha256, expected.sampleSha256);
  assert.deepEqual(withoutArm.order, ['body:body', 'head:head']);

  const hiding = cloneShared();
  hiding.parts.body.hidesSlots = ['arm'];
  const equippedOverride = { body: 'body', head: 'head', arm: 'arm' };
  const hidden = sampleVoxelCharacter(hiding as CharacterBundle, 'greet', 0, { equipment: equippedOverride });
  const expectedHiding = cloneShared();
  expectedHiding.parts.body.hidesSlots = ['arm'];
  expectedHiding.equipment = equippedOverride;
  const hiddenExpected = fixtureSampleVoxelCharacter(expectedHiding as CharacterBundle, 'greet', 0);
  assert.deepEqual(hidden.voxels, hiddenExpected.voxels);
  assert.deepEqual(hidden.order, ['body:body', 'head:head']);

  const before = JSON.stringify(SHARED_BUNDLE);
  sampleVoxelCharacter(SHARED_BUNDLE, 'greet', 0, { equipment: { arm: 'arm' } });
  assert.equal(JSON.stringify(SHARED_BUNDLE), before);
});

test('state override replaces sampleClipState and ignores facing', () => {
  const state = sampleClipState(SHARED_BUNDLE, 'greet', 100);
  const overridden = sampleVoxelCharacter(SHARED_BUNDLE, 'greet', 0, { state });
  const expected = fixtureSampleVoxelCharacter(SHARED_BUNDLE, 'greet', 100);
  assert.deepEqual(overridden.state, state);
  assert.deepEqual(overridden.voxels, expected.voxels);
  assert.equal(overridden.sampleSha256, expected.sampleSha256);

  const bundle = cloneShared();
  bundle.clips.greet!.facingClips = {
    w: [{ durationMs: 100, sockets: { arm: { pose: 'strike', translate: [0.75, 0, 0] } } }],
  };
  const wState = sampleClipState(bundle as CharacterBundle, 'greet', 0, 'w');
  const withFacing = sampleVoxelCharacter(bundle as CharacterBundle, 'greet', 0, { facing: 'e', state: wState });
  const wExpected = fixtureSampleVoxelCharacter(bundle as CharacterBundle, 'greet', 0, { facing: 'w' });
  assert.deepEqual(withFacing.state, wState);
  assert.deepEqual(withFacing.voxels, wExpected.voxels);
  assert.notDeepEqual(
    withFacing.voxels,
    fixtureSampleVoxelCharacter(bundle as CharacterBundle, 'greet', 0, { facing: 'e' }).voxels,
  );
});

test('state override still resolves action tags from the actionId argument', () => {
  const bundle = cloneShared();
  bundle.actions.greet!.tags = ['wave'];
  bundle.parts.arm.visibility = { whenActionTags: ['wave'] };
  bundle.clips.other = { id: 'other', loop: false, frames: [{ durationMs: 100, sockets: { arm: { translate: [0.25, 0, 0] } } }] };
  bundle.actions.other = { id: 'other', name: 'Other', priority: 0, loop: false, clipId: 'other' };
  const otherState = sampleClipState(bundle, 'other', 0);
  const result = sampleVoxelCharacter(bundle, 'greet', 0, { state: otherState });
  assert.deepEqual(result.order, ['body:body', 'head:head', 'arm:arm']);
  assert.deepEqual(result.state, otherState);
});

test('refuses malformed bundles and parts missing vox-3d with the voxel sample refused prefix', () => {
  const missingRepresentation = cloneShared();
  delete missingRepresentation.parts.arm.representations['vox-3d'];
  assert.throws(
    () => sampleVoxelCharacter(missingRepresentation as CharacterBundle, 'greet', 0),
    (error: unknown) =>
      error instanceof Error &&
      error.message.startsWith('voxel sample refused: ') &&
      error.message.includes('CAP_MISSING_REPRESENTATION'),
  );

  const malformed = cloneShared();
  (malformed as unknown as { schemaVersion: string }).schemaVersion = 'pxs-gen/0.9';
  assert.throws(
    () => sampleVoxelCharacter(malformed, 'greet', 0),
    (error: unknown) =>
      error instanceof Error &&
      error.message.startsWith('voxel sample refused: ') &&
      error.message.includes('SCHEMA_VERSION'),
  );
});
