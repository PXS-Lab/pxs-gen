import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { canonicalStringify } from '@pxs-gen/protocol';
import type { V2Bundle } from '@pxs-gen/protocol';
import { CharacterWorkspace, readBuild } from '@pxs-gen/workspace';
import type { BuildOutputs, DryRunResult, MutationResult, SpatialManifest, WorkspaceValidation } from '@pxs-gen/workspace';

import { fixtureBundle, part, workspaceFiles } from '../../workspace/test/fixtures.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const REMOVED_COMMANDS = [
  'bake-character', 'upsert-part', 'patch-part-region', 'patch-part-anchor', 'patch-clip', 'import-png',
  'export-aseprite', 'import-aseprite', 'audit-craft', 'compose-motion', 'set-tree', 'render-preview',
];

async function makeWorkspace(t: TestContext, bundle: V2Bundle = fixtureBundle()): Promise<string> {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-workspace-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  await CharacterWorkspace.create(root, workspaceFiles(bundle));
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

function assertSuccess(child: SpawnSyncReturns<string>): unknown {
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const result = JSON.parse(child.stdout) as unknown;
  assert.equal(child.stdout, `${canonicalStringify(result)}\n`);
  return result;
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, JSON.stringify(value));
}

function snapshot(root: string): Record<string, string> {
  const files: Record<string, string> = {};
  for (const path of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    const absolute = join(root, path);
    if (!statSync(absolute).isFile()) continue;
    files[path] = readFileSync(absolute).toString('base64');
  }
  return files;
}

function workspaceArgs(root: string, command: string, flags: string[] = []): string[] {
  return [command, '--workspace', root, ...flags];
}

test('only the eight v2 commands are retained and removed commands return USAGE', () => {
  for (const command of [...REMOVED_COMMANDS, 'unknown-command']) {
    const child = runCli([command]);
    assert.equal(child.status, 1, `${command}: ${child.stderr}`);
    assert.equal(child.stdout, '', command);
    assert.equal(parseError(child.stderr).code, 'USAGE', command);
  }
  const removedHelp = runCli(['bake-character', '--help']);
  assert.equal(removedHelp.status, 1, removedHelp.stderr);
  assert.equal(removedHelp.stdout, '');
  assert.equal(parseError(removedHelp.stderr).code, 'USAGE');
});

test('validate reports v2 validation results and rejects removed options', async (t) => {
  const root = await makeWorkspace(t);
  const clean = assertSuccess(runCli(workspaceArgs(root, 'validate'))) as WorkspaceValidation;
  assert.deepEqual(clean, { ok: true, issues: [] });

  writeJson(join(root, 'character.json'), { ...fixtureBundle(), clips: {} });
  const invalid = runCli(workspaceArgs(root, 'validate'));
  assert.equal(invalid.status, 3, invalid.stderr);
  assert.equal(invalid.stderr, '');
  assert.equal(invalid.stdout, `${canonicalStringify(JSON.parse(invalid.stdout))}\n`);
  const validation = JSON.parse(invalid.stdout) as WorkspaceValidation;
  assert.equal(validation.ok, false);
  assert.ok(validation.issues.some((issue) => issue.code === 'V2_FIELD_FORBIDDEN' && issue.path === '/clips'));

  for (const flag of ['--strict', '--craft']) {
    const removed = runCli(workspaceArgs(root, 'validate', [flag]));
    assert.equal(removed.status, 1, `${flag}: ${removed.stderr}`);
    assert.equal(removed.stdout, '');
    assert.equal(parseError(removed.stderr).code, 'USAGE', flag);
  }
});

test('render writes deterministic single and inspect PNG manifests through renderPreview', async (t) => {
  const root = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const png = join(root, 'preview.png');
  const manifestFile = join(root, 'manifest.json');
  const options = { mode: 'single' as const, scale: 2, facing: 'w' as const, overlays: { ground: true, center: true, anchors: true } };
  const expected = workspace.renderPreview(options);
  const preview = assertSuccess(runCli(workspaceArgs(root, 'render', [
    '--mode', 'single', '--out', png, '--manifest', manifestFile,
    '--scale', '2', '--facing', 'w', '--overlay', 'ground,center,anchors',
  ]))) as SpatialManifest;
  assert.deepEqual(preview, expected.manifest);
  assert.equal(preview.schema, 'pxs-gen/spatial-manifest/2.0');
  assert.equal(preview.mode, 'single');
  assert.equal(preview.facing, 'w');
  assert.equal(preview.mirrored, true);
  assert.equal(preview.width, 128);
  assert.equal(preview.height, 128);
  assert.equal(readFileSync(manifestFile, 'utf8'), canonicalStringify(preview));
  assert.deepEqual(readFileSync(png), Buffer.from(expected.png));

  const inspectPng = join(root, 'inspect.png');
  const inspectExpected = workspace.renderPreview({ mode: 'inspect' });
  const inspected = assertSuccess(runCli(workspaceArgs(root, 'render', [
    '--mode', 'inspect', '--out', inspectPng,
  ]))) as SpatialManifest;
  assert.deepEqual(inspected, inspectExpected.manifest);
  assert.equal(inspected.mode, 'inspect');
  assert.equal(inspected.schema, 'pxs-gen/spatial-manifest/2.0');
  assert.deepEqual(readFileSync(inspectPng), Buffer.from(inspectExpected.png));

  const partPng = join(root, 'helmet.png');
  const partExpected = workspace.renderPreview({ mode: 'single', partId: 'helmet' });
  const partManifest = assertSuccess(runCli(workspaceArgs(root, 'render', [
    '--mode', 'single', '--part', 'helmet', '--out', partPng,
  ]))) as SpatialManifest;
  assert.deepEqual(partManifest, partExpected.manifest);
  assert.ok(partManifest.partAnchorPx.helmet);
});

