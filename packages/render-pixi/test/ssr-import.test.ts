import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const PROBE = `
import { registerHooks } from 'node:module';
const DOM_GLOBALS = [
  'window', 'document', 'navigator', 'self', 'HTMLElement', 'HTMLCanvasElement',
  'HTMLImageElement', 'Image', 'ImageData', 'OffscreenCanvas', 'CanvasRenderingContext2D',
  'OffscreenCanvasRenderingContext2D', 'WebGLRenderingContext', 'requestAnimationFrame',
  'cancelAnimationFrame', 'DOMMatrix', 'DOMParser', 'XMLSerializer', 'Event', 'CustomEvent',
  'Node', 'Element', 'Document', 'localStorage', 'sessionStorage',
];
const resolutions = [];
registerHooks({
  resolve(specifier, context, nextResolve) {
    const result = nextResolve(specifier, context);
    resolutions.push({ specifier, url: result.url });
    return result;
  },
});
const before = new Set(Object.getOwnPropertyNames(globalThis));
const api = await import('@pxs-gen/render-pixi');
const newlyDefined = DOM_GLOBALS.filter(
  (name) => !before.has(name) && Object.prototype.hasOwnProperty.call(globalThis, name),
);
const forbidden = resolutions.filter(({ specifier, url }) =>
  ['pixi.js', 'three', '@pxs-gen/voxel', '@pxs-gen/matter', 'packages/voxel/', 'packages/matter/']
    .some((token) => specifier.includes(token) || url.includes(token)),
);
console.log(JSON.stringify({
  newlyDefined,
  mountType: typeof api.mountPixiCharacter,
  surfaceType: typeof api.createPixiCanvasSurface,
  forbidden,
}));
`;

test('render-pixi imports in a clean Node process without DOM globals or renderer resolution', () => {
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', PROBE], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, NODE_OPTIONS: '' },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {
    newlyDefined: [],
    mountType: 'function',
    surfaceType: 'function',
    forbidden: [],
  });
});
