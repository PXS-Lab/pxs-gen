import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  decodeRigIndices,
  encodeRigIndices,
  transcodeRigBundle,
} from '../../runtime/src/rig-codec.ts';
import type {
  RigCharacterBundle,
  SerializedIndexedLayer,
  SerializedIndexedSprite,
} from '../../runtime/src/rig-types.ts';

import { emitAction, type ActionSpec } from '../src/ik-emitter.ts';
import { SIDE_CHIBI_64_PROFILE } from '../src/rig-profile.ts';
import {
  compileRigCharacter,
  decodeSpriteIndices,
  serializeIndexed,
} from '../src/rig-pipeline.ts';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const RIGS = [
  {
    id: 'side_chibi_64_mvp',
    path: 'packages/workspace/rigs/side_chibi_64_mvp/rig.json',
    viewerPath: 'packages/viewer/assets/mvp-data.json',
    layers: 695,
    rawSha256: '86b8c669457798e87d7ee149a14e439b25c6a19384a70fdf3d06ae208dca4f1e',
  },
  {
    id: 'cozy_48_pilot',
    path: 'packages/workspace/rigs/cozy_48_pilot/rig.json',
    viewerPath: 'packages/viewer/assets/cozy48-pilot-data.json',
    layers: 101,
    rawSha256: 'e352a1b8a716a085ceb8e54deb59fb44743c7c4985c70f672ab7ed74b92bb349',
  },
  {
    id: 'studio_64_pilot',
    path: 'packages/workspace/rigs/studio_64_pilot/rig.json',
    viewerPath: 'packages/viewer/assets/studio64-pilot-data.json',
    layers: 101,
    rawSha256: 'd49671e2c9678a991b25e2778054697a7dbad1f12d0d8226b6a004222f57c481',
  },
  {
    id: 'cozy_48_iso8',
    path: 'packages/workspace/rigs/cozy_48_iso8/rig.json',
    viewerPath: 'packages/viewer/assets/cozy48-iso8-data.json',
    layers: 167,
    rawSha256: 'd3abe8044c77e2da6cf8983c2d82eb20c00d6df4dbb8b8fa5625f641e9c347fd',
  },
  {
    id: 'studio_64_iso8',
    path: 'packages/workspace/rigs/studio_64_iso8/rig.json',
    viewerPath: 'packages/viewer/assets/studio64-iso8-data.json',
    layers: 167,
    rawSha256: '5d94860d06a644152cdc623c4085b43ad48e2f30a1519160efb34ffc5cf7a74f',
  },
  {
    id: 'chibi_32_iso8',
    path: 'packages/workspace/rigs/chibi_32_iso8/rig.json',
    viewerPath: 'packages/viewer/assets/chibi32-iso8-data.json',
    layers: 167,
    rawSha256: 'f05e14748c077842a5b48a556caa17ea2c421580a954cd5357e0180571a41ab4',
  },
  {
    id: 'heroic_128_pilot',
    path: 'packages/workspace/rigs/heroic_128_pilot/rig.json',
    viewerPath: 'packages/viewer/assets/heroic128-pilot-data.json',
    layers: 125,
    rawSha256: 'e962c713d7194894b23b0f8b634e87ec91f48af101f98e36ca6b2750638575f3',
  },
  {
    id: 'quad_pet_64_shiba',
    path: 'packages/workspace/rigs/quad_pet_64_shiba/rig.json',
    viewerPath: 'packages/viewer/assets/quadpet64-shiba-data.json',
    layers: 168,
    rawSha256: '1c6ce718fe9d409bcfa096e783e403e350cb088b1316f8d963126244ec119a28',
  },
] as const;

const INDICES = Uint8Array.from([0, 0, 1, 1, 1, 2, 2, 2, 2, 0]);
const PALETTE = [
  { rgb: [0, 0, 0] as const, group: 'outline' as const },
  { rgb: [220, 80, 60] as const, group: 'outfit' as const },
  { rgb: [80, 160, 220] as const, group: 'accent' as const },
];

interface IndexedRef {
  path: string;
  sprite: SerializedIndexedSprite | SerializedIndexedLayer;
}

function collectIndexed(value: unknown, path: string, out: IndexedRef[]): void {
  if (value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectIndexed(item, `${path}.${index}`, out));
    return;
  }
  const object = value as Record<string, unknown>;
  if (typeof object.indices === 'string') {
    out.push({ path, sprite: object as unknown as IndexedRef['sprite'] });
    return;
  }
  for (const [key, child] of Object.entries(object)) {
    collectIndexed(child, path === '' ? key : `${path}.${key}`, out);
  }
}

function indexedLayers(bundle: unknown): IndexedRef[] {
  const refs: IndexedRef[] = [];
  collectIndexed(bundle, '', refs);
  return refs;
}

async function loadRig(path: string): Promise<RigCharacterBundle> {
  return JSON.parse(await readFile(join(REPO_ROOT, path), 'utf8')) as RigCharacterBundle;
}

test('workspace serialization defaults indexed sprites to rle-b64/1', () => {
  const serialized = serializeIndexed({
    width: INDICES.length,
    height: 1,
    transparentIndex: 0,
    indices: INDICES,
    palette: PALETTE,
  }) as SerializedIndexedSprite;
  const expected = encodeRigIndices(INDICES, 'rle-b64/1');

  assert.equal(serialized.codec, 'rle-b64/1');
  assert.equal(serialized.indices, expected.data);
  assert.deepEqual(decodeRigIndices(serialized, INDICES.length), INDICES);
});

