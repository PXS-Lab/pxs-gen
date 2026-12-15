import assert from 'node:assert/strict';
import test from 'node:test';

import type { RGBA } from '@pxs-gen/protocol';

import {
  DEFAULT_CRAFT_THRESHOLDS,
  OUTLINE_MATERIAL,
  CraftError,
  auditBundleCraft,
  auditCraft,
  buildShadeLookup,
  craftFrameFromGrid,
  craftFrameFromRgba,
  craftFramesFromBundle,
  measureFrame,
  type CraftFrame,
} from '../src/index.ts';
import { fixtureBundle } from '../../workspace/test/fixtures.ts';

type Cell = { rgba: RGBA; material: string | null; shade: number | null };

const CLEAR: Cell = { rgba: [0, 0, 0, 0], material: null, shade: null };

function solid(r: number, g: number, b: number, material: string, shade: number): Cell {
  return { rgba: [r, g, b, 255], material, shade };
}

function makeFrame(rows: readonly string[], palette: Readonly<Record<string, Cell>>): CraftFrame {
  const height = rows.length;
  const width = Math.max(...rows.map((row) => row.length));
  const rgba = new Uint8Array(width * height * 4);
  const material = new Array<string | null>(width * height).fill(null);
  const shade = new Array<number | null>(width * height).fill(null);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const cell = palette[rows[y][x] ?? '.'] ?? CLEAR;
      const index = y * width + x;
      rgba[index * 4] = cell.rgba[0];
      rgba[index * 4 + 1] = cell.rgba[1];
      rgba[index * 4 + 2] = cell.rgba[2];
      rgba[index * 4 + 3] = cell.rgba[3];
      material[index] = cell.material;
      shade[index] = cell.shade;
    }
  }
  return { width, height, rgba, material, shade };
}

function solidRows(
  width: number,
  height: number,
  left: number,
  top: number,
  right: number,
  bottom: number,
  cellAt: (x: number, y: number) => string,
): string[] {
  return Array.from({ length: height }, (_, y) => {
    let row = '';
    for (let x = 0; x < width; x += 1) {
      row += x >= left && x < right && y >= top && y < bottom ? cellAt(x, y) : '.';
    }
    return row;
  });
}

const CLOTH = {
  '1': solid(10, 20, 30, 'cloth', 1),
  '2': solid(20, 40, 60, 'cloth', 2),
  '3': solid(30, 60, 90, 'cloth', 3),
  '4': solid(40, 80, 120, 'cloth', 4),
} as const;

const cleanRows = solidRows(16, 16, 2, 2, 14, 14, (x) => (x < 6 ? '1' : x < 10 ? '2' : '3'));
const clean = makeFrame(cleanRows, CLOTH);

const outerRows = solidRows(16, 16, 1, 1, 15, 15, (x) => (x < 4 ? '1' : x < 7 ? '2' : x < 11 ? '3' : '4'));
const outer = makeFrame(outerRows, CLOTH);

const lCornerRows = solidRows(16, 16, 2, 2, 14, 14, (x) => (x < 5 ? '1' : x < 8 ? '2' : x < 11 ? '3' : '4'));
lCornerRows[6] = lCornerRows[6].slice(0, 6) + '4.' + lCornerRows[6].slice(8);
lCornerRows[7] = lCornerRows[7].slice(0, 6) + '.4' + lCornerRows[7].slice(8);
const lCorner = makeFrame(lCornerRows, CLOTH);

const orphanPalette = {
  ...CLOTH,
  a: solid(200, 10, 10, 'u1', 2),
  b: solid(10, 200, 10, 'u2', 2),
  c: solid(10, 10, 200, 'u3', 2),
  d: solid(200, 200, 10, 'u4', 2),
};
const orphanRows = solidRows(16, 16, 2, 2, 14, 14, (x) => (x < 5 ? '1' : x < 8 ? '2' : x < 11 ? '3' : '4'));
for (const [x, y, char] of [[4, 4, 'a'], [8, 4, 'b'], [4, 8, 'c'], [8, 8, 'd']] as const) {
  const row = orphanRows[y].split('');
  row[x] = char;
  orphanRows[y] = row.join('');
}
const orphan = makeFrame(orphanRows, orphanPalette);

