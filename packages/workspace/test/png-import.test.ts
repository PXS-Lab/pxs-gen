import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  REQUIRED_LAYER_POSES,
  canonicalStringify,
  type V2Bundle,
} from '@pxs-gen/protocol';

import {
  SLOT_REGIONS,
  WorkspaceError,
  convertPngToParts,
  decodePng,
  encodePng,
  validateWorkspaceBundle,
  type ImportOptions,
  type ImportResult,
} from '../src/index.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURES = join(HERE, 'fixtures/import');
const STARTER_BUNDLE = join(HERE, '../../../fixtures/starter-humanoid/character.json');

function fixture(name: string): Uint8Array {
  return readFileSync(join(FIXTURES, name));
}

function starterBundle(): V2Bundle {
  return JSON.parse(readFileSync(STARTER_BUNDLE, 'utf8')) as V2Bundle;
}

function options(overrides: Partial<ImportOptions> = {}): ImportOptions {
  return {
    background: 'transparent',
    ramp: 3,
    characterId: 'hero-1',
    parts: {},
    poses: {},
    rampNames: {},
    ...overrides,
  };
}

function blank(): Uint8Array {
  return new Uint8Array(64 * 64 * 4);
}

function paint(
  rgba: Uint8Array,
  width: number,
  region: { x0: number; x1: number; y0: number; y1: number },
  colors: readonly string[],
  phase = 0,
): void {
  for (let y = region.y0; y <= region.y1; y += 1) {
    for (let x = region.x0; x <= region.x1; x += 1) {
      const hex = colors[((x - region.x0) + (y - region.y0) * 2 + phase) % colors.length]!;
      const at = (y * width + x) * 4;
      rgba[at] = Number.parseInt(hex.slice(1, 3), 16);
      rgba[at + 1] = Number.parseInt(hex.slice(3, 5), 16);
      rgba[at + 2] = Number.parseInt(hex.slice(5, 7), 16);
      rgba[at + 3] = 255;
    }
  }
}

function shiftImage(bytes: Uint8Array, dx: number, dy: number): Uint8Array {
  const decoded = decodePng(bytes);
  const shifted = blank();
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      const sx = x - dx;
      const sy = y - dy;
      if (sx < 0 || sy < 0 || sx >= 64 || sy >= 64) continue;
      const from = (sy * 64 + sx) * 4;
      const to = (y * 64 + x) * 4;
      for (let channel = 0; channel < 4; channel += 1) shifted[to + channel] = decoded.rgba[from + channel]!;
    }
  }
  return encodePng(64, 64, shifted);
}

function transparentChest(): Uint8Array {
  const decoded = decodePng(fixture('chest-key.png'));
  const rgba = new Uint8Array(decoded.rgba);
  for (let index = 0; index < 64 * 64; index += 1) {
    const at = index * 4;
    if (rgba[at] === 255 && rgba[at + 1] === 0 && rgba[at + 2] === 255) rgba[at + 3] = 0;
  }
  return encodePng(64, 64, rgba);
}

function paintedPatch(
  region: { x0: number; x1: number; y0: number; y1: number },
  colors: readonly string[],
  phase = 0,
): Uint8Array {
  const rgba = blank();
  paint(rgba, 64, region, colors, phase);
  return encodePng(64, 64, rgba);
}

function single(result: ImportResult, code: string) {
  return result.diagnostics.find((diagnostic) => diagnostic.code === code);
}

function assertStrictImport(result: ImportResult): V2Bundle {
  assert.equal(result.ok, true);
  assert.deepEqual(result.diagnostics, []);
  assert.ok(result.bundle !== null);
  const validation = validateWorkspaceBundle(result.bundle, { strict: true });
  assert.equal(validation.issues.some((issue) => issue.code === 'V2_ANCHOR_INVALID'), false);
  assert.deepEqual(validation, { ok: true, issues: [] });
  for (const part of result.parts) {
    assert.ok(part.anchor[0] >= 0 && part.anchor[0] < part.width, `${part.slot}/${part.pose} anchor x in grid`);
    assert.ok(part.anchor[1] >= 0 && part.anchor[1] < part.height, `${part.slot}/${part.pose} anchor y in grid`);
  }
  return result.bundle;
}

