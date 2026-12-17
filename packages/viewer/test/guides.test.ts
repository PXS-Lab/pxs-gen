import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  ACTION_LIB_VERSION,
  BASE_ID,
  PRESET_ACTION_IDS,
  type ActionExtension,
  type PoseRaster,
  type V2Bundle,
} from '@pxs-gen/protocol';
import { compileV2Bundle } from '@pxs-gen/pixel';

import {
  buildDiagnosticsModel,
  buildGuideGeometry,
  buildGuideModel,
  buildOverflowModel,
} from '../assets/guides.js';

const CLOTH = ['#112233', '#445566', '#778899'];

interface MutablePart {
  id: string;
  slot: string;
  raster: { default: PoseRaster };
}

interface MutableBundle {
  schemaVersion: string;
  id: string;
  base: string;
  actionLib: string;
  palette: {
    ramps: Record<string, string[]>;
    slotRamps: Record<string, string>;
    outline: string;
    ink: string;
  };
  parts: Record<string, MutablePart>;
  equipment: Record<string, string>;
  actionExtensions: ActionExtension[];
}

function baseBundle(edit: (bundle: MutableBundle) => void = () => {}): V2Bundle {
  const bundle: MutableBundle = {
    schemaVersion: 'pxs-gen/2.0',
    id: 'hero',
    base: BASE_ID,
    actionLib: ACTION_LIB_VERSION,
    palette: {
      ramps: { cloth: [...CLOTH] },
      slotRamps: {},
      outline: 'classic_ink',
      ink: '#000000',
    },
    parts: {},
    equipment: {},
    actionExtensions: [],
  };
  edit(bundle);
  return bundle as unknown as V2Bundle;
}

function addPart(bundle: MutableBundle, slot: string, id: string, raster: PoseRaster): void {
  bundle.parts[slot] = { id, slot, raster: { default: raster } };
  bundle.palette.slotRamps[slot] = 'cloth';
}

function extension(id: string): ActionExtension {
  return {
    schemaVersion: 'pxs-action-ext/2.0',
    id,
    name: `Extension ${id}`,
    loop: false,
    frames: [{ pose: 'default', durationMs: 100 }],
  };
}

function overflowCharacter() {
  const bundle = baseBundle((value) => {
    const row = new Array<string>(27).fill('.');
    row[26] = '1';
    addPart(value, 'weapon', 'blade', { grid: [row.join('')], anchor: [0, 0] });
    value.equipment.weapon = 'blade';
  });
  return compileV2Bundle(bundle).character;
}

test('buildGuideModel and buildGuideGeometry keep exact 64x64 grid and [16,18] 32x32 guide', () => {
  assert.deepEqual(buildGuideModel(), {
    gridSize: 64,
    strongEvery: 8,
    bodyGuide: { x: 16, y: 18, size: 32 },
  });
  const geometry = buildGuideGeometry();
  assert.deepEqual(geometry.frame, { x: 0, y: 0, width: 64, height: 64 });
  assert.equal(geometry.grid.vertical.length, 64);
  assert.equal(geometry.grid.horizontal.length, 64);
  for (let index = 0; index < 64; index += 1) {
    const vertical = geometry.grid.vertical[index]!;
    const horizontal = geometry.grid.horizontal[index]!;
    assert.equal(vertical.position, index);
    assert.equal(horizontal.position, index);
    assert.equal(vertical.strong, index % 8 === 0);
    assert.equal(horizontal.strong, index % 8 === 0);
  }
  assert.equal(geometry.grid.vertical.filter((line) => line.strong).length, 8);
  assert.equal(geometry.grid.horizontal.filter((line) => line.strong).length, 8);
  assert.deepEqual(geometry.bodyGuide, { x: 16, y: 18, width: 32, height: 32 });
  assert.equal('scale' in geometry, false);
});

