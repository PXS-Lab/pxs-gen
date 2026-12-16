import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { canonicalStringify } from '@pxs-gen/protocol';
import type { SimulationResult, TraceRecord } from '@pxs-gen/runtime';

import { SIMULATOR_BUNDLE, SIMULATOR_TREE } from '../../../fixtures/behavior-tree.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');

function makeFiles(t: TestContext): { bundle: string; tree: string } {
  const dir = mkdtempSync(join(tmpdir(), 'pxs-gen-simulate-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bundle = join(dir, 'bundle.json');
  const tree = join(dir, 'tree.json');
  writeFileSync(bundle, JSON.stringify(SIMULATOR_BUNDLE));
  writeFileSync(tree, JSON.stringify(SIMULATOR_TREE));
  return { bundle, tree };
}

function runCli(args: string[]) {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function assertOrdered(trace: TraceRecord[]): void {
  let previousSeq = 0;
  let previousTick = 0;
  for (const record of trace) {
    assert.ok(record.tick >= previousTick, `tick regressed at seq ${record.seq}`);
    assert.equal(record.seq, previousSeq + 1, `seq is not contiguous at tick ${record.tick}`);
    previousSeq = record.seq;
    previousTick = record.tick;
  }
}

function parseError(stderr: string): { code: string; message: string; details: unknown } {
  const error = JSON.parse(stderr) as { code: string; message: string; details: unknown };
  assert.equal(typeof error.code, 'string');
  assert.equal(typeof error.message, 'string');
  assert.ok(Object.hasOwn(error, 'details'));
  return error;
}

test('F5 simulate emits canonical ordered JSON and repeats byte-identically', (t) => {
  const files = makeFiles(t);
  const args = ['simulate', '--bundle', files.bundle, '--tree', files.tree, '--ticks', '30', '--seed', '42'];
  const first = runCli(args);
  assert.equal(first.status, 0, first.stderr);
  assert.equal(first.stderr, '');
  const result = JSON.parse(first.stdout) as SimulationResult;
  assert.equal(first.stdout, `${canonicalStringify(result)}\n`);
  assert.equal(result.tickCount, 30);
  assert.equal(result.finalSnapshot.tick, 30);
  assert.equal(result.stats.duplicateTriggers, 0);
  assertOrdered(result.trace);

  const second = runCli(args);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(second.stdout, first.stdout);
});

test('simulate accepts fixedDtMs, a sensor log and strict mode', (t) => {
  const files = makeFiles(t);
  const sensors = join(dirname(files.bundle), 'sensors.json');
  writeFileSync(
    sensors,
    JSON.stringify([
      { tick: 100, simTimeMs: 1000, sensors: { ready: true } },
      { tick: 200, simTimeMs: 2000, sensors: { ready: false } },
    ]),
  );
  const child = runCli([
    'simulate',
    '--bundle', files.bundle,
    '--tree', files.tree,
    '--ticks', '30',
    '--seed', '42',
    '--fixed-dt', '20',
    '--sensors', sensors,
    '--strict',
  ]);
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stderr, '');
  const result = JSON.parse(child.stdout) as SimulationResult;
  assert.equal(result.finalSnapshot.simTimeMs, 600);
  assert.equal(result.runner.simTimeMs, 600);
});

test('strict unknown vocabulary exits 3 while lenient mode preserves the envelope', (t) => {
  const files = makeFiles(t);
  const unknownTree = {
    schema: 'pxs-gen/bt/1',
    id: 'unknown.tree',
    root: { id: 'unknown.leaf', type: 'mystery', params: {} },
  };
  writeFileSync(files.tree, JSON.stringify(unknownTree));
  const args = ['simulate', '--bundle', files.bundle, '--tree', files.tree, '--ticks', '1', '--seed', '42'];

  const lenient = runCli(args);
  assert.equal(lenient.status, 0, lenient.stderr);
  const lenientResult = JSON.parse(lenient.stdout) as SimulationResult;
  assert.ok(lenientResult.trace.some((record) => record.kind === 'intent_queued' && record.type === 'mystery'));

  const strict = runCli([...args, '--strict']);
  assert.equal(strict.status, 3, strict.stderr);
  assert.equal(strict.stdout, '');
  assert.equal(parseError(strict.stderr).code, 'BT_UNKNOWN_VOCAB');
});

test('usage, malformed input and invalid simulation options use JSON errors and exits 1 or 2', (t) => {
  const usage = runCli([]);
  assert.equal(usage.status, 1, usage.stderr);
  assert.equal(usage.stdout, '');
  assert.equal(parseError(usage.stderr).code, 'USAGE');

  const files = makeFiles(t);
  const invalidTicks = runCli([
    'simulate', '--bundle', files.bundle, '--tree', files.tree, '--ticks', '0', '--seed', '42',
  ]);
  assert.equal(invalidTicks.status, 2, invalidTicks.stderr);
  assert.equal(invalidTicks.stdout, '');
  assert.equal(parseError(invalidTicks.stderr).code, 'BT_SIMULATE_INVALID');

  const unreadable = runCli([
    'simulate', '--bundle', join(dirname(files.bundle), 'missing.json'), '--tree', files.tree,
    '--ticks', '1', '--seed', '42',
  ]);
  assert.equal(unreadable.status, 2, unreadable.stderr);
  assert.equal(unreadable.stdout, '');
  assert.equal(parseError(unreadable.stderr).code, 'INPUT_INVALID');
});
