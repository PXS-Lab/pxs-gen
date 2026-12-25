import { constants as fsConstants, existsSync, lstatSync, readdirSync, realpathSync } from 'node:fs';
import { lstat, open, readFile, realpath } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { MAX_RIG_BYTES, RIG_SCHEMA, RIGS_MANIFEST_SCHEMA } from './rig-source.ts';
import {
  MAX_SINGLE_SLOTS_BYTES,
  isValidRigId,
  readSlotsFileOverrides,
  writeSlotsFileOverrides,
  type OverridesIoErrorCode,
} from './slot-overrides-io.ts';

export interface StudioServerOptions {
  host?: '127.0.0.1';
  port?: number;
  distDir?: string;
  /** Opt-in slot calibration file; omitted keeps preview strictly read-only. */
  slotsFile?: string;
  /** Primary user rig file served ahead of built-in demo rigs. */
  bundlePath?: string;
  /** Directory scanned (root and one level down) for additional user rigs. */
  rigsDir?: string;
}

export interface StudioServer {
  url: string;
  port: number;
  close(): Promise<void>;
}

export interface StudioRequest {
  method: string;
  url: string;
  headers: Record<string, string | undefined>;
}

export interface StudioSecurityContext {
  port: number;
}

export type StudioRequestGate =
  | { ok: true; route: 'index' | 'favicon' | 'api-slots' | 'api-rigs' }
  | { ok: false; status: 403 | 404 | 405; code: 'VIEWER_HOST' | 'VIEWER_ORIGIN' | 'VIEWER_NOT_FOUND' | 'VIEWER_METHOD' };

const STUDIO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLI_STUDIO_HTML_NAME = 'cli-studio.html';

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
    || pathname === '/api/rigs'
    || pathname.startsWith('/api/rigs/');
}

