import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CharacterWorkspace, type WorkspaceIssue } from '@pxs-gen/workspace';

import { isAllowedRequest } from './security.ts';
import { createReloadWatcher, type ReloadSnapshot } from './watcher.ts';

export interface ReloadPush {
  revision: number;
  workspaceRevision: number;
  changedIds: string[];
  diagnostics: WorkspaceIssue[];
}

export interface ViewerOptions {
  workspace: string | CharacterWorkspace;
  port?: number;
  distDir?: string;
  debounceMs?: number;
  longPollMs?: number;
}

export interface ViewerServer {
  url: string;
  token: string;
  port: number;
  close(): Promise<void>;
  scan(): ReloadPush;
}

interface PollWaiter {
  sinceRevision: number;
  response: ServerResponse;
  timer: NodeJS.Timeout;
}

const VENDOR_SUBPATHS: Record<string, true> = {
  protocol: true,
  pixel: true,
  runtime: true,
  'render-canvas2d': true,
};
const ASSETS_DIR = fileURLToPath(new URL('../assets/', import.meta.url));
const MONOREPO_DIST_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../../dist');

function resolveDefaultDistDir(): string {
  if (existsSync(join(MONOREPO_DIST_DIR, 'runtime/src/index.js'))) {
    return MONOREPO_DIST_DIR;
  }
  try {
    const runtimeEntry = fileURLToPath(import.meta.resolve('pxs-gen/runtime'));
    const packageDist = resolve(dirname(runtimeEntry), '../..');
    if (existsSync(join(packageDist, 'runtime/src/index.js'))) {
      return packageDist;
    }
  } catch {
    // Fall through to MONOREPO_DIST_DIR so callers see VIEWER_DIST_MISSING.
  }
  return MONOREPO_DIST_DIR;
}

function viewerError(code: string, message: string): Error & { code: string } {
  return Object.assign(new Error(message), { code });
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  if (response.destroyed || response.writableEnded) return;
  const content = JSON.stringify(body);
  response.writeHead(status, {
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(content),
  });
  response.end(content);
}

function safeFile(base: string, path: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    return null;
  }
  if (decoded.includes('\\') || decoded.split('/').some((segment) => segment === '' || segment === '.' || segment === '..')) return null;
  const target = resolve(base, decoded);
  const fromBase = relative(base, target);
  if (fromBase === '..' || fromBase.startsWith(`..${sep}`) || isAbsolute(fromBase)) return null;
  return target;
}

function contentType(path: string): string {
  switch (extname(path)) {
    case '.html': return 'text/html; charset=utf-8';
    case '.js': return 'text/javascript; charset=utf-8';
    case '.css': return 'text/css; charset=utf-8';
    case '.json': return 'application/json; charset=utf-8';
    case '.svg': return 'image/svg+xml';
    case '.png': return 'image/png';
    case '.wasm': return 'application/wasm';
    default: return 'application/octet-stream';
  }
}

async function serveStatic(response: ServerResponse, pathname: string, head: boolean, distDir: string): Promise<void> {
  let file: string | null;
  if (pathname === '/') file = join(ASSETS_DIR, 'index.html');
  else if (pathname.startsWith('/assets/')) file = safeFile(ASSETS_DIR, pathname.slice('/assets/'.length));
  else {
    const match = /^\/vendor\/([^/]+)\/src\/(.+)$/.exec(pathname);
    if (match === null || VENDOR_SUBPATHS[match[1]] !== true) {
      sendJson(response, 404, { code: 'VIEWER_NOT_FOUND' });
      return;
    }
    file = safeFile(join(distDir, match[1], 'src'), match[2]);
  }
  if (file === null) {
    sendJson(response, 404, { code: 'VIEWER_NOT_FOUND' });
    return;
  }

  let content: Buffer;
  try {
    content = await readFile(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' || (error as NodeJS.ErrnoException).code === 'EISDIR') {
      sendJson(response, 404, { code: 'VIEWER_NOT_FOUND' });
      return;
    }
    throw error;
  }
  response.writeHead(200, {
    'Cache-Control': 'no-store',
    'Content-Type': contentType(file),
    'Content-Length': content.byteLength,
  });
  response.end(head ? undefined : content);
}

function requestHeaders(request: IncomingMessage): Record<string, string | undefined> {
  const headers: Record<string, string | undefined> = {};
  for (const [name, value] of Object.entries(request.headers)) {
    if (typeof value === 'string') headers[name] = value;
  }
  return headers;
}