test('render dry-run plans outputs without writing and rejects legacy modes or facings', async (t) => {
  const root = await makeWorkspace(t);
  const before = snapshot(root);
  const png = join(root, 'dry.png');
  const manifestFile = join(root, 'dry.json');
  const planned = assertSuccess(runCli(workspaceArgs(root, 'render', [
    '--mode', 'single', '--out', png, '--manifest', manifestFile, '--dry-run',
  ]))) as DryRunResult<SpatialManifest>;
  assert.equal(planned.dryRun, true);
  assert.equal(planned.revision, 1);
  assert.deepEqual(planned.planned.map((change) => change.path), [manifestFile, png]);
  assert.equal(planned.result.schema, 'pxs-gen/spatial-manifest/2.0');
  assert.equal(existsSync(png), false);
  assert.equal(existsSync(manifestFile), false);
  assert.deepEqual(snapshot(root), before);

  for (const flags of [
    ['--mode', 'part_aligned', '--out', join(root, 'legacy.png')],
    ['--mode', 'single', '--facing', 'n', '--out', join(root, 'north.png')],
    ['--mode', 'single', '--overlay', 'sockets', '--out', join(root, 'sockets.png')],
  ]) {
    const child = runCli(workspaceArgs(root, 'render', flags));
    assert.equal(child.status, 2, `${flags.join(' ')}: ${child.stderr}`);
    assert.equal(child.stdout, '');
    assert.equal(parseError(child.stderr).code, 'INPUT_INVALID', flags.join(' '));
  }

  const badScale = runCli(workspaceArgs(root, 'render', [
    '--mode', 'single', '--out', join(root, 'bad.png'), '--scale', '3.5',
  ]));
  assert.equal(badScale.status, 4, badScale.stderr);
  assert.equal(badScale.stdout, '');
  assert.equal(parseError(badScale.stderr).code, 'PREVIEW_INVALID');
});

test('build writes deterministic canonical source and v2 build artifacts', async (t) => {
  const root = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const out = join(root, 'build');
  const built = assertSuccess(runCli(workspaceArgs(root, 'build', ['--out', out]))) as BuildOutputs;
  assert.deepEqual(built, {
    source: join(out, 'character.json'),
    build: join(out, 'character.build.json'),
  });
  assert.equal(Object.hasOwn(built, 'baked'), false);
  assert.equal(readFileSync(built.source, 'utf8'), canonicalStringify(workspace.readBundle()));
  const artifact = await readBuild(built.build);
  assert.equal(artifact.schema, 'pxs-gen/build/2.0');
  assert.equal(artifact.canvas, 64);
  assert.equal(artifact.groundY, 50);

  const secondOut = join(root, 'build-again');
  const second = assertSuccess(runCli(workspaceArgs(root, 'build', ['--out', secondOut]))) as BuildOutputs;
  assert.equal(readFileSync(built.source, 'utf8'), readFileSync(second.source, 'utf8'));
  assert.equal(readFileSync(built.build, 'utf8'), readFileSync(second.build, 'utf8'));

  const dryOut = join(root, 'dry-build');
  const before = snapshot(root);
  const dry = assertSuccess(runCli(workspaceArgs(root, 'build', ['--out', dryOut, '--dry-run']))) as DryRunResult<BuildOutputs>;
  assert.equal(dry.dryRun, true);
  assert.equal(dry.revision, 1);
  assert.deepEqual(dry.planned.map((change) => change.path), [
    join(dryOut, 'character.build.json'),
    join(dryOut, 'character.json'),
  ]);
  assert.deepEqual(dry.result, {
    source: join(dryOut, 'character.json'),
    build: join(dryOut, 'character.build.json'),
  });
  assert.equal(existsSync(dryOut), false);
  assert.deepEqual(snapshot(root), before);
});

