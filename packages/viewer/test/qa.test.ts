import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ACTION_LIB_VERSION,
  BASE_ID,
  PRESET_ACTION_IDS,
  type ActionExtension,
  type ActionFrame,
  type PoseRaster,
  type V2Bundle,
} from '@pxs-gen/protocol';
import { compileV2Bundle } from '@pxs-gen/pixel';

import { createDeck, type DeckState } from '../assets/deck.js';
import { buildQaReport, runAutoCycle } from '../assets/qa.js';

const CLOTH: [string, string, string] = ['#112233', '#445566', '#778899'];

interface QaDiagnostic {
  code: string;
  severity: string;
  actionId: string;
  frameIndex: number;
  path: string;
}

interface QaActionRow {
  id: string;
  frameCount: number;
  checkedFrames: number;
  broken: boolean;
  diagnostics: QaDiagnostic[];
}

interface QaReport {
  ok: boolean;
  actions: QaActionRow[];
  poseCoverage: Record<string, Array<{ requested: string; resolved: string; source: string }>>;
  checkedFrames: number;
}

type MutablePart = {
  id: string;
  slot: string;
  raster: { default: PoseRaster };
  attackOnly?: boolean;
};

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

function extension(
  id: string,
  overrides: Partial<ActionExtension> = {},
): ActionExtension {
  return {
    schemaVersion: 'pxs-action-ext/2.0',
    id,
    name: `Extension ${id}`,
    loop: false,
    frames: [{ durationMs: 100, layers: {} }],
    ...overrides,
  };
}

function addPart(bundle: MutableBundle, slot: string, id: string, raster: PoseRaster): void {
  bundle.parts[slot] = { id, slot, raster: { default: raster } };
  bundle.palette.slotRamps[slot] = 'cloth';
}

test('buildQaReport returns ordered action rows, diagnostics and pose coverage for a clean character', () => {
  const bundle = baseBundle((value) => {
    value.actionExtensions = [extension('zeta_ext'), extension('alpha_ext')];
  });
  const { character } = compileV2Bundle(bundle);
  const report: QaReport = buildQaReport(character);

  assert.equal(report.ok, true);
  assert.equal(report.checkedFrames, 0);
  assert.deepEqual(report.poseCoverage, character.poseCoverage);
  assert.deepEqual(
    report.actions.map((row) => row.id),
    [...PRESET_ACTION_IDS, 'alpha_ext', 'zeta_ext'],
  );
  assert.equal(report.actions.length, 30);
  for (const row of report.actions) {
    const frames = character.frames[row.id]!.frames;
    assert.equal(row.frameCount, frames.length);
    assert.equal(row.checkedFrames, 0);
    assert.equal(row.broken, false);
    assert.equal(row.diagnostics.some((entry) => entry.severity === 'error'), false);
  }
});

test('runAutoCycle visits every action and frame from zero and completes the clean report', () => {
  const bundle = baseBundle((value) => {
    value.actionExtensions = [
      extension('zeta_ext'),
      extension('alpha_ext', {
        frames: [
          { durationMs: 90, layers: {} },
          { durationMs: 90, layers: {} },
        ],
      }),
    ];
  });
  const visited: string[] = [];
  const deck = createDeck(bundle, {
    onFrame: (sample: { actionId: string; frameIndex: number }) => {
      visited.push(`${sample.actionId}:${sample.frameIndex}`);
    },
  });
  const report: QaReport = buildQaReport(deck.character);

  runAutoCycle(deck.state, report);

  const expected = report.actions.flatMap((row) =>
    Array.from({ length: row.frameCount }, (_, frameIndex) => `${row.id}:${frameIndex}`));
  assert.deepEqual(visited, expected);
  assert.equal(report.checkedFrames, expected.length);
  assert.equal(report.ok, true);
  assert.equal(report.actions.every((row) => !row.broken), true);
  assert.equal(
    report.actions.every((row) => row.checkedFrames === row.frameCount),
    true,
  );
});

test('missing-pose seed is reported as warning diagnostics with fallback pose coverage', () => {
  const bundle = baseBundle((value) => {
    addPart(value, 'cape', 'cape-default', { grid: ['1'], anchor: [0, 0] });
    value.equipment.cape = 'cape-default';
    value.actionExtensions = [
      extension('thrust_ext', {
        frames: [{ durationMs: 100, layers: { cape: { variant: 'thrust' } } }],
      }),
    ];
  });
  const { character } = compileV2Bundle(bundle);
  const report: QaReport = buildQaReport(character);
  const row = report.actions.find((entry) => entry.id === 'thrust_ext');
  assert.ok(row, 'extension row exists');
  const warning = row.diagnostics.find((entry) =>
    entry.code === 'POSE_MISSING' && entry.frameIndex === 0);
  assert.ok(warning, 'missing pose warning is recorded for frame 0');
  assert.equal(warning.severity, 'warning');
  assert.equal(report.poseCoverage.thrust_ext?.some((entry) =>
    entry.requested === 'thrust' && entry.resolved === 'default' && entry.source === 'part'), true);
  assert.equal(row.broken, false);
  assert.equal(report.ok, true);
});

