import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { compileV2Character } from '@pxs-gen/pixel';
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

function paintedRunPatch(
  region: { x0: number; x1: number; y0: number; y1: number },
  runs: readonly (readonly [string, number])[],
): Uint8Array {
  const rgba = blank();
  const width = region.x1 - region.x0 + 1;
  let index = 0;
  for (const [hex, count] of runs) {
    for (let step = 0; step < count; step += 1) {
      const x = region.x0 + (index % width);
      const y = region.y0 + Math.floor(index / width);
      index += 1;
      const at = (y * 64 + x) * 4;
      rgba[at] = Number.parseInt(hex.slice(1, 3), 16);
      rgba[at + 1] = Number.parseInt(hex.slice(3, 5), 16);
      rgba[at + 2] = Number.parseInt(hex.slice(5, 7), 16);
      rgba[at + 3] = 255;
    }
  }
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

test('character id length accepts 54 characters for the longest arms_gear prefix and rejects 55 up front', () => {
  const colors = ['#101010', '#808080', '#f0f0f0'];
  const image = paintedPatch({ x0: 20, x1: 24, y0: 38, y1: 40 }, colors);
  const poses = Object.fromEntries(REQUIRED_LAYER_POSES.arms.map((variant) => [variant, image]));
  const acceptedId = 'a'.repeat(54);
  const accepted = convertPngToParts(
    starterBundle(),
    options({
      characterId: acceptedId,
      parts: { arms_gear: image },
      poses: { arms_gear: poses },
    }),
  );
  const bundle = assertStrictImport(accepted);
  assert.equal(bundle.id, acceptedId);
  assert.equal(bundle.equipment.arms_gear, `arms_gear-${acceptedId}`);
  assert.equal(bundle.equipment.arms_gear!.length, 64);
  assert.ok(bundle.palette.ramps[`arms_gear_${acceptedId}`]);
  assert.ok(accepted.parts.some((part) => part.slot === 'arms_gear' && part.partId.length === 64));

  assert.throws(
    () => convertPngToParts(
      starterBundle(),
      options({ characterId: 'a'.repeat(55) }),
    ),
    (error: unknown) => {
      assert.ok(error instanceof WorkspaceError);
      assert.equal(error.code, 'IMPORT_INPUT_INVALID');
      assert.match(error.message, /at most 54 characters/);
      assert.match(error.message, /arms_gear-/);
      return true;
    },
  );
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
  for (let row = 0; row < 21; row += 1) {
    const line = part.raster.default.grid[row]!;
    if (row >= 11 && row <= 15) {
      assert.ok(/^[1-3]{8}\.{8}[1-3]{7}$/.test(line), `face window row ${row} is cleared`);
    } else {
      assert.ok(/^[1-3]{23}$/.test(line), `non-face row ${row} keeps every pixel`);
    }
  }
  assert.deepEqual(part.raster.default.anchor, [11, 16]);
  assert.equal(part.raster.poses, undefined);
  assert.deepEqual(result.parts, [
    { slot: 'hair', partId: 'hair-hero-1', pose: 'default', width: 23, height: 21, anchor: [11, 16], colors: 3 },
  ]);
  const kept = convertPngToParts(
    starterBundle(),
    options({ preserveFace: false, parts: { hair: fixture('hair-64.png') } }),
  );
  assert.equal(kept.ok, true);
  for (let row = 0; row < 21; row += 1) {
    const line = kept.bundle!.parts.hair!.raster.default.grid[row]!;
    if (row === 13) {
      assert.match(line, /^[1-3]{8}\.[1-3]{5}\.[1-3]{8}$/, 'protected shoulder joints stay clear');
    } else {
      assert.ok(/^[1-3]{23}$/.test(line), `opt-out row ${row} keeps every non-joint pixel`);
    }
  }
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
  const colors = ['#202020', '#808080', '#e0e0e0', '#202020'];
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
    ['1231....', ...Array.from({ length: 10 }, () => '........')],
  );
});

