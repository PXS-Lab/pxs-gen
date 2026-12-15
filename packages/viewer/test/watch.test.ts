import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

import { CharacterWorkspace } from '@pxs-gen/workspace';

import { SLICE_D_TREE } from '../../../fixtures/slice-d-bt.ts';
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
  files['bt.json'] = JSON.stringify(SLICE_D_TREE);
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

  await updateJson(join(root, 'bt.json'), (value) => { value.id = 'slice-d.changed'; });
  const tree = server.scan();
  assert.equal(tree.revision, 4);
  assert.deepEqual(tree.changedIds, ['bt']);
});

test('rapid changes within debounceMs produce one push', async (t) => {
  const { server, root } = await makeServer(t, 40, 120);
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

test('workspace staging files do not produce a reload', async (t) => {
  const { server, root } = await makeServer(t, 20, 80);
  const pending = poll(server, 1);
  await mkdir(join(root, '.pxs-gen/tmp'), { recursive: true });
  await writeFile(join(root, '.pxs-gen/tmp/ignored.json'), '{"temporary":true}', 'utf8');
  const timeout = await pending;
  assert.equal(timeout.revision, 1);
  assert.deepEqual(timeout.changedIds, []);
});
