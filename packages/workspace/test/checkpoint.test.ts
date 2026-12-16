import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { CharacterWorkspace, WorkspaceError, type CommitPhase } from '../src/index.ts';
import { fixtureBundle, makeWorkspace, part, workspaceFiles } from './fixtures.ts';

async function trackedBytes(root: string): Promise<Record<string, string>> {
  return {
    'character.json': await readFile(join(root, 'character.json'), 'utf8'),
  };
}

test('checkpoint records every tracked file and undo restores it at a higher revision', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const before = await trackedBytes(root);
  const checkpoint = await workspace.checkpoint('before-edit');
  assert.equal(checkpoint.id, 'checkpoint-1');
  assert.deepEqual(checkpoint.files, ['character.json']);
  assert.equal(workspace.revision, 2);

  await workspace.patchPartRegion('helmet', { row: 0, col: 0, rows: ['!'], boundsMode: 'strict' });
  await workspace.upsertPart(part('chest', 'chest', ['1']));
  const revision = workspace.revision;
  const restored = await workspace.undo();
  assert.equal(restored.revision, revision + 1);
  assert.equal(restored.result.restored.id, checkpoint.id);
  assert.deepEqual(await trackedBytes(root), before);
  assert.equal(workspace.readBundle().parts.chest, undefined);
});

test('undo dry-run plans the restore without changing files or revision', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const checkpoint = await workspace.checkpoint('before-edit');
  await workspace.patchPartRegion('helmet', { row: 0, col: 0, rows: ['!'], boundsMode: 'strict' });
  const before = await trackedBytes(root);
  const revision = workspace.revision;

  const restored = await workspace.undo(checkpoint.id, { dryRun: true });
  assert.ok(restored.dryRun);
  assert.equal(restored.revision, revision);
  assert.equal(restored.result.restored.id, checkpoint.id);
  assert.ok(restored.planned.some((change) => change.path === 'character.json' && change.kind === 'update'));
  assert.equal(workspace.revision, revision);
  assert.deepEqual(await trackedBytes(root), before);
  assert.deepEqual(await readdir(join(root, '.pxs-gen/tmp')), []);
});

test('undo rejects an unknown checkpoint id', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  await assert.rejects(
    () => workspace.undo('checkpoint-999'),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'CHECKPOINT_MISSING',
  );
});

test('open rolls back a journal below the committed revision', async (t) => {
  const { root } = await makeWorkspace(t);
  const before = await trackedBytes(root);
  const workspace = await CharacterWorkspace.open(root, {
    onCommitPhase: (phase: CommitPhase) => {
      if (phase === 'renameRevision') throw new Error('crash before revision');
    },
  });
  await assert.rejects(() => workspace.patchPartAnchor('hair', { x: 0, y: 1 }), { code: 'COMMIT_FAILED' });
  assert.equal(workspace.revision, 1);
  await CharacterWorkspace.open(root);
  assert.deepEqual(await trackedBytes(root), before);
  assert.deepEqual(await readdir(join(root, '.pxs-gen/tmp')), []);
});

test('open cleans a journal at the committed revision without rolling back', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  await workspace.patchPartAnchor('hair', { x: 0, y: 1 });
  await mkdir(join(root, '.pxs-gen/tmp'), { recursive: true });
  await writeFile(join(root, '.pxs-gen/tmp/journal.json'), JSON.stringify({ revision: 2, files: [] }), 'utf8');
  const reopened = await CharacterWorkspace.open(root);
  assert.equal(reopened.revision, 2);
  assert.deepEqual(reopened.readBundle().parts.hair?.raster.default.anchor, [0, 1]);
  assert.deepEqual(await readdir(join(root, '.pxs-gen/tmp')), []);
});

test('create, checkpoint and undo keep one fixed character.json file set', async (t) => {
  const parent = await mkdtemp(join(tmpdir(), 'pxs-workspace-file-set-'));
  t.after(() => rm(parent, { recursive: true, force: true }));
  const root = join(parent, 'ws');
  const workspace = await CharacterWorkspace.create(root, workspaceFiles(fixtureBundle()), { checkpointName: 'init' });
  assert.deepEqual(workspace.listCheckpoints().map((entry) => entry.files), [['character.json']]);
  assert.deepEqual((await readdir(root)).filter((name) => name !== '.pxs-gen').sort(), ['character.json']);

  await workspace.patchPartRegion('helmet', { row: 0, col: 0, rows: ['!'], boundsMode: 'strict' });
  const before = await trackedBytes(root);
  const mid = await workspace.checkpoint('before-edit');
  assert.equal(mid.id, 'checkpoint-2');
  assert.deepEqual(mid.files, ['character.json']);
  await workspace.upsertPart(part('chest', 'chest', ['1']));
  assert.deepEqual((await readdir(root)).filter((name) => name !== '.pxs-gen').sort(), ['character.json']);
  const revision = workspace.revision;

  const restored = await workspace.undo(mid.id);
  assert.equal(restored.dryRun, false);
  assert.equal(restored.revision, revision + 1);
  assert.equal(restored.result.restored.id, mid.id);
  assert.deepEqual(await trackedBytes(root), before);
  assert.deepEqual((await readdir(root)).filter((name) => name !== '.pxs-gen').sort(), ['character.json']);
  assert.deepEqual(workspace.readBundle().parts.helmet?.raster.default.grid, ['.1']);
  assert.equal(workspace.readBundle().parts.chest, undefined);
  assert.deepEqual(workspace.listCheckpoints().map((entry) => entry.files), [['character.json'], ['character.json']]);
});
