import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

import { compilePixelCharacter } from '@pxs-gen/pixel';
import {
  RENDER_STYLES,
  sampleClipState,
  validateBundle,
  validateCapabilities,
} from '@pxs-gen/protocol';
import type { CharacterBundle } from '@pxs-gen/protocol';

import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';
import { sampleVoxelCharacter } from '../src/index.ts';

const sha256 = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const cloneShared = (): any => structuredClone(SHARED_BUNDLE);
const style = (id: string) => {
  const found = RENDER_STYLES.find((entry) => entry.id === id);
  assert.ok(found, `render style ${id} is not declared`);
  return found;
};
const colorsOf = (voxels: Array<[number, number, number, number, number, number, number]>): Array<[number, number, number, number]> =>
  voxels.map(([, , , r, g, b, a]) => [r, g, b, a]);
const isDeepFrozen = (value: unknown): boolean => {
  if (typeof value !== 'object' || value === null) return true;
  if (!Object.isFrozen(value)) return false;
  return Object.values(value as Record<string, unknown>).every(isDeepFrozen);
};

test('the shared bundle is deep-frozen and validates for both backends', () => {
  assert.ok(isDeepFrozen(SHARED_BUNDLE));
  const validation = validateBundle(SHARED_BUNDLE, 'strict');
  assert.deepEqual(validation.issues, []);
  assert.equal(validation.ok, true);

  const pixel = validateCapabilities(SHARED_BUNDLE, 'pxs-2d', style('classic_ink'), 'strict');
  assert.deepEqual(pixel.issues, []);
  assert.equal(pixel.ok, true);
  const voxel = validateCapabilities(SHARED_BUNDLE, 'vox-3d', style('pbr'), 'strict');
  assert.deepEqual(voxel.issues, []);
  assert.equal(voxel.ok, true);

  assert.ok(SHARED_BUNDLE.rig.extensions?.['pxs.rig2d']);
  assert.ok(SHARED_BUNDLE.rig.extensions?.['pxs.rig3d']);
  assert.ok(SHARED_BUNDLE.palette.extensions?.['pxs.shading2d']);
  assert.ok(SHARED_BUNDLE.palette.extensions?.['pxs.pbr']);
  for (const partId of Object.values(SHARED_BUNDLE.equipment)) {
    const representations = SHARED_BUNDLE.parts[partId]?.representations ?? {};
    assert.ok(representations['pxs-2d'], `${partId} has a pxs-2d representation`);
    assert.ok(representations['vox-3d'], `${partId} has a vox-3d representation`);
  }
  const action = SHARED_BUNDLE.actions.greet!;
  assert.equal(action.loop, false);
  const frames = SHARED_BUNDLE.clips[action.clipId]!.frames;
  assert.ok(frames.length >= 2);
  assert.notDeepEqual(frames[0].sockets.arm?.pose, frames[1].sockets.arm?.pose);
  assert.notDeepEqual(frames[0].sockets.arm?.translate, frames[1].sockets.arm?.translate);
});

test('shared bundle hash is unchanged across Pixel and Voxel and states match sampleClipState', () => {
  const before = sha256(SHARED_BUNDLE);
  const pixel = compilePixelCharacter(SHARED_BUNDLE);
  const afterPixel = sha256(SHARED_BUNDLE);
  assert.equal(afterPixel, before);

  const frames = pixel.frames.greet;
  assert.ok(frames && frames.length === 2);
  let elapsed = 0;
  for (const frame of frames) {
    const voxel = sampleVoxelCharacter(SHARED_BUNDLE, 'greet', elapsed);
    const direct = sampleClipState(SHARED_BUNDLE, 'greet', elapsed);
    assert.deepEqual(frame.state, voxel.state);
    assert.deepEqual(voxel.state, direct);
    elapsed += frame.durationMs;
  }
  const afterVoxel = sha256(SHARED_BUNDLE);
  assert.equal(afterVoxel, before);
});

