import { closeSync, constants, fstatSync, openSync, readFileSync, statSync, realpathSync } from 'node:fs';
import { delimiter, dirname, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { listUiResources, readUiResource, UI_RESOURCE_MIME } from './resources.ts';
import { callTool, TOOLS } from './tools.ts';
import { SERVER_VERSION } from './version.ts';

const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SERVER_NAME = 'pxs-mcp-studio';
const LATEST_PROTOCOL_VERSION = '2025-11-25';
const SUPPORTED_PROTOCOL_VERSIONS = [LATEST_PROTOCOL_VERSION, '2025-06-18', '2025-03-26', '2024-11-05', '2024-10-07'];
const UI_EXTENSION = 'io.modelcontextprotocol/ui';
const ROOTS_REQUEST_TIMEOUT_MS = 1500;
const WORKSPACES_SCHEMA = 'pxs-workspaces/1';
const MAX_WORKSPACES_JSON_BYTES = 65536;
let pluginDataRootsCache: { key: string; roots: string[] } | null = null;

let peerUiCapable = false;
let peerSupportsRoots = false;
let mcpWorkspaceRoots: string[] = [];
let rootsFetched = false;
let rootsDirty = false;
let rootsGeneration = 0;
let activeRootsFetch: Promise<void> | null = null;
let nextServerRequestId = 1;

type JsonRpcId = string | number | null;

interface JsonRpcIncoming {
  jsonrpc?: unknown;
  id?: JsonRpcId;
  method?: unknown;
  params?: unknown;
  result?: unknown;
  error?: unknown;
}

interface JsonRpcOutgoingResponse {
  jsonrpc: '2.0';
  id: JsonRpcId;
  result?: unknown;
  error?: { code: number; message: string };
}

interface JsonRpcOutgoingRequest {
  jsonrpc: '2.0';
  id: string;
  method: string;
  params?: Record<string, unknown>;
}

interface PendingServerRequest {
  resolve: (response: { result?: unknown; error?: unknown }) => void;
  timer: NodeJS.Timeout;
}

const pendingServerRequests = new Map<string | number, PendingServerRequest>();

interface HandlerOutcome {
  result?: unknown;
  error?: { code: number; message: string };
}

function objectOrEmpty(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function send(message: JsonRpcOutgoingResponse | JsonRpcOutgoingRequest): void {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function sendResult(id: JsonRpcId, result: unknown): void {
  send({ jsonrpc: '2.0', id, result });
}

function sendError(id: JsonRpcId, code: number, message: string): void {
  send({ jsonrpc: '2.0', id, error: { code, message } });
}

function clearPendingServerRequests(): void {
  for (const [id, pending] of pendingServerRequests) {
    clearTimeout(pending.timer);
    pendingServerRequests.delete(id);
    pending.resolve({ error: { code: -32000, message: 'connection closed' } });
  }
}

function sendServerRequest(method: string, params?: Record<string, unknown>): Promise<{ result?: unknown; error?: unknown }> {
  const id = `pxs-srv-${nextServerRequestId++}`;
  return new Promise((resolvePromise) => {
    const timer = setTimeout(() => {
      pendingServerRequests.delete(id);
      resolvePromise({ error: { code: -32000, message: `timeout waiting for ${method}` } });
    }, ROOTS_REQUEST_TIMEOUT_MS);
    timer.unref();
    pendingServerRequests.set(id, { resolve: resolvePromise, timer });
    try {
      send({ jsonrpc: '2.0', id, method, ...(params !== undefined ? { params } : {}) });
    } catch (error) {
      clearTimeout(timer);
      pendingServerRequests.delete(id);
      resolvePromise({ error: { code: -32000, message: error instanceof Error ? error.message : String(error) } });
    }
  });
}

function normalizeExistingDirectory(rawPath: string): { logical: string; real: string } | null {
  if (rawPath.length === 0 || /[\u0000-\u001f\u007f]/.test(rawPath)) return null;
  const logical = resolve(rawPath);
  try {
    const real = realpathSync(logical);
    if (!statSync(real).isDirectory()) return null;
    return { logical, real };
  } catch {
    return null;
  }
}

function parseRootEntryUri(rawUri: unknown): string | null {
  if (typeof rawUri !== 'string' || rawUri.trim().length === 0) return null;
  if (/[\u0000-\u001f\u007f]/.test(rawUri)) return null;
  try {
    const parsed = new URL(rawUri);
    if (parsed.protocol !== 'file:') return null;
    return fileURLToPath(parsed);
  } catch {
    return null;
  }
}

function parseMcpRootsResult(result: unknown): string[] {
  if (!isObjectRecord(result) || !Array.isArray(result.roots)) return [];
  const out: string[] = [];
  const seenReal = new Set<string>();
  for (const entry of result.roots) {
    if (!isObjectRecord(entry)) continue;
    const fsPath = parseRootEntryUri(entry.uri);
    if (fsPath === null) continue;
    const dir = normalizeExistingDirectory(fsPath);
    if (!dir || seenReal.has(dir.real)) continue;
    seenReal.add(dir.real);
    out.push(dir.logical);
  }
  return out;
}

function resolveEnvWorkspaceRoots(env: NodeJS.ProcessEnv = process.env): string[] {
  const dedupeDirs = (candidates: string[]): string[] => {
    const out: string[] = [];
    const seenReal = new Set<string>();
    for (const candidate of candidates) {
      const trimmed = candidate.trim();
      if (!trimmed) continue;
      const dir = normalizeExistingDirectory(trimmed);
      if (!dir || seenReal.has(dir.real)) continue;
      seenReal.add(dir.real);
      out.push(dir.logical);
    }
    return out;
  };
  const multi = env.PXS_WORKSPACE_ROOTS;
  if (typeof multi === 'string' && multi.trim().length > 0) {
    const parsed = dedupeDirs(multi.split(delimiter));
    if (parsed.length > 0) return parsed;
  }
  const single = env.PXS_WORKSPACE_ROOT;
  if (typeof single === 'string' && single.trim().length > 0) {
    const parsed = dedupeDirs([single]);
    if (parsed.length > 0) return parsed;
  }
  return [];
}

function pickPluginDataDir(env: NodeJS.ProcessEnv): string | null {
  for (const raw of [env.PXS_PLUGIN_DATA, env.PLUGIN_DATA]) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.includes('${') || /[\u0000-\u001f\u007f]/.test(trimmed)) continue;
    return resolve(trimmed);
  }
  return null;
}

function resolvePluginDataWorkspaceRoots(env: NodeJS.ProcessEnv = process.env): string[] {
  const dir = pickPluginDataDir(env);
  if (!dir) return [];
  const file = resolve(dir, 'workspaces.json');
  let fd = -1;
  let stat;
  let rawEntries: string[];
  try {
    const flags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0);
    fd = openSync(file, flags);
    stat = fstatSync(fd);
    if (!stat.isFile() || stat.size > MAX_WORKSPACES_JSON_BYTES) {
      pluginDataRootsCache = null;
      return [];
    }
    const cacheKey = `${file}:${stat.ino}:${stat.mtimeMs}:${stat.size}`;
    if (pluginDataRootsCache && pluginDataRootsCache.key === cacheKey) {
      rawEntries = pluginDataRootsCache.roots;
    } else {
      const parsed: unknown = JSON.parse(readFileSync(fd, 'utf8'));
      if (!isObjectRecord(parsed) || parsed.schemaVersion !== WORKSPACES_SCHEMA || !Array.isArray(parsed.roots)) {
        pluginDataRootsCache = null;
        return [];
      }
      rawEntries = parsed.roots.filter((entry): entry is string => typeof entry === 'string');
      pluginDataRootsCache = { key: cacheKey, roots: rawEntries };
    }
  } catch {
    pluginDataRootsCache = null;
    return [];
  } finally {
    if (fd !== -1) {
      try { closeSync(fd); } catch {}
    }
  }
  const out: string[] = [];
  const seenReal = new Set<string>();
  for (const entry of rawEntries) {
    const existing = normalizeExistingDirectory(entry.trim());
    if (!existing || seenReal.has(existing.real)) continue;
    seenReal.add(existing.real);
    out.push(existing.logical);
  }
  return out;
}

