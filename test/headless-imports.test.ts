/**
 * Package boundary integration checks: exports resolve and DOM-free entries
 * import cleanly in a plain Node process.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGE_NAMES = ['protocol', 'pixel', 'migration'] as const;
const EXPECTED_EXPORTS: Record<(typeof PACKAGE_NAMES)[number], string> = {
  protocol: 'validateBundle',
  pixel: 'compilePixelCharacter',
  migration: 'migrateLegacyCharacter',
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
const newlyDefined = DOM_GLOBALS.filter(
  (name) => !before.has(name) && Object.prototype.hasOwnProperty.call(globalThis, name),
);
console.log(JSON.stringify({
  newlyDefined,
  loaded: [typeof protocol.validateBundle, typeof pixel.compilePixelCharacter],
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
