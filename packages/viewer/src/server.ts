import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isAllowedRequest } from './security.ts';

export interface ViewerServerOptions {
  host?: '127.0.0.1';
  port?: number;
  distDir?: string;
}

export interface ViewerServer {
  url: string;
  port: number;
  close(): Promise<void>;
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
  if (decoded.includes('\\') || decoded.includes('\0') || decoded.split('/').some((segment) => segment === '' || segment === '.' || segment === '..')) return null;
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
    const match = /^\/vendor\/([^/]+)\/(.+)$/.exec(pathname);
    if (match === null || VENDOR_SUBPATHS[match[1]] !== true) {
      sendJson(response, 404, { code: 'VIEWER_NOT_FOUND' });
      return;
    }
    file = safeFile(join(distDir, match[1]), match[2]);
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

export async function createViewerServer(options: ViewerServerOptions = {}): Promise<ViewerServer> {
  const requestedHost: string = options.host ?? '127.0.0.1';
  if (requestedHost !== '127.0.0.1') {
    throw viewerError('VIEWER_HOST_INVALID', 'viewer host must be 127.0.0.1');
  }
  const distDir = resolve(options.distDir ?? resolveDefaultDistDir());
  if (!existsSync(join(distDir, 'runtime/src/index.js'))) {
    throw viewerError('VIEWER_DIST_MISSING', `viewer build is missing ${join(distDir, 'runtime/src/index.js')}`);
  }
  const requestedPort = options.port ?? 4173;
  let closePromise: Promise<void> | undefined;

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
    }, { port: (server.address() as AddressInfo | null)?.port ?? requestedPort });
    if (!gate.ok) {
      sendJson(response, gate.status, { code: gate.code });
      return;
    }
    const pathname = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
    await serveStatic(response, pathname, request.method === 'HEAD', distDir);
  }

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

  const port = (server.address() as AddressInfo).port;
  return {
    url: `http://127.0.0.1:${port}/`,
    port,
    close() {
      closePromise ??= new Promise<void>((resolveClose, rejectClose) => {
        server.close((error) => error === undefined ? resolveClose() : rejectClose(error));
        server.closeIdleConnections();
      });
      return closePromise;
    },
  };
}
