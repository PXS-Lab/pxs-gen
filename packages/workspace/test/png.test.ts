import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import test from 'node:test';

import type { RGBA, Pxs2DRepresentation } from '@pxs-gen/protocol';
import { compilePixelCharacter } from '@pxs-gen/pixel';
import { CharacterWorkspace, decodeGridFromPng, decodePng, encodePng, WorkspaceError } from '../src/index.ts';
import { conceptBundle, makeWorkspace, syntheticConceptPng } from './fixtures.ts';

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

test('import_png replaces the base grid through the workspace mutation gate', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const png = encodePng(2, 1, new Uint8Array([
    128, 128, 128, 255,
    200, 150, 130, 255,
  ]));
  const result = await workspace.importPng('torso', png);
  assert.equal(result.dryRun, false);
  assert.equal(result.revision, 2);
  assert.deepEqual(result.result.grid, ['As']);
  const representation = workspace.readBundle().parts.torso.representations['pxs-2d'] as { grid: string[] };
  assert.deepEqual(representation.grid, ['As']);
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

test('import_png concept mode defaults to adaptive and imports every tier', async (t) => {
  const png = syntheticConceptPng();
  for (const tier of [48, 72, 128, 256] as const) {
    const { root } = await makeWorkspace(t, conceptBundle(tier));
    const workspace = await CharacterWorkspace.open(root);
    const result = await workspace.importPng('body', png, { mode: 'concept', concept: { targetSize: tier } });
    assert.equal(result.dryRun, false);
    assert.equal(result.revision, 2);
    assert.equal(result.result.width, tier);
    assert.equal(result.result.height, tier);
    assert.equal(result.result.grid.length, tier);
    for (const row of result.result.grid) assert.equal(row.length, tier);
    assert.equal(result.result.report.colorMode, 'adaptive');
    assert.ok(Object.keys(result.result.symbols).length > 0);
    const payload = workspace.readBundle().parts.body.representations['pxs-2d'] as Pxs2DRepresentation;
    assert.deepEqual(payload.grid, result.result.grid);
    assert.deepEqual(payload.symbols, result.result.symbols);
  }
});

test('import_png concept mode honours colorMode palette and allowedSlots', async (t) => {
  const png = syntheticConceptPng();
  const { root } = await makeWorkspace(t, conceptBundle(128));
  const workspace = await CharacterWorkspace.open(root);
  const result = await workspace.importPng('body', png, {
    mode: 'concept',
    concept: { targetSize: 128, colorMode: 'palette', allowedSlots: ['torso', 'skin'] },
  });
  assert.equal(result.result.report.colorMode, 'palette');
  assert.ok(Object.values(result.result.symbols).every((symbol) => symbol.rgba === undefined));
  assert.ok(Object.values(result.result.symbols).every((symbol) => ['torso', 'skin'].includes(symbol.slot ?? '')));

  const allowed = await workspace.importPng('body', png, {
    mode: 'concept',
    concept: { targetSize: 48, colorMode: 'palette', allowedSlots: ['torso', 'skin'], craft: false },
  });
  assert.equal(allowed.result.report.colorMode, 'palette');
});

test('import_png concept mode rejects shape conflicts, unknown slots and empty images without mutation', async (t) => {
  const { root } = await makeWorkspace(t, conceptBundle(48));
  const workspace = await CharacterWorkspace.open(root);
  const before = workspace.readBundle();
  const png = syntheticConceptPng();
  for (const options of [
    { symbols: { A: [1, 2, 3, 255] as RGBA }, concept: { targetSize: 48 as const } },
    { mode: 'concept' as const },
    { mode: 'concept' as const, concept: { targetSize: 48 as const, faceGuard: 'semantic' } as never },
    { mode: 'concept' as const, concept: { targetSize: 48 as const, mystery: true } as never },
    { mode: 'concept' as const, concept: { targetSize: 48 as const, colorMode: 'neon' } as never },
  ]) {
    await assert.rejects(
      () => workspace.importPng('body', png, options),
      (error: unknown) => error instanceof WorkspaceError && error.code === 'PATCH_SHAPE',
    );
  }
  await assert.rejects(
    () => workspace.importPng('body', png, { mode: 'concept', concept: { targetSize: 48, allowedSlots: ['nope'] } }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'IMPORT_SLOT_UNKNOWN',
  );
  await assert.rejects(
    () => workspace.importPng('body', png, { symbols: { A: [1, 2, 3, 255] }, concept: { targetSize: 48 } }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PATCH_SHAPE',
  );
  await assert.rejects(
    () => workspace.importPng('body', png, { mode: 'concept', concept: { targetSize: 64 as never } }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'IMPORT_INPUT_INVALID',
  );
  await assert.rejects(
    () => workspace.importPng('body', encodePng(8, 8, new Uint8Array(8 * 8 * 4)), { mode: 'concept', concept: { targetSize: 48 } }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'IMPORT_EMPTY',
  );
  assert.equal(workspace.revision, 1);
  assert.deepEqual(workspace.readBundle(), before);
});

test('import_png concept craft failure throws CRAFT_GATE_FAILED with zero mutation', async (t) => {
  const { root } = await makeWorkspace(t, conceptBundle(48));
  const workspace = await CharacterWorkspace.open(root);
  const before = workspace.readBundle();
  await assert.rejects(
    () => workspace.importPng('body', syntheticConceptPng(), {
      mode: 'concept', concept: { targetSize: 48, colorMode: 'palette' },
    }),
    (error: unknown) => {
      assert.ok(error instanceof WorkspaceError);
      assert.equal(error.code, 'CRAFT_GATE_FAILED');
      const details = error.details as { audit?: { passed?: boolean } };
      assert.equal(details.audit?.passed, false);
      return true;
    },
  );
  assert.equal(workspace.revision, 1);
  assert.deepEqual(workspace.readBundle(), before);
});

test('palette concept import supports runtime recoloring and equipment swaps', async (t) => {
  const { root } = await makeWorkspace(t, conceptBundle(128));
  const workspace = await CharacterWorkspace.open(root);
  await workspace.importPng('body', syntheticConceptPng(), {
    mode: 'concept', concept: { targetSize: 128, colorMode: 'palette' },
  });
  const bundle = workspace.readBundle();
  const original = compilePixelCharacter(bundle).frames.idle[0].rgba;
  const recoloredBundle = structuredClone(bundle);
  recoloredBundle.palette.slots.torso.baseColor = [20, 220, 90, 255];
  const recolored = compilePixelCharacter(recoloredBundle).frames.idle[0].rgba;
  assert.notDeepEqual([...recolored], [...original]);

  const swappedBundle = structuredClone(bundle);
  const alt = structuredClone(swappedBundle.parts.body);
  alt.id = 'alt';
  alt.name = 'alt';
  const altPayload = alt.representations['pxs-2d'] as Pxs2DRepresentation;
  altPayload.symbols = Object.fromEntries(Object.entries(altPayload.symbols ?? {}).map(([symbol, def]) => [symbol, { ...def, rgba: [1, 2, 3, 255] as RGBA }]));
  swappedBundle.parts.alt = alt;
  swappedBundle.equipment.body = 'alt';
  const swapped = compilePixelCharacter(swappedBundle).frames.idle[0].rgba;
  assert.notDeepEqual([...swapped], [...original]);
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