test('256 px input downscales to the same result as its 64 px reference', () => {
  const small = convertPngToParts(starterBundle(), options({ parts: { hair: fixture('hair-64.png') } }));
  const large = convertPngToParts(starterBundle(), options({ parts: { hair: fixture('hair-256.png') } }));
  assert.deepEqual(large, small);
  assert.equal(small.ok, true);
  assert.deepEqual(small.diagnostics, []);
  assert.ok(small.bundle !== null);
  assert.equal(canonicalStringify(large.bundle!), canonicalStringify(small.bundle!));
});

test('key background --bg #ff00ff matches the transparent result', () => {
  const keyed = convertPngToParts(
    starterBundle(),
    options({ background: '#ff00ff', parts: { chest: fixture('chest-key.png') } }),
  );
  const transparent = convertPngToParts(
    starterBundle(),
    options({ background: 'transparent', parts: { chest: transparentChest() } }),
  );
  assert.deepEqual(keyed, transparent);
  assert.equal(keyed.ok, true);
  assert.deepEqual(keyed.diagnostics, []);
});

test('a 2 px shifted input reports IMPORT_DRIFT { dx, dy } and lands on the same grid', () => {
  const plain = convertPngToParts(starterBundle(), options({ parts: { hair: fixture('hair-64.png') } }));
  const shifted = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: shiftImage(fixture('hair-64.png'), -2, 0) } }),
  );
  assert.equal(shifted.ok, true);
  const drift = single(shifted, 'IMPORT_DRIFT');
  assert.ok(drift);
  assert.equal(drift.slot, 'hair');
  assert.deepEqual(drift.details, { dx: 2, dy: 0 });
  const plainDefault = plain.bundle!.parts.hair!.raster.default;
  const shiftedDefault = shifted.bundle!.parts.hair!.raster.default;
  assert.deepEqual(shiftedDefault.grid, plainDefault.grid);
  assert.deepEqual(shiftedDefault.anchor, plainDefault.anchor);
});

test('pixels outside the region count as IMPORT_OVERFLOW and are dropped', () => {
  const rgba = new Uint8Array(decodePng(transparentChest()).rgba);
  paint(rgba, 64, { x0: 30, x1: 33, y0: 43, y1: 46 }, ['#bd6b6b']);
  const overflow = convertPngToParts(
    starterBundle(),
    options({ parts: { chest: encodePng(64, 64, rgba) } }),
  );
  const clean = convertPngToParts(
    starterBundle(),
    options({ parts: { chest: transparentChest() } }),
  );
  assert.equal(overflow.ok, true);
  const diagnostic = single(overflow, 'IMPORT_OVERFLOW');
  assert.ok(diagnostic);
  assert.equal(diagnostic.slot, 'chest');
  assert.deepEqual(diagnostic.details, { count: 16 });
  assert.equal(single(overflow, 'IMPORT_DRIFT'), undefined);
  assert.deepEqual(overflow.bundle!.parts.chest!.raster.default, clean.bundle!.parts.chest!.raster.default);
  assert.deepEqual(clean.diagnostics, []);
});

test('a two-color input with --ramp 6 reports IMPORT_UNMAPPED', () => {
  const rgba = blank();
  paint(rgba, 64, { x0: 21, x1: 30, y0: 19, y1: 28 }, ['#111111', '#dddddd']);
  const result = convertPngToParts(
    starterBundle(),
    options({ ramp: 6, parts: { hair: encodePng(64, 64, rgba) } }),
  );
  assert.equal(result.ok, false);
  const diagnostic = single(result, 'IMPORT_UNMAPPED');
  assert.ok(diagnostic);
  assert.equal(diagnostic.slot, 'hair');
  assert.equal(result.bundle, null);
  assert.deepEqual(result.parts, []);
});

