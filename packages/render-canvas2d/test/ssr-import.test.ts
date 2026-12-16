import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ENTRY = pathToFileURL(join(ROOT, 'packages/render-canvas2d/src/index.ts')).href;

test('F14 @pxs-gen/render-canvas2d imports in Node with DOM globals absent', () => {
  // Dynamic import in a fresh process measures globals before and after loading the entry.
  const script = `
    const before = new Set(Object.keys(globalThis));
    const mod = await import(${JSON.stringify(ENTRY)});
    const added = Object.keys(globalThis).filter((key) => !before.has(key));
    console.log(JSON.stringify({
      drawFrame: typeof mod.drawFrame,
      CharacterController: typeof mod.CharacterController,
      definePxsCharacter: typeof mod.definePxsCharacter,
      window: typeof globalThis.window,
      document: typeof globalThis.document,
      requestAnimationFrame: typeof globalThis.requestAnimationFrame,
      added,
    }));
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '--eval', script], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  const line = result.stdout.trim().split('\n').pop() ?? '{}';
  const parsed = JSON.parse(line) as {
    drawFrame: string;
    CharacterController: string;
    definePxsCharacter: string;
    window: string;
    document: string;
    requestAnimationFrame: string;
    added: string[];
  };
  assert.equal(parsed.drawFrame, 'function');
  assert.equal(parsed.CharacterController, 'function');
  assert.equal(parsed.definePxsCharacter, 'function');
  assert.equal(parsed.window, 'undefined');
  assert.equal(parsed.document, 'undefined');
  assert.equal(parsed.requestAnimationFrame, 'undefined');
  assert.deepEqual(parsed.added, []);
});