test('hideEquipment skips gear slots and hideWhenEquipmentHidden parts like Pixel', () => {
  const baseVisible = sampleVoxelCharacter(SHARED_BUNDLE, 'greet', 0);
  const baseHidden = sampleVoxelCharacter(SHARED_BUNDLE, 'greet', 0, { hideEquipment: true });
  assert.ok(
    baseVisible.voxels.some(([x, y, z]) => x === 1 && y === 3 && z === 0),
    'gear arm contributes a voxel when equipment is visible',
  );
  assert.ok(
    !baseHidden.voxels.some(([x, y, z]) => x === 1 && y === 3 && z === 0),
    'gear arm is omitted while body-group body and head remain',
  );
  assert.ok(colorsOf(baseHidden.voxels).some(([r, g, b]) => r === 80 && g === 120 && b === 200));

  const bundle = cloneShared();
  bundle.parts.body.visibility = { hideWhenEquipmentHidden: true };
  const visible = sampleVoxelCharacter(bundle as CharacterBundle, 'greet', 0);
  assert.ok(
    colorsOf(visible.voxels).some(([r, g, b]) => r === 80 && g === 120 && b === 200),
    'body is visible when equipment is not hidden',
  );
  const hidden = sampleVoxelCharacter(bundle as CharacterBundle, 'greet', 0, { hideEquipment: true });
  assert.deepEqual(colorsOf(hidden.voxels), [[200, 150, 130, 255]]);
  const pixel = compilePixelCharacter(bundle as CharacterBundle, { hideEquipment: true });
  assert.deepEqual(pixel.frames.greet![0]!.state, hidden.state);
});

test('mixed per-part voxelSize quantizes onto one canonical grid and dedupes', () => {
  const mixed = (order: string[]): any => {
    const bundle = sortBundle(order);
    bundle.parts.body.representations['vox-3d'] = {
      pivot: [0, 0, 0],
      voxelSize: 0.5,
      voxels: [[1, 0, 0, 'armor']],
    };
    bundle.parts.arm.representations['vox-3d'] = {
      pivot: [0, 0, 0],
      voxelSize: 0.25,
      voxels: [[2, 0, 0, 'skin']],
    };
    return bundle;
  };
  const armWins = sampleVoxelCharacter(mixed(['body', 'arm']) as CharacterBundle, 'greet', 0);
  assert.deepEqual(armWins.voxels.map(([x, y, z]) => [x, y, z]), [[2, 0, 0]]);
  assert.deepEqual(colorsOf(armWins.voxels), [[200, 150, 130, 255]]);
  const bodyWins = sampleVoxelCharacter(mixed(['arm', 'body']) as CharacterBundle, 'greet', 0);
  assert.deepEqual(bodyWins.voxels.map(([x, y, z]) => [x, y, z]), [[2, 0, 0]]);
  assert.deepEqual(colorsOf(bodyWins.voxels), [[80, 120, 200, 255]]);
});

test('sampleVoxelCharacter refuses malformed pxs.pbr slotParams instead of emitting poisoned colors', () => {
  const bundle = cloneShared();
  bundle.palette.extensions['pxs.pbr'] = {
    defaultShading: 'pbr',
    slotParams: { armor: { emissive: 'bad' } },
  };
  assert.throws(
    () => sampleVoxelCharacter(bundle as CharacterBundle, 'greet', 0),
    /EXT_SHAPE/,
  );
});

test('sampleVoxelCharacter forwards options.facing to clip resolution', () => {
  const bundle = cloneShared();
  bundle.clips.greet.facingClips = {
    w: [
      { durationMs: 100, sockets: { arm: { pose: 'ready', translate: [0.5, 0, 0] } } },
      { durationMs: 100, sockets: { arm: { pose: 'strike', translate: [0.75, 0, 0] } } },
    ],
  };
  const sample = sampleVoxelCharacter(bundle as CharacterBundle, 'greet', 0, { facing: 'w' });
  assert.deepEqual(sample.state, sampleClipState(bundle as CharacterBundle, 'greet', 0, 'w'));
  assert.deepEqual(sample.state.sockets.arm?.translate, [0.5, 0, 0]);
  assert.deepEqual(
    sample.voxels.map(([x, y, z]) => [x, y, z]),
    [[0, 1, 0], [0, 2, 0], [0, 4, 0], [3, 3, 0]],
  );
});

