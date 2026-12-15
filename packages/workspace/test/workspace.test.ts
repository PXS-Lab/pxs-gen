import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { CharacterWorkspace, WorkspaceError, type CommitPhase } from '../src/index.ts';
import { fixtureBundle, makeWorkspace, part, workspaceFiles, writeWorkspaceFiles } from './fixtures.ts';

async function snapshot(root: string): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  result['character.json'] = await readFile(join(root, 'character.json'), 'utf8');
  result['.pxs-gen/revision.json'] = await readFile(join(root, '.pxs-gen/revision.json'), 'utf8');
  for (const name of (await readdir(join(root, 'parts'))).sort()) {
    result[`parts/${name}`] = await readFile(join(root, 'parts', name), 'utf8');
  }
  return result;
}

test('open adopts an external workspace at revision 1 and reads a sorted bundle', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  assert.equal(workspace.revision, 1);
  assert.deepEqual(Object.keys(workspace.readBundle().parts), ['helmet', 'torso']);
  assert.equal(workspace.tree, null);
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
    () => workspace.upsertPart(part('blade', 'head', ['A']), { expectedRevision: 0 }),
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
      () => workspace.patchPartRegion('torso', { row: 0, col: 0, rows: ['!'], boundsMode: 'strict' }),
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
  const result = await workspace.patchPartAnchor('torso', { x: 1, y: 0 }, { dryRun: true });
  assert.equal(result.dryRun, true);
  if (!result.dryRun) return;
  assert.equal(result.revision, 1);
  assert.equal(result.planned.length, 1);
  assert.equal(result.planned[0].kind, 'update');
  assert.deepEqual(await snapshot(root), before);
  assert.deepEqual(await readdir(join(root, '.pxs-gen/tmp')), []);
});

test('create writes files, revision 1 and the init checkpoint through one commit', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-workspace-create-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const workspace = await CharacterWorkspace.create(root, workspaceFiles(fixtureBundle()), { checkpointName: 'init' });
  assert.equal(workspace.revision, 1);
  assert.deepEqual(workspace.listCheckpoints().map((entry) => [entry.id, entry.name, entry.revision]), [
    ['checkpoint-1', 'init', 1],
  ]);
});
