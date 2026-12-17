import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';

import { withMeasurementSession } from '../scripts/measure-drop.mjs';
import { createViewerServer, type ViewerServer, type ViewerServerOptions } from '../src/index.ts';

function makeDist(t: TestContext): string {
  const dir = mkdtempSync(join(tmpdir(), 'pxs-measure-dist-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'index.html'), '<!doctype html>\n');
  mkdirSync(join(dir, 'vendor/runtime/src'), { recursive: true });
  writeFileSync(join(dir, 'vendor/runtime/src/index.js'), 'export {};\n');
  return dir;
}

test('measure-drop closes viewer server when browser launch fails', async (t) => {
  const distDir = makeDist(t);
  let created: ViewerServer | undefined;
  const createServer = async (options: ViewerServerOptions): Promise<ViewerServer> => {
    created = await createViewerServer(options);
    return created;
  };

  await assert.rejects(
    () => withMeasurementSession({
      distDir,
      createServer,
      launchBrowser: () => {
        throw new Error('no local Chrome/Edge/Chromium binary found; set PXS_CHROME_PATH');
      },
    }, async () => {
      assert.fail('measurement must not start without a browser');
    }),
    /no local Chrome\/Edge\/Chromium binary found/,
  );

  assert.ok(created, 'server was created before browser launch');
  const server = created;
  await assert.rejects(
    () => new Promise<void>((resolveConnect, rejectConnect) => {
      const socket = connect({ host: '127.0.0.1', port: server.port });
      socket.once('connect', () => {
        socket.destroy();
        resolveConnect();
      });
      socket.once('error', rejectConnect);
    }),
    /ECONNREFUSED/,
  );
});

test('measure-drop kills browser, removes temp profile and closes server when DevTools endpoint fails', async (t) => {
  const distDir = makeDist(t);
  const profileDir = mkdtempSync(join(tmpdir(), 'pxs-measure-profile-'));
  t.after(() => rmSync(profileDir, { recursive: true, force: true }));
  const child = new EventEmitter() as EventEmitter & {
    exitCode: number | null;
    signalCode: NodeJS.Signals | null;
    kill(signal?: NodeJS.Signals): boolean;
  };
  child.exitCode = null;
  child.signalCode = null;
  child.kill = (signal) => {
    if (child.exitCode !== null || child.signalCode !== null) return false;
    child.signalCode = signal ?? 'SIGTERM';
    queueMicrotask(() => child.emit('exit', null, child.signalCode));
    return true;
  };
  const server = await createViewerServer({ port: 0, distDir });
  t.after(() => server.close());
  let closed = false;
  const wrapped: ViewerServer = {
    ...server,
    close: async () => {
      closed = true;
      await server.close();
    },
  };
  const endpoint = Promise.reject(new Error('browser did not expose DevTools'));
  endpoint.catch(() => {});

  await assert.rejects(
    () => withMeasurementSession({
      distDir,
      createServer: async () => wrapped,
      launchBrowser: () => ({
        child: child as never,
        profileDir,
        endpoint,
        executable: 'fake-browser',
      }),
    }, async () => {
      assert.fail('measurement must not start without a DevTools endpoint');
    }),
    /browser did not expose DevTools/,
  );

  assert.equal(child.signalCode, 'SIGTERM');
  assert.equal(closed, true);
  assert.equal(existsSync(profileDir), false);
});
