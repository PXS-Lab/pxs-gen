import assert from 'node:assert/strict';
import { access, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';

import { CharacterWorkspace, WorkspaceError, type CommitPhase } from '../src/index.ts';
import { makeWorkspace, part } from './fixtures.ts';

async function trackedBytes(root: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {
    'character.json': await readFile(join(root, 'character.json'), 'utf8'),
  };
  for (const name of (await readdir(join(root, 'parts'))).sort()) {
    files[`parts/${name}`] = await readFile(join(root, 'parts', name), 'utf8');
  }
  return files;
}

test('checkpoint records every tracked file and undo restores it at a higher revision', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const before = await trackedBytes(root);
  const checkpoint = await workspace.checkpoint('before-edit');
  assert.equal(checkpoint.id, 'checkpoint-1');
  assert.deepEqual(checkpoint.files, ['character.json', 'parts/helmet.json', 'parts/torso.json']);
  assert.equal(workspace.revision, 2);

  await workspace.patchPartRegion('torso', { row: 0, col: 0, rows: ['!'], boundsMode: 'strict' });
  await workspace.upsertPart(part('blade', 'head', ['A']));
  const revision = workspace.revision;
  const restored = await workspace.undo();
  assert.equal(restored.revision, revision + 1);
  assert.equal(restored.result.restored.id, checkpoint.id);
  assert.deepEqual(await trackedBytes(root), before);
  await assert.rejects(() => access(join(root, 'parts/blade.json')));
});

test('undo dry-run plans the restore without changing files or revision', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const checkpoint = await workspace.checkpoint('before-edit');
  await workspace.patchPartRegion('torso', { row: 0, col: 0, rows: ['!'], boundsMode: 'strict' });
  const before = await trackedBytes(root);
  const revision = workspace.revision;

  const restored = await workspace.undo(checkpoint.id, { dryRun: true });
  assert.ok(restored.dryRun);
  assert.equal(restored.revision, revision);
  assert.equal(restored.result.restored.id, checkpoint.id);
  assert.ok(restored.planned.some((change) => change.path === 'parts/torso.json' && change.kind === 'update'));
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
    onCommitPhase: (phase) => {
      if (phase === 'renameRevision') throw new Error('crash before revision');
    },
  });
  await assert.rejects(() => workspace.patchPartAnchor('torso', { x: 2, y: 0 }), { code: 'COMMIT_FAILED' });
  assert.equal(workspace.revision, 1);
  await CharacterWorkspace.open(root);
  assert.deepEqual(await trackedBytes(root), before);
  assert.deepEqual(await readdir(join(root, '.pxs-gen/tmp')), []);
});

test('open cleans a journal at the committed revision without rolling back', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  await workspace.patchPartAnchor('torso', { x: 2, y: 0 });
  await mkdir(join(root, '.pxs-gen/tmp'), { recursive: true });
  await writeFile(join(root, '.pxs-gen/tmp/journal.json'), JSON.stringify({ revision: 2, files: [] }), 'utf8');
  const reopened = await CharacterWorkspace.open(root);
  assert.equal(reopened.revision, 2);
  assert.deepEqual(reopened.readBundle().parts.torso.representations['pxs-2d'], {
    anchor: [2, 0],
    noOutline: true,
    symbols: {
      A: { kind: 'color', slot: 'armor', rgba: [128, 128, 128, 255] },
      s: { kind: 'color', slot: 'skin', rgba: [200, 150, 130, 255] },
    },
    grid: ['AA'],
  });
  assert.deepEqual(await readdir(join(root, '.pxs-gen/tmp')), []);
});
