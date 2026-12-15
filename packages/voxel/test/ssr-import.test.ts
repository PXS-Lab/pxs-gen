import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

const PROBE = `
import { registerHooks } from 'node:module';
const resolutions = [];
registerHooks({
  resolve(specifier, context, nextResolve) {
    const result = nextResolve(specifier, context);
    resolutions.push(result.url);
    return result;
  },
});
const DOM_GLOBALS = [
  'window', 'document', 'navigator', 'self', 'HTMLElement', 'HTMLCanvasElement',
  'HTMLImageElement', 'Image', 'ImageData', 'OffscreenCanvas', 'CanvasRenderingContext2D',
  'OffscreenCanvasRenderingContext2D', 'WebGLRenderingContext', 'requestAnimationFrame',
  'cancelAnimationFrame', 'DOMMatrix', 'DOMParser', 'XMLSerializer', 'Event', 'CustomEvent',
  'Node', 'Element', 'Document', 'localStorage', 'sessionStorage',
];
const before = new Set(Object.getOwnPropertyNames(globalThis));
const voxel = await import('@pxs-gen/voxel');
const newlyDefined = DOM_GLOBALS.filter(
  (name) => !before.has(name) && Object.prototype.hasOwnProperty.call(globalThis, name),
);
console.log(JSON.stringify({
  newlyDefined,
  createVoxelScene: typeof voxel.createVoxelScene,
  parseVox: typeof voxel.parseVox,
  sampleVoxelCharacter: typeof voxel.sampleVoxelCharacter,
  importVoxAsPart: typeof voxel.importVoxAsPart,
  exportKeys: Object.keys(voxel),
  resolutions,
}));
`;

test('importing @pxs-gen/voxel in a clean Node process is SSR-safe and pulls only its declared graph', () => {
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', PROBE], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert.equal(child.status, 0, child.stderr || child.stdout);
  const result = JSON.parse(child.stdout.trim()) as {
    newlyDefined: string[];
    createVoxelScene: string;
    parseVox: string;
    sampleVoxelCharacter: string;
    importVoxAsPart: string;
    exportKeys: string[];
    resolutions: string[];
  };
  assert.deepEqual(result.newlyDefined, []);
  assert.equal(result.createVoxelScene, 'function');
  assert.equal(result.parseVox, 'function');
  assert.equal(result.sampleVoxelCharacter, 'function');
  assert.equal(result.importVoxAsPart, 'function');
  assert.deepEqual(result.exportKeys.filter((key) => /renderer/i.test(key)), []);
  assert.ok(result.resolutions.some((url) => url.includes('/node_modules/three/')));
  for (const forbidden of ['pixi.js', 'packages/matter/', 'packages/render-pixi/']) {
    assert.equal(result.resolutions.some((url) => url.includes(forbidden)), false, forbidden);
  }
});
