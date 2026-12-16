import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

import { CharacterWorkspace } from '@pxs-gen/workspace';

import { SIMULATOR_TREE } from '../../../fixtures/behavior-tree.ts';
import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';
import { createViewerServer, type ReloadPush, type ViewerServer } from '../src/index.ts';

async function makeServer(t: TestContext, debounceMs = 30, longPollMs = 200): Promise<{
  server: ViewerServer;
  root: string;
  workspace: CharacterWorkspace;
}> {
  const root = await mkdtemp(join(tmpdir(), 'pxs-viewer-watch-'));
  const distDir = await mkdtemp(join(tmpdir(), 'pxs-viewer-watch-dist-'));
  let server: ViewerServer | undefined;
  t.after(async () => {
    await server?.close();
    await rm(root, { recursive: true, force: true });
    await rm(distDir, { recursive: true, force: true });
  });
  const { parts, ...character } = SHARED_BUNDLE;
  const files: Record<string, string> = { 'character.json': JSON.stringify(character) };
  for (const id of Object.keys(parts).sort()) files[`parts/${id}.json`] = JSON.stringify(parts[id]);
  files['bt.json'] = JSON.stringify(SIMULATOR_TREE);
  const workspace = await CharacterWorkspace.create(root, files);
  await mkdir(join(distDir, 'runtime/src'), { recursive: true });
  await writeFile(join(distDir, 'runtime/src/index.js'), 'export {};\n', 'utf8');
  server = await createViewerServer({ workspace, distDir, port: 0, debounceMs, longPollMs });
  return { server, root, workspace };
}

async function poll(server: ViewerServer, sinceRevision: number): Promise<ReloadPush> {
  const response = await fetch(`${new URL(server.url).origin}/api/events?sinceRevision=${sinceRevision}`, {
    headers: { Authorization: `Bearer ${server.token}` },
  });
  assert.equal(response.status, 200);
  return await response.json() as ReloadPush;
}

async function updateJson(path: string, update: (value: Record<string, unknown>) => void): Promise<void> {
  const value = JSON.parse(await readFile(path, 'utf8')) as Record<string, unknown>;
  update(value);
  await writeFile(path, JSON.stringify(value), 'utf8');
}

test('scan maps changed paths and keeps a monotonic session revision', async (t) => {
  const { server, root } = await makeServer(t);
  assert.equal((await poll(server, 0)).revision, 1);

  await updateJson(join(root, 'character.json'), (value) => { value.id = 'shared.hero.external'; });
  const character = server.scan();
  assert.equal(character.revision, 2);
  assert.equal(character.workspaceRevision, 1);
  assert.deepEqual(character.changedIds, ['character']);

  await updateJson(join(root, 'parts/body.json'), (value) => { value.name = 'Changed body'; });
  const part = server.scan();
  assert.equal(part.revision, 3);
  assert.deepEqual(part.changedIds, ['part:body']);

  await updateJson(join(root, 'bt.json'), (value) => { value.id = 'watch.changed'; });
  const tree = server.scan();
  assert.equal(tree.revision, 4);
  assert.deepEqual(tree.changedIds, ['bt']);
});

test('rapid changes within debounceMs produce one push', async (t) => {
  const { server, root } = await makeServer(t, 40, 1000);
  const pending = poll(server, 1);
  // The loopback request must reach the long-poll handler before files change.
  await delay(20);
  await Promise.all([
    updateJson(join(root, 'character.json'), (value) => { value.id = 'shared.hero.rapid'; }),
    updateJson(join(root, 'parts/head.json'), (value) => { value.name = 'Changed head'; }),
  ]);
  const pushed = await pending;
  assert.equal(pushed.revision, 2);
  assert.deepEqual(pushed.changedIds, ['character', 'part:head']);

  const quiet = await poll(server, pushed.revision);
  assert.equal(quiet.revision, pushed.revision);
  assert.deepEqual(quiet.changedIds, []);
});

test('unchanged tracked content does not advance revision or push', async (t) => {
  const { server, root } = await makeServer(t, 20, 1000);
  const characterPath = join(root, 'character.json');
  await updateJson(characterPath, (value) => { value.id = 'shared.hero.once'; });
  const pushed = server.scan();
  assert.equal(pushed.revision, 2);

  await utimes(characterPath, 1, 1);
  assert.equal(server.scan().revision, pushed.revision);

  const quiet = await poll(server, pushed.revision);
  assert.equal(quiet.revision, pushed.revision);
  assert.deepEqual(quiet.changedIds, []);
});

test('revision-file-only changes push the updated workspace revision', async (t) => {
  const { server, root } = await makeServer(t, 20, 1000);
  const revisionPath = join(root, '.pxs-gen/revision.json');
  const pending = poll(server, 1);
  await delay(20);
  const revision = JSON.parse(await readFile(revisionPath, 'utf8')) as { schema: string; revision: number };
  revision.revision = 2;
  await writeFile(revisionPath, JSON.stringify(revision), 'utf8');

  const pushed = await pending;
  assert.equal(pushed.revision, 2);
  assert.equal(pushed.workspaceRevision, 2);
  assert.deepEqual(pushed.changedIds, []);
  const response = await fetch(`${new URL(server.url).origin}/api/state`, {
    headers: { Authorization: `Bearer ${server.token}` },
  });
  const state = await response.json() as { revision: number; workspaceRevision: number };
  assert.equal(state.revision, 2);
  assert.equal(state.workspaceRevision, 2);
});