test('motionScale scales socket translate in Voxel and matches Pixel placement', () => {
  const bundle = cloneShared();
  bundle.rig.motionScale = 2;
  bundle.rig.slots.body.required = false;
  bundle.equipment = { arm: 'arm' };
  bundle.rig.slots.arm.socket = 'root';
  bundle.rig.sockets.root.pivot = [0, 0, 0];
  bundle.parts.arm.representations['vox-3d'] = {
    pivot: [0, 0, 0],
    voxelSize: 0.25,
    voxels: [[0, 0, 0, 'armor']],
  };
  bundle.parts.arm.representations['pxs-2d'] = {
    anchor: [0, 0],
    symbols: { A: { kind: 'color', slot: 'armor' } },
    grid: ['A'],
  };
  bundle.clips.greet.frames = [
    { durationMs: 100, sockets: { root: { translate: [0.25, 0, 0] } } },
  ];
  const sample = sampleVoxelCharacter(bundle as CharacterBundle, 'greet', 0);
  assert.deepEqual(sample.voxels.map(([x, y, z]) => [x, y, z]), [[2, 0, 0]]);
  const pixel = compilePixelCharacter(bundle as CharacterBundle);
  const frame = pixel.frames.greet![0]!;
  const offset = (12 * frame.width + 12) * 4;
  assert.deepEqual([...frame.rgba.subarray(offset, offset + 4)], [80, 120, 200, 255]);
});

test('two Voxel runs are deterministic and hash the sorted canonical voxels', () => {
  const first = sampleVoxelCharacter(SHARED_BUNDLE, 'greet', 100);
  const second = sampleVoxelCharacter(SHARED_BUNDLE, 'greet', 100);
  assert.equal(first.sampleSha256, second.sampleSha256);
  assert.deepEqual(first.voxels, second.voxels);
  assert.equal(
    first.sampleSha256,
    createHash('sha256').update(JSON.stringify(first.voxels)).digest('hex'),
  );
  for (let index = 1; index < first.voxels.length; index += 1) {
    const previous = first.voxels[index - 1];
    const current = first.voxels[index];
    const order = previous[0] - current[0] || previous[1] - current[1] || previous[2] - current[2];
    assert.ok(order < 0, 'voxels are sorted lexicographically by x, y, z');
  }
});

function inheritBundle(inheritTransform: 'full' | 'position' | 'none'): any {
  const bundle = cloneShared();
  bundle.rig.slots.body.required = false;
  bundle.equipment = { arm: 'arm' };
  bundle.rig.sockets.probe = { parent: 'torso', pivot: [0.5, 0, 0], inheritTransform };
  bundle.rig.slots.arm.socket = 'probe';
  bundle.parts.arm.representations['vox-3d'] = {
    pivot: [0, 0, 0],
    voxelSize: 0.25,
    voxels: [[0, 0, 0, 'armor']],
  };
  bundle.clips.greet.frames = [
    {
      durationMs: 100,
      sockets: {
        torso: { translate: [0.5, 0, 0], rotate: [0, 0, Math.PI / 2], scale: [2, 2, 2] },
      },
    },
  ];
  return bundle;
}

test('inheritTransform composes full, position-only and no parent transform', () => {
  const expected: Record<'full' | 'position' | 'none', [number, number, number]> = {
    full: [2, 6, 0],
    position: [4, 2, 0],
    none: [2, 0, 0],
  };
  for (const mode of ['full', 'position', 'none'] as const) {
    const sample = sampleVoxelCharacter(inheritBundle(mode) as CharacterBundle, 'greet', 0);
    assert.deepEqual(
      sample.voxels.map(([x, y, z]) => [x, y, z]),
      [expected[mode]],
      `inheritTransform ${mode}`,
    );
  }
});