test('hair with only default is ok and the emitted bundle passes strict validation', () => {
  const result = convertPngToParts(starterBundle(), options({ parts: { hair: fixture('hair-64.png') } }));
  assert.equal(result.ok, true);
  assert.deepEqual(result.diagnostics, []);
  assert.ok(result.bundle !== null);
  assert.deepEqual(validateWorkspaceBundle(result.bundle, { strict: true }), { ok: true, issues: [] });

  const part = result.bundle.parts.hair!;
  assert.equal(part.id, 'hair-hero-1');
  assert.equal(part.slot, 'hair');
  assert.equal(result.bundle.equipment.hair, 'hair-hero-1');
  assert.equal(result.bundle.palette.slotRamps.hair, 'hair_hero-1');
  const ramp = result.bundle.palette.ramps['hair_hero-1'];
  assert.ok(ramp);
  assert.equal(ramp.length, 3);
  assert.ok(ramp.every((color) => /^#[0-9a-f]{6}$/.test(color)));
  assert.equal(part.raster.default.grid.length, 21);
  assert.ok(part.raster.default.grid.every((row) => row.length === 23));
  assert.ok(part.raster.default.grid.every((row) => /^[1-3]+$/.test(row)));
  assert.deepEqual(part.raster.default.anchor, [11, 16]);
  assert.equal(part.raster.poses, undefined);
  assert.deepEqual(result.parts, [
    { slot: 'hair', partId: 'hair-hero-1', pose: 'default', width: 23, height: 21, anchor: [11, 16], colors: 3 },
  ]);
});

test('a six-tone ramp maps six luma-ordered colors to symbols 1..6', () => {
  const rgba = blank();
  const colors = ['#101010', '#303030', '#505050', '#707070', '#909090', '#b0b0b0'];
  for (let index = 0; index < colors.length; index += 1) {
    const hex = colors[index]!;
    const at = (25 * 64 + 21 + index) * 4;
    rgba[at] = Number.parseInt(hex.slice(1, 3), 16);
    rgba[at + 1] = Number.parseInt(hex.slice(3, 5), 16);
    rgba[at + 2] = Number.parseInt(hex.slice(5, 7), 16);
    rgba[at + 3] = 255;
  }
  const result = convertPngToParts(
    starterBundle(),
    options({ ramp: 6, parts: { hair: encodePng(64, 64, rgba) } }),
  );
  assert.equal(result.ok, true);
  assert.equal(result.bundle!.palette.ramps['hair_hero-1']!.length, 6);
  assert.deepEqual(
    result.bundle!.parts.hair!.raster.default.grid,
    ['123456......', ...Array.from({ length: 10 }, () => '............')],
  );
});

test('downscale majority vote breaks ties by the top-left sample', () => {
  const source = new Uint8Array(128 * 128 * 4);
  const colors = ['#202020', '#808080', '#e0e0e0'];
  for (let index = 0; index < colors.length; index += 1) {
    const hex = colors[index]!;
    const x = 25 + index;
    const y = 25;
    // Top-left and bottom-right foreground; top-right and bottom-left transparent -> 2:2 tie.
    for (const [ox, oy] of [[0, 0], [1, 1]] as const) {
      const at = ((y * 2 + oy) * 128 + (x * 2 + ox)) * 4;
      source[at] = Number.parseInt(hex.slice(1, 3), 16);
      source[at + 1] = Number.parseInt(hex.slice(3, 5), 16);
      source[at + 2] = Number.parseInt(hex.slice(5, 7), 16);
      source[at + 3] = 255;
    }
  }
  const result = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: encodePng(128, 128, source) } }),
  );
  assert.equal(result.ok, true);
  assert.deepEqual(result.parts[0], {
    slot: 'hair', partId: 'hair-hero-1', pose: 'default', width: 8, height: 11, anchor: [7, 10], colors: 3,
  });
  assert.deepEqual(
    result.bundle!.parts.hair!.raster.default.grid,
    ['123.....', ...Array.from({ length: 10 }, () => '........')],
  );
});

test('cape without walk_a/walk_b reports POSE_COVERAGE_REQUIRED', () => {
  const rgba = blank();
  paint(rgba, 64, { ...SLOT_REGIONS.cape }, ['#221133', '#553377', '#9977bb']);
  const result = convertPngToParts(
    starterBundle(),
    options({ parts: { cape: encodePng(64, 64, rgba) } }),
  );
  assert.equal(result.ok, false);
  const diagnostic = single(result, 'POSE_COVERAGE_REQUIRED');
  assert.ok(diagnostic);
  assert.equal(diagnostic.slot, 'cape');
  assert.deepEqual(diagnostic.details, { missing: ['walk_a', 'walk_b'] });
  assert.equal(result.bundle, null);
});