test('cape without walk_a/walk_b reports POSE_COVERAGE_REQUIRED', () => {
  const rgba = blank();
  paint(rgba, 64, { ...SLOT_REGIONS.cape }, ['#3c1f5a', '#553377', '#9977bb']);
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
  const colors = ['#3c1f5a', '#553377', '#9977bb'];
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

test('overlapping slot pixels give the torso band to chest and keep hair outside it', () => {
  const colors = ['#101010', '#808080', '#f0f0f0'];
  const hairRgba = blank();
  paint(hairRgba, 64, { x0: 30, x1: 33, y0: 25, y1: 25 }, colors, 0);
  paint(hairRgba, 64, { x0: 30, x1: 33, y0: 34, y1: 34 }, colors, 1);
  const chestRgba = blank();
  paint(chestRgba, 64, { x0: 30, x1: 33, y0: 34, y1: 34 }, colors, 1);
  paint(chestRgba, 64, { x0: 30, x1: 33, y0: 41, y1: 41 }, colors, 2);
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
  assert.ok(hair.grid.every((row) => row.length === 4));
  assert.ok(/^[0-9]{4}$/.test(hair.grid[0]!), 'hair-exclusive row kept');
  assert.deepEqual(hair.grid.slice(1), Array.from({ length: 10 }, () => '....'));
  const chest = result.bundle!.parts.chest!.raster.default;
  assert.equal(chest.grid.length, 8);
  assert.ok(chest.grid.every((row) => row.length === 4));
  assert.ok(/^[0-9]{4}$/.test(chest.grid[0]!), 'torso-band row owned by chest');
  assert.ok(/^[0-9]{4}$/.test(chest.grid[7]!), 'chest-exclusive row kept');
  assert.equal(chest.grid.filter((row) => /^[0-9]{4}$/.test(row)).length, 2);
});

test('pose crops exclude pixels owned by a higher-priority slot default', () => {
  const colors = ['#101010', '#808080', '#f0f0f0'];
  const chestRgba = blank();
  paint(chestRgba, 64, { x0: 23, x1: 24, y0: 34, y1: 35 }, colors);
  const capeRgba = blank();
  paint(capeRgba, 64, { x0: 12, x1: 15, y0: 28, y1: 28 }, colors);
  const sharedChestRow = new Uint8Array(capeRgba);
  paint(sharedChestRow, 64, { x0: 23, x1: 24, y0: 34, y1: 35 }, ['#401010', '#a04040', '#f0d0d0']);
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
    '1231' + '.'.repeat(17),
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

test('shared torso-band pixels make the higher-priority chest emit and hair report IMPORT_EMPTY', () => {
  const shared = paintedPatch(
    { x0: 30, x1: 33, y0: 34, y1: 34 },
    ['#101010', '#808080', '#f0f0f0'],
  );
  const result = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: shared, chest: shared } }),
  );
  assert.equal(result.ok, false);
  const empty = single(result, 'IMPORT_EMPTY');
  assert.ok(empty);
  assert.equal(empty.slot, 'hair');
  assert.equal(result.parts.some((part) => part.slot === 'hair'), false);
  assert.equal(result.parts.some((part) => part.slot === 'chest'), true);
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
  paint(cleanRgba, 64, { x0: 25, x1: 28, y0: 25, y1: 25 }, colors);
  const clean = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: encodePng(64, 64, cleanRgba) } }),
  );
  const strayRgba = new Uint8Array(cleanRgba);
  paint(strayRgba, 64, { x0: 0, x1: 1, y0: 25, y1: 26 }, colors);
  const strayed = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: encodePng(64, 64, strayRgba) } }),
  );
  assert.equal(strayed.ok, true);
  assert.equal(single(strayed, 'IMPORT_DRIFT'), undefined);
  assert.deepEqual(single(strayed, 'IMPORT_OVERFLOW')?.details, { count: 4 });
  assert.deepEqual(
    strayed.bundle!.parts.hair!.raster.default.grid,
    clean.bundle!.parts.hair!.raster.default.grid,
  );

  const clippedRgba = blank();
  paint(clippedRgba, 64, { x0: 20, x1: 23, y0: 25, y1: 25 }, colors);
  paint(clippedRgba, 64, { x0: 63, x1: 63, y0: 25, y1: 28 }, colors);
  const clipped = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: encodePng(64, 64, clippedRgba) } }),
  );
  assert.equal(clipped.ok, true);
  assert.deepEqual(single(clipped, 'IMPORT_DRIFT')?.details, { dx: 1, dy: 0 });
  assert.deepEqual(single(clipped, 'IMPORT_OVERFLOW')?.details, { count: 4 });
  assert.deepEqual(
    clipped.bundle!.parts.hair!.raster.default.grid,
    ['1231........', ...Array.from({ length: 10 }, () => '............')],
  );
});

