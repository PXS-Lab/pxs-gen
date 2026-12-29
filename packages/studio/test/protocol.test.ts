import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadBuiltinVfxBank, resolveModularAssetsRoot } from '../src/rig-source.ts';
import { SERVER_VERSION } from '../src/version.ts';

const REPO_ROOT = resolve(fileURLToPath(new URL('../../../', import.meta.url)));
const BUNDLE_PATH = join(REPO_ROOT, 'scripts', 'pxs-mcp-studio.mjs');
const SAMPLE_RIG_PATH = join(REPO_ROOT, 'packages', 'pipeline', 'rigs', 'side_chibi_64_mvp', 'rig.json');
const PREVIEW_CARD_URI = 'ui://pxs-gen/preview-card.html';
const STUDIO_URI = 'ui://pxs-gen/studio.html';
const FILE_VIEWER_URI = 'ui://pxs-gen/file-viewer.html';
const UI_MIME = 'text/html;profile=mcp-app';
const MAX_PREVIEW_CARD_BYTES = 140 * 1024;
const MAX_UI_HTML_BYTES = 250 * 1024;
const MAX_TEXT_BYTES = 4 * 1024;

function assertNoPurpleHex(text: string, label: string): void {
  const hexes = text.match(/#[0-9a-fA-F]{6}(?![0-9a-fA-F])/g) || [];
  for (const hex of hexes) {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    let hue = 0;
    if (delta > 0) {
      if (max === r) hue = 60 * (((g - b) / delta) % 6);
      else if (max === g) hue = 60 * ((b - r) / delta + 2);
      else hue = 60 * ((r - g) / delta + 4);
    }
    if (hue < 0) hue += 360;
    const saturation = max === 0 ? 0 : delta / max;
    const isPurple = hue >= 255 && hue <= 315 && saturation > 0.25;
    assert.equal(isPurple, false, `${label} must not contain purple hex ${hex} (hue ${hue.toFixed(1)})`);
  }
}

interface RpcError {
  code: number;
  message: string;
}

interface RpcResponse {
  jsonrpc?: string;
  id?: number | string | null;
  result?: unknown;
  error?: RpcError;
  method?: string;
  params?: unknown;
}

interface ServerClient {
  request: (method: string, params?: unknown) => Promise<RpcResponse>;
  notify: (method: string, params?: unknown) => void;
  rawWrite: (message: Record<string, unknown>) => void;
  unexpectedMessages: RpcResponse[];
  close: () => Promise<void>;
}

interface StartServerOptions {
  env?: NodeJS.ProcessEnv;
  onServerRequest?: (message: { id: string | number; method: string; params?: unknown }) => { result?: unknown; error?: RpcError } | undefined;
}

interface InitializeResult {
  protocolVersion: string;
  serverInfo: { name: string; version: string };
  capabilities: {
    tools?: Record<string, unknown>;
    resources?: Record<string, unknown>;
    extensions?: Record<string, Record<string, unknown>>;
  };
}

interface ToolDescriptor {
  name: string;
  description: string;
  inputSchema: {
    type?: string;
    properties?: Record<string, { type?: string }>;
    additionalProperties?: boolean;
  };
  _meta: Record<string, unknown>;
}

interface TextContent {
  type: string;
  text?: string;
}

interface ToolCallResult {
  isError?: boolean;
  content: TextContent[];
  structuredContent?: Record<string, unknown>;
}

interface Csp {
  connectDomains: string[];
  resourceDomains: string[];
}

interface UiResourceEntry {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
  _meta: { ui: { csp: Csp } };
}

interface ResourceReadResult {
  contents: Array<{
    uri: string;
    mimeType: string;
    text: string;
    _meta: { ui: { csp: Csp } };
  }>;
}

function startServer(cwd: string, options: StartServerOptions = {}): ServerClient {
  const env = options.env ? { ...process.env, ...options.env } : process.env;
  const child = spawn(process.execPath, [BUNDLE_PATH], { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
  let buffer = '';
  let stderr = '';
  let nextId = 1;
  const unexpectedMessages: RpcResponse[] = [];
  const pending = new Map<number, { resolve: (value: RpcResponse) => void; reject: (error: Error) => void }>();

  child.stderr.on('data', (chunk) => {
    stderr += String(chunk);
  });

  child.stdout.on('data', (chunk) => {
    buffer += String(chunk);
    let newline = buffer.indexOf('\n');
    while (newline !== -1) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line.length > 0) {
        let message: RpcResponse;
        try {
          message = JSON.parse(line) as RpcResponse;
        } catch {
          throw new Error(`server wrote non-JSON line: ${line}\nstderr=${stderr}`);
        }
        if (typeof message.method === 'string' && (typeof message.id === 'string' || typeof message.id === 'number')) {
          const reply = options.onServerRequest?.({
            id: message.id,
            method: message.method,
            params: message.params,
          });
          if (reply !== undefined) {
            const payload = reply.error
              ? { jsonrpc: '2.0', id: message.id, error: reply.error }
              : { jsonrpc: '2.0', id: message.id, result: reply.result };
            child.stdin.write(`${JSON.stringify(payload)}\n`);
          }
        } else if (typeof message.id === 'number' && pending.has(message.id)) {
          const entry = pending.get(message.id)!;
          pending.delete(message.id);
          entry.resolve(message);
        } else {
          unexpectedMessages.push(message);
        }
      }
      newline = buffer.indexOf('\n');
    }
  });

  child.on('exit', () => {
    for (const entry of pending.values()) entry.reject(new Error(`server exited early; stderr=${stderr}`));
    pending.clear();
  });

  function request(method: string, params?: unknown): Promise<RpcResponse> {
    const id = nextId++;
    return new Promise<RpcResponse>((resolvePromise, rejectPromise) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        rejectPromise(new Error(`timeout waiting for ${method}; stderr=${stderr}`));
      }, 15000);
      pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolvePromise(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          rejectPromise(error);
        },
      });
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  }

  function notify(method: string, params?: unknown): void {
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);
  }

  function rawWrite(message: Record<string, unknown>): void {
    child.stdin.write(`${JSON.stringify(message)}\n`);
  }

  async function close(): Promise<void> {
    child.stdin.end();
    if (child.exitCode === null) {
      child.kill();
      await new Promise<void>((resolvePromise) => child.once('exit', () => resolvePromise()));
    }
  }

  return { request, notify, rawWrite, unexpectedMessages, close };
}

function resultOf<T>(response: RpcResponse): T {
  assert.equal(response.error, undefined, `unexpected JSON-RPC error: ${JSON.stringify(response.error)}`);
  assert.notEqual(response.result, undefined, 'expected a result payload');
  return response.result as T;
}

function structuredOf(result: ToolCallResult): Record<string, unknown> {
  assert.ok(result.structuredContent && typeof result.structuredContent === 'object');
  return result.structuredContent;
}

async function initializeClient(client: ServerClient, mode: 'ui' | 'cli'): Promise<InitializeResult> {
  const capabilities =
    mode === 'ui'
      ? {
          extensions: {
            'io.modelcontextprotocol/ui': { mimeTypes: [UI_MIME] },
            'com.google.antigravity/ui': { entrypoints: ['aux_pane', 'global', 'file'] },
          },
        }
      : {};
  const result = resultOf<InitializeResult>(
    await client.request('initialize', {
      protocolVersion: '2025-11-25',
      capabilities,
      clientInfo: { name: mode === 'ui' ? 'antigravity-app' : 'agy-cli', version: '2.34.0' },
    }),
  );
  client.notify('notifications/initialized', {});
  return result;
}

async function callTool(client: ServerClient, name: string, args?: unknown): Promise<ToolCallResult> {
  return resultOf<ToolCallResult>(await client.request('tools/call', { name, arguments: args ?? {} }));
}

function textOf(toolResult: ToolCallResult): string {
  assert.ok(Array.isArray(toolResult.content) && toolResult.content.length > 0, 'expected content blocks');
  assert.equal(toolResult.content[0].type, 'text');
  const text = toolResult.content[0].text;
  assert.equal(typeof text, 'string');
  return text as string;
}

test('bundle has only node: builtin imports and mcp_config.json declares the studio server', () => {
  const bundle = readFileSync(BUNDLE_PATH, 'utf8');
  const specifiers = new Set<string>();
  for (const line of bundle.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('import ') && !trimmed.startsWith('export ') && !trimmed.startsWith('const ') && !trimmed.startsWith('var ') && !trimmed.startsWith('let ')) continue;
    if (!/^\s*(?:import|export)\b/.test(line)) continue;
    const match = line.match(/\bfrom\s+["']([^"']+)["']/) || line.match(/^\s*import\s+["']([^"']+)["']/);
    if (match) specifiers.add(match[1]!);
  }
  const bare = [...specifiers].filter((specifier) => !specifier.startsWith('node:'));
  assert.deepEqual(bare, []);
  assert.ok(specifiers.size > 0, 'expected node: imports in the bundle');

  const config: unknown = JSON.parse(readFileSync(join(REPO_ROOT, 'mcp_config.json'), 'utf8'));
  assert.deepEqual(config, {
    mcpServers: {
      studio: {
        command: 'node',
        args: ['${PLUGIN_ROOT}/scripts/pxs-mcp-studio.mjs'],
        env: {
          PXS_PLUGIN_DATA: '${PLUGIN_DATA}',
        },
      },
    },
  });

  const hooksConfig: unknown = JSON.parse(readFileSync(join(REPO_ROOT, 'hooks.json'), 'utf8'));
  assert.deepEqual(hooksConfig, {
    'sync-workspace-roots': {
      SessionStart: [
        { type: 'command', command: 'node ./scripts/pxs-sync-workspaces.mjs', timeout: 5 },
      ],
      PreInvocation: [
        { type: 'command', command: 'node ./scripts/pxs-sync-workspaces.mjs', timeout: 5 },
      ],
    },
  });
});

