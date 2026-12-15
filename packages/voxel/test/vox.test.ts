import test from 'node:test';
import assert from 'node:assert/strict';

import { validateBundle } from '@pxs-gen/protocol';
import type { CharacterBundle, RGBA } from '@pxs-gen/protocol';

import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';
import { VOX_MAX_AXIS, VOX_VERSION, VoxError, importVoxAsPart, parseVox } from '../src/index.ts';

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

const chunk = (id: string, content: Uint8Array = new Uint8Array(), children: Uint8Array = new Uint8Array()): Uint8Array =>
  concat(ascii(id), u32(content.length), u32(children.length), content, children);

const header = (version = VOX_VERSION, magic = 'VOX '): Uint8Array => concat(ascii(magic), u32(version));

const sizeChunk = (x: number, y: number, z: number): Uint8Array => chunk('SIZE', concat(u32(x), u32(y), u32(z)));

const xyziChunk = (voxels: ReadonlyArray<readonly [number, number, number, number]>): Uint8Array =>
  chunk('XYZI', concat(u32(voxels.length), ...voxels.map((voxel) => Uint8Array.of(...voxel))));

const RGBA_PADDING_ENTRY: RGBA = [99, 98, 97, 96];

// Official MagicaVoxel layout: color indices 1..255 live in stored RGBA entries 0..254; entry 255 is ignored.
const paletteBytes = (palette: readonly RGBA[]): Uint8Array => {
  const out = new Uint8Array(1024);
  for (let colorIndex = 1; colorIndex < 256; colorIndex += 1) {
    out.set(palette[colorIndex] ?? [0, 0, 0, 0], (colorIndex - 1) * 4);
  }
  out.set(RGBA_PADDING_ENTRY, 255 * 4);
  return out;
};

const rgbaChunk = (palette: readonly RGBA[]): Uint8Array => chunk('RGBA', paletteBytes(palette));

const fullPalette = (entries: Record<number, RGBA>): RGBA[] => {
  const palette: RGBA[] = Array.from({ length: 256 }, () => [0, 0, 0, 0] as RGBA);
  for (const [index, rgba] of Object.entries(entries)) palette[Number(index)] = rgba;
  return palette;
};

const voxFile = (children: Uint8Array[], trailing?: Uint8Array, version = VOX_VERSION): Uint8Array =>
  concat(header(version), chunk('MAIN', new Uint8Array(), concat(...children)), trailing ?? new Uint8Array());

const tinyPalette = (): RGBA[] =>
  fullPalette({
    1: [10, 20, 30, 255],
    2: [40, 50, 60, 128],
  });

const tinyFile = (): Uint8Array =>
  voxFile([sizeChunk(2, 2, 2), xyziChunk([[0, 0, 0, 1], [1, 1, 1, 2]]), rgbaChunk(tinyPalette())]);

const fallbackPalette = (): RGBA[] =>
  Array.from({ length: 256 }, (_, index) => [index, (index * 3) & 255, (index * 7) & 255, 255] as RGBA);

const expectVoxError = (fn: () => unknown, code: 'VOX_INVALID' | 'VOX_UNSUPPORTED', pattern?: RegExp): VoxError => {
  let caught: unknown;
  assert.throws(fn, (error: unknown) => {
    caught = error;
    assert.ok(error instanceof VoxError, `expected VoxError, got ${String(error)}`);
    assert.equal(error.name, 'VoxError');
    assert.equal(error.code, code);
    if (pattern) assert.match(error.message, pattern);
    return true;
  });
  return caught as VoxError;
};

