import { constants as fsConstants, existsSync, lstatSync, realpathSync } from 'node:fs';
import { lstat, open, readFile, realpath } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { emptySlotOverrides, validateSlotOverrides, type SlotOverrides } from '@pxs-gen/workspace';

export interface ViewerServerOptions {
  host?: '127.0.0.1';
  port?: number;
  distDir?: string;
  /** Opt-in slot calibration file; omitted keeps preview strictly read-only. */
  slotsFile?: string;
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
  | { ok: true; route: 'static' | 'favicon' | 'api-slots' }
  | { ok: false; status: 403 | 404 | 405; code: 'VIEWER_HOST' | 'VIEWER_ORIGIN' | 'VIEWER_NOT_FOUND' | 'VIEWER_METHOD' };

const VENDOR_SUBPATHS: Record<string, true> = {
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
    || pathname === '/api/slots'
    || pathname.startsWith('/assets/')
    || pathname === '/vendor/index.js'
    || /^\/vendor\/(?:runtime|render-canvas2d)\//.test(pathname);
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

  if (pathname === '/api/slots') {
    if (request.method !== 'GET' && request.method !== 'PUT') {
      return { ok: false, status: 405, code: 'VIEWER_METHOD' };
    }
    return { ok: true, route: 'api-slots' };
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
  else if (pathname === '/vendor/index.js') file = safeFile(layout.vendorRoot, 'index.js');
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

interface SlotsFileState {
  requested: string;
  parentReal: string;
  target: string;
}

const MAX_SLOTS_BODY_BYTES = 64 * 1024;
const MAX_SLOTS_FILE_BYTES = 1024 * 1024;
const SLOTS_STORE_SCHEMA = 'pxs-slot-overrides-store/1';
const RIG_ID_RE = /^[a-z0-9_]{1,64}$/;

function isValidRigId(rigId: string): boolean {
  return RIG_ID_RE.test(rigId)
    && rigId !== 'prototype'
    && !Object.hasOwn(Object.prototype, rigId);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseSlotsStore(raw: unknown): Record<string, SlotOverrides> {
  if (!isPlainObject(raw) || raw.schemaVersion !== SLOTS_STORE_SCHEMA || !isPlainObject(raw.rigs)) {
    throw viewerError('VIEWER_SLOTS_INVALID', 'slots file is not a per-rig overrides store');
  }
  const rigs: Record<string, SlotOverrides> = Object.create(null);
  for (const [rigId, entry] of Object.entries(raw.rigs)) {
    if (!isValidRigId(rigId)) throw viewerError('VIEWER_SLOTS_INVALID', `slots store has invalid rig id: ${rigId}`);
    rigs[rigId] = validateSlotOverrides(entry);
  }
  return rigs;
}

function resolveSlotsFile(slotsFile: string): SlotsFileState {
  const requested = resolve(slotsFile);
  const parent = dirname(requested);
  const name = basename(requested);
  if (name.length === 0 || name === '.' || name === '..') {
    throw viewerError('VIEWER_SLOTS_PATH_INVALID', '--slots-file must name a file');
  }
  let parentReal: string;
  try {
    parentReal = realpathSync(parent);
  } catch {
    throw viewerError('VIEWER_SLOTS_PATH_INVALID', `--slots-file parent directory does not exist: ${parent}`);
  }
  const target = join(parentReal, name);
  try {
    const stat = lstatSync(target);
    if (stat.isSymbolicLink() || !stat.isFile()) {
      throw viewerError('VIEWER_SLOTS_PATH_INVALID', '--slots-file must be a regular file (not a symlink or directory)');
    }
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      // Missing file is created on first explicit save.
    } else if (error instanceof Error && 'code' in error && error.code === 'VIEWER_SLOTS_PATH_INVALID') {
      throw error;
    } else {
      throw error;
    }
  }
  return { requested, parentReal, target };
}

async function readSlotsFile(state: SlotsFileState): Promise<unknown | undefined> {
  let parentNow: string;
  try {
    parentNow = await realpath(dirname(state.requested));
  } catch {
    throw viewerError('VIEWER_SLOTS_PATH_INVALID', 'slots file parent directory is no longer accessible');
  }
  if (parentNow !== state.parentReal) {
    throw viewerError('VIEWER_SLOTS_PATH_INVALID', 'slots file parent directory changed identity');
  }
  try {
    const stat = await lstat(state.target);
    if (stat.isSymbolicLink() || !stat.isFile()) {
      throw viewerError('VIEWER_SLOTS_PATH_INVALID', 'slots file must be a regular file (not a symlink)');
    }
    if (stat.size > MAX_SLOTS_FILE_BYTES) {
      throw viewerError('VIEWER_SLOTS_TOO_LARGE', 'slots file exceeds 1 MiB limit');
    }
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
    throw error;
  }
  let handle;
  try {
    handle = await open(state.target, fsConstants.O_RDONLY | fsConstants.O_NOFOLLOW);
  } catch (error) {
    throw viewerError('VIEWER_SLOTS_READ_FAILED', `cannot read slots file: ${error instanceof Error ? error.message : String(error)}`);
  }
  try {
    const text = await handle.readFile('utf8');
    if (Buffer.byteLength(text, 'utf8') > MAX_SLOTS_FILE_BYTES) {
      throw viewerError('VIEWER_SLOTS_TOO_LARGE', 'slots file exceeds 1 MiB limit');
    }
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw viewerError('VIEWER_SLOTS_INVALID', 'slots file is not valid JSON');
    }
  } finally {
    await handle.close();
  }
}

async function writeSlotsFile(state: SlotsFileState, payload: string): Promise<void> {
  let parentNow: string;
  try {
    parentNow = await realpath(dirname(state.requested));
  } catch {
    throw viewerError('VIEWER_SLOTS_PATH_INVALID', 'slots file parent directory is no longer accessible');
  }
  if (parentNow !== state.parentReal || join(parentNow, basename(state.target)) !== state.target) {
    throw viewerError('VIEWER_SLOTS_PATH_INVALID', 'slots file path identity changed');
  }
  try {
    const stat = await lstat(state.target);
    if (stat.isSymbolicLink() || !stat.isFile()) {
      throw viewerError('VIEWER_SLOTS_PATH_INVALID', 'slots file must be a regular file (not a symlink)');
    }
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      // First explicit save creates the configured file.
    } else {
      throw error;
    }
  }
  let handle;
  try {
    handle = await open(
      state.target,
      fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_TRUNC | fsConstants.O_NOFOLLOW,
      0o600,
    );
  } catch (error) {
    throw viewerError('VIEWER_SLOTS_WRITE_FAILED', `cannot open slots file for writing: ${error instanceof Error ? error.message : String(error)}`);
  }
  try {
    await handle.writeFile(payload, 'utf8');
  } finally {
    await handle.close();
  }
}

async function readJsonBody(request: IncomingMessage): Promise<unknown> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string);
    size += buf.byteLength;
    if (size > MAX_SLOTS_BODY_BYTES) {
      throw viewerError('VIEWER_SLOTS_TOO_LARGE', 'request body exceeds 64 KiB limit');
    }
    chunks.push(buf);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw viewerError('VIEWER_SLOTS_INVALID', 'request body is not valid JSON');
  }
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
  const slotsState = options.slotsFile === undefined ? null : resolveSlotsFile(options.slotsFile);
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
      if (gate.status === 404) {
        response.writeHead(404, { 'Cache-Control': 'no-store' });
        response.end();
        return;
      }
      sendJson(response, gate.status, { code: gate.code });
      return;
    }
    if (gate.route === 'api-slots') {
      try {
        await handleSlotsApi(request, response);
      } catch (error) {
        const code = error instanceof Error && 'code' in error ? String(error.code) : '';
        const message = error instanceof Error ? error.message : String(error);
        const issues = error instanceof Error && 'issues' in error ? (error as { issues?: unknown }).issues : undefined;
        if (code === 'SLOTS_INVALID' || code === 'VIEWER_SLOTS_INVALID') {
          sendJson(response, 400, { code: 'VIEWER_SLOTS_INVALID', message, ...(issues === undefined ? {} : { issues }) });
        } else if (code === 'VIEWER_SLOTS_TOO_LARGE') {
          sendJson(response, 413, { code, message });
        } else if (code === 'VIEWER_SLOTS_PATH_INVALID') {
          sendJson(response, 403, { code, message });
        } else {
          sendJson(response, 500, { code: 'VIEWER_INTERNAL', message });
        }
      }
      return;
    }
    const pathname = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
    await serveStatic(response, pathname, request.method === 'HEAD', layout);
  }

  async function handleSlotsApi(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (slotsState === null) {
      sendJson(response, 403, {
        code: 'VIEWER_SLOTS_READ_ONLY',
        message: 'preview is read-only; restart with --slots-file <path> to enable slot saving',
      });
      return;
    }
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    const rigParams = url.searchParams.getAll('rig');
    if (rigParams.length > 1) {
      throw viewerError('VIEWER_SLOTS_INVALID', 'only one rig query parameter is allowed');
    }
    const rigId = rigParams.length === 1 ? rigParams[0]! : null;
    if (rigId !== null && !isValidRigId(rigId)) {
      throw viewerError('VIEWER_SLOTS_INVALID', 'rig query parameter must be a non-reserved [a-z0-9_]{1,64} identifier');
    }
    if (request.method === 'GET') {
      const raw = await readSlotsFile(slotsState);
      if (rigId === null) {
        sendJson(response, 200, raw === undefined ? emptySlotOverrides() : validateSlotOverrides(raw));
        return;
      }
      if (raw === undefined || (isPlainObject(raw) && raw.schemaVersion === 'pxs-slot-overrides/1')) {
        sendJson(response, 200, emptySlotOverrides());
        return;
      }
      const store = parseSlotsStore(raw);
      sendJson(response, 200, Object.hasOwn(store, rigId) ? store[rigId]! : emptySlotOverrides());
      return;
    }
    const contentType = request.headers['content-type'];
    if (typeof contentType !== 'string' || !contentType.toLowerCase().startsWith('application/json')) {
      sendJson(response, 415, { code: 'VIEWER_SLOTS_CONTENT_TYPE', message: 'Content-Type must be application/json' });
      return;
    }
    const raw = await readJsonBody(request);
    const normalized = validateSlotOverrides(raw);
    if (rigId === null) {
      await writeSlotsFile(slotsState, `${JSON.stringify(normalized)}\n`);
      sendJson(response, 200, normalized);
      return;
    }
    const existing = await readSlotsFile(slotsState);
    const store: Record<string, SlotOverrides> = existing === undefined || (isPlainObject(existing) && existing.schemaVersion === 'pxs-slot-overrides/1')
      ? Object.create(null)
      : parseSlotsStore(existing);
    store[rigId] = normalized;
    const payload = `${JSON.stringify({ schemaVersion: SLOTS_STORE_SCHEMA, rigs: store })}\n`;
    if (Buffer.byteLength(payload, 'utf8') > MAX_SLOTS_FILE_BYTES) {
      throw viewerError('VIEWER_SLOTS_TOO_LARGE', 'slots store exceeds 1 MiB limit');
    }
    await writeSlotsFile(slotsState, payload);
    sendJson(response, 200, normalized);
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