test('subset-tone pose images map onto the default ramp while invalid default ramps report IMPORT_UNMAPPED', () => {
  const colors = ['#3c1f5a', '#553377', '#9977bb'];
  const patch = { x0: 14, x1: 18, y0: 30, y1: 34 };
  const result = convertPngToParts(
    starterBundle(),
    options({
      parts: { cape: paintedPatch(patch, colors) },
      poses: {
        cape: {
          walk_a: paintedPatch(patch, ['#3c1f5a', '#9977bb']),
          walk_b: paintedPatch(patch, colors, 1),
        },
      },
    }),
  );
  const bundle = assertStrictImport(result);
  assert.deepEqual(bundle.palette.ramps['cape_hero-1'], colors);
  const walkA = bundle.parts.cape!.raster.poses!.walk_a!;
  const cells = walkA.grid.join('');
  assert.ok(/^[13.]+$/.test(cells));
  assert.equal([...cells].filter((cell) => cell === '1' || cell === '3').length, 25);
  assert.ok(cells.includes('1') && cells.includes('3'));
  assert.equal(result.parts.some((part) => part.slot === 'cape' && part.pose === 'walk_a'), true);

  const unmapped = convertPngToParts(
    starterBundle(),
    options({
      parts: { cape: paintedPatch(patch, ['#3c1f5a', '#9977bb']) },
      poses: {
        cape: {
          walk_a: paintedPatch(patch, ['#3c1f5a', '#9977bb']),
          walk_b: paintedPatch(patch, colors, 1),
        },
      },
    }),
  );
  assert.equal(unmapped.ok, false);
  const diagnostic = single(unmapped, 'IMPORT_UNMAPPED');
  assert.ok(diagnostic);
  assert.equal(diagnostic.slot, 'cape');
  assert.equal(unmapped.bundle, null);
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

test('SLOT_REGIONS exposes the D30 helmet and hair bounds', () => {
  assert.deepEqual(SLOT_REGIONS.helmet, { x0: 20, y0: 12, x1: 44, y1: 39 });
  assert.deepEqual(SLOT_REGIONS.hair, { x0: 21, y0: 14, x1: 43, y1: 39 });
});

test('torso band gives chest priority over helmet while keeping head priority above it', () => {
  const colors = ['#101010', '#808080', '#f0f0f0'];
  const helmetRgba = blank();
  paint(helmetRgba, 64, { x0: 30, x1: 33, y0: 33, y1: 35 }, colors);
  const chestRgba = blank();
  paint(chestRgba, 64, { x0: 30, x1: 33, y0: 34, y1: 35 }, colors);
  const result = convertPngToParts(
    starterBundle(),
    options({
      parts: { helmet: encodePng(64, 64, helmetRgba), chest: encodePng(64, 64, chestRgba) },
    }),
  );
  const bundle = assertStrictImport(result);
  const helmet = bundle.parts.helmet!.raster.default;
  assert.equal(helmet.grid.length, 3);
  assert.deepEqual(helmet.grid, ['1231', '....', '....']);
  const chest = bundle.parts.chest!.raster.default;
  assert.equal(chest.grid.length, 7);
  assert.equal(chest.grid[0], '1231');
  assert.equal(chest.grid[1], '3123');
  assert.deepEqual(chest.grid.slice(2), Array.from({ length: 5 }, () => '....'));
});

test('helmet keeps priority over hair outside the torso band', () => {
  const colors = ['#101010', '#808080', '#f0f0f0'];
  const shared = paintedPatch({ x0: 22, x1: 25, y0: 30, y1: 31 }, colors);
  const result = convertPngToParts(
    starterBundle(),
    options({ parts: { helmet: shared, hair: shared } }),
  );
  assert.equal(result.ok, false);
  const empty = single(result, 'IMPORT_EMPTY');
  assert.ok(empty);
  assert.equal(empty.slot, 'hair');
  assert.equal(result.parts.some((part) => part.slot === 'helmet'), true);
  assert.equal(result.parts.some((part) => part.slot === 'hair'), false);
});

test('hair clears exactly the inclusive face window x29..36 y30..34 by default', () => {
  const colors = ['#101010', '#808080', '#f0f0f0'];
  const rgba = blank();
  paint(rgba, 64, { x0: 28, x1: 37, y0: 29, y1: 35 }, colors);
  const image = encodePng(64, 64, rgba);
  const cleared = convertPngToParts(starterBundle(), options({ parts: { hair: image } }));
  assert.equal(cleared.ok, true);
  const grid = cleared.bundle!.parts.hair!.raster.default.grid;
  assert.equal(grid.length, 7);
  for (let row = 0; row < 7; row += 1) {
    const y = 29 + row;
    const expected = y >= 30 && y <= 34 ? `[1-3]\\.{8}[1-3]` : `[1-3]{10}`;
    assert.match(grid[row]!, new RegExp(`^${expected}$`));
  }
  const kept = convertPngToParts(
    starterBundle(),
    options({ preserveFace: false, parts: { hair: image } }),
  );
  assert.equal(kept.ok, true);
  for (let row = 0; row < 7; row += 1) {
    const line = kept.bundle!.parts.hair!.raster.default.grid[row]!;
    if (row === 3) {
      assert.match(line, /^[1-3]\.[1-3]{5}\.[1-3]{2}$/, 'protected shoulder joints stay clear');
    } else {
      assert.ok(/^[1-3]{10}$/.test(line), `opt-out row ${row} keeps non-joint pixels`);
    }
  }
});

test('helmet parts emit hidesHair true by default and hidesHair false omits it', () => {
  const colors = ['#101010', '#808080', '#f0f0f0'];
  const helmet = paintedPatch({ x0: 25, x1: 30, y0: 20, y1: 25 }, colors);
  const hidden = convertPngToParts(starterBundle(), options({ parts: { helmet } }));
  const bundle = assertStrictImport(hidden);
  assert.equal(bundle.parts.helmet!.hidesHair, true);
  const shown = convertPngToParts(
    starterBundle(),
    options({ hidesHair: false, parts: { helmet } }),
  );
  const shownBundle = assertStrictImport(shown);
  assert.equal(shownBundle.parts.helmet!.hidesHair, undefined);
  const hiddenFrame = compileV2Character(bundle).frames.idle!.frames[0]!;
  const shownFrame = compileV2Character(shownBundle).frames.idle!.frames[0]!;
  assert.notDeepEqual(hiddenFrame.rgba, shownFrame.rgba);
});

function fitFixture(scale: number): Uint8Array {
  const width = 64 * scale;
  const rgba = new Uint8Array(width * width * 4);
  const colors = ['#802020', '#c04040', '#f08080'];
  const set = (x: number, y: number, hex: string): void => {
    const at = (y * width + x) * 4;
    rgba[at] = Number.parseInt(hex.slice(1, 3), 16);
    rgba[at + 1] = Number.parseInt(hex.slice(3, 5), 16);
    rgba[at + 2] = Number.parseInt(hex.slice(5, 7), 16);
    rgba[at + 3] = 255;
  };
  for (let y = 20; y <= 27; y += 1) {
    for (let x = 30; x <= 34; x += 1) {
      const color = colors[(x - 30) % 3]!;
      for (let oy = 0; oy < scale; oy += 1) {
        for (let ox = 0; ox < scale; ox += 1) set(x * scale + ox, y * scale + oy, color);
      }
    }
  }
  for (let y = 58; y <= 59; y += 1) {
    for (let x = 10; x <= 50; x += 1) {
      for (let oy = 0; oy < scale; oy += 1) {
        for (let ox = 0; ox < scale; ox += 1) set(x * scale + ox, y * scale + oy, '#505050');
      }
    }
  }
  return encodePng(width, width, rgba);
}

test('--fit drops a 1-2 px ground strip and places a 24 px silhouette at x=32 bottom y=49 without drift', () => {
  const image = fitFixture(1);
  const helmet = convertPngToParts(
    starterBundle(),
    options({ fit: true, parts: { helmet: image } }),
  );
  assert.equal(single(helmet, 'IMPORT_DRIFT'), undefined);
  assert.deepEqual(single(helmet, 'IMPORT_OVERFLOW')?.details, { count: 150 });
  assert.ok(helmet.bundle !== null);
  const helmetPart = helmet.parts[0]!;
  assert.deepEqual(helmetPart, {
    slot: 'helmet', partId: 'helmet-hero-1', pose: 'default', width: 15, height: 14, anchor: [7, 9], colors: 3,
  });
  const stripeRow = '111222333111222';
  const helmetGrid = helmet.bundle.parts.helmet!.raster.default.grid;
  for (let row = 0; row < helmetGrid.length; row += 1) {
    const expectedRow = row === 6
      ? `${stripeRow.slice(0, 4)}.${stripeRow.slice(5, 10)}.${stripeRow.slice(11)}`
      : stripeRow;
    assert.equal(helmetGrid[row], expectedRow, `pixel-center stripe row ${row}`);
  }
  const topRow = 35 - helmetPart.anchor[1];
  assert.equal(topRow, 26);

  const legs = convertPngToParts(
    starterBundle(),
    options({
      fit: true,
      parts: { legs_gear: image },
      poses: {
        legs_gear: Object.fromEntries(
          REQUIRED_LAYER_POSES.legs.map((variant) => [variant, image]),
        ),
      },
    }),
  );
  assert.equal(single(legs, 'IMPORT_DRIFT'), undefined);
  assert.equal(legs.ok, true);
  const legsPart = legs.parts.find((part) => part.slot === 'legs_gear' && part.pose === 'default')!;
  assert.deepEqual(legsPart, {
    slot: 'legs_gear', partId: 'legs_gear-hero-1', pose: 'default', width: 15, height: 9, anchor: [7, 4], colors: 3,
  });
  const bottomRow = (50 - 5 - legsPart.anchor[1]) + legsPart.height - 1;
  assert.equal(bottomRow, 49);
  const center = (32 - legsPart.anchor[0]) + (legsPart.width - 1) / 2;
  assert.equal(center, 32);
  assert.equal(bottomRow - topRow + 1, 24);

  const large = convertPngToParts(
    starterBundle(),
    options({ fit: true, parts: { helmet: fitFixture(4) } }),
  );
  assert.deepEqual(large, helmet);
});

test('key-fringe suppression removes a halo within distance 96 of the key before quantization', () => {
  const coreColors = ['#c02020', '#e04040', '#ff7070'];
  const coreRgba = blank();
  paint(coreRgba, 64, { x0: 25, x1: 28, y0: 23, y1: 26 }, coreColors);
  const keyed = blank();
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      const at = (y * 64 + x) * 4;
      keyed[at] = 255;
      keyed[at + 1] = 0;
      keyed[at + 2] = 255;
      keyed[at + 3] = 255;
    }
  }
  for (let y = 22; y <= 27; y += 1) {
    for (let x = 24; x <= 29; x += 1) {
      const at = (y * 64 + x) * 4;
      keyed[at] = 255;
      keyed[at + 1] = 60;
      keyed[at + 2] = 210;
      keyed[at + 3] = 255;
    }
  }
  for (let y = 23; y <= 26; y += 1) {
    for (let x = 25; x <= 28; x += 1) {
      const color = coreColors[((x - 25) + (y - 23) * 2) % 3]!;
      const at = (y * 64 + x) * 4;
      keyed[at] = Number.parseInt(color.slice(1, 3), 16);
      keyed[at + 1] = Number.parseInt(color.slice(3, 5), 16);
      keyed[at + 2] = Number.parseInt(color.slice(5, 7), 16);
    }
  }
  const coreOnly = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: encodePng(64, 64, coreRgba) } }),
  );
  const cleaned = convertPngToParts(
    starterBundle(),
    options({ background: '#ff00ff', parts: { hair: encodePng(64, 64, keyed) } }),
  );
  assert.equal(cleaned.ok, true);
  assert.deepEqual(cleaned, coreOnly);
  assert.deepEqual(coreOnly.bundle!.palette.ramps['hair_hero-1'], coreColors);
  assert.deepEqual(coreOnly.diagnostics, []);
});