test('committed MCP bundle matches a fresh build', () => {
  const result = spawnSync(process.execPath, [join(REPO_ROOT, 'scripts', 'build-studio.ts'), '--check'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, `build --check failed: ${result.stderr || result.stdout}`);
});

test('initialize negotiates UI capabilities for UI clients and stays compatible with non-UI CLI clients', async () => {
  const uiClient = startServer(REPO_ROOT);
  try {
    const result = await initializeClient(uiClient, 'ui');
    assert.equal(result.protocolVersion, '2025-11-25');
    assert.equal(result.serverInfo.name, 'pxs-mcp-studio');
    const rootPackage: unknown = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'));
    assert.ok(rootPackage !== null && typeof rootPackage === 'object' && 'version' in rootPackage);
    assert.equal(SERVER_VERSION, rootPackage.version);
    assert.equal(result.serverInfo.version, SERVER_VERSION);
    assert.equal(typeof result.capabilities.tools, 'object');
    assert.equal(typeof result.capabilities.resources, 'object');
    assert.deepEqual(result.capabilities.extensions?.['io.modelcontextprotocol/ui'], { mimeTypes: [UI_MIME] });
    assert.equal(result.capabilities.extensions?.['com.google.antigravity/ui'], undefined);
    assert.deepEqual(resultOf(await uiClient.request('ping')), {});
  } finally {
    await uiClient.close();
  }

  const cliClient = startServer(REPO_ROOT);
  try {
    const raw = await cliClient.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'agy-cli', version: '1.6.4' },
    });
    const result = resultOf<InitializeResult>(raw);
    assert.equal(result.protocolVersion, '2025-06-18');
    assert.equal(result.capabilities.extensions, undefined);
    assert.equal(typeof result.capabilities.tools, 'object');
    assert.deepEqual(resultOf(await cliClient.request('ping')), {});

    // Non-UI clients still get tools and plain-text content, without the heavy rig payload.
    const preview = await callTool(cliClient, 'pxs_preview_rig', { rigId: 'side_chibi_64_mvp' });
    assert.equal(preview.isError, undefined);
    assert.ok(Buffer.byteLength(textOf(preview), 'utf8') < MAX_TEXT_BYTES);
    const read = await callTool(cliClient, 'pxs_read_rig', { rigId: 'side_chibi_64_mvp' });
    assert.equal(read.isError, undefined);
    assert.ok(Buffer.byteLength(textOf(read), 'utf8') < MAX_TEXT_BYTES);
    assert.match(textOf(read), /side_chibi_64_mvp/);
    assert.match(textOf(read), /omitted for non-UI peers/);
    const readStructured = structuredOf(read);
    assert.equal(readStructured.rig, undefined, 'non-UI peers must not receive structuredContent.rig');
    assert.equal(readStructured.id, 'side_chibi_64_mvp');
    assert.equal(readStructured.schemaVersion, 'pxs-rig-character/1');

    const samplePath = 'packages/pipeline/rigs/side_chibi_64_mvp/rig.json';
    const studio = await callTool(cliClient, 'pxs_open_studio', { path: samplePath });
    assert.equal(studio.isError, undefined);
    assert.ok(Buffer.byteLength(textOf(studio), 'utf8') < MAX_TEXT_BYTES);
    const studioStructured = structuredOf(studio);
    assert.equal(studioStructured.rig, undefined, 'non-UI peers must not receive structuredContent.rig from pxs_open_studio');
    const focus = studioStructured.focus as Record<string, unknown> | undefined;
    assert.ok(focus && typeof focus === 'object');
    assert.equal(focus.path, samplePath);
  } finally {
    await cliClient.close();
  }
});

test('tools/list exposes the six tools with exact _meta contracts', async () => {
  const client = startServer(REPO_ROOT);
  try {
    await initializeClient(client, 'ui');
    const listed = resultOf<{ tools: ToolDescriptor[] }>(await client.request('tools/list', {}));
    const tools = listed.tools;
    assert.deepEqual(
      tools.map((tool) => tool.name).sort(),
      ['pxs_list_rigs', 'pxs_open_studio', 'pxs_preview_rig', 'pxs_read_rig', 'pxs_save_rig_overrides', 'pxs_view_rig_file'],
    );
    const byName = new Map(tools.map((tool) => [tool.name, tool]));

    const preview = byName.get('pxs_preview_rig')!;
    assert.deepEqual(preview._meta, { ui: { resourceUri: PREVIEW_CARD_URI } });
    assert.ok(!('com.google.antigravity/ui' in preview._meta));
    assert.equal(preview.inputSchema.type, 'object');
    assert.equal(preview.inputSchema.properties?.path?.type, 'string');
    assert.equal(preview.inputSchema.properties?.rigId?.type, 'string');
    assert.equal(preview.inputSchema.additionalProperties, false);

    const read = byName.get('pxs_read_rig')!;
    assert.deepEqual(read._meta, { ui: { visibility: ['app'] } });
    assert.match(read.description, /non-UI peers/i);

    const listRigs = byName.get('pxs_list_rigs')!;
    assert.deepEqual(listRigs._meta, { ui: { visibility: ['app'] } });
    assert.equal(listRigs.inputSchema.type, 'object');
    assert.equal(listRigs.inputSchema.properties?.dir?.type, 'string');
    assert.equal(listRigs.inputSchema.additionalProperties, false);

    const saveOverrides = byName.get('pxs_save_rig_overrides')!;
    assert.deepEqual(saveOverrides._meta, { ui: { visibility: ['app'] } });
    assert.equal(saveOverrides.inputSchema.type, 'object');
    assert.deepEqual(saveOverrides.inputSchema.properties?.target, { type: 'string', enum: ['rig', 'slots_file'] });
    assert.equal(saveOverrides.inputSchema.properties?.path?.type, 'string');
    assert.equal(saveOverrides.inputSchema.properties?.rigId?.type, 'string');
    assert.equal(saveOverrides.inputSchema.properties?.overrides?.type, 'object');
    assert.equal(saveOverrides.inputSchema.properties?.expectedSha256?.type, 'string');
    assert.deepEqual((saveOverrides.inputSchema as { required?: string[] }).required, ['target', 'path', 'overrides']);
    assert.equal(saveOverrides.inputSchema.additionalProperties, false);

    const studio = byName.get('pxs_open_studio')!;
    assert.deepEqual(studio._meta, {
      ui: { resourceUri: STUDIO_URI },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: 'PXS Studio' },
          { type: 'global', title: 'PXS Studio' },
        ],
      },
    });

    const viewer = byName.get('pxs_view_rig_file')!;
    assert.deepEqual(viewer._meta, {
      ui: { resourceUri: FILE_VIEWER_URI },
      'com.google.antigravity/ui': {
        entrypoints: [{ type: 'file', title: 'PXS-Rig Viewer', extensions: ['.pxsrig'] }],
      },
    });
    const viewerMeta = viewer._meta['com.google.antigravity/ui'];
    assert.ok(viewerMeta && typeof viewerMeta === 'object' && 'entrypoints' in viewerMeta);
    assert.doesNotMatch(JSON.stringify(viewerMeta), /\.json"/);
  } finally {
    await client.close();
  }
});