function resolveActiveWorkspaceRoots(): string[] {
  if (mcpWorkspaceRoots.length > 0) return [...mcpWorkspaceRoots];
  const envRoots = resolveEnvWorkspaceRoots();
  if (envRoots.length > 0) return envRoots;
  const pluginDataRoots = resolvePluginDataWorkspaceRoots();
  if (pluginDataRoots.length > 0) return pluginDataRoots;
  return [process.cwd()];
}

function startRootsRefresh(): Promise<void> {
  const generation = rootsGeneration;
  rootsDirty = false;
  const current = (async () => {
    const response = await sendServerRequest('roots/list');
    if (generation !== rootsGeneration) return;
    if (response.error !== undefined) {
      mcpWorkspaceRoots = [];
    } else {
      mcpWorkspaceRoots = parseMcpRootsResult(response.result);
    }
    rootsFetched = true;
  })();
  activeRootsFetch = current;
  current.finally(() => {
    if (activeRootsFetch === current) {
      activeRootsFetch = null;
    }
  });
  return current;
}

async function ensureRootsReady(): Promise<void> {
  while (peerSupportsRoots && (activeRootsFetch !== null || !rootsFetched || rootsDirty)) {
    const pending = activeRootsFetch ?? startRootsRefresh();
    await pending;
  }
}

function negotiateProtocolVersion(requested: unknown): string {
  if (typeof requested === 'string' && SUPPORTED_PROTOCOL_VERSIONS.includes(requested)) {
    return requested;
  }
  return LATEST_PROTOCOL_VERSION;
}

