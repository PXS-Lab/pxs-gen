import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ASSETS = new URL('../assets/', import.meta.url);

async function assetText(name: string): Promise<string> {
  return readFile(fileURLToPath(new URL(name, ASSETS)), 'utf8');
}

interface ViewerAppModule {
  TOPDOWN_DIRECTIONS: readonly string[];
  DEFAULT_LAYER_ORDER: readonly string[];
  zoomPresetsForCell(cell: number): number[];
  defaultZoomForCell(cell: number): number;
  directionModeForBundle(bundle: unknown): 'side2' | 'topdown4';
  resolveActionDirection(action: unknown, direction?: string): {
    key: string;
    mirrored: boolean;
    view: { strip?: unknown; zOrder?: readonly string[] };
  };
  layersForView(view: unknown): readonly string[];
}

async function loadViewerApp(): Promise<ViewerAppModule> {
  return import(new URL('../assets/app.js', import.meta.url).href) as Promise<ViewerAppModule>;
}

function legacyAction() {
  return { id: 'idle', strip: { width: 64 }, sockets: [], hairLayers: {}, outfits: {} };
}

function multiDirectionAction() {
  const view = (marker: string) => ({ strip: { marker }, sockets: [], hairLayers: {}, outfits: {} });
  return {
    id: 'walk',
    directions: {
      S: view('S'),
      E: view('E'),
      N: { ...view('N'), zOrder: ['base_body', 'outfit', 'hair_back', 'hair_top', 'back', 'front', 'outline'] },
    },
  };
}

test('rigs manifest declares the shipped bundle and every data file exists', async () => {
  const manifest = JSON.parse(await assetText('rigs-manifest.json')) as {
    schemaVersion: string;
    rigs: Array<{ id: string; profile: string; label: string; data: string; default?: boolean }>;
  };
  assert.equal(manifest.schemaVersion, 'pxs-rigs-manifest/1');
  assert.ok(Array.isArray(manifest.rigs) && manifest.rigs.length > 0);
  const shipped = manifest.rigs.find((rig) => rig.id === 'side_chibi_64_mvp');
  assert.ok(shipped, 'shipped side_chibi_64_mvp entry present');
  assert.equal(shipped.profile, 'side_chibi_64');
  assert.equal(shipped.data, './assets/mvp-data.json');
  assert.equal(shipped.default, true);
  assert.equal(manifest.rigs.filter((rig) => rig.default === true).length, 1);
  for (const rig of manifest.rigs) {
    assert.match(rig.id, /^[a-z0-9_]+$/);
    assert.ok(rig.profile.length > 0 && rig.label.length > 0);
    await access(fileURLToPath(new URL(`../assets/${rig.data.replace(/^\.\/assets\//, '')}`, import.meta.url)));
  }
});

test('viewer shell exposes manifest rig switcher, adaptive direction control and header stats', async () => {
  const html = await assetText('index.html');
  assert.ok(html.includes('id="rig-switcher"'));
  assert.ok(html.includes('id="rig-select"'));
  assert.ok(html.includes('id="direction-control"'));
  assert.ok(html.includes('id="flip-toggle"'));
  assert.ok(html.includes('id="zoom-list"'));
  assert.ok(html.includes('id="action-tabs"'));
  for (const stat of ['profile', 'cell', 'dirs', 'sockets', 'palettes']) {
    assert.ok(html.includes(`id="stat-${stat}"`), `missing stat-${stat}`);
  }
  assert.match(html, />\s*Profile\s*</i);
  assert.match(html, />\s*Cell\s*</i);
  assert.match(html, />\s*Dirs\s*</i);
  assert.match(html, />\s*Sockets\s*</i);
  assert.match(html, />\s*Palettes\s*</i);
});

test('viewer app is manifest-driven without hardcoded rig profile assumptions', async () => {
  const appJs = await assetText('app.js');
  assert.ok(appJs.includes("fetch('./assets/rigs-manifest.json'"));
  assert.ok(!/fetch\(\s*['"]\.\/assets\/mvp-data\.json['"]/.test(appJs));
  assert.ok(!appJs.includes('side_chibi_64'));
  assert.ok(!appJs.includes('cozy_48'));
  assert.ok(!/const\s+ZOOMS\s*=\s*\[6,\s*8,\s*10\]/.test(appJs));
  assert.ok(appJs.includes('overridesByRig'));
  assert.ok(appJs.includes("byId('rig-select')"));
  assert.ok(appJs.includes("byId('direction-control')"));
  assert.ok(appJs.includes('zOrder'));
  assert.ok(appJs.includes('resolveActionDirection'));
  assert.ok(appJs.includes("RIGS_MANIFEST_SCHEMA"));
});

test('zoom presets adapt to cell size while preserving side_chibi_64 default', async () => {
  const { zoomPresetsForCell, defaultZoomForCell } = await loadViewerApp();
  assert.deepEqual(zoomPresetsForCell(32), [10, 12, 16]);
  assert.deepEqual(zoomPresetsForCell(48), [8, 10, 12]);
  assert.deepEqual(zoomPresetsForCell(64), [6, 8, 10]);
  assert.deepEqual(zoomPresetsForCell(128), [3, 4, 6]);
  assert.deepEqual(zoomPresetsForCell(96), [6, 8, 10]);
  assert.equal(defaultZoomForCell(64), 8);
  assert.equal(defaultZoomForCell(48), 8);
  assert.equal(defaultZoomForCell(32), 10);
  assert.equal(defaultZoomForCell(128), 3);
});

test('browser direction resolution matches workspace mirror and zOrder semantics', async () => {
  const app = await loadViewerApp();
  assert.deepEqual(app.TOPDOWN_DIRECTIONS, ['S', 'E', 'N', 'W']);
  assert.deepEqual(app.DEFAULT_LAYER_ORDER, ['back', 'hair_back', 'base_body', 'outfit', 'hair_bangs', 'hair_top', 'front', 'outline']);

  const legacyBundle = { actions: { idle: legacyAction() } };
  assert.equal(app.directionModeForBundle(legacyBundle), 'side2');
  const legacy = app.resolveActionDirection(legacyBundle.actions.idle, 'R');
  assert.equal(legacy.mirrored, false);
  assert.equal(legacy.view, legacyBundle.actions.idle);

  const multiAction = multiDirectionAction();
  const multiBundle = { actions: { walk: multiAction } };
  assert.equal(app.directionModeForBundle(multiBundle), 'topdown4');
  assert.equal(app.resolveActionDirection(multiAction, 'S').mirrored, false);
  assert.equal(app.resolveActionDirection(multiAction, 'S').key, 'S');
  assert.equal(app.resolveActionDirection(multiAction, 'N').view, multiAction.directions.N);
  const west = app.resolveActionDirection(multiAction, 'W');
  assert.equal(west.key, 'E');
  assert.equal(west.mirrored, true);
  assert.equal(west.view, multiAction.directions.E);
  assert.throws(() => app.resolveActionDirection(multiAction, 'X'), /unknown direction/);

  assert.deepEqual(app.layersForView(multiAction.directions.N), ['base_body', 'outfit', 'hair_back', 'hair_top', 'back', 'front', 'outline']);
  assert.deepEqual(app.layersForView(multiAction.directions.S), app.DEFAULT_LAYER_ORDER);
});
