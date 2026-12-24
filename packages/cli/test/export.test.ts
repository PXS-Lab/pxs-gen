import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import * as workspace from '@pxs-gen/workspace';
import type { RigExportManifest } from '@pxs-gen/workspace';

function canonicalStringify(value: unknown): string {
  const fn: unknown = Reflect.get(workspace, 'canonicalStringify');
  assert.equal(typeof fn, 'function', 'missing @pxs-gen/workspace export: canonicalStringify');
  return (fn as (value: unknown) => string)(value);
}

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const RIG_PATH = resolve(REPO_ROOT, 'packages/workspace/rigs/cozy_48_pilot/rig.json');

function runCli(args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function tempDir(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-export-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function errorCode(stderr: string): string {
  const parsed: unknown = JSON.parse(stderr);
  assert.ok(parsed !== null && typeof parsed === 'object' && 'code' in parsed && typeof parsed.code === 'string', stderr);
  return parsed.code;
}

function assertSuccess(child: SpawnSyncReturns<string>): RigExportManifest {
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const result: unknown = JSON.parse(child.stdout);
  assert.equal(child.stdout, `${canonicalStringify(result)}\n`);
  return result as RigExportManifest;
}

test('rig export defaults to indexed and lut outputs and returns the rig manifest', (t: TestContext) => {
  const out = join(tempDir(t), 'out');
  const manifest = assertSuccess(runCli(['export', RIG_PATH, '--out', out]));
  assert.equal(manifest.schema, 'pxs-gen/rig-export-manifest/1');
  assert.equal(manifest.rigId, 'cozy_48_pilot');
  assert.equal(manifest.sheet, null);
  assert.equal(manifest.actions.length, 1);
  assert.equal(manifest.actions[0]!.strip, null);
  assert.equal(manifest.actions[0]!.gif, null);
  assert.equal(manifest.palettes.original!.lut, 'cozy_48_pilot-palette-S-original.png');
  assert.equal(manifest.palettes.original!.indexed.walk, 'cozy_48_pilot-walk-S-original-indexed.png');
  assert.ok(manifest.files.length > 0);
  for (const file of manifest.files) {
    assert.equal(existsSync(join(out, file.path)), true, file.path);
    assert.ok(file.path.endsWith('-indexed.png') || file.path.includes('-palette'), file.path);
  }
  assert.equal(existsSync(join(out, 'cozy_48_pilot-S.export.json')), false);
});

test('rig export reads a bundle file without creating .pxs-gen state', (t: TestContext) => {
  const root = tempDir(t);
  const bundlePath = join(root, 'cozy_48_pilot.json');
  writeFileSync(bundlePath, readFileSync(RIG_PATH));
  const out = join(root, 'out');
  const manifest = assertSuccess(runCli(['export', bundlePath, '--out', out, '--formats', 'png,manifest']));
  assert.equal(manifest.schema, 'pxs-gen/rig-export-manifest/1');
  assert.equal(manifest.rigId, 'cozy_48_pilot');
  assert.equal(manifest.sheet?.file, 'cozy_48_pilot-S-sheet.png');
  assert.equal(existsSync(join(out, 'cozy_48_pilot-S-sheet.png')), true);
  assert.equal(readFileSync(join(out, 'cozy_48_pilot-S.export.json'), 'utf8'), canonicalStringify(manifest));
  assert.equal(existsSync(join(root, '.pxs-gen')), false);
});

test('rig export rejects non-rig bundles and workspaces with INPUT_INVALID', (t: TestContext) => {
  const root = tempDir(t);
  const bundlePath = join(root, 'legacy.json');
  writeFileSync(bundlePath, canonicalStringify({ id: 'legacy', schemaVersion: 'pxs-gen/2.0' }), 'utf8');
  const bundleOut = join(root, 'bundle-out');
  const bundle = runCli(['export', bundlePath, '--out', bundleOut]);
  assert.equal(bundle.status, 2, bundle.stderr || bundle.stdout);
  assert.equal(bundle.stdout, '');
  assert.equal(errorCode(bundle.stderr), 'INPUT_INVALID');
  assert.equal(existsSync(bundleOut), false);

  const dirPath = join(root, 'workspace');
  mkdirSync(dirPath);
  const dirOut = join(root, 'dir-out');
  const dir = runCli(['export', dirPath, '--out', dirOut]);
  assert.equal(dir.status, 2, dir.stderr || dir.stdout);
  assert.equal(dir.stdout, '');
  assert.equal(errorCode(dir.stderr), 'INPUT_INVALID');
  assert.equal(existsSync(dirOut), false);
});

test('export rejects unknown options with USAGE and unknown rig actions with ACTION_UNKNOWN without writing output', (t: TestContext) => {
  const root = tempDir(t);
  const usage = runCli(['export', RIG_PATH, '--out', join(root, 'a'), '--bogus']);
  assert.equal(usage.status, 1, usage.stderr);
  assert.equal(errorCode(usage.stderr), 'USAGE');
  assert.equal(existsSync(join(root, 'a')), false);

  const unknown = runCli(['export', RIG_PATH, '--out', join(root, 'b'), '--formats', 'manifest', '--actions', 'fly']);
  assert.equal(unknown.status, 2, unknown.stderr);
  assert.equal(errorCode(unknown.stderr), 'ACTION_UNKNOWN');
  assert.equal(existsSync(join(root, 'b')), false);
});

test('rig export accepts .pxsrig bundles and resolves workspace directories with rig.json or one top-level .pxsrig', (t: TestContext) => {
  const root = tempDir(t);
  const bundleBytes = readFileSync(RIG_PATH);
  const bundleText = bundleBytes.toString('utf8');

  const pxsrigPath = join(root, 'cozy_48_pilot.pxsrig');
  writeFileSync(pxsrigPath, bundleBytes);
  const direct = assertSuccess(runCli(['export', pxsrigPath, '--out', join(root, 'out-pxsrig'), '--formats', 'manifest']));
  assert.equal(direct.rigId, 'cozy_48_pilot');

  const singleDir = join(root, 'single-workspace');
  mkdirSync(join(singleDir, 'nested'), { recursive: true });
  writeFileSync(join(singleDir, 'cozy_48_pilot.pxsrig'), bundleBytes);
  writeFileSync(join(singleDir, 'nested', 'ignored.pxsrig'), bundleBytes);
  const single = assertSuccess(runCli(['export', singleDir, '--out', join(root, 'out-single'), '--formats', 'manifest']));
  assert.equal(single.rigId, 'cozy_48_pilot', 'directory mode uses the single top-level .pxsrig');

  const preferDir = join(root, 'prefer-workspace');
  mkdirSync(preferDir, { recursive: true });
  const variant = { ...(JSON.parse(bundleText) as Record<string, unknown>), id: 'pxsrig_variant' };
  writeFileSync(join(preferDir, 'rig.json'), bundleBytes);
  writeFileSync(join(preferDir, 'variant.pxsrig'), JSON.stringify(variant));
  const preferred = assertSuccess(runCli(['export', preferDir, '--out', join(root, 'out-prefer'), '--formats', 'manifest']));
  assert.equal(preferred.rigId, 'cozy_48_pilot', 'directory mode prefers rig.json over *.pxsrig');

  const multiDir = join(root, 'multi-workspace');
  mkdirSync(multiDir, { recursive: true });
  writeFileSync(join(multiDir, 'a.pxsrig'), bundleBytes);
  writeFileSync(join(multiDir, 'b.pxsrig'), bundleBytes);
  const multi = runCli(['export', multiDir, '--out', join(root, 'out-multi')]);
  assert.equal(multi.status, 2, multi.stderr || multi.stdout);
  assert.equal(multi.stdout, '');
  assert.equal(errorCode(multi.stderr), 'INPUT_INVALID');
  assert.match(multi.stderr, /multiple \.pxsrig/);
  assert.match(multi.stderr, /explicit/);
  assert.equal(existsSync(join(root, 'out-multi')), false);

  const emptyDir = join(root, 'empty-workspace');
  mkdirSync(emptyDir, { recursive: true });
  const empty = runCli(['export', emptyDir, '--out', join(root, 'out-empty')]);
  assert.equal(empty.status, 2, empty.stderr || empty.stdout);
  assert.equal(errorCode(empty.stderr), 'INPUT_INVALID');
  assert.match(empty.stderr, /explicit/);
  assert.equal(existsSync(join(root, 'out-empty')), false);
});
