import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  ACTION_LIB_VERSION,
  BASE_ID,
  PRESET_ACTION_IDS,
  V2ValidationError,
  canonicalStringify,
  type ActionExtension,
  type PoseRaster,
  type V2Bundle,
} from '@pxs-gen/protocol';
import { compileV2Bundle } from '@pxs-gen/pixel';

import {
  buildViewerDiagnostics,
  publishViewerDiagnostics,
  viewerErrorMessage,
  type PxsViewerDiagnostics,
} from '../assets/diagnostics.js';

const CLOTH: [string, string, string] = ['#112233', '#445566', '#778899'];
const CHARACTER_ERROR = "That file isn't a pxs-gen/2.0 character. Drop a character JSON, folder or ZIP.";
const EXTENSION_ERROR = "That extension couldn't be loaded. The current character is unchanged.";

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

function extension(id: string, frames: ActionExtension['frames']): ActionExtension {
  return {
    schemaVersion: 'pxs-action-ext/2.0',
    id,
    name: `Extension ${id}`,
    loop: false,
    frames,
  };
}

function addPart(bundle: MutableBundle, slot: string, id: string, raster: PoseRaster): void {
  bundle.parts[slot] = { id, slot, raster: { default: raster } };
  bundle.palette.slotRamps[slot] = 'cloth';
}

test('buildViewerDiagnostics reports the exact pxs-gen/viewer-diagnostics/1 contract', () => {
  const bundle = baseBundle((value) => {
    value.actionExtensions = [
      extension('zeta', [{ durationMs: 100, layers: {} }]),
      extension('probe', [
        { durationMs: 100, layers: { torso: { dx: 0 } } },
        { durationMs: 100, layers: { torso: { dx: 1 } } },
      ]),
    ];
  });
  const { character } = compileV2Bundle(bundle);
  const report = buildViewerDiagnostics({
    character,
    bundle,
    source: 'file',
    extensions: ['probe', 'zeta'],
    loadMs: 12.5,
  });

  assert.deepEqual(Object.keys(report), [
    'schema',
    'bundleId',
    'contentHash',
    'actionLib',
    'source',
    'extensions',
    'actionCount',
    'frameCount',
    'brokenActions',
    'errorCount',
    'warningCount',
    'poseMissingCount',
    'overflowCount',
    'loadMs',
    'perAction',
  ]);
  assert.equal(report.schema, 'pxs-gen/viewer-diagnostics/1');
  assert.equal(report.bundleId, 'hero');
  assert.equal(report.contentHash, character.contentHash);
  assert.equal(report.actionLib, ACTION_LIB_VERSION);
  assert.equal(report.source, 'file');
  assert.deepEqual(report.extensions, ['probe', 'zeta']);
  assert.equal(report.actionCount, 30);
  assert.equal(report.loadMs, 12.5);
  assert.deepEqual(report.brokenActions, []);
  assert.equal(report.errorCount, 0);
  assert.equal(report.warningCount, 0);
  assert.equal(report.poseMissingCount, 0);
  assert.equal(report.overflowCount, 0);
  assert.deepEqual(
    Object.keys(report.perAction),
    [...PRESET_ACTION_IDS, 'probe', 'zeta'],
  );
  assert.equal(
    report.frameCount,
    Object.values(report.perAction).reduce((sum, entry) => sum + entry.frameCount, 0),
  );
  const probe = report.perAction.probe!;
  assert.equal(probe.frameCount, 2);
  assert.equal(probe.uniqueFrameHashes, 2);
  assert.equal(probe.errors, 0);
  assert.equal(probe.warnings, 0);
  assert.deepEqual(Object.keys(probe.codes).sort(), [
    'ANCHOR_DRIFT',
    'DETACHED_LIMB',
    'EDGE_OVERFLOW',
    'EMPTY_FRAME',
    'LAYER_CLIPPING',
    'POSE_MISSING',
  ]);
  assert.equal(Object.values(probe.codes).every((count) => count === 0), true);
});