test('checkpoint and undo restore character.json snapshots at a new revision', async (t) => {
  const root = await makeWorkspace(t);
  const original = readFileSync(join(root, 'character.json'), 'utf8');
  const checkpoint = assertSuccess(runCli(workspaceArgs(root, 'checkpoint', ['--name', 'before-edit']))) as {
    id: string; name: string | null; revision: number; files: string[];
  };
  assert.deepEqual(checkpoint, { id: 'checkpoint-1', name: 'before-edit', revision: 1, files: ['character.json'] });
  const workspace = await CharacterWorkspace.open(root);
  assert.equal(workspace.revision, 2);

  const dry = assertSuccess(runCli(workspaceArgs(root, 'checkpoint', ['--name', 'dry', '--dry-run']))) as {
    id: string; name: string | null; revision: number; files: string[];
  };
  assert.deepEqual(dry, { id: 'checkpoint-2', name: 'dry', revision: 2, files: ['character.json'] });
  assert.equal((await CharacterWorkspace.open(root)).revision, 2);

  await workspace.upsertPart(part('chest', 'chest', ['1']));
  assert.equal((await CharacterWorkspace.open(root)).revision, 3);
  assert.ok((await CharacterWorkspace.open(root)).readBundle().parts.chest);

  const stale = runCli(workspaceArgs(root, 'checkpoint', ['--expected-revision', '1']));
  assert.equal(stale.status, 4, stale.stderr);
  assert.equal(stale.stdout, '');
  assert.equal(parseError(stale.stderr).code, 'STALE_REVISION');

  const dryUndo = assertSuccess(runCli(workspaceArgs(root, 'undo', ['--dry-run']))) as DryRunResult<{ restored: { id: string } }>;
  assert.equal(dryUndo.dryRun, true);
  assert.equal(dryUndo.revision, 3);
  assert.ok(dryUndo.result.restored.id);

  const undone = assertSuccess(runCli(workspaceArgs(root, 'undo', ['--id', 'checkpoint-1']))) as MutationResult<{ restored: { id: string } }>;
  assert.equal(undone.dryRun, false);
  assert.equal(undone.revision, 4);
  assert.equal(undone.result.restored.id, 'checkpoint-1');
  assert.equal(readFileSync(join(root, 'character.json'), 'utf8'), original);
  assert.equal((await CharacterWorkspace.open(root)).readBundle().parts.chest, undefined);
});

test('workspace errors and malformed inputs use the v2 JSON exits', async (t) => {
  const root = await makeWorkspace(t);
  const missing = runCli(workspaceArgs(join(root, 'missing'), 'validate'));
  assert.equal(missing.status, 2, missing.stderr);
  assert.equal(parseError(missing.stderr).code, 'WORKSPACE_INVALID');

  const malformedRoot = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-bad-'));
  t.after(() => rmSync(malformedRoot, { recursive: true, force: true }));
  writeFileSync(join(malformedRoot, 'character.json'), '{');
  const malformed = runCli(workspaceArgs(malformedRoot, 'validate'));
  assert.equal(malformed.status, 2, malformed.stderr);
  assert.equal(parseError(malformed.stderr).code, 'WORKSPACE_INVALID');

  const noCommand = runCli([]);
  assert.equal(noCommand.status, 1, noCommand.stderr);
  assert.equal(parseError(noCommand.stderr).code, 'USAGE');

  const unknownFlag = runCli(workspaceArgs(root, 'render', ['--mode', 'single', '--out', join(root, 'x.png'), '--strict']));
  assert.equal(unknownFlag.status, 1, unknownFlag.stderr);
  assert.equal(parseError(unknownFlag.stderr).code, 'USAGE');

  const missingOut = runCli(workspaceArgs(root, 'build'));
  assert.equal(missingOut.status, 1, missingOut.stderr);
  assert.equal(parseError(missingOut.stderr).code, 'USAGE');

  const badNumber = runCli(workspaceArgs(root, 'checkpoint', ['--expected-revision', 'nope']));
  assert.equal(badNumber.status, 2, badNumber.stderr);
  assert.equal(parseError(badNumber.stderr).code, 'INPUT_INVALID');

  const noCheckpoint = runCli(workspaceArgs(root, 'undo', ['--id', 'checkpoint-999']));
  assert.equal(noCheckpoint.status, 4, noCheckpoint.stderr);
  assert.equal(noCheckpoint.stdout, '');
  assert.equal(parseError(noCheckpoint.stderr).code, 'CHECKPOINT_MISSING');
});

test('CLI sources import no legacy bakery, craft, behavior-tree or feature paths', () => {
  const sourceDir = resolve(REPO_ROOT, 'packages/cli/src');
  const forbidden = /@pxs-gen\/(bakery|craft)|BehaviorTree|bt\.json|bake-character|aseprite|compose-motion|patch-clip|set-tree|multi-tier/i;
  for (const name of readdirSync(sourceDir).filter((entry) => entry.endsWith('.ts')).sort()) {
    const source = readFileSync(join(sourceDir, name), 'utf8');
    assert.equal(forbidden.test(source), false, `${name} retains legacy CLI surface`);
  }
});