test('isolated foreground components under 4 px are removed while a 4 px component survives', () => {
  const colors = ['#101010', '#808080', '#f0f0f0'];
  const cleanRgba = blank();
  paint(cleanRgba, 64, { x0: 25, x1: 26, y0: 25, y1: 26 }, colors);
  const speckled = new Uint8Array(cleanRgba);
  paint(speckled, 64, { x0: 40, x1: 42, y0: 20, y1: 20 }, colors);
  paint(speckled, 64, { x0: 0, x1: 0, y0: 0, y1: 0 }, colors);
  for (const [x, y] of [[25, 22], [26, 23], [27, 24]] as const) {
    const at = (y * 64 + x) * 4;
    speckled[at] = 0xf0;
    speckled[at + 1] = 0xf0;
    speckled[at + 2] = 0xf0;
    speckled[at + 3] = 255;
  }
  const clean = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: encodePng(64, 64, cleanRgba) } }),
  );
  const result = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: encodePng(64, 64, speckled) } }),
  );
  assert.equal(clean.ok, true);
  assert.deepEqual(result, clean);
});

test('red hair excludes dark outline and skin-like outliers from the dominant hue ramp', () => {
  const reds = ['#601840', '#a02060', '#e04080', '#f080b0'];
  const rgba = blank();
  paint(rgba, 64, { x0: 25, x1: 34, y0: 20, y1: 27 }, reds);
  paint(rgba, 64, { x0: 25, x1: 26, y0: 20, y1: 21 }, ['#220908']);
  paint(rgba, 64, { x0: 33, x1: 34, y0: 26, y1: 27 }, ['#ffdbbc']);
  const result = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: encodePng(64, 64, rgba) } }),
  );
  const bundle = assertStrictImport(result);
  const ramp = bundle.palette.ramps['hair_hero-1']!;
  assert.equal(ramp.length, 3);
  assert.equal(ramp.includes('#220908'), false);
  assert.equal(ramp.includes('#ffdbbc'), false);
  assert.deepEqual(ramp, ['#601840', '#a02060', '#f080b0']);
});

