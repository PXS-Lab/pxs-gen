import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';

import { CharacterWorkspace, WorkspaceError, type CommitPhase } from '../src/index.ts';
import { fixtureBundle, makeWorkspace, part, workspaceFiles, writeWorkspaceFiles } from './fixtures.ts';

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

interface SecurityWorkspace {
  readonly parent: string;
  readonly root: string;
  readonly sentinel: string;
  readonly originalSentinel: string;
  readonly originalCharacter: string;
}

async function securityWorkspace(t: TestContext): Promise<SecurityWorkspace> {
  const parent = await mkdtemp(join(tmpdir(), 'pxs-workspace-security-'));
  t.after(() => rm(parent, { recursive: true, force: true }));
  const root = join(parent, 'ws');
  await writeWorkspaceFiles(root, workspaceFiles(fixtureBundle()));
  await CharacterWorkspace.open(root);
  const sentinel = join(parent, 'sentinel.txt');
  const originalSentinel = 'outside-root-sentinel';
  await writeFile(sentinel, originalSentinel, 'utf8');
  const originalCharacter = await readFile(join(root, 'character.json'), 'utf8');
  return { parent, root, sentinel, originalSentinel, originalCharacter };
}

async function writeJournal(root: string, journal: unknown): Promise<void> {
  await mkdir(join(root, '.pxs-gen/tmp'), { recursive: true });
  await writeFile(join(root, '.pxs-gen/tmp/journal.json'), JSON.stringify(journal), 'utf8');
}

async function writeCheckpointFile(root: string, name: string, record: unknown): Promise<void> {
  await mkdir(join(root, '.pxs-gen/checkpoints'), { recursive: true });
  await writeFile(join(root, '.pxs-gen/checkpoints', name), JSON.stringify(record), 'utf8');
}

test('crafted journal paths and backup basenames are rejected without touching outside or tracked files', async (t) => {
  const cases: Array<[string, (ctx: SecurityWorkspace) => unknown]> = [
    ['parent traversal path', () => ({
      revision: 2,
      files: [{ path: '../sentinel.txt', temp: '2-0.new', backup: '2-0.old', existed: false }],
    })],
    ['absolute path', (ctx) => ({
      revision: 2,
      files: [{ path: ctx.sentinel, temp: '2-0.new', backup: '2-0.old', existed: false }],
    })],
    ['backslash path', () => ({
      revision: 2,
      files: [{ path: '..\\sentinel.txt', temp: '2-0.new', backup: '2-0.old', existed: false }],
    })],
    ['NUL path', () => ({
      revision: 2,
      files: [{ path: 'character.json\0', temp: '2-0.new', backup: '2-0.old', existed: false }],
    })],
    ['dot path', () => ({
      revision: 2,
      files: [{ path: './character.json', temp: '2-0.new', backup: '2-0.old', existed: true }],
    })],
    ['embedded dotdot path', () => ({
      revision: 2,
      files: [{ path: '.pxs-gen/../sentinel.txt', temp: '2-0.new', backup: '2-0.old', existed: false }],
    })],
    ['empty path', () => ({
      revision: 2,
      files: [{ path: '', temp: '2-0.new', backup: '2-0.old', existed: false }],
    })],
    ['untracked file path', async (ctx) => {
      await writeFile(join(ctx.root, 'victim.txt'), 'victim-original', 'utf8');
      return {
        revision: 2,
        files: [{ path: 'victim.txt', temp: '2-0.new', backup: '2-0.old', existed: false }],
      };
    }],
    ['checkpoint metadata path', () => ({
      revision: 2,
      files: [{ path: '.pxs-gen/checkpoints/checkpoint-1.json', temp: '2-0.new', backup: '2-0.old', existed: false }],
    })],
    ['backup traversal basename', () => ({
      revision: 2,
      files: [{ path: 'character.json', temp: '2-0.new', backup: '../../../sentinel.txt', existed: true }],
    })],
    ['backup absolute basename', (ctx) => ({
      revision: 2,
      files: [{ path: 'character.json', temp: '2-0.new', backup: ctx.sentinel, existed: true }],
    })],
    ['backup nested basename', () => ({
      revision: 2,
      files: [{ path: 'character.json', temp: '2-0.new', backup: 'sub/2-0.old', existed: true }],
    })],
    ['temp traversal basename', () => ({
      revision: 2,
      files: [{ path: 'character.json', temp: '../2-0.new', backup: '2-0.old', existed: true }],
    })],
    ['malformed entry', () => ({ revision: 2, files: [null] })],
    ['malformed revision', () => ({
      revision: 0,
      files: [{ path: 'character.json', temp: '2-0.new', backup: '2-0.old', existed: true }],
    })],
  ];
  for (const [name, build] of cases) {
    const ctx = await securityWorkspace(t);
    const journal = await build(ctx);
    await writeJournal(ctx.root, journal);
    await assert.rejects(
      () => CharacterWorkspace.open(ctx.root),
      (error: unknown) => error instanceof WorkspaceError && error.code === 'WORKSPACE_INVALID',
      name,
    );
    assert.equal(await readFile(ctx.sentinel, 'utf8'), ctx.originalSentinel, `${name}: sentinel`);
    assert.equal(await readFile(join(ctx.root, 'character.json'), 'utf8'), ctx.originalCharacter, `${name}: character`);
    if (name === 'untracked file path') {
      assert.equal(await readFile(join(ctx.root, 'victim.txt'), 'utf8'), 'victim-original', name);
    }
  }
});

