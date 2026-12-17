import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { canonicalStringify, type V2Bundle } from '@pxs-gen/protocol';
import { CharacterWorkspace, decodePng } from '@pxs-gen/workspace';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const STARTER_DIR = resolve(REPO_ROOT, 'fixtures/starter-humanoid');
const HAIR_PNG = resolve(REPO_ROOT, 'packages/workspace/test/fixtures/import/hair-64.png');
// Each example supplies one head-layer default-only slot; torso layers cannot pass
// the protected-joint gate when a full-character render is cropped into them.
const ROUND_TRIP_SLOTS: Readonly<Record<string, readonly string[]>> = {
  knight: ['helmet'],
  mage: ['hair'],
  rogue: ['hair'],
  engineer: ['helmet'],
  archer: ['hair'],
};

function runCli(args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function tempDir(t: TestContext, prefix = 'pxs-gen-cli-import-'): string {
  const root = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function parseStdout(child: SpawnSyncReturns<string>): Record<string, unknown> {
  const payload = JSON.parse(child.stdout) as Record<string, unknown>;
  assert.equal(child.stdout, `${canonicalStringify(payload)}\n`);
  return payload;
}

function parseError(stderr: string): { code: string; message: string; details: unknown } {
  const error = JSON.parse(stderr) as { code: string; message: string; details: unknown };
  assert.equal(stderr, `${canonicalStringify(error)}\n`);
  return error;
}

for (const [name, slots] of Object.entries(ROUND_TRIP_SLOTS)) {
  test(`round trip ${name}: render idle frame 0 -> import -> validate --strict -> qa-fidelity --strict`, (t: TestContext) => {
    const root = tempDir(t);
    const sourceDir = join(root, 'source');
    mkdirSync(sourceDir, { recursive: true });
    writeFileSync(
      join(sourceDir, 'character.json'),
      readFileSync(resolve(REPO_ROOT, 'examples/characters', name, 'character.json')),
    );
    const renderPath = join(root, 'render.png');
    const render = runCli([
      'render', sourceDir,
      '--action', 'idle', '--frame', '0', '--out', renderPath,
    ]);
    assert.equal(render.status, 0, render.stderr);
    const decoded = decodePng(readFileSync(renderPath));
    assert.equal(decoded.width, 256);
    assert.equal(decoded.height, 256);

    const outPath = join(root, `${name}-variant.json`);
    const parts = slots.map((slot) => `${slot}=${renderPath}`).join(',');
    const imported = runCli([
      'import', STARTER_DIR,
      '--parts', parts,
      '--id', `${name}-variant`,
      '--out', outPath,
    ]);
    assert.equal(imported.status, 0, imported.stderr);
    assert.equal(imported.stderr, '');
    const payload = parseStdout(imported);
    assert.equal(payload.ok, true);
    assert.ok(Array.isArray(payload.diagnostics));
    assert.ok(payload.diagnostics.every((diagnostic) =>
      typeof diagnostic === 'object' && diagnostic !== null
      && 'code' in diagnostic
      && (diagnostic.code === 'IMPORT_DRIFT' || diagnostic.code === 'IMPORT_OVERFLOW')));
    assert.equal(payload.written, outPath);
    assert.ok(Array.isArray(payload.parts) && payload.parts.length >= slots.length);

    const fresh = join(root, 'workspace');
    mkdirSync(fresh, { recursive: true });
    writeFileSync(join(fresh, 'character.json'), readFileSync(outPath));
    const validated = runCli(['validate', fresh, '--strict']);
    assert.equal(validated.status, 0, validated.stderr || validated.stdout);
    assert.deepEqual(JSON.parse(validated.stdout), { ok: true, issues: [] });

    const qa = spawnSync(
      process.execPath,
      [resolve(REPO_ROOT, 'scripts/qa-fidelity.ts'), '--bundle', outPath, '--strict'],
      { cwd: REPO_ROOT, encoding: 'utf8' },
    );
    assert.equal(qa.status, 0, qa.stderr || qa.stdout);
    const qaReport: unknown = JSON.parse(qa.stdout);
    assert.ok(typeof qaReport === 'object' && qaReport !== null && 'ok' in qaReport && qaReport.ok === true);
  });
}

test('--write creates a before-import checkpoint, bumps the revision and updates character.json', async (t: TestContext) => {
  const root = tempDir(t);
  const workspaceDir = join(root, 'workspace');
  const init = runCli(['init', workspaceDir]);
  assert.equal(init.status, 0, init.stderr);
  const workspace = await CharacterWorkspace.open(workspaceDir);
  const beforeRevision = workspace.revision;
  assert.equal(workspace.readBundle().id, 'starter-humanoid');

  const imported = runCli([
    'import', workspaceDir,
    '--parts', `hair=${HAIR_PNG}`,
    '--id', 'written-hero',
    '--write',
  ]);
  assert.equal(imported.status, 0, imported.stderr);
  assert.equal(imported.stderr, '');
  const payload = parseStdout(imported);
  assert.equal(payload.ok, true);
  assert.equal(payload.written, join(workspace.path, 'character.json'));

  const reopened = await CharacterWorkspace.open(workspaceDir);
  assert.ok(reopened.revision > beforeRevision);
  const checkpoints = reopened.listCheckpoints();
  const beforeImport = checkpoints.find((checkpoint) => checkpoint.name === 'before-import');
  assert.ok(beforeImport, 'expected a before-import checkpoint');
  assert.ok(beforeImport.revision <= reopened.revision);
  const bundle = reopened.readBundle();
  assert.equal(bundle.id, 'written-hero');
  assert.equal(bundle.parts.hair?.id, 'hair-written-hero');

  const validated = runCli(['validate', workspaceDir, '--strict']);
  assert.equal(validated.status, 0, validated.stderr || validated.stdout);
  assert.deepEqual(JSON.parse(validated.stdout), { ok: true, issues: [] });
});

test('dry run writes nothing', async (t: TestContext) => {
  const root = tempDir(t);
  const workspaceDir = join(root, 'workspace');
  assert.equal(runCli(['init', workspaceDir]).status, 0);
  const beforeRaw = readFileSync(join(workspaceDir, 'character.json'), 'utf8');
  const before = await CharacterWorkspace.open(workspaceDir);
  const beforeRevision = before.revision;
  const beforeCheckpoints = before.listCheckpoints();

  const dry = runCli(['import', workspaceDir, '--parts', `hair=${HAIR_PNG}`]);
  assert.equal(dry.status, 0, dry.stderr);
  assert.equal(dry.stderr, '');
  const payload = parseStdout(dry);
  assert.equal(payload.ok, true);
  assert.equal(Object.hasOwn(payload, 'written'), false);
  assert.equal(readFileSync(join(workspaceDir, 'character.json'), 'utf8'), beforeRaw);
  const after = await CharacterWorkspace.open(workspaceDir);
  assert.equal(after.revision, beforeRevision);
  assert.deepEqual(after.listCheckpoints(), beforeCheckpoints);

  const fixtureDry = runCli(['import', STARTER_DIR, '--parts', `hair=${HAIR_PNG}`]);
  assert.equal(fixtureDry.status, 0, fixtureDry.stderr);
  assert.equal(existsSync(join(STARTER_DIR, '.pxs-gen')), false);
});

test('positional .json base creates no .pxs-gen directory', (t: TestContext) => {
  const root = tempDir(t);
  const basePath = join(root, 'base.json');
  writeFileSync(basePath, readFileSync(join(STARTER_DIR, 'character.json')));
  const outPath = join(root, 'out.json');
  const imported = runCli([
    'import', basePath,
    '--parts', `hair=${HAIR_PNG}`,
    '--id', 'json-hero',
    '--out', outPath,
  ]);
  assert.equal(imported.status, 0, imported.stderr);
  assert.equal(imported.stderr, '');
  const payload = parseStdout(imported);
  assert.equal(payload.ok, true);
  assert.equal(payload.written, outPath);
  assert.equal(existsSync(outPath), true);
  const bundle = JSON.parse(readFileSync(outPath, 'utf8')) as V2Bundle;
  assert.equal(bundle.id, 'json-hero');
  assert.equal(bundle.parts.hair?.id, 'hair-json-hero');
  assert.equal(existsSync(join(root, '.pxs-gen')), false);

  const dry = runCli(['import', basePath, '--parts', `hair=${HAIR_PNG}`]);
  assert.equal(dry.status, 0, dry.stderr);
  assert.equal(existsSync(join(root, '.pxs-gen')), false);
});

test('usage, input and not-ok exit codes follow the CLI contract', (t: TestContext) => {
  const root = tempDir(t);
  const missingParts = runCli(['import', STARTER_DIR]);
  assert.equal(missingParts.status, 1);
  assert.equal(parseError(missingParts.stderr).code, 'USAGE');

  const badRamp = runCli(['import', STARTER_DIR, '--parts', `hair=${HAIR_PNG}`, '--ramp', '4']);
  assert.equal(badRamp.status, 1);
  assert.equal(parseError(badRamp.stderr).code, 'USAGE');

  const unknownFlag = runCli(['import', STARTER_DIR, '--parts', `hair=${HAIR_PNG}`, '--bogus']);
  assert.equal(unknownFlag.status, 1);
  assert.equal(parseError(unknownFlag.stderr).code, 'USAGE');

  const missingPng = runCli(['import', STARTER_DIR, '--parts', `hair=${join(root, 'missing.png')}`]);
  assert.equal(missingPng.status, 2);
  assert.equal(parseError(missingPng.stderr).code, 'IMPORT_INPUT_INVALID');

  const outPath = join(root, 'blocked.json');
  const bodySlot = runCli([
    'import', STARTER_DIR,
    '--parts', `head=${join(REPO_ROOT, 'packages/workspace/test/fixtures/import/head.png')}`,
    '--out', outPath,
  ]);
  assert.equal(bodySlot.status, 3);
  assert.equal(bodySlot.stderr, '');
  const payload = parseStdout(bodySlot);
  assert.equal(payload.ok, false);
  assert.ok(Array.isArray(payload.diagnostics));
  assert.ok(payload.diagnostics.some((diagnostic) =>
    typeof diagnostic === 'object' && diagnostic !== null
    && 'code' in diagnostic && diagnostic.code === 'SLOT_NOT_ALLOWED'
    && 'slot' in diagnostic && diagnostic.slot === 'head'));
  assert.equal(existsSync(outPath), false);

  const basePath = join(root, 'base.json');
  writeFileSync(basePath, readFileSync(join(STARTER_DIR, 'character.json')));
  const writeJsonBase = runCli(['import', basePath, '--parts', `hair=${HAIR_PNG}`, '--write']);
  assert.equal(writeJsonBase.status, 2);
  assert.equal(parseError(writeJsonBase.stderr).code, 'IMPORT_INPUT_INVALID');
});
