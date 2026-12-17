import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { canonicalStringify } from '@pxs-gen/protocol';
import type { V2Bundle } from '@pxs-gen/protocol';
import { CharacterWorkspace, readBuild } from '@pxs-gen/workspace';
import type { WorkspaceValidation } from '@pxs-gen/workspace';

import { fixtureBundle, part, workspaceFiles } from '../../workspace/test/fixtures.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const REMOVED_COMMANDS = [
  'bake-character', 'upsert-part', 'patch-part-region', 'patch-part-anchor', 'patch-clip', 'import-png',
  'export-aseprite', 'import-aseprite', 'audit-craft', 'compose-motion', 'set-tree', 'render-preview',
];

interface CheckpointPayload {
  id: string;
  name: string | null;
  revision: number;
  files: string[];
}

interface MutationPayload {
  dryRun: boolean;
  revision: number;
  result: { restored: { id: string } };
}

async function makeWorkspace(t: TestContext, bundle: V2Bundle = fixtureBundle()): Promise<string> {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-workspace-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  await CharacterWorkspace.create(root, workspaceFiles(bundle));
  return root;
}

function overflowBundle(): V2Bundle {
  const bundle = fixtureBundle();
  return {
    ...bundle,
    palette: {
      ...bundle.palette,
      ramps: { ...bundle.palette.ramps, blade: ['#8899aa', '#aabbcc', '#ccddee'] },
      slotRamps: { ...bundle.palette.slotRamps, weapon: 'blade' },
    },
    parts: {
      ...bundle.parts,
      weapon: part('blade', 'weapon', Array.from({ length: 64 }, () => '1'.repeat(64)), [0, 0]),
    },
    equipment: { ...bundle.equipment, weapon: 'blade' },
  };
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
  const result: unknown = JSON.parse(child.stdout);
  assert.equal(child.stdout, `${canonicalStringify(result)}\n`);
  return result;
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, JSON.stringify(value));
}

