import { existsSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import type { Readable, Writable } from 'node:stream';

import { TOOLS, callTool, toolFailure, toolText } from './tools.ts';

function resolveServerVersion(): string {
  for (const relativePath of ['../package.json', '../../../package.json']) {
    try {
      const candidate = new URL(relativePath, import.meta.url);
      if (!existsSync(candidate)) continue;
      const manifest = JSON.parse(readFileSync(candidate, 'utf8')) as { name?: unknown; version?: unknown };
      if (manifest.name === '@pxs-gen/mcp' && typeof manifest.version === 'string' && manifest.version.length > 0) {
        return manifest.version;
      }
    } catch {
      // Ignore unreadable candidates and fall back to default.
    }
  }
  return '0.0.0';
}

const SERVER_VERSION = resolveServerVersion();

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string };
}

function requestId(value: unknown): string | number | null {
  return typeof value === 'string' || typeof value === 'number' ? value : null;
}

function requestRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('request must be an object');
  return value as Record<string, unknown>;
}

function errorResponse(id: string | number | null, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

export async function handleMessage(value: unknown): Promise<JsonRpcResponse | null> {
  let request: Record<string, unknown>;
  try {
    request = requestRecord(value);
  } catch (error) {
    return errorResponse(null, -32600, error instanceof Error ? error.message : 'Invalid Request');
  }
  const id = requestId(request.id);
  const notification = !Object.hasOwn(request, 'id');
  if (request.jsonrpc !== '2.0' || typeof request.method !== 'string') {
    return notification ? null : errorResponse(id, -32600, 'Invalid Request');
  }
  const method = request.method;
  if (method === 'notifications/initialized' || notification) return null;
  if (method === 'initialize') {
    return {
      jsonrpc: '2.0', id,
      result: {
        protocolVersion: '2024-11-05', capabilities: { tools: {} },
        serverInfo: { name: 'pxs-gen', version: SERVER_VERSION },
      },
    };
  }
  if (method === 'ping') return { jsonrpc: '2.0', id, result: {} };
  if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  if (method === 'tools/call') {
    let params: Record<string, unknown>;
    try {
      params = requestRecord(request.params);
    } catch {
      return errorResponse(id, -32602, 'tools/call params must be an object');
    }
    const name = params.name;
    if (typeof name !== 'string') return errorResponse(id, -32602, 'tools/call requires a tool name');
    if (!TOOLS.some((tool) => tool.name === name)) return errorResponse(id, -32602, `Unknown tool: ${name}`);
    try {
      const result = await callTool(name, params.arguments ?? {});
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: toolText(result) }] } };
    } catch (error) {
      return {
        jsonrpc: '2.0', id,
        result: { isError: true, content: [{ type: 'text', text: toolText(toolFailure(error)) }] },
      };
    }
  }
  return errorResponse(id, -32601, 'Method not found');
}

export function startServer(input: Readable = process.stdin, output: Writable = process.stdout): { close(): void } {
  const lines = createInterface({ input, crlfDelay: Infinity });
  const write = (response: JsonRpcResponse): void => {
    output.write(`${JSON.stringify(response)}\n`);
  };
  void (async () => {
    for await (const line of lines) {
      let value: unknown;
      try {
        value = JSON.parse(line) as unknown;
      } catch {
        write(errorResponse(null, -32700, 'Parse error'));
        continue;
      }
      const response = await handleMessage(value);
      if (response !== null) write(response);
    }
  })();
  return { close: () => lines.close() };
}