test('workspace decoding accepts omitted, raw, and rle indices with strict lengths', () => {
  const serialized = serializeIndexed({
    width: INDICES.length,
    height: 1,
    transparentIndex: 0,
    indices: INDICES,
    palette: PALETTE,
  }) as SerializedIndexedSprite;
  const { codec: _codec, ...metadata } = serialized;
  const rawData = Buffer.from(INDICES).toString('base64');
  const rle = encodeRigIndices(INDICES, 'rle-b64/1');
  const variants: Array<[string, SerializedIndexedSprite]> = [
    ['omitted', { ...metadata, indices: rawData }],
    ['raw', { ...metadata, indices: rawData, codec: 'raw-b64/1' }],
    ['rle', { ...metadata, indices: rle.data, codec: 'rle-b64/1' }],
  ];

  for (const [name, sprite] of variants) {
    assert.deepEqual(decodeSpriteIndices(sprite), INDICES, `${name} indices`);
  }
  assert.throws(() => decodeSpriteIndices({ ...variants[0]![1], width: INDICES.length + 1 }), /length/);
  assert.throws(() => decodeSpriteIndices({ ...variants[2]![1], width: INDICES.length + 1 }), /length/);
});

test('workspace compilation defaults strips, hair, and outfit layers to rle-b64/1', async (t) => {
  const action = JSON.parse(
    await readFile(join(REPO_ROOT, 'packages/workspace/actions/side_chibi_64/idle.json'), 'utf8'),
  ) as ActionSpec;
  const root = await mkdtemp(join(tmpdir(), 'pxs-rle-default-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const rawPath = join(root, 'idle.png');
  await writeFile(rawPath, emitAction({ action, profile: SIDE_CHIBI_64_PROFILE }).card.png);

  const bundle = await compileRigCharacter({
    id: 'rle_default_acceptance',
    profile: SIDE_CHIBI_64_PROFILE,
    actions: [{ id: 'idle', rawPath, baseRawPath: rawPath, keyframes: action }],
    outfits: [{ id: 'test_outfit', label: 'Test Outfit', rawPaths: { idle: rawPath } }],
    gear: [],
  });
  const refs = indexedLayers(bundle);

  assert.ok(refs.some((ref) => ref.path.endsWith('.strip')), 'compiled strip present');
  assert.ok(refs.some((ref) => ref.path.includes('.hairLayers.frames.')), 'compiled hair layers present');
  assert.ok(refs.some((ref) => ref.path.includes('.outfits.test_outfit.frames.')), 'compiled outfit layers present');
  for (const ref of refs) {
    assert.equal(ref.sprite.codec, 'rle-b64/1', ref.path);
    assert.equal(
      decodeRigIndices(ref.sprite, ref.sprite.width * ref.sprite.height).length,
      ref.sprite.width * ref.sprite.height,
      ref.path,
    );
  }
});

test('all shipped rig JSON files are compact', async () => {
  for (const rig of RIGS) {
    const text = await readFile(join(REPO_ROOT, rig.path), 'utf8');
    assert.ok(text === JSON.stringify(JSON.parse(text)), `${rig.id} compact JSON`);
  }
});

test('all 1666 shipped indexed layers use rle-b64/1 and decode at their declared size', async () => {
  for (const rig of RIGS) {
    const refs = indexedLayers(await loadRig(rig.path));
    assert.equal(refs.length, rig.layers, `${rig.id} indexed layer count`);
    for (const ref of refs) {
      assert.equal(ref.sprite.codec, 'rle-b64/1', `${rig.id}:${ref.path}`);
      assert.equal(
        decodeRigIndices(ref.sprite, ref.sprite.width * ref.sprite.height).length,
        ref.sprite.width * ref.sprite.height,
        `${rig.id}:${ref.path}`,
      );
    }
  }
});

test('each shipped Viewer copy is byte-identical to its workspace rig', async () => {
  for (const rig of RIGS) {
    const [workspace, viewer] = await Promise.all([
      readFile(join(REPO_ROOT, rig.path)),
      readFile(join(REPO_ROOT, rig.viewerPath)),
    ]);
    assert.equal(Buffer.compare(workspace, viewer), 0, rig.id);
  }
});

test('raw transcoding reproduces immutable base hashes and every shipped layer byte', async () => {
  for (const rig of RIGS) {
    const bundle = await loadRig(rig.path);
    const rawBundle = transcodeRigBundle(bundle, 'raw-b64/1');
    assert.equal(
      createHash('sha256').update(JSON.stringify(rawBundle)).digest('hex'),
      rig.rawSha256,
      `${rig.id} raw compact SHA-256`,
    );

    const shippedRefs = indexedLayers(bundle);
    const rawRefs = indexedLayers(rawBundle);
    assert.deepEqual(rawRefs.map((ref) => ref.path), shippedRefs.map((ref) => ref.path), `${rig.id} layer paths`);
    for (let index = 0; index < shippedRefs.length; index += 1) {
      const shipped = shippedRefs[index]!;
      const raw = rawRefs[index]!;
      const expectedLength = shipped.sprite.width * shipped.sprite.height;
      assert.deepEqual(
        decodeRigIndices(shipped.sprite, expectedLength),
        decodeRigIndices(raw.sprite, expectedLength),
        `${rig.id}:${shipped.path}`,
      );
    }
  }
});