test('only the nine v2 commands are retained and removed commands return USAGE', () => {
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

test('validate reports v2 shape diagnostics and strict compilation diagnostics', async (t) => {
  const root = await makeWorkspace(t);
  const clean = assertSuccess(runCli(['validate', root])) as WorkspaceValidation;
  assert.deepEqual(clean, { ok: true, issues: [] });
  const strictClean = assertSuccess(runCli(['validate', root, '--strict'])) as WorkspaceValidation;
  assert.deepEqual(strictClean, { ok: true, issues: [] });

  writeJson(join(root, 'character.json'), { ...fixtureBundle(), clips: {} });
  const invalid = runCli(['validate', root]);
  assert.equal(invalid.status, 3, invalid.stderr);
  assert.equal(invalid.stderr, '');
  const validation = JSON.parse(invalid.stdout) as WorkspaceValidation;
  assert.equal(validation.ok, false);
  assert.ok(validation.issues.some((issue) => issue.code === 'V2_FIELD_FORBIDDEN' && issue.path === '/clips'));

  const overflowRoot = await makeWorkspace(t, overflowBundle());
  const shapeOnly = assertSuccess(runCli(['validate', overflowRoot])) as WorkspaceValidation;
  assert.deepEqual(shapeOnly, { ok: true, issues: [] });
  const strictOverflow = runCli(['validate', overflowRoot, '--strict']);
  assert.equal(strictOverflow.status, 3, strictOverflow.stderr);
  assert.equal(strictOverflow.stderr, '');
  const strictValidation = JSON.parse(strictOverflow.stdout) as WorkspaceValidation;
  assert.equal(strictValidation.ok, false);
  assert.ok(strictValidation.issues.some((issue) => issue.code === 'EDGE_OVERFLOW' && issue.severity === 'error'));

  for (const flags of [['--craft'], ['--workspace', root], ['--json'], ['--strict', '--strict']]) {
    const removed = runCli(['validate', root, ...flags]);
    assert.equal(removed.status, 1, `${flags.join(' ')}: ${removed.stderr}`);
    assert.equal(removed.stdout, '');
    assert.equal(parseError(removed.stderr).code, 'USAGE', flags.join(' '));
  }
});

test('render writes a deterministic action frame PNG and Spatial Manifest 2.0', async (t) => {
  const root = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const expected = workspace.renderPreview({ mode: 'single', actionId: 'idle', frameIndex: 0 });
  const out = join(root, 'previews', 'idle-0.png');
  const manifest = assertSuccess(runCli([
    'render', root, '--action', 'idle', '--frame', '0', '--out', out,
  ])) as { schema: string; actionId: string; frameIndex: number };
  assert.deepEqual(manifest, expected.manifest);
  assert.equal(manifest.schema, 'pxs-gen/spatial-manifest/2.0');
  assert.equal(manifest.actionId, 'idle');
  assert.equal(manifest.frameIndex, 0);
  assert.deepEqual(readFileSync(out), Buffer.from(expected.png));

  const secondOut = join(root, 'previews', 'idle-0-again.png');
  const second = assertSuccess(runCli([
    'render', root, '--action', 'idle', '--frame', '0', '--out', secondOut,
  ]));
  assert.deepEqual(second, manifest);
  assert.deepEqual(readFileSync(secondOut), readFileSync(out));

  for (const flags of [
    ['--mode', 'single'], ['--part', 'helmet'], ['--scale', '2'], ['--facing', 'w'],
    ['--manifest', join(root, 'm.json')], ['--dry-run'], ['--workspace', root],
  ]) {
    const child = runCli(['render', root, '--action', 'idle', '--frame', '0', '--out', join(root, 'x.png'), ...flags]);
    assert.equal(child.status, 1, `${flags.join(' ')}: ${child.stderr}`);
    assert.equal(child.stdout, '');
    assert.equal(parseError(child.stderr).code, 'USAGE', flags.join(' '));
  }

  for (const frame of ['-1', '1.5']) {
    const invalidFrame = runCli(['render', root, '--action', 'idle', '--frame', frame, '--out', join(root, 'bad.png')]);
    assert.equal(invalidFrame.status, 2, `${frame}: ${invalidFrame.stderr}`);
    assert.equal(invalidFrame.stdout, '');
    assert.equal(parseError(invalidFrame.stderr).code, 'INPUT_INVALID', frame);
  }

  const unknownAction = runCli(['render', root, '--action', 'missing', '--frame', '0', '--out', join(root, 'missing.png')]);
  assert.equal(unknownAction.status, 4, unknownAction.stderr);
  assert.equal(unknownAction.stdout, '');
  assert.equal(parseError(unknownAction.stderr).code, 'PREVIEW_INVALID');

  const missingAction = runCli(['render', root, '--frame', '0', '--out', join(root, 'missing-flag.png')]);
  assert.equal(missingAction.status, 1, missingAction.stderr);
  assert.equal(parseError(missingAction.stderr).code, 'USAGE');
});

test('build writes deterministic canonical source and v2 build artifacts', async (t) => {
  const root = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const out = join(root, 'build');
  const built = assertSuccess(runCli(['build', root, '--out', out])) as { source: string; build: string };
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
  const second = assertSuccess(runCli(['build', root, '--out', secondOut])) as { source: string; build: string };
  assert.equal(readFileSync(built.source, 'utf8'), readFileSync(second.source, 'utf8'));
  assert.equal(readFileSync(built.build, 'utf8'), readFileSync(second.build, 'utf8'));

  const missingOut = runCli(['build', root]);
  assert.equal(missingOut.status, 1, missingOut.stderr);
  assert.equal(parseError(missingOut.stderr).code, 'USAGE');

  for (const flags of [['--workspace', root], ['--dry-run']]) {
    const removed = runCli(['build', root, '--out', join(root, 'removed'), ...flags]);
    assert.equal(removed.status, 1, `${flags.join(' ')}: ${removed.stderr}`);
    assert.equal(removed.stdout, '');
    assert.equal(parseError(removed.stderr).code, 'USAGE');
  }
});

test('checkpoint and undo restore character.json snapshots at a new revision', async (t) => {
  const root = await makeWorkspace(t);
  const original = readFileSync(join(root, 'character.json'), 'utf8');
  const checkpoint = assertSuccess(runCli([
    'checkpoint', root, '--message', 'before-edit',
  ])) as CheckpointPayload;
  assert.deepEqual(checkpoint, { id: 'checkpoint-2', name: 'before-edit', revision: 2, files: ['character.json'] });
  const workspace = await CharacterWorkspace.open(root);
  assert.equal(workspace.revision, 2);

  await workspace.upsertPart(part('chest', 'chest', ['1']));
  assert.equal((await CharacterWorkspace.open(root)).revision, 3);
  assert.ok((await CharacterWorkspace.open(root)).readBundle().parts.chest);

  const undone = assertSuccess(runCli(['undo', root])) as MutationPayload;
  assert.equal(undone.dryRun, false);
  assert.equal(undone.revision, 4);
  assert.equal(undone.result.restored.id, 'checkpoint-2');
  assert.equal(readFileSync(join(root, 'character.json'), 'utf8'), original);
  assert.equal((await CharacterWorkspace.open(root)).readBundle().parts.chest, undefined);

  const missingMessage = runCli(['checkpoint', root]);
  assert.equal(missingMessage.status, 1, missingMessage.stderr);
  assert.equal(parseError(missingMessage.stderr).code, 'USAGE');

  for (const flags of [['--name', 'x'], ['--dry-run'], ['--expected-revision', '1']]) {
    const removed = runCli(['checkpoint', root, '--message', 'x', ...flags]);
    assert.equal(removed.status, 1, `${flags.join(' ')}: ${removed.stderr}`);
    assert.equal(removed.stdout, '');
    assert.equal(parseError(removed.stderr).code, 'USAGE');
  }

  const removedUndoFlag = runCli(['undo', root, '--id', 'checkpoint-1']);
  assert.equal(removedUndoFlag.status, 1, removedUndoFlag.stderr);
  assert.equal(removedUndoFlag.stdout, '');
  assert.equal(parseError(removedUndoFlag.stderr).code, 'USAGE');

  const rawRoot = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-no-checkpoint-'));
  t.after(() => rmSync(rawRoot, { recursive: true, force: true }));
  writeJson(join(rawRoot, 'character.json'), fixtureBundle());
  const noCheckpoint = runCli(['undo', rawRoot]);
  assert.equal(noCheckpoint.status, 4, noCheckpoint.stderr);
  assert.equal(noCheckpoint.stdout, '');
  assert.equal(parseError(noCheckpoint.stderr).code, 'CHECKPOINT_MISSING');
});

test('simulate accepts bundle file, seed and strict gates while keeping the workspace form compatible', async (t) => {
  const root = await makeWorkspace(t);
  const bundlePath = join(root, 'bundle.json');
  writeJson(bundlePath, fixtureBundle());
  const fromBundle = assertSuccess(runCli([
    'simulate', '--bundle', bundlePath, '--ticks', '4', '--seed', '42', '--strict',
  ])) as { ticks: number; samples: unknown[] };
  const fromWorkspace = assertSuccess(runCli([
    'simulate', '--workspace', root, '--ticks', '4',
  ])) as { ticks: number; samples: unknown[] };
  assert.equal(fromBundle.ticks, 4);
  assert.equal(fromBundle.samples.length, 4);
  assert.deepEqual(fromBundle, fromWorkspace);

  for (const args of [
    ['--ticks', '4'],
    ['--bundle', bundlePath, '--workspace', root, '--ticks', '4'],
    ['--workspace', root, '--ticks', '4', '--tree', 'tree.json'],
    ['--workspace', root, '--ticks', '4', '--sensors', 'sensors.json'],
    ['--workspace', root, '--ticks', '4', '--fixed-dt', '16'],
  ]) {
    const child = runCli(['simulate', ...args]);
    assert.equal(child.status, 1, `${args.join(' ')}: ${child.stderr}`);
    assert.equal(child.stdout, '');
    assert.equal(parseError(child.stderr).code, 'USAGE', args.join(' '));
  }

  const overflowPath = join(root, 'overflow.json');
  writeJson(overflowPath, overflowBundle());
  const strictFailure = runCli(['simulate', '--bundle', overflowPath, '--ticks', '1', '--strict']);
  assert.equal(strictFailure.status, 3, strictFailure.stderr);
  assert.equal(strictFailure.stdout, '');
  assert.equal(parseError(strictFailure.stderr).code, 'VALIDATION_FAILED');

  const missingBundle = runCli(['simulate', '--bundle', join(root, 'missing.json'), '--ticks', '1']);
  assert.equal(missingBundle.status, 2, missingBundle.stderr);
  assert.equal(missingBundle.stdout, '');
  assert.equal(parseError(missingBundle.stderr).code, 'INPUT_INVALID');
});

test('workspace errors and malformed inputs use the v2 JSON exits', async (t) => {
  const root = await makeWorkspace(t);
  const missing = runCli(['validate', join(root, 'missing')]);
  assert.equal(missing.status, 2, missing.stderr);
  assert.equal(parseError(missing.stderr).code, 'WORKSPACE_INVALID');

  const malformedRoot = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-bad-'));
  t.after(() => rmSync(malformedRoot, { recursive: true, force: true }));
  writeFileSync(join(malformedRoot, 'character.json'), '{');
  const malformed = runCli(['validate', malformedRoot]);
  assert.equal(malformed.status, 2, malformed.stderr);
  assert.equal(parseError(malformed.stderr).code, 'WORKSPACE_INVALID');

  const noCommand = runCli([]);
  assert.equal(noCommand.status, 1, noCommand.stderr);
  assert.equal(parseError(noCommand.stderr).code, 'USAGE');

  const extraPositional = runCli(['validate', root, join(root, 'extra')]);
  assert.equal(extraPositional.status, 1, extraPositional.stderr);
  assert.equal(parseError(extraPositional.stderr).code, 'USAGE');

  const unknownFlag = runCli(['render', root, '--action', 'idle', '--frame', '0', '--out', join(root, 'x.png'), '--strict']);
  assert.equal(unknownFlag.status, 1, unknownFlag.stderr);
  assert.equal(parseError(unknownFlag.stderr).code, 'USAGE');
});

test('CLI sources import no legacy bakery, craft, behavior-tree or feature paths', () => {
  const sourceDir = resolve(REPO_ROOT, 'packages/cli/src');
  const forbidden = /@pxs-gen\/(bakery|craft)|BehaviorTree|bt\.json|bake-character|export-aseprite|import-aseprite|compose-motion|patch-clip|set-tree|multi-tier/i;
  for (const name of readdirSync(sourceDir).filter((entry) => entry.endsWith('.ts')).sort()) {
    const source = readFileSync(join(sourceDir, name), 'utf8');
    assert.equal(forbidden.test(source), false, `${name} retains legacy CLI surface`);
  }
});