const flatRows = solidRows(16, 16, 2, 2, 14, 14, (x) => (x < 10 ? '1' : x < 12 ? '2' : '3'));
const flat = makeFrame(flatRows, CLOTH);

const shadesRows = solidRows(16, 16, 2, 2, 14, 14, (x, y) => ((x + y) % 2 === 0 ? '1' : '2'));
const shades = makeFrame(shadesRows, CLOTH);

const outlineOnly = makeFrame(['oooo', 'oooo', 'oooo', 'oooo'], {
  o: solid(0, 0, 0, OUTLINE_MATERIAL, 0),
});

function pack(rgba: RGBA): number {
  return ((rgba[0] << 24) | (rgba[1] << 16) | (rgba[2] << 8) | rgba[3]) >>> 0;
}

test('measureFrame returns exact metrics for a clean three-shade silhouette', () => {
  assert.deepEqual(measureFrame(clean), {
    outer2pxCount: 0,
    outer2pxPct: 0,
    lCornerDoubles: 0,
    orphanColorCount: 0,
    orphanColorPct: 0,
    flatBlobArea: 48,
    flatBlobPct: 33.33,
    opaqueCount: 144,
    materialCount: 144,
    primaries: ['cloth'],
    shadesByPrimary: { cloth: [1, 2, 3] },
    minShadesPerPrimary: 3,
  });
});

test('a clean frame passes every per-frame gate and skips the sequence gate', () => {
  const audit = auditCraft([clean]);
  assert.equal(audit.schema, 'pxs-gen/craft-audit/1');
  assert.equal(audit.passed, true);
  assert.deepEqual(audit.frames[0].gates, {
    outer2px: 'pass',
    lCorner: 'pass',
    orphanColor: 'pass',
    flatBlob: 'pass',
    shadesPerPrimary: 'pass',
    nonStaticFrameDelta: 'skipped',
  });
  assert.deepEqual(audit.sequence, { frameCount: 1, deltas: [], nonStaticFrameDelta: null, gate: 'skipped' });
  assert.deepEqual(audit.worst, {
    outer2pxPct: 0,
    lCornerDoubles: 0,
    orphanColorPct: 0,
    flatBlobPct: 33.33,
    minShadesPerPrimary: 3,
  });
  assert.deepEqual(audit.failures, []);
  assert.deepEqual(audit.thresholds, DEFAULT_CRAFT_THRESHOLDS);
});

test('outer 2px ring gate fails only the border metric', () => {
  const metrics = measureFrame(outer);
  assert.equal(metrics.outer2pxCount, 52);
  assert.equal(metrics.outer2pxPct, 26.53);
  assert.equal(metrics.flatBlobPct, 28.57);
  const audit = auditCraft([outer]);
  assert.equal(audit.passed, false);
  assert.equal(audit.failures.length, 1);
  assert.deepEqual(audit.failures[0], {
    code: 'CRAFT_OUTER_2PX',
    gate: 'outer2px',
    frameIndex: 0,
    metric: 'outer2pxPct',
    value: 26.53,
    threshold: 5,
    operator: '<=',
    message: 'outer2pxPct 26.53 exceeds max 5',
  });
});

test('a diagonal-only 2x2 window trips the L-corner gate', () => {
  const metrics = measureFrame(lCorner);
  assert.equal(metrics.lCornerDoubles, 1);
  const audit = auditCraft([lCorner]);
  assert.equal(audit.passed, false);
  assert.equal(audit.failures.length, 1);
  assert.equal(audit.failures[0].code, 'CRAFT_L_CORNER');
  assert.equal(audit.failures[0].metric, 'lCornerDoubles');
  assert.equal(audit.failures[0].value, 1);
});

