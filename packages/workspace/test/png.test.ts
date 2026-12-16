import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import test from 'node:test';

import type { RGBA } from '@pxs-gen/protocol';
import { CharacterWorkspace, decodeGridFromPng, decodePng, encodePng, WorkspaceError } from '../src/index.ts';
import { makeWorkspace } from './fixtures.ts';

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const name = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

function paeth(left: number, above: number, upperLeft: number): number {
  const estimate = left + above - upperLeft;
  const leftDistance = Math.abs(estimate - left);
  const aboveDistance = Math.abs(estimate - above);
  const cornerDistance = Math.abs(estimate - upperLeft);
  if (leftDistance <= aboveDistance && leftDistance <= cornerDistance) return left;
  return aboveDistance <= cornerDistance ? above : upperLeft;
}

function filteredPng(width: number, height: number, channels: number, filter: number, colorType = 6): Buffer {
  const rgba: number[] = [];
  for (let index = 0; index < width * height; index += 1) {
    rgba.push((index * 37) % 256, (index * 53 + 10) % 256, (index * 71 + 20) % 256, 255);
  }
  const bytesPerPixel = channels;
  const stride = width * bytesPerPixel;
  const raw = Buffer.alloc((stride + 1) * height);
  let previous = Buffer.alloc(stride);
  for (let y = 0; y < height; y += 1) {
    const row = Buffer.from(rgba.slice(y * width * 4, (y + 1) * width * 4).flatMap((value, index) =>
      channels === 3 && index % 4 === 3 ? [] : [value],
    ));
    const encoded = Buffer.alloc(stride);
    for (let x = 0; x < stride; x += 1) {
      const left = x >= bytesPerPixel ? row[x - bytesPerPixel] : 0;
      const above = previous[x];
      const corner = x >= bytesPerPixel ? previous[x - bytesPerPixel] : 0;
      let predictor = 0;
      if (filter === 1) predictor = left;
      else if (filter === 2) predictor = above;
      else if (filter === 3) predictor = Math.floor((left + above) / 2);
      else if (filter === 4) predictor = paeth(left, above, corner);
      encoded[x] = (row[x] - predictor) & 255;
    }
    raw.set([filter], y * (stride + 1));
    encoded.copy(raw, y * (stride + 1) + 1);
    previous = row;
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = colorType;
  return Buffer.concat([SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', new Uint8Array())]);
}

test('RGBA encode/decode and grid import round-trip a synthetic image', () => {
  const rgba = new Uint8Array([
    255, 0, 0, 255, 0, 255, 0, 255,
    0, 0, 255, 255, 0, 0, 0, 0,
  ]);
  const png = encodePng(2, 2, rgba);
  assert.deepEqual(decodePng(png), { width: 2, height: 2, rgba });
  assert.deepEqual(
    decodeGridFromPng(png, { symbols: { R: [255, 0, 0, 255], G: [0, 255, 0, 255], B: [0, 0, 255, 255] } }),
    { width: 2, height: 2, grid: ['RG', 'B.'] },
  );
});

test('import_png maps exact palette colors into v2 ramp symbols through the mutation gate', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const png = encodePng(2, 1, new Uint8Array([
    128, 128, 128, 255,
    0, 0, 0, 0,
  ]));
  const result = await workspace.importPng('helmet', png);
  assert.equal(result.dryRun, false);
  assert.equal(result.revision, 2);
  assert.equal('warnings' in result, false);
  assert.deepEqual(result.result, { width: 2, height: 1, grid: ['1.'] });
  assert.deepEqual(workspace.readBundle().parts.helmet?.raster.default.grid, ['1.']);
});

test('import_png rejects invalid PNG bytes and unmapped colors without mutation', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const before = workspace.readBundle();
  await assert.rejects(
    () => workspace.importPng('helmet', encodePng(1, 1, new Uint8Array([9, 8, 7, 255]))),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'IMPORT_INPUT_INVALID',
  );
  await assert.rejects(
    () => workspace.importPng('helmet', encodePng(1, 1, new Uint8Array([1, 2, 3, 4]))),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'IMPORT_INPUT_INVALID',
  );
  await assert.rejects(
    () => workspace.importPng('helmet', new Uint8Array([1, 2])),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PNG_INVALID',
  );
  await assert.rejects(
    () => workspace.upsertPart({ id: 'chest', slot: 'chest', raster: { default: { grid: ['1'], anchor: [0, 0] } } }, { expectedRevision: 9 }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'STALE_REVISION',
  );
  assert.equal(workspace.revision, 1);
  assert.deepEqual(workspace.readBundle(), before);
});
for (let filter = 0; filter <= 5; filter += 1) {
  test(`PNG decoder accepts scanline filter ${filter}`, () => {
    const decoded = decodePng(filteredPng(3, 3, 4, filter));
    assert.equal(decoded.width, 3);
    assert.equal(decoded.height, 3);
    assert.deepEqual([...decoded.rgba.slice(0, 4)], [0, 10, 20, 255]);
  });
}

test('PNG decoder accepts RGB color type 2 and promotes alpha to 255', () => {
  const decoded = decodePng(filteredPng(2, 2, 3, 0, 2));
  assert.equal(decoded.rgba.length, 16);
  assert.ok([...decoded.rgba].every((value, index) => index % 4 !== 3 || value === 255));
});

test('PNG decoder refuses interlace, palette, oversize dimensions, bad CRC and unmapped colors', () => {
  const interlace = filteredPng(1, 1, 4, 0);
  interlace[28] = 1;
  assert.throws(() => decodePng(interlace), (error: unknown) => error instanceof WorkspaceError && error.code === 'PNG_INVALID');
  const palette = filteredPng(1, 1, 4, 0);
  palette[25] = 3;
  assert.throws(() => decodePng(palette), { code: 'PNG_INVALID' });
  const oversize = Buffer.alloc(33);
  SIGNATURE.copy(oversize);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(257, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  chunk('IHDR', ihdr).copy(oversize, 8);
  assert.throws(() => decodePng(oversize.subarray(0, 33)), { code: 'PNG_INVALID' });
  const corrupt = encodePng(1, 1, new Uint8Array([1, 2, 3, 4]));
  corrupt[corrupt.length - 5] ^= 1;
  assert.throws(() => decodePng(corrupt), { code: 'PNG_INVALID' });
  assert.throws(
    () => decodeGridFromPng(encodePng(1, 1, new Uint8Array([9, 8, 7, 6])), { symbols: { R: [255, 0, 0, 255] as RGBA } }),
    (error: unknown) => {
      assert.ok(error instanceof WorkspaceError);
      assert.equal(error.code, 'PNG_INVALID');
      assert.deepEqual(error.details, { x: 0, y: 0, rgba: [9, 8, 7, 6] });
      return true;
    },
  );
});

test('PNG decoder keeps the 256 default ceiling and accepts maxDimension 4096', () => {
  const wide = filteredPng(257, 1, 4, 0);
  assert.throws(
    () => decodePng(wide),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PNG_INVALID' && error.message === 'invalid PNG: dimensions exceed 256',
  );
  assert.equal(decodePng(wide, { maxDimension: 4096 }).width, 257);

  const huge = filteredPng(4096, 1, 4, 0);
  assert.equal(decodePng(huge, { maxDimension: 4096 }).width, 4096);
  assert.throws(() => decodePng(huge), { code: 'PNG_INVALID' });
});
