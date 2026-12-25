import { dirname, resolve } from 'node:path';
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

let peerUiCapable = false;

type JsonRpcId = string | number | null;

interface JsonRpcRequest {
  jsonrpc?: unknown;
  id?: JsonRpcId;
  method?: unknown;
  params?: unknown;
}

interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: JsonRpcId;
  result?: unknown;
  error?: { code: number; message: string };
}

interface HandlerOutcome {
  result?: unknown;
  error?: { code: number; message: string };
}

function objectOrEmpty(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function send(message: JsonRpcResponse): void {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function sendResult(id: JsonRpcId, result: unknown): void {
  send({ jsonrpc: '2.0', id, result });
}

function sendError(id: JsonRpcId, code: number, message: string): void {
  send({ jsonrpc: '2.0', id, error: { code, message } });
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

function handleToolsCall(params: unknown): HandlerOutcome {
  const request = objectOrEmpty(params);
  if (typeof request.name !== 'string') {
    return { error: { code: -32602, message: 'Invalid params: tools/call requires a string tool name' } };
  }
  const result = callTool(request.name, request.arguments, {
    workspaceRoot: process.cwd(),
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

function handleRequest(method: string, params: unknown): HandlerOutcome {
  switch (method) {
    case 'initialize':
      return { result: handleInitialize(params) };
    case 'ping':
      return { result: {} };
    case 'tools/list':
      return { result: { tools: TOOLS } };
    case 'tools/call':
      return handleToolsCall(params);
    case 'resources/list':
      return { result: { resources: listUiResources() } };
    case 'resources/read':
      return handleResourcesRead(params);
    default:
      return { error: { code: -32601, message: `Method not found: ${method}` } };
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
  const message = parsed as JsonRpcRequest;
  if (message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    sendError(typeof message.id === 'number' || typeof message.id === 'string' ? message.id : null, -32600, 'Invalid Request');
    return;
  }

  if (message.id === undefined || message.id === null) {
    return;
  }
  const id: JsonRpcId = typeof message.id === 'number' || typeof message.id === 'string' ? message.id : null;
  try {
    const outcome = handleRequest(message.method, message.params);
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

const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
input.on('line', handleLine);