test('isolated material pixels trip the orphan-colour gate', () => {
  const metrics = measureFrame(orphan);
  assert.equal(metrics.orphanColorCount, 4);
  assert.equal(metrics.orphanColorPct, 2.78);
  const audit = auditCraft([orphan]);
  assert.equal(audit.passed, false);
  assert.equal(audit.failures.length, 1);
  assert.equal(audit.failures[0].code, 'CRAFT_ORPHAN_COLOR');
  assert.equal(audit.failures[0].metric, 'orphanColorPct');
  assert.equal(audit.failures[0].value, 2.78);
});

test('a dominant single-RGBA blob trips the flat-blob gate', () => {
  const metrics = measureFrame(flat);
  assert.equal(metrics.flatBlobArea, 96);
  assert.equal(metrics.flatBlobPct, 66.67);
  const audit = auditCraft([flat]);
  assert.equal(audit.passed, false);
  assert.equal(audit.failures.length, 1);
  assert.equal(audit.failures[0].code, 'CRAFT_FLAT_BLOB');
  assert.equal(audit.failures[0].metric, 'flatBlobPct');
  assert.equal(audit.failures[0].value, 66.67);
});

test('two shades on the primary material trip the shades gate', () => {
  const metrics = measureFrame(shades);
  assert.equal(metrics.minShadesPerPrimary, 2);
  assert.deepEqual(metrics.shadesByPrimary, { cloth: [1, 2] });
  const audit = auditCraft([shades]);
  assert.equal(audit.passed, false);
  assert.equal(audit.failures.length, 1);
  assert.equal(audit.failures[0].code, 'CRAFT_SHADES_PRIMARY');
  assert.equal(audit.failures[0].metric, 'minShadesPerPrimary');
  assert.equal(audit.failures[0].value, 2);
  assert.equal(audit.failures[0].threshold, 3);
  assert.equal(audit.failures[0].operator, '>=');
});

test('identical consecutive frames fail the non-static sequence gate', () => {
  const audit = auditCraft([clean, clean]);
  assert.equal(audit.sequence.nonStaticFrameDelta, false);
  assert.equal(audit.sequence.gate, 'fail');
  assert.deepEqual(audit.sequence.deltas, [0]);
  assert.equal(audit.passed, false);
  assert.equal(audit.failures.length, 1);
  assert.equal(audit.failures[0].code, 'CRAFT_STATIC_FRAMES');
  assert.equal(audit.failures[0].frameIndex, null);
  assert.equal(audit.failures[0].operator, '==');
});

test('a changed frame pair passes the non-static sequence gate', () => {
  const changedRows = cleanRows.map((row) => row);
  changedRows[3] = `${changedRows[3].slice(0, 3)}2${changedRows[3].slice(4)}`;
  const changed = makeFrame(changedRows, CLOTH);
  const audit = auditCraft([clean, changed]);
  assert.equal(audit.sequence.nonStaticFrameDelta, true);
  assert.equal(audit.sequence.gate, 'pass');
  assert.deepEqual(audit.sequence.deltas, [1]);
  assert.equal(audit.passed, true);
});

test('zero material denominators report 100 percent and zero shades', () => {
  const metrics = measureFrame(outlineOnly);
  assert.equal(metrics.opaqueCount, 16);
  assert.equal(metrics.materialCount, 0);
  assert.equal(metrics.orphanColorPct, 100);
  assert.equal(metrics.flatBlobPct, 100);
  assert.equal(metrics.minShadesPerPrimary, 0);
  assert.deepEqual(metrics.primaries, []);
  assert.deepEqual(metrics.shadesByPrimary, {});
});