test('weapon with every required pose emits all eight poses without deriving any', () => {
  const required = REQUIRED_LAYER_POSES.weapon;
  const poses = Object.fromEntries(
    required.map((variant) => [variant, fixture(`weapon-${variant}.png`)]),
  );
  const result = convertPngToParts(
    starterBundle(),
    options({
      parts: { weapon: fixture('weapon-default.png') },
      poses: { weapon: poses },
    }),
  );
  assert.equal(result.ok, true);
  assert.deepEqual(result.diagnostics, []);
  assert.equal(result.bundle!.parts.weapon!.id, 'weapon-hero-1');
  const rasterPoses = result.bundle!.parts.weapon!.raster.poses;
  assert.ok(rasterPoses);
  assert.deepEqual(Object.keys(rasterPoses).sort(), [...required].sort());
  assert.equal(result.parts.length, 1 + required.length);
  assert.equal(result.parts[0]!.pose, 'default');
  for (const variant of required) {
    assert.ok(result.parts.some((entry) => entry.pose === variant && entry.slot === 'weapon'));
  }
});

test('weapon with every required pose passes strict validation with an in-grid anchor', () => {
  const required = REQUIRED_LAYER_POSES.weapon;
  const colors = ['#303030', '#909090', '#e0e0e0'];
  const patch = { x0: 44, x1: 48, y0: 24, y1: 28 };
  const poses = Object.fromEntries(
    required.map((variant, index) => [variant, paintedPatch(patch, colors, index)]),
  );
  const result = convertPngToParts(
    starterBundle(),
    options({
      parts: { weapon: paintedPatch(patch, colors) },
      poses: { weapon: poses },
    }),
  );
  const bundle = assertStrictImport(result);
  const part = bundle.parts.weapon!;
  assert.equal(part.raster.default.grid.length, 18);
  assert.ok(part.raster.default.grid.every((row) => row.length === 11));
  assert.deepEqual(part.raster.default.anchor, [0, 17]);
  assert.deepEqual(Object.keys(part.raster.poses ?? {}).sort(), [...required].sort());
});

test('offhand with every required pose passes strict validation with an in-grid anchor', () => {
  const required = REQUIRED_LAYER_POSES.offhand;
  const colors = ['#202020', '#707070', '#c0c0c0'];
  const patch = { x0: 8, x1: 12, y0: 30, y1: 34 };
  const poses = Object.fromEntries(
    required.map((variant, index) => [variant, paintedPatch(patch, colors, index)]),
  );
  const result = convertPngToParts(
    starterBundle(),
    options({
      parts: { offhand: paintedPatch(patch, colors) },
      poses: { offhand: poses },
    }),
  );
  const bundle = assertStrictImport(result);
  const part = bundle.parts.offhand!;
  assert.equal(part.raster.default.grid.length, 12);
  assert.ok(part.raster.default.grid.every((row) => row.length === 19));
  assert.deepEqual(part.raster.default.anchor, [18, 11]);
  assert.deepEqual(Object.keys(part.raster.poses ?? {}).sort(), [...required].sort());
});

test('cape with every required pose passes strict validation with an in-grid anchor', () => {
  const required = REQUIRED_LAYER_POSES.cape;
  const colors = ['#221133', '#553377', '#9977bb'];
  const patch = { x0: 14, x1: 18, y0: 30, y1: 34 };
  const poses = Object.fromEntries(
    required.map((variant, index) => [variant, paintedPatch(patch, colors, index)]),
  );
  const result = convertPngToParts(
    starterBundle(),
    options({
      parts: { cape: paintedPatch(patch, colors) },
      poses: { cape: poses },
    }),
  );
  const bundle = assertStrictImport(result);
  const part = bundle.parts.cape!;
  assert.equal(part.raster.default.grid.length, 9);
  assert.ok(part.raster.default.grid.every((row) => row.length === 19));
  assert.deepEqual(part.raster.default.anchor, [18, 8]);
  assert.deepEqual(Object.keys(part.raster.poses ?? {}).sort(), [...required].sort());
});

test('head in --parts reports SLOT_NOT_ALLOWED and ok === false', () => {
  const result = convertPngToParts(
    starterBundle(),
    options({ parts: { head: fixture('head.png') } }),
  );
  assert.equal(result.ok, false);
  const diagnostic = single(result, 'SLOT_NOT_ALLOWED');
  assert.ok(diagnostic);
  assert.equal(diagnostic.slot, 'head');
  assert.equal(result.bundle, null);
  assert.deepEqual(result.parts, []);
});

