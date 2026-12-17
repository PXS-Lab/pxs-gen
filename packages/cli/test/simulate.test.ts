import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { canonicalStringify } from '@pxs-gen/protocol';
import { compileV2Character } from '@pxs-gen/pixel';
import { createV2Playback } from '@pxs-gen/runtime';
import type { V2PlaybackSample } from '@pxs-gen/runtime';
import { CharacterWorkspace } from '@pxs-gen/workspace';

import { fixtureBundle, workspaceFiles } from '../../workspace/test/fixtures.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');

interface SimulateTransition {
  tick: number;
  actionId: string;
  fromFrameIndex: number;
  toFrameIndex: number;
  finished: boolean;
}

interface SimulateOutput {
  characterId: string;
  contentHash: string;
  actionId: string;
  ticks: number;
  dtMs: number;
  speed: number;
  facing: 'e' | 'w';
  samples: V2PlaybackSample[];
  transitions: SimulateTransition[];
}

async function makeWorkspace(t: TestContext): Promise<string> {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-simulate-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  await CharacterWorkspace.create(root, workspaceFiles(fixtureBundle()));
  return root;
}

function runCli(args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function parseError(stderr: string): { code: string; message: string; details: unknown } {
  const error = JSON.parse(stderr) as { code: string; message: string; details: unknown };
  assert.equal(typeof error.code, 'string');
  assert.equal(typeof error.message, 'string');
  assert.ok(Object.hasOwn(error, 'details'));
  return error;
}

function expectedSimulation(
  actionId: string,
  ticks: number,
  dtMs: number,
  speed: 0.25 | 0.5 | 1 | 2,
  facing: 'e' | 'w',
  hideEquipment: boolean,
): { contentHash: string; samples: V2PlaybackSample[]; transitions: SimulateTransition[] } {
  const character = compileV2Character(fixtureBundle(), { facing, hideEquipment });
  const runtime = createV2Playback(character);
  runtime.setSpeed(speed);
  runtime.play(actionId);
  const samples: V2PlaybackSample[] = [];
  const transitions: SimulateTransition[] = [];
  let previous: V2PlaybackSample | null = null;
  for (let tick = 0; tick < ticks; tick += 1) {
    const sample = runtime.step(dtMs);
    samples.push(sample);
    if (previous !== null && (previous.frameIndex !== sample.frameIndex || previous.finished !== sample.finished)) {
      transitions.push({
        tick,
        actionId: sample.actionId,
        fromFrameIndex: previous.frameIndex,
        toFrameIndex: sample.frameIndex,
        finished: sample.finished,
      });
    }
    previous = sample;
  }
  return { contentHash: character.contentHash, samples, transitions };
}

test('simulate loads a v2 character and returns deterministic createV2Playback samples and transitions', async (t) => {
  const root = await makeWorkspace(t);
  const args = ['simulate', '--workspace', root, '--ticks', '12', '--dt', '100'];
  const first = runCli(args);
  assert.equal(first.status, 0, first.stderr || first.stdout);
  assert.equal(first.stderr, '');
  const result = JSON.parse(first.stdout) as SimulateOutput;
  assert.equal(first.stdout, `${canonicalStringify(result)}\n`);
  assert.deepEqual(Object.keys(result).sort(), [
    'actionId', 'characterId', 'contentHash', 'dtMs', 'facing', 'samples', 'speed', 'ticks', 'transitions',
  ]);
  const expected = expectedSimulation('idle', 12, 100, 1, 'e', false);
  assert.equal(result.characterId, 'test-hero');
  assert.equal(result.contentHash, expected.contentHash);
  assert.equal(result.actionId, 'idle');
  assert.equal(result.ticks, 12);
  assert.equal(result.dtMs, 100);
  assert.equal(result.speed, 1);
  assert.equal(result.facing, 'e');
  assert.deepEqual(result.samples, expected.samples);
  assert.deepEqual(result.transitions, expected.transitions);
  assert.ok(result.transitions.length > 0);
  for (const legacyKey of ['tickCount', 'tree', 'events', 'seed', 'fixedDtMs', 'sensors', 'bundle', 'finalSnapshot']) {
    assert.equal(Object.hasOwn(result, legacyKey), false, legacyKey);
  }

  const second = runCli(args);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(second.stderr, '');
  assert.equal(second.stdout, first.stdout);
});

test('simulate honors action, dt, speed, facing and hide-equipment options', async (t) => {
  const root = await makeWorkspace(t);
  const child = runCli([
    'simulate', '--workspace', root, '--action', 'walk', '--ticks', '6', '--dt', '75',
    '--speed', '2', '--facing', 'w', '--hide-equipment',
  ]);
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stderr, '');
  const result = JSON.parse(child.stdout) as SimulateOutput;
  assert.equal(child.stdout, `${canonicalStringify(result)}\n`);
  const expected = expectedSimulation('walk', 6, 75, 2, 'w', true);
  assert.equal(result.actionId, 'walk');
  assert.equal(result.facing, 'w');
  assert.equal(result.speed, 2);
  assert.equal(result.dtMs, 75);
  assert.equal(result.contentHash, expected.contentHash);
  assert.deepEqual(result.samples, expected.samples);
  assert.deepEqual(result.transitions, expected.transitions);
});

