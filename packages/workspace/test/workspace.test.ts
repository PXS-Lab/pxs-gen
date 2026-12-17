import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { canonicalStringify } from '@pxs-gen/protocol';
import { CharacterWorkspace, WorkspaceError, previewWorkspaceReadOnly, readBuild, writeBuild, type CommitPhase } from '../src/index.ts';
import { fixtureBundle, makeWorkspace, part, workspaceFiles } from './fixtures.ts';

async function snapshot(root: string): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  result['character.json'] = await readFile(join(root, 'character.json'), 'utf8');
  result['.pxs-gen/revision.json'] = await readFile(join(root, '.pxs-gen/revision.json'), 'utf8');
  return result;
}

test('open adopts an external workspace at revision 1 and reads a self-contained v2 bundle', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  assert.equal(workspace.revision, 1);
  const bundle = workspace.readBundle();
  assert.equal(bundle.schemaVersion, 'pxs-gen/2.0');
  assert.deepEqual(Object.keys(bundle.parts), ['hair', 'helmet']);
  assert.equal(Object.hasOwn(workspace, 'tree'), false);
});

test('open refuses missing or malformed committed state', async (t) => {
  const { root } = await makeWorkspace(t);
  await assert.rejects(() => CharacterWorkspace.open(join(root, 'missing')), { code: 'WORKSPACE_INVALID' });
  await mkdir(join(root, '.pxs-gen'), { recursive: true });
  await writeFile(join(root, '.pxs-gen/revision.json'), '{', 'utf8');
  await assert.rejects(() => CharacterWorkspace.open(root), { code: 'WORKSPACE_INVALID' });
});

test('stale expectedRevision fails with details and zero writes', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const before = await snapshot(root);
  await assert.rejects(
    () => workspace.upsertPart(part('helmet', 'helmet', ['11']), { expectedRevision: 0 }),
    (error: unknown) => {
      assert.ok(error instanceof WorkspaceError);
      assert.equal(error.code, 'STALE_REVISION');
      assert.deepEqual(error.details, { expected: 0, actual: 1 });
      return true;
    },
  );
  assert.deepEqual(await snapshot(root), before);
});

for (const phase of ['writeTemp', 'backup', 'renameData', 'renameRevision', 'cleanup'] as CommitPhase[]) {
  test(`injected ${phase} failure rolls back every byte and the revision`, async (t) => {
    const { root } = await makeWorkspace(t);
    const workspace = await CharacterWorkspace.open(root, {
      onCommitPhase: (actual) => {
        if (actual === phase) throw new Error(`injected ${phase}`);
      },
    });
    const before = await snapshot(root);
    await assert.rejects(
      () => workspace.patchPartRegion('helmet', { row: 0, col: 0, rows: ['!'], boundsMode: 'strict' }),
      (error: unknown) => error instanceof WorkspaceError && error.code === 'COMMIT_FAILED',
    );
    assert.deepEqual(await snapshot(root), before);
    assert.deepEqual(await readdir(join(root, '.pxs-gen/tmp')), []);
  });
}

test('dryRun returns planned changes without touching files, staging or revision', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const before = await snapshot(root);
  const result = await workspace.patchPartAnchor('hair', { x: 0, y: 1 }, { dryRun: true });
  assert.equal(result.dryRun, true);
  if (!result.dryRun) return;
  assert.equal(result.revision, 1);
  assert.equal(result.planned.length, 1);
  assert.equal(result.planned[0].path, 'character.json');
  assert.equal(result.planned[0].kind, 'update');
  assert.deepEqual(await snapshot(root), before);
  assert.deepEqual(await readdir(join(root, '.pxs-gen/tmp')), []);
});

test('create writes canonical files, revision 1 and the init checkpoint through one commit', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-workspace-create-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const workspace = await CharacterWorkspace.create(root, workspaceFiles(fixtureBundle()), { checkpointName: 'init' });
  assert.equal(workspace.revision, 1);
  assert.equal(
    await readFile(join(root, 'character.json'), 'utf8'),
    canonicalStringify(fixtureBundle()),
  );
  assert.deepEqual(workspace.listCheckpoints().map((entry) => [entry.id, entry.name, entry.revision]), [
    ['checkpoint-1', 'init', 1],
  ]);
});

test('previewWorkspaceReadOnly returns only preview data and leaves a standalone directory unchanged', async (t) => {
  const { root, files } = await makeWorkspace(t);
  const before = await readdir(root, { recursive: true, encoding: 'utf8' });
  const result = await previewWorkspaceReadOnly(root, { mode: 'single', actionId: 'idle', frameIndex: 0 });
  assert.deepEqual(Object.keys(result).sort(), ['height', 'manifest', 'png', 'width']);
  assert.equal(typeof (result as unknown as Record<string, unknown>).mutate, 'undefined');
  assert.equal(typeof (result as unknown as Record<string, unknown>).checkpoint, 'undefined');
  assert.equal(await readFile(join(root, 'character.json'), 'utf8'), files['character.json']);
  assert.deepEqual(await readdir(root, { recursive: true, encoding: 'utf8' }), before);
});