test('output bundle keeps base, actionLib, schemaVersion and every body slot byte-equal', () => {
  const base = starterBundle();
  const baseBytes = canonicalStringify(base);
  const result = convertPngToParts(
    base,
    options({
      characterId: 'delta-hero',
      parts: { chest: transparentChest() },
      rampNames: { chest: 'chest_delta' },
    }),
  );
  assert.equal(result.ok, true);
  assert.ok(result.bundle !== null);
  const bundle = result.bundle;
  assert.equal(bundle.id, 'delta-hero');
  assert.equal(bundle.schemaVersion, base.schemaVersion);
  assert.equal(bundle.base, base.base);
  assert.equal(bundle.actionLib, base.actionLib);
  for (const slot of BODY_SLOTS) {
    assert.equal(canonicalStringify(bundle.parts[slot]), canonicalStringify(base.parts[slot]));
  }
  assert.equal(canonicalStringify(bundle.parts.hair), canonicalStringify(base.parts.hair));
  assert.equal(bundle.equipment.hair, base.equipment.hair);
  assert.equal(bundle.equipment.chest, 'chest-delta-hero');
  for (const [name, ramp] of Object.entries(base.palette.ramps)) {
    assert.deepEqual(bundle.palette.ramps[name], ramp);
  }
  assert.ok(bundle.palette.ramps.chest_delta);
  assert.equal(bundle.palette.slotRamps.chest, 'chest_delta');
  assert.equal(canonicalStringify(base), baseBytes);
});

test('two runs return deep-equal results', () => {
  const first = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: fixture('hair-64.png'), chest: transparentChest() } }),
  );
  const second = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: fixture('hair-64.png'), chest: transparentChest() } }),
  );
  assert.deepEqual(second, first);
  assert.equal(canonicalStringify(second.bundle!), canonicalStringify(first.bundle!));
  assert.equal(first.ok, true);
  assert.deepEqual(validateWorkspaceBundle(first.bundle!, { strict: true }), { ok: true, issues: [] });
  assert.deepEqual(EQUIPMENT_SLOTS.slice(0, 2), ['hair', 'helmet']);
});

test('overlapping slot pixels follow step-4 priority across supplied aligned masks', () => {
  const colors = ['#101010', '#808080', '#f0f0f0'];
  const hairRgba = blank();
  paint(hairRgba, 64, { x0: 30, x1: 32, y0: 25, y1: 25 }, colors, 0);
  paint(hairRgba, 64, { x0: 30, x1: 32, y0: 34, y1: 34 }, colors, 1);
  const chestRgba = blank();
  paint(chestRgba, 64, { x0: 30, x1: 32, y0: 34, y1: 34 }, colors, 1);
  paint(chestRgba, 64, { x0: 30, x1: 32, y0: 41, y1: 41 }, colors, 2);
  const result = convertPngToParts(
    starterBundle(),
    options({
      parts: {
        hair: encodePng(64, 64, hairRgba),
        chest: encodePng(64, 64, chestRgba),
      },
    }),
  );
  assert.equal(result.ok, true);
  assert.deepEqual(result.diagnostics, []);
  const hair = result.bundle!.parts.hair!.raster.default;
  assert.equal(hair.grid.length, 11);
  assert.ok(hair.grid.every((row) => row.length === 3));
  assert.ok(/^[0-9]{3}$/.test(hair.grid[0]!), 'hair-exclusive row kept');
  assert.ok(/^[0-9]{3}$/.test(hair.grid[9]!), 'shared row owned by hair');
  assert.equal(hair.grid[10], '...');
  const chest = result.bundle!.parts.chest!.raster.default;
  assert.equal(chest.grid.length, 2);
  assert.ok(chest.grid.every((row) => row.length === 3));
  assert.equal(chest.grid[0], '...');
  assert.ok(/^[0-9]{3}$/.test(chest.grid[1]!), 'chest-exclusive row kept');
  assert.equal(chest.grid.filter((row) => /^[0-9]{3}$/.test(row)).length, 1);
});