export function isAllowedRequest(request: StudioRequest, context: StudioSecurityContext): StudioRequestGate {
  const host = request.headers.host;
  if (host !== `127.0.0.1:${context.port}` && host !== `localhost:${context.port}`) {
    return { ok: false, status: 403, code: 'VIEWER_HOST' };
  }

  const fetchSite = request.headers['sec-fetch-site']?.toLowerCase();
  const origin = request.headers.origin;
  if (
    fetchSite === 'cross-site'
    || (origin !== undefined && origin !== `http://127.0.0.1:${context.port}` && origin !== `http://localhost:${context.port}`)
  ) {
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

  if (pathname === '/api/rigs' || pathname.startsWith('/api/rigs/')) {
    return { ok: true, route: 'api-rigs' };
  }
  return { ok: true, route: pathname === '/favicon.ico' ? 'favicon' : 'index' };
}

function viewerError(code: string, message: string): Error & { code: string } {
  return Object.assign(new Error(message), { code });
}

function isViewerError(error: unknown, code: string): boolean {
  return error instanceof Error && 'code' in error && error.code === code;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  if (response.destroyed || response.writableEnded) return;
  const content = JSON.stringify(body);
  response.writeHead(status, {
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(content),
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(content);
}

function requestHeaders(request: IncomingMessage): Record<string, string | undefined> {
  const headers: Record<string, string | undefined> = {};
  for (const [name, value] of Object.entries(request.headers)) {
    if (typeof value === 'string') headers[name] = value;
  }
  return headers;
}

function resolveDefaultCliStudioHtml(): string | null {
  const candidates = [
    join(STUDIO_ROOT, CLI_STUDIO_HTML_NAME),
    join(STUDIO_ROOT, 'dist', CLI_STUDIO_HTML_NAME),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function resolveCliStudioHtmlPath(distDirOption?: string): string {
  if (distDirOption !== undefined) {
    const distDir = resolve(distDirOption);
    const direct = join(distDir, CLI_STUDIO_HTML_NAME);
    if (existsSync(direct)) return direct;
    const hasVendorMarker =
      existsSync(join(distDir, 'runtime/src/index.js'))
      || existsSync(join(distDir, 'vendor/runtime/src/index.js'));
    if (hasVendorMarker) {
      const fallback = resolveDefaultCliStudioHtml();
      if (fallback !== null) return fallback;
    }
    throw viewerError('VIEWER_DIST_MISSING', `studio UI build is missing ${direct}`);
  }
  const defaultHtml = resolveDefaultCliStudioHtml();
  if (defaultHtml === null) {
    throw viewerError(
      'VIEWER_DIST_MISSING',
      `studio UI build is missing ${join(STUDIO_ROOT, 'dist', CLI_STUDIO_HTML_NAME)}; run "node scripts/build-studio.ts --cli-dist"`,
    );
  }
  return defaultHtml;
}

function resolveBuiltinRigsDir(): string | null {
  const candidates = [
    resolve(STUDIO_ROOT, '..', 'rigs'),
    resolve(STUDIO_ROOT, '..', 'pipeline', 'rigs'),
  ];
  for (const candidate of candidates) {
    if (existsSync(join(candidate, 'rigs-manifest.json'))) return candidate;
  }
  return null;
}

interface RigLocation {
  rootReal: string;
  realPath: string;
}

interface RigRecord extends RigLocation {
  id: string;
}

function isUserRigCandidateName(name: string): boolean {
  return name === 'rig.json' || name.endsWith('.rig.json') || name.endsWith('.pxsrig');
}

function resolveRegularRigPath(requested: string, rootReal?: string): RigLocation {
  const abs = resolve(requested);
  try {
    const parentReal = realpathSync(dirname(abs));
    const baseRoot = rootReal ?? parentReal;
    const candidate = join(parentReal, basename(abs));
    const fromRoot = relative(baseRoot, candidate);
    if (fromRoot === '..' || fromRoot.startsWith(`..${sep}`) || isAbsolute(fromRoot)) {
      throw viewerError('VIEWER_RIG_PATH_INVALID', 'rig path escapes its registered directory');
    }
    if (realpathSync(candidate) !== candidate) {
      throw viewerError('VIEWER_RIG_PATH_INVALID', 'rig file must not be a symbolic link');
    }
    const stat = lstatSync(candidate);
    if (stat.isSymbolicLink() || !stat.isFile()) {
      throw viewerError('VIEWER_RIG_PATH_INVALID', 'rig file must be a regular file');
    }
    return { rootReal: baseRoot, realPath: candidate };
  } catch (error) {
    if (isViewerError(error, 'VIEWER_RIG_PATH_INVALID')) throw error;
    throw viewerError('VIEWER_RIG_PATH_INVALID', `cannot access rig file "${requested}"`);
  }
}

async function readRigBundle(location: RigLocation): Promise<Buffer> {
  try {
    const [parentReal, currentReal, stat] = await Promise.all([
      realpath(dirname(location.realPath)),
      realpath(location.realPath),
      lstat(location.realPath),
    ]);
    const fromRoot = relative(location.rootReal, location.realPath);
    if (
      parentReal !== dirname(location.realPath)
      || currentReal !== location.realPath
      || stat.isSymbolicLink()
      || !stat.isFile()
      || fromRoot === '..'
      || fromRoot.startsWith(`..${sep}`)
      || isAbsolute(fromRoot)
    ) {
      throw viewerError('VIEWER_RIG_PATH_INVALID', 'rig file identity changed or is not a regular file');
    }
    if (stat.size > MAX_RIG_BYTES) {
      throw viewerError('VIEWER_RIG_TOO_LARGE', 'rig bundle exceeds 10 MiB limit');
    }
  } catch (error) {
    if (isViewerError(error, 'VIEWER_RIG_PATH_INVALID') || isViewerError(error, 'VIEWER_RIG_TOO_LARGE')) throw error;
    throw viewerError('VIEWER_RIG_PATH_INVALID', 'rig file is no longer accessible');
  }

  let handle;
  try {
    handle = await open(location.realPath, fsConstants.O_RDONLY | fsConstants.O_NOFOLLOW);
  } catch {
    throw viewerError('VIEWER_RIG_PATH_INVALID', 'cannot open rig file safely');
  }
  try {
    const openedStat = await handle.stat();
    if (!openedStat.isFile()) {
      throw viewerError('VIEWER_RIG_PATH_INVALID', 'rig path is not a regular file');
    }
    if (openedStat.size > MAX_RIG_BYTES) {
      throw viewerError('VIEWER_RIG_TOO_LARGE', 'rig bundle exceeds 10 MiB limit');
    }
    const buffer = await handle.readFile();
    if (buffer.byteLength > MAX_RIG_BYTES) {
      throw viewerError('VIEWER_RIG_TOO_LARGE', 'rig bundle exceeds 10 MiB limit');
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(buffer.toString('utf8')) as unknown;
    } catch {
      throw viewerError('VIEWER_RIG_INVALID', 'rig bundle is not valid JSON');
    }
    if (!isPlainObject(parsed) || parsed.schemaVersion !== RIG_SCHEMA) {
      throw viewerError('VIEWER_RIG_INVALID', `rig bundle is not a ${RIG_SCHEMA} document`);
    }
    return buffer;
  } finally {
    await handle.close();
  }
}

interface RigCollection {
  manifest: Record<string, unknown>;
  allowlist: Map<string, RigRecord>;
}

async function buildRigCollection(options: StudioServerOptions): Promise<RigCollection> {
  const builtinRigsDir = resolveBuiltinRigsDir();
  const builtinEntries: Record<string, unknown>[] = [];
  const builtinAllowlist = new Map<string, RigRecord>();

  if (builtinRigsDir !== null) {
    try {
      const rigsRootReal = realpathSync(builtinRigsDir);
      const parsed = JSON.parse(await readFile(join(rigsRootReal, 'rigs-manifest.json'), 'utf8')) as unknown;
      if (isPlainObject(parsed) && Array.isArray(parsed.rigs)) {
        for (const rawEntry of parsed.rigs) {
          if (!isPlainObject(rawEntry) || typeof rawEntry.id !== 'string' || !isValidRigId(rawEntry.id)) continue;
          const relData = typeof rawEntry.data === 'string' ? rawEntry.data : '';
          if (relData.length === 0 || isAbsolute(relData)) continue;
          const candidate = resolve(rigsRootReal, relData);
          const fromRoot = relative(rigsRootReal, candidate);
          if (fromRoot === '..' || fromRoot.startsWith(`..${sep}`) || isAbsolute(fromRoot)) continue;
          if (!existsSync(candidate)) continue;
          try {
            const loc = resolveRegularRigPath(candidate, rigsRootReal);
            builtinAllowlist.set(rawEntry.id, { id: rawEntry.id, ...loc });
            builtinEntries.push({
              ...rawEntry,
              data: `/api/rigs/${encodeURIComponent(rawEntry.id)}`,
            });
          } catch {
            // Skip invalid built-in entries safely.
          }
        }
      }
    } catch {
      // Built-in manifest unavailable; continue with user rigs only.
    }
  }

  const usedIds = new Set<string>(builtinEntries.map((rig) => String(rig.id)));
  const locations: { location: RigLocation; required: boolean }[] = [];
  const seenPaths = new Set<string>();

  if (options.bundlePath !== undefined) {
    const location = resolveRegularRigPath(options.bundlePath);
    locations.push({ location, required: true });
    seenPaths.add(location.realPath);
  }

  if (options.rigsDir !== undefined) {
    let rigsDirReal: string;
    try {
      rigsDirReal = realpathSync(resolve(options.rigsDir));
      if (!lstatSync(rigsDirReal).isDirectory()) throw new Error('not a directory');
    } catch {
      throw viewerError('VIEWER_RIG_PATH_INVALID', `rigs directory does not exist: ${options.rigsDir}`);
    }
    const candidatePaths: string[] = [];
    const collectFrom = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.isFile() && isUserRigCandidateName(entry.name)) {
          candidatePaths.push(join(dir, entry.name));
        }
      }
    };
    collectFrom(rigsDirReal);
    for (const entry of readdirSync(rigsDirReal, { withFileTypes: true })) {
      if (entry.isDirectory()) collectFrom(join(rigsDirReal, entry.name));
    }
    candidatePaths.sort((left, right) => {
      const leftRootRig = basename(left) === 'rig.json' ? 0 : 1;
      const rightRootRig = basename(right) === 'rig.json' ? 0 : 1;
      if (leftRootRig !== rightRootRig) return leftRootRig - rightRootRig;
      return left < right ? -1 : left > right ? 1 : 0;
    });
    for (const candidate of candidatePaths) {
      try {
        const location = resolveRegularRigPath(candidate, rigsDirReal);
        if (seenPaths.has(location.realPath)) continue;
        seenPaths.add(location.realPath);
        locations.push({ location, required: false });
      } catch {
        // Non-regular or escaping entries inside --dir are ignored.
      }
    }
  }

  const userRecords: { record: RigRecord; parsed: Record<string, unknown> }[] = [];
  for (const item of locations) {
    let buffer: Buffer;
    try {
      buffer = await readRigBundle(item.location);
    } catch (error) {
      if (item.required) throw error;
      continue;
    }
    const parsed = JSON.parse(buffer.toString('utf8')) as Record<string, unknown>;
    const baseId = typeof parsed.id === 'string' ? parsed.id : '';
    if (!isValidRigId(baseId)) {
      if (item.required) throw viewerError('VIEWER_RIG_INVALID', `rig bundle has invalid id: ${String(parsed.id)}`);
      continue;
    }
    let id = baseId;
    for (let suffix = 1; usedIds.has(id); suffix += 1) {
      const suffixText = suffix === 1 ? '_user' : `_user_${suffix}`;
      id = `${baseId.slice(0, 64 - suffixText.length)}${suffixText}`;
    }
    usedIds.add(id);
    userRecords.push({ record: { id, ...item.location }, parsed });
  }

  const userManifest = userRecords.map(({ record, parsed }, index) => {
    const label = typeof parsed.label === 'string' && parsed.label.length > 0 ? parsed.label : String(parsed.id);
    return {
      id: record.id,
      profile: typeof parsed.profile === 'string' ? parsed.profile : '',
      label,
      data: `/api/rigs/${encodeURIComponent(record.id)}`,
      ...(index === 0 ? { default: true } : {}),
    };
  });

  const builtIns = userManifest.length === 0
    ? builtinEntries
    : builtinEntries.map((rig) => {
      const copy = { ...rig };
      delete copy.default;
      return copy;
    });

  const allowlist = new Map<string, RigRecord>(builtinAllowlist);
  for (const { record } of userRecords) allowlist.set(record.id, record);

  return {
    manifest: { schemaVersion: RIGS_MANIFEST_SCHEMA, rigs: [...userManifest, ...builtIns] },
    allowlist,
  };
}

interface SlotsFileState {
  requested: string;
  parentReal: string;
  target: string;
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
    } else if (isViewerError(error, 'VIEWER_SLOTS_PATH_INVALID')) {
      throw error;
    } else {
      throw error;
    }
  }
  return { requested, parentReal, target };
}