test('a dominant red cluster with only two remaining luma tiers reports IMPORT_UNMAPPED', () => {
  const rgba = blank();
  paint(rgba, 64, { x0: 25, x1: 34, y0: 20, y1: 27 }, ['#601840', '#e04080']);
  paint(rgba, 64, { x0: 25, x1: 26, y0: 20, y1: 21 }, ['#220908']);
  paint(rgba, 64, { x0: 33, x1: 34, y0: 26, y1: 27 }, ['#ffdbbc']);
  const result = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: encodePng(64, 64, rgba) } }),
  );
  assert.equal(result.ok, false);
  const diagnostic = single(result, 'IMPORT_UNMAPPED');
  assert.ok(diagnostic);
  assert.equal(diagnostic.slot, 'hair');
  assert.equal(result.bundle, null);
});

test('a predominantly dark slot keeps the dark bucket ramp', () => {
  const darks = ['#0c0a14', '#1a1626', '#282238'];
  const rgba = blank();
  paint(rgba, 64, { x0: 25, x1: 32, y0: 20, y1: 25 }, darks);
  const result = convertPngToParts(
    starterBundle(),
    options({ parts: { hair: encodePng(64, 64, rgba) } }),
  );
  const bundle = assertStrictImport(result);
  assert.deepEqual(bundle.palette.ramps['hair_hero-1'], darks);
});