test('pose crops exclude pixels owned by a higher-priority slot default', () => {
  const colors = ['#101010', '#808080', '#f0f0f0'];
  const chestRgba = blank();
  paint(chestRgba, 64, { x0: 23, x1: 25, y0: 34, y1: 34 }, colors);
  const capeRgba = blank();
  paint(capeRgba, 64, { x0: 12, x1: 14, y0: 28, y1: 28 }, colors);
  const sharedChestRow = new Uint8Array(capeRgba);
  paint(sharedChestRow, 64, { x0: 23, x1: 25, y0: 34, y1: 34 }, ['#401010', '#a04040', '#f0d0d0']);
  const result = convertPngToParts(
    starterBundle(),
    options({
      parts: {
        chest: encodePng(64, 64, chestRgba),
        cape: encodePng(64, 64, capeRgba),
      },
      poses: {
        cape: {
          walk_a: encodePng(64, 64, sharedChestRow),
          walk_b: encodePng(64, 64, capeRgba),
        },
      },
    }),
  );
  const bundle = assertStrictImport(result);
  const cape = bundle.parts.cape!;
  const expectedGrid = [
    '123' + '.'.repeat(18),
    ...Array.from({ length: 10 }, () => '.'.repeat(21)),
  ];
  assert.deepEqual(cape.raster.default.grid, expectedGrid);
  assert.deepEqual(cape.raster.poses!.walk_b!.grid, expectedGrid);
  assert.deepEqual(cape.raster.poses!.walk_a!.grid, expectedGrid);
  const posePart = result.parts.find((part) => part.slot === 'cape' && part.pose === 'walk_a');
  assert.ok(posePart);
  assert.equal(posePart.width, 21);
  assert.equal(posePart.height, 11);
});

test('a lower-priority slot with only shared pixels reports IMPORT_EMPTY', () => {
  const shared = paintedPatch(
    { x0: 30, x1: 32, y0: 34, y1: 34 },
    ['#101010', '#808080', '#f0f0f0'],
  );
  const result = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: shared, chest: shared } }),
  );
  assert.equal(result.ok, false);
  const empty = single(result, 'IMPORT_EMPTY');
  assert.ok(empty);
  assert.equal(empty.slot, 'chest');
  assert.equal(result.parts.some((part) => part.slot === 'hair'), true);
  assert.equal(result.parts.some((part) => part.slot === 'chest'), false);
  assert.equal(result.bundle, null);
});

test('downscale votes foreground-vs-background first, then the winning foreground color with top-left ties', () => {
  const width = 192;
  const source = new Uint8Array(width * width * 4);
  const colors = ['#101010', '#808080', '#f0f0f0'];
  const setSample = (x: number, y: number, ox: number, oy: number, hex: string | null): void => {
    if (hex === null) return;
    const at = ((y * 3 + oy) * width + (x * 3 + ox)) * 4;
    source[at] = Number.parseInt(hex.slice(1, 3), 16);
    source[at + 1] = Number.parseInt(hex.slice(3, 5), 16);
    source[at + 2] = Number.parseInt(hex.slice(5, 7), 16);
    source[at + 3] = 255;
  };
  for (let ox = 0; ox < 3; ox += 1) {
    for (let oy = 0; oy < 3; oy += 1) {
      setSample(25, 25, ox, oy, colors[0]!);
      setSample(26, 25, ox, oy, colors[1]!);
      setSample(27, 25, ox, oy, colors[2]!);
    }
  }
  // 5 foreground vs 4 background; foreground colors tie 2:2 with the top-left color first.
  const block: Array<Array<string | null>> = [
    [colors[0]!, colors[1]!, null],
    [colors[0]!, colors[1]!, null],
    [colors[2]!, null, null],
  ];
  for (let oy = 0; oy < 3; oy += 1) {
    for (let ox = 0; ox < 3; ox += 1) setSample(28, 25, ox, oy, block[oy]![ox]!);
  }
  const result = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: encodePng(width, width, source) } }),
  );
  assert.equal(result.ok, true);
  assert.deepEqual(result.parts[0], {
    slot: 'hair', partId: 'hair-hero-1', pose: 'default', width: 8, height: 11, anchor: [7, 10], colors: 3,
  });
  assert.deepEqual(
    result.bundle!.parts.hair!.raster.default.grid,
    ['1231....', ...Array.from({ length: 10 }, () => '........')],
  );
});

