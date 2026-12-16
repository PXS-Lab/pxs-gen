import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const FIXTURE = resolve(REPO_ROOT, 'packages/bakery/test/fixtures/rig-vanguard.json');
const ENTRY = resolve(REPO_ROOT, 'packages/bakery/src/index.ts');

const PROBE = `
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
const { BAKE_ACTIONS, bakeCharacter } = await import(${JSON.stringify(ENTRY)});
const fixture = JSON.parse(readFileSync(${JSON.stringify(FIXTURE)}, 'utf8'));
const spec = { ...fixture, tier: 128, facing: '8dir', actions: [...BAKE_ACTIONS] };
const timings = [];
for (let run = 0; run < 3; run += 1) {
  const started = performance.now();
  const result = bakeCharacter(spec);
  timings.push(Math.min(result.timingMs, performance.now() - started));
}
console.log(JSON.stringify({ timings }));
`;

test('tier 128 8-dir full-action bake stays under 5s in a fresh process', () => {
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', PROBE], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    timeout: 60000,
  });
  assert.equal(child.status, 0, child.stderr || child.stdout);
  const parsed = JSON.parse(child.stdout.trim()) as { timings: number[] };
  assert.equal(parsed.timings.length, 3);
  for (const timing of parsed.timings) assert.ok(Number.isFinite(timing) && timing > 0, `timing ${timing}`);
  const fastest = Math.min(...parsed.timings);
  assert.ok(fastest < 5000, `tier 128 full bake took ${fastest.toFixed(0)} ms (budget 5000 ms)`);
});
