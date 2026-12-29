import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { copyFileSync, linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ACTION_CATEGORY_SPECS,
  DICTIONARIES,
  HUB_SKILLS,
  SHARED_LUT_STRIPS,
  STARTER_DIRECTION_GROUPS,
  STARTER_TEMPLATE_SPECS,
  VFX_FILTER_KEYS,
  buildCapabilityGating,
  buildStarterPrompt,
  listWeaponOptions,
  resolveAtelierDrawerMode,
  shouldAutoCollapseAppearance,
  vfxMatchesFilter,
} from '../src/ui/index.ts';
import {
  MAX_ZOOM,
  OUTLINE_PRESETS,
  PLAYBACK_SPEEDS,
  buildTweakDeltaJson,
  buildVfxBindJson,
  clampZoom,
  computeInspectOverlayLayout,
  computeInspectPoints,
  resolveOutlineHex,
  type RigBundle,
  type VfxBank,
} from '../src/ui/player.ts';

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
const BUILTIN_RIG_IDS = [
  'chibi_32_iso8',
  'cozy_48_iso8',
  'cozy_48_pilot',
  'heroic_128_pilot',
  'heroic_256_pilot',
  'quad_pet_64_shiba',
  'side_chibi_64_mvp',
  'studio_64_iso8',
  'studio_64_pilot',
];

interface RpcError {
  code: number;
  message: string;
}

interface RpcResponse {
  jsonrpc?: string;
  id?: number | string | null;
  result?: unknown;
  error?: RpcError;
}

interface ServerClient {
  request: (method: string, params?: unknown) => Promise<RpcResponse>;
  notify: (method: string, params?: unknown) => void;
  close: () => Promise<void>;
}

interface ToolCallResult {
  isError?: boolean;
  content: Array<{ type: string; text?: string }>;
  structuredContent?: Record<string, unknown>;
}

interface Csp {
  connectDomains: string[];
  resourceDomains: string[];
}

interface ResourceReadResult {
  contents: Array<{
    uri: string;
    mimeType: string;
    text: string;
    _meta: { ui: { csp: Csp } };
  }>;
}