test('parses a synthetic VOX version 150 file and zeroes palette entry 0', () => {
  const model = parseVox(tinyFile());
  assert.equal(VOX_VERSION, 150);
  assert.equal(VOX_MAX_AXIS, 256);
  assert.deepEqual(model.size, [2, 2, 2]);
  assert.equal(model.palette.length, 256);
  assert.deepEqual(model.palette[0], [0, 0, 0, 0]);
  assert.deepEqual(model.palette[1], [10, 20, 30, 255]);
  assert.deepEqual(model.palette[2], [40, 50, 60, 128]);
  assert.deepEqual(model.voxels, [
    { x: 0, y: 0, z: 0, colorIndex: 1, color: [10, 20, 30, 255] },
    { x: 1, y: 1, z: 1, colorIndex: 2, color: [40, 50, 60, 128] },
  ]);
  assert.notStrictEqual(model.voxels[0]?.color, model.palette[1]);
  assert.notStrictEqual(model.voxels[1]?.color, model.palette[2]);
  assert.ok(model.palette.every((entry) => entry.some((channel, index) => channel !== RGBA_PADDING_ENTRY[index])));
});

test('maps stored RGBA entries 0..254 to palette indices 1..255 and ignores the final stored entry', () => {
  const stored = new Uint8Array(1024);
  stored.set([1, 2, 3, 4], 0);
  stored.set([251, 252, 253, 254], 254 * 4);
  stored.set([9, 9, 9, 9], 255 * 4);
  const bytes = voxFile([
    sizeChunk(2, 1, 1),
    xyziChunk([
      [0, 0, 0, 1],
      [1, 0, 0, 255],
    ]),
    chunk('RGBA', stored),
  ]);
  const model = parseVox(bytes);
  assert.deepEqual(model.palette[0], [0, 0, 0, 0]);
  assert.deepEqual(model.palette[1], [1, 2, 3, 4]);
  assert.deepEqual(model.palette[255], [251, 252, 253, 254]);
  assert.deepEqual(model.voxels[0]?.color, [1, 2, 3, 4]);
  assert.deepEqual(model.voxels[1]?.color, [251, 252, 253, 254]);
  assert.ok(model.palette.every((entry) => !(entry[0] === 9 && entry[1] === 9 && entry[2] === 9 && entry[3] === 9)));
});

test('uses fallbackPalette only when RGBA is absent', () => {
  const palette = fallbackPalette();
  const model = parseVox(voxFile([sizeChunk(1, 1, 1), xyziChunk([[0, 0, 0, 7]])]), { fallbackPalette: palette });
  assert.deepEqual(model.palette[0], [0, 0, 0, 0]);
  assert.deepEqual(model.palette[7], palette[7]);
  assert.deepEqual(model.voxels[0]?.color, palette[7]);

  const withRgba = parseVox(tinyFile(), { fallbackPalette: palette });
  assert.deepEqual(withRgba.voxels[0]?.color, [10, 20, 30, 255]);
});

test('rejects files with no RGBA and no valid fallbackPalette', () => {
  const bytes = voxFile([sizeChunk(1, 1, 1), xyziChunk([[0, 0, 0, 1]])]);
  expectVoxError(() => parseVox(bytes), 'VOX_INVALID', /fallbackPalette/);
  expectVoxError(() => parseVox(bytes, { fallbackPalette: fallbackPalette().slice(0, 255) }), 'VOX_INVALID');
  const badEntry = fallbackPalette();
  badEntry[4] = [0, 0, 0, 256];
  expectVoxError(() => parseVox(bytes, { fallbackPalette: badEntry }), 'VOX_INVALID');
});

test('rejects bad magic, truncated header and unsupported versions', () => {
  expectVoxError(() => parseVox(concat(ascii('VOX!'), u32(150))), 'VOX_INVALID', /bad magic/);
  expectVoxError(() => parseVox(Uint8Array.of(0x56, 0x4f, 0x58)), 'VOX_INVALID', /truncated header/);
  expectVoxError(() => parseVox(voxFile([sizeChunk(1, 1, 1), xyziChunk([]), rgbaChunk(tinyPalette())], undefined, 200)), 'VOX_UNSUPPORTED', /version 200/);
});

