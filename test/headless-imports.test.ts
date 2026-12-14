/**
 * Package boundary integration checks: exports resolve and DOM-free entries
 * import cleanly in a plain Node process.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGE_NAMES = ['protocol', 'pixel'] as const; // Layer 2 appends 'migration'.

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
const newlyDefined = DOM_GLOBALS.filter(
  (name) => !before.has(name) && Object.prototype.hasOwnProperty.call(globalThis, name),
);
console.log(JSON.stringify({
  newlyDefined,
  loaded: [typeof protocol.validateBundle, typeof pixel.compilePixelCharacter],
}));
`;

test('package exports resolve to the package source entries', () => {
  for (const name of PACKAGE_NAMES) {
    const packageDir = resolve(REPO_ROOT, 'packages', name);
    const manifest = JSON.parse(readFileSync(resolve(packageDir, 'package.json'), 'utf8')) as {
      name?: string;
      type?: string;
      exports?: Record<string, string>;
    };
    assert.equal(manifest.name, `@pxs-gen/${name}`);
    assert.equal(manifest.type, 'module');
    const entry = manifest.exports?.['.'];
    assert.equal(typeof entry, 'string', `${name} exports "."`);
    const entryPath = resolve(packageDir, entry as string);
    assert.ok(entryPath.startsWith(packageDir + sep), `${name} export stays inside package`);
    assert.equal(existsSync(entryPath), true, `${name} export entry exists`);

    const resolvedUrl = import.meta.resolve(`@pxs-gen/${name}`);
    assert.ok(resolvedUrl.startsWith('file:'), `${name} resolves to a file URL`);
    assert.equal(realpathSync(fileURLToPath(resolvedUrl)), realpathSync(entryPath));
  }
});

test('importing protocol and pixel defines no DOM global', () => {
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', DOM_PROBE], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert.equal(child.status, 0, child.stderr || child.stdout);
  const result = JSON.parse(child.stdout.trim()) as { newlyDefined: string[]; loaded: string[] };
  assert.deepEqual(result.loaded, ['function', 'function']);
  assert.deepEqual(result.newlyDefined, []);
});