test('Euler rotation is intrinsic XYZ in radians', () => {
  const bundle = cloneShared();
  bundle.rig.slots.body.required = false;
  bundle.equipment = { arm: 'arm' };
  bundle.rig.slots.arm.socket = 'root';
  bundle.rig.sockets.root.pivot = [0, 0, 0];
  bundle.parts.arm.representations['vox-3d'] = {
    pivot: [0, 0, 0],
    voxelSize: 0.25,
    voxels: [[2, 2, 0, 'armor']],
  };
  bundle.clips.greet.frames = [
    { durationMs: 100, sockets: { root: { rotate: [Math.PI / 2, Math.PI / 2, 0] } } },
  ];
  const sample = sampleVoxelCharacter(bundle as CharacterBundle, 'greet', 0);
  assert.deepEqual(
    sample.voxels.map(([x, y, z]) => [x, y, z]),
    [[0, 2, 2]],
  );
});

function poseBundle(inheritPose: boolean): any {
  const bundle = cloneShared();
  bundle.rig.slots.body.required = false;
  bundle.equipment = { arm: 'arm' };
  bundle.rig.sockets.root.pivot = [0, 0, 0];
  bundle.rig.sockets.torso.pivot = [0, 0, 0];
  bundle.rig.sockets.probe = {
    parent: 'torso',
    pivot: [0, 0, 0],
    inheritTransform: 'full',
    inheritPose,
  };
  bundle.rig.slots.arm.socket = 'probe';
  bundle.parts.arm.representations['vox-3d'] = {
    pivot: [0, 0, 0],
    voxelSize: 0.25,
    voxels: [[0, 0, 0, 'armor']],
    variants: {
      strike: { voxels: [[0, 0, 0, 'armor'], [1, 0, 0, 'armor']] },
    },
  };
  bundle.parts.arm.representations['pxs-2d'] = {
    anchor: [0, 0],
    symbols: { A: { kind: 'color', slot: 'armor' } },
    grid: ['A'],
    variants: { strike: { anchor: [0, 0], grid: ['A', 'A'] } },
  };
  bundle.clips.greet.frames = [{ durationMs: 100, sockets: { torso: { pose: 'strike' } } }];
  return bundle;
}

test('socket pose is read from ClipState without inheritPose propagation, matching Pixel', () => {
  for (const inheritPose of [true, false]) {
    const bundle = poseBundle(inheritPose) as CharacterBundle;
    const sample = sampleVoxelCharacter(bundle, 'greet', 0);
    assert.deepEqual(sample.state, sampleClipState(bundle, 'greet', 0));
    assert.equal(sample.state.sockets.probe?.pose, 'default');
    assert.equal(sample.state.sockets.torso?.pose, 'strike');
    assert.deepEqual(sample.voxels.map(([x, y, z]) => [x, y, z]), [[0, 0, 0]]);

    const pixel = compilePixelCharacter(bundle);
    const rgba = pixel.frames.greet![0]!.rgba;
    let armorPixels = 0;
    for (let index = 0; index < rgba.length; index += 4) {
      if (rgba[index] === 80 && rgba[index + 1] === 120 && rgba[index + 2] === 200 && rgba[index + 3] === 255) {
        armorPixels += 1;
      }
    }
    assert.equal(armorPixels, 1, `inheritPose ${inheritPose} uses the base variant like Pixel`);
  }
});

function sortBundle(order?: string[]): any {
  const bundle = cloneShared();
  bundle.equipment = { body: 'body', arm: 'arm' };
  bundle.rig.sockets.root.pivot = [0, 0, 0];
  bundle.rig.slots.body.socket = 'root';
  bundle.rig.slots.arm.socket = 'root';
  bundle.parts.body.representations['vox-3d'] = {
    pivot: [0, 0, 0],
    voxelSize: 0.25,
    voxels: [[0, 0, 0, 'armor']],
  };
  bundle.parts.arm.representations['vox-3d'] = {
    pivot: [0, 0, 0],
    voxelSize: 0.25,
    voxels: [[0, 0, 0, 'skin']],
  };
  bundle.clips.greet.frames = [{ durationMs: 100, sockets: {} }];
  if (order === undefined) delete bundle.rig.extensions['pxs.rig3d'];
  else bundle.rig.extensions['pxs.rig3d'] = { transparentSortOrder: order };
  return bundle;
}