test('alignment counts full source foreground and reports off-canvas shifted pixels as overflow', () => {
  const colors = ['#101010', '#808080', '#f0f0f0'];
  const cleanRgba = blank();
  paint(cleanRgba, 64, { x0: 25, x1: 27, y0: 25, y1: 25 }, colors);
  const clean = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: encodePng(64, 64, cleanRgba) } }),
  );
  const strayRgba = new Uint8Array(cleanRgba);
  const strayAt = (25 * 64 + 0) * 4;
  strayRgba[strayAt] = 0xf0;
  strayRgba[strayAt + 1] = 0xf0;
  strayRgba[strayAt + 2] = 0xf0;
  strayRgba[strayAt + 3] = 255;
  const strayed = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: encodePng(64, 64, strayRgba) } }),
  );
  assert.equal(strayed.ok, true);
  assert.equal(single(strayed, 'IMPORT_DRIFT'), undefined);
  assert.deepEqual(single(strayed, 'IMPORT_OVERFLOW')?.details, { count: 1 });
  assert.deepEqual(
    strayed.bundle!.parts.hair!.raster.default.grid,
    clean.bundle!.parts.hair!.raster.default.grid,
  );

  const clippedRgba = blank();
  paint(clippedRgba, 64, { x0: 20, x1: 22, y0: 25, y1: 25 }, colors);
  const edgeAt = (25 * 64 + 63) * 4;
  clippedRgba[edgeAt] = 0xf0;
  clippedRgba[edgeAt + 1] = 0xf0;
  clippedRgba[edgeAt + 2] = 0xf0;
  clippedRgba[edgeAt + 3] = 255;
  const clipped = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: encodePng(64, 64, clippedRgba) } }),
  );
  assert.equal(clipped.ok, true);
  assert.deepEqual(single(clipped, 'IMPORT_DRIFT')?.details, { dx: 1, dy: 0 });
  assert.deepEqual(single(clipped, 'IMPORT_OVERFLOW')?.details, { count: 1 });
  assert.deepEqual(
    clipped.bundle!.parts.hair!.raster.default.grid,
    ['123.........', ...Array.from({ length: 10 }, () => '............')],
  );
});

test('pose images pass distinct-luma eligibility and failure reports IMPORT_UNMAPPED with the pose', () => {
  const colors = ['#221133', '#553377', '#9977bb'];
  const patch = { x0: 14, x1: 18, y0: 30, y1: 34 };
  const result = convertPngToParts(
    starterBundle(),
    options({
      parts: { cape: paintedPatch(patch, colors) },
      poses: {
        cape: {
          walk_a: paintedPatch(patch, ['#221133', '#9977bb']),
          walk_b: paintedPatch(patch, colors, 1),
        },
      },
    }),
  );
  assert.equal(result.ok, false);
  const diagnostic = single(result, 'IMPORT_UNMAPPED');
  assert.ok(diagnostic);
  assert.equal(diagnostic.slot, 'cape');
  assert.deepEqual(diagnostic.details, { pose: 'walk_a' });
  assert.equal(result.bundle, null);
  assert.deepEqual(result.parts, []);
});

test('ramp name collisions with another slot ramp are rejected', () => {
  const hair = paintedPatch(
    { x0: 25, x1: 27, y0: 23, y1: 25 },
    ['#101010', '#808080', '#f0f0f0'],
  );
  const chest = paintedPatch(
    { x0: 30, x1: 32, y0: 34, y1: 36 },
    ['#301010', '#a04040', '#f0d0d0'],
  );
  assert.throws(
    () => convertPngToParts(
      starterBundle(),
      options({ parts: { hair, chest }, rampNames: { hair: 'shared', chest: 'shared' } }),
    ),
    (error: unknown) => {
      assert.ok(error instanceof WorkspaceError);
      assert.equal(error.code, 'IMPORT_INPUT_INVALID');
      assert.match(error.message, /collides with imported slot/);
      return true;
    },
  );
  assert.throws(
    () => convertPngToParts(
      starterBundle(),
      options({ parts: { chest }, rampNames: { chest: 'hair' } }),
    ),
    (error: unknown) => {
      assert.ok(error instanceof WorkspaceError);
      assert.equal(error.code, 'IMPORT_INPUT_INVALID');
      assert.match(error.message, /already used by slot "hair"/);
      return true;
    },
  );
});

test('replacing a slot own exclusive ramp is allowed', () => {
  const bundle = starterBundle();
  assert.equal(bundle.palette.slotRamps.hair, 'hair');
  const result = convertPngToParts(
    bundle,
    options({ parts: { hair: fixture('hair-64.png') }, rampNames: { hair: 'hair' } }),
  );
  assert.equal(result.ok, true);
  assert.ok(result.bundle !== null);
  assert.equal(result.bundle.palette.slotRamps.hair, 'hair');
  assert.equal(result.bundle.palette.ramps.hair!.length, 3);
  assert.equal(result.bundle.palette.slotRamps.torso, 'tunic');
});
