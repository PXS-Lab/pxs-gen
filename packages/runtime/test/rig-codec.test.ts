import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  decodeRigIndices,
  encodeRigIndices,
  transcodeRigBundle,
  type RigCharacterBundle,
  type RigIndicesCodec,
} from '../src/index.ts';

interface IndexedRef {
  path: string;
  sprite: { width: number; height: number; indices: string; codec?: RigIndicesCodec };
}

const ALLOWED_INDEXED_PATHS: readonly RegExp[] = [
  /^actions\.[^.]+\.strip$/,
  /^actions\.[^.]+\.hairLayers\.frames\.\d+\.hair_(bangs|back|top)$/,
  /^actions\.[^.]+\.outfits\.[^.]+\.frames\.\d+$/,
  /^actions\.[^.]+\.directions\.[^.]+\.strip$/,
  /^actions\.[^.]+\.directions\.[^.]+\.hairLayers\.frames\.\d+\.hair_(bangs|back|top)$/,
  /^actions\.[^.]+\.directions\.[^.]+\.outfits\.[^.]+\.frames\.\d+$/,
  /^weapons\.[^.]+\.sprite$/,
  /^hats\.[^.]+\.sprite$/,
];

function loadRig(name: string): RigCharacterBundle {
  const url = new URL(`../../workspace/rigs/${name}/rig.json`, import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8')) as RigCharacterBundle;
}

function collectIndexed(value: unknown, path: string, out: IndexedRef[]): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectIndexed(item, `${path}.${index}`, out));
    return;
  }
  if (value === null || typeof value !== 'object') return;
  const obj = value as Record<string, unknown>;
  if (typeof obj.indices === 'string') {
    out.push({ path, sprite: obj as unknown as IndexedRef['sprite'] });
    return;
  }
  for (const [key, child] of Object.entries(obj)) {
    collectIndexed(child, path === '' ? key : `${path}.${key}`, out);
  }
}

function indexedLayers(bundle: RigCharacterBundle): IndexedRef[] {
  const refs: IndexedRef[] = [];
  collectIndexed(bundle, '', refs);
  for (const ref of refs) {
    if (!ALLOWED_INDEXED_PATHS.some((pattern) => pattern.test(ref.path))) {
      throw new Error(`unexpected indexed sprite location outside strip/hair/outfit/weapon/hat families: ${ref.path}`);
    }
  }
  return refs;
}

const SIDE = loadRig('side_chibi_64_mvp');
const COZY = loadRig('cozy_48_pilot');
const STUDIO = loadRig('studio_64_pilot');
const RIGS: ReadonlyArray<[string, RigCharacterBundle, number]> = [
  ['side_chibi_64_mvp', SIDE, 704],
  ['cozy_48_pilot', COZY, 28],
  ['studio_64_pilot', STUDIO, 29],
];

test('enumerates every indexed layer in all three shipped rigs', () => {
  for (const [name, rig, expectedCount] of RIGS) {
    const refs = indexedLayers(rig);
    assert.equal(refs.length, expectedCount, `${name} indexed layer count`);
  }
  assert.equal(indexedLayers(SIDE).filter((ref) => ref.path.startsWith('actions.') && ref.path.endsWith('.strip')).length, 33);
  assert.equal(indexedLayers(COZY).filter((ref) => ref.path.endsWith('.strip')).length, 3);
  assert.equal(indexedLayers(SIDE).filter((ref) => ref.path.startsWith('weapons.')).length, 11);
  assert.equal(indexedLayers(SIDE).filter((ref) => ref.path.startsWith('hats.')).length, 0);
  assert.equal(indexedLayers(COZY).filter((ref) => ref.path.startsWith('weapons.')).length, 0);
  assert.equal(indexedLayers(COZY).filter((ref) => ref.path.startsWith('hats.')).length, 1);
  assert.equal(indexedLayers(STUDIO).filter((ref) => ref.path.endsWith('.strip')).length, 3);
  assert.equal(indexedLayers(STUDIO).filter((ref) => ref.path.startsWith('weapons.')).length, 1);
  assert.equal(indexedLayers(STUDIO).filter((ref) => ref.path.startsWith('hats.')).length, 1);
});

test('bit-exact raw/rle round-trip for every shipped indexed layer', () => {
  for (const [name, rig] of RIGS) {
    for (const ref of indexedLayers(rig)) {
      const expectedLength = ref.sprite.width * ref.sprite.height;
      assert.equal(ref.sprite.codec, 'rle-b64/1', `${name}:${ref.path} shipped codec`);
      const raw = decodeRigIndices(ref.sprite, expectedLength);
      assert.equal(raw.length, expectedLength, `${name}:${ref.path} length`);

      const rawEncoded = encodeRigIndices(raw);
      assert.equal(rawEncoded.codec, 'raw-b64/1');
      assert.equal(rawEncoded.data, Buffer.from(raw).toString('base64'), `${name}:${ref.path} raw encode`);
      assert.deepEqual(decodeRigIndices({ indices: rawEncoded.data }, expectedLength), raw);
      assert.deepEqual(decodeRigIndices({ indices: rawEncoded.data, codec: 'raw-b64/1' }, expectedLength), raw);

      const rleEncoded = encodeRigIndices(raw, 'rle-b64/1');
      assert.equal(rleEncoded.codec, 'rle-b64/1');
      assert.equal(rleEncoded.data, ref.sprite.indices, `${name}:${ref.path} shipped rle encode`);
      const rleDecoded = decodeRigIndices({ indices: rleEncoded.data, codec: 'rle-b64/1' }, expectedLength);
      assert.equal(Buffer.compare(Buffer.from(rleDecoded), Buffer.from(raw)), 0, `${name}:${ref.path} rle round-trip`);
    }
  }
});

