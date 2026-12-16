import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { canonicalStringify } from '@pxs-gen/protocol';
import { CharacterWorkspace, WorkspaceError } from '@pxs-gen/workspace';

import { fixtureBundle } from '../../workspace/test/fixtures.ts';
import { initWorkspace } from '../src/init.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');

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

function tempDir(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-init-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test('init filters template files down to character.json and creates an init checkpoint', async (t: TestContext) => {
  const root = join(tempDir(t), 'workspace');
  const files: Record<string, string> = {
    'character.json': canonicalStringify(fixtureBundle()),
    'LICENSE-MANIFEST.json': JSON.stringify({ schema: 'pxs-gen/license-manifest/1', license: 'MIT' }),
    'parts/head.json': JSON.stringify({ id: 'head' }),
    'bt.json': JSON.stringify({ schema: 'pxs-gen/bt/1' }),
  };
  const output = await initWorkspace([root, '--template', 'starter-humanoid'], async () => files);
  assert.equal(output.exitCode, 0);
  assert.deepEqual(output.result, {
    path: root,
    template: 'starter-humanoid',
    revision: 1,
    checkpoints: [{ id: 'checkpoint-1', name: 'init', revision: 1, files: ['character.json'] }],
  });
  assert.deepEqual(readdirSync(root).filter((name) => name !== '.pxs-gen').sort(), ['character.json']);
  assert.equal(existsSync(join(root, 'LICENSE-MANIFEST.json')), false);
  assert.equal(existsSync(join(root, 'parts')), false);
  assert.equal(existsSync(join(root, 'bt.json')), false);
  assert.equal(readFileSync(join(root, 'character.json'), 'utf8'), canonicalStringify(fixtureBundle()));

  const workspace = await CharacterWorkspace.open(root);
  assert.equal(workspace.revision, 1);
  assert.equal(workspace.validate().ok, true);
  assert.deepEqual(workspace.listCheckpoints(), [{ id: 'checkpoint-1', name: 'init', revision: 1, files: ['character.json'] }]);
  const snapshot = JSON.parse(readFileSync(join(root, '.pxs-gen/checkpoints/checkpoint-1.json'), 'utf8')) as {
    files: Record<string, string>;
  };
  assert.deepEqual(Object.keys(snapshot.files), ['character.json']);
});

test('init rejects templates without character.json before creating the directory', async (t: TestContext) => {
  const root = join(tempDir(t), 'workspace');
  await assert.rejects(
    () => initWorkspace([root, '--template', 'starter-humanoid'], async () => ({
      'LICENSE-MANIFEST.json': '{}',
      'parts/head.json': '{}',
    })),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'WORKSPACE_INVALID',
  );
  assert.equal(existsSync(root), false);
});

test('init CLI reports TEMPLATE_UNKNOWN and refuses non-empty directories without writing', (t: TestContext) => {
  const parent = tempDir(t);
  const unknownRoot = join(parent, 'unknown');
  const unknown = runCli(['init', '--template', 'unknown', unknownRoot]);
  assert.equal(unknown.status, 2, unknown.stderr);
  assert.equal(unknown.stdout, '');
  assert.equal(parseError(unknown.stderr).code, 'TEMPLATE_UNKNOWN');
  assert.equal(existsSync(unknownRoot), false);

  const root = tempDir(t);
  const sentinel = join(root, 'keep.txt');
  writeFileSync(sentinel, 'keep me');
  const nonEmpty = runCli(['init', root, '--template', 'starter-humanoid']);
  assert.equal(nonEmpty.status, 2, nonEmpty.stderr);
  assert.equal(nonEmpty.stdout, '');
  assert.equal(parseError(nonEmpty.stderr).code, 'INIT_DIR_NOT_EMPTY');
  assert.equal(readFileSync(sentinel, 'utf8'), 'keep me');
  assert.equal(existsSync(join(root, 'character.json')), false);
  assert.deepEqual(readdirSync(root), ['keep.txt']);

  const missingTemplate = runCli(['init', join(parent, 'missing-template')]);
  assert.equal(missingTemplate.status, 1, missingTemplate.stderr);
  assert.equal(missingTemplate.stdout, '');
  assert.equal(parseError(missingTemplate.stderr).code, 'USAGE');

  const missingDir = runCli(['init', '--template', 'starter-humanoid']);
  assert.equal(missingDir.status, 1, missingDir.stderr);
  assert.equal(parseError(missingDir.stderr).code, 'USAGE');
});