export async function createViewerServer(options: ViewerOptions): Promise<ViewerServer> {
  const distDir = resolve(options.distDir ?? resolveDefaultDistDir());
  if (!existsSync(join(distDir, 'runtime/src/index.js'))) {
    throw viewerError('VIEWER_DIST_MISSING', `viewer build is missing ${join(distDir, 'runtime/src/index.js')}`);
  }

  const workspace = typeof options.workspace === 'string'
    ? await CharacterWorkspace.open(options.workspace)
    : options.workspace;
  const token = randomBytes(32).toString('base64url');
  const requestedPort = options.port ?? 4173;
  const debounceMs = options.debounceMs ?? 150;
  const longPollMs = options.longPollMs ?? 25_000;
  const waiters = new Set<PollWaiter>();
  let current: ReloadSnapshot;
  let closePromise: Promise<void> | undefined;

  const finishWaiter = (waiter: PollWaiter): void => {
    clearTimeout(waiter.timer);
    waiters.delete(waiter);
  };
  const timeoutPush = (): ReloadPush => ({ ...current.push, changedIds: [] });
  const flushWaiters = (): void => {
    for (const waiter of [...waiters]) {
      if (current.push.revision <= waiter.sinceRevision) continue;
      finishWaiter(waiter);
      sendJson(waiter.response, 200, current.push);
    }
  };
  const watcher = createReloadWatcher({
    workspace,
    debounceMs,
    onPush(snapshot) {
      current = snapshot;
      flushWaiters();
    },
  });
  try {
    current = watcher.scan();
  } catch (error) {
    watcher.close();
    throw error;
  }

  const server = createServer((request, response) => {
    void handleRequest(request, response).catch((error: unknown) => {
      if (!response.headersSent) sendJson(response, 500, { code: 'VIEWER_INTERNAL' });
      else response.destroy();
    });
  });

  async function handleRequest(request: IncomingMessage, response: ServerResponse): Promise<void> {
    response.shouldKeepAlive = false;
    const gate = isAllowedRequest({
      method: request.method ?? '',
      url: request.url ?? '/',
      headers: requestHeaders(request),
    }, { port: (server.address() as AddressInfo | null)?.port ?? requestedPort, token });
    if (!gate.ok) {
      sendJson(response, gate.status, { code: gate.code });
      return;
    }

    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    if (gate.route === 'static') {
      await serveStatic(response, url.pathname, request.method === 'HEAD', distDir);
      return;
    }
    if (url.pathname === '/api/state') {
      sendJson(response, 200, current.state);
      return;
    }

    const rawSince = url.searchParams.get('sinceRevision');
    const parsedSince = rawSince === null ? 0 : Number(rawSince);
    const sinceRevision = Number.isSafeInteger(parsedSince) && parsedSince >= 0 ? parsedSince : 0;
    if (current.push.revision > sinceRevision) {
      sendJson(response, 200, current.push);
      return;
    }

    const waiter: PollWaiter = {
      sinceRevision,
      response,
      timer: setTimeout(() => {
        if (!waiters.delete(waiter)) return;
        sendJson(response, 200, timeoutPush());
      }, longPollMs),
    };
    waiters.add(waiter);
    response.once('close', () => finishWaiter(waiter));
  }

  try {
    await new Promise<void>((resolveListen, rejectListen) => {
      const onError = (error: Error): void => {
        server.off('listening', onListening);
        rejectListen(error);
      };
      const onListening = (): void => {
        server.off('error', onError);
        resolveListen();
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(requestedPort, '127.0.0.1');
    });
  } catch (error) {
    watcher.close();
    throw error;
  }

  const port = (server.address() as AddressInfo).port;
  return {
    url: `http://127.0.0.1:${port}/#token=${token}`,
    token,
    port,
    scan() {
      current = watcher.scan();
      flushWaiters();
      return current.push;
    },
    close() {
      closePromise ??= (async () => {
        watcher.close();
        for (const waiter of [...waiters]) {
          finishWaiter(waiter);
          sendJson(waiter.response, 200, timeoutPush());
        }
        await new Promise<void>((resolveClose, rejectClose) => {
          server.close((error) => error === undefined ? resolveClose() : rejectClose(error));
          server.closeIdleConnections();
        });
      })();
      return closePromise;
    },
  };
}