test('rle-b64/1 splits runs longer than 255 and preserves alternating values', () => {
  const longRun = new Uint8Array(600).fill(7);
  const encodedLong = encodeRigIndices(longRun, 'rle-b64/1');
  const pairs = Buffer.from(encodedLong.data, 'base64');
  assert.deepEqual([...pairs], [255, 7, 255, 7, 90, 7]);
  assert.deepEqual(decodeRigIndices({ indices: encodedLong.data, codec: 'rle-b64/1' }, 600), longRun);

  const alternating = Uint8Array.from([1, 2, 2, 3, 3, 3, 0, 0]);
  const encodedAlt = encodeRigIndices(alternating, 'rle-b64/1');
  assert.deepEqual([...Buffer.from(encodedAlt.data, 'base64')], [1, 1, 2, 2, 3, 3, 2, 0]);
  assert.deepEqual(decodeRigIndices({ indices: encodedAlt.data, codec: 'rle-b64/1' }, alternating.length), alternating);

  const empty = encodeRigIndices(new Uint8Array(0), 'rle-b64/1');
  assert.equal(empty.data, '');
  assert.deepEqual(decodeRigIndices({ indices: '', codec: 'rle-b64/1' }, 0), new Uint8Array(0));
});

test('transcodeRigBundle is immutable and raw -> rle -> raw round-trips exactly', () => {
  for (const [name, rig] of RIGS) {
    const shippedJson = JSON.stringify(rig);
    const raw = transcodeRigBundle(rig, 'raw-b64/1');
    const originalJson = JSON.stringify(raw);
    const rleBundle = transcodeRigBundle(raw, 'rle-b64/1');
    assert.equal(JSON.stringify(rig), shippedJson, `${name} shipped input mutated by raw transcode`);
    assert.equal(JSON.stringify(raw), originalJson, `${name} input mutated by rle transcode`);
    assert.deepEqual(rleBundle, rig, `${name} raw -> rle equals shipped bundle`);

    const rleRefs = indexedLayers(rleBundle);
    const rawRefs = indexedLayers(raw);
    assert.equal(rleRefs.length, rawRefs.length);
    for (let i = 0; i < rleRefs.length; i++) {
      const rleRef = rleRefs[i]!;
      const rawRef = rawRefs[i]!;
      assert.equal(rleRef.path, rawRef.path);
      assert.equal(rleRef.sprite.codec, 'rle-b64/1', `${name}:${rleRef.path} codec`);
      const expectedLength = rawRef.sprite.width * rawRef.sprite.height;
      const rawBytes = decodeRigIndices(rawRef.sprite, expectedLength);
      const rleBytes = decodeRigIndices(rleRef.sprite, expectedLength);
      assert.equal(Buffer.compare(Buffer.from(rleBytes), Buffer.from(rawBytes)), 0, `${name}:${rleRef.path} transcoded bytes`);
    }

    const rleJson = JSON.stringify(rleBundle);
    const back = transcodeRigBundle(rleBundle, 'raw-b64/1');
    assert.equal(JSON.stringify(rleBundle), rleJson, `${name} input mutated by raw transcode`);
    assert.deepEqual(back, raw, `${name} raw -> rle -> raw equality`);
    assert.equal(JSON.stringify(back), originalJson, `${name} raw -> rle -> raw JSON equality`);
  }
});