test('invalid and empty frames are refused with stable craft codes', () => {
  const empty = makeFrame(['....', '....', '....', '....'], {});
  assert.throws(() => measureFrame(empty), (error: unknown) => error instanceof CraftError && error.code === 'CRAFT_FRAME_EMPTY');

  const missingMaterial = { ...clean, material: [...clean.material] };
  missingMaterial.material[2 * 16 + 2] = null;
  assert.throws(() => measureFrame(missingMaterial), (error: unknown) => error instanceof CraftError && error.code === 'CRAFT_INPUT_INVALID');

  const badShade = { ...clean, shade: [...clean.shade] };
  badShade.shade[2 * 16 + 2] = 6;
  assert.throws(() => measureFrame(badShade), (error: unknown) => error instanceof CraftError && error.code === 'CRAFT_INPUT_INVALID');

  const transparentWithMaterial = makeFrame(['.'], { '.': { rgba: [0, 0, 0, 0], material: 'cloth', shade: 2 } });
  assert.throws(() => measureFrame(transparentWithMaterial), (error: unknown) => error instanceof CraftError && error.code === 'CRAFT_INPUT_INVALID');

  const badLength: CraftFrame = { ...clean, rgba: new Uint8Array(4) };
  assert.throws(() => measureFrame(badLength), (error: unknown) => error instanceof CraftError && error.code === 'CRAFT_INPUT_INVALID');

  assert.throws(() => auditCraft([]), (error: unknown) => error instanceof CraftError && error.code === 'CRAFT_INPUT_INVALID');
  assert.throws(() => auditCraft([clean, { ...clean, width: 8, height: 8, rgba: new Uint8Array(8 * 8 * 4) }]), (error: unknown) => error instanceof CraftError && error.code === 'CRAFT_INPUT_INVALID');
});

test('bundle adapters resolve shades and audit compiled frames', () => {
  const bundle = fixtureBundle();
  const lookup = buildShadeLookup(bundle);
  assert.deepEqual(lookup.get(pack([128, 128, 128, 255])), { material: 'armor', shade: 2 });
  assert.deepEqual(lookup.get(pack([20, 20, 20, 255])), { material: OUTLINE_MATERIAL, shade: 0 });

  const actions = craftFramesFromBundle(bundle);
  assert.equal(actions.length, 1);
  assert.equal(actions[0].actionId, 'idle');
  assert.equal(actions[0].frames.length, 2);
  assert.ok(actions[0].frames[0].material.includes('armor'));

  const audit = auditBundleCraft(bundle);
  assert.equal(audit.schema, 'pxs-gen/craft-bundle-audit/1');
  assert.ok(audit.actions.idle);
  assert.equal(audit.actions.idle.frames.length, 2);
});

test('rgba and grid adapters map colours to materials', () => {
  const frame = craftFrameFromRgba(2, 1, new Uint8Array([255, 0, 0, 255, 0, 0, 0, 0]));
  assert.deepEqual([...frame.material], ['__color_ff0000', null]);
  assert.deepEqual([...frame.shade], [0, null]);

  const lookup = buildShadeLookup(fixtureBundle());
  const gridFrame = craftFrameFromGrid(['A'], { A: { kind: 'color', slot: 'armor' } }, lookup);
  assert.equal(gridFrame.material[0], 'armor');
  assert.equal(gridFrame.shade[0], 2);

  assert.throws(
    () => craftFrameFromGrid(['Z'], { Z: { kind: 'color', slot: 'armor', rgba: [1, 2, 3, 255] } }, lookup),
    (error: unknown) => error instanceof CraftError && error.code === 'CRAFT_LUT_MISS',
  );
});

test('grid raw ink resolves against the bundle ink while explicit rgba ink stays unchanged', () => {
  const bundle = fixtureBundle();
  const customInk: RGBA = [12, 34, 56, 255];
  bundle.palette.extensions = { 'pxs.shading2d': { ink: customInk } };
  const lookup = buildShadeLookup(bundle);

  const rawInk = craftFrameFromGrid(['K'], { K: { kind: 'ink' } }, lookup);
  assert.deepEqual([...rawInk.rgba], customInk);
  assert.deepEqual([...rawInk.material], [OUTLINE_MATERIAL]);
  assert.deepEqual([...rawInk.shade], [0]);
  assert.equal(auditCraft([rawInk]).frames.length, 1);

  const explicitInk: RGBA = [1, 2, 3, 255];
  const explicitLookup = new Map(lookup);
  explicitLookup.set(pack(explicitInk), { material: OUTLINE_MATERIAL, shade: 0 });
  const explicit = craftFrameFromGrid(['E'], { E: { kind: 'ink', rgba: explicitInk } }, explicitLookup);
  assert.deepEqual([...explicit.rgba], explicitInk);
});