test('rejects truncated child headers, MAIN overruns and child chunks exceeding MAIN', () => {
  const size = sizeChunk(1, 1, 1);
  const childrenExceed = concat(header(), ascii('MAIN'), u32(0), u32(100), size);
  expectVoxError(() => parseVox(childrenExceed), 'VOX_INVALID', /MAIN children exceed file/);

  const truncatedChild = concat(header(), ascii('MAIN'), u32(0), u32(10), new Uint8Array(10));
  expectVoxError(() => parseVox(truncatedChild), 'VOX_INVALID', /truncated chunk/);

  const chunkExceeds = concat(header(), ascii('MAIN'), u32(0), u32(12), ascii('SIZE'), u32(12), u32(0));
  expectVoxError(() => parseVox(chunkExceeds), 'VOX_INVALID', /exceeds MAIN/);
});

test('validates SIZE axis bounds and single SIZE', () => {
  const rgba = rgbaChunk(tinyPalette());
  expectVoxError(() => parseVox(voxFile([sizeChunk(0, 1, 1), xyziChunk([]), rgba])), 'VOX_INVALID', /SIZE axis out of bounds/);
  expectVoxError(() => parseVox(voxFile([sizeChunk(257, 1, 1), xyziChunk([]), rgba])), 'VOX_INVALID', /SIZE axis out of bounds/);
  expectVoxError(
    () => parseVox(voxFile([sizeChunk(1, 1, 1), sizeChunk(1, 1, 1), xyziChunk([]), rgba])),
    'VOX_UNSUPPORTED',
    /multiple models/,
  );
  const badContent = chunk('SIZE', new Uint8Array(8));
  expectVoxError(() => parseVox(voxFile([badContent, xyziChunk([]), rgba])), 'VOX_INVALID');
});

test('validates XYZI framing, count bounds, voxel bounds and colorIndex', () => {
  const rgba = rgbaChunk(tinyPalette());
  const size = sizeChunk(1, 1, 1);
  expectVoxError(() => parseVox(voxFile([size, xyziChunk([[0, 0, 0, 1], [0, 0, 0, 1]]), rgba])), 'VOX_INVALID', /XYZI count out of bounds/);
  expectVoxError(() => parseVox(voxFile([size, xyziChunk([[1, 0, 0, 1]]), rgba])), 'VOX_INVALID', /voxel outside SIZE/);
  expectVoxError(() => parseVox(voxFile([size, xyziChunk([[0, 0, 0, 0]]), rgba])), 'VOX_INVALID', /colorIndex 0/);
  expectVoxError(() => parseVox(voxFile([xyziChunk([[0, 0, 0, 1]]), size, rgba])), 'VOX_INVALID', /XYZI must follow SIZE/);
  expectVoxError(() => parseVox(voxFile([size, xyziChunk([]), xyziChunk([]), rgba])), 'VOX_INVALID');
  expectVoxError(() => parseVox(voxFile([size, rgba])), 'VOX_INVALID', /missing XYZI/);
  expectVoxError(() => parseVox(voxFile([rgba])), 'VOX_INVALID', /missing SIZE/);
  const wrongSize = chunk('XYZI', concat(u32(1), Uint8Array.of(0, 0, 0)));
  expectVoxError(() => parseVox(voxFile([size, wrongSize, rgba])), 'VOX_INVALID');
});

test('rejects RGBA with wrong contentSize and multiple RGBA chunks', () => {
  const size = sizeChunk(1, 1, 1);
  expectVoxError(() => parseVox(voxFile([size, xyziChunk([]), chunk('RGBA', new Uint8Array(1020))])), 'VOX_INVALID', /RGBA/);
  expectVoxError(
    () => parseVox(voxFile([size, xyziChunk([]), rgbaChunk(tinyPalette()), rgbaChunk(tinyPalette())])),
    'VOX_INVALID',
  );
});