async function assertSlotsParentIdentity(state: SlotsFileState): Promise<void> {
  let parentNow: string;
  try {
    parentNow = await realpath(dirname(state.requested));
  } catch {
    throw viewerError('VIEWER_SLOTS_PATH_INVALID', 'slots file parent directory is no longer accessible');
  }
  if (parentNow !== state.parentReal || join(parentNow, basename(state.target)) !== state.target) {
    throw viewerError('VIEWER_SLOTS_PATH_INVALID', 'slots file parent directory changed identity');
  }
}

function mapSlotsIoError(code: OverridesIoErrorCode | string, message: string): { status: number; code: string; message: string } {
  switch (code) {
    case 'SLOTS_INVALID':
    case 'INVALID_SCHEMA':
    case 'INVALID_JSON':
    case 'VIEWER_SLOTS_INVALID':
      return { status: 400, code: 'VIEWER_SLOTS_INVALID', message };
    case 'TOO_LARGE':
    case 'VIEWER_SLOTS_TOO_LARGE':
      return { status: 413, code: 'VIEWER_SLOTS_TOO_LARGE', message };
    case 'SYMLINK_ESCAPE':
    case 'OUT_OF_BOUNDS':
    case 'INVALID_INPUT':
    case 'NOT_FOUND':
    case 'VIEWER_SLOTS_PATH_INVALID':
      return { status: 403, code: 'VIEWER_SLOTS_PATH_INVALID', message };
    case 'CONFLICT':
      return { status: 409, code: 'VIEWER_SLOTS_CONFLICT', message };
    case 'WRITE_FAILED':
      return { status: 500, code: 'VIEWER_SLOTS_WRITE_FAILED', message };
    default:
      return { status: 500, code: 'VIEWER_INTERNAL', message };
  }
}

