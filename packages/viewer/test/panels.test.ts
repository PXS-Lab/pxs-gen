import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { Runtime } from '@pxs-gen/runtime';
import type { BehaviorTreeSpec } from '@pxs-gen/runtime';

import { SIMULATOR_TREE } from '../../../fixtures/behavior-tree.ts';
import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';
// @ts-expect-error Browser modules are intentionally plain JavaScript.
import { createRevisionStore } from '../assets/store.js';

registerHooks({
  resolve(specifier, context, nextResolve) {
    return nextResolve(specifier === 'pxs-gen/runtime' ? '@pxs-gen/runtime' : specifier, context);
  },
});
// Static import would resolve before the browser specifier hook is registered.
// @ts-expect-error Browser modules are intentionally plain JavaScript.
const { createSandboxDriver, layoutTree } = await import('../assets/sandbox.js');

const ASSETS_DIR = fileURLToPath(new URL('../assets/', import.meta.url));
const INDEX_HTML = readFileSync(join(ASSETS_DIR, 'index.html'), 'utf8');

function sourceFiles(root: string): string[] {
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const path = join(root, entry.name);
    return entry.isDirectory() ? sourceFiles(path) : [path];
  });
}

test('F12 page imports only the four built subpaths and mounts four panels', () => {
  const match = /<script type="importmap">([\s\S]*?)<\/script>/.exec(INDEX_HTML);
  assert.ok(match);
  assert.deepEqual(JSON.parse(match[1]).imports, {
    'pxs-gen/protocol': '/vendor/protocol/src/index.js',
    'pxs-gen/pixel': '/vendor/pixel/src/index.js',
    'pxs-gen/runtime': '/vendor/runtime/src/index.js',
    'pxs-gen/render-canvas2d': '/vendor/render-canvas2d/src/index.js',
  });
  assert.doesNotMatch(INDEX_HTML, /https?:\/\//);
  for (const id of ['live-stage', 'inspect-sheet', 'read-only-spec', 'bt-sandbox']) {
    assert.match(INDEX_HTML, new RegExp(`id="${id}"`));
  }
  assert.match(INDEX_HTML, /sessionStorage/);
  assert.match(INDEX_HTML, /location\.hash/);
});

test('F13 revision store applies only strictly newer pushes', () => {
  const applied: number[] = [];
  const store = createRevisionStore((push: { revision: number }) => applied.push(push.revision));
  assert.equal(store.apply({ revision: 1 }), true);
  assert.equal(store.apply({ revision: 3 }), true);
  assert.equal(store.apply({ revision: 3 }), false);
  assert.equal(store.apply({ revision: 2 }), false);
  assert.equal(store.apply({ revision: 4 }), true);
  assert.deepEqual(applied, [1, 3, 4]);
});

test('F14 layoutTree lists every node in evaluation order', () => {
  assert.deepEqual(layoutTree(SIMULATOR_TREE).map((node: { id: string }) => node.id), [
    'root.sequence',
    'action.greet',
    'emit.done',
  ]);
});

test('F14 sandbox driver shares the runtime and exposes runner state', () => {
  const runtime = new Runtime({ bundle: SHARED_BUNDLE, seed: 7, fixedDtMs: 16 });
  const driver = createSandboxDriver({ runtime, tree: SIMULATOR_TREE, seed: 7, fixedDtMs: 16 });
  const output = driver.tick();
  assert.ok(output.activeNodeIds.includes('action.greet'));
  assert.deepEqual(output.blackboard, { persistent: {}, episode: {} });
  assert.equal(output.runner.tick, 1);
  assert.equal(runtime.snapshot().tick, 1);
  assert.ok(output.lastTrace.some((record: { nodeId: string; status: string }) => record.nodeId === 'action.greet' && record.status === 'RUNNING'));
});

test('F14 pulse holds a numeric sensor for the requested ticks', () => {
  const tree: BehaviorTreeSpec = {
    schema: 'pxs-gen/bt/1',
    id: 'sandbox.pulse',
    root: {
      id: 'root.parallel',
      type: 'parallel',
      policy: 'require_one',
      children: [
        {
          id: 'hit.selector',
          type: 'selector',
          children: [
            {
              id: 'hit.branch',
              type: 'sequence',
              children: [
                { id: 'check.hit', type: 'check', params: { key: 'hit', op: 'eq', value: 1, from: 'sensor' } },
                { id: 'set.hit', type: 'set_bb', params: { key: 'hit', value: true, scope: 'episode' } },
              ],
            },
            { id: 'set.miss', type: 'set_bb', params: { key: 'hit', value: false, scope: 'episode' } },
          ],
        },
      ],
    },
  };
  const runtime = new Runtime({ bundle: SHARED_BUNDLE, seed: 7, fixedDtMs: 16 });
  const driver = createSandboxDriver({ runtime, tree, seed: 7, fixedDtMs: 16 });
  driver.pulse('hit', 3);
  for (let tick = 0; tick < 3; tick += 1) {
    const output = driver.tick();
    assert.equal(output.blackboard.episode.hit, true);
  }
  const output = driver.tick();
  assert.ok(output.lastTrace.some((record: { nodeId: string; status: string }) => record.nodeId === 'check.hit' && record.status === 'FAILURE'));
  assert.equal(output.blackboard.episode.hit, false);
});

test('F12 viewer stays dependency-light and drawFrame is its only pixel writer', () => {
  const files = [
    ...sourceFiles(fileURLToPath(new URL('../src/', import.meta.url))),
    ...sourceFiles(ASSETS_DIR),
  ];
  for (const path of files) {
    const source = readFileSync(path, 'utf8');
    assert.doesNotMatch(source, /\b(?:vue|pixi(?:js)?|three|pixel-editor)\b/i, path);
    assert.doesNotMatch(source, /\b(?:putImageData|createImageData|drawImage)\s*\(/, path);
  }
  assert.match(readFileSync(join(ASSETS_DIR, 'app.js'), 'utf8'), /\bdrawFrame\s*\(/);
  const manifest = JSON.parse(readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8'));
  assert.ok(Object.keys(manifest.dependencies).every((name) => name.startsWith('@pxs-gen/')));
});
