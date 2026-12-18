import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { canonicalStringify, type V2Bundle } from '@pxs-gen/protocol';
import { CharacterWorkspace, readTemplate } from '@pxs-gen/workspace';

import { fixtureBundle } from '../../workspace/test/fixtures.ts';
import { initWorkspace } from '../src/init.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');

function runCli(args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function tempDir(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-init-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test('init writes the canonical humanoid-64 starter bundle', async (t: TestContext) => {
  const root = join(tempDir(t), 'workspace');
  const output = await initWorkspace([root]);
  assert.equal(output.exitCode, 0);
  assert.deepEqual(output.result, { path: root, template: 'humanoid-64', revision: 1 });
  assert.deepEqual(readdirSync(root).filter((name) => name !== '.pxs-gen').sort(), ['character.json']);

  const raw = readFileSync(join(root, 'character.json'), 'utf8');
  const bundle = JSON.parse(raw) as V2Bundle;
  assert.equal(raw, canonicalStringify(bundle));
  assert.equal(bundle.id, 'starter-humanoid');
  const template = JSON.parse((await readTemplate('humanoid-64'))['character.json']!) as V2Bundle;
  assert.deepEqual(bundle.parts, template.parts);
  const workspace = await CharacterWorkspace.open(root);
  assert.equal(workspace.revision, 1);

  const explicitRoot = join(tempDir(t), 'explicit');
  const child = runCli(['init', explicitRoot, '--template', 'humanoid-64']);
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stderr, '');
  assert.equal((JSON.parse(child.stdout) as { template: string }).template, 'humanoid-64');
  assert.equal(existsSync(join(explicitRoot, 'character.json')), true);
});

test('init rejects a template without character.json before creating the directory', async (t: TestContext) => {
  const root = join(tempDir(t), 'workspace');
  await assert.rejects(
    () => initWorkspace([root], async () => ({ 'parts/head.json': '{}' })),
    { code: 'WORKSPACE_INVALID' },
  );
  assert.equal(existsSync(root), false);
});

test('init CLI reports TEMPLATE_UNKNOWN and refuses non-empty directories', (t: TestContext) => {
  const root = join(tempDir(t), 'workspace');
  const known = runCli(['init', join(root, 'a'), '--template', 'unknown']);
  assert.equal(known.status, 2, known.stderr);
  assert.equal((JSON.parse(known.stderr) as { code: string }).code, 'TEMPLATE_UNKNOWN');

  const nonEmpty = join(tempDir(t), 'nonempty');
  assert.equal(runCli(['init', nonEmpty]).status, 0);
  const again = runCli(['init', nonEmpty]);
  assert.equal(again.status, 2, again.stderr);
  assert.equal((JSON.parse(again.stderr) as { code: string }).code, 'INIT_DIR_NOT_EMPTY');

  const missing = runCli(['init']);
  assert.equal(missing.status, 1, missing.stderr);
  assert.equal((JSON.parse(missing.stderr) as { code: string }).code, 'USAGE');
});