test('skewed 3-tone weights still select three strictly increasing default tiers', () => {
  const colors = ['#802020', '#c04040', '#f08080'];
  const image = paintedRunPatch(
    { x0: 25, x1: 34, y0: 20, y1: 20 },
    [[colors[0]!, 1], [colors[1]!, 1], [colors[2]!, 8]],
  );
  const result = convertPngToParts(starterBundle(), options({ parts: { hair: image } }));
  const bundle = assertStrictImport(result);
  assert.deepEqual(bundle.palette.ramps['hair_hero-1'], colors);
});

test('skewed 6-tone weights still select six strictly increasing default tiers', () => {
  const colors = ['#101010', '#303030', '#505050', '#707070', '#909090', '#b0b0b0'];
  const image = paintedRunPatch(
    { x0: 21, x1: 41, y0: 20, y1: 22 },
    [[colors[0]!, 1], [colors[1]!, 1], [colors[2]!, 1], [colors[3]!, 1], [colors[4]!, 1], [colors[5]!, 58]],
  );
  const result = convertPngToParts(
    starterBundle(),
    options({ ramp: 6, parts: { hair: image } }),
  );
  const bundle = assertStrictImport(result);
  assert.deepEqual(bundle.palette.ramps['hair_hero-1'], colors);
});

