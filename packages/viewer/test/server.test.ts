import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, rmdir, writeFile } from 'node:fs/promises';
import { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext, mock } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

import { CharacterWorkspace } from '@pxs-gen/workspace';

import { SLICE_D_TREE } from '../../../fixtures/slice-d-bt.ts';
import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';
import { createViewerServer, type ViewerServer } from '../src/index.ts';

const INDEX_HTML = '<!doctype html><title>viewer fixture</title>';
const RUNTIME_JS = 'export const runtimeFixture = true;\n';

async function fixtureFiles(): Promise<Record<string, string>> {
  const { parts, ...character } = SHARED_BUNDLE;
  const files: Record<string, string> = { 'character.json': JSON.stringify(character) };
  for (const id of Object.keys(parts).sort()) files[`parts/${id}.json`] = JSON.stringify(parts[id]);
  files['bt.json'] = JSON.stringify(SLICE_D_TREE);
  return files;
}

async function makeServer(
  t: TestContext,
  options: { longPollMs?: number; debounceMs?: number; workspace?: CharacterWorkspace } = {},
): Promise<{ server: ViewerServer; root: string; distDir: string }> {
  const root = await mkdtemp(join(tmpdir(), 'pxs-viewer-server-'));
  const distDir = await mkdtemp(join(tmpdir(), 'pxs-viewer-dist-'));
  let server: ViewerServer | undefined;
  t.after(async () => {
    await server?.close();
    await rm(root, { recursive: true, force: true });
    await rm(distDir, { recursive: true, force: true });
  });
  await CharacterWorkspace.create(root, await fixtureFiles());
  await mkdir(join(distDir, 'runtime/src'), { recursive: true });
  await writeFile(join(distDir, 'runtime/src/index.js'), RUNTIME_JS, 'utf8');
  server = await createViewerServer({
    workspace: options.workspace ?? root,
    distDir,
    port: 0,
    longPollMs: options.longPollMs ?? 100,
    debounceMs: options.debounceMs ?? 1000,
  });
  return { server, root, distDir };
}

function auth(server: ViewerServer): Record<string, string> {
  return { Authorization: `Bearer ${server.token}` };
}

test('binds only 127.0.0.1 and serves the page and built vendor module', async (t) => {
  const assetsDir = fileURLToPath(new URL('../assets/', import.meta.url));
  const indexPath = join(assetsDir, 'index.html');
  const hadIndex = existsSync(indexPath);
  const previousIndex = hadIndex ? await readFile(indexPath, 'utf8') : undefined;
  await mkdir(assetsDir, { recursive: true });
  await writeFile(indexPath, INDEX_HTML, 'utf8');
  t.after(async () => {
    if (hadIndex) await writeFile(indexPath, previousIndex ?? '', 'utf8');
    else {
      await rm(indexPath, { force: true });
      await rmdir(assetsDir).catch(() => undefined);
    }
  });

  const listen = mock.method(Server.prototype, 'listen');
  t.after(() => mock.restoreAll());
  const { server } = await makeServer(t);
  assert.equal(listen.mock.calls[0]?.arguments[1], '127.0.0.1');
  assert.equal(new URL(server.url).hostname, '127.0.0.1');
  assert.match(server.url, /#token=[A-Za-z0-9_-]+$/);
  assert.equal(server.token.length > 0, true);

  const page = await fetch(`${server.url}#token=${server.token}`);
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('cache-control'), 'no-store');
  assert.equal(page.headers.get('access-control-allow-origin'), null);
  assert.equal(await page.text(), INDEX_HTML);

  const runtime = await fetch(`${new URL(server.url).origin}/vendor/runtime/src/index.js`);
  assert.equal(runtime.status, 200);
  assert.equal(runtime.headers.get('cache-control'), 'no-store');
  assert.equal(await runtime.text(), RUNTIME_JS);
});

test('/api/state returns the kernel snapshot and viewer metadata', async (t) => {
  const { server } = await makeServer(t);
  const response = await fetch(`${new URL(server.url).origin}/api/state`, { headers: auth(server) });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  const state = await response.json() as {
    revision: number;
    workspaceRevision: number;
    bundle: { id: string };
    tree: { id: string } | null;
    diagnostics: Array<{ code: string }>;
    projection: { cellWidth: number };
    actions: Array<{ id: string; frameCount: number; durationMs: number }>;
    admittedFacings: string[];
  };
  assert.equal(state.revision, 1);
  assert.equal(state.workspaceRevision, 1);
  assert.equal(state.bundle.id, SHARED_BUNDLE.id);
  assert.equal(state.tree?.id, SLICE_D_TREE.id);
  assert.ok(state.diagnostics.some((issue) => issue.code === 'POSE_DRIFT'));
  assert.equal(state.projection.cellWidth, 16);
  assert.deepEqual(state.actions, [{ id: 'greet', frameCount: 2, durationMs: 200 }]);
  assert.deepEqual(state.admittedFacings, ['e', 'w']);
});

test('/api/events answers a newer push and a timeout push', async (t) => {
  const { server, root } = await makeServer(t, { longPollMs: 40 });
  const origin = new URL(server.url).origin;

  const newer = fetch(`${origin}/api/events?sinceRevision=1`, { headers: auth(server) });
  // The loopback request must reach the long-poll handler before the state changes.
  await delay(20);
  const character = JSON.parse(await readFile(join(root, 'character.json'), 'utf8')) as Record<string, unknown>;
  character.id = 'shared.hero.reloaded';
  await writeFile(join(root, 'character.json'), JSON.stringify(character), 'utf8');
  server.scan();
  const pushed = await newer;
  assert.equal((await pushed.json() as { revision: number }).revision, 2);

  const timeoutResponse = await fetch(`${origin}/api/events?sinceRevision=2`, { headers: auth(server) });
  const timeout = await timeoutResponse.json() as { revision: number; changedIds: string[] };
  assert.equal(timeout.revision, 2);
  assert.deepEqual(timeout.changedIds, []);
});

test('close ends pending long-polls and resolves', async (t) => {
  const { server } = await makeServer(t, { longPollMs: 10_000 });
  const pending = fetch(`${new URL(server.url).origin}/api/events?sinceRevision=1`, { headers: auth(server) });
  // The loopback request must reach the long-poll handler before close() is called.
  await delay(20);
  await server.close();
  const response = await pending;
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json() as { changedIds: string[] }).changedIds, []);
});

test('missing dist refuses before listening', async () => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-viewer-missing-dist-'));
  const distDir = await mkdtemp(join(tmpdir(), 'pxs-viewer-empty-dist-'));
  try {
    await CharacterWorkspace.create(root, await fixtureFiles());
    await assert.rejects(() => createViewerServer({ workspace: root, distDir, port: 0 }), { code: 'VIEWER_DIST_MISSING' });
  } finally {
    await rm(root, { recursive: true, force: true });
    await rm(distDir, { recursive: true, force: true });
  }
});
