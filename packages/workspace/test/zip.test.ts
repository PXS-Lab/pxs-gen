import assert from 'node:assert/strict';
import test from 'node:test';
import { crc32 } from 'node:zlib';

import { WorkspaceError, encodeZip } from '../src/index.ts';

interface ZipEntryInput {
  name: string;
  data: Uint8Array;
}

interface ParsedEntry {
  name: string;
  data: Uint8Array;
  localOffset: number;
}

function parseZip(bytes: Uint8Array, expected: readonly ZipEntryInput[]): ParsedEntry[] {
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = buffer.length - 22;
  assert.ok(eocd >= 0, 'archive must have an end of central directory record');
  assert.equal(buffer.readUInt32LE(eocd), 0x06054b50);
  assert.equal(buffer.readUInt16LE(eocd + 4), 0, 'disk number');
  assert.equal(buffer.readUInt16LE(eocd + 6), 0, 'central directory disk');
  const entriesOnDisk = buffer.readUInt16LE(eocd + 8);
  const totalEntries = buffer.readUInt16LE(eocd + 10);
  const centralSize = buffer.readUInt32LE(eocd + 12);
  const centralOffset = buffer.readUInt32LE(eocd + 16);
  assert.equal(buffer.readUInt16LE(eocd + 20), 0, 'archive comment length');
  assert.equal(entriesOnDisk, expected.length);
  assert.equal(totalEntries, expected.length);
  assert.equal(centralOffset + centralSize, eocd, 'central directory must end at EOCD');

  let cursor = centralOffset;
  let expectedLocalOffset = 0;
  const parsed: ParsedEntry[] = [];
  for (let index = 0; index < totalEntries; index += 1) {
    assert.equal(buffer.readUInt32LE(cursor), 0x02014b50, `central header ${index}`);
    assert.equal(buffer.readUInt16LE(cursor + 6), 20, `central version needed ${index}`);
    assert.equal(buffer.readUInt16LE(cursor + 8), 0, `central flags ${index}`);
    assert.equal(buffer.readUInt16LE(cursor + 10), 0, `central method ${index}`);
    assert.equal(buffer.readUInt16LE(cursor + 12), 0, `central time ${index}`);
    assert.equal(buffer.readUInt16LE(cursor + 14), 0x0021, `central date ${index}`);
    const crc = buffer.readUInt32LE(cursor + 16);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const diskStart = buffer.readUInt16LE(cursor + 34);
    const internalAttributes = buffer.readUInt16LE(cursor + 36);
    const externalAttributes = buffer.readUInt32LE(cursor + 38);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    assert.equal(nameLength, expected[index].name.length);
    assert.equal(extraLength, 0);
    assert.equal(commentLength, 0);
    assert.equal(diskStart, 0);
    assert.equal(internalAttributes, 0);
    assert.equal(externalAttributes, 0);
    assert.equal(localOffset, expectedLocalOffset, `entry ${index} local offset`);
    const name = buffer.toString('ascii', cursor + 46, cursor + 46 + nameLength);
    assert.equal(name, expected[index].name, `central entry order ${index}`);
    const payload = Buffer.from(expected[index].data);
    assert.equal(compressedSize, payload.length);
    assert.equal(uncompressedSize, payload.length);
    assert.equal(crc, crc32(payload));

    const local = localOffset;
    assert.equal(buffer.readUInt32LE(local), 0x04034b50, `local header ${index}`);
    assert.equal(buffer.readUInt16LE(local + 4), 20, `local version needed ${index}`);
    assert.equal(buffer.readUInt16LE(local + 6), 0, `local flags ${index}`);
    assert.equal(buffer.readUInt16LE(local + 8), 0, `local method ${index}`);
    assert.equal(buffer.readUInt16LE(local + 10), 0, `local time ${index}`);
    assert.equal(buffer.readUInt16LE(local + 12), 0x0021, `local date ${index}`);
    assert.equal(buffer.readUInt32LE(local + 14), crc, `local crc ${index}`);
    assert.equal(buffer.readUInt32LE(local + 18), compressedSize, `local compressed size ${index}`);
    assert.equal(buffer.readUInt32LE(local + 22), uncompressedSize, `local uncompressed size ${index}`);
    const localNameLength = buffer.readUInt16LE(local + 26);
    const localExtraLength = buffer.readUInt16LE(local + 28);
    assert.equal(localNameLength, nameLength);
    assert.equal(localExtraLength, 0);
    const localName = buffer.toString('ascii', local + 30, local + 30 + localNameLength);
    assert.equal(localName, expected[index].name, `local entry order ${index}`);
    const dataStart = local + 30 + localNameLength;
    const data = Uint8Array.from(buffer.subarray(dataStart, dataStart + compressedSize));
    assert.deepEqual(data, new Uint8Array(payload), `entry data ${index}`);
    parsed.push({ name, data, localOffset });
    expectedLocalOffset = dataStart + compressedSize;
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  assert.equal(cursor, eocd, 'central directory entries consume its full size');
  assert.equal(expectedLocalOffset, centralOffset, 'local entries end at central directory');
  return parsed;
}

test('encodeZip writes stored local and central headers in input order', () => {
  const input: ZipEntryInput[] = [
    { name: 'zeta.txt', data: new TextEncoder().encode('last first') },
    { name: 'alpha/beta.json', data: new TextEncoder().encode('{"a":1}') },
    { name: 'mid.bin', data: new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]) },
  ];
  const bytes = encodeZip(input);
  const parsed = parseZip(bytes, input);
  assert.deepEqual(parsed.map((entry) => entry.name), ['zeta.txt', 'alpha/beta.json', 'mid.bin']);
  assert.deepEqual(parsed.map((entry) => [...entry.data]), input.map((entry) => [...entry.data]));
});

test('encodeZip rejects nothing on repeated calls and returns identical bytes', () => {
  const input: ZipEntryInput[] = [
    { name: 'character.json', data: new TextEncoder().encode('{"schemaVersion":"pxs-gen/2.0"}') },
    { name: 'extensions/wave.json', data: new TextEncoder().encode('{"schemaVersion":"pxs-action-ext/2.0"}') },
    { name: 'empty.bin', data: new Uint8Array(0) },
  ];
  const first = encodeZip(input);
  const second = encodeZip(input);
  assert.deepEqual(first, second);
  parseZip(first, input);
});

test('encodeZip enforces the 16 MiB archive limit on the exact byte boundary', () => {
  const maxCompressed = 16 * 1024 * 1024;
  const overhead = 22 + 30 + 46 + 2 * 'a'.length;
  const atLimit = encodeZip([{ name: 'a', data: new Uint8Array(maxCompressed - overhead) }]);
  assert.equal(atLimit.byteLength, maxCompressed);
  let thrown: unknown;
  assert.throws(
    () => encodeZip([{ name: 'a', data: new Uint8Array(maxCompressed - overhead + 1) }]),
    (error: unknown) => {
      thrown = error;
      return error instanceof WorkspaceError && error.code === 'ZIP_TOO_LARGE';
    },
  );
  assert.ok(thrown instanceof WorkspaceError);
  const details = thrown.details;
  assert.ok(typeof details === 'object' && details !== null && 'compressedBytes' in details);
  assert.equal(details.compressedBytes, maxCompressed + 1);
});