test('deduplicates repeated coordinates keeping first position and last colorIndex', () => {
  const bytes = voxFile([
    sizeChunk(3, 1, 1),
    xyziChunk([
      [1, 0, 0, 1],
      [0, 0, 0, 2],
      [1, 0, 0, 2],
    ]),
    rgbaChunk(tinyPalette()),
  ]);
  const model = parseVox(bytes);
  assert.deepEqual(model.voxels, [
    { x: 1, y: 0, z: 0, colorIndex: 2, color: [40, 50, 60, 128] },
    { x: 0, y: 0, z: 0, colorIndex: 2, color: [40, 50, 60, 128] },
  ]);
});

test('rejects scene graph chunks and skips unknown chunks and trailing bytes', () => {
  for (const id of ['PACK', 'nTRN', 'nGRP', 'nSHP']) {
    expectVoxError(() => parseVox(voxFile([sizeChunk(1, 1, 1), chunk(id, new Uint8Array(4))])), 'VOX_UNSUPPORTED', new RegExp(id));
  }
  const unknown = chunk('MATL', new Uint8Array(5), new Uint8Array(3));
  const bytes = voxFile(
    [sizeChunk(1, 1, 1), xyziChunk([[0, 0, 0, 1]]), unknown, rgbaChunk(tinyPalette())],
    Uint8Array.of(1, 2, 3, 4),
  );
  const model = parseVox(bytes);
  assert.deepEqual(model.voxels[0]?.color, [10, 20, 30, 255]);
});

const importBytes = (): Uint8Array =>
  voxFile([
    sizeChunk(2, 1, 1),
    xyziChunk([
      [0, 0, 0, 1],
      [1, 0, 0, 2],
    ]),
    rgbaChunk(fullPalette({ 1: [1, 2, 3, 4], 2: [15, 16, 255, 0] })),
  ]);

const baseImportOptions = { id: 'vox_arm', name: 'Vox Arm', slot: 'arm' };

test('importVoxAsPart produces default hex material names and a PartAsset', () => {
  const result = importVoxAsPart(importBytes(), baseImportOptions);
  assert.deepEqual(result.paletteSlots, {
    vox_01020304: { baseColor: [1, 2, 3, 4] },
    vox_0f10ff00: { baseColor: [15, 16, 255, 0] },
  });
  assert.deepEqual(result.part, {
    id: 'vox_arm',
    name: 'Vox Arm',
    slot: 'arm',
    representations: {
      'vox-3d': {
        pivot: [0, 0, 0],
        voxelSize: 1,
        voxels: [
          [0, 0, 0, 'vox_01020304'],
          [1, 0, 0, 'vox_0f10ff00'],
        ],
      },
    },
  });
});

test('importVoxAsPart honors materialByColorIndex, defaultMaterial, pivot and voxelSize', () => {
  const override = importVoxAsPart(importBytes(), {
    ...baseImportOptions,
    pivot: [0.5, -1, 2],
    voxelSize: 0.25,
    materialByColorIndex: { 1: 'gem' },
  });
  assert.deepEqual(override.paletteSlots, {
    gem: { baseColor: [1, 2, 3, 4] },
    vox_0f10ff00: { baseColor: [15, 16, 255, 0] },
  });
  assert.deepEqual(override.part.representations['vox-3d'], {
    pivot: [0.5, -1, 2],
    voxelSize: 0.25,
    voxels: [
      [0, 0, 0, 'gem'],
      [1, 0, 0, 'vox_0f10ff00'],
    ],
  });

  const singleColorBytes = voxFile([
    sizeChunk(2, 1, 1),
    xyziChunk([
      [0, 0, 0, 1],
      [1, 0, 0, 1],
    ]),
    rgbaChunk(fullPalette({ 1: [1, 2, 3, 4] })),
  ]);
  const fallback = importVoxAsPart(singleColorBytes, { ...baseImportOptions, defaultMaterial: 'stone' });
  assert.deepEqual(fallback.paletteSlots, { stone: { baseColor: [1, 2, 3, 4] } });
  assert.deepEqual(fallback.part.representations['vox-3d'], {
    pivot: [0, 0, 0],
    voxelSize: 1,
    voxels: [
      [0, 0, 0, 'stone'],
      [1, 0, 0, 'stone'],
    ],
  });
});