test('previewWorkspaceReadOnly reports a pending initial create journal before reading workspace files', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-workspace-pending-initial-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, '.pxs-gen/tmp'), { recursive: true });
  const pending = canonicalStringify(fixtureBundle());
  await writeFile(join(root, '.pxs-gen/tmp/1-0.new'), pending, 'utf8');
  await writeFile(join(root, '.pxs-gen/tmp/journal.json'), JSON.stringify({
    revision: 1,
    files: [{ path: 'character.json', temp: '1-0.new', backup: '1-0.old', existed: false }],
  }), 'utf8');
  const beforeEntries = await readdir(root, { recursive: true, encoding: 'utf8' });
  const beforeTemp = await readFile(join(root, '.pxs-gen/tmp/1-0.new'), 'utf8');

  await assert.rejects(
    () => previewWorkspaceReadOnly(root, { mode: 'single', actionId: 'idle', frameIndex: 0 }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'RECOVERY_REQUIRED',
  );
  assert.deepEqual(await readdir(root, { recursive: true, encoding: 'utf8' }), beforeEntries);
  assert.equal(await readFile(join(root, '.pxs-gen/tmp/1-0.new'), 'utf8'), beforeTemp);
  assert.equal(existsSync(join(root, 'character.json')), false);
});

test('init survives a direct edit and every checkpoint allocates the committed revision', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-workspace-checkpoint-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const starter = canonicalStringify(fixtureBundle());
  const workspace = await CharacterWorkspace.create(root, { 'character.json': starter }, { checkpointName: 'init' });
  const edited = canonicalStringify({
    ...fixtureBundle(),
    parts: { ...fixtureBundle().parts, chest: part('starter-chest', 'chest', ['1']) },
    equipment: { ...fixtureBundle().equipment, chest: 'starter-chest' },
  });
  await writeFile(join(root, 'character.json'), edited, 'utf8');

  const first = await workspace.checkpoint('edited');
  assert.deepEqual(first, { id: 'checkpoint-2', name: 'edited', revision: 2, files: ['character.json'] });
  const checkpoint1 = await readFile(join(root, '.pxs-gen/checkpoints/checkpoint-1.json'), 'utf8');
  const checkpoint2 = await readFile(join(root, '.pxs-gen/checkpoints/checkpoint-2.json'), 'utf8');
  assert.equal(JSON.parse(checkpoint1).files['character.json'], starter);
  assert.equal(JSON.parse(checkpoint2).files['character.json'], edited);
  assert.deepEqual(workspace.listCheckpoints().map((entry) => [entry.id, entry.name, entry.revision]), [
    ['checkpoint-1', 'init', 1],
    ['checkpoint-2', 'edited', 2],
  ]);

  await workspace.patchPartAnchor('hair', { x: 0, y: 1 });
  const latest = await workspace.undo();
  assert.equal(latest.dryRun, false);
  if (latest.dryRun) return;
  assert.deepEqual(latest.result.restored.id, 'checkpoint-2');
  assert.equal(latest.revision, 4);
  assert.equal(workspace.readBundle().parts.chest?.id, 'starter-chest');
  assert.deepEqual(workspace.readBundle().parts.hair?.raster.default.anchor, [0, 0]);

  const initial = await workspace.undo('checkpoint-1');
  assert.equal(initial.dryRun, false);
  if (initial.dryRun) return;
  assert.equal(initial.revision, 5);
  assert.equal(await readFile(join(root, 'character.json'), 'utf8'), starter);
  assert.equal(workspace.readBundle().parts.chest, undefined);

  const further = await workspace.checkpoint('after-restore');
  assert.deepEqual(further, { id: 'checkpoint-6', name: 'after-restore', revision: 6, files: ['character.json'] });
  assert.equal(await readFile(join(root, '.pxs-gen/checkpoints/checkpoint-1.json'), 'utf8'), checkpoint1);
  assert.equal(await readFile(join(root, '.pxs-gen/checkpoints/checkpoint-2.json'), 'utf8'), checkpoint2);
  assert.deepEqual(workspace.listCheckpoints().map((entry) => entry.id), ['checkpoint-1', 'checkpoint-2', 'checkpoint-6']);
});

test('create canonicalizes a pretty-printed character.json before committing', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-workspace-create-pretty-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const pretty = `${JSON.stringify(fixtureBundle(), null, 2)}\n`;
  const workspace = await CharacterWorkspace.create(root, { 'character.json': pretty }, { checkpointName: 'init' });
  const stored = await readFile(join(root, 'character.json'), 'utf8');
  assert.equal(stored, canonicalStringify(fixtureBundle()));
  assert.equal(workspace.readBundle().id, 'test-hero');
});