test('pxs_preview_rig and pxs_read_rig handle built-in and workspace happy paths with concise text', async () => {
  const client = startServer(REPO_ROOT);
  try {
    await initializeClient(client, 'ui');

    const defaultPreview = await callTool(client, 'pxs_preview_rig');
    assert.equal(defaultPreview.isError, undefined);
    const defaultText = textOf(defaultPreview);
    assert.ok(Buffer.byteLength(defaultText, 'utf8') < MAX_TEXT_BYTES);
    assert.match(defaultText, /side_chibi_64_mvp/);
    const previewStructured = structuredOf(defaultPreview);
    assert.equal(previewStructured.rigId, 'side_chibi_64_mvp');
    assert.equal(previewStructured.resourceUri, PREVIEW_CARD_URI);
    assert.deepEqual(previewStructured.source, {
      kind: 'builtin',
      id: 'side_chibi_64_mvp',
      label: 'Side Chibi 64',
    });
    assert.equal(previewStructured.rig, undefined, 'preview structuredContent must stay lightweight');
    assert.ok(Buffer.byteLength(JSON.stringify(previewStructured), 'utf8') < MAX_TEXT_BYTES);

    const demoPreview = await callTool(client, 'pxs_preview_rig', { rigId: 'cozy_48_pilot' });
    assert.equal(demoPreview.isError, undefined);
    assert.match(textOf(demoPreview), /cozy_48_pilot/);

    const samplePath = 'packages/pipeline/rigs/side_chibi_64_mvp/rig.json';
    const pathPreview = await callTool(client, 'pxs_preview_rig', { path: samplePath });
    assert.equal(pathPreview.isError, undefined);
    assert.deepEqual(structuredOf(pathPreview).source, {
      kind: 'path',
      id: 'side_chibi_64_mvp',
      path: samplePath,
    });
    assert.match(textOf(pathPreview), /side_chibi_64_mvp/);

    const readBuiltin = await callTool(client, 'pxs_read_rig', { rigId: 'side_chibi_64_mvp' });
    assert.equal(readBuiltin.isError, undefined);
    assert.ok(Buffer.byteLength(textOf(readBuiltin), 'utf8') < MAX_TEXT_BYTES);
    const readStructured = structuredOf(readBuiltin);
    const rig = readStructured.rig as {
      schemaVersion: string;
      id: string;
      actions: { idle: { strip: { codec: string; indices: string } } };
    };
    assert.equal(rig.schemaVersion, 'pxs-rig-character/1');
    assert.equal(rig.id, 'side_chibi_64_mvp');
    assert.equal(rig.actions.idle.strip.codec, 'rle-b64/1');
    assert.equal(typeof rig.actions.idle.strip.indices, 'string');
    assert.deepEqual(readStructured.source, { kind: 'builtin', id: 'side_chibi_64_mvp', label: 'Side Chibi 64' });
    assert.equal(readStructured.sha256, undefined, 'built-in rigs must omit sha256');

    const readPath = await callTool(client, 'pxs_read_rig', { path: samplePath });
    assert.equal(readPath.isError, undefined);
    const readPathStructured = structuredOf(readPath);
    assert.deepEqual(readPathStructured.source, { kind: 'path', id: 'side_chibi_64_mvp', path: samplePath });
    assert.match(String(readPathStructured.sha256), /^[0-9a-f]{64}$/, 'workspace path rigs must return sha256 hex digest');
  } finally {
    await client.close();
  }
});

test('pxs_save_rig_overrides enforces UI capability, rejects builtin:, persists overrides, and reports CONFLICT', async () => {
  const workspace = mkdtempSync(join(tmpdir(), 'pxs-mcp-save-'));
  const uiClient = startServer(workspace);
  const cliClient = startServer(workspace);
  try {
    copyFileSync(SAMPLE_RIG_PATH, join(workspace, 'hero.pxsrig'));
    await initializeClient(uiClient, 'ui');
    await initializeClient(cliClient, 'cli');

    const overrides = {
      schemaVersion: 'pxs-slot-overrides/1',
      slots: { headgear: { all: { offset: { x: 1, y: -2 } } } },
    };

    const nonUi = await callTool(cliClient, 'pxs_save_rig_overrides', {
      target: 'rig',
      path: 'hero.pxsrig',
      overrides,
    });
    assert.equal(nonUi.isError, true);
    assert.match(textOf(nonUi), /FORBIDDEN/);
    assert.match(textOf(nonUi), /io\.modelcontextprotocol\/ui/);

    const builtin = await callTool(uiClient, 'pxs_save_rig_overrides', {
      target: 'rig',
      path: 'builtin:side_chibi_64_mvp',
      overrides,
    });
    assert.equal(builtin.isError, true);
    assert.match(textOf(builtin), /INVALID_INPUT/);
    assert.match(textOf(builtin), /read-only/i);

    const read = await callTool(uiClient, 'pxs_read_rig', { path: 'hero.pxsrig' });
    const sha256 = String(structuredOf(read).sha256);
    assert.match(sha256, /^[0-9a-f]{64}$/);

    const conflict = await callTool(uiClient, 'pxs_save_rig_overrides', {
      target: 'rig',
      path: 'hero.pxsrig',
      overrides,
      expectedSha256: '0'.repeat(64),
    });
    assert.equal(conflict.isError, true);
    assert.equal((structuredOf(conflict).error as { code?: string; currentSha256?: string }).code, 'CONFLICT');
    assert.equal((structuredOf(conflict).error as { code?: string; currentSha256?: string }).currentSha256, sha256);

    const saved = await callTool(uiClient, 'pxs_save_rig_overrides', {
      target: 'rig',
      path: 'hero.pxsrig',
      overrides,
      expectedSha256: sha256,
    });
    assert.equal(saved.isError, undefined);
    const savedStructured = structuredOf(saved);
    assert.equal(savedStructured.ok, true);
    assert.equal(savedStructured.target, 'rig');
    assert.equal(savedStructured.path, 'hero.pxsrig');
    assert.match(String(savedStructured.sha256), /^[0-9a-f]{64}$/);
    assert.notEqual(savedStructured.sha256, sha256);
    assert.deepEqual(savedStructured.slotOverrides, overrides);

    const slotFileSaved = await callTool(uiClient, 'pxs_save_rig_overrides', {
      target: 'slots_file',
      path: 'slots.json',
      rigId: 'test_hero',
      overrides,
    });
    assert.equal(slotFileSaved.isError, undefined);
    assert.equal(structuredOf(slotFileSaved).target, 'slots_file');
    assert.equal(structuredOf(slotFileSaved).rigId, 'test_hero');
    const store = JSON.parse(readFileSync(join(workspace, 'slots.json'), 'utf8')) as { schemaVersion: string; rigs: Record<string, unknown> };
    assert.equal(store.schemaVersion, 'pxs-slot-overrides-store/1');
    assert.deepEqual(store.rigs.test_hero, overrides);
  } finally {
    await uiClient.close();
    await cliClient.close();
    rmSync(workspace, { recursive: true, force: true });
  }
});

test('pxs_read_rig accepts .pxsrig and .rig.json workspace files', async () => {
  const workspace = mkdtempSync(join(tmpdir(), 'pxs-mcp-ws-'));
  const client = startServer(workspace);
  try {
    copyFileSync(SAMPLE_RIG_PATH, join(workspace, 'hero.pxsrig'));
    copyFileSync(SAMPLE_RIG_PATH, join(workspace, 'hero.rig.json'));
    await initializeClient(client, 'ui');

    for (const name of ['hero.pxsrig', 'hero.rig.json']) {
      const result = await callTool(client, 'pxs_read_rig', { path: name });
      assert.equal(result.isError, undefined, `${name} should load`);
      const structured = structuredOf(result);
      assert.deepEqual(structured.source, { kind: 'path', id: 'side_chibi_64_mvp', path: name });
    }
  } finally {
    await client.close();
    rmSync(workspace, { recursive: true, force: true });
  }
});

test('symlinked workspace root accepts logical absolute paths for read and studio', async () => {
  const realWorkspace = mkdtempSync(join(tmpdir(), 'pxs-mcp-real-'));
  const linkParent = mkdtempSync(join(tmpdir(), 'pxs-mcp-link-'));
  const linkedWorkspace = join(linkParent, 'ws-link');
  symlinkSync(realWorkspace, linkedWorkspace);
  copyFileSync(SAMPLE_RIG_PATH, join(realWorkspace, 'hero.pxsrig'));
  const client = startServer(realWorkspace);
  try {
    await initializeClient(client, 'ui');
    const logicalRigPath = join(linkedWorkspace, 'hero.pxsrig');
    const read = await callTool(client, 'pxs_read_rig', { path: logicalRigPath });
    assert.equal(read.isError, undefined, `expected symlinked workspace root path to load: ${textOf(read)}`);
    assert.deepEqual(structuredOf(read).source, { kind: 'path', id: 'side_chibi_64_mvp', path: logicalRigPath });
    const studio = await callTool(client, 'pxs_open_studio', { path: logicalRigPath, dir: linkedWorkspace });
    assert.equal(studio.isError, undefined, `expected symlinked workspace root dir to scan: ${textOf(studio)}`);
    const studioStructured = structuredOf(studio);
    const scanned = (studioStructured.workspaceRigs as Array<Record<string, unknown>>).map((rig) => rig.path);
    assert.ok(scanned.includes('hero.pxsrig'), 'expected scanned workspace rig from symlinked dir');
    assert.equal((studioStructured.focus as Record<string, unknown>).path, logicalRigPath);
  } finally {
    await client.close();
    rmSync(realWorkspace, { recursive: true, force: true });
    rmSync(linkParent, { recursive: true, force: true });
  }
});

