import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { canonicalStringify, type V2Bundle } from '@pxs-gen/protocol';
import { CharacterWorkspace } from '@pxs-gen/workspace';
import type { ExportManifest } from '@pxs-gen/workspace';

import { fixtureBundle, workspaceFiles } from '../../workspace/test/fixtures.ts';
import { initWorkspace } from '../src/init.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const WAVE_EXTENSION = join(REPO_ROOT, 'packages/workspace/test/fixtures/export-wave.json');

function runCli(args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function parseError(stderr: string): { code: string; message: string; details: unknown } {
  const lines = stderr.trimEnd().split('\n');
  assert.equal(lines.length, 1, `expected a single canonical stderr line: ${stderr}`);
  const error = JSON.parse(stderr) as { code: string; message: string; details: unknown };
  assert.equal(stderr, `${canonicalStringify(error)}\n`);
  assert.deepEqual(Object.keys(error).sort(), ['code', 'details', 'message']);
  assert.equal(typeof error.code, 'string');
  assert.equal(typeof error.message, 'string');
  assert.ok(Object.hasOwn(error, 'details'));
  return error;
}

function assertSuccess(child: SpawnSyncReturns<string>): ExportManifest {
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const result: unknown = JSON.parse(child.stdout);
  assert.equal(child.stdout, `${canonicalStringify(result)}\n`);
  return result as ExportManifest;
}

function tempDir(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-export-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

async function makeWorkspace(t: TestContext, bundle: V2Bundle = fixtureBundle()): Promise<string> {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-export-ws-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  await CharacterWorkspace.create(root, workspaceFiles(bundle));
  return root;
}

test('export succeeds on a fresh init workspace and prints the manifest written to <bundleId>.export.json', async (t: TestContext) => {
  const root = join(tempDir(t), 'workspace');
  await initWorkspace([root]);
  const out = join(tempDir(t), 'out');
  const manifest = assertSuccess(runCli(['export', root, '--out', out, '--actions', 'idle']));
  assert.equal(manifest.schema, 'pxs-gen/export-manifest/1');
  assert.equal(manifest.bundleId, 'starter-humanoid');
  assert.deepEqual(manifest.sheet, {
    file: 'starter-humanoid-idle.png',
    layout: 'strip',
    width: manifest.actions[0]!.frames.length * 64,
    height: 64,
  });
  assert.deepEqual(manifest.options, {
    facing: 'e',
    hideEquipment: false,
    scale: 1,
    padding: 0,
    background: 'transparent',
    actions: ['idle'],
    extensions: [],
  });
  assert.equal(readFileSync(join(out, 'starter-humanoid.export.json'), 'utf8'), canonicalStringify(manifest));
  for (const file of [
    'starter-humanoid-idle.png',
    'starter-humanoid-idle.gif',
    'idle/000.png',
    'starter-humanoid.aseprite.json',
    'starter-humanoid.texturepacker.json',
    'starter-humanoid.godot.tres',
    'starter-humanoid.export.json',
  ]) {
    assert.equal(existsSync(join(out, file)), true, `default formats write ${file}`);
  }
});

test('a positional .json bundle file is read-only and creates no .pxs-gen directory', (t: TestContext) => {
  const root = tempDir(t);
  const bundlePath = join(root, 'test-hero.json');
  writeFileSync(bundlePath, canonicalStringify(fixtureBundle()));
  const out = join(root, 'out');
  const manifest = assertSuccess(runCli(['export', bundlePath, '--out', out, '--formats', 'png,manifest']));
  assert.equal(manifest.bundleId, 'test-hero');
  assert.deepEqual(readdirSync(root).sort(), ['out', 'test-hero.json']);
  assert.equal(existsSync(join(root, '.pxs-gen')), false);
  assert.equal(existsSync(join(out, 'test-hero.png')), true);
});

test('export options apply actions, scale, padding, facing, hide-equipment and background geometry', async (t: TestContext) => {
  const root = await makeWorkspace(t);
  const out = join(tempDir(t), 'out');
  const manifest = assertSuccess(runCli([
    'export', root, '--out', out, '--formats', 'png,manifest',
    '--actions', 'walk,run', '--scale', '4', '--padding', '2', '--facing', 'w', '--hide-equipment', '--bg', '#101010',
  ]));
  assert.deepEqual(manifest.options, {
    facing: 'w',
    hideEquipment: true,
    scale: 4,
    padding: 2,
    background: '#101010',
    actions: ['walk', 'run'],
    extensions: [],
  });
  const maxFrames = Math.max(...manifest.actions.map((action) => action.frames.length));
  assert.deepEqual(manifest.sheet, {
    file: 'test-hero.png',
    layout: 'grid',
    width: maxFrames * 256 + (maxFrames - 1) * 2,
    height: 2 * 256 + 2,
  });
  const rowTwo = manifest.actions[1]!.frames[0]!;
  assert.deepEqual(rowTwo.rect, { x: 0, y: 258, w: 256, h: 256 });
  assert.equal(existsSync(join(out, 'test-hero.png')), true);
});

test('--extension adds extension actions in export order after preset actions', async (t: TestContext) => {
  const root = await makeWorkspace(t);
  const out = join(tempDir(t), 'out');
  const manifest = assertSuccess(runCli([
    'export', root, '--out', out, '--formats', 'manifest',
    '--actions', 'wave,idle', '--extension', WAVE_EXTENSION,
  ]));
  assert.deepEqual(manifest.options.actions, ['idle', 'wave']);
  assert.deepEqual(manifest.options.extensions, ['wave']);
  assert.deepEqual(manifest.actions.map((action) => [action.id, action.source, action.loop]), [
    ['idle', 'preset', true],
    ['wave', 'extension', false],
  ]);
});

test('metadata-only formats include the sheet PNG automatically while manifest-only omits it', async (t: TestContext) => {
  const root = await makeWorkspace(t);
  const metadataOut = join(tempDir(t), 'metadata');
  const metadata = assertSuccess(runCli([
    'export', root, '--out', metadataOut, '--formats', 'aseprite', '--actions', 'idle',
  ]));
  assert.deepEqual(metadata.sheet, {
    file: 'test-hero-idle.png',
    layout: 'strip',
    width: metadata.actions[0]!.frames.length * 64,
    height: 64,
  });
  assert.equal(metadata.files.some((file) => file.path === 'test-hero-idle.png'), true);
  assert.equal(existsSync(join(metadataOut, 'test-hero-idle.png')), true);
  const aseprite = JSON.parse(readFileSync(join(metadataOut, 'test-hero.aseprite.json'), 'utf8')) as {
    meta: { image: string };
  };
  assert.equal(aseprite.meta.image, 'test-hero-idle.png');

  const manifestOut = join(tempDir(t), 'manifest');
  const manifestOnly = assertSuccess(runCli([
    'export', root, '--out', manifestOut, '--formats', 'manifest', '--actions', 'idle',
  ]));
  assert.equal(manifestOnly.sheet, null);
  assert.deepEqual(manifestOnly.files, []);
  assert.equal(existsSync(join(manifestOut, 'test-hero-idle.png')), false);
});

test('export usage errors exit 1 with canonical JSON stderr', async (t: TestContext) => {
  const root = await makeWorkspace(t);
  const out = join(tempDir(t), 'out');
  const cases: string[][] = [
    ['export', root, '--out', out, '--bogus'],
    ['export', root, '--out', out, '--scale', '1', '--scale', '2'],
    ['export', root, '--out', out, '--scale', '3'],
    ['export', root, '--out', out, '--padding', '17'],
    ['export', root, '--out', out, '--bg', '#12345'],
    ['export', root, '--out', out, '--bg', '#zzzzzz'],
    ['export', root, '--out', out, '--formats', ''],
    ['export', root, '--out', out, '--actions', ''],
    ['export', root, '--out', out, '--facing', 'north'],
    ['export', '--out', out],
    ['export', root],
  ];
  for (const args of cases) {
    const child = runCli(args);
    assert.equal(child.status, 1, `${args.join(' ')}: ${child.stderr}`);
    assert.equal(child.stdout, '');
    assert.equal(parseError(child.stderr).code, 'USAGE', args.join(' '));
  }
});

test('export input errors exit 2 for unknown actions, unknown formats and non-empty output directories', async (t: TestContext) => {
  const root = await makeWorkspace(t);
  const unknownAction = runCli(['export', root, '--out', join(tempDir(t), 'a'), '--formats', 'manifest', '--actions', 'fly']);
  assert.equal(unknownAction.status, 2, unknownAction.stderr);
  assert.equal(parseError(unknownAction.stderr).code, 'ACTION_UNKNOWN');

  const unknownFormat = runCli(['export', root, '--out', join(tempDir(t), 'b'), '--formats', 'png,bmp']);
  assert.equal(unknownFormat.status, 2, unknownFormat.stderr);
  assert.equal(parseError(unknownFormat.stderr).code, 'INPUT_INVALID');

  const occupied = join(tempDir(t), 'occupied');
  mkdirSync(occupied, { recursive: true });
  writeFileSync(join(occupied, 'existing.txt'), 'keep');
  const notEmpty = runCli(['export', root, '--out', occupied, '--formats', 'manifest']);
  assert.equal(notEmpty.status, 2, notEmpty.stderr);
  assert.equal(parseError(notEmpty.stderr).code, 'EXPORT_OUT_NOT_EMPTY');
  assert.deepEqual(readdirSync(occupied), ['existing.txt']);
});

test('export exits 3 with issues for malformed inline actionExtensions and writes no files', (t: TestContext) => {
  const root = tempDir(t);
  const malformed = join(root, 'malformed-inline.json');
  writeFileSync(malformed, canonicalStringify({ ...fixtureBundle(), actionExtensions: [null] }));
  const out = join(root, 'out');
  const child = runCli(['export', malformed, '--out', out, '--formats', 'manifest']);
  assert.equal(child.status, 3, child.stderr);
  assert.equal(child.stdout, '');
  const error = parseError(child.stderr);
  assert.equal(error.code, 'VALIDATION_FAILED');
  const details = error.details;
  assert.ok(typeof details === 'object' && details !== null && 'issues' in details);
  assert.ok(Array.isArray(details.issues) && details.issues.length > 0);
  assert.equal(existsSync(out), false);
});

test('export rejects ZIP archives above the size limit with exit 2 and writes no files', (t: TestContext) => {
  const root = tempDir(t);
  const huge = join(root, 'huge-extension-name.json');
  const wave = JSON.parse(readFileSync(WAVE_EXTENSION, 'utf8')) as Record<string, unknown>;
  const bundle = {
    ...fixtureBundle(),
    actionExtensions: [{ ...wave, name: 'a'.repeat(16 * 1024 * 1024) }],
  };
  writeFileSync(huge, canonicalStringify(bundle));
  const out = join(root, 'out');
  const child = runCli(['export', huge, '--out', out, '--formats', 'zip']);
  assert.equal(child.status, 2, child.stderr);
  assert.equal(child.stdout, '');
  const error = parseError(child.stderr);
  assert.equal(error.code, 'ZIP_TOO_LARGE');
  assert.equal(existsSync(out), false);
});

test('export exits 3 for an invalid bundle', (t: TestContext) => {
  const root = tempDir(t);
  const broken = join(root, 'broken.json');
  writeFileSync(broken, canonicalStringify({ schemaVersion: 'pxs-gen/2.0', id: 'broken' }));
  const child = runCli(['export', broken, '--out', join(root, 'out'), '--formats', 'manifest']);
  assert.equal(child.status, 3, child.stderr);
  assert.equal(child.stdout, '');
  const error = parseError(child.stderr);
  assert.equal(error.code, 'VALIDATION_FAILED');
  assert.ok(typeof error.details === 'object' && error.details !== null && 'issues' in error.details);
  assert.ok(Array.isArray(error.details.issues));
});
