/**
 * Package boundary integration checks: exports resolve and DOM-free entries
 * import cleanly in a plain Node process.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGE_NAMES = ['protocol', 'pixel', 'migration', 'runtime', 'render-canvas2d'] as const;
const EXPECTED_EXPORTS: Record<(typeof PACKAGE_NAMES)[number], string> = {
  protocol: 'validateBundle',
  pixel: 'compilePixelCharacter',
  migration: 'migrateLegacyCharacter',
  runtime: 'Runtime',
  'render-canvas2d': 'drawFrame',
};

const DOM_PROBE = `
const DOM_GLOBALS = [
  'window', 'document', 'navigator', 'self', 'HTMLElement', 'HTMLCanvasElement',
  'HTMLImageElement', 'Image', 'ImageData', 'OffscreenCanvas', 'CanvasRenderingContext2D',
  'OffscreenCanvasRenderingContext2D', 'WebGLRenderingContext', 'requestAnimationFrame',
  'cancelAnimationFrame', 'DOMMatrix', 'DOMParser', 'XMLSerializer', 'Event', 'CustomEvent',
  'Node', 'Element', 'Document', 'localStorage', 'sessionStorage',
];
const before = new Set(Object.getOwnPropertyNames(globalThis));
// Dynamic import is the boundary under test: globals are sampled before and after loading.
const protocol = await import('@pxs-gen/protocol');
const pixel = await import('@pxs-gen/pixel');
const migration = await import('@pxs-gen/migration');
const runtime = await import('@pxs-gen/runtime');
const renderCanvas2d = await import('@pxs-gen/render-canvas2d');
const newlyDefined = DOM_GLOBALS.filter(
  (name) => !before.has(name) && Object.prototype.hasOwnProperty.call(globalThis, name),
);
console.log(JSON.stringify({
  newlyDefined,
  loaded: [
    typeof protocol.validateBundle,
    typeof pixel.compilePixelCharacter,
    typeof migration.migrateLegacyCharacter,
    typeof runtime.Runtime,
    typeof renderCanvas2d.drawFrame,
  ],
}));
`;

test('package exports resolve to importable modules', async () => {
  for (const name of PACKAGE_NAMES) {
    const resolvedUrl = import.meta.resolve(`@pxs-gen/${name}`);
    assert.ok(resolvedUrl.startsWith('file:'), `${name} resolves to a file URL`);
    const entryPath = fileURLToPath(resolvedUrl);
    assert.equal(existsSync(entryPath), true, `${name} resolves to an existing file`);
    // Specifier is runtime-selected and intentionally exercises the package export boundary in-process.
    const module = (await import(`@pxs-gen/${name}`)) as Record<string, unknown>;
    assert.equal(typeof module[EXPECTED_EXPORTS[name]], 'function', `${name} exports ${EXPECTED_EXPORTS[name]}`);
  }
});

const PROTOCOL_GRAPH_PROBE = `
import { registerHooks } from 'node:module';
const resolutions = [];
registerHooks({
  resolve(specifier, context, nextResolve) {
    const result = nextResolve(specifier, context);
    resolutions.push(result.url);
    return result;
  },
});
const before = new Set(Object.getOwnPropertyNames(globalThis));
// Dynamic import is the boundary under test: the protocol entry is loaded alone.
const protocol = await import('@pxs-gen/protocol');
const DOM_GLOBALS = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLCanvasElement', 'CanvasRenderingContext2D'];
console.log(JSON.stringify({
  loaded: typeof protocol.validateBundle,
  newlyDefined: DOM_GLOBALS.filter((name) => !before.has(name) && Object.prototype.hasOwnProperty.call(globalThis, name)),
  resolutions,
}));
`;

test('protocol entry loads without DOM globals or pixel modules', () => {
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', PROTOCOL_GRAPH_PROBE], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert.equal(child.status, 0, child.stderr || child.stdout);
  const result = JSON.parse(child.stdout.trim()) as {
    loaded: string;
    newlyDefined: string[];
    resolutions: string[];
  };
  assert.equal(result.loaded, 'function');
  assert.deepEqual(result.newlyDefined, []);

  const paths = result.resolutions.map((url) => (url.startsWith('file:') ? fileURLToPath(url) : url));
  const protocolEntry = resolve(REPO_ROOT, 'packages', 'protocol');
  assert.ok(
    paths.some((path) => path.startsWith(protocolEntry + sep)),
    'the recording hook observed the protocol package graph',
  );
  assert.deepEqual(
    paths.filter((path) => path.startsWith(resolve(REPO_ROOT, 'packages', 'pixel') + sep)),
    [],
    'protocol must not import the pixel package',
  );
});

test('importing all package entries defines no DOM global', () => {
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', DOM_PROBE], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert.equal(child.status, 0, child.stderr || child.stdout);
  const result = JSON.parse(child.stdout.trim()) as { newlyDefined: string[]; loaded: string[] };
  assert.deepEqual(result.loaded, ['function', 'function', 'function', 'function', 'function']);
  assert.deepEqual(result.newlyDefined, []);
});