test('crafted checkpoint ids and filenames are rejected with stable workspace errors', async (t) => {
  const { root } = await securityWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  for (const invalid of ['../sentinel', '/tmp/sentinel', 'checkpoint-0', 'checkpoint-01', 'Checkpoint-1', 'checkpoint-1x']) {
    await assert.rejects(
      () => workspace.undo(invalid),
      (error: unknown) => error instanceof WorkspaceError && error.code === 'WORKSPACE_INVALID',
      invalid,
    );
  }

  const invalidRecords: Array<[string, unknown]> = [
    ['parent id', { id: '../sentinel', name: null, revision: 1, files: { 'character.json': await readFile(join(root, 'character.json'), 'utf8') } }],
    ['absolute id', { id: '/tmp/sentinel', name: null, revision: 1, files: { 'character.json': await readFile(join(root, 'character.json'), 'utf8') } }],
    ['zero id', { id: 'checkpoint-0', name: null, revision: 1, files: { 'character.json': await readFile(join(root, 'character.json'), 'utf8') } }],
    ['missing character snapshot', { id: 'checkpoint-1', name: null, revision: 1, files: {} }],
    ['malformed revision', { id: 'checkpoint-0', name: null, revision: 0, files: { 'character.json': '{}' } }],
    ['id filename mismatch', { id: 'checkpoint-2', name: null, revision: 2, files: { 'character.json': '{}' } }],
    ['id revision mismatch', { id: 'checkpoint-1', name: null, revision: 2, files: { 'character.json': '{}' } }],
  ];
  for (const [name, record] of invalidRecords) {
    const crafted = await securityWorkspace(t);
    await mkdir(join(crafted.root, '.pxs-gen/checkpoints'), { recursive: true });
    await writeCheckpointFile(crafted.root, 'checkpoint-1.json', record);
    const craftedWorkspace = await CharacterWorkspace.open(crafted.root);
    assert.throws(
      () => craftedWorkspace.listCheckpoints(),
      (error: unknown) => error instanceof WorkspaceError && error.code === 'WORKSPACE_INVALID',
      name,
    );
    assert.equal(await readFile(crafted.sentinel, 'utf8'), crafted.originalSentinel, `${name}: sentinel`);
  }

  const invalidFile = await securityWorkspace(t);
  await writeCheckpointFile(invalidFile.root, 'evil.json', {
    id: 'checkpoint-1',
    name: null,
    revision: 1,
    files: { 'character.json': invalidFile.originalCharacter },
  });
  const invalidFileWorkspace = await CharacterWorkspace.open(invalidFile.root);
  assert.throws(
    () => invalidFileWorkspace.listCheckpoints(),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'WORKSPACE_INVALID',
  );
});

test('crafted checkpoint snapshot keys cannot overwrite, delete or read outside the workspace', async (t) => {
  const keys: Array<[string, (ctx: SecurityWorkspace) => string]> = [
    ['parent traversal key', () => '../sentinel.txt'],
    ['absolute key', (ctx) => ctx.sentinel],
    ['backslash key', () => '..\\sentinel.txt'],
    ['NUL key', () => 'character.json\0'],
    ['dot key', () => './character.json'],
    ['dotdot key', () => 'character.json/..'],
    ['empty key', () => ''],
    ['untracked key', () => 'notes.txt'],
  ];
  for (const [name, keyOf] of keys) {
    const ctx = await securityWorkspace(t);
    const key = keyOf(ctx);
    const files: Record<string, string> = { 'character.json': ctx.originalCharacter };
    files[key] = 'overwritten-by-crafted-checkpoint';
    await writeCheckpointFile(ctx.root, 'checkpoint-1.json', {
      id: 'checkpoint-1',
      name: null,
      revision: 1,
      files,
    });
    const workspace = await CharacterWorkspace.open(ctx.root);
    await assert.rejects(
      () => workspace.undo('checkpoint-1'),
      (error: unknown) => error instanceof WorkspaceError && error.code === 'WORKSPACE_INVALID',
      name,
    );
    assert.equal(await readFile(ctx.sentinel, 'utf8'), ctx.originalSentinel, `${name}: sentinel`);
    assert.equal(await readFile(join(ctx.root, 'character.json'), 'utf8'), ctx.originalCharacter, `${name}: character`);
    assert.equal(await readFile(ctx.sentinel, 'utf8'), ctx.originalSentinel, `${name}: sentinel-unchanged`);
  }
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
