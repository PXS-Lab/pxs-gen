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
import { CharacterWorkspace } from '@pxs-gen/workspace';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const PACK_ROOT = resolve(REPO_ROOT, 'fixtures/starter-humanoid');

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

test('init --template starter-humanoid creates a revision 1 workspace with an init checkpoint', async (t: TestContext) => {
  const root = join(tempDir(t), 'workspace');
  const child = runCli(['init', '--template', 'starter-humanoid', root]);
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stderr, '');
  const output = JSON.parse(child.stdout) as { path: string; template: string; revision: number; checkpoints: Array<{ id: string; name: string | null; revision: number; files: string[] }> };
  assert.equal(child.stdout, `${canonicalStringify(output)}\n`);
  assert.equal(output.path, root);
  assert.equal(output.template, 'starter-humanoid');
  assert.equal(output.revision, 1);
  assert.equal(output.checkpoints.length, 1);
  assert.equal(output.checkpoints[0].id, 'checkpoint-1');
  assert.equal(output.checkpoints[0].name, 'init');
  assert.equal(output.checkpoints[0].revision, 1);
  assert.ok(output.checkpoints[0].files.includes('character.json'));
  assert.ok(output.checkpoints[0].files.includes('bt.json'));

  const workspace = await CharacterWorkspace.open(root);
  assert.equal(workspace.revision, 1);
  assert.deepEqual(workspace.listCheckpoints().map(({ id, name }) => ({ id, name })), [{ id: 'checkpoint-1', name: 'init' }]);
  assert.equal(workspace.validate({ strict: true }).ok, true);
  assert.deepEqual(readdirSync(join(root, 'parts')).sort(), ['arms.json', 'head.json', 'legs.json', 'torso.json']);
  assert.equal(readFileSync(join(root, 'LICENSE-MANIFEST.json'), 'utf8'), readFileSync(join(PACK_ROOT, 'LICENSE-MANIFEST.json'), 'utf8'));
});

test('init refuses a non-empty directory without changing it', (t: TestContext) => {
  const root = tempDir(t);
  const sentinel = join(root, 'keep.txt');
  writeFileSync(sentinel, 'keep me');
  const child = runCli(['init', root, '--template', 'starter-humanoid']);
  assert.equal(child.status, 2, child.stderr);
  assert.equal(child.stdout, '');
  assert.equal(parseError(child.stderr).code, 'INIT_DIR_NOT_EMPTY');
  assert.equal(readFileSync(sentinel, 'utf8'), 'keep me');
  assert.equal(existsSync(join(root, 'character.json')), false);
  assert.deepEqual(readdirSync(root), ['keep.txt']);
});

test('init refuses an unknown template without creating the directory', (t: TestContext) => {
  const root = join(tempDir(t), 'workspace');
  const child = runCli(['init', '--template', 'unknown', root]);
  assert.equal(child.status, 2, child.stderr);
  assert.equal(child.stdout, '');
  assert.equal(parseError(child.stderr).code, 'TEMPLATE_UNKNOWN');
  assert.equal(existsSync(root), false);
});
