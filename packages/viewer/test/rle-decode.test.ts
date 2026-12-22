import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// @ts-expect-error app.js is browser JavaScript without a declaration file.
import { decodeViewerIndices } from '../assets/app.js';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const RIGS = [
  { id: 'side_chibi_64_mvp', path: 'packages/viewer/assets/mvp-data.json', layers: 704 },
  { id: 'cozy_48_pilot', path: 'packages/viewer/assets/cozy48-pilot-data.json', layers: 101 },
  { id: 'studio_64_pilot', path: 'packages/viewer/assets/studio64-pilot-data.json', layers: 101 },
  { id: 'cozy_48_iso8', path: 'packages/viewer/assets/cozy48-iso8-data.json', layers: 167 },
  { id: 'studio_64_iso8', path: 'packages/viewer/assets/studio64-iso8-data.json', layers: 167 },
  { id: 'chibi_32_iso8', path: 'packages/viewer/assets/chibi32-iso8-data.json', layers: 167 },
  { id: 'heroic_128_pilot', path: 'packages/viewer/assets/heroic128-pilot-data.json', layers: 125 },
  { id: 'quad_pet_64_shiba', path: 'packages/viewer/assets/quadpet64-shiba-data.json', layers: 168 },
] as const;

interface ViewerIndexedSprite {
  width: number;
  height: number;
  indices: string;
  codec?: string;
}

function collectIndexed(value: unknown, out: ViewerIndexedSprite[]): void {
  if (value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach((item) => collectIndexed(item, out));
    return;
  }
  const object = value as Record<string, unknown>;
  if (typeof object.indices === 'string') {
    out.push(object as unknown as ViewerIndexedSprite);
    return;
  }
  Object.values(object).forEach((child) => collectIndexed(child, out));
}

test('Viewer decoder returns identical bytes for omitted, raw, and rle inputs without mutation', () => {
  const expected = Uint8Array.from([0, 0, 0, 1, 1, 2, 2, 2, 2, 0]);
  const rawData = Buffer.from(expected).toString('base64');
  const rleData = Buffer.from([3, 0, 2, 1, 4, 2, 1, 0]).toString('base64');
  const variants: ViewerIndexedSprite[] = [
    { width: 5, height: 2, indices: rawData },
    { width: 5, height: 2, indices: rawData, codec: 'raw-b64/1' },
    { width: 5, height: 2, indices: rleData, codec: 'rle-b64/1' },
  ];

  for (const sprite of variants) {
    const before = structuredClone(sprite);
    const decoded = decodeViewerIndices(sprite, expected.length);
    assert.deepEqual(decoded, expected, sprite.codec ?? 'omitted');
    assert.deepEqual(decodeViewerIndices(sprite, expected.length), decoded, 'repeat decode');
    assert.deepEqual(sprite, before, 'input sprite mutated');
  }
});

test('Viewer decoder handles every indexed layer in all eight shipped rigs', async () => {
  for (const rig of RIGS) {
    const bundle = JSON.parse(await readFile(join(REPO_ROOT, rig.path), 'utf8')) as unknown;
    const sprites: ViewerIndexedSprite[] = [];
    collectIndexed(bundle, sprites);
    assert.equal(sprites.length, rig.layers, `${rig.id} indexed layer count`);
    for (const sprite of sprites) {
      assert.equal(sprite.codec, 'rle-b64/1', `${rig.id} codec`);
      assert.equal(
        decodeViewerIndices(sprite, sprite.width * sprite.height).length,
        sprite.width * sprite.height,
        `${rig.id} decoded length`,
      );
    }
  }
});

test('Viewer decoder rejects malformed base64, RLE, codecs, and length mismatches', () => {
  const rawData = Buffer.from([1, 2]).toString('base64');
  const cases: Array<[string, ViewerIndexedSprite, number]> = [
    ['malformed base64 character', { width: 2, height: 1, indices: '!!!!', codec: 'raw-b64/1' }, 2],
    ['malformed base64 padding', { width: 2, height: 1, indices: 'A===', codec: 'raw-b64/1' }, 2],
    ['odd RLE payload', { width: 3, height: 1, indices: Buffer.from([1, 2, 3]).toString('base64'), codec: 'rle-b64/1' }, 3],
    ['zero RLE run', { width: 1, height: 1, indices: Buffer.from([0, 1]).toString('base64'), codec: 'rle-b64/1' }, 1],
    ['unsupported codec', { width: 2, height: 1, indices: rawData, codec: 'deflate' }, 2],
    ['raw length mismatch', { width: 3, height: 1, indices: rawData, codec: 'raw-b64/1' }, 3],
    ['RLE length mismatch', { width: 2, height: 1, indices: Buffer.from([1, 1]).toString('base64'), codec: 'rle-b64/1' }, 2],
  ];

  for (const [name, sprite, expectedLength] of cases) {
    assert.throws(() => decodeViewerIndices(sprite, expectedLength), /./, name);
  }
});