test('repairing only the revision file recovers a failed scan', async (t) => {
  const { server, root } = await makeServer(t, 300, 2000);
  const characterPath = join(root, 'character.json');
  const revisionPath = join(root, '.pxs-gen/revision.json');
  const validRevision = await readFile(revisionPath, 'utf8');

  const failedPending = poll(server, 1);
  await updateJson(characterPath, (value) => { value.id = 'shared.hero.revision-repair'; });
  await writeFile(revisionPath, '{', 'utf8');
  const failed = await failedPending;
  assert.equal(failed.revision, 2);
  assert.ok(failed.diagnostics.some((issue) => issue.code === 'WORKSPACE_INVALID'));

  const recoveredPending = poll(server, failed.revision);
  await writeFile(revisionPath, validRevision, 'utf8');
  const recovered = await recoveredPending;
  assert.equal(recovered.revision, 3);
  assert.equal(recovered.workspaceRevision, 1);
  assert.ok(!recovered.diagnostics.some((issue) => issue.code === 'WORKSPACE_INVALID'));
  const response = await fetch(`${new URL(server.url).origin}/api/state`, {
    headers: { Authorization: `Bearer ${server.token}` },
  });
  const state = await response.json() as { bundle: { id: string } };
  assert.equal(state.bundle.id, 'shared.hero.revision-repair');
});

test('malformed clip rules are ignored by action metadata resolution', async (t) => {
  const { server, root } = await makeServer(t, 1000, 200);
  const characterPath = join(root, 'character.json');
  const character = JSON.parse(await readFile(characterPath, 'utf8')) as Record<string, unknown>;
  const actions = character.actions as Record<string, Record<string, unknown>>;
  const cases: Array<{ name: string; clipRules: unknown }> = [
    { name: 'null rule', clipRules: [null] },
    { name: 'object whenPartTags', clipRules: [{ clipId: 'greet', whenPartTags: { bad: true } }] },
    { name: 'missing clipId', clipRules: [{ whenPartTags: [] }] },
    { name: 'empty clipId', clipRules: [{ clipId: '' }] },
    { name: 'non-array clipRules', clipRules: { clipId: 'greet' } },
  ];
  let revision = 1;
  for (const entry of cases) {
    actions.greet.clipRules = entry.clipRules;
    await writeFile(characterPath, JSON.stringify(character), 'utf8');
    const pushed = server.scan();
    assert.equal(pushed.revision, ++revision, entry.name);
    const response = await fetch(`${new URL(server.url).origin}/api/state`, {
      headers: { Authorization: `Bearer ${server.token}` },
    });
    assert.equal(response.status, 200, entry.name);
    const state = await response.json() as { actions: Array<{ id: string; frameCount: number; durationMs: number }> };
    assert.deepEqual(state.actions, [{ id: 'greet', frameCount: 2, durationMs: 200 }], entry.name);
  }
});

test('an edit outside the kernel still advances revision and reports diagnostics', async (t) => {
  const { server, root } = await makeServer(t);
  await updateJson(join(root, 'parts/body.json'), (value) => {
    const representations = value.representations as Record<string, { grid: string[] }>;
    representations['pxs-2d'].grid = ['A', 'AA'];
  });
  const pushed = server.scan();
  assert.equal(pushed.revision, 2);
  assert.equal(pushed.workspaceRevision, 1);
  assert.deepEqual(pushed.changedIds, ['part:body']);
  assert.ok(pushed.diagnostics.some((issue) => issue.code === 'RAGGED_ROW'));
});

test('malformed tracked JSON emits an error push and later recovers', async (t) => {
  const { server, root } = await makeServer(t, 30, 2000);
  const origin = new URL(server.url).origin;
  const headers = { Authorization: `Bearer ${server.token}` };
  const characterPath = join(root, 'character.json');
  const recoveredCharacter = JSON.parse(await readFile(characterPath, 'utf8')) as Record<string, unknown>;
  recoveredCharacter.id = 'shared.hero.recovered';

  const failedPending = poll(server, 1);
  await writeFile(characterPath, '{"schema":', 'utf8');
  const failed = await failedPending;
  assert.equal(failed.revision, 2);
  assert.ok(failed.diagnostics.some((issue) => issue.code === 'WORKSPACE_INVALID' && issue.severity === 'error'));

  const failedState = await fetch(`${origin}/api/state`, { headers });
  assert.equal(failedState.status, 200);
  const preserved = await failedState.json() as { revision: number; bundle: { id: string }; diagnostics: Array<{ code: string }> };
  assert.equal(preserved.revision, 2);
  assert.equal(preserved.bundle.id, SHARED_BUNDLE.id);
  assert.ok(preserved.diagnostics.some((issue) => issue.code === 'WORKSPACE_INVALID'));
  assert.equal(server.scan().revision, failed.revision);

  const recoveredPending = poll(server, failed.revision);
  await writeFile(characterPath, JSON.stringify(recoveredCharacter), 'utf8');
  const recovered = await recoveredPending;
  assert.equal(recovered.revision, 3);
  assert.deepEqual(recovered.changedIds, ['character']);
  assert.ok(!recovered.diagnostics.some((issue) => issue.code === 'WORKSPACE_INVALID'));

  const recoveredState = await fetch(`${origin}/api/state`, { headers });
  const valid = await recoveredState.json() as { revision: number; bundle: { id: string } };
  assert.equal(valid.revision, 3);
  assert.equal(valid.bundle.id, 'shared.hero.recovered');
});

test('workspace staging files do not produce a reload', async (t) => {
  const { server, root } = await makeServer(t, 20, 500);
  const pending = poll(server, 1);
  await mkdir(join(root, '.pxs-gen/tmp'), { recursive: true });
  await writeFile(join(root, '.pxs-gen/tmp/ignored.json'), '{"temporary":true}', 'utf8');
  const timeout = await pending;
  assert.equal(timeout.revision, 1);
  assert.deepEqual(timeout.changedIds, []);
});