test('overflow model outlines out-of-canvas cells with a persistent badge and diagnostics rows', () => {
  const clean = compileV2Bundle(baseBundle()).character;
  const cleanModel = buildOverflowModel(clean);
  assert.deepEqual(cleanModel.frame, { x: 0, y: 0, width: 64, height: 64 });
  assert.equal(cleanModel.overflow, false);
  assert.deepEqual(cleanModel.cells, []);
  assert.deepEqual(cleanModel.outline, []);
  assert.equal(cleanModel.badge, null);
  assert.deepEqual(cleanModel.rows, []);

  const character = overflowCharacter();
  const overflowDiagnostics = character.diagnostics.filter((entry) => entry.code === 'EDGE_OVERFLOW');
  assert.ok(overflowDiagnostics.length > 0, 'expected overflow diagnostics in seed');
  const model = buildOverflowModel(character);
  assert.equal(model.overflow, true);
  assert.equal(model.cells.length, overflowDiagnostics.length);
  assert.equal(model.outline.length, model.cells.length);
  assert.deepEqual(model.frame, { x: 0, y: 0, width: 64, height: 64 });
  assert.equal(model.outline.every((rect) => rect.width === 1 && rect.height === 1), true);
  for (const cell of model.cells) {
    assert.equal(cell.x < 0 || cell.x >= 64 || cell.y < 0 || cell.y >= 64, true);
    const rect = model.outline.find((entry) => entry.x === cell.x && entry.y === cell.y);
    assert.ok(rect, 'each out-of-canvas cell has an exact raw outline rect');
  }
  assert.ok(model.badge);
  assert.equal(model.badge.visible, true);
  assert.equal(model.badge.persistent, true);
  assert.equal(model.badge.count, model.cells.length);
  assert.match(model.badge.text, new RegExp(String(model.cells.length)));
  assert.equal(model.rows.length, overflowDiagnostics.length);
  for (const row of model.rows) {
    assert.equal(row.code, 'EDGE_OVERFLOW');
    assert.equal(typeof row.actionId, 'string');
    assert.equal(typeof row.frameIndex, 'number');
    assert.match(row.path, /^\//);
  }

  const sample = overflowDiagnostics[0]!;
  const filtered = buildOverflowModel(character, {
    actionId: sample.actionId,
    frameIndex: sample.frameIndex,
  });
  assert.ok(filtered.cells.length > 0);
  const empty = buildOverflowModel(character, {
    actionId: '__missing_action__',
    frameIndex: 0,
  });
  assert.equal(empty.overflow, false);
  assert.equal(empty.badge, null);
});

test('diagnostics model exposes code, action, frame, JSON Pointer and pose coverage per action', () => {
  const cleanBundle = baseBundle((value) => {
    value.actionExtensions = [extension('zeta_ext'), extension('alpha_ext')];
  });
  const clean = compileV2Bundle(cleanBundle).character;
  const cleanModel = buildDiagnosticsModel(clean);
  assert.equal(cleanModel.hasError, false);
  assert.equal(cleanModel.errorBanner, null);
  assert.deepEqual(
    cleanModel.poseCoverage.map((entry) => entry.actionId),
    [...PRESET_ACTION_IDS, 'alpha_ext', 'zeta_ext'],
  );
  for (const entry of cleanModel.poseCoverage) {
    assert.deepEqual(entry.coverage, clean.poseCoverage[entry.actionId] ?? []);
  }
  for (const row of cleanModel.rows) {
    assert.equal(typeof row.code, 'string');
    assert.equal(typeof row.actionId, 'string');
    assert.equal(typeof row.frameIndex, 'number');
    assert.match(row.path, /^\//);
  }
  const cleanFrameModel = buildDiagnosticsModel(clean, { actionId: 'idle', frameIndex: 0 });
  assert.equal(cleanFrameModel.errorBanner, null);

  const overflow = overflowCharacter();
  const overflowModel = buildDiagnosticsModel(overflow);
  assert.equal(overflowModel.hasError, true);
  assert.ok(overflowModel.errorBanner);
  assert.equal(overflowModel.errorBanner.role, 'alert');
  assert.ok(overflowModel.poseCoverage.length > 0);
  const overflowRow = overflowModel.rows.find((row) => row.code === 'EDGE_OVERFLOW');
  assert.ok(overflowRow);
  assert.match(overflowRow.path, /^\//);
  const frameModel = buildDiagnosticsModel(overflow, {
    actionId: overflowRow.actionId,
    frameIndex: overflowRow.frameIndex,
  });
  assert.equal(frameModel.hasError, true);
  assert.ok(frameModel.errorBanner);
  assert.ok(frameModel.rows.some((row) =>
    row.code === 'EDGE_OVERFLOW' && row.actionId === overflowRow.actionId
    && row.frameIndex === overflowRow.frameIndex));
});

test('guides stay DOM-free and app wires guide, overflow, diagnostics and pose coverage presentation', async () => {
  const [guidesSource, appSource] = await Promise.all([
    readFile(new URL('../assets/guides.js', import.meta.url), 'utf8'),
    readFile(new URL('../assets/app.js', import.meta.url), 'utf8'),
  ]);
  for (const source of [guidesSource, appSource]) {
    assert.doesNotMatch(source, /\bfrom\s+['"]node:|\brequire\(|\bimport\s*\(\s*['"]node:/);
    assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|WebSocket|EventSource|\/api\//);
    assert.doesNotMatch(source, /sessionStorage|localStorage|Authorization/);
    assert.doesNotMatch(source, /\b(putImageData|createImageData|getImageData|fillRect)\b/);
  }
  assert.doesNotMatch(guidesSource, /\b(document|window)\b/);
  assert.match(appSource, /\bbuildGuideGeometry\(/);
  assert.match(appSource, /\bbuildOverflowModel\(/);
  assert.match(appSource, /\bbuildDiagnosticsModel\(/);
  assert.match(appSource, /JSON Pointer/);
  assert.match(appSource, /Pose coverage/);
  assert.match(appSource, /poseCoverage/);
  assert.match(appSource, /overflow-badge/);
  assert.match(appSource, /guide-body/);
});
