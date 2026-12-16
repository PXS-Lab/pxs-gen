import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { canonicalStringify } from '@pxs-gen/protocol';
import type { CharacterBundle, Pxs2DRepresentation } from '@pxs-gen/protocol';
import type { SimulationResult } from '@pxs-gen/runtime';
import { CharacterWorkspace, encodePng, readTemplate } from '@pxs-gen/workspace';
import type { DryRunResult, SpatialManifest } from '@pxs-gen/workspace';

import { SIMULATOR_BUNDLE, SIMULATOR_TREE } from '../../../fixtures/behavior-tree.ts';
import { conceptBundle, fixtureBundle, part, syntheticConceptPng, workspaceFiles } from '../../workspace/test/fixtures.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');

async function makeWorkspace(t: TestContext, bundle: CharacterBundle = fixtureBundle()): Promise<string> {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-workspace-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  await CharacterWorkspace.create(root, workspaceFiles(bundle));
  return root;
}

function runCli(args: string[]) {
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
  assert.equal(child.status, 0, child.stderr);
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

test('workspace mutation commands return canonical kernel results and enforce revisions', async (t) => {
  const root = await makeWorkspace(t);
  const bundle = fixtureBundle();
  const upsertFile = join(root, 'upsert.json');
  writeJson(upsertFile, { ...bundle.parts.torso, name: 'Updated torso' });

  const upsert = assertSuccess(runCli(workspaceArgs(root, 'upsert-part', [
    '--file', upsertFile, '--expected-revision', '1',
  ]))) as { dryRun: false; revision: number; result: { name: string } };
  assert.equal(upsert.dryRun, false);
  assert.equal(upsert.revision, 2);
  assert.equal(upsert.result.name, 'Updated torso');

  const stale = runCli(workspaceArgs(root, 'upsert-part', [
    '--file', upsertFile, '--expected-revision', '1',
  ]));
  assert.equal(stale.status, 4, stale.stderr);
  assert.equal(stale.stdout, '');
  assert.equal(parseError(stale.stderr).code, 'STALE_REVISION');
  assert.deepEqual(parseError(stale.stderr).details, { expected: 1, actual: 2 });

  const patchFile = join(root, 'patch.json');
  writeJson(patchFile, { row: 0, col: 1, rows: ['!'] });
  const region = assertSuccess(runCli(workspaceArgs(root, 'patch-part-region', [
    '--part', 'torso', '--patch', patchFile,
  ]))) as { revision: number; result: { representations: Record<string, { grid: string[] }> } };
  assert.equal(region.revision, 3);
  assert.deepEqual(region.result.representations['pxs-2d'].grid, ['A.']);

  writeJson(patchFile, { row: 0, col: 1, rows: ['AA'] });
  const beforeBounds = snapshot(root);
  const bounds = runCli(workspaceArgs(root, 'patch-part-region', [
    '--part', 'torso', '--patch', patchFile,
  ]));
  assert.equal(bounds.status, 4, bounds.stderr);
  assert.equal(parseError(bounds.stderr).code, 'PATCH_BOUNDS');
  assert.deepEqual(snapshot(root), beforeBounds);

  writeJson(patchFile, { row: 0, col: 1, rows: ['A', 'A'] });
  const clipped = assertSuccess(runCli(workspaceArgs(root, 'patch-part-region', [
    '--part', 'torso', '--patch', patchFile, '--bounds', 'clip',
  ]))) as { revision: number; result: { representations: Record<string, { grid: string[] }> } };
  assert.equal(clipped.revision, 4);
  assert.deepEqual(clipped.result.representations['pxs-2d'].grid, ['AA']);

  const anchor = assertSuccess(runCli(workspaceArgs(root, 'patch-part-anchor', [
    '--part', 'torso', '--dx', '1', '--dy', '-1',
  ]))) as { revision: number; result: { representations: Record<string, { anchor: number[] }> } };
  assert.equal(anchor.revision, 5);
  assert.deepEqual(anchor.result.representations['pxs-2d'].anchor, [1, -1]);

  const clipFile = join(root, 'clip.json');
  writeJson(clipFile, { op: 'set_duration', index: 0, durationMs: 150 });
  const clip = assertSuccess(runCli(workspaceArgs(root, 'patch-clip', [
    '--clip', 'idle', '--op', clipFile,
  ]))) as { revision: number; warnings: Array<{ code: string; id: string; deltaMs: number }>; result: { frames: Array<{ durationMs: number }> } };
  assert.equal(clip.revision, 6);
  assert.equal(clip.result.frames[0].durationMs, 150);
  assert.ok(clip.warnings.some((warning) => warning.code === 'TIME_OFFSET_CHANGED' && warning.id === 'hit' && warning.deltaMs === 50));

  const treeFile = join(root, 'tree.json');
  writeJson(treeFile, SIMULATOR_TREE);
  const tree = assertSuccess(runCli(workspaceArgs(root, 'set-tree', ['--file', treeFile]))) as { revision: number; result: { id: string } };
  assert.equal(tree.revision, 7);
  assert.equal(tree.result.id, SIMULATOR_TREE.id);
  assert.deepEqual(JSON.parse(readFileSync(join(root, 'bt.json'), 'utf8')), SIMULATOR_TREE);
});

test('patch-clip accepts replace_frames and forwards it unchanged', async (t) => {
  const root = await makeWorkspace(t);
  const opFile = join(root, 'clip.json');
  const frames = [{ durationMs: 150, sockets: {} }, { durationMs: 80, sockets: {} }, { durationMs: 100, sockets: {} }];
  writeJson(opFile, { op: 'replace_frames', frames });
  const result = assertSuccess(runCli(workspaceArgs(root, 'patch-clip', [
    '--clip', 'idle', '--op', opFile,
  ]))) as { revision: number; result: { frames: Array<{ durationMs: number }> } };
  assert.equal(result.revision, 2);
  assert.deepEqual(result.result.frames.map((frame) => frame.durationMs), [150, 80, 100]);
});

test('dry-run mutations and checkpoint leave every workspace file unchanged', async (t) => {
  const root = await makeWorkspace(t);
  const patchFile = join(root, 'patch.json');
  writeJson(patchFile, { row: 0, col: 0, rows: ['!'] });
  const before = snapshot(root);

  const planned = assertSuccess(runCli(workspaceArgs(root, 'patch-part-region', [
    '--part', 'torso', '--patch', patchFile, '--dry-run',
  ]))) as DryRunResult<unknown>;
  assert.equal(planned.dryRun, true);
  assert.equal(planned.revision, 1);
  assert.ok(planned.planned.length > 0);
  assert.deepEqual(snapshot(root), before);

  const checkpoint = assertSuccess(runCli(workspaceArgs(root, 'checkpoint', ['--name', 'dry', '--dry-run']))) as { id: string; name: string };
  assert.equal(checkpoint.id, 'checkpoint-1');
  assert.equal(checkpoint.name, 'dry');
  assert.deepEqual(snapshot(root), before);

  const undo = assertSuccess(runCli(workspaceArgs(root, 'undo', ['--dry-run']))) as DryRunResult<{ restored: { id: string } }>;
  assert.equal(undo.dryRun, true);
  assert.equal(undo.result.restored.id, 'checkpoint-1');
  assert.deepEqual(snapshot(root), before);
});

test('every mutating command dry-run plans its target without writing', async (t) => {
  const root = await makeWorkspace(t);
  const upsertFile = join(root, 'upsert.json');
  const patchFile = join(root, 'patch.json');
  const clipFile = join(root, 'clip.json');
  const treeFile = join(root, 'tree.json');
  const png = join(root, 'part.png');
  writeJson(upsertFile, { ...fixtureBundle().parts.torso, name: 'Dry torso' });
  writeJson(patchFile, { row: 0, col: 0, rows: ['!'] });
  writeJson(clipFile, { op: 'set_duration', index: 0, durationMs: 120 });
  writeJson(treeFile, SIMULATOR_TREE);
  writeFileSync(png, encodePng(1, 1, new Uint8Array([128, 128, 128, 255])));
  const aseFile = join(root, 'dry.aseprite');
  assertSuccess(runCli(workspaceArgs(root, 'export-aseprite', ['--out', aseFile, '--action', 'idle'])));
  const cases = [
    { command: 'upsert-part', flags: ['--file', upsertFile], path: 'parts/torso.json' },
    { command: 'patch-part-region', flags: ['--part', 'torso', '--patch', patchFile], path: 'parts/torso.json' },
    { command: 'patch-part-anchor', flags: ['--part', 'torso', '--dx', '1', '--dy', '2'], path: 'parts/torso.json' },
    { command: 'patch-clip', flags: ['--clip', 'idle', '--op', clipFile], path: 'character.json' },
    { command: 'import-png', flags: ['--part', 'torso', '--file', png], path: 'parts/torso.json' },
    { command: 'import-aseprite', flags: ['--file', aseFile], path: 'character.json' },
    { command: 'set-tree', flags: ['--file', treeFile], path: 'bt.json' },
  ];
  for (const entry of cases) {
    const before = snapshot(root);
    const planned = assertSuccess(runCli(workspaceArgs(root, entry.command, [...entry.flags, '--dry-run']))) as DryRunResult<unknown>;
    assert.equal(planned.dryRun, true, entry.command);
    assert.equal(planned.revision, 1, entry.command);
    assert.ok(planned.planned.some((change) => change.path === entry.path), entry.command);
    assert.deepEqual(snapshot(root), before, entry.command);
  }
});

test('region patches target variants and move their anchors atomically', async (t) => {
  const bundle = fixtureBundle();
  const representation = bundle.parts.torso.representations['pxs-2d'] as Pxs2DRepresentation;
  representation.variants = { pose: { grid: ['AA'], anchor: [0, 0] } };
  const root = await makeWorkspace(t, bundle);
  const patchFile = join(root, 'patch.json');
  writeJson(patchFile, { row: 0, col: 0, rows: ['!'] });
  const patched = assertSuccess(runCli(workspaceArgs(root, 'patch-part-region', [
    '--part', 'torso', '--patch', patchFile, '--variant', 'pose', '--anchor-dx', '1', '--anchor-dy', '2',
  ]))) as { result: { representations: Record<string, { grid: string[]; variants: Record<string, { grid: string[]; anchor: number[] }> }> } };
  assert.deepEqual(patched.result.representations['pxs-2d'].variants.pose, { grid: ['.A'], anchor: [1, 2] });
  assert.deepEqual(patched.result.representations['pxs-2d'].grid, ['AA']);
});

test('export-aseprite and import-aseprite round-trip workspace semantics deterministically', async (t) => {
  const bundle = conceptBundle(48);
  const root = await makeWorkspace(t, bundle);
  const out = join(root, 'idle.aseprite');
  const exported = assertSuccess(runCli(workspaceArgs(root, 'export-aseprite', [
    '--out', out, '--action', 'idle',
  ]))) as { bytes: string; sha256: string };
  const bytes = readFileSync(out);
  assert.equal(exported.bytes, bytes.toString('base64'));
  assert.equal(exported.sha256, createHash('sha256').update(bytes).digest('hex'));
  const outRepeat = join(root, 'idle-repeat.aseprite');
  const repeated = assertSuccess(runCli(workspaceArgs(root, 'export-aseprite', [
    '--out', outRepeat, '--action', 'idle',
  ]))) as { bytes: string; sha256: string };
  assert.deepEqual(repeated, exported);
  assert.deepEqual(readFileSync(outRepeat), bytes);
  assert.equal((await CharacterWorkspace.open(root)).revision, 1);

  const patchFile = join(root, 'patch.json');
  writeJson(patchFile, { row: 0, col: 0, rows: ['!'] });
  assertSuccess(runCli(workspaceArgs(root, 'patch-part-region', ['--part', 'body', '--patch', patchFile])));
  const imported = assertSuccess(runCli(workspaceArgs(root, 'import-aseprite', ['--file', out]))) as {
    revision: number;
    result: { warnings: string[] };
  };
  assert.equal(imported.revision, 3);
  assert.deepEqual(imported.result.warnings, []);
  const restored = (await CharacterWorkspace.open(root)).readBundle();
  assert.deepEqual(restored.parts, bundle.parts);
  assert.deepEqual(restored.clips, bundle.clips);
  assert.deepEqual(restored.actions, bundle.actions);
  assert.deepEqual(restored.palette.slots, bundle.palette.slots);

  const appended = assertSuccess(runCli(workspaceArgs(root, 'import-aseprite', ['--file', out, '--mode', 'append']))) as { revision: number };
  assert.equal(appended.revision, 4);

  const dry = snapshot(root);
  const planned = assertSuccess(runCli(workspaceArgs(root, 'import-aseprite', ['--file', out, '--dry-run']))) as DryRunResult<unknown>;
  assert.equal(planned.dryRun, true);
  assert.equal(planned.revision, 4);
  assert.ok(planned.planned.some((change) => change.path === 'character.json'));
  assert.deepEqual(snapshot(root), dry);

  const badFile = join(root, 'bad.aseprite');
  writeFileSync(badFile, 'not an aseprite file');
  const beforeFailure = snapshot(root);
  const invalid = runCli(workspaceArgs(root, 'import-aseprite', ['--file', badFile]));
  assert.equal(invalid.status, 2, invalid.stderr);
  assert.equal(invalid.stdout, '');
  assert.equal(parseError(invalid.stderr).code, 'ASEPRITE_INVALID');
  assert.deepEqual(snapshot(root), beforeFailure);
  assert.equal((await CharacterWorkspace.open(root)).revision, 4);

  const mapping = runCli(workspaceArgs(root, 'export-aseprite', [
    '--out', join(root, 'missing.aseprite'), '--action', 'missing',
  ]));
  assert.equal(mapping.status, 2, mapping.stderr);
  assert.equal(parseError(mapping.stderr).code, 'ASEPRITE_MAPPING');
  assert.equal(existsSync(join(root, 'missing.aseprite')), false);
  assert.equal((await CharacterWorkspace.open(root)).revision, 4);

  const badMode = runCli(workspaceArgs(root, 'import-aseprite', ['--file', out, '--mode', 'merge']));
  assert.equal(badMode.status, 2, badMode.stderr);
  assert.equal(parseError(badMode.stderr).code, 'INPUT_INVALID');
});

test('import-png decodes symbols and reports invalid PNG input', async (t) => {
  const root = await makeWorkspace(t);
  const png = join(root, 'part.png');
  writeFileSync(png, encodePng(2, 1, new Uint8Array([
    128, 128, 128, 255,
    0, 0, 0, 0,
  ])));
  const imported = assertSuccess(runCli(workspaceArgs(root, 'import-png', [
    '--part', 'torso', '--file', png,
  ]))) as { revision: number; result: { width: number; height: number; grid: string[] } };
  assert.equal(imported.revision, 2);
  assert.deepEqual(imported.result, { width: 2, height: 1, grid: ['A.'] });

  const symbols = join(root, 'symbols.json');
  writeJson(symbols, { A: [1, 2, 3, 255] });
  writeFileSync(png, encodePng(1, 1, new Uint8Array([1, 2, 3, 255])));
  const custom = assertSuccess(runCli(workspaceArgs(root, 'import-png', [
    '--part', 'torso', '--file', png, '--symbols', symbols,
  ]))) as { revision: number; result: { grid: string[] } };
  assert.equal(custom.revision, 3);
  assert.deepEqual(custom.result.grid, ['A']);

  const invalid = join(root, 'invalid.png');
  writeFileSync(invalid, 'not a png');
  const failure = runCli(workspaceArgs(root, 'import-png', ['--part', 'torso', '--file', invalid]));
  assert.equal(failure.status, 2, failure.stderr);
  assert.equal(failure.stdout, '');
  assert.equal(parseError(failure.stderr).code, 'PNG_INVALID');
});

test('validate prints issues and strict vocabulary failures exit 3', async (t) => {
  const root = await makeWorkspace(t);
  const clean = assertSuccess(runCli(workspaceArgs(root, 'validate', ['--strict']))) as { ok: boolean; issues: unknown[] };
  assert.deepEqual(clean, { ok: true, issues: [] });
  writeJson(join(root, 'bt.json'), {
    schema: 'pxs-gen/bt/1',
    id: 'unknown.tree',
    root: { id: 'unknown.leaf', type: 'mystery', params: {} },
  });

  const lenient = assertSuccess(runCli(workspaceArgs(root, 'validate'))) as { ok: boolean; issues: unknown[] };
  assert.equal(lenient.ok, true);
  assert.ok(lenient.issues.some((issue) => (issue as { code: string }).code === 'unknown_preserved'));

  const strict = runCli(workspaceArgs(root, 'validate', ['--strict']));
  assert.equal(strict.status, 3, strict.stderr);
  assert.equal(strict.stderr, '');
  const validation = JSON.parse(strict.stdout) as { ok: boolean; issues: Array<{ code: string }> };
  assert.deepEqual(Object.keys(validation).sort(), ['issues', 'ok']);
  assert.equal(validation.ok, false);
  assert.ok(validation.issues.some((issue) => issue.code === 'unknown_preserved'));
  assert.equal(strict.stdout, `${canonicalStringify(validation)}\n`);
});

test('set-tree reports structural tree faults as BT_TREE_INVALID', async (t) => {
  const root = await makeWorkspace(t);
  const treeFile = join(root, 'tree.json');
  writeJson(treeFile, {
    schema: 'pxs-gen/bt/1',
    id: 'invalid.tree',
    root: { id: 'invalid.sequence', type: 'sequence', children: [] },
  });
  const failure = runCli(workspaceArgs(root, 'set-tree', ['--file', treeFile]));
  assert.equal(failure.status, 2, failure.stderr);
  assert.equal(failure.stdout, '');
  assert.equal(parseError(failure.stderr).code, 'BT_TREE_INVALID');
});

test('render-preview and build write their declared artifacts', async (t) => {
  const root = await makeWorkspace(t);
  const png = join(root, 'preview.png');
  const manifestFile = join(root, 'manifest.json');
  const preview = assertSuccess(runCli(workspaceArgs(root, 'render-preview', [
    '--mode', 'single', '--out', png, '--manifest', manifestFile,
    '--scale', '2', '--overlay', 'ground,center',
  ]))) as SpatialManifest;
  assert.equal(preview.schema, 'pxs-gen/spatial-manifest/1');
  assert.equal(preview.revision, 1);
  assert.equal(preview.scale, 2);
  assert.deepEqual(readFileSync(png).subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  assert.deepEqual(JSON.parse(readFileSync(manifestFile, 'utf8')), preview);

  const out = join(root, 'build');
  const build = assertSuccess(runCli(workspaceArgs(root, 'build', ['--out', out]))) as { source: string; baked: string };
  assert.equal(build.source, join(out, 'character.source.json'));
  assert.equal(build.baked, join(out, 'character.baked.json'));
  assert.equal(JSON.parse(readFileSync(build.source, 'utf8')).id, fixtureBundle().id);
  assert.equal(JSON.parse(readFileSync(build.baked, 'utf8')).schema, 'pxs-gen/baked-json/1');
});

test('render-preview and build dry-runs plan outputs without creating them', async (t) => {
  const root = await makeWorkspace(t);
  const png = join(root, 'dry-preview.png');
  const manifestFile = join(root, 'dry-manifest.json');
  const before = snapshot(root);
  const preview = assertSuccess(runCli(workspaceArgs(root, 'render-preview', [
    '--mode', 'single', '--out', png, '--manifest', manifestFile, '--dry-run',
  ]))) as DryRunResult<SpatialManifest>;
  assert.equal(preview.dryRun, true);
  assert.ok(preview.planned.some((change) => change.path === png));
  assert.ok(preview.planned.some((change) => change.path === manifestFile));
  assert.equal(existsSync(png), false);
  assert.equal(existsSync(manifestFile), false);
  assert.deepEqual(snapshot(root), before);

  const out = join(root, 'dry-build');
  const build = assertSuccess(runCli(workspaceArgs(root, 'build', ['--out', out, '--dry-run']))) as DryRunResult<{ source: string; baked: string }>;
  assert.equal(build.dryRun, true);
  assert.deepEqual(build.planned.map((change) => change.path).sort(), [
    join(out, 'character.baked.json'),
    join(out, 'character.source.json'),
  ]);
  assert.equal(existsSync(out), false);
  assert.deepEqual(snapshot(root), before);
});

test('checkpoint and undo restore a snapshot as a new revision', async (t) => {
  const root = await makeWorkspace(t);
  const checkpoint = assertSuccess(runCli(workspaceArgs(root, 'checkpoint', ['--name', 'before edit']))) as { id: string; revision: number };
  assert.equal(checkpoint.id, 'checkpoint-1');
  assert.equal(checkpoint.revision, 1);

  const patchFile = join(root, 'patch.json');
  writeJson(patchFile, { row: 0, col: 0, rows: ['!'] });
  assertSuccess(runCli(workspaceArgs(root, 'patch-part-region', ['--part', 'torso', '--patch', patchFile])));
  const undone = assertSuccess(runCli(workspaceArgs(root, 'undo', ['--id', checkpoint.id]))) as { revision: number; result: { restored: { id: string } } };
  assert.equal(undone.revision, 4);
  assert.equal(undone.result.restored.id, checkpoint.id);
  const workspace = await CharacterWorkspace.open(root);
  const representation = workspace.readBundle().parts.torso.representations['pxs-2d'] as Pxs2DRepresentation;
  assert.deepEqual(representation.grid, ['AA']);
});

test('workspace errors and malformed CLI inputs use the specified JSON exits', async (t) => {
  const root = await makeWorkspace(t);
  const usage = runCli(['upsert-part']);
  assert.equal(usage.status, 1, usage.stderr);
  assert.equal(parseError(usage.stderr).code, 'USAGE');

  const missing = runCli(workspaceArgs(join(root, 'missing'), 'validate'));
  assert.equal(missing.status, 2, missing.stderr);
  assert.equal(parseError(missing.stderr).code, 'WORKSPACE_INVALID');

  const patchFile = join(root, 'patch.json');
  writeFileSync(patchFile, '{');
  const malformed = runCli(workspaceArgs(root, 'patch-part-region', ['--part', 'torso', '--patch', patchFile]));
  assert.equal(malformed.status, 2, malformed.stderr);
  assert.equal(parseError(malformed.stderr).code, 'INPUT_INVALID');

  const badNumber = runCli(workspaceArgs(root, 'checkpoint', ['--expected-revision', 'nope']));
  assert.equal(badNumber.status, 2, badNumber.stderr);
  assert.equal(parseError(badNumber.stderr).code, 'INPUT_INVALID');

  const noCheckpoint = runCli(workspaceArgs(root, 'undo', ['--id', 'checkpoint-999']));
  assert.equal(noCheckpoint.status, 4, noCheckpoint.stderr);
  assert.equal(parseError(noCheckpoint.stderr).code, 'CHECKPOINT_MISSING');

  const badPreview = runCli(workspaceArgs(root, 'render-preview', [
    '--mode', 'single', '--out', join(root, 'bad.png'), '--scale', '3.5',
  ]));
  assert.equal(badPreview.status, 4, badPreview.stderr);
  assert.equal(parseError(badPreview.stderr).code, 'PREVIEW_INVALID');
});

test('import-png concept mode supports adaptive default, palette option and refuses face guard', async (t) => {
  const root = await makeWorkspace(t, conceptBundle(48));
  const png = join(root, 'concept.png');
  writeFileSync(png, syntheticConceptPng());
  const adaptive = assertSuccess(runCli(workspaceArgs(root, 'import-png', [
    '--part', 'body', '--file', png, '--mode', 'concept', '--target-size', '48',
  ]))) as { revision: number; result: { width: number; height: number; grid: string[]; symbols: Record<string, unknown>; report: { colorMode: string } } };
  assert.equal(adaptive.revision, 2);
  assert.equal(adaptive.result.width, 48);
  assert.equal(adaptive.result.height, 48);
  assert.equal(adaptive.result.grid.length, 48);
  assert.equal(adaptive.result.report.colorMode, 'adaptive');
  assert.ok(Object.keys(adaptive.result.symbols).length > 0);

  const palette = assertSuccess(runCli(workspaceArgs(root, 'import-png', [
    '--part', 'body', '--file', png, '--mode', 'concept', '--target-size', '48',
    '--color-mode', 'palette', '--no-craft',
  ]))) as { revision: number; result: { report: { colorMode: string } } };
  assert.equal(palette.revision, 3);
  assert.equal(palette.result.report.colorMode, 'palette');

  const invalidPng = join(root, 'invalid.png');
  writeFileSync(invalidPng, 'not a png');
  const before = snapshot(root);
  const faceGuard = runCli(workspaceArgs(root, 'import-png', [
    '--part', 'body', '--file', png, '--mode', 'concept', '--target-size', '48', '--face-guard', 'semantic',
  ]));
  assert.equal(faceGuard.status, 1, faceGuard.stderr);
  assert.equal(parseError(faceGuard.stderr).code, 'USAGE');
  assert.deepEqual(snapshot(root), before);

  const badSize = runCli(workspaceArgs(root, 'import-png', [
    '--part', 'body', '--file', png, '--mode', 'concept', '--target-size', '64',
  ]));
  assert.equal(badSize.status, 2, badSize.stderr);
  assert.equal(parseError(badSize.stderr).code, 'INPUT_INVALID');

  const unknownSlot = runCli(workspaceArgs(root, 'import-png', [
    '--part', 'body', '--file', png, '--mode', 'concept', '--target-size', '48', '--allowed-slots', 'nope',
  ]));
  assert.equal(unknownSlot.status, 2, unknownSlot.stderr);
  assert.equal(parseError(unknownSlot.stderr).code, 'IMPORT_SLOT_UNKNOWN');

  const badPng = runCli(workspaceArgs(root, 'import-png', [
    '--part', 'body', '--file', invalidPng, '--mode', 'concept', '--target-size', '48',
  ]));
  assert.equal(badPng.status, 2, badPng.stderr);
  assert.equal(parseError(badPng.stderr).code, 'PNG_INVALID');
  assert.deepEqual(snapshot(root), before);
});

test('import-png concept craft failure exits 3 without mutating the workspace', async (t) => {
  const root = await makeWorkspace(t, conceptBundle(48));
  const png = join(root, 'concept.png');
  writeFileSync(png, syntheticConceptPng());
  const before = snapshot(root);
  const failure = runCli(workspaceArgs(root, 'import-png', [
    '--part', 'body', '--file', png, '--mode', 'concept', '--target-size', '48', '--color-mode', 'palette',
  ]));
  assert.equal(failure.status, 3, failure.stderr);
  assert.equal(failure.stdout, '');
  const error = parseError(failure.stderr);
  assert.equal(error.code, 'CRAFT_GATE_FAILED');
  assert.equal((error.details as { audit?: { passed?: boolean } }).audit?.passed, false);
  assert.deepEqual(snapshot(root), before);
});

test('audit-craft and validate --craft enforce craft gates with 0/3/2 exits', async (t) => {
  const goodRoot = await makeWorkspace(t, conceptBundle(48));
  const goodAudit = assertSuccess(runCli(workspaceArgs(goodRoot, 'audit-craft', ['--strict', '--json']))) as {
    schema: string; passed: boolean; actions: Record<string, { passed: boolean }>;
  };
  assert.equal(goodAudit.schema, 'pxs-gen/craft-bundle-audit/1');
  assert.equal(goodAudit.passed, true);
  assert.equal(goodAudit.actions.idle.passed, true);

  const badRoot = await makeWorkspace(t, fixtureBundle());
  const badAudit = runCli(workspaceArgs(badRoot, 'audit-craft', ['--json']));
  assert.equal(badAudit.status, 3, badAudit.stderr);
  assert.equal(badAudit.stdout, '');
  const badError = parseError(badAudit.stderr);
  assert.equal(badError.code, 'CRAFT_GATE_FAILED');
  assert.equal((badError.details as { audit?: { passed?: boolean } }).audit?.passed, false);

  const missing = runCli(workspaceArgs(join(goodRoot, 'missing'), 'audit-craft'));
  assert.equal(missing.status, 2, missing.stderr);
  assert.equal(parseError(missing.stderr).code, 'WORKSPACE_INVALID');

  const goodValidation = assertSuccess(runCli(workspaceArgs(goodRoot, 'validate', ['--strict', '--craft']))) as {
    ok: boolean; craft?: { passed: boolean };
  };
  assert.equal(goodValidation.ok, true);
  assert.equal(goodValidation.craft?.passed, true);

  const badValidation = runCli(workspaceArgs(badRoot, 'validate', ['--craft']));
  assert.equal(badValidation.status, 3, badValidation.stderr);
  const parsed = JSON.parse(badValidation.stdout) as { ok: boolean; craft?: { passed: boolean } };
  assert.equal(parsed.ok, false);
  assert.equal(parsed.craft?.passed, false);
});

test('simulate --workspace uses bt.json and repeats byte-identically', async (t) => {
  const root = await makeWorkspace(t, SIMULATOR_BUNDLE);
  writeJson(join(root, 'bt.json'), SIMULATOR_TREE);
  const args = workspaceArgs(root, 'simulate', ['--ticks', '30', '--seed', '42']);
  const first = runCli(args);
  assert.equal(first.status, 0, first.stderr);
  assert.equal(first.stderr, '');
  const result = JSON.parse(first.stdout) as SimulationResult;
  assert.equal(first.stdout, `${canonicalStringify(result)}\n`);
  assert.equal(result.tickCount, 30);
  assert.equal(result.stats.duplicateTriggers, 0);

  const second = runCli(args);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(second.stdout, first.stdout);

  rmSync(join(root, 'bt.json'));
  const missingTree = runCli(args);
  assert.equal(missingTree.status, 2, missingTree.stderr);
  assert.equal(parseError(missingTree.stderr).code, 'INPUT_INVALID');
  const treeFile = join(root, 'external-tree.json');
  writeJson(treeFile, SIMULATOR_TREE);
  const override = runCli([...args, '--tree', treeFile]);
  assert.equal(override.status, 0, override.stderr);
  assert.equal(override.stdout, first.stdout);

  writeJson(join(root, 'bt.json'), SIMULATOR_TREE);
  const both = runCli([...args, '--bundle', join(root, 'character.json')]);
  assert.equal(both.status, 1, both.stderr);
  assert.equal(parseError(both.stderr).code, 'USAGE');
});

test('compose-motion applies VFX, pose-preserving clip frames and events with dry-run and refusals', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-motion-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  await CharacterWorkspace.create(root, await readTemplate('pro-vanguard-72'));
  const originalSlashFrames = (await CharacterWorkspace.open(root)).readBundle().clips.slash?.frames ?? [];
  assert.ok(originalSlashFrames.length > 0);
  const specDir = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-motion-spec-'));
  t.after(() => rmSync(specDir, { recursive: true, force: true }));
  const specPath = resolve(REPO_ROOT, 'packages/bakery/test/fixtures/motion-slash.json');
  const spec = JSON.parse(readFileSync(specPath, 'utf8')) as Record<string, unknown>;
  const before = snapshot(root);

  const dry = assertSuccess(runCli(workspaceArgs(root, 'compose-motion', ['--spec', specPath, '--dry-run']))) as DryRunResult<unknown>;
  assert.equal(dry.dryRun, true);
  assert.equal(dry.revision, 1);
  assert.ok(dry.planned.some((change) => change.path === 'character.json'));
  assert.ok(dry.planned.some((change) => change.path === 'parts/vfx_slash.json'));
  assert.deepEqual(snapshot(root), before);

  const badSpec = join(specDir, 'bad-motion.json');
  writeJson(badSpec, { ...spec, frameCount: 0 });
  const bad = runCli(workspaceArgs(root, 'compose-motion', ['--spec', badSpec]));
  assert.equal(bad.status, 2, bad.stderr);
  assert.equal(bad.stdout, '');
  assert.equal(parseError(bad.stderr).code, 'MOTION_INPUT_INVALID');
  assert.deepEqual(snapshot(root), before);

  const unknownSpec = join(specDir, 'unknown-motion.json');
  writeJson(unknownSpec, { ...spec, actionId: 'missing', events: [], vfx: undefined });
  const unknown = runCli(workspaceArgs(root, 'compose-motion', ['--spec', unknownSpec]));
  assert.equal(unknown.status, 4, unknown.stderr);
  assert.equal(parseError(unknown.stderr).code, 'PATCH_SHAPE');
  assert.deepEqual(snapshot(root), before);

  const changedSpecPath = join(specDir, 'changed-motion.json');
  writeJson(changedSpecPath, { ...spec, frameMs: 100 });
  const applied = assertSuccess(runCli(workspaceArgs(root, 'compose-motion', [
    '--spec', changedSpecPath, '--expected-revision', '1',
  ]))) as {
    dryRun: false;
    revision: number;
    warnings: Array<{ code: string; target: string; id: string; atMs: number; deltaMs: number }>;
    result: { actionId: string; clipId: string; frameCount: number; eventIds: string[]; vfxPartId: string };
  };
  assert.equal(applied.dryRun, false);
  assert.equal(applied.revision, 2);
  assert.ok(
    applied.warnings.some((warning) => warning.code === 'TIME_OFFSET_CHANGED'
      && warning.target === 'volume' && warning.id === 'slash-hitbox' && warning.atMs === 96 && warning.deltaMs === 4),
    `slash-hitbox offset warning is surfaced: ${JSON.stringify(applied.warnings)}`,
  );
  assert.deepEqual(applied.result, {
    actionId: 'slash',
    clipId: 'slash-motion',
    frameCount: 5,
    eventIds: ['hitstop-slash', 'shake-slash'],
    vfxPartId: 'vfx_slash',
  });

  const bundle = (await CharacterWorkspace.open(root)).readBundle();
  const clip = bundle.clips['slash-motion'];
  assert.ok(clip);
  assert.deepEqual(bundle.actions.slash.clipRules, [{ clipId: 'slash-motion' }]);
  assert.deepEqual(bundle.actions.slash.events?.map((event) => event.id), ['hitstop-slash', 'shake-slash']);
  assert.equal(bundle.equipment.vfx, 'vfx_slash');
  assert.equal(bundle.parts.vfx_slash.slot, 'vfx');
  assert.deepEqual(bundle.parts.vfx_slash.visibility, { whenActionTags: ['slash'] });
  assert.equal(clip.frames[0]?.sockets.vfx?.hidden, true);
  assert.equal(clip.frames[2]?.sockets.vfx?.pose, 'f0');
  assert.equal(clip.frames[2]?.sockets.vfx?.hidden, undefined);
  assert.equal(clip.frames[3]?.sockets.vfx?.pose, 'f1');
  assert.equal(clip.frames[4]?.sockets.vfx?.hidden, true);
  assert.equal(clip.frames[0]?.sockets.torso?.pose, originalSlashFrames[0]?.sockets.torso?.pose);
  assert.equal(clip.frames[0]?.sockets.cape?.pose, originalSlashFrames[0]?.sockets.cape?.pose);
  assert.equal(clip.frames[0]?.sockets.hair?.pose, originalSlashFrames[0]?.sockets.hair?.pose);
  assert.ok(clip.frames[0]?.sockets.torso?.translate, 'motion translate is composed on the preserved pose socket');
  const validation = (await CharacterWorkspace.open(root)).validate({ strict: true });
  assert.equal(validation.ok, true, JSON.stringify(validation.issues.slice(0, 3)));
});

test('init accepts registry templates and refuses unknown ids with TEMPLATE_UNKNOWN', (t) => {
  const parent = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-init-'));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const root = join(parent, 'workspace');
  const child = runCli(['init', '--template', 'starter-humanoid', root]);
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stderr, '');
  const output = JSON.parse(child.stdout) as { template: string; revision: number; checkpoints: Array<{ name: string | null; revision: number; files: string[] }> };
  assert.equal(output.template, 'starter-humanoid');
  assert.equal(output.revision, 1);
  assert.deepEqual(output.checkpoints.map(({ name, revision }) => ({ name, revision })), [{ name: 'init', revision: 1 }]);
  assert.ok(output.checkpoints[0].files.includes('character.json'));
  assert.ok(output.checkpoints[0].files.includes('bt.json'));

  const unknownRoot = join(parent, 'unknown');
  const unknown = runCli(['init', '--template', 'unknown', unknownRoot]);
  assert.equal(unknown.status, 2, unknown.stderr);
  assert.equal(unknown.stdout, '');
  assert.equal(parseError(unknown.stderr).code, 'TEMPLATE_UNKNOWN');
  assert.equal(existsSync(unknownRoot), false);
});