test('skewed 3-tone and 6-tone pose inputs map onto the default ramp', () => {
  const colors3 = ['#802020', '#c04040', '#f08080'];
  const patch = { x0: 12, x1: 16, y0: 30, y1: 34 };
  const default3 = paintedPatch(patch, colors3);
  const skewed3 = paintedRunPatch(patch, [[colors3[0]!, 1], [colors3[1]!, 1], [colors3[2]!, 23]]);
  const result3 = convertPngToParts(
    starterBundle(),
    options({
      parts: { cape: default3 },
      poses: { cape: { walk_a: skewed3, walk_b: default3 } },
    }),
  );
  const bundle3 = assertStrictImport(result3);
  assert.deepEqual(bundle3.palette.ramps['cape_hero-1'], colors3);
  assert.ok(bundle3.parts.cape!.raster.poses!.walk_a);

  const colors6 = ['#101010', '#303030', '#505050', '#707070', '#909090', '#b0b0b0'];
  const default6 = paintedPatch(patch, colors6);
  const skewed6 = paintedRunPatch(patch, [
    [colors6[0]!, 1], [colors6[1]!, 1], [colors6[2]!, 1],
    [colors6[3]!, 1], [colors6[4]!, 1], [colors6[5]!, 20],
  ]);
  const result6 = convertPngToParts(
    starterBundle(),
    options({
      ramp: 6,
      parts: { cape: default6 },
      poses: { cape: { walk_a: skewed6, walk_b: default6 } },
    }),
  );
  const bundle6 = assertStrictImport(result6);
  assert.deepEqual(bundle6.palette.ramps['cape_hero-1'], colors6);
  assert.ok(bundle6.parts.cape!.raster.poses!.walk_a);
});

test('same-sector saturated dark ink is excluded from a bright red ramp', () => {
  const reds = ['#c02020', '#e04040', '#ff7070'];
  const image = paintedRunPatch(
    { x0: 25, x1: 34, y0: 20, y1: 20 },
    [['#220908', 1], [reds[0]!, 3], [reds[1]!, 3], [reds[2]!, 3]],
  );
  const result = convertPngToParts(starterBundle(), options({ parts: { hair: image } }));
  const bundle = assertStrictImport(result);
  const ramp = bundle.palette.ramps['hair_hero-1']!;
  assert.deepEqual(ramp, reds);
  assert.equal(ramp.includes('#220908'), false);
});

test('--fit applies to body slots while outer weapon and cape keep ±2 px alignment', () => {
  const required = REQUIRED_LAYER_POSES.weapon;
  const weaponPoses = Object.fromEntries(
    required.map((variant) => [variant, fixture(`weapon-${variant}.png`)]),
  );
  const weaponInput = {
    parts: { weapon: fixture('weapon-default.png') },
    poses: { weapon: weaponPoses },
  };
  const alignedWeapon = convertPngToParts(starterBundle(), options(weaponInput));
  const fittedWeapon = convertPngToParts(starterBundle(), options({ fit: true, ...weaponInput }));
  assert.equal(fittedWeapon.ok, true);
  assert.deepEqual(fittedWeapon, alignedWeapon);
  assert.equal(fittedWeapon.parts.length, 1 + required.length);
  assert.ok(fittedWeapon.parts.every((part) => part.slot === 'weapon' && part.width > 0 && part.height > 0));

  const colors = ['#3c1f5a', '#553377', '#9977bb'];
  const patch = { x0: 12, x1: 15, y0: 28, y1: 31 };
  const cape = paintedPatch(patch, colors);
  const capeInput = {
    parts: { cape },
    poses: { cape: { walk_a: cape, walk_b: cape } },
  };
  const alignedCape = convertPngToParts(starterBundle(), options(capeInput));
  const fittedCape = convertPngToParts(starterBundle(), options({ fit: true, ...capeInput }));
  assert.equal(fittedCape.ok, true);
  assert.deepEqual(fittedCape.diagnostics, []);
  assert.deepEqual(fittedCape, alignedCape);
  assert.ok(fittedCape.parts.some((part) => part.slot === 'cape' && part.width === 21 && part.height === 11));
});

