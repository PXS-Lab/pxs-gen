import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('index.html mounts app.js with complete static UI and no legacy token/BT entrypoint', async () => {
  const html = await readFile(new URL('../assets/index.html', import.meta.url), 'utf8');
  assert.match(html, /<title>pxs-gen Character viewer<\/title>/);
  assert.match(html, /import\s*\{\s*startViewer\s*\}\s*from\s*['"]\.\/assets\/app\.js['"]/);
  assert.match(html, /startViewer\(\)/);
  assert.match(html, /<div id="viewer-root"/);
  assert.match(html, /id="drop-zone"/);
  assert.match(html, /id="file-input"[^>]*type="file"/);
  assert.match(html, /id="folder-input"[^>]*webkitdirectory/);
  assert.match(html, /id="extension-input"[^>]*type="file"/);
  assert.match(html, /id="bundle-id"/);
  assert.match(html, /id="diagnostics"/);
  for (const subpath of ['protocol', 'pixel', 'runtime', 'render-canvas2d']) {
    assert.ok(
      html.includes(`"pxs-gen/${subpath}": "./vendor/${subpath}/src/index.js"`),
      `missing pxs-gen/${subpath} import map entry`,
    );
    assert.ok(
      html.includes(`"@pxs-gen/${subpath}": "./vendor/${subpath}/src/index.js"`),
      `missing @pxs-gen/${subpath} import map entry`,
    );
  }
  assert.doesNotMatch(html, /\btoken\b|\/api\/|sessionStorage|localStorage|Authorization/i);
  assert.doesNotMatch(html, /BehaviorTree|behavior-tree|sandbox\.js|store\.js/i);
  assert.doesNotMatch(html, /workspace/i);
  assert.equal(existsSync(new URL('../assets/sandbox.js', import.meta.url)), false);
  assert.equal(existsSync(new URL('../assets/store.js', import.meta.url)), false);
});

test('app.js is the single DOM wiring module for all transports, deck, comparison, guides, slots and diagnostics', async () => {
  const app = await readFile(new URL('../assets/app.js', import.meta.url), 'utf8');
  for (const token of [
    'mountViewerApp',
    'startViewer',
    'loadViewerFiles',
    'loadViewerZip',
    'loadViewerExtensions',
    "addEventListener('drop'",
    "addEventListener('change'",
    'webkitGetAsEntry',
    'createDeck',
    'drawComparison',
    'buildGuideGeometry',
    'setSlotEnabled',
    'BODY_SLOTS',
    'EQUIPMENT_SLOTS',
    'buildDiagnosticsModel',
    'buildQaReport',
    'runAutoCycle',
  ]) {
    assert.ok(app.includes(token), `app.js missing ${token}`);
  }
  assert.doesNotMatch(app, /\bfrom\s+['"]node:|\brequire\(|\bimport\s*\(\s*['"]node:/);
  assert.doesNotMatch(app, /\bfetch\(|XMLHttpRequest|WebSocket|EventSource|\/api\//);
  assert.doesNotMatch(app, /sessionStorage|localStorage|Authorization/);
  assert.doesNotMatch(app, /\b(putImageData|createImageData|getImageData|fillRect)\b/);
});

test('measure.js defines measureDrop with the spec performance phases and no legacy API calls', async () => {
  const source = await readFile(new URL('../assets/measure.js', import.meta.url), 'utf8');
  assert.match(source, /export async function measureDrop\(file\)/);
  for (const field of [
    'archetype',
    'bundleSha256',
    'loadMs',
    'validateMs',
    'compileMs',
    'firstDrawMs',
    'deckEnableMs',
    'totalMs',
  ]) {
    assert.match(source, new RegExp(`\\b${field}\\b`));
  }
  assert.match(source, /performance\.now\(\)/);
  assert.match(source, /loadViewerFile\(/);
  assert.match(source, /app\.load\(/);
  assert.doesNotMatch(source, /\bfrom\s+['"]node:|\brequire\(|\bimport\s*\(\s*['"]node:/);
  assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|WebSocket|EventSource|\/api\//);
  assert.doesNotMatch(source, /sessionStorage|localStorage|Authorization/);
});