function handleInitialize(params: unknown): unknown {
  const requestParams = objectOrEmpty(params);
  const capabilities = objectOrEmpty(requestParams.capabilities);
  const extensions = objectOrEmpty(capabilities.extensions);
  const uiExt = extensions[UI_EXTENSION];
  const hasUiExtension = typeof uiExt === 'object' && uiExt !== null && !Array.isArray(uiExt);
  peerUiCapable = hasUiExtension;
  peerSupportsRoots = isObjectRecord(capabilities.roots);
  mcpWorkspaceRoots = [];
  rootsFetched = false;
  rootsDirty = false;
  rootsGeneration++;
  activeRootsFetch = null;
  clearPendingServerRequests();

  const serverCapabilities: Record<string, unknown> = {
    tools: { listChanged: false },
    resources: { subscribe: false, listChanged: false },
  };
  if (hasUiExtension) {
    serverCapabilities.extensions = {
      [UI_EXTENSION]: { mimeTypes: [UI_RESOURCE_MIME] },
    };
  }

  return {
    protocolVersion: negotiateProtocolVersion(requestParams.protocolVersion),
    capabilities: serverCapabilities,
    serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
    instructions:
      'PXS-Rig tools: pxs_preview_rig previews a rig inline in chat, pxs_open_studio opens the side panel or full-page studio, pxs_view_rig_file opens a .pxsrig file in the PXS-Rig viewer, pxs_read_rig (app-only) fetches the rig JSON for UI peers, pxs_list_rigs (app-only) lists built-in and workspace rigs, and pxs_save_rig_overrides (app-only) validates and writes pxs-slot-overrides/1 to a workspace rig or slots file.',
  };
}

async function handleToolsCall(params: unknown): Promise<HandlerOutcome> {
  const request = objectOrEmpty(params);
  if (typeof request.name !== 'string') {
    return { error: { code: -32602, message: 'Invalid params: tools/call requires a string tool name' } };
  }
  await ensureRootsReady();
  const roots = resolveActiveWorkspaceRoots();
  const result = callTool(request.name, request.arguments, {
    workspaceRoot: roots[0]!,
    workspaceRoots: roots,
    pluginRoot: PLUGIN_ROOT,
    uiCapable: peerUiCapable,
  });
  if (result === null) {
    return { error: { code: -32602, message: `Unknown tool: ${request.name}` } };
  }
  return { result };
}

function handleResourcesRead(params: unknown): HandlerOutcome {
  const request = objectOrEmpty(params);
  if (typeof request.uri !== 'string') {
    return { error: { code: -32602, message: 'Invalid params: resources/read requires a string uri' } };
  }
  const result = readUiResource(request.uri);
  if (result === undefined) {
    return { error: { code: -32002, message: `Resource not found: ${request.uri}` } };
  }
  return { result };
}

async function handleRequest(method: string, params: unknown): Promise<HandlerOutcome> {
  switch (method) {
    case 'initialize':
      return { result: handleInitialize(params) };
    case 'ping':
      return { result: {} };
    case 'tools/list':
      return { result: { tools: TOOLS } };
    case 'tools/call':
      return await handleToolsCall(params);
    case 'resources/list':
      return { result: { resources: listUiResources() } };
    case 'resources/read':
      return handleResourcesRead(params);
    default:
      return { error: { code: -32601, message: `Method not found: ${method}` } };
  }
}

async function dispatchRequest(id: JsonRpcId, method: string, params: unknown): Promise<void> {
  try {
    const outcome = await handleRequest(method, params);
    if (outcome.error) {
      sendError(id, outcome.error.code, outcome.error.message);
    } else {
      sendResult(id, outcome.result);
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    sendError(id, -32603, `Internal error: ${detail}`);
  }
}

function handleNotification(method: string): void {
  if (method === 'notifications/initialized') {
    if (peerSupportsRoots && !rootsFetched && activeRootsFetch === null) {
      void startRootsRefresh();
    }
  } else if (method === 'notifications/roots/list_changed') {
    if (peerSupportsRoots) {
      rootsGeneration++;
      rootsDirty = true;
      void startRootsRefresh();
    }
  }
}

function handleLine(line: string): void {
  const trimmed = line.trim();
  if (trimmed.length === 0) return;

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    sendError(null, -32700, 'Parse error');
    return;
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    sendError(null, -32600, 'Invalid Request');
    return;
  }
  const message = parsed as JsonRpcIncoming;
  if (typeof message.method !== 'string' && ('result' in message || 'error' in message)) {
    if (typeof message.id === 'number' || typeof message.id === 'string') {
      const pending = pendingServerRequests.get(message.id);
      if (pending) {
        clearTimeout(pending.timer);
        pendingServerRequests.delete(message.id);
        pending.resolve({ result: message.result, error: message.error });
      }
    }
    return;
  }
  if (message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    sendError(typeof message.id === 'number' || typeof message.id === 'string' ? message.id : null, -32600, 'Invalid Request');
    return;
  }

  if (message.id === undefined || message.id === null) {
    handleNotification(message.method);
    return;
  }
  const id: JsonRpcId = typeof message.id === 'number' || typeof message.id === 'string' ? message.id : null;
  void dispatchRequest(id, message.method, message.params);
}

const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
input.on('line', handleLine);
input.on('close', clearPendingServerRequests);
