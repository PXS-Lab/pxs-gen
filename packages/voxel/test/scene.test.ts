import test from 'node:test';
import assert from 'node:assert/strict';

import { canonicalHash, sampleClipState, validateBundle } from '@pxs-gen/protocol';
import type { CharacterBundle, RGBA } from '@pxs-gen/protocol';
import { BehaviorTreeRunner, Runtime } from '@pxs-gen/runtime';
import type { RuntimeEvent } from '@pxs-gen/runtime';
import { Matrix4, MeshStandardMaterial, Vector3 } from 'three';
import type { InstancedMesh } from 'three';

import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';
import { SIMULATOR_BUNDLE, SIMULATOR_TREE } from '../../../fixtures/behavior-tree.ts';
import {
  VOX_VERSION,
  createVoxelScene,
  importVoxAsPart,
  sampleVoxelCharacter,
} from '../src/index.ts';
import type { VoxelSample, VoxelScene } from '../src/index.ts';
import { planVoxelDraws } from '../src/sample.ts';
import { socketTransform } from '../src/transforms.ts';

const cloneShared = (): CharacterBundle => structuredClone(SHARED_BUNDLE) as unknown as CharacterBundle;

const assertClose = (actual: number, expected: number, epsilon = 1e-12): void => {
  assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} is not within ${epsilon} of ${expected}`);
};

const materialOf = (mesh: InstancedMesh): MeshStandardMaterial => {
  assert.equal(Array.isArray(mesh.material), false);
  assert.ok(mesh.material instanceof MeshStandardMaterial);
  return mesh.material;
};

function sortPositions(positions: Array<[number, number, number]>): Array<[number, number, number]> {
  return positions.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
}

function canonicalVoxelSize(bundle: CharacterBundle, sample: VoxelSample): number {
  const plans = planVoxelDraws(bundle, sample.state, { actionId: 'greet' });
  return plans.length === 0 ? 1 : Math.min(...plans.map((plan) => plan.voxelSize));
}

function scenePositions(scene: VoxelScene, voxelSize: number): Array<[number, number, number]> {
  const positions: Array<[number, number, number]> = [];
  const matrix = new Matrix4();
  const point = new Vector3();
  for (const mesh of scene.parts.values()) {
    if (!mesh.visible) continue;
    for (let index = 0; index < mesh.count; index += 1) {
      mesh.getMatrixAt(index, matrix);
      point.setFromMatrixPosition(matrix);
      mesh.localToWorld(point);
      positions.push([
        Math.round(point.x / voxelSize) + 0,
        Math.round(point.y / voxelSize) + 0,
        Math.round(point.z / voxelSize) + 0,
      ]);
    }
  }
  return sortPositions(positions);
}

function samplePositions(sample: VoxelSample): Array<[number, number, number]> {
  return sortPositions(sample.voxels.map(([x, y, z]) => [x, y, z] as [number, number, number]));
}

function nestedTransformBundle(mode: 'full' | 'position' | 'none'): CharacterBundle {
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
  bundle.clips.greet!.frames = [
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

test('socket groups mirror rig parents and stay frozen after updates', () => {
  const scene = createVoxelScene({ bundle: SHARED_BUNDLE });
  assert.equal(scene.scene.isScene, true);
  assert.equal(scene.silhouetteOutline, false);
  assert.equal(scene.sockets.size, Object.keys(SHARED_BUNDLE.rig.sockets).length);
  for (const [socketId, socket] of Object.entries(SHARED_BUNDLE.rig.sockets)) {
    const group = scene.sockets.get(socketId);
    assert.ok(group, socketId);
    assert.equal(group.name, socketId);
    assert.equal(group.matrixAutoUpdate, false);
    const expectedParent = socket.parent === undefined ? scene.scene : scene.sockets.get(socket.parent);
    assert.equal(group.parent, expectedParent);
  }
  const socketsBefore = [...scene.sockets.entries()];
  scene.update('greet', 0);
  scene.update('greet', 100);
  assert.deepEqual([...scene.sockets.entries()], socketsBefore);
  scene.dispose();
});

test('socket matrixWorld equals socketTransform affine after updates', () => {
  const scene = createVoxelScene({ bundle: SHARED_BUNDLE });
  for (const elapsed of [0, 100]) {
    const sample = scene.update('greet', elapsed);
    for (const socketId of Object.keys(SHARED_BUNDLE.rig.sockets)) {
      const affine = socketTransform(SHARED_BUNDLE, sample.state, socketId);
      const elements = scene.sockets.get(socketId)!.matrixWorld.elements;
      for (let row = 0; row < 3; row += 1) {
        for (let column = 0; column < 3; column += 1) {
          assertClose(elements[column * 4 + row], affine.linear[row][column], 1e-9);
        }
        assertClose(elements[12 + row], affine.translation[row], 1e-9);
      }
      assertClose(elements[3], 0, 1e-9);
      assertClose(elements[7], 0, 1e-9);
      assertClose(elements[11], 0, 1e-9);
      assertClose(elements[15], 1, 1e-9);
    }
  }
  scene.dispose();
});

test('instance world positions quantize to sample tuples for full, position and none inheritTransform', () => {
  const bundles: CharacterBundle[] = [
    SHARED_BUNDLE,
    nestedTransformBundle('full'),
    nestedTransformBundle('position'),
    nestedTransformBundle('none'),
  ];
  const nestedModes = new Map<string, string>();
  for (const bundle of bundles) {
    const scene = createVoxelScene({ bundle });
    const sample = scene.update('greet', 0);
    const voxelSize = canonicalVoxelSize(bundle, sample);
    assert.deepEqual(scenePositions(scene, voxelSize), samplePositions(sample));
    if (bundle !== SHARED_BUNDLE) {
      nestedModes.set(bundle.rig.sockets.probe.inheritTransform ?? 'full', JSON.stringify(scenePositions(scene, voxelSize)));
    }
    scene.dispose();
  }
  assert.notEqual(nestedModes.get('full'), nestedModes.get('position'));
  assert.notEqual(nestedModes.get('position'), nestedModes.get('none'));
});

test('materials match the flat and pbr rule tables and clamp(base + emissive) equals sampled RGB', () => {
  const flat = createVoxelScene({ bundle: SHARED_BUNDLE });
  flat.update('greet', 0);
  const flatArmor = materialOf(flat.parts.get('body:body:armor')!);
  assertClose(flatArmor.color.r, 80 / 255);
  assertClose(flatArmor.color.g, 120 / 255);
  assertClose(flatArmor.color.b, 200 / 255);
  assert.equal(flatArmor.opacity, 1);
  assert.equal(flatArmor.transparent, false);
  assert.equal(flatArmor.roughness, 1);
  assert.equal(flatArmor.metalness, 0);
  assert.deepEqual([flatArmor.emissive.r, flatArmor.emissive.g, flatArmor.emissive.b], [0, 0, 0]);
  const flatSkin = materialOf(flat.parts.get('head:head:skin')!);
  assertClose(flatSkin.color.r, 200 / 255);
  assertClose(flatSkin.color.g, 150 / 255);
  assertClose(flatSkin.color.b, 130 / 255);
  assert.equal(flatSkin.roughness, 1);
  assert.equal(flatSkin.metalness, 0);
  assert.deepEqual([flatSkin.emissive.r, flatSkin.emissive.g, flatSkin.emissive.b], [0, 0, 0]);
  flat.dispose();

  const pbrBundle = cloneShared();
  const pbr = pbrBundle.palette.extensions!['pxs.pbr'] as {
    defaultShading: 'flat' | 'pbr';
    silhouetteOutline: boolean;
    slotParams: Record<string, { roughness?: number; metallic?: number; emissive?: RGBA }>;
  };
  pbr.defaultShading = 'pbr';
  pbr.silhouetteOutline = true;
  pbr.slotParams.armor = { roughness: 0.5, metallic: 0.1, emissive: [100, 200, 100, 0] };
  pbrBundle.parts.body.slotColorOverrides = { armor: { baseColor: [10, 20, 30, 128] } };

  const scene = createVoxelScene({ bundle: pbrBundle });
  assert.equal(scene.silhouetteOutline, true);
  const sample = scene.update('greet', 0);
  const armor = materialOf(scene.parts.get('body:body:armor')!);
  assertClose(armor.color.r, 10 / 255);
  assertClose(armor.color.g, 20 / 255);
  assertClose(armor.color.b, 30 / 255);
  assertClose(armor.opacity, 128 / 255);
  assert.equal(armor.transparent, true);
  assert.equal(armor.roughness, 0.5);
  assert.equal(armor.metalness, 0.1);
  assertClose(armor.emissive.r, 100 / 255);
  assertClose(armor.emissive.g, 200 / 255);
  assertClose(armor.emissive.b, 100 / 255);

  const skin = materialOf(scene.parts.get('head:head:skin')!);
  assert.equal(skin.roughness, 1);
  assert.equal(skin.metalness, 0);
  assertClose(skin.emissive.r, 10 / 255);
  assertClose(skin.emissive.g, 10 / 255);
  assertClose(skin.emissive.b, 10 / 255);

  const bodyCell = sample.voxels.find(([x, y, z]) => x === 0 && y === 2 && z === 0);
  assert.deepEqual(bodyCell, [0, 2, 0, 110, 220, 130, 128]);
  assert.equal(Math.round(Math.min(255, armor.color.r * 255 + armor.emissive.r * 255)), bodyCell![3]);
  assert.equal(Math.round(Math.min(255, armor.color.g * 255 + armor.emissive.g * 255)), bodyCell![4]);
  assert.equal(Math.round(Math.min(255, armor.color.b * 255 + armor.emissive.b * 255)), bodyCell![5]);
  scene.dispose();
});

test('renderOrder equals each draw index in order including multiple materials per draw', () => {
  const scene = createVoxelScene({ bundle: SHARED_BUNDLE });
  const sample = scene.update('greet', 0);
  for (const [key, mesh] of scene.parts) {
    const [slot, partId] = key.split(':');
    assert.equal(mesh.name, key);
    assert.equal(mesh.renderOrder, sample.order.indexOf(`${slot}:${partId}`));
  }
  scene.dispose();

  const multi = cloneShared();
  multi.parts.body.representations['vox-3d'] = {
    pivot: [0, 0, 0],
    voxelSize: 0.25,
    voxels: [
      [0, 0, 0, 'armor'],
      [0, -1, 0, 'skin'],
    ],
  };
  const multiScene = createVoxelScene({ bundle: multi });
  const multiSample = multiScene.update('greet', 0);
  assert.deepEqual(multiSample.order, ['body:body', 'head:head', 'arm:arm']);
  assert.equal(multiScene.parts.get('body:body:armor')!.renderOrder, 0);
  assert.equal(multiScene.parts.get('body:body:skin')!.renderOrder, 0);
  assert.equal(multiScene.parts.get('head:head:skin')!.renderOrder, 1);
  assert.equal(multiScene.parts.get('arm:arm:armor')!.renderOrder, 2);
  multiScene.dispose();
});

test('visible toggles for hidden, partOverride null and hideEquipment draws', () => {
  const bundle = cloneShared();
  bundle.clips.greet!.frames = [
    { durationMs: 100, sockets: { arm: { pose: 'ready', translate: [0, 0, 0] } } },
    { durationMs: 100, sockets: { arm: { pose: 'ready', hidden: true } } },
    { durationMs: 100, sockets: { arm: { pose: 'ready', partOverride: null } } },
  ];
  const scene = createVoxelScene({ bundle });
  scene.update('greet', 0);
  const arm = scene.parts.get('arm:arm:armor')!;
  assert.equal(arm.visible, true);
  assert.equal(scene.parts.get('body:body:armor')!.visible, true);

  scene.update('greet', 100);
  assert.equal(arm.visible, false);
  assert.equal(scene.parts.get('body:body:armor')!.visible, true);
  assert.equal(scene.parts.get('head:head:skin')!.visible, true);

  scene.update('greet', 200);
  assert.equal(arm.visible, false);

  scene.update('greet', 0);
  assert.equal(arm.visible, true);

  scene.update('greet', 0, { hideEquipment: true });
  assert.equal(arm.visible, false);
  assert.equal(scene.parts.get('body:body:armor')!.visible, true);

  scene.update('greet', 0, { equipment: { body: 'body', head: 'head' } });
  assert.equal(arm.visible, false);
  scene.dispose();

  const hiddenScene = createVoxelScene({ bundle: SHARED_BUNDLE, hideEquipment: true });
  hiddenScene.update('greet', 0);
  assert.equal(hiddenScene.parts.has('arm:arm:armor'), false);
  assert.equal(hiddenScene.parts.get('body:body:armor')!.visible, true);
  assert.equal(hiddenScene.parts.get('head:head:skin')!.visible, true);

  hiddenScene.update('greet', 0, { hideEquipment: false });
  assert.equal(hiddenScene.parts.has('arm:arm:armor'), true);
  assert.equal(hiddenScene.parts.get('arm:arm:armor')!.visible, true);
  hiddenScene.dispose();
});

test('scene facing default applies and update facing overrides it', () => {
  const bundle = cloneShared();
  bundle.clips.greet!.facingClips = {
    w: [{ durationMs: 100, sockets: { arm: { pose: 'ready', translate: [0.5, 0, 0] } } }],
  };
  const scene = createVoxelScene({ bundle, facing: 'w' });
  const west = scene.update('greet', 0);
  assert.deepEqual(west.state, sampleClipState(bundle, 'greet', 0, 'w'));
  const east = scene.update('greet', 0, { facing: 'e' });
  assert.deepEqual(east.state, sampleClipState(bundle, 'greet', 0, 'e'));
  assert.notDeepEqual(west.voxels, east.voxels);
  scene.dispose();
});

test('a longer pose variant rebuilds the mesh and a shorter pose only lowers count', () => {
  const scene = createVoxelScene({ bundle: SHARED_BUNDLE });
  scene.update('greet', 0);
  const shortMesh = scene.parts.get('arm:arm:armor')!;
  assert.equal(shortMesh.count, 1);
  assert.equal(shortMesh.instanceMatrix.count, 1);

  scene.update('greet', 100);
  const longMesh = scene.parts.get('arm:arm:armor')!;
  assert.notEqual(longMesh, shortMesh);
  assert.equal(shortMesh.parent, null);
  assert.equal(longMesh.parent, scene.sockets.get('arm'));
  assert.equal(longMesh.visible, true);
  assert.equal(longMesh.count, 2);
  assert.equal(longMesh.instanceMatrix.count, 2);
  assert.equal(longMesh.renderOrder, 2);

  scene.update('greet', 0);
  assert.equal(scene.parts.get('arm:arm:armor'), longMesh);
  assert.equal(longMesh.count, 1);
  assert.equal(longMesh.instanceMatrix.count, 2);
  assert.equal(longMesh.visible, true);
  scene.dispose();
});

test('dispose is idempotent, detaches every mesh and group, disposes shared geometry once, and blocks updates', () => {
  const scene = createVoxelScene({ bundle: SHARED_BUNDLE });
  scene.update('greet', 0);
  const meshes = [...scene.parts.values()];
  const groups = [...scene.sockets.values()];
  let geometryDisposals = 0;
  let materialDisposals = 0;
  meshes[0]!.geometry.addEventListener('dispose', () => {
    geometryDisposals += 1;
  });
  materialOf(meshes[0]!).addEventListener('dispose', () => {
    materialDisposals += 1;
  });

  scene.dispose();
  assert.equal(scene.parts.size, 0);
  assert.equal(scene.sockets.size, 0);
  assert.equal(scene.scene.children.length, 0);
  for (const mesh of meshes) assert.equal(mesh.parent, null);
  for (const group of groups) assert.equal(group.parent, null);

  assert.doesNotThrow(() => scene.dispose());
  assert.equal(geometryDisposals, 1);
  assert.equal(materialDisposals, 1);
  assert.throws(() => scene.update('greet', 0), (error: unknown) => error instanceof Error && error.message === 'voxel scene is disposed');

  const runtime = new Runtime({ bundle: SHARED_BUNDLE, seed: 1, fixedDtMs: 16 });
  assert.throws(
    () => scene.updateFromRuntime(runtime),
    (error: unknown) => error instanceof Error && error.message === 'voxel scene is disposed',
  );
});

test('refuses malformed bundles and capability failures with the voxel scene refused prefix', () => {
  const malformed = cloneShared();
  (malformed as unknown as { schemaVersion: string }).schemaVersion = 'pxs-gen/0.9';
  assert.throws(
    () => createVoxelScene({ bundle: malformed }),
    (error: unknown) =>
      error instanceof Error &&
      error.message.startsWith('voxel scene refused: ') &&
      error.message.includes('SCHEMA_VERSION'),
  );

  const missingRepresentation = cloneShared();
  delete missingRepresentation.parts.arm.representations['vox-3d'];
  assert.throws(
    () => createVoxelScene({ bundle: missingRepresentation }),
    (error: unknown) =>
      error instanceof Error &&
      error.message.startsWith('voxel scene refused: ') &&
      error.message.includes('CAP_MISSING_REPRESENTATION'),
  );
});

const ascii = (text: string): Uint8Array => Uint8Array.from([...text].map((char) => char.charCodeAt(0)));
const u32 = (value: number): Uint8Array =>
  Uint8Array.of(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff);
const concat = (...parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
};
const chunk = (id: string, content: Uint8Array, children: Uint8Array = new Uint8Array()): Uint8Array =>
  concat(ascii(id), u32(content.length), u32(children.length), content, children);

function syntheticVox(): Uint8Array {
  const header = concat(ascii('VOX '), u32(VOX_VERSION));
  const size = chunk('SIZE', concat(u32(2), u32(1), u32(1)));
  const xyzi = chunk('XYZI', concat(u32(2), Uint8Array.of(0, 0, 0, 1, 1, 0, 0, 1)));
  const palette = new Uint8Array(1024);
  palette.set([10, 20, 30, 255], 0);
  return concat(header, chunk('MAIN', new Uint8Array(), concat(size, xyzi, chunk('RGBA', palette))));
}

test('a synthetic .vox part merged into a bundle clone renders through the scene', () => {
  const imported = importVoxAsPart(syntheticVox(), {
    id: 'vox_arm',
    name: 'Vox Arm',
    slot: 'arm',
    voxelSize: 0.25,
  });
  const merged = cloneShared();
  merged.palette.slots = { ...merged.palette.slots, ...imported.paletteSlots };
  merged.parts[imported.part.id] = imported.part;
  merged.equipment.arm = imported.part.id;
  assert.deepEqual(validateBundle(merged, 'strict').issues, []);

  const scene = createVoxelScene({ bundle: merged });
  const sample = scene.update('greet', 0);
  const materialName = Object.keys(imported.paletteSlots)[0]!;
  const mesh = scene.parts.get(`arm:${imported.part.id}:${materialName}`);
  assert.ok(mesh);
  assert.equal(mesh.visible, true);
  assert.equal(mesh.count, 2);
  assert.equal(mesh.renderOrder, 2);
  assert.equal(mesh.parent, scene.sockets.get('arm'));
  const material = materialOf(mesh);
  assertClose(material.color.r, 10 / 255);
  assertClose(material.color.g, 20 / 255);
  assertClose(material.color.b, 30 / 255);
  assert.deepEqual(scenePositions(scene, canonicalVoxelSize(merged, sample)), samplePositions(sample));
  scene.dispose();
});

test('createVoxelScene never mutates its bundle', () => {
  const bundle = cloneShared();
  const beforeHash = canonicalHash(bundle);
  const beforeJson = JSON.stringify(bundle);
  const scene = createVoxelScene({ bundle });
  const state = sampleClipState(bundle, 'greet', 100);
  scene.update('greet', 0);
  scene.update('greet', 100, { facing: 'w', hideEquipment: true, state });
  scene.update('greet', 0, { equipment: { body: 'body', head: 'head' }, hideEquipment: false });
  assert.equal(canonicalHash(bundle), beforeHash);
  assert.equal(JSON.stringify(bundle), beforeJson);
  scene.dispose();
});

test('updateFromRuntime tracks BehaviorTreeRunner samples and preserves runtime hashes', () => {
  const runtime = new Runtime({ bundle: SIMULATOR_BUNDLE, seed: 7, fixedDtMs: 16 });
  const runner = new BehaviorTreeRunner({ runtime, tree: SIMULATOR_TREE, seed: 7, fixedDtMs: 16 });
  const controlRuntime = new Runtime({ bundle: SIMULATOR_BUNDLE, seed: 7, fixedDtMs: 16 });
  const controlRunner = new BehaviorTreeRunner({ runtime: controlRuntime, tree: SIMULATOR_TREE, seed: 7, fixedDtMs: 16 });
  const scene = createVoxelScene({ bundle: SIMULATOR_BUNDLE });
  const beforeHash = canonicalHash(SIMULATOR_BUNDLE);
  const events: RuntimeEvent[] = [];
  let appliedSamples = 0;
  let actionStarts = 0;

  for (let tick = 1; tick <= 40; tick += 1) {
    const sensorSnapshot = { tick, simTimeMs: tick * 16, sensors: {} };
    const output = runner.tick(sensorSnapshot);
    controlRunner.tick(sensorSnapshot);
    events.push(...output.events);
    const sample = runtime.sample();
    const applied = scene.updateFromRuntime(runtime);
    if (sample === null) {
      assert.equal(applied, null);
    } else {
      assert.deepEqual(
        applied,
        sampleVoxelCharacter(SIMULATOR_BUNDLE, sample.actionId, sample.sampleElapsedMs, { state: sample.clip }),
      );
      appliedSamples += 1;
    }
    const snapshot = runtime.snapshot();
    const controlSnapshot = controlRuntime.snapshot();
    assert.equal(snapshot.stateHash, controlSnapshot.stateHash);
    assert.equal(snapshot.eventHash, controlSnapshot.eventHash);
  }

  const starts = events.filter((event) => event.type === 'action_start');
  actionStarts = starts.length;
  assert.ok(actionStarts > 0);
  assert.equal(new Set(starts.map((event) => event.instance)).size, actionStarts);
  assert.ok(appliedSamples > 0);
  assert.equal(canonicalHash(SIMULATOR_BUNDLE), beforeHash);
  scene.dispose();

  const directRuntime = new Runtime({ bundle: SIMULATOR_BUNDLE, seed: 7, fixedDtMs: 16 });
  const directScene = createVoxelScene({ bundle: SIMULATOR_BUNDLE });
  directRuntime.request({ kind: 'action', action: 'greet' });
  const directEvents: RuntimeEvent[] = [];
  for (let tick = 1; tick <= 40; tick += 1) {
    directRuntime.step(16);
    directScene.updateFromRuntime(directRuntime);
    directEvents.push(...directRuntime.drainEvents());
  }
  const directStarts = directEvents.filter((event) => event.type === 'action_start');
  assert.ok(directStarts.length > 0);
  assert.equal(new Set(directStarts.map((event) => event.instance)).size, directStarts.length);
  directScene.dispose();
});