test('create rejects an invalid v2 bundle with validation issues and no workspace files', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-workspace-create-invalid-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const bundle = fixtureBundle();
  const files = workspaceFiles({ ...bundle, schemaVersion: 'pxs-gen/1.0' } as never);
  await assert.rejects(
    () => CharacterWorkspace.create(root, files),
    (error: unknown) => {
      assert.ok(error instanceof WorkspaceError);
      assert.equal(error.code, 'VALIDATION_FAILED');
      const details = error.details as { issues: Array<{ code: string; path: string }> };
      assert.ok(details.issues.some((issue) => issue.code === 'V2_SCHEMA_UNSUPPORTED' && issue.path === '/schemaVersion'));
      return true;
    },
  );
  assert.deepEqual(await readdir(root), []);
});

test('create rejects any key other than character.json before writing', async (t) => {
  const parent = await mkdtemp(join(tmpdir(), 'pxs-workspace-create-extra-'));
  t.after(() => rm(parent, { recursive: true, force: true }));
  const root = join(parent, 'ws');
  const files = {
    ...workspaceFiles(fixtureBundle()),
    'LICENSE-MANIFEST.json': JSON.stringify({ schema: 'pxs-gen/license-manifest/1' }),
  };
  await assert.rejects(
    () => CharacterWorkspace.create(root, files, { checkpointName: 'init' }),
    (error: unknown) => {
      assert.ok(error instanceof WorkspaceError);
      assert.equal(error.code, 'WORKSPACE_INVALID');
      assert.deepEqual(error.details, { unsupported: ['LICENSE-MANIFEST.json'] });
      return true;
    },
  );
  assert.equal(existsSync(root), false);
});

test('zero-width patch rows reject without revision or byte change', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const before = await snapshot(root);
  await assert.rejects(
    () => workspace.patchPartRegion('helmet', {
      row: 0,
      col: 0,
      rows: [''],
      boundsMode: 'strict',
      anchorDelta: { x: 1, y: 0 },
    }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PATCH_SHAPE',
  );
  assert.equal(workspace.revision, 1);
  assert.deepEqual(await snapshot(root), before);
});

test('readBuild rejects malformed durations, rgba payloads, frame identity and diagnostics', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const paths = await writeBuild(workspace, join(root, 'build'));
  const valid = await readBuild(paths.build);
  assert.equal(valid.schema, 'pxs-gen/build/2.0');
  const base = JSON.parse(await readFile(paths.build, 'utf8')) as {
    frames: Record<string, { frames: Array<Record<string, unknown>> }>;
    diagnostics: unknown[];
  };
  const cases: Array<[string, (artifact: typeof base) => void]> = [
    ['zero duration', (artifact) => { artifact.frames.idle!.frames[0]!.durationMs = 0; }],
    ['fractional duration', (artifact) => { artifact.frames.idle!.frames[0]!.durationMs = 1.5; }],
    ['short rgba', (artifact) => { artifact.frames.idle!.frames[0]!.rgba = Buffer.alloc(10).toString('base64'); }],
    ['non-base64 rgba', (artifact) => { artifact.frames.idle!.frames[0]!.rgba = '***'; }],
    ['actionId mismatch', (artifact) => { artifact.frames.idle!.frames[0]!.actionId = 'walk'; }],
    ['frameIndex mismatch', (artifact) => { artifact.frames.idle!.frames[0]!.frameIndex = 1; }],
    ['unknown pose', (artifact) => { artifact.frames.idle!.frames[0]!.requestedPose = 'bogus'; }],
    ['unknown diagnostic code', (artifact) => {
      artifact.diagnostics = [{ code: 'BOGUS', severity: 'error', actionId: 'idle', frameIndex: 0, path: '/x', details: {} }];
    }],
    ['null diagnostic', (artifact) => { artifact.diagnostics = [null]; }],
  ];
  for (const [name, mutate] of cases) {
    const artifact = structuredClone(base);
    mutate(artifact);
    const path = join(root, `bad-build-${name.replaceAll(' ', '-')}.json`);
    await writeFile(path, JSON.stringify(artifact), 'utf8');
    await assert.rejects(
      () => readBuild(path),
      (error: unknown) => error instanceof WorkspaceError && error.code === 'WORKSPACE_INVALID',
      name,
    );
  }
});

test('removed legacy feature methods are absent from CharacterWorkspace', () => {
  for (const method of [
    'auditCraft',
    'patchClip',
    'patchActionEvents',
    'patchClipRules',
    'patchComposeMotion',
    'importAseprite',
    'setTree',
  ]) {
    assert.equal(Object.hasOwn(CharacterWorkspace.prototype, method), false, method);
  }
});