function startServer(cwd: string): ServerClient {
  const child = spawn(process.execPath, [BUNDLE_PATH], { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
  let buffer = '';
  let stderr = '';
  let nextId = 1;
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
        const message = JSON.parse(line) as RpcResponse;
        if (typeof message.id === 'number' && pending.has(message.id)) {
          const entry = pending.get(message.id)!;
          pending.delete(message.id);
          entry.resolve(message);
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
    // The package tsconfig targets ES2023, whose lib lacks Promise.withResolvers.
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

  async function close(): Promise<void> {
    child.stdin.end();
    if (child.exitCode === null) {
      child.kill();
      await new Promise<void>((resolvePromise) => child.once('exit', () => resolvePromise()));
    }
  }

  return { request, notify, close };
}

function resultOf<T>(response: RpcResponse): T {
  assert.equal(response.error, undefined, `unexpected JSON-RPC error: ${JSON.stringify(response.error)}`);
  assert.notEqual(response.result, undefined, 'expected a result payload');
  return response.result as T;
}

async function initializeClient(client: ServerClient): Promise<void> {
  resultOf(
    await client.request('initialize', {
      protocolVersion: '2025-11-25',
      capabilities: {
        extensions: {
          'io.modelcontextprotocol/ui': { mimeTypes: [UI_MIME] },
          'com.google.antigravity/ui': { entrypoints: ['aux_pane', 'global', 'file'] },
        },
      },
      clientInfo: { name: 'antigravity-app', version: '2.34.0' },
    }),
  );
  client.notify('notifications/initialized', {});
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

function structuredOf(result: ToolCallResult): Record<string, unknown> {
  assert.ok(result.structuredContent && typeof result.structuredContent === 'object');
  return result.structuredContent;
}

function workspaceRigsOf(result: ToolCallResult): Array<Record<string, unknown>> {
  const rigs = structuredOf(result).workspaceRigs;
  assert.ok(Array.isArray(rigs), 'expected workspaceRigs array');
  const out: Array<Record<string, unknown>> = [];
  for (const rig of rigs) {
    if (rig && typeof rig === 'object' && !Array.isArray(rig)) out.push(rig as Record<string, unknown>);
  }
  return out;
}

test('pxs_open_studio scans workspace rigs for { path } and { dir } and rejects invalid paths', async () => {
  const client = startServer(REPO_ROOT);
  try {
    await initializeClient(client);

    const samplePath = 'packages/pipeline/rigs/side_chibi_64_mvp/rig.json';
    const focused = await callTool(client, 'pxs_open_studio', { path: samplePath });
    assert.equal(focused.isError, undefined);
    assert.ok(Buffer.byteLength(textOf(focused), 'utf8') < MAX_TEXT_BYTES);
    const focusedStructured = structuredOf(focused);
    assert.equal(focusedStructured.resourceUri, STUDIO_URI);
    assert.deepEqual(focusedStructured.entrypoints, ['aux_pane', 'global']);
    assert.equal(focusedStructured.path, samplePath);
    const builtin = focusedStructured.builtinRigs;
    assert.ok(Array.isArray(builtin));
    const builtinIds = builtin.map((rig) => (rig && typeof rig === 'object' && !Array.isArray(rig) && 'id' in rig && typeof rig.id === 'string' ? rig.id : null));
    assert.deepEqual(builtinIds.sort(), BUILTIN_RIG_IDS);
    const defaultRig = builtin.find((rig) => rig && typeof rig === 'object' && !Array.isArray(rig) && 'id' in rig && rig.id === 'side_chibi_64_mvp');
    assert.ok(defaultRig && typeof defaultRig === 'object' && !Array.isArray(defaultRig) && 'default' in defaultRig);
    assert.equal(defaultRig.default, true);
    const focusedRigs = workspaceRigsOf(focused);
    const defaultPrefixes = ['.pxs-gen/', 'public/rigs/', 'packages/pipeline/rigs/'];
    assert.ok(focusedRigs.every((rig) =>
      typeof rig.path === 'string' && defaultPrefixes.some((prefix) => (rig.path as string).startsWith(prefix))));
    const focusedBuiltinDirRigs = focusedRigs.filter((rig) =>
      typeof rig.path === 'string' && rig.path.startsWith('packages/pipeline/rigs/'));
    assert.equal(focusedBuiltinDirRigs.length, 9);
    assert.equal(focusedRigs[0]?.path, samplePath);
    assert.equal(focusedRigs[0]?.id, 'side_chibi_64_mvp');
    assert.ok(focusedBuiltinDirRigs.every((rig) => typeof rig.path === 'string' && rig.path.endsWith('/rig.json')));
    assert.deepEqual(focusedBuiltinDirRigs.map((rig) => rig.id).sort(), BUILTIN_RIG_IDS);
    const focusedRig = focusedStructured.focus;
    assert.ok(focusedRig && typeof focusedRig === 'object' && !Array.isArray(focusedRig));
    assert.equal('path' in focusedRig ? focusedRig.path : undefined, samplePath);
    assert.match(textOf(focused), /PXS_WORKSPACE_ROOT/);
    assert.match(textOf(focused), /MCP roots/);

    const scanned = await callTool(client, 'pxs_open_studio', { dir: 'packages/pipeline/rigs' });
    assert.equal(scanned.isError, undefined);
    assert.ok(Buffer.byteLength(textOf(scanned), 'utf8') < MAX_TEXT_BYTES);
    assert.equal(structuredOf(scanned).dir, 'packages/pipeline/rigs');
    const scannedRigs = workspaceRigsOf(scanned);
    assert.deepEqual(scannedRigs.map((rig) => rig.id).sort(), BUILTIN_RIG_IDS);
    assert.ok(scannedRigs.every((rig) => typeof rig.path === 'string' && rig.path.endsWith('/rig.json')));

    const both = await callTool(client, 'pxs_open_studio', { path: samplePath, dir: 'packages/pipeline/rigs' });
    assert.equal(both.isError, undefined);
    assert.equal(workspaceRigsOf(both).length, 9);

    const listDefault = await callTool(client, 'pxs_list_rigs', {});
    assert.equal(listDefault.isError, undefined);
    const listDefaultBuiltin = structuredOf(listDefault).builtinRigs;
    assert.ok(Array.isArray(listDefaultBuiltin));
    assert.equal(listDefaultBuiltin.length, 9);
    assert.equal(structuredOf(listDefault).dir, undefined);
    const defaultScanned = workspaceRigsOf(listDefault);
    assert.ok(defaultScanned.every((rig) =>
      typeof rig.path === 'string' && defaultPrefixes.some((prefix) => (rig.path as string).startsWith(prefix))));
    const defaultBuiltinDirRigs = defaultScanned.filter((rig) =>
      typeof rig.path === 'string' && rig.path.startsWith('packages/pipeline/rigs/'));
    assert.equal(defaultBuiltinDirRigs.length, 9);
    assert.ok(defaultBuiltinDirRigs.every((rig) => typeof rig.path === 'string' && rig.path.endsWith('/rig.json')));
    assert.deepEqual(defaultBuiltinDirRigs.map((rig) => rig.id).sort(), BUILTIN_RIG_IDS);
    assert.match(textOf(listDefault), /auto-scanned from \.pxs-gen, public\/rigs, packages\/pipeline\/rigs/);
    assert.match(textOf(listDefault), /PXS_WORKSPACE_ROOT/);
    assert.match(textOf(listDefault), /MCP roots/);

    const listDir = await callTool(client, 'pxs_list_rigs', { dir: 'packages/pipeline/rigs' });
    assert.equal(listDir.isError, undefined);
    assert.equal(workspaceRigsOf(listDir).length, 9);
    assert.deepEqual(structuredOf(listDir).dir, 'packages/pipeline/rigs');

    const traversalPath = await callTool(client, 'pxs_open_studio', { path: '../outside.json' });
    assert.equal(traversalPath.isError, true);
    assert.match(textOf(traversalPath), /OUT_OF_BOUNDS/);

    const traversalDir = await callTool(client, 'pxs_open_studio', { dir: '../outside' });
    assert.equal(traversalDir.isError, true);
    assert.match(textOf(traversalDir), /OUT_OF_BOUNDS/);

    const missingPath = await callTool(client, 'pxs_open_studio', { path: 'missing.pxsrig' });
    assert.equal(missingPath.isError, true);
    assert.match(textOf(missingPath), /NOT_FOUND/);

    const fileAsDir = await callTool(client, 'pxs_open_studio', { dir: samplePath });
    assert.equal(fileAsDir.isError, true);
    assert.match(textOf(fileAsDir), /INVALID_INPUT/);

    const emptyPath = await callTool(client, 'pxs_open_studio', { path: '' });
    assert.equal(emptyPath.isError, true);
    assert.match(textOf(emptyPath), /INVALID_INPUT/);

    const unknownArg = await callTool(client, 'pxs_open_studio', { rigId: 'side_chibi_64_mvp' });
    assert.equal(unknownArg.isError, true);
    assert.match(textOf(unknownArg), /INVALID_INPUT/);

    const nonStringPath = await callTool(client, 'pxs_open_studio', { path: 123 });
    assert.equal(nonStringPath.isError, true);
    assert.match(textOf(nonStringPath), /INVALID_INPUT/);
    assert.match(textOf(nonStringPath), /path must be a string/);

    const nonStringDir = await callTool(client, 'pxs_open_studio', { dir: 123 });
    assert.equal(nonStringDir.isError, true);
    assert.match(textOf(nonStringDir), /INVALID_INPUT/);
    assert.match(textOf(nonStringDir), /dir must be a string/);

    const listNonStringDir = await callTool(client, 'pxs_list_rigs', { dir: ['packages/pipeline/rigs'] });
    assert.equal(listNonStringDir.isError, true);
    assert.match(textOf(listNonStringDir), /INVALID_INPUT/);
    assert.match(textOf(listNonStringDir), /dir must be a string/);
  } finally {
    await client.close();
  }
});

test('pxs_open_studio rejects invalid schema and skips unsafe or invalid files during scans', async () => {
  const workspace = mkdtempSync(join(tmpdir(), 'pxs-mcp-studio-ws-'));
  const outsideDir = mkdtempSync(join(tmpdir(), 'pxs-mcp-studio-outside-'));
  const client = startServer(workspace);
  try {
    copyFileSync(SAMPLE_RIG_PATH, join(workspace, 'hero.pxsrig'));
    copyFileSync(SAMPLE_RIG_PATH, join(workspace, 'nested.rig.json'));
    writeFileSync(join(workspace, 'bad-schema.json'), JSON.stringify({ schemaVersion: 'other/1', id: 'bad' }));
    writeFileSync(join(workspace, 'bad-json.json'), '{not-json');
    const outsideRig = join(outsideDir, 'outside.json');
    copyFileSync(SAMPLE_RIG_PATH, outsideRig);
    symlinkSync(outsideRig, join(workspace, 'escape.json'));
    await initializeClient(client);

    const badSchema = await callTool(client, 'pxs_open_studio', { path: 'bad-schema.json' });
    assert.equal(badSchema.isError, true);
    assert.match(textOf(badSchema), /INVALID_SCHEMA/);
    assert.match(textOf(badSchema), /pxs-rig-character\/1/);

    const badJson = await callTool(client, 'pxs_open_studio', { path: 'bad-json.json' });
    assert.equal(badJson.isError, true);
    assert.match(textOf(badJson), /INVALID_JSON/);

    const symlinkEscape = await callTool(client, 'pxs_open_studio', { path: 'escape.json' });
    assert.equal(symlinkEscape.isError, true);
    assert.match(textOf(symlinkEscape), /SYMLINK_ESCAPE/);

    const scan = await callTool(client, 'pxs_open_studio', { dir: '.' });
    assert.equal(scan.isError, undefined);
    const rigs = workspaceRigsOf(scan);
    assert.deepEqual(rigs.map((rig) => rig.path).sort(), ['hero.pxsrig', 'nested.rig.json']);
    assert.ok(rigs.every((rig) => rig.id === 'side_chibi_64_mvp'));
  } finally {
    await client.close();
    rmSync(workspace, { recursive: true, force: true });
    rmSync(outsideDir, { recursive: true, force: true });
  }
});

test('studio and list auto-scan default workspace directories when dir is omitted', async () => {
  const workspace = mkdtempSync(join(tmpdir(), 'pxs-mcp-studio-auto-'));
  const client = startServer(workspace);
  try {
    mkdirSync(join(workspace, '.pxs-gen'), { recursive: true });
    mkdirSync(join(workspace, 'public', 'rigs'), { recursive: true });
    mkdirSync(join(workspace, 'packages', 'pipeline', 'rigs', 'gamma'), { recursive: true });
    mkdirSync(join(workspace, 'custom'), { recursive: true });
    copyFileSync(SAMPLE_RIG_PATH, join(workspace, '.pxs-gen', 'alpha.pxsrig'));
    copyFileSync(SAMPLE_RIG_PATH, join(workspace, 'public', 'rigs', 'beta.rig.json'));
    copyFileSync(SAMPLE_RIG_PATH, join(workspace, 'packages', 'pipeline', 'rigs', 'gamma', 'rig.json'));
    copyFileSync(SAMPLE_RIG_PATH, join(workspace, 'custom', 'delta.pxsrig'));
    await initializeClient(client);

    const expectedDefault = [
      '.pxs-gen/alpha.pxsrig',
      'packages/pipeline/rigs/gamma/rig.json',
      'public/rigs/beta.rig.json',
    ];
    const listed = await callTool(client, 'pxs_list_rigs', {});
    assert.equal(listed.isError, undefined);
    assert.equal(structuredOf(listed).dir, undefined);
    assert.deepEqual(workspaceRigsOf(listed).map((rig) => rig.path), expectedDefault);

    const studio = await callTool(client, 'pxs_open_studio', {});
    assert.equal(studio.isError, undefined);
    assert.deepEqual(workspaceRigsOf(studio).map((rig) => rig.path), expectedDefault);
    assert.match(textOf(studio), /auto-scanned from \.pxs-gen, public\/rigs, packages\/pipeline\/rigs/);

    // Explicit dir scans include the .pxs-gen rigs directory while other dot dirs and node_modules stay skipped.
    const explicit = await callTool(client, 'pxs_list_rigs', { dir: '.' });
    assert.equal(explicit.isError, undefined);
    assert.deepEqual(
      workspaceRigsOf(explicit).map((rig) => rig.path).sort(),
      ['.pxs-gen/alpha.pxsrig', 'custom/delta.pxsrig', 'packages/pipeline/rigs/gamma/rig.json', 'public/rigs/beta.rig.json'],
    );

    const focused = await callTool(client, 'pxs_open_studio', { path: 'custom/delta.pxsrig' });
    assert.equal(focused.isError, undefined);
    const focusedPaths = workspaceRigsOf(focused).map((rig) => rig.path);
    assert.equal(focusedPaths[0], 'custom/delta.pxsrig');
    assert.equal(focusedPaths.length, 4);
  } finally {
    await client.close();
    rmSync(workspace, { recursive: true, force: true });
  }
});

test('pxs_view_rig_file keeps exact file-entrypoint metadata and returns concise file results', async () => {
  const client = startServer(REPO_ROOT);
  try {
    await initializeClient(client);
    const listed = resultOf<{ tools: Array<{ name: string; _meta: Record<string, unknown> }> }>(
      await client.request('tools/list', {}),
    );
    assert.deepEqual(
      listed.tools.map((tool) => tool.name).sort(),
      ['pxs_list_rigs', 'pxs_open_studio', 'pxs_preview_rig', 'pxs_read_rig', 'pxs_save_rig_overrides', 'pxs_view_rig_file'],
    );
    const listRigs = listed.tools.find((tool) => tool.name === 'pxs_list_rigs')!;
    assert.deepEqual(listRigs._meta, { ui: { visibility: ['app'] } });
    const saveOverrides = listed.tools.find((tool) => tool.name === 'pxs_save_rig_overrides')!;
    assert.deepEqual(saveOverrides._meta, { ui: { visibility: ['app'] } });
    const viewer = listed.tools.find((tool) => tool.name === 'pxs_view_rig_file')!;
    assert.deepEqual(viewer._meta, {
      ui: { resourceUri: FILE_VIEWER_URI },
      'com.google.antigravity/ui': {
        entrypoints: [{ type: 'file', title: 'PXS-Rig Viewer', extensions: ['.pxsrig'] }],
      },
    });
    assert.doesNotMatch(JSON.stringify(viewer._meta), /\.json"/);

    const file = { name: 'sample_hero.pxsrig', resourceUri: 'antigravity-file://uuid/sample_hero.pxsrig' };
    const result = await callTool(client, 'pxs_view_rig_file', { file });
    assert.equal(result.isError, undefined);
    assert.ok(Buffer.byteLength(textOf(result), 'utf8') < MAX_TEXT_BYTES);
    assert.match(textOf(result), /sample_hero\.pxsrig/);
    assert.match(textOf(result), /pxs-rig-character\/1/);
    const structured = structuredOf(result);
    assert.equal(structured.resourceUri, FILE_VIEWER_URI);
    assert.deepEqual(structured.file, file);

    const empty = await callTool(client, 'pxs_view_rig_file', {});
    assert.equal(empty.isError, undefined);
    assert.equal(structuredOf(empty).resourceUri, FILE_VIEWER_URI);
    assert.equal(structuredOf(empty).file, undefined);

    const badFile = await callTool(client, 'pxs_view_rig_file', { file: { name: 'only-name.pxsrig' } });
    assert.equal(badFile.isError, true);
    assert.match(textOf(badFile), /INVALID_INPUT/);

    const arrayFile = await callTool(client, 'pxs_view_rig_file', { file: [] });
    assert.equal(arrayFile.isError, true);
    assert.match(textOf(arrayFile), /INVALID_INPUT/);

    const stringFile = await callTool(client, 'pxs_view_rig_file', { file: 'sample_hero.pxsrig' });
    assert.equal(stringFile.isError, true);
    assert.match(textOf(stringFile), /INVALID_INPUT/);

    const nonStringFileFields = await callTool(client, 'pxs_view_rig_file', {
      file: { name: 123, resourceUri: 'antigravity-file://uuid/sample_hero.pxsrig' },
    });
    assert.equal(nonStringFileFields.isError, true);
    assert.match(textOf(nonStringFileFields), /INVALID_INPUT/);
  } finally {
    await client.close();
  }
});

test('studio.html and file-viewer.html resources are complete, self-contained, and under 250 KB', async () => {
  const client = startServer(REPO_ROOT);
  try {
    await initializeClient(client);
    const listed = resultOf<{
      resources: Array<{ uri: string; mimeType: string; description: string; _meta: { ui: { csp: Csp } } }>;
    }>(await client.request('resources/list', {}));
    for (const uri of [PREVIEW_CARD_URI, STUDIO_URI, FILE_VIEWER_URI]) {
      const resource = listed.resources.find((candidate) => candidate.uri === uri);
      assert.ok(resource, `resources/list must include ${uri}`);
      assert.equal(resource.mimeType, UI_MIME);
      assert.doesNotMatch(resource.description, /LUT/, 'resource description must not mention LUT');
      assert.deepEqual(resource._meta.ui.csp, { connectDomains: [], resourceDomains: [] });
    }

    const readHtml = async (uri: string): Promise<string> => {
      const read = resultOf<ResourceReadResult>(await client.request('resources/read', { uri }));
      assert.equal(read.contents.length, 1);
      const content = read.contents[0]!;
      assert.equal(content.uri, uri);
      assert.equal(content.mimeType, UI_MIME);
      assert.deepEqual(content._meta.ui.csp, { connectDomains: [], resourceDomains: [] });
      assert.equal(typeof content.text, 'string');
      assert.match(content.text, /<!DOCTYPE html>/i);
      const byteCap = uri === PREVIEW_CARD_URI ? MAX_PREVIEW_CARD_BYTES : MAX_UI_HTML_BYTES;
      assert.ok(Buffer.byteLength(content.text, 'utf8') < byteCap, `${uri} must be < ${Math.round(byteCap / 1024)} KB`);
      if (uri === PREVIEW_CARD_URI) {
        assert.ok(!content.text.includes('"vfx-bank/1"'), 'preview-card.html must exclude vfx-bank.json');
      }
      assert.doesNotMatch(content.text, /https?:\/\//i, `${uri} must not reference external URLs`);
      return content.text;
    };

    await readHtml(PREVIEW_CARD_URI);
    await readHtml(STUDIO_URI);
    await readHtml(FILE_VIEWER_URI);
  } finally {
    await client.close();
  }
});

test('workspace scans stop gracefully at file-count and total-byte budgets', async () => {
  const workspace = mkdtempSync(join(tmpdir(), 'pxs-mcp-cap-'));
  const bytesWorkspace = mkdtempSync(join(tmpdir(), 'pxs-mcp-bytes-'));
  const client = startServer(workspace);
  const bytesClient = startServer(bytesWorkspace);
  try {
    for (let i = 0; i < 201; i++) {
      writeFileSync(join(workspace, `a${String(i).padStart(3, '0')}.json`), '{not-json');
    }
    copyFileSync(SAMPLE_RIG_PATH, join(workspace, 'zzz.json'));
    const bigPath = join(bytesWorkspace, 'seed.json');
    writeFileSync(bigPath, '{' + ' '.repeat(1024 * 1024 - 1));
    for (let i = 0; i < 51; i++) {
      linkSync(bigPath, join(bytesWorkspace, `a${String(i).padStart(3, '0')}.json`));
    }
    copyFileSync(SAMPLE_RIG_PATH, join(bytesWorkspace, 'zzz.json'));
    await initializeClient(client);
    await initializeClient(bytesClient);

    const fileCapped = await callTool(client, 'pxs_list_rigs', { dir: '.' });
    assert.equal(fileCapped.isError, undefined);
    assert.deepEqual(workspaceRigsOf(fileCapped), [], 'scan must stop after 200 candidate files before zzz.json');

    const byteCapped = await callTool(bytesClient, 'pxs_list_rigs', { dir: '.' });
    assert.equal(byteCapped.isError, undefined);
    assert.deepEqual(workspaceRigsOf(byteCapped), [], 'scan must stop after 50 MiB parsed before zzz.json');
  } finally {
    await client.close();
    await bytesClient.close();
    rmSync(workspace, { recursive: true, force: true });
    rmSync(bytesWorkspace, { recursive: true, force: true });
  }
});

test('oversized non-rig json files are skipped without aborting the workspace scan', async () => {
  const workspace = mkdtempSync(join(tmpdir(), 'pxs-mcp-huge-'));
  const client = startServer(workspace);
  try {
    writeFileSync(join(workspace, 'a-huge.json'), Buffer.alloc(10 * 1024 * 1024 + 1, 0x7b));
    copyFileSync(SAMPLE_RIG_PATH, join(workspace, 'zzz.pxsrig'));
    await initializeClient(client);

    const listed = await callTool(client, 'pxs_list_rigs', { dir: '.' });
    assert.equal(listed.isError, undefined);
    assert.deepEqual(workspaceRigsOf(listed).map((rig) => rig.path), ['zzz.pxsrig']);
  } finally {
    await client.close();
    rmSync(workspace, { recursive: true, force: true });
  }
});

test('deep workspace rig paths and file URIs stay exact in structuredContent', async () => {
  const workspace = mkdtempSync(join(tmpdir(), 'pxs-mcp-deep-'));
  const client = startServer(workspace);
  try {
    const segment = 'd'.repeat(60);
    const deepDir = join(workspace, segment, segment, segment, segment);
    mkdirSync(deepDir, { recursive: true });
    copyFileSync(SAMPLE_RIG_PATH, join(deepDir, 'deep.pxsrig'));
    const deepRel = `${segment}/${segment}/${segment}/${segment}/deep.pxsrig`;
    assert.ok(deepRel.length > 200, 'fixture path must exceed the display path cap');
    await initializeClient(client);

    const listed = await callTool(client, 'pxs_list_rigs', { dir: '.' });
    assert.equal(listed.isError, undefined);
    assert.deepEqual(workspaceRigsOf(listed).map((rig) => rig.path), [deepRel]);

    const studio = await callTool(client, 'pxs_open_studio', { path: deepRel });
    assert.equal(studio.isError, undefined);
    const studioStructured = structuredOf(studio);
    assert.equal(studioStructured.path, deepRel);
    assert.equal((studioStructured.focus as Record<string, unknown>).path, deepRel);
    assert.equal(workspaceRigsOf(studio)[0]?.path, deepRel);

    const read = await callTool(client, 'pxs_read_rig', { path: deepRel });
    assert.equal(read.isError, undefined);
    assert.equal((structuredOf(read).source as Record<string, unknown>).path, deepRel);

    const deepUri = `antigravity-file://uuid/${'a'.repeat(600)}.pxsrig`;
    assert.ok(deepUri.length > 512, 'URI fixture must exceed the old 512-char cap');
    const viewed = await callTool(client, 'pxs_view_rig_file', { file: { name: 'deep.pxsrig', resourceUri: deepUri } });
    assert.equal(viewed.isError, undefined);
    assert.equal((structuredOf(viewed).file as Record<string, unknown>).resourceUri, deepUri);

    const controlPath = await callTool(client, 'pxs_read_rig', { path: `${segment}\n/evil.pxsrig` });
    assert.equal(controlPath.isError, true);
    assert.match(textOf(controlPath), /control characters/);
  } finally {
    await client.close();
    rmSync(workspace, { recursive: true, force: true });
  }
});

test('shared Wave 16 atelier foundation exports player, gating, i18n, and Hub metadata contracts', () => {
  assert.equal(MAX_ZOOM, 6);
  assert.equal(clampZoom(0), 1);
  assert.equal(clampZoom(4.4), 4);
  assert.equal(clampZoom(99), 6);
  assert.deepEqual(PLAYBACK_SPEEDS, [0.25, 0.5, 1, 1.5, 2]);
  assert.deepEqual(OUTLINE_PRESETS, ['auto', 'charcoal', 'umber', 'chalk']);
  assert.equal(resolveOutlineHex('none', 'darkroom'), null);
  assert.equal(resolveOutlineHex('auto', 'paper'), '#231a10');
  assert.equal(resolveOutlineHex('auto', 'darkroom'), '#090b10');
  assert.equal(resolveOutlineHex('chalk', 'darkroom'), '#f1efe9');

  assert.equal(shouldAutoCollapseAppearance(480, false), true);
  assert.equal(shouldAutoCollapseAppearance(760, true), true);
  assert.equal(shouldAutoCollapseAppearance(760, false), false);
  assert.equal(resolveAtelierDrawerMode(480), 'floating');
  assert.equal(resolveAtelierDrawerMode(760), 'docked');

  assert.deepEqual(Object.keys(DICTIONARIES['en-US']).sort(), Object.keys(DICTIONARIES['zh-CN']).sort());
  assert.equal(HUB_SKILLS.length, 4);
  assert.deepEqual(HUB_SKILLS.map((s) => s.id), ['pxs-create', 'pxs-action-create', 'pxs-character-export', 'pxs-use']);
  assert.equal(STARTER_TEMPLATE_SPECS.length, 9);
  assert.deepEqual(STARTER_DIRECTION_GROUPS.map((g) => g.id), ['side2', 'dir4', 'dir8']);
  assert.deepEqual(
    STARTER_DIRECTION_GROUPS.map((g) => STARTER_TEMPLATE_SPECS.filter((s) => s.dirGroup === g.id).length),
    [1, 4, 4],
  );
  assert.equal(ACTION_CATEGORY_SPECS.length, 14);
  assert.equal(SHARED_LUT_STRIPS.length, 4);
  assert.deepEqual(VFX_FILTER_KEYS, ['all', 'loop', 'once', 'combat', 'move']);
  assert.match(buildStarterPrompt(STARTER_TEMPLATE_SPECS[0]!, 'en-US'), /side_chibi_64/);

  const vfxBank = JSON.parse(readFileSync(join(REPO_ROOT, 'packages', 'pipeline', 'vfx', 'vfx-bank.json'), 'utf8')) as VfxBank;
  const vfxEntries = Object.entries(vfxBank.assets || {});
  assert.equal(vfxEntries.length, 19);
  assert.equal(vfxEntries.filter(([id, a]) => vfxMatchesFilter(id, a, 'all')).length, 19);
  assert.ok(vfxEntries.some(([id, a]) => vfxMatchesFilter(id, a, 'loop')));
  assert.ok(vfxEntries.some(([id, a]) => vfxMatchesFilter(id, a, 'once')));
  assert.ok(vfxEntries.some(([id, a]) => vfxMatchesFilter(id, a, 'combat')));
  assert.ok(vfxEntries.some(([id, a]) => vfxMatchesFilter(id, a, 'move')));

  const shiba = JSON.parse(readFileSync(join(REPO_ROOT, 'packages', 'pipeline', 'rigs', 'quad_pet_64_shiba', 'rig.json'), 'utf8')) as RigBundle;
  const shibaWeapons = listWeaponOptions(shiba, { locale: 'en-US' });
  assert.deepEqual(shibaWeapons.map((w) => w.id), ['mini_pack', 'spirit_bell']);
  assert.equal(buildCapabilityGating(shiba, { locale: 'en-US' }).weapon.count, 2);

  const heroic = JSON.parse(readFileSync(join(REPO_ROOT, 'packages', 'pipeline', 'rigs', 'heroic_128_pilot', 'rig.json'), 'utf8')) as RigBundle;
  const heroicHelm = buildCapabilityGating(heroic, { outfitName: 'paladin_helm_armor', locale: 'en-US' });
  assert.equal(heroicHelm.headgear.disabled, true);
  assert.equal(heroicHelm.headgear.reason, 'helm-over-gear');

  assert.deepEqual(buildTweakDeltaJson({ gearId: 'mini_pack', dx: 0, dy: 0, layer: null, outline: 'auto' }), { gear: 'mini_pack' });
  assert.deepEqual(
    buildTweakDeltaJson({ gearId: 'mini_pack', dx: 3, dy: -2, layer: 'front', outline: 'umber', hairLayers: { hair_back: false } }),
    { gear: 'mini_pack', dx: 3, dy: -2, layer: 'front', outline: 'umber', hiddenHairLayers: ['hair_back'] },
  );
  assert.deepEqual(buildVfxBindJson({ vfxId: 'vfx_slash_arc', socket: 'weapon_tip', layer: 'front', triggerFrame: 1, dx: 4, dy: -2 }), {
    vfxId: 'vfx_slash_arc',
    anchor: 'weapon_tip',
    layer: 'front',
    triggerFrame: 1,
    offset: { x: 4, y: -2 },
  });

  const pts = computeInspectPoints(shiba, { showWeapon: true, weaponId: 'mini_pack', gearTweaks: { mini_pack: { dx: 2, dy: -1 } } });
  const layout = computeInspectOverlayLayout(pts, { viewportW: 64, viewportH: 72, offsetY: 6, scale: 4, canvasW: 480, canvasH: 480 });
  assert.equal(layout.pixelGrid, true);
  const lowZoom = computeInspectOverlayLayout(pts, { viewportW: 64, viewportH: 72, offsetY: 6, scale: 3, canvasW: 480, canvasH: 480 });
  assert.equal(lowZoom.pixelGrid, false);
});