test('pxs_read_rig rejects invalid schema, traversal, symlink escape, oversize files, and bad inputs', async () => {
  const workspace = mkdtempSync(join(tmpdir(), 'pxs-mcp-ws-'));
  const outsideDir = mkdtempSync(join(tmpdir(), 'pxs-mcp-outside-'));
  const client = startServer(workspace);
  const repoClient = startServer(REPO_ROOT);
  try {
    writeFileSync(join(workspace, 'bad-schema.json'), JSON.stringify({ schemaVersion: 'other/1', id: 'bad' }));
    writeFileSync(join(workspace, 'bad-json.json'), '{not-json');
    writeFileSync(join(workspace, 'big.json'), Buffer.alloc(10 * 1024 * 1024 + 1, 0x20));
    const outsideRig = join(outsideDir, 'outside.json');
    copyFileSync(SAMPLE_RIG_PATH, outsideRig);
    symlinkSync(outsideRig, join(workspace, 'escape.json'));
    mkdirSync(join(workspace, 'sub'), { recursive: true });
    copyFileSync(SAMPLE_RIG_PATH, join(workspace, 'sub', 'valid.json'));

    await initializeClient(client, 'ui');
    await initializeClient(repoClient, 'ui');

    const badSchema = await callTool(client, 'pxs_read_rig', { path: 'bad-schema.json' });
    assert.equal(badSchema.isError, true);
    assert.match(textOf(badSchema), /INVALID_SCHEMA/);
    assert.match(textOf(badSchema), /pxs-rig-character\/1/);

    const badJson = await callTool(client, 'pxs_read_rig', { path: 'bad-json.json' });
    assert.equal(badJson.isError, true);
    assert.match(textOf(badJson), /INVALID_JSON/);

    const tooLarge = await callTool(client, 'pxs_read_rig', { path: 'big.json' });
    assert.equal(tooLarge.isError, true);
    assert.match(textOf(tooLarge), /TOO_LARGE/);
    assert.match(textOf(tooLarge), /10 MiB/);

    const symlinkEscape = await callTool(client, 'pxs_read_rig', { path: 'escape.json' });
    assert.equal(symlinkEscape.isError, true);
    assert.match(textOf(symlinkEscape), /SYMLINK_ESCAPE/);

    const traversal = await callTool(repoClient, 'pxs_read_rig', { path: '../../etc/passwd.json' });
    assert.equal(traversal.isError, true);
    assert.match(textOf(traversal), /OUT_OF_BOUNDS/);
    assert.match(textOf(traversal), /traversal/);

    const outside = await callTool(client, 'pxs_read_rig', { path: outsideRig });
    assert.equal(outside.isError, true);
    assert.match(textOf(outside), /OUT_OF_BOUNDS/);

    const previewTraversal = await callTool(repoClient, 'pxs_preview_rig', { path: '../outside.json' });
    assert.equal(previewTraversal.isError, true);
    assert.match(textOf(previewTraversal), /OUT_OF_BOUNDS/);

    const unknownRigId = await callTool(client, 'pxs_read_rig', { rigId: 'does_not_exist' });
    assert.equal(unknownRigId.isError, true);
    assert.match(textOf(unknownRigId), /NOT_FOUND/);

    const bothInputs = await callTool(client, 'pxs_read_rig', {
      path: 'sub/valid.json',
      rigId: 'side_chibi_64_mvp',
    });
    assert.equal(bothInputs.isError, true);
    assert.match(textOf(bothInputs), /INVALID_INPUT/);

    const unknownTool = await repoClient.request('tools/call', { name: 'pxs_missing', arguments: {} });
    assert.equal(unknownTool.error?.code, -32602);

    const nonStringPath = await callTool(repoClient, 'pxs_read_rig', { path: 42 });
    assert.equal(nonStringPath.isError, true);
    assert.match(textOf(nonStringPath), /INVALID_INPUT/);
    assert.match(textOf(nonStringPath), /path must be a string/);
    const nonStringRigId = await callTool(repoClient, 'pxs_preview_rig', { rigId: ['side_chibi_64_mvp'] });
    assert.equal(nonStringRigId.isError, true);
    assert.match(textOf(nonStringRigId), /INVALID_INPUT/);
    assert.match(textOf(nonStringRigId), /rigId must be a string/);

    // Sanity: the valid workspace file still loads.
    const valid = await callTool(client, 'pxs_read_rig', { path: 'sub/valid.json' });
    assert.equal(valid.isError, undefined);
    assert.deepEqual(structuredOf(valid).source, {
      kind: 'path',
      id: 'side_chibi_64_mvp',
      path: 'sub/valid.json',
    });
  } finally {
    await client.close();
    await repoClient.close();
    rmSync(workspace, { recursive: true, force: true });
    rmSync(outsideDir, { recursive: true, force: true });
  }
});

test('pxs_open_studio and pxs_view_rig_file return concise results and reject traversal', async () => {
  const client = startServer(REPO_ROOT);
  try {
    await initializeClient(client, 'ui');

    const studio = await callTool(client, 'pxs_open_studio');
    assert.equal(studio.isError, undefined);
    assert.ok(Buffer.byteLength(textOf(studio), 'utf8') < MAX_TEXT_BYTES);
    assert.equal(structuredOf(studio).resourceUri, STUDIO_URI);
    assert.deepEqual(structuredOf(studio).entrypoints, ['aux_pane', 'global']);

    const studioArgs = await callTool(client, 'pxs_open_studio', {
      path: 'packages/pipeline/rigs/side_chibi_64_mvp/rig.json',
      dir: 'packages/pipeline/rigs',
    });
    assert.equal(studioArgs.isError, undefined);
    assert.equal(structuredOf(studioArgs).dir, 'packages/pipeline/rigs');
    assert.ok(Buffer.byteLength(textOf(studioArgs), 'utf8') < MAX_TEXT_BYTES);

    const studioTraversal = await callTool(client, 'pxs_open_studio', { dir: '../outside' });
    assert.equal(studioTraversal.isError, true);
    assert.match(textOf(studioTraversal), /OUT_OF_BOUNDS/);

    const file = { name: 'sample_hero.pxsrig', resourceUri: 'antigravity-file://uuid/sample_hero.pxsrig' };
    const viewer = await callTool(client, 'pxs_view_rig_file', { file });
    assert.equal(viewer.isError, undefined);
    assert.ok(Buffer.byteLength(textOf(viewer), 'utf8') < MAX_TEXT_BYTES);
    assert.equal(structuredOf(viewer).resourceUri, FILE_VIEWER_URI);
    assert.deepEqual(structuredOf(viewer).file, file);

    const viewerEmpty = await callTool(client, 'pxs_view_rig_file', {});
    assert.equal(viewerEmpty.isError, undefined);
    assert.equal(structuredOf(viewerEmpty).resourceUri, FILE_VIEWER_URI);
  } finally {
    await client.close();
  }
});