test('transparentSortOrder decides the cell winner with later and unlisted-id sorting', () => {
  const armor = [80, 120, 200, 255];
  const skin = [200, 150, 130, 255];

  const armWins = sampleVoxelCharacter(sortBundle(['body', 'arm']) as CharacterBundle, 'greet', 0);
  assert.deepEqual(colorsOf(armWins.voxels), [skin]);

  const bodyWins = sampleVoxelCharacter(sortBundle(['arm', 'body']) as CharacterBundle, 'greet', 0);
  assert.deepEqual(colorsOf(bodyWins.voxels), [armor]);

  const unlisted = sampleVoxelCharacter(sortBundle() as CharacterBundle, 'greet', 0);
  assert.deepEqual(colorsOf(unlisted.voxels), [armor]);
});

test('transparentSortOrder mixes listed and unlisted parts deterministically', () => {
  const armor = [80, 120, 200, 255];
  const skin = [200, 150, 130, 255];

  const unlistedArmLast = sampleVoxelCharacter(sortBundle(['body']) as CharacterBundle, 'greet', 0);
  assert.deepEqual(colorsOf(unlistedArmLast.voxels), [skin]);

  const unlistedBodyLast = sampleVoxelCharacter(sortBundle(['arm']) as CharacterBundle, 'greet', 0);
  assert.deepEqual(colorsOf(unlistedBodyLast.voxels), [armor]);
});

function shadingBundle(shading: 'flat' | 'pbr'): any {
  const bundle = cloneShared();
  bundle.rig.slots.body.required = false;
  bundle.equipment = { body: 'body' };
  bundle.rig.slots.body.socket = 'root';
  bundle.rig.sockets.root.pivot = [0, 0, 0];
  bundle.parts.body.representations['vox-3d'] = {
    pivot: [0, 0, 0],
    voxelSize: 0.25,
    voxels: [[0, 0, 0, 'armor']],
  };
  bundle.palette.slots.armor.baseColor = [200, 100, 50, 255];
  bundle.palette.extensions['pxs.pbr'] = {
    defaultShading: shading,
    silhouetteOutline: true,
    slotParams: { armor: { emissive: [100, 200, 100, 0] } },
  };
  bundle.clips.greet.frames = [{ durationMs: 100, sockets: {} }];
  return bundle;
}

test('pbr adds clamped emissive while flat keeps baseColor and both ignore silhouetteOutline', () => {
  const flat = sampleVoxelCharacter(shadingBundle('flat') as CharacterBundle, 'greet', 0);
  assert.deepEqual(colorsOf(flat.voxels), [[200, 100, 50, 255]]);
  const pbr = sampleVoxelCharacter(shadingBundle('pbr') as CharacterBundle, 'greet', 0);
  assert.deepEqual(colorsOf(pbr.voxels), [[255, 255, 150, 255]]);
});

test('a non-shared rotate clip is accepted by vox-3d and rejected by pxs-2d', () => {
  const bundle = cloneShared();
  bundle.clips.spin = {
    id: 'spin',
    loop: false,
    frames: [{ durationMs: 100, sockets: { arm: { rotate: [0, 0, 0.5] } } }],
  };
  bundle.actions.spin = { id: 'spin', priority: 0, loop: false, clipId: 'spin' };

  const voxel = validateCapabilities(bundle as CharacterBundle, 'vox-3d', style('pbr'), 'strict');
  assert.deepEqual(voxel.issues, []);
  assert.equal(voxel.ok, true);

  const pixel = validateCapabilities(bundle as CharacterBundle, 'pxs-2d', style('classic_ink'), 'strict');
  assert.equal(pixel.ok, false);
  assert.ok(
    pixel.issues.some(
      (issue) => issue.code === 'CAP_UNSUPPORTED_CHANNEL' && issue.path.includes('arm.rotateEuler'),
    ),
    JSON.stringify(pixel.issues),
  );
});