test('buildViewerDiagnostics counts overflow errors, broken actions and pose warnings', () => {
  const overflowBundle = baseBundle((value) => {
    const row = new Array<string>(27).fill('.');
    row[26] = '1';
    addPart(value, 'weapon', 'blade', { grid: [row.join('')], anchor: [0, 0] });
    value.equipment.weapon = 'blade';
  });
  const overflowCharacter = compileV2Bundle(overflowBundle).character;
  const overflow = buildViewerDiagnostics({
    character: overflowCharacter,
    bundle: overflowBundle,
    source: 'zip',
    extensions: [],
    loadMs: 0,
  });
  const errorDiagnostics = overflowCharacter.diagnostics.filter((entry) => entry.severity === 'error');
  const overflowDiagnostics = overflowCharacter.diagnostics.filter((entry) => entry.code === 'EDGE_OVERFLOW');
  assert.equal(overflow.source, 'zip');
  assert.equal(overflow.errorCount, errorDiagnostics.length);
  assert.equal(overflow.overflowCount, overflowDiagnostics.length);
  assert.equal(overflow.errorCount > 0, true);
  assert.equal(overflow.brokenActions.length > 0, true);
  for (const actionId of overflow.brokenActions) {
    assert.equal(overflow.perAction[actionId]!.errors > 0, true);
    assert.equal(overflow.perAction[actionId]!.codes.EDGE_OVERFLOW > 0, true);
  }

  const warningBundle = baseBundle((value) => {
    addPart(value, 'cape', 'cape-default', { grid: ['1'], anchor: [0, 0] });
    value.equipment.cape = 'cape-default';
    value.actionExtensions = [
      extension('thrust_ext', [{ durationMs: 100, layers: { cape: { variant: 'thrust' } } }]),
    ];
  });
  const warningCharacter = compileV2Bundle(warningBundle).character;
  const warning = buildViewerDiagnostics({
    character: warningCharacter,
    bundle: warningBundle,
    source: 'showcase',
    extensions: ['thrust_ext'],
    loadMs: 3,
  });
  assert.equal(warning.warningCount > 0, true);
  assert.equal(warning.poseMissingCount, warning.warningCount);
  assert.equal(warning.perAction.thrust_ext!.warnings > 0, true);
  assert.equal(warning.perAction.thrust_ext!.codes.POSE_MISSING > 0, true);
  assert.equal(warning.perAction.thrust_ext!.errors, 0);
  assert.equal(warning.brokenActions.includes('thrust_ext'), false);
});

test('publishViewerDiagnostics deep-freezes the report and mirrors it into the hidden script', () => {
  const bundle = baseBundle();
  const { character } = compileV2Bundle(bundle);
  const report = buildViewerDiagnostics({
    character,
    bundle,
    source: 'showcase',
    extensions: [],
    loadMs: 1,
  });
  const script = { textContent: '' };
  const view: Record<string, unknown> = {};
  const doc = {
    defaultView: view,
    getElementById(id: string) {
      return id === 'pxs-viewer-diagnostics' ? script : null;
    },
  };

  const published: PxsViewerDiagnostics = publishViewerDiagnostics(doc, report);

  assert.equal(view.__PXS_VIEWER_DIAGNOSTICS__, published);
  assert.equal(Object.isFrozen(published), true);
  assert.equal(Object.isFrozen(published.extensions), true);
  assert.equal(Object.isFrozen(published.brokenActions), true);
  assert.equal(Object.isFrozen(published.perAction), true);
  assert.equal(Object.isFrozen(published.perAction.idle), true);
  assert.equal(Object.isFrozen(published.perAction.idle!.codes), true);
  assert.equal(script.textContent, canonicalStringify(published));
  assert.deepEqual(JSON.parse(script.textContent), JSON.parse(JSON.stringify(published)));
  assert.equal(published.schema, 'pxs-gen/viewer-diagnostics/1');
});

test('viewerErrorMessage returns plain language without protocol codes, pointers or stack traces', () => {
  const error = new V2ValidationError([
    {
      code: 'V2_RASTER_INVALID',
      severity: 'error',
      path: '/parts/head/raster/default/grid/0',
      message: 'bad grid at /parts/head',
    },
  ]);
  const characterMessage = viewerErrorMessage(error);
  assert.equal(characterMessage, CHARACTER_ERROR);
  assert.doesNotMatch(characterMessage, /V2_|POSE_MISSING|\/parts|Error|\n\s+at /);
  assert.equal(viewerErrorMessage(error, 'extension'), EXTENSION_ERROR);
  assert.equal(
    viewerErrorMessage(new Error('extension path rejected in character'), 'character'),
    CHARACTER_ERROR,
  );
  assert.equal(
    viewerErrorMessage(new Error('V2_FIELD_MISSING /actionLib: extension failed'), 'extension'),
    EXTENSION_ERROR,
  );
  const extensionMessage = viewerErrorMessage(new Error('extension rejected'));
  assert.equal(extensionMessage, EXTENSION_ERROR);
  assert.doesNotMatch(extensionMessage, /V2_|POSE_MISSING|\/parts|Error|\n\s+at /);
  assert.equal(viewerErrorMessage(null), CHARACTER_ERROR);
  assert.equal(viewerErrorMessage(new Error('V2_FIELD_MISSING /actionLib'), 'extension'), EXTENSION_ERROR);
});

test('diagnostics module stays browser-only with no network, storage or direct pixel writes', async () => {
  const source = await readFile(new URL('../assets/diagnostics.js', import.meta.url), 'utf8');
  assert.ok(source.length > 0, 'source scanned');
  assert.doesNotMatch(source, /\bfrom\s+['"]node:|\brequire\(|\bimport\s*\(\s*['"]node:/);
  assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|WebSocket|EventSource|\/api\//);
  assert.doesNotMatch(source, /sessionStorage|localStorage|Authorization/);
  assert.doesNotMatch(source, /\b(putImageData|createImageData|getImageData|fillRect)\b/);
});