test('resources/list and resources/read expose three self-contained UI resources with strict CSP', async () => {
  const client = startServer(REPO_ROOT);
  try {
    await initializeClient(client, 'ui');
    const listed = resultOf<{ resources: UiResourceEntry[] }>(await client.request('resources/list', {}));
    const resources = listed.resources;
    assert.deepEqual(
      resources.map((resource) => resource.uri).sort(),
      [FILE_VIEWER_URI, PREVIEW_CARD_URI, STUDIO_URI].sort(),
    );
    for (const resource of resources) {
      assert.equal(resource.mimeType, UI_MIME);
      assert.equal(typeof resource.name, 'string');
      assert.doesNotMatch(resource.description, /LUT/, 'resources/list description must not mention LUT');
      assert.deepEqual(resource._meta.ui.csp, { connectDomains: [], resourceDomains: [] });
    }

    for (const uri of [PREVIEW_CARD_URI, STUDIO_URI, FILE_VIEWER_URI]) {
      const read = resultOf<ResourceReadResult>(await client.request('resources/read', { uri }));
      assert.ok(Array.isArray(read.contents) && read.contents.length === 1);
      const content = read.contents[0]!;
      assert.equal(content.uri, uri);
      assert.equal(content.mimeType, UI_MIME);
      assert.deepEqual(content._meta.ui.csp, { connectDomains: [], resourceDomains: [] });
      assert.equal(typeof content.text, 'string');
      const html = content.text;
      assert.match(html, /<!DOCTYPE html>/i);
      const versionRegex = new RegExp(`version:\\s*${JSON.stringify(SERVER_VERSION).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
      assert.match(html, versionRegex, `${uri} must substitute the current package version`);
      assert.ok(!html.includes('__PXS_VERSION__'), `${uri} must not leave the version token`);
      const byteCap = uri === PREVIEW_CARD_URI ? MAX_PREVIEW_CARD_BYTES : MAX_UI_HTML_BYTES;
      assert.ok(Buffer.byteLength(html, 'utf8') < byteCap, `${uri} must be < ${Math.round(byteCap / 1024)} KB`);
      if (uri === PREVIEW_CARD_URI || uri === STUDIO_URI) {
        assert.ok(!html.includes('__PXS_VFX_BANK__'), `${uri} must not contain VFX bank placeholder`);
        assert.ok(!html.includes('"vfx-bank/1"'), `${uri} must exclude inline vfx-bank.json`);
      } else {
        assert.ok(html.includes('"vfx-bank/1"'), `${uri} must include vfx-bank.json`);
      }
      assert.doesNotMatch(html, /https?:\/\//i, `${uri} must not reference external URLs`);
      assertNoPurpleHex(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ''), `${uri} markup/CSS`);
    }

    const emptyWorkspace = mkdtempSync(join(tmpdir(), 'pxs-mcp-empty-'));
    const emptyCli = startServer(emptyWorkspace);
    try {
      await initializeClient(emptyCli, 'cli');
      const openEmpty = await callTool(emptyCli, 'pxs_open_studio', {});
      assert.equal(openEmpty.isError, undefined, 'pxs_open_studio must succeed in empty workspace');
      assert.ok(Buffer.byteLength(textOf(openEmpty), 'utf8') < MAX_TEXT_BYTES);
      const emptyStructured = structuredOf(openEmpty);
      assert.deepEqual(emptyStructured.workspaceRigs, []);
      assert.equal((emptyStructured.builtinRigs as unknown[]).length, 8);
    } finally {
      await emptyCli.close();
      rmSync(emptyWorkspace, { recursive: true, force: true });
    }

    const missing = await client.request('resources/read', { uri: 'ui://pxs-gen/missing.html' });
    assert.equal(missing.error?.code, -32002);
  } finally {
    await client.close();
  }
});

test('tool summaries and structured results bound rig-controlled identifiers and viewport echoes', async () => {
  const workspace = mkdtempSync(join(tmpdir(), 'pxs-mcp-bounds-'));
  const client = startServer(workspace);
  try {
    const longId = 'evil\n\t' + 'x'.repeat(500);
    const actions: Record<string, unknown> = {};
    for (let i = 0; i < 300; i++) {
      actions[`action\n${i}_${'a'.repeat(400)}`] = {};
    }
    const crafted = {
      schemaVersion: 'pxs-rig-character/1',
      id: longId,
      profile: 'p\n'.repeat(1000),
      viewport: { width: 123, height: 456, baseOffsetY: 7, extra: 'x'.repeat(5000) },
      actions,
    };
    writeFileSync(join(workspace, 'crafted.json'), JSON.stringify(crafted));
    await initializeClient(client, 'ui');

    const preview = await callTool(client, 'pxs_preview_rig', { path: 'crafted.json' });
    assert.equal(preview.isError, undefined);
    assert.ok(Buffer.byteLength(textOf(preview), 'utf8') < MAX_TEXT_BYTES);
    const structured = structuredOf(preview);
    const rigId = String(structured.rigId);
    assert.ok(rigId.length <= 80, `rigId must be bounded, got ${rigId.length}`);
    assert.doesNotMatch(rigId, /[\u0000-\u001f]/);
    const boundedActions = structured.actions as unknown[];
    assert.ok(Array.isArray(boundedActions));
    assert.equal(boundedActions.length, 24);
    assert.equal(structured.actionCount, 300);
    assert.ok(boundedActions.every((name) => typeof name === 'string' && name.length <= 48 && !/[\u0000-\u001f]/.test(name)));
    assert.deepEqual(structured.viewport, { width: 123, height: 456, baseOffsetY: 7 });
    assert.ok(Buffer.byteLength(JSON.stringify(structured), 'utf8') < MAX_TEXT_BYTES);

    const listed = await callTool(client, 'pxs_list_rigs', { dir: '.' });
    assert.equal(listed.isError, undefined);
    const rigs = structuredOf(listed).workspaceRigs as Array<Record<string, unknown>>;
    assert.equal(rigs.length, 1);
    assert.ok(String(rigs[0]!.id).length <= 80);
    assert.doesNotMatch(String(rigs[0]!.id), /[\u0000-\u001f]/);
    assert.ok(Buffer.byteLength(textOf(listed), 'utf8') < MAX_TEXT_BYTES);

    const cli = startServer(workspace);
    try {
      await initializeClient(cli, 'cli');
      const read = await callTool(cli, 'pxs_read_rig', { path: 'crafted.json' });
      assert.equal(read.isError, undefined);
      assert.ok(Buffer.byteLength(textOf(read), 'utf8') < MAX_TEXT_BYTES);
      assert.equal(structuredOf(read).rig, undefined);
      assert.ok(String(structuredOf(read).id).length <= 80);
      assert.doesNotMatch(String(structuredOf(read).id), /[\u0000-\u001f]/);
    } finally {
      await cli.close();
    }
  } finally {
    await client.close();
    rmSync(workspace, { recursive: true, force: true });
  }
});

test('MCP roots/list resolves workspace outside server cwd and enforces containment', async () => {
  const pluginDir = mkdtempSync(join(tmpdir(), 'pxs-mcp-plugin-'));
  const workspace = mkdtempSync(join(tmpdir(), 'pxs-mcp-root-ws-'));
  const outside = mkdtempSync(join(tmpdir(), 'pxs-mcp-root-out-'));
  let rootsRequests = 0;
  const client = startServer(pluginDir, {
    onServerRequest: (req) => {
      if (req.method === 'roots/list') {
        rootsRequests++;
        return {
          result: {
            roots: [{ uri: pathToFileURL(workspace).href, name: 'demo-ws' }],
          },
        };
      }
      return undefined;
    },
  });
  try {
    mkdirSync(join(workspace, '.pxs-gen', 'demo'), { recursive: true });
    copyFileSync(SAMPLE_RIG_PATH, join(workspace, '.pxs-gen', 'demo', 'rig.json'));
    const outsideRig = join(outside, 'outside.json');
    copyFileSync(SAMPLE_RIG_PATH, outsideRig);
    symlinkSync(outsideRig, join(workspace, '.pxs-gen', 'escape.json'));

    resultOf<InitializeResult>(
      await client.request('initialize', {
        protocolVersion: '2025-11-25',
        capabilities: {
          roots: { listChanged: true },
          extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: [UI_MIME] } },
        },
        clientInfo: { name: 'antigravity-app', version: '2.34.0' },
      }),
    );
    client.notify('notifications/initialized', {});

    const relRig = '.pxs-gen/demo/rig.json';
    const studio = await callTool(client, 'pxs_open_studio', {});
    assert.equal(studio.isError, undefined);
    assert.equal(rootsRequests, 1);
    const studioRigs = structuredOf(studio).workspaceRigs as Array<Record<string, unknown>>;
    assert.deepEqual(studioRigs.map((rig) => rig.path), [relRig]);

    const listed = await callTool(client, 'pxs_list_rigs', {});
    assert.equal(listed.isError, undefined);
    assert.deepEqual((structuredOf(listed).workspaceRigs as Array<Record<string, unknown>>).map((rig) => rig.path), [relRig]);

    const preview = await callTool(client, 'pxs_preview_rig', { path: relRig });
    assert.equal(preview.isError, undefined);
    assert.deepEqual(structuredOf(preview).source, { kind: 'path', id: 'side_chibi_64_mvp', path: relRig });

    const read = await callTool(client, 'pxs_read_rig', { path: relRig });
    assert.equal(read.isError, undefined);
    const sha256 = String(structuredOf(read).sha256);
    assert.match(sha256, /^[0-9a-f]{64}$/);

    const overrides = {
      schemaVersion: 'pxs-slot-overrides/1',
      slots: { headgear: { all: { offset: { x: 2, y: -1 } } } },
    };
    const saved = await callTool(client, 'pxs_save_rig_overrides', {
      target: 'rig',
      path: relRig,
      overrides,
      expectedSha256: sha256,
    });
    assert.equal(saved.isError, undefined);
    assert.equal(structuredOf(saved).path, relRig);
    const updatedDisk = JSON.parse(readFileSync(join(workspace, relRig), 'utf8')) as { slotOverrides?: unknown };
    assert.deepEqual(updatedDisk.slotOverrides, overrides);

    const outOfBounds = await callTool(client, 'pxs_read_rig', { path: outsideRig });
    assert.equal(outOfBounds.isError, true);
    assert.match(textOf(outOfBounds), /OUT_OF_BOUNDS/);

    const saveOutOfBounds = await callTool(client, 'pxs_save_rig_overrides', {
      target: 'rig',
      path: outsideRig,
      overrides,
    });
    assert.equal(saveOutOfBounds.isError, true);
    assert.match(textOf(saveOutOfBounds), /OUT_OF_BOUNDS/);

    const symlinkEscape = await callTool(client, 'pxs_read_rig', { path: '.pxs-gen/escape.json' });
    assert.equal(symlinkEscape.isError, true);
    assert.match(textOf(symlinkEscape), /SYMLINK_ESCAPE/);

    const saveSymlinkEscape = await callTool(client, 'pxs_save_rig_overrides', {
      target: 'rig',
      path: '.pxs-gen/escape.json',
      overrides,
    });
    assert.equal(saveSymlinkEscape.isError, true);
    assert.match(textOf(saveSymlinkEscape), /SYMLINK_ESCAPE/);

    // Late or unmatched JSON-RPC responses must be ignored without -32600 errors.
    client.rawWrite({ jsonrpc: '2.0', id: 'pxs-srv-999', result: { roots: [] } });
    assert.deepEqual(resultOf(await client.request('ping')), {});
    assert.deepEqual(client.unexpectedMessages, []);
  } finally {
    await client.close();
    rmSync(pluginDir, { recursive: true, force: true });
    rmSync(workspace, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test('notifications/roots/list_changed refreshes active workspace roots live', async () => {
  const pluginDir = mkdtempSync(join(tmpdir(), 'pxs-mcp-lc-plugin-'));
  const rootA = mkdtempSync(join(tmpdir(), 'pxs-mcp-lc-a-'));
  const rootB = mkdtempSync(join(tmpdir(), 'pxs-mcp-lc-b-'));
  let activeRoot = rootA;
  let rootsRequests = 0;
  const client = startServer(pluginDir, {
    onServerRequest: (req) => {
      if (req.method === 'roots/list') {
        rootsRequests++;
        return { result: { roots: [{ uri: pathToFileURL(activeRoot).href }] } };
      }
      return undefined;
    },
  });
  try {
    mkdirSync(join(rootA, '.pxs-gen', 'alpha'), { recursive: true });
    mkdirSync(join(rootB, '.pxs-gen', 'beta'), { recursive: true });
    copyFileSync(SAMPLE_RIG_PATH, join(rootA, '.pxs-gen', 'alpha', 'rig.json'));
    copyFileSync(SAMPLE_RIG_PATH, join(rootB, '.pxs-gen', 'beta', 'rig.json'));

    resultOf(
      await client.request('initialize', {
        protocolVersion: '2025-11-25',
        capabilities: { roots: { listChanged: true } },
        clientInfo: { name: 'test-host', version: '1.0.0' },
      }),
    );
    client.notify('notifications/initialized', {});

    const first = await callTool(client, 'pxs_list_rigs', {});
    assert.equal(first.isError, undefined);
    assert.deepEqual(
      (structuredOf(first).workspaceRigs as Array<Record<string, unknown>>).map((rig) => rig.path),
      ['.pxs-gen/alpha/rig.json'],
    );
    assert.equal(rootsRequests, 1);

    activeRoot = rootB;
    client.notify('notifications/roots/list_changed', {});

    const second = await callTool(client, 'pxs_list_rigs', {});
    assert.equal(second.isError, undefined);
    assert.deepEqual(
      (structuredOf(second).workspaceRigs as Array<Record<string, unknown>>).map((rig) => rig.path),
      ['.pxs-gen/beta/rig.json'],
    );
    assert.equal(rootsRequests, 2);

    const oldRead = await callTool(client, 'pxs_read_rig', { path: '.pxs-gen/alpha/rig.json' });
    assert.equal(oldRead.isError, true);
    assert.match(textOf(oldRead), /NOT_FOUND/);
  } finally {
    await client.close();
    rmSync(pluginDir, { recursive: true, force: true });
    rmSync(rootA, { recursive: true, force: true });
    rmSync(rootB, { recursive: true, force: true });
  }
});

test('multi-root roots/list scans, reads, and saves across roots with deduplication and containment', async () => {
  const pluginDir = mkdtempSync(join(tmpdir(), 'pxs-mcp-mr-plugin-'));
  const rootA = mkdtempSync(join(tmpdir(), 'pxs-mcp-mr-a-'));
  const rootB = mkdtempSync(join(tmpdir(), 'pxs-mcp-mr-b-'));
  const outside = mkdtempSync(join(tmpdir(), 'pxs-mcp-mr-out-'));
  const realRootB = realpathSync(rootB);
  const client = startServer(pluginDir, {
    onServerRequest: (req) => {
      if (req.method === 'roots/list') {
        return {
          result: {
            roots: [
              { uri: pathToFileURL(rootA).href },
              { uri: pathToFileURL(rootB).href },
              { uri: pathToFileURL(rootB).href },
            ],
          },
        };
      }
      return undefined;
    },
  });
  try {
    mkdirSync(join(rootA, '.pxs-gen', 'alpha'), { recursive: true });
    mkdirSync(join(rootB, '.pxs-gen', 'beta'), { recursive: true });
    copyFileSync(SAMPLE_RIG_PATH, join(rootA, '.pxs-gen', 'alpha', 'rig.json'));
    copyFileSync(SAMPLE_RIG_PATH, join(rootB, '.pxs-gen', 'beta', 'rig.json'));
    const outsideRig = join(outside, 'outside.json');
    copyFileSync(SAMPLE_RIG_PATH, outsideRig);

    resultOf(
      await client.request('initialize', {
        protocolVersion: '2025-11-25',
        capabilities: {
          roots: { listChanged: true },
          extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: [UI_MIME] } },
        },
        clientInfo: { name: 'antigravity-app', version: '2.34.0' },
      }),
    );
    client.notify('notifications/initialized', {});

    const expectedAlpha = '.pxs-gen/alpha/rig.json';
    const expectedBetaAbs = join(realRootB, '.pxs-gen', 'beta', 'rig.json');

    const listed = await callTool(client, 'pxs_list_rigs', {});
    assert.equal(listed.isError, undefined);
    const paths = (structuredOf(listed).workspaceRigs as Array<Record<string, unknown>>).map((rig) => rig.path);
    assert.deepEqual(paths.sort(), [expectedAlpha, expectedBetaAbs].sort());

    const readBetaAbs = await callTool(client, 'pxs_read_rig', { path: expectedBetaAbs });
    assert.equal(readBetaAbs.isError, undefined);
    const betaSha = String(structuredOf(readBetaAbs).sha256);
    assert.match(betaSha, /^[0-9a-f]{64}$/);

    const readBetaRel = await callTool(client, 'pxs_read_rig', { path: '.pxs-gen/beta/rig.json' });
    assert.equal(readBetaRel.isError, undefined);

    const overrides = {
      schemaVersion: 'pxs-slot-overrides/1',
      slots: { headgear: { all: { offset: { x: -1, y: 3 } } } },
    };
    const saveBeta = await callTool(client, 'pxs_save_rig_overrides', {
      target: 'rig',
      path: expectedBetaAbs,
      overrides,
      expectedSha256: betaSha,
    });
    assert.equal(saveBeta.isError, undefined);
    assert.equal(structuredOf(saveBeta).path, expectedBetaAbs);
    const diskBeta = JSON.parse(readFileSync(expectedBetaAbs, 'utf8')) as { slotOverrides?: unknown };
    assert.deepEqual(diskBeta.slotOverrides, overrides);

    const deniedOutside = await callTool(client, 'pxs_read_rig', { path: outsideRig });
    assert.equal(deniedOutside.isError, true);
    assert.match(textOf(deniedOutside), /OUT_OF_BOUNDS/);
  } finally {
    await client.close();
    rmSync(pluginDir, { recursive: true, force: true });
    rmSync(rootA, { recursive: true, force: true });
    rmSync(rootB, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test('PXS_WORKSPACE_ROOT and PXS_WORKSPACE_ROOTS act as fallbacks when peer does not advertise roots', async () => {
  const pluginDir = mkdtempSync(join(tmpdir(), 'pxs-mcp-env-plugin-'));
  const rootA = mkdtempSync(join(tmpdir(), 'pxs-mcp-env-a-'));
  const rootB = mkdtempSync(join(tmpdir(), 'pxs-mcp-env-b-'));
  mkdirSync(join(rootA, '.pxs-gen', 'alpha'), { recursive: true });
  mkdirSync(join(rootB, '.pxs-gen', 'beta'), { recursive: true });
  copyFileSync(SAMPLE_RIG_PATH, join(rootA, '.pxs-gen', 'alpha', 'rig.json'));
  copyFileSync(SAMPLE_RIG_PATH, join(rootB, '.pxs-gen', 'beta', 'rig.json'));

  const singleClient = startServer(pluginDir, { env: { PXS_WORKSPACE_ROOT: rootA, PXS_WORKSPACE_ROOTS: '' } });
  const multiClient = startServer(pluginDir, {
    env: { PXS_WORKSPACE_ROOTS: `${rootA}${delimiter}${rootB}`, PXS_WORKSPACE_ROOT: '' },
  });
  try {
    await initializeClient(singleClient, 'cli');
    const singleListed = await callTool(singleClient, 'pxs_list_rigs', {});
    assert.equal(singleListed.isError, undefined);
    assert.deepEqual(
      (structuredOf(singleListed).workspaceRigs as Array<Record<string, unknown>>).map((rig) => rig.path),
      ['.pxs-gen/alpha/rig.json'],
    );

    await initializeClient(multiClient, 'cli');
    const multiListed = await callTool(multiClient, 'pxs_list_rigs', {});
    assert.equal(multiListed.isError, undefined);
    const expected = ['.pxs-gen/alpha/rig.json', join(realpathSync(rootB), '.pxs-gen', 'beta', 'rig.json')].sort();
    assert.deepEqual(
      (structuredOf(multiListed).workspaceRigs as Array<Record<string, unknown>>).map((rig) => rig.path).sort(),
      expected,
    );
  } finally {
    await singleClient.close();
    await multiClient.close();
    rmSync(pluginDir, { recursive: true, force: true });
    rmSync(rootA, { recursive: true, force: true });
    rmSync(rootB, { recursive: true, force: true });
  }
});

test('roots/list empty result, error, or timeout fall back cleanly to process.cwd()', async () => {
  const cwdWorkspace = mkdtempSync(join(tmpdir(), 'pxs-mcp-fb-cwd-'));
  mkdirSync(join(cwdWorkspace, '.pxs-gen', 'local'), { recursive: true });
  copyFileSync(SAMPLE_RIG_PATH, join(cwdWorkspace, '.pxs-gen', 'local', 'rig.json'));

  const emptyClient = startServer(cwdWorkspace, {
    onServerRequest: (req) => (req.method === 'roots/list' ? { result: { roots: [] } } : undefined),
  });
  const errorClient = startServer(cwdWorkspace, {
    onServerRequest: (req) => (req.method === 'roots/list' ? { error: { code: -32601, message: 'Method not found' } } : undefined),
  });
  const silentClient = startServer(cwdWorkspace, {
    onServerRequest: () => undefined,
  });

  try {
    for (const c of [emptyClient, errorClient, silentClient]) {
      resultOf(
        await c.request('initialize', {
          protocolVersion: '2025-11-25',
          capabilities: { roots: { listChanged: true } },
          clientInfo: { name: 'flaky-host', version: '1.0.0' },
        }),
      );
      c.notify('notifications/initialized', {});
      const listed = await callTool(c, 'pxs_list_rigs', {});
      assert.equal(listed.isError, undefined);
      assert.deepEqual(
        (structuredOf(listed).workspaceRigs as Array<Record<string, unknown>>).map((rig) => rig.path),
        ['.pxs-gen/local/rig.json'],
      );
    }
  } finally {
    await emptyClient.close();
    await errorClient.close();
    await silentClient.close();
    rmSync(cwdWorkspace, { recursive: true, force: true });
  }
});

test('pxs_read_rig loads vfx-bank/1 on demand for UI peers and omits payload for non-UI peers', async () => {
  const canonicalPath = join(REPO_ROOT, 'packages', 'pipeline', 'vfx', 'vfx-bank.json');
  const canonicalBank = JSON.parse(readFileSync(canonicalPath, 'utf8')) as Record<string, unknown>;
  const expectedAssetCount = Object.keys(canonicalBank.assets as Record<string, unknown>).length;
  assert.equal(expectedAssetCount, 19);

  const workspace = mkdtempSync(join(tmpdir(), 'pxs-mcp-vfx-'));
  const uiClient = startServer(workspace);
  const cliClient = startServer(workspace);
  try {
    await initializeClient(uiClient, 'ui');
    await initializeClient(cliClient, 'cli');

    // UI peer: includeVfxBank alone returns canonical 19-asset vfx-bank/1.
    const uiVfx = await callTool(uiClient, 'pxs_read_rig', { includeVfxBank: true });
    assert.equal(uiVfx.isError, undefined);
    assert.ok(Buffer.byteLength(textOf(uiVfx), 'utf8') < MAX_TEXT_BYTES);
    const uiStructured = structuredOf(uiVfx);
    assert.equal(uiStructured.schemaVersion, 'vfx-bank/1');
    assert.equal(uiStructured.assetCount, 19);
    assert.equal(typeof uiStructured.bytes, 'number');
    assert.deepEqual(uiStructured.vfxBank, canonicalBank);

    // Non-UI peer: summary metadata only, no vfxBank payload.
    const cliVfx = await callTool(cliClient, 'pxs_read_rig', { includeVfxBank: true });
    assert.equal(cliVfx.isError, undefined);
    assert.ok(Buffer.byteLength(textOf(cliVfx), 'utf8') < MAX_TEXT_BYTES);
    const cliStructured = structuredOf(cliVfx);
    assert.equal(cliStructured.schemaVersion, 'vfx-bank/1');
    assert.equal(cliStructured.assetCount, 19);
    assert.equal(cliStructured.vfxBank, undefined);
    assert.match(textOf(cliVfx), /omitted for non-UI peers/);

    // Combined rigId + includeVfxBank: UI peer gets both, non-UI peer gets neither.
    const uiBoth = await callTool(uiClient, 'pxs_read_rig', { rigId: 'side_chibi_64_mvp', includeVfxBank: true });
    assert.equal(uiBoth.isError, undefined);
    assert.equal((structuredOf(uiBoth).rig as Record<string, unknown>).schemaVersion, 'pxs-rig-character/1');
    assert.deepEqual(structuredOf(uiBoth).vfxBank, canonicalBank);

    const cliBoth = await callTool(cliClient, 'pxs_read_rig', { rigId: 'side_chibi_64_mvp', includeVfxBank: true });
    assert.equal(cliBoth.isError, undefined);
    assert.equal(structuredOf(cliBoth).rig, undefined);
    assert.equal(structuredOf(cliBoth).vfxBank, undefined);

    // Non-boolean includeVfxBank fails with INVALID_INPUT.
    const badFlag = await callTool(uiClient, 'pxs_read_rig', { includeVfxBank: 'yes' });
    assert.equal(badFlag.isError, true);
    assert.match(textOf(badFlag), /INVALID_INPUT/);
  } finally {
    await uiClient.close();
    await cliClient.close();
    rmSync(workspace, { recursive: true, force: true });
  }
});

test('modular 64x64 built-in rigs compile live, list separately from builtinRigs, and reject bad ids or saves', async () => {
  const workspace = mkdtempSync(join(tmpdir(), 'pxs-mcp-modular-'));
  const uiClient = startServer(workspace);
  const cliClient = startServer(workspace);
  try {
    await initializeClient(uiClient, 'ui');
    await initializeClient(cliClient, 'cli');

    // pxs_list_rigs and pxs_open_studio keep builtinRigs length 8 and add modularRigs (2).
    for (const toolName of ['pxs_list_rigs', 'pxs_open_studio'] as const) {
      const res = await callTool(uiClient, toolName, {});
      assert.equal(res.isError, undefined, `${toolName} should succeed`);
      assert.ok(Buffer.byteLength(textOf(res), 'utf8') < MAX_TEXT_BYTES);
      const data = structuredOf(res);
      assert.equal((data.builtinRigs as unknown[]).length, 8);
      const modularRigs = data.modularRigs as Array<Record<string, unknown>>;
      assert.ok(Array.isArray(modularRigs));
      assert.equal(modularRigs.length, 2);
      assert.deepEqual(
        modularRigs.map((r) => r.id),
        ['modular:base_female', 'modular:base_male'],
      );
      for (const entry of modularRigs) {
        assert.equal(entry.profile, 'side_chibi_64');
        assert.equal(entry.pipeline, 'modular-64');
        assert.equal(entry.actionCount, 13);
        assert.equal(typeof entry.paletteId, 'string');
        assert.equal(typeof entry.label, 'string');
      }
    }

    // rigId: 'modular:base_female' compiles live to valid pxs-rig-character/1 with 13 actions.
    const female = await callTool(uiClient, 'pxs_read_rig', { rigId: 'modular:base_female' });
    assert.equal(female.isError, undefined);
    const femaleData = structuredOf(female);
    assert.equal(femaleData.id, 'modular:base_female');
    assert.equal((femaleData.source as Record<string, unknown>).kind, 'builtin');
    const femaleRig = femaleData.rig as Record<string, unknown>;
    assert.equal(femaleRig.schemaVersion, 'pxs-rig-character/1');
    assert.equal(femaleRig.id, 'modular:base_female');
    assert.equal(femaleRig.profile, 'side_chibi_64');
    assert.equal(Object.keys(femaleRig.actions as Record<string, unknown>).length, 13);

    // path: 'builtin:modular:base_male' flows through parseBuiltinRigRef -> loadBuiltin.
    const male = await callTool(uiClient, 'pxs_read_rig', { path: 'builtin:modular:base_male' });
    assert.equal(male.isError, undefined);
    const maleRig = structuredOf(male).rig as Record<string, unknown>;
    assert.equal(maleRig.schemaVersion, 'pxs-rig-character/1');
    assert.equal(maleRig.id, 'modular:base_male');
    assert.equal(maleRig.profile, 'side_chibi_64');
    assert.equal(Object.keys(maleRig.actions as Record<string, unknown>).length, 13);

    // Non-UI peer omits full modular rig payload.
    const cliFemale = await callTool(cliClient, 'pxs_read_rig', { rigId: 'modular:base_female' });
    assert.equal(cliFemale.isError, undefined);
    assert.equal(structuredOf(cliFemale).rig, undefined);

    // Traversal, invalid, and unknown modular ids fail cleanly.
    const escape = await callTool(uiClient, 'pxs_read_rig', { rigId: 'modular:../escape' });
    assert.equal(escape.isError, true);
    assert.match(textOf(escape), /INVALID_INPUT/);

    const slashBuiltin = await callTool(uiClient, 'pxs_read_rig', { path: 'builtin:modular:a/b' });
    assert.equal(slashBuiltin.isError, true);
    assert.match(textOf(slashBuiltin), /INVALID_INPUT/);

    const unknown = await callTool(uiClient, 'pxs_read_rig', { rigId: 'modular:unknown_recipe' });
    assert.equal(unknown.isError, true);
    assert.match(textOf(unknown), /NOT_FOUND/);

    // pxs_save_rig_overrides rejects builtin:modular:base_female as read-only.
    const saveAttempt = await callTool(uiClient, 'pxs_save_rig_overrides', {
      target: 'rig',
      path: 'builtin:modular:base_female',
      overrides: { schemaVersion: 'pxs-slot-overrides/1', slots: {} },
    });
    assert.equal(saveAttempt.isError, true);
    assert.match(textOf(saveAttempt), /INVALID_INPUT/);
  } finally {
    await uiClient.close();
    await cliClient.close();
    rmSync(workspace, { recursive: true, force: true });
  }
});

test('resolveModularAssetsRoot and loadBuiltinVfxBank enforce realpath containment', () => {
  const fakePlugin = mkdtempSync(join(tmpdir(), 'pxs-plugin-contain-'));
  const outside = mkdtempSync(join(tmpdir(), 'pxs-plugin-outside-'));
  try {
    mkdirSync(join(fakePlugin, 'packages', 'pipeline', 'vfx'), { recursive: true });
    mkdirSync(join(outside, 'modular-assets'), { recursive: true });
    const outsideVfx = join(outside, 'vfx-bank.json');
    writeFileSync(outsideVfx, JSON.stringify({ schemaVersion: 'vfx-bank/1', assets: {} }));

    symlinkSync(join(outside, 'modular-assets'), join(fakePlugin, 'packages', 'pipeline', 'modular-assets'));
    symlinkSync(outsideVfx, join(fakePlugin, 'packages', 'pipeline', 'vfx', 'vfx-bank.json'));

    const modRes = resolveModularAssetsRoot(fakePlugin);
    assert.equal(modRes.ok, false);
    if (!modRes.ok) assert.equal(modRes.code, 'SYMLINK_ESCAPE');

    const vfxRes = loadBuiltinVfxBank(fakePlugin);
    assert.equal(vfxRes.ok, false);
    if (!vfxRes.ok) assert.equal(vfxRes.code, 'SYMLINK_ESCAPE');
  } finally {
    rmSync(fakePlugin, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test('pxs-sync-workspaces hook writes workspaces.json for MCP server fallback with debounce, symlink refusal, and root precedence', async () => {
  const hookScript = join(REPO_ROOT, 'scripts', 'pxs-sync-workspaces.mjs');
  const pluginDir = mkdtempSync(join(tmpdir(), 'pxs-hook-plugin-'));
  const pluginData = mkdtempSync(join(tmpdir(), 'pxs-hook-data-'));
  const workspace = mkdtempSync(join(tmpdir(), 'pxs-hook-ws-'));
  const envOverrideWs = mkdtempSync(join(tmpdir(), 'pxs-hook-env-'));
  const outside = mkdtempSync(join(tmpdir(), 'pxs-hook-outside-'));
  const runHook = (payload: Record<string, unknown>, env: Record<string, string>) => spawnSync(
    process.execPath,
    [hookScript],
    {
      input: JSON.stringify(payload),
      encoding: 'utf8',
      env: { ...process.env, ...env },
    },
  );
  try {
    mkdirSync(join(workspace, '.pxs-gen', 'silver_idol'), { recursive: true });
    copyFileSync(SAMPLE_RIG_PATH, join(workspace, '.pxs-gen', 'silver_idol', 'rig.json'));
    mkdirSync(join(envOverrideWs, '.pxs-gen', 'env_rig'), { recursive: true });
    copyFileSync(SAMPLE_RIG_PATH, join(envOverrideWs, '.pxs-gen', 'env_rig', 'rig.json'));
    const outsideRig = join(outside, 'outside.json');
    copyFileSync(SAMPLE_RIG_PATH, outsideRig);

    const startRes = runHook(
      { hookEventName: 'SessionStart', workspacePaths: [workspace, pluginDir] },
      { PLUGIN_DATA: pluginData, PLUGIN_ROOT: pluginDir },
    );
    assert.equal(startRes.status, 0, startRes.stderr);
    assert.equal(startRes.stdout.trim(), '{}');
    const wsJsonPath = join(pluginData, 'workspaces.json');
    const written = JSON.parse(readFileSync(wsJsonPath, 'utf8')) as { schemaVersion: string; roots: string[] };
    assert.equal(written.schemaVersion, 'pxs-workspaces/1');
    assert.deepEqual(written.roots, [realpathSync(workspace)]);

    // PreInvocation with invocationNum > 0 debounces without overwriting existing workspaces.json.
    const debounceRes = runHook(
      { hookEventName: 'PreInvocation', invocationNum: 1, workspacePaths: [envOverrideWs] },
      { PLUGIN_DATA: pluginData, PLUGIN_ROOT: pluginDir },
    );
    assert.equal(debounceRes.status, 0);
    assert.equal(debounceRes.stdout.trim(), '{}');
    const afterDebounce = JSON.parse(readFileSync(wsJsonPath, 'utf8')) as { roots: string[] };
    assert.deepEqual(afterDebounce.roots, [realpathSync(workspace)]);

    // MCP server picks up PXS_PLUGIN_DATA/workspaces.json when peer does not advertise roots.
    const client = startServer(pluginDir, {
      env: { PXS_PLUGIN_DATA: pluginData, PXS_WORKSPACE_ROOT: '', PXS_WORKSPACE_ROOTS: '' },
    });
    try {
      await initializeClient(client, 'ui');
      const studio = await callTool(client, 'pxs_open_studio', {});
      assert.equal(studio.isError, undefined);
      const studioPaths = (structuredOf(studio).workspaceRigs as Array<Record<string, unknown>>).map((r) => r.path);
      assert.deepEqual(studioPaths, ['.pxs-gen/silver_idol/rig.json']);

      const listed = await callTool(client, 'pxs_list_rigs', {});
      assert.equal(listed.isError, undefined);
      assert.deepEqual(
        (structuredOf(listed).workspaceRigs as Array<Record<string, unknown>>).map((r) => r.path),
        ['.pxs-gen/silver_idol/rig.json'],
      );

      const read = await callTool(client, 'pxs_read_rig', { path: '.pxs-gen/silver_idol/rig.json' });
      assert.equal(read.isError, undefined);
      assert.equal((structuredOf(read).source as Record<string, unknown>).path, '.pxs-gen/silver_idol/rig.json');

      const denied = await callTool(client, 'pxs_read_rig', { path: outsideRig });
      assert.equal(denied.isError, true);
      assert.match(textOf(denied), /OUT_OF_BOUNDS/);
    } finally {
      await client.close();
    }

    // PXS_WORKSPACE_ROOT overrides PXS_PLUGIN_DATA/workspaces.json.
    const envClient = startServer(pluginDir, {
      env: { PXS_PLUGIN_DATA: pluginData, PXS_WORKSPACE_ROOT: envOverrideWs, PXS_WORKSPACE_ROOTS: '' },
    });
    try {
      await initializeClient(envClient, 'cli');
      const listed = await callTool(envClient, 'pxs_list_rigs', {});
      assert.equal(listed.isError, undefined);
      assert.deepEqual(
        (structuredOf(listed).workspaceRigs as Array<Record<string, unknown>>).map((r) => r.path),
        ['.pxs-gen/env_rig/rig.json'],
      );
    } finally {
      await envClient.close();
    }

    // Symlink workspaces.json is refused safely by both hook and server.
    const symlinkData = mkdtempSync(join(tmpdir(), 'pxs-hook-sym-'));
    try {
      const target = join(outside, 'fake-workspaces.json');
      writeFileSync(target, JSON.stringify({ schemaVersion: 'pxs-workspaces/1', roots: [outside] }));
      symlinkSync(target, join(symlinkData, 'workspaces.json'));
      const symRes = runHook(
        { hookEventName: 'SessionStart', workspacePaths: [workspace] },
        { PLUGIN_DATA: symlinkData, PLUGIN_ROOT: pluginDir },
      );
      assert.equal(symRes.status, 0);
      assert.equal(symRes.stdout.trim(), '{}');
      assert.deepEqual(
        (JSON.parse(readFileSync(target, 'utf8')) as { roots: string[] }).roots,
        [outside],
      );

      const symClient = startServer(pluginDir, {
        env: { PXS_PLUGIN_DATA: symlinkData, PXS_WORKSPACE_ROOT: '', PXS_WORKSPACE_ROOTS: '' },
      });
      try {
        await initializeClient(symClient, 'cli');
        const deniedSym = await callTool(symClient, 'pxs_read_rig', { path: outsideRig });
        assert.equal(deniedSym.isError, true);
        assert.match(textOf(deniedSym), /OUT_OF_BOUNDS/);
      } finally {
        await symClient.close();
      }
    } finally {
      rmSync(symlinkData, { recursive: true, force: true });
    }
  } finally {
    rmSync(pluginDir, { recursive: true, force: true });
    rmSync(pluginData, { recursive: true, force: true });
    rmSync(workspace, { recursive: true, force: true });
    rmSync(envOverrideWs, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});
