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
    layers: 704,
    rawSha256: '14548228eba12766b7257399bdc25671e4cbb2e314bafebf4987a8efac5ee3de',
  },
  {
    id: 'cozy_48_pilot',
    path: 'packages/workspace/rigs/cozy_48_pilot/rig.json',
    viewerPath: 'packages/viewer/assets/cozy48-pilot-data.json',
    layers: 28,
    rawSha256: '79507095708b8e063ca1b115c68df149411b3b06a382a9d02bccc36449bf3385',
  },
  {
    id: 'studio_64_pilot',
    path: 'packages/workspace/rigs/studio_64_pilot/rig.json',
    viewerPath: 'packages/viewer/assets/studio64-pilot-data.json',
    layers: 29,
    rawSha256: '41e17bb4f63587dc23451e767e909954d691bfdcc73b4dbb61d6cfaf87a5fed4',
  },
  {
    id: 'cozy_48_iso8',
    path: 'packages/workspace/rigs/cozy_48_iso8/rig.json',
    viewerPath: 'packages/viewer/assets/cozy48-iso8-data.json',
    layers: 46,
    rawSha256: '9a4c1c54c2fb77d629e1305655554727496178fe34c2c3cf249fe73a87eabe86',
  },
  {
    id: 'studio_64_iso8',
    path: 'packages/workspace/rigs/studio_64_iso8/rig.json',
    viewerPath: 'packages/viewer/assets/studio64-iso8-data.json',
    layers: 47,
    rawSha256: 'ef0a58d48078e000dae785258ca7201e6358485d2df60c59526e15a147ff79b1',
  },
  {
    id: 'chibi_32_iso8',
    path: 'packages/workspace/rigs/chibi_32_iso8/rig.json',
    viewerPath: 'packages/viewer/assets/chibi32-iso8-data.json',
    layers: 47,
    rawSha256: '2779d7113fc7ece92e897c9f51741e2c7a190b3c51e908dfa5aa8d039d36be97',
  },
  {
    id: 'heroic_128_pilot',
    path: 'packages/workspace/rigs/heroic_128_pilot/rig.json',
    viewerPath: 'packages/viewer/assets/heroic128-pilot-data.json',
    layers: 52,
    rawSha256: '6162f04942fb4892c966927fdc668b5a2b0d4206f2a1ac6d4081921893b43bc9',
  },
  {
    id: 'quad_pet_64_shiba',
    path: 'packages/workspace/rigs/quad_pet_64_shiba/rig.json',
    viewerPath: 'packages/viewer/assets/quadpet64-shiba-data.json',
    layers: 48,
    rawSha256: '10269d03486617b6e1ef4e89a19ed4abfae2a9ded500f5f55f2fc42a3526b7b7',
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

test('all shipped indexed layers use rle-b64/1 and decode at their declared size', async () => {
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
