import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { canonicalStringify } from '@pxs-gen/protocol';
import type { ExportManifest } from '@pxs-gen/workspace';

import { fixtureBundle } from '../../workspace/test/fixtures.ts';
import { initWorkspace } from '../src/init.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');

function runCli(args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function tempDir(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-export-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function assertSuccess(child: SpawnSyncReturns<string>): ExportManifest {
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const result: unknown = JSON.parse(child.stdout);
  assert.equal(child.stdout, `${canonicalStringify(result)}\n`);
  return result as ExportManifest;
}

test('export on an init workspace writes PNG, GIF, engine metadata and manifest', async (t: TestContext) => {
  const root = join(tempDir(t), 'workspace');
  await initWorkspace([root]);
  const out = join(tempDir(t), 'out');
  const manifest = assertSuccess(runCli([
    'export', root, '--out', out, '--formats', 'png,gif,aseprite,texturepacker,godot,manifest', '--actions', 'idle',
  ]));
  assert.equal(manifest.schema, 'pxs-gen/export-manifest/1');
  assert.equal(manifest.bundleId, 'starter-humanoid');
  assert.equal(readFileSync(join(out, 'starter-humanoid.export.json'), 'utf8'), canonicalStringify(manifest));
  for (const file of [
    'starter-humanoid-idle.png',
    'starter-humanoid-idle.gif',
    'starter-humanoid.aseprite.json',
    'starter-humanoid.texturepacker.json',
    'starter-humanoid.godot.tres',
    'starter-humanoid.export.json',
  ]) {
    assert.equal(existsSync(join(out, file)), true, `export writes ${file}`);
  }
});

test('export reads a bundle file without creating .pxs-gen state', (t: TestContext) => {
  const root = tempDir(t);
  const bundlePath = join(root, 'test-hero.json');
  const out = join(root, 'out');
  writeFileSync(bundlePath, canonicalStringify(fixtureBundle()), 'utf8');
  const manifest = assertSuccess(runCli(['export', bundlePath, '--out', out, '--formats', 'png,manifest']));
  assert.equal(manifest.bundleId, 'test-hero');
  assert.equal(existsSync(join(out, 'test-hero.png')), true);
  assert.equal(existsSync(join(root, '.pxs-gen')), false);
});

test('export rejects unknown options and writes nothing on action errors', (t: TestContext) => {
  const root = tempDir(t);
  const bundlePath = join(root, 'test-hero.json');
  writeFileSync(bundlePath, canonicalStringify(fixtureBundle()), 'utf8');
  const usage = runCli(['export', bundlePath, '--out', join(root, 'a'), '--bogus']);
  assert.equal(usage.status, 1, usage.stderr);
  assert.equal((JSON.parse(usage.stderr) as { code: string }).code, 'USAGE');

  const unknown = runCli(['export', bundlePath, '--out', join(root, 'b'), '--formats', 'manifest', '--actions', 'fly']);
  assert.equal(unknown.status, 2, unknown.stderr);
  const error = JSON.parse(unknown.stderr) as { code: string };
  assert.equal(error.code, 'ACTION_UNKNOWN');
});
