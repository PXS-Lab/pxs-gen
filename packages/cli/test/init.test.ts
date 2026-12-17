import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { compileV2Character } from '@pxs-gen/pixel';
import { canonicalStringify, validateV2Bundle, type V2Bundle } from '@pxs-gen/protocol';
import { CharacterWorkspace, WorkspaceError, readTemplate } from '@pxs-gen/workspace';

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

test('init defaults to humanoid-64 and writes a canonical complete self-contained starter bundle with an init checkpoint', async (t: TestContext) => {
  const root = join(tempDir(t), 'workspace');
  const output = await initWorkspace([root]);
  assert.equal(output.exitCode, 0);
  assert.deepEqual(output.result, {
    path: root,
    template: 'humanoid-64',
    revision: 1,
    checkpoints: [{ id: 'checkpoint-1', name: 'init', revision: 1, files: ['character.json'] }],
  });
  assert.deepEqual(readdirSync(root).filter((name) => name !== '.pxs-gen').sort(), ['character.json']);

  const raw = readFileSync(join(root, 'character.json'), 'utf8');
  const bundle = JSON.parse(raw) as V2Bundle;
  assert.equal(raw, canonicalStringify(bundle));
  assert.equal(bundle.schemaVersion, 'pxs-gen/2.0');
  assert.equal(bundle.id, 'starter-humanoid');
  assert.equal(bundle.base, 'humanoid-64');
  assert.equal(bundle.actionLib, '1.0.0');
  const template = JSON.parse((await readTemplate('humanoid-64'))['character.json']!) as V2Bundle;
  assert.deepEqual(bundle.parts, template.parts);
  for (const slot of ['head', 'torso', 'bust', 'arms', 'legs', 'hair'] as const) {
    assert.ok(bundle.parts[slot], `starter bundle includes ${slot}`);
  }
  assert.deepEqual(validateV2Bundle(bundle), { ok: true, issues: [] });
  const character = compileV2Character(bundle);
  assert.deepEqual(character.diagnostics.filter((entry) => entry.severity === 'error'), []);
  assert.equal(Object.keys(character.frames).length, 28);

  const workspace = await CharacterWorkspace.open(root);
  assert.equal(workspace.revision, 1);
  assert.deepEqual(workspace.validate({ strict: true }), { ok: true, issues: [] });
  assert.deepEqual(workspace.listCheckpoints(), [{ id: 'checkpoint-1', name: 'init', revision: 1, files: ['character.json'] }]);
});

test('init CLI accepts --template humanoid-64 explicitly and filters template files to character.json', async (t: TestContext) => {
  const root = join(tempDir(t), 'workspace');
  const files: Record<string, string> = {
    'character.json': canonicalStringify(fixtureBundle()),
    'LICENSE-MANIFEST.json': JSON.stringify({ schema: 'pxs-gen/license-manifest/1', license: 'MIT' }),
    'parts/head.json': JSON.stringify({ id: 'head' }),
  };
  const output = await initWorkspace([root, '--template', 'humanoid-64'], async (id) => {
    assert.equal(id, 'humanoid-64');
    return files;
  });
  assert.equal(output.exitCode, 0);
  assert.ok(typeof output.result === 'object' && output.result !== null && 'template' in output.result);
  assert.equal(output.result.template, 'humanoid-64');
  assert.deepEqual(readdirSync(root).filter((name) => name !== '.pxs-gen').sort(), ['character.json']);
  assert.equal(existsSync(join(root, 'LICENSE-MANIFEST.json')), false);
  assert.equal(existsSync(join(root, 'parts')), false);

  const explicitRoot = join(tempDir(t), 'explicit');
  const child = runCli(['init', explicitRoot, '--template', 'humanoid-64']);
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stderr, '');
  const explicitResult: unknown = JSON.parse(child.stdout);
  assert.ok(typeof explicitResult === 'object' && explicitResult !== null && 'template' in explicitResult);
  assert.equal(explicitResult.template, 'humanoid-64');
  assert.equal(readFileSync(join(explicitRoot, 'character.json'), 'utf8').includes('"actionLib":"1.0.0"'), true);
});

test('init rejects templates without character.json before creating the directory', async (t: TestContext) => {
  const root = join(tempDir(t), 'workspace');
  await assert.rejects(
    () => initWorkspace([root], async () => ({
      'LICENSE-MANIFEST.json': '{}',
      'parts/head.json': '{}',
    })),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'WORKSPACE_INVALID',
  );
  assert.equal(existsSync(root), false);
});

test('init CLI reports TEMPLATE_UNKNOWN, refuses non-empty directories and rejects removed flags with USAGE', (t: TestContext) => {
  const parent = tempDir(t);
  for (const template of ['unknown', 'starter-humanoid']) {
    const unknownRoot = join(parent, `unknown-${template}`);
    const unknown = runCli(['init', unknownRoot, '--template', template]);
    assert.equal(unknown.status, 2, unknown.stderr);
    assert.equal(unknown.stdout, '');
    assert.equal(parseError(unknown.stderr).code, 'TEMPLATE_UNKNOWN');
    assert.equal(existsSync(unknownRoot), false);
  }

  const root = tempDir(t);
  const sentinel = join(root, 'keep.txt');
  writeFileSync(sentinel, 'keep me');
  const nonEmpty = runCli(['init', root]);
  assert.equal(nonEmpty.status, 2, nonEmpty.stderr);
  assert.equal(nonEmpty.stdout, '');
  assert.equal(parseError(nonEmpty.stderr).code, 'INIT_DIR_NOT_EMPTY');
  assert.equal(readFileSync(sentinel, 'utf8'), 'keep me');
  assert.equal(existsSync(join(root, 'character.json')), false);
  assert.deepEqual(readdirSync(root), ['keep.txt']);

  const missingDir = runCli(['init']);
  assert.equal(missingDir.status, 1, missingDir.stderr);
  assert.equal(parseError(missingDir.stderr).code, 'USAGE');

  const extraDir = runCli(['init', join(parent, 'one'), join(parent, 'two')]);
  assert.equal(extraDir.status, 1, extraDir.stderr);
  assert.equal(parseError(extraDir.stderr).code, 'USAGE');

  const removedFlag = runCli(['init', join(parent, 'removed'), '--template', 'humanoid-64', '--craft']);
  assert.equal(removedFlag.status, 1, removedFlag.stderr);
  assert.equal(removedFlag.stdout, '');
  assert.equal(parseError(removedFlag.stderr).code, 'USAGE');

  const missingTemplateValue = runCli(['init', join(parent, 'missing-value'), '--template']);
  assert.equal(missingTemplateValue.status, 1, missingTemplateValue.stderr);
  assert.equal(parseError(missingTemplateValue.stderr).code, 'USAGE');
});
