import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

test('F14 @pxs-gen/runtime imports in Node with DOM globals absent and adds no global', () => {
  // Dynamic import is required: the probe must measure globals before and after loading the entry in a fresh process.
  const script = `
    const before = new Set(Object.keys(globalThis));
    const mod = await import('@pxs-gen/runtime');
    const added = Object.keys(globalThis).filter((key) => !before.has(key));
    console.log(JSON.stringify({
      runtime: typeof mod.Runtime,
      window: typeof globalThis.window,
      document: typeof globalThis.document,
      added,
    }));
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '--eval', script], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  const line = result.stdout.trim().split('\n').pop() ?? '{}';
  const parsed = JSON.parse(line) as { runtime: string; window: string; document: string; added: string[] };
  assert.equal(parsed.runtime, 'function');
  assert.equal(parsed.window, 'undefined');
  assert.equal(parsed.document, 'undefined');
  assert.deepEqual(parsed.added, []);
});
