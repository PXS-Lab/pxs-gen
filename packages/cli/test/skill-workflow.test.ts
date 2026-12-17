import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { canonicalStringify } from '@pxs-gen/protocol';
import { compileV2Character } from '@pxs-gen/pixel';
import { readBuild, CharacterWorkspace } from '@pxs-gen/workspace';
import type { SpatialManifest } from '@pxs-gen/workspace';

import { fixtureBundle, part, workspaceFiles } from '../../workspace/test/fixtures.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');

interface SimulateOutput {
  actionId: string;
  ticks: number;
  dtMs: number;
  samples: Array<{ frameIndex: number; elapsedMs: number; finished: boolean }>;
  transitions: Array<{ tick: number; fromFrameIndex: number; toFrameIndex: number }>;
}

function runCli(args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function runOk<T>(args: string[]): T {
  const child = runCli(args);
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const output = JSON.parse(child.stdout) as T;
  assert.equal(child.stdout, `${canonicalStringify(output)}\n`);
  return output;
}

function tempDir(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-skill-workflow-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test('fresh v2 character workflow validates, renders, builds, checkpoints, undoes and simulates', async (t: TestContext) => {
  const root = join(tempDir(t), 'workspace');
  const bundle = fixtureBundle();
  const workspace = await CharacterWorkspace.create(root, workspaceFiles(bundle), { checkpointName: 'init' });
  assert.equal(workspace.validate().ok, true);

  const validated = runOk<{ ok: boolean; issues: unknown[] }>(['validate', '--workspace', root]);
  assert.deepEqual(validated, { ok: true, issues: [] });

  const singlePng = join(root, 'single.png');
  const singleJson = join(root, 'single.json');
  const single = runOk<SpatialManifest>([
    'render', '--workspace', root, '--mode', 'single', '--out', singlePng, '--manifest', singleJson,
    '--scale', '4', '--facing', 'e', '--overlay', 'ground,center,anchors',
  ]);
  assert.equal(single.schema, 'pxs-gen/spatial-manifest/2.0');
  assert.equal(single.mode, 'single');
  assert.equal(single.scale, 4);
  assert.equal(single.width, 256);
  assert.equal(readFileSync(singlePng).subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.deepEqual(JSON.parse(readFileSync(singleJson, 'utf8')), single);

  const inspectPng = join(root, 'inspect.png');
  const inspect = runOk<SpatialManifest>([
    'render', '--workspace', root, '--mode', 'inspect', '--out', inspectPng, '--scale', '1',
  ]);
  assert.equal(inspect.mode, 'inspect');
  assert.equal(inspect.schema, 'pxs-gen/spatial-manifest/2.0');
  assert.equal(existsSync(inspectPng), true);

  const out = join(root, 'dist');
  const built = runOk<{ source: string; build: string }>(['build', '--workspace', root, '--out', out]);
  assert.equal(built.source, join(out, 'character.json'));
  assert.equal(built.build, join(out, 'character.build.json'));
  assert.equal(readFileSync(built.source, 'utf8'), canonicalStringify(bundle));
  const artifact = await readBuild(built.build);
  assert.equal(artifact.schema, 'pxs-gen/build/2.0');
  assert.equal(artifact.contentHash, compileV2Character(bundle, { facing: 'e' }).contentHash);
  assert.ok(artifact.frames.idle.frames.length > 0);
  const repeatedBuild = runOk<{ source: string; build: string }>(['build', '--workspace', root, '--out', join(root, 'dist-repeat')]);
  assert.equal(readFileSync(built.build, 'utf8'), readFileSync(repeatedBuild.build, 'utf8'));

  const checkpoint = runOk<{ id: string; name: string | null; files: string[] }>([
    'checkpoint', '--workspace', root, '--name', 'aligned',
  ]);
  assert.equal(checkpoint.id, 'checkpoint-1');
  assert.equal(checkpoint.name, 'aligned');
  assert.deepEqual(checkpoint.files, ['character.json']);
  await workspace.upsertPart(part('chest', 'chest', ['1']));
  const undone = runOk<{ revision: number; result: { restored: { id: string } } }>([
    'undo', '--workspace', root, '--id', checkpoint.id,
  ]);
  assert.equal(undone.result.restored.id, checkpoint.id);
  assert.equal((await CharacterWorkspace.open(root)).readBundle().parts.chest, undefined);

  const simulated = runOk<SimulateOutput>([
    'simulate', '--workspace', root, '--ticks', '300', '--dt', '16',
  ]);
  assert.equal(simulated.ticks, 300);
  assert.equal(simulated.samples.length, 300);
  assert.ok(simulated.transitions.length > 0);
  const repeatedSimulation = runOk<SimulateOutput>([
    'simulate', '--workspace', root, '--ticks', '300', '--dt', '16',
  ]);
  assert.deepEqual(repeatedSimulation, simulated);
  assert.equal((await CharacterWorkspace.open(root)).validate().ok, true);
});
