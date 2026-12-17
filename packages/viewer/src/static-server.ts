import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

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

export interface ViewerRequest {
  method: string;
  url: string;
  headers: Record<string, string | undefined>;
}

export interface ViewerSecurityContext {
  port: number;
}

export type ViewerRequestGate =
  | { ok: true; route: 'static' | 'favicon' }
  | { ok: false; status: 403 | 404 | 405; code: 'VIEWER_HOST' | 'VIEWER_ORIGIN' | 'VIEWER_NOT_FOUND' | 'VIEWER_METHOD' };

const VENDOR_SUBPATHS: Record<string, true> = {
  protocol: true,
  pixel: true,
  runtime: true,
  'render-canvas2d': true,
};
const ASSETS_DIR = fileURLToPath(new URL('../assets/', import.meta.url));
const MONOREPO_DIST_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../../dist');

function pathnameOf(url: string): string | null {
  try {
    return new URL(url, 'http://127.0.0.1').pathname;
  } catch {
    return null;
  }
}

function isSafePathname(pathname: string): boolean {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  if (decoded.includes('\\') || decoded.includes('\0')) return false;
  return !decoded.split('/').some((segment) => segment === '.' || segment === '..');
}

function isKnownPath(pathname: string): boolean {
  return pathname === '/'
    || pathname === '/favicon.ico'
    || pathname.startsWith('/assets/')
    || /^\/vendor\/(?:protocol|pixel|runtime|render-canvas2d)\//.test(pathname);
}

export function isAllowedRequest(request: ViewerRequest, context: ViewerSecurityContext): ViewerRequestGate {
  const host = request.headers.host;
  if (host !== `127.0.0.1:${context.port}` && host !== `localhost:${context.port}`) {
    return { ok: false, status: 403, code: 'VIEWER_HOST' };
  }

  const fetchSite = request.headers['sec-fetch-site']?.toLowerCase();
  const origin = request.headers.origin;
  if (fetchSite === 'cross-site' || (origin !== undefined && origin !== `http://127.0.0.1:${context.port}` && origin !== `http://localhost:${context.port}`)) {
    return { ok: false, status: 403, code: 'VIEWER_ORIGIN' };
  }

  const pathname = pathnameOf(request.url);
  if (pathname === null || !isSafePathname(pathname) || !isKnownPath(pathname)) {
    return { ok: false, status: 404, code: 'VIEWER_NOT_FOUND' };
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return { ok: false, status: 405, code: 'VIEWER_METHOD' };
  }

  return { ok: true, route: pathname === '/favicon.ico' ? 'favicon' : 'static' };
}

interface StaticLayout {
  indexFile: string;
  assetsDir: string;
  vendorRoot: string;
}

function resolveDefaultDistDir(): string {
  const viewerRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const viewerDist = join(viewerRoot, 'dist');
  if (existsSync(join(viewerRoot, 'vendor/runtime/src/index.js'))) {
    return viewerRoot;
  }
  if (existsSync(join(viewerDist, 'vendor/runtime/src/index.js'))) {
    return viewerDist;
  }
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

function resolveLayout(distDir: string): StaticLayout {
  if (existsSync(join(distDir, 'vendor/runtime/src/index.js'))) {
    const assetsDir = existsSync(join(distDir, 'assets')) ? join(distDir, 'assets') : ASSETS_DIR;
    const indexFile = existsSync(join(distDir, 'index.html'))
      ? join(distDir, 'index.html')
      : join(assetsDir, 'index.html');
    return { indexFile, assetsDir, vendorRoot: join(distDir, 'vendor') };
  }
  return {
    indexFile: join(ASSETS_DIR, 'index.html'),
    assetsDir: ASSETS_DIR,
    vendorRoot: distDir,
  };
}

async function serveStatic(response: ServerResponse, pathname: string, head: boolean, layout: StaticLayout): Promise<void> {
  if (pathname === '/favicon.ico') {
    response.writeHead(204, { 'Cache-Control': 'no-store' });
    response.end();
    return;
  }
  let file: string | null;
  if (pathname === '/') file = layout.indexFile;
  else if (pathname.startsWith('/assets/')) file = safeFile(layout.assetsDir, pathname.slice('/assets/'.length));
  else {
    const match = /^\/vendor\/([^/]+)\/(.+)$/.exec(pathname);
    if (match === null || VENDOR_SUBPATHS[match[1]] !== true) {
      sendJson(response, 404, { code: 'VIEWER_NOT_FOUND' });
      return;
    }
    file = safeFile(join(layout.vendorRoot, match[1]), match[2]);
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
  const runtimeEntry = existsSync(join(distDir, 'runtime/src/index.js'))
    ? join(distDir, 'runtime/src/index.js')
    : join(distDir, 'vendor/runtime/src/index.js');
  if (!existsSync(runtimeEntry)) {
    throw viewerError('VIEWER_DIST_MISSING', `viewer build is missing ${join(distDir, 'runtime/src/index.js')}`);
  }
  const layout = resolveLayout(distDir);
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
    await serveStatic(response, pathname, request.method === 'HEAD', layout);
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