test('strict rejection of malformed indices, lengths, codecs and dimensions', () => {
  const b64 = (bytes: readonly number[]): string => Buffer.from(bytes).toString('base64');

  // Truncated RLE pair (odd decoded byte count).
  assert.throws(
    () => decodeRigIndices({ indices: b64([1]), codec: 'rle-b64/1' }, 1),
    (error: unknown) => error instanceof Error && /truncated|odd/i.test(error.message) && error.message.includes('1'),
  );
  assert.throws(
    () => decodeRigIndices({ indices: b64([1, 2, 3]), codec: 'rle-b64/1' }, 3),
    /truncated|odd/i,
  );

  // Zero run length.
  assert.throws(
    () => decodeRigIndices({ indices: b64([0, 9]), codec: 'rle-b64/1' }, 0),
    (error: unknown) => error instanceof Error && /run length 0|zero/i.test(error.message),
  );
  assert.throws(
    () => decodeRigIndices({ indices: b64([1, 5, 0, 6]), codec: 'rle-b64/1' }, 1),
    /run length 0/i,
  );

  // Decoded length mismatch for both codecs.
  assert.throws(
    () => decodeRigIndices({ indices: b64([1, 2, 3, 4]) }, 5),
    (error: unknown) => error instanceof Error && /raw-b64\/1/.test(error.message) && error.message.includes('4') && error.message.includes('5'),
  );
  assert.throws(
    () => decodeRigIndices({ indices: b64([1, 2, 3, 4]), codec: 'raw-b64/1' }, 3),
    /raw-b64\/1 decoded length 4 does not match expected length 3/,
  );
  assert.throws(
    () => decodeRigIndices({ indices: b64([2, 7]), codec: 'rle-b64/1' }, 3),
    (error: unknown) => error instanceof Error && /rle-b64\/1/.test(error.message) && error.message.includes('2') && error.message.includes('3'),
  );

  // Invalid base64 (bad characters, bad length, misplaced padding).
  for (const invalid of ['****', 'AAA', 'AA=A', 'A===', 'AB\nCD']) {
    assert.throws(
      () => decodeRigIndices({ indices: invalid }, 0),
      (error: unknown) => error instanceof Error && /invalid base64/.test(error.message),
      `expected invalid base64 rejection for ${JSON.stringify(invalid)}`,
    );
  }

  // Invalid expectedLength.
  for (const badLength of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(
      () => decodeRigIndices({ indices: '' }, badLength),
      /invalid expected length/,
      `expected rejection for expectedLength=${String(badLength)}`,
    );
  }

  // Invalid codec on encode, decode and transcode.
  assert.throws(() => encodeRigIndices(new Uint8Array([1]), 'bogus-b64/1' as RigIndicesCodec), /unsupported rig indices codec/);
  assert.throws(
    () => decodeRigIndices({ indices: b64([1]), codec: 'bogus-b64/1' as RigIndicesCodec }, 1),
    /unsupported rig indices codec/,
  );
  assert.throws(() => transcodeRigBundle(SIDE, 'bogus-b64/1' as RigIndicesCodec), /unsupported rig indices codec/);
  assert.throws(() => transcodeRigBundle(SIDE, undefined as unknown as RigIndicesCodec), /unsupported rig indices codec/);

  // transcodeRigBundle validates each sprite's decoded length against width * height.
  const malformed = transcodeRigBundle(SIDE, 'raw-b64/1');
  const single = malformed.actions.walk!;
  assert.ok(single.strip !== undefined);
  single.strip.indices = b64([1, 2, 3]);
  assert.throws(
    () => transcodeRigBundle(malformed, 'rle-b64/1'),
    /decoded length 3 does not match expected length/,
  );
});

test('benchmark shipped rle-b64/1 against raw-base pretty and compact JSON', () => {
  const benchmark: Record<string, {
    rawPrettyBytes: number;
    rawCompactBytes: number;
    rleCompactBytes: number;
    rleReductionPct: number;
  }> = {};
  for (const [name, rig] of RIGS) {
    const rawBundle = transcodeRigBundle(rig, 'raw-b64/1');
    const rawPrettyBytes = Buffer.byteLength(JSON.stringify(rawBundle, null, 2));
    const rawCompactBytes = Buffer.byteLength(JSON.stringify(rawBundle));
    const shippedJson = readFileSync(new URL(`../../workspace/rigs/${name}/rig.json`, import.meta.url), 'utf8');
    assert.equal(shippedJson, JSON.stringify(rig), `${name} shipped compact JSON`);
    const rleCompactBytes = Buffer.byteLength(shippedJson);
    const rleReductionPct = Number((((rawPrettyBytes - rleCompactBytes) / rawPrettyBytes) * 100).toFixed(2));
    benchmark[name] = { rawPrettyBytes, rawCompactBytes, rleCompactBytes, rleReductionPct };
    // Removing omitted hairLayers reduces sparse RLE-compressible buffers on complete-skin studio_64_pilot,
    // raising the metadata share of its compact JSON while staying well below rawCompactBytes.
    const maxRatio = name === 'studio_64_pilot' ? 0.30 : 0.25;
    const minReductionPct = name === 'studio_64_pilot' ? 70 : 75;
    assert.ok(
      rleCompactBytes < maxRatio * rawPrettyBytes,
      `${name}: rleCompactBytes ${rleCompactBytes} must be < ${Math.round(maxRatio * 100)}% of rawPrettyBytes ${rawPrettyBytes}`,
    );
    assert.ok(
      rleCompactBytes < rawCompactBytes,
      `${name}: rleCompactBytes ${rleCompactBytes} must be < rawCompactBytes ${rawCompactBytes}`,
    );
    assert.ok(rleReductionPct >= minReductionPct, `${name}: expected >= ${minReductionPct}% reduction, got ${rleReductionPct}%`);
  }
  console.log(`CODEC_BENCHMARK ${JSON.stringify(benchmark)}`);
});