test('simulate accepts bundle, seed and strict while rejecting removed behavior-tree and sensor flags as USAGE', async (t) => {
  const root = await makeWorkspace(t);
  const bundlePath = join(root, 'bundle.json');
  writeFileSync(bundlePath, canonicalStringify(fixtureBundle()), 'utf8');
  const accepted = runCli(['simulate', '--bundle', bundlePath, '--ticks', '2', '--seed', '42', '--strict']);
  assert.equal(accepted.status, 0, accepted.stderr || accepted.stdout);
  assert.equal(accepted.stderr, '');
  const fromBundle = JSON.parse(accepted.stdout) as SimulateOutput;
  assert.equal(fromBundle.ticks, 2);
  assert.equal(fromBundle.samples.length, 2);
  const fromWorkspace = runCli(['simulate', '--workspace', root, '--ticks', '2']);
  assert.equal(fromWorkspace.status, 0, fromWorkspace.stderr);
  assert.equal(fromWorkspace.stdout, accepted.stdout);

  for (const removed of [
    ['--tree', 'tree.json'], ['--sensors', 'sensors.json'], ['--fixed-dt', '16'],
  ]) {
    const child = runCli(['simulate', '--workspace', root, '--ticks', '1', ...removed]);
    assert.equal(child.status, 1, `${removed.join(' ')}: ${child.stderr}`);
    assert.equal(child.stdout, '');
    assert.equal(parseError(child.stderr).code, 'USAGE', removed.join(' '));
  }
});

test('simulate validates usage, input options, action ids and workspace bundles', async (t) => {
  const root = await makeWorkspace(t);
  const missingTicks = runCli(['simulate', '--workspace', root]);
  assert.equal(missingTicks.status, 1, missingTicks.stderr);
  assert.equal(parseError(missingTicks.stderr).code, 'USAGE');

  const missingWorkspace = runCli(['simulate', '--ticks', '1']);
  assert.equal(missingWorkspace.status, 1, missingWorkspace.stderr);
  assert.equal(parseError(missingWorkspace.stderr).code, 'USAGE');

  for (const invalidArgs of [
    ['--ticks', '0'], ['--ticks', '1.5'], ['--ticks', '1', '--dt', '0'],
    ['--ticks', '1', '--speed', '3'], ['--ticks', '1', '--facing', 'n'],
  ]) {
    const child = runCli(['simulate', '--workspace', root, ...invalidArgs]);
    assert.equal(child.status, 2, `${invalidArgs.join(' ')}: ${child.stderr}`);
    assert.equal(child.stdout, '');
    assert.equal(parseError(child.stderr).code, 'INPUT_INVALID', invalidArgs.join(' '));
  }

  const unknownAction = runCli(['simulate', '--workspace', root, '--ticks', '1', '--action', 'missing']);
  assert.equal(unknownAction.status, 2, unknownAction.stderr);
  assert.equal(parseError(unknownAction.stderr).code, 'INPUT_INVALID');

  const missingWorkspaceRoot = runCli(['simulate', '--workspace', join(root, 'missing'), '--ticks', '1']);
  assert.equal(missingWorkspaceRoot.status, 2, missingWorkspaceRoot.stderr);
  assert.equal(parseError(missingWorkspaceRoot.stderr).code, 'WORKSPACE_INVALID');

  const invalidRoot = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-simulate-invalid-'));
  t.after(() => rmSync(invalidRoot, { recursive: true, force: true }));
  writeFileSync(join(invalidRoot, 'character.json'), JSON.stringify({ ...fixtureBundle(), clips: {} }));
  const invalid = runCli(['simulate', '--workspace', invalidRoot, '--ticks', '1']);
  assert.equal(invalid.status, 3, invalid.stderr);
  assert.equal(invalid.stdout, '');
  assert.equal(parseError(invalid.stderr).code, 'VALIDATION_FAILED');
});