test('overflow and detached body seeds are detected as error diagnostics', () => {
  const overflowBundle = baseBundle((value) => {
    const row = new Array<string>(27).fill('.');
    row[26] = '1';
    addPart(value, 'weapon', 'blade', { grid: [row.join('')], anchor: [0, 0] });
    value.equipment.weapon = 'blade';
  });
  const overflowReport: QaReport = buildQaReport(compileV2Bundle(overflowBundle).character);
  assert.equal(overflowReport.ok, false);
  const overflowRow = overflowReport.actions.find((row) =>
    row.diagnostics.some((entry) => entry.code === 'EDGE_OVERFLOW' && entry.severity === 'error'));
  assert.ok(overflowRow, 'overflow row is recorded');
  assert.equal(overflowRow.broken, true);
  assert.equal(overflowRow.checkedFrames, 0);

  const detachedBundle = baseBundle((value) => {
    addPart(value, 'head', 'tiny-head', { grid: ['1'], anchor: [0, 0] });
    value.actionExtensions = [extension('detached_ext')];
  });
  const detachedReport: QaReport = buildQaReport(compileV2Bundle(detachedBundle).character);
  const detachedRow = detachedReport.actions.find((row) => row.id === 'detached_ext');
  assert.ok(detachedRow);
  assert.equal(
    detachedRow.diagnostics.some((entry) =>
      entry.code === 'DETACHED_LIMB' && entry.severity === 'error' && entry.frameIndex === 0),
    true,
  );
  assert.equal(detachedRow.broken, true);
  assert.equal(detachedReport.ok, false);
});

test('auto-cycle stops an error row at first error and leaves remaining frames unchecked', () => {
  const frames: ActionFrame[] = [
    { durationMs: 100, layers: { weapon: { dx: 0, variant: 'strike' } } },
    { durationMs: 100, layers: { weapon: { dx: 1, variant: 'strike' } } },
    { durationMs: 100, layers: { weapon: { dx: 0, variant: 'strike' } } },
  ];
  const bundle = baseBundle((value) => {
    const row = new Array<string>(26).fill('.');
    row[25] = '1';
    addPart(value, 'weapon', 'edge_blade', { grid: [row.join('')], anchor: [0, 0] });
    value.parts.weapon!.attackOnly = true;
    value.equipment.weapon = 'edge_blade';
    value.actionExtensions = [extension('edge_ext', { frames })];
  });
  const visited: string[] = [];
  const deck = createDeck(bundle, {
    onFrame: (sample: { actionId: string; frameIndex: number }) => {
      visited.push(`${sample.actionId}:${sample.frameIndex}`);
    },
  });
  const report: QaReport = buildQaReport(deck.character);
  const row = report.actions.find((entry) => entry.id === 'edge_ext');
  assert.ok(row);
  assert.equal(row.frameCount, 3);
  assert.equal(row.diagnostics.some((entry) =>
    entry.code === 'EDGE_OVERFLOW' && entry.severity === 'error' && entry.frameIndex === 1), true);

  runAutoCycle(deck.state, report);

  const after = report.actions.find((entry) => entry.id === 'edge_ext');
  assert.ok(after, 'broken row is retained');
  assert.equal(after.broken, true);
  assert.equal(after.checkedFrames, 1);
  assert.equal(after.frameCount - after.checkedFrames, 2);
  assert.deepEqual(
    visited.filter((entry) => entry.startsWith('edge_ext:')),
    ['edge_ext:0'],
  );
  assert.equal(report.checkedFrames, report.actions.reduce((sum, entry) => sum + entry.checkedFrames, 0));
  assert.equal(report.checkedFrames < report.actions.reduce((sum, entry) => sum + entry.frameCount, 0), true);
  assert.equal(report.ok, false);
  const idle = report.actions.find((entry) => entry.id === 'idle');
  assert.ok(idle);
  assert.equal(idle.checkedFrames, idle.frameCount);
  assert.equal(idle.broken, false);
});

test('documented state-based auto-cycle works on a frozen DeckState with readonly id arrays', () => {
  const bundle = baseBundle((value) => {
    value.actionExtensions = [
      extension('state_ext', {
        frames: [
          { durationMs: 80, layers: {} },
          { durationMs: 80, layers: {} },
        ],
      }),
    ];
  });
  const deck = createDeck(bundle);
  const state: DeckState = deck.state;
  assert.equal(Object.isFrozen(state.presetIds), true);
  assert.equal(Object.isFrozen(state.extensionIds), true);
  const readonlyCheck = (value: DeckState): void => {
    // @ts-expect-error frozen preset ids reject element mutation
    value.presetIds[0] = value.presetIds[0]!;
    // @ts-expect-error frozen extension ids reject element mutation
    value.extensionIds.push('mutated');
  };
  assert.equal(typeof readonlyCheck, 'function');

  const report = buildQaReport(deck.character);
  runAutoCycle(state, report);
  assert.equal(report.checkedFrames, report.actions.reduce((sum, row) => sum + row.frameCount, 0));
  assert.equal(report.ok, true);
});