test('--fit chest import clears all four protected joints and passes strict validation', () => {
  const result = convertPngToParts(
    starterBundle(),
    options({ fit: true, parts: { chest: fitFixture(1) } }),
  );
  assert.equal(result.ok, true);
  assert.equal(single(result, 'IMPORT_DRIFT'), undefined);
  assert.ok(result.bundle !== null);
  assert.deepEqual(validateWorkspaceBundle(result.bundle, { strict: true }), { ok: true, issues: [] });
  assert.deepEqual(result.parts[0], {
    slot: 'chest', partId: 'chest-hero-1', pose: 'default', width: 15, height: 11, anchor: [7, 8], colors: 3,
  });
  const grid = result.bundle.parts.chest!.raster.default.grid;
  assert.equal(grid.length, 11);
  assert.ok(grid.every((row) => row.length === 15));
  assert.equal(grid[0]![4], '.');
  assert.equal(grid[0]![10], '.');
  assert.equal(grid[10]![5], '.');
  assert.equal(grid[10]![9], '.');
  assert.equal(grid.join('').split('.').length - 1, 4);
});

test('protected joints are cleared from default and pose crops after overflow counting', () => {
  const colors = ['#3c1f5a', '#553377', '#9977bb'];
  const patch = { x0: 28, x1: 36, y0: 41, y1: 44 };
  const image = paintedPatch(patch, colors);
  const poses = Object.fromEntries(
    REQUIRED_LAYER_POSES.legs.map((variant) => [variant, image]),
  );
  const result = convertPngToParts(
    starterBundle(),
    options({ parts: { legs_gear: image }, poses: { legs_gear: poses } }),
  );
  assert.equal(result.ok, true);
  assert.deepEqual(result.diagnostics, []);
  assert.ok(result.bundle !== null);
  const defaultGrid = result.bundle.parts.legs_gear!.raster.default.grid;
  assert.equal(defaultGrid.length, 5);
  assert.ok(defaultGrid.every((row) => row.length === 9));
  assert.equal(defaultGrid[1]![2], '.');
  assert.equal(defaultGrid[1]![6], '.');
  assert.deepEqual(defaultGrid[4], '.........');
  for (const variant of REQUIRED_LAYER_POSES.legs) {
    const poseGrid: readonly string[] = result.bundle.parts.legs_gear!.raster.poses![variant]!.grid;
    assert.deepEqual(poseGrid, defaultGrid, `${variant} keeps the same joint holes`);
  }
});

test('--fit pixel-center sampling maps a 2x48 silhouette to width 1 centered at x=32', () => {
  const colors = ['#802020', '#c04040', '#f08080'];
  const rgba = blank();
  for (let y = 10; y <= 57; y += 1) {
    const hex = colors[(y - 10) % 3]!;
    for (let x = 30; x <= 31; x += 1) {
      const at = (y * 64 + x) * 4;
      rgba[at] = Number.parseInt(hex.slice(1, 3), 16);
      rgba[at + 1] = Number.parseInt(hex.slice(3, 5), 16);
      rgba[at + 2] = Number.parseInt(hex.slice(5, 7), 16);
      rgba[at + 3] = 255;
    }
  }
  const result = convertPngToParts(
    starterBundle(),
    options({ fit: true, parts: { helmet: encodePng(64, 64, rgba) } }),
  );
  assert.equal(result.ok, true);
  assert.equal(single(result, 'IMPORT_DRIFT'), undefined);
  assert.ok(result.bundle !== null);
  assert.deepEqual(validateWorkspaceBundle(result.bundle, { strict: true }), { ok: true, issues: [] });
  const bundle = result.bundle;
  const part = result.parts[0]!;
  assert.deepEqual(part, {
    slot: 'helmet', partId: 'helmet-hero-1', pose: 'default', width: 1, height: 14, anchor: [0, 9], colors: 3,
  });
  const grid = bundle.parts.helmet!.raster.default.grid;
  assert.equal(grid.length, 14);
  assert.ok(grid.every((row) => /^[1-3]$/.test(row)));
  assert.deepEqual([...new Set(grid)].sort(), ['1', '2', '3']);
});