test('importVoxAsPart deduplicates paletteSlots and rejects conflicting colors under one name', () => {
  const sameColorBytes = voxFile([
    sizeChunk(2, 1, 1),
    xyziChunk([
      [0, 0, 0, 1],
      [1, 0, 0, 2],
    ]),
    rgbaChunk(fullPalette({ 1: [7, 8, 9, 255], 2: [7, 8, 9, 255] })),
  ]);
  const deduped = importVoxAsPart(sameColorBytes, baseImportOptions);
  assert.deepEqual(deduped.paletteSlots, { vox_070809ff: { baseColor: [7, 8, 9, 255] } });

  expectVoxError(
    () =>
      importVoxAsPart(importBytes(), {
        ...baseImportOptions,
        materialByColorIndex: { 1: 'shared', 2: 'shared' },
      }),
    'VOX_INVALID',
    /material "shared" maps to conflicting colors/,
  );
});

test('importVoxAsPart propagates parseVox errors before option validation', () => {
  expectVoxError(
    () => importVoxAsPart(concat(ascii('NOPE'), u32(150)), { ...baseImportOptions, id: 'BAD ID' }),
    'VOX_INVALID',
    /bad magic/,
  );
});

test('importVoxAsPart validates every option', () => {
  const bytes = importBytes();
  const invalid: Array<[Record<string, unknown>, RegExp]> = [
    [{ ...baseImportOptions, id: 'Bad Id' }, /import option id /],
    [{ ...baseImportOptions, name: '' }, /import option name /],
    [{ ...baseImportOptions, slot: '-bad' }, /import option slot /],
    [{ ...baseImportOptions, pivot: [0, 0] }, /import option pivot /],
    [{ ...baseImportOptions, pivot: [0, Number.NaN, 0] }, /import option pivot /],
    [{ ...baseImportOptions, voxelSize: 0 }, /import option voxelSize /],
    [{ ...baseImportOptions, voxelSize: -1 }, /import option voxelSize /],
    [{ ...baseImportOptions, voxelSize: Number.POSITIVE_INFINITY }, /import option voxelSize /],
    [{ ...baseImportOptions, materialByColorIndex: { 0: 'zero' } }, /import option materialByColorIndex /],
    [{ ...baseImportOptions, materialByColorIndex: { 256: 'too_high' } }, /import option materialByColorIndex /],
    [{ ...baseImportOptions, materialByColorIndex: { 1.5: 'frac' } }, /import option materialByColorIndex /],
    [{ ...baseImportOptions, materialByColorIndex: { foo: 'bar' } }, /import option materialByColorIndex /],
    [{ ...baseImportOptions, materialByColorIndex: { 1: 'Bad Name' } }, /import option materialByColorIndex /],
    [{ ...baseImportOptions, defaultMaterial: 'Bad Name' }, /import option defaultMaterial /],
  ];
  for (const [options, pattern] of invalid) {
    expectVoxError(() => importVoxAsPart(bytes, options as never), 'VOX_INVALID', pattern);
  }
});

test('an imported part and palette merge into SHARED_BUNDLE and pass strict validation', () => {
  const merged = structuredClone(SHARED_BUNDLE) as unknown as CharacterBundle;
  const result = importVoxAsPart(importBytes(), { id: 'vox_arm', name: 'Vox Arm', slot: 'arm', voxelSize: 0.25 });
  merged.palette.slots = { ...merged.palette.slots, ...result.paletteSlots };
  merged.parts.vox_arm = result.part;
  merged.equipment.arm = 'vox_arm';
  const validation = validateBundle(merged, 'strict');
  assert.deepEqual(validation.issues, []);
  assert.equal(validation.ok, true);
});