async function readJsonBody(request: IncomingMessage): Promise<unknown> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string);
    size += buf.byteLength;
    if (size > MAX_SINGLE_SLOTS_BYTES) {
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

export async function createStudioServer(options: StudioServerOptions = {}): Promise<StudioServer> {
  const requestedHost: string = options.host ?? '127.0.0.1';
  if (requestedHost !== '127.0.0.1') {
    throw viewerError('VIEWER_HOST_INVALID', 'studio server host must be 127.0.0.1');
  }
  const htmlPath = resolveCliStudioHtmlPath(options.distDir);
  const rigCollection = await buildRigCollection(options);
  const requestedPort = options.port ?? 4173;
  const slotsState = options.slotsFile === undefined ? null : resolveSlotsFile(options.slotsFile);
  let closePromise: Promise<void> | undefined;

  const server = createServer((request, response) => {
    void handleRequest(request, response).catch(() => {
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
    if (gate.route === 'favicon') {
      response.writeHead(204, { 'Cache-Control': 'no-store' });
      response.end();
      return;
    }
    if (gate.route === 'api-slots') {
      try {
        await handleSlotsApi(request, response);
      } catch (error) {
        const rawCode = error instanceof Error && 'code' in error ? String(error.code) : '';
        const message = error instanceof Error ? error.message : String(error);
        const mapped = mapSlotsIoError(rawCode, message);
        const issues = error instanceof Error && 'issues' in error ? (error as { issues?: unknown }).issues : undefined;
        sendJson(response, mapped.status, {
          code: mapped.code,
          message: mapped.message,
          ...(issues === undefined ? {} : { issues }),
        });
      }
      return;
    }
    if (gate.route === 'api-rigs') {
      await handleRigsApi(request, response);
      return;
    }
    const content = await readFile(htmlPath);
    response.writeHead(200, {
      'Cache-Control': 'no-store',
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': content.byteLength,
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : content);
  }

  async function handleRigsApi(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const pathname = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
    if (pathname === '/api/rigs') {
      const body = JSON.stringify(rigCollection.manifest);
      response.writeHead(200, {
        'Cache-Control': 'no-store',
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
        'X-Content-Type-Options': 'nosniff',
      });
      response.end(request.method === 'HEAD' ? undefined : body);
      return;
    }
    let id: string;
    try {
      id = decodeURIComponent(pathname.slice('/api/rigs/'.length));
    } catch {
      sendJson(response, 404, { code: 'VIEWER_NOT_FOUND' });
      return;
    }
    const record = id.length > 0 && !id.includes('/') && !Object.hasOwn(Object.prototype, id)
      ? rigCollection.allowlist.get(id)
      : undefined;
    if (record === undefined) {
      sendJson(response, 404, { code: 'VIEWER_NOT_FOUND' });
      return;
    }
    try {
      const buffer = await readRigBundle(record);
      response.writeHead(200, {
        'Cache-Control': 'no-store',
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': buffer.byteLength,
        'X-Content-Type-Options': 'nosniff',
      });
      response.end(request.method === 'HEAD' ? undefined : buffer);
    } catch (error) {
      const code = error instanceof Error && 'code' in error ? String(error.code) : '';
      const message = error instanceof Error ? error.message : String(error);
      if (code === 'VIEWER_RIG_TOO_LARGE') sendJson(response, 413, { code, message });
      else if (code === 'VIEWER_RIG_INVALID') sendJson(response, 400, { code, message });
      else if (code === 'VIEWER_RIG_PATH_INVALID') sendJson(response, 403, { code, message });
      else sendJson(response, 500, { code: 'VIEWER_INTERNAL', message });
    }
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
    await assertSlotsParentIdentity(slotsState);
    if (request.method === 'GET') {
      const overrides = readSlotsFileOverrides(slotsState.target, rigId ?? undefined);
      sendJson(response, 200, overrides);
      return;
    }
    const contentType = request.headers['content-type'];
    if (typeof contentType !== 'string' || !contentType.toLowerCase().startsWith('application/json')) {
      sendJson(response, 415, { code: 'VIEWER_SLOTS_CONTENT_TYPE', message: 'Content-Type must be application/json' });
      return;
    }
    const raw = await readJsonBody(request);
    await assertSlotsParentIdentity(slotsState);
    const result = writeSlotsFileOverrides({
      workspaceRoot: slotsState.parentReal,
      path: basename(slotsState.target),
      ...(rigId !== null ? { rigId } : {}),
      overrides: raw,
    });
    if (!result.ok) {
      const mapped = mapSlotsIoError(result.code, result.message);
      sendJson(response, mapped.status, { code: mapped.code, message: mapped.message });
      return;
    }
    sendJson(response, 200, result.slotOverrides);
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
