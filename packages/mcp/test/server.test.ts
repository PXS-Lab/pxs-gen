import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { canonicalStringify, type V2Bundle } from '@pxs-gen/protocol';
import { CharacterWorkspace, readBuild } from '@pxs-gen/workspace';
import type { BuildOutputs, WorkspaceValidation } from '@pxs-gen/workspace';

import { handleMessage } from '../src/server.ts';
import { TOOLS, callTool } from '../src/tools.ts';
import { fixtureBundle, part, workspaceFiles } from '../../workspace/test/fixtures.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const SERVER_BIN = resolve(REPO_ROOT, 'packages/mcp/src/bin.ts');
const WAVE_EXTENSION = resolve(REPO_ROOT, 'packages/workspace/test/fixtures/export-wave.json');
const REMOVED_TOOLS = [
  'pxs_workspace_open', 'pxs_upsert_part', 'pxs_patch_part_region', 'pxs_patch_part_anchor', 'pxs_patch_clip',
  'pxs_import_png', 'pxs_export_aseprite', 'pxs_import_aseprite', 'pxs_bake_character', 'pxs_compose_motion',
  'pxs_set_tree', 'pxs_audit_craft', 'pxs_render_preview', 'pxs_simulate',
];

type ToolProperty = { type?: string; enum?: string[]; description?: string; additionalProperties?: boolean; properties?: Record<string, ToolProperty>; required?: string[] };

function overflowBundle(): V2Bundle {
  const bundle = fixtureBundle();
  return {
    ...bundle,
    palette: {
      ...bundle.palette,
      ramps: { ...bundle.palette.ramps, blade: ['#8899aa', '#aabbcc', '#ccddee'] },
      slotRamps: { ...bundle.palette.slotRamps, weapon: 'blade' },
    },
    parts: {
      ...bundle.parts,
      weapon: part('blade', 'weapon', Array.from({ length: 64 }, () => '1'.repeat(64)), [0, 0]),
    },
    equipment: { ...bundle.equipment, weapon: 'blade' },
  };
}

async function makeWorkspace(t: TestContext, bundle: V2Bundle = fixtureBundle()): Promise<string> {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-mcp-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  await CharacterWorkspace.create(root, workspaceFiles(bundle));
  return root;
}

function runCli(args: string[]): { status: number | null; stdout: string; stderr: string } {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, JSON.stringify(value));
}

function treeSnapshot(root: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const entry of readdirSync(root, { recursive: true, encoding: 'utf8' }).sort()) {
    const path = join(root, entry);
    result[entry] = statSync(path).isDirectory() ? '<dir>' : readFileSync(path, 'utf8');
  }
  return result;
}

async function call(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const response = await handleMessage({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
  assert.ok(response && !('error' in response), JSON.stringify(response));
  const result: unknown = (response as { result: unknown }).result;
  assert.ok(typeof result === 'object' && result !== null && !Array.isArray(result));
  return result as Record<string, unknown>;
}

async function toolResult(name: string, args: Record<string, unknown>): Promise<unknown> {
  const result = await call(name, args);
  assert.notEqual(result.isError, true, JSON.stringify(result));
  const content = result.content as Array<{ type: string; text: string }>;
  assert.equal(content.length, 1);
  assert.equal(content[0]!.type, 'text');
  const value: unknown = JSON.parse(content[0]!.text);
  assert.equal(content[0]!.text, canonicalStringify(value));
  return value;
}

async function toolError(name: string, args: Record<string, unknown>): Promise<{ code: string; message: string; details: unknown }> {
  const result = await call(name, args);
  assert.equal(result.isError, true, JSON.stringify(result));
  const content = result.content as Array<{ type: string; text: string }>;
  assert.equal(content.length, 1);
  const payload = JSON.parse(content[0]!.text) as { code: string; message: string; details: unknown };
  assert.equal(typeof payload.code, 'string');
  assert.equal(typeof payload.message, 'string');
  assert.ok(Object.hasOwn(payload, 'details'));
  return payload;
}

function propertiesOf(tool: (typeof TOOLS)[number]): Record<string, ToolProperty> {
  return tool.inputSchema.properties as unknown as Record<string, ToolProperty>;
}

test('initialize, ping, notifications and JSON-RPC errors follow the stdio contract', async () => {
  assert.deepEqual(await handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize' }), {
    jsonrpc: '2.0', id: 1, result: {
      protocolVersion: '2024-11-05', capabilities: { tools: {} },
      serverInfo: { name: 'pxs-gen', version: '0.0.0' },
    },
  });
  assert.deepEqual(await handleMessage({ jsonrpc: '2.0', id: 'p', method: 'ping' }), {
    jsonrpc: '2.0', id: 'p', result: {},
  });
  assert.equal(await handleMessage({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  assert.equal(await handleMessage({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 1 } }), null);
  assert.deepEqual(await handleMessage({ jsonrpc: '2.0', id: 2, method: 'missing' }), {
    jsonrpc: '2.0', id: 2, error: { code: -32601, message: 'Method not found' },
  });
  assert.deepEqual(await handleMessage({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'missing', arguments: {} } }), {
    jsonrpc: '2.0', id: 3, error: { code: -32602, message: 'Unknown tool: missing' },
  });
  for (const removed of REMOVED_TOOLS) {
    assert.deepEqual(await handleMessage({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: removed, arguments: {} } }), {
      jsonrpc: '2.0', id: 4, error: { code: -32602, message: `Unknown tool: ${removed}` },
    });
  }
});

test('tools/list exposes exactly the eight v2 tools in order with v2 schemas', async () => {
  const response = await handleMessage({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  assert.ok(response && !('error' in response));
  const tools = (response as { result: { tools: typeof TOOLS } }).result.tools;
  assert.equal(tools.length, 8);
  assert.deepEqual(tools.map((tool) => tool.name), [
    'pxs_init', 'pxs_validate', 'pxs_render', 'pxs_build', 'pxs_checkpoint', 'pxs_undo', 'pxs_preview', 'pxs_export',
  ]);
  assert.deepEqual(tools, TOOLS);
  for (const tool of tools) {
    assert.equal(tool.inputSchema.type, 'object');
    assert.equal(tool.inputSchema.properties.workspace.type, 'string');
    assert.equal(tool.inputSchema.required.includes('workspace'), true);
    assert.equal(tool.inputSchema.additionalProperties, false);
    assert.ok(tool.description.length > 0);
    assert.equal(REMOVED_TOOLS.includes(tool.name), false);
  }

  const [init, validate, render, build, checkpoint, undo, preview, exportTool] = tools;
  assert.deepEqual(Object.keys(propertiesOf(init)).sort(), ['template', 'workspace']);
  assert.deepEqual(init.inputSchema.required, ['workspace']);
  assert.equal(propertiesOf(init).template.type, 'string');

  assert.deepEqual(Object.keys(propertiesOf(validate)).sort(), ['strict', 'workspace']);
  assert.deepEqual(validate.inputSchema.required, ['workspace']);
  assert.equal(propertiesOf(validate).strict.type, 'boolean');
  assert.equal(Object.hasOwn(propertiesOf(validate), 'craft'), false);

  assert.deepEqual(Object.keys(propertiesOf(render)).sort(), ['action', 'frame', 'out', 'workspace']);
  assert.deepEqual(render.inputSchema.required, ['workspace', 'action', 'frame', 'out']);
  assert.equal(propertiesOf(render).action.type, 'string');
  assert.equal(propertiesOf(render).frame.type, 'integer');
  assert.equal(propertiesOf(render).out.type, 'string');

  assert.deepEqual(Object.keys(propertiesOf(build)).sort(), ['out', 'workspace']);
  assert.deepEqual(build.inputSchema.required, ['workspace', 'out']);

  assert.deepEqual(Object.keys(propertiesOf(checkpoint)).sort(), ['message', 'workspace']);
  assert.deepEqual(checkpoint.inputSchema.required, ['workspace', 'message']);
  assert.equal(propertiesOf(checkpoint).message.type, 'string');

  assert.deepEqual(Object.keys(propertiesOf(undo)).sort(), ['checkpointId', 'workspace']);
  assert.deepEqual(undo.inputSchema.required, ['workspace']);

  assert.deepEqual(Object.keys(propertiesOf(preview)).sort(), ['action', 'frame', 'workspace']);
  assert.deepEqual(preview.inputSchema.required, ['workspace']);
  assert.equal(propertiesOf(preview).action.type, 'string');
  assert.equal(propertiesOf(preview).frame.type, 'integer');

  assert.deepEqual(Object.keys(propertiesOf(exportTool)).sort(), [
    'actions', 'background', 'extensions', 'facing', 'formats', 'hideEquipment', 'out', 'padding', 'scale', 'workspace',
  ]);
  assert.deepEqual(exportTool.inputSchema.required, ['workspace', 'out']);
  assert.equal(propertiesOf(exportTool).out.type, 'string');
  assert.equal(propertiesOf(exportTool).formats.type, 'string');
  assert.equal(propertiesOf(exportTool).actions.type, 'string');
  assert.equal(propertiesOf(exportTool).scale.type, 'integer');
  assert.equal(propertiesOf(exportTool).padding.type, 'integer');
  assert.equal(propertiesOf(exportTool).facing.type, 'string');
  assert.equal(propertiesOf(exportTool).hideEquipment.type, 'boolean');
  assert.equal(propertiesOf(exportTool).background.type, 'string');
  assert.equal(propertiesOf(exportTool).extensions.type, 'string');
});

test('MCP sources import no craft, runtime or bakery package and retain no legacy tool paths', () => {
  const sourceDir = resolve(REPO_ROOT, 'packages/mcp/src');
  const forbidden = /@pxs-gen\/(craft|runtime|bakery)|BehaviorTree|bt\.json|bake|export-aseprite|import-aseprite|pxs_export_aseprite|pxs_import_aseprite|concept|motion|multi-tier|pxs_workspace_open|pxs_upsert_part|pxs_simulate/i;
  for (const name of readdirSync(sourceDir).filter((entry) => entry.endsWith('.ts')).sort()) {
    const source = readFileSync(join(sourceDir, name), 'utf8');
    assert.equal(forbidden.test(source), false, `${name} retains legacy MCP surface`);
  }
});

test('pxs_init defaults to humanoid-64 and creates an init checkpoint from character.json only', async (t) => {
  const root = join(mkdtempSync(join(tmpdir(), 'pxs-gen-mcp-init-')), 'workspace');
  t.after(() => rmSync(dirname(root), { recursive: true, force: true }));
  const template = {
    'character.json': canonicalStringify(fixtureBundle()),
    'LICENSE-MANIFEST.json': JSON.stringify({ schema: 'pxs-gen/license-manifest/1', license: 'MIT' }),
    'parts/head.json': '{}',
  };
  const result = await callTool(
    'pxs_init',
    { workspace: root },
    { readTemplate: async (id) => {
      assert.equal(id, 'humanoid-64');
      return template;
    } },
  ) as Record<string, unknown>;
  assert.deepEqual(result, {
    path: root,
    template: 'humanoid-64',
    revision: 1,
    checkpoints: [{ id: 'checkpoint-1', name: 'init', revision: 1, files: ['character.json'] }],
  });
  assert.deepEqual(readdirSync(root).filter((name) => name !== '.pxs-gen').sort(), ['character.json']);
  assert.equal(existsSync(join(root, 'LICENSE-MANIFEST.json')), false);
  assert.equal(existsSync(join(root, 'parts')), false);
  const workspace = await CharacterWorkspace.open(root);
  assert.deepEqual(workspace.validate({ strict: true }), { ok: true, issues: [] });
  assert.deepEqual(workspace.listCheckpoints().map((entry) => entry.files), [['character.json']]);

  const explicitRoot = join(dirname(root), 'explicit');
  await callTool(
    'pxs_init',
    { workspace: explicitRoot, template: 'humanoid-64' },
    { readTemplate: async () => template },
  );

  const unknownRoot = join(dirname(root), 'unknown');
  const unknown = await toolError('pxs_init', { workspace: unknownRoot, template: 'unknown' });
  assert.equal(unknown.code, 'TEMPLATE_UNKNOWN');
  assert.equal(existsSync(unknownRoot), false);
});

test('pxs_validate returns v2 shape validation and optional strict compilation diagnostics', async (t) => {
  const root = await makeWorkspace(t);
  const expected = (await CharacterWorkspace.open(root)).validate();
  const clean = await toolResult('pxs_validate', { workspace: root }) as WorkspaceValidation;
  assert.deepEqual(clean, expected);
  assert.deepEqual(clean, { ok: true, issues: [] });
  assert.deepEqual(await toolResult('pxs_validate', { workspace: root, strict: true }), { ok: true, issues: [] });

  const craft = await toolError('pxs_validate', { workspace: root, craft: true });
  assert.equal(craft.code, 'PATCH_SHAPE');

  writeJson(join(root, 'character.json'), { ...fixtureBundle(), clips: {} });
  const invalid = await toolResult('pxs_validate', { workspace: root }) as WorkspaceValidation;
  assert.equal(invalid.ok, false);
  assert.ok(invalid.issues.some((issue) => issue.code === 'V2_FIELD_FORBIDDEN' && issue.path === '/clips'));

  const overflowRoot = await makeWorkspace(t, overflowBundle());
  assert.deepEqual(await toolResult('pxs_validate', { workspace: overflowRoot }), { ok: true, issues: [] });
  const strict = await toolResult('pxs_validate', { workspace: overflowRoot, strict: true }) as WorkspaceValidation;
  assert.equal(strict.ok, false);
  assert.ok(strict.issues.some((issue) => issue.code === 'EDGE_OVERFLOW' && issue.severity === 'error'));
});

test('pxs_render writes a deterministic action frame matching workspace.renderPreview', async (t) => {
  const root = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const expected = workspace.renderPreview({ mode: 'single', actionId: 'idle', frameIndex: 0 });
  const out = join(root, 'render-idle-0.png');
  const rendered = await toolResult('pxs_render', {
    workspace: root, action: 'idle', frame: 0, out,
  }) as { manifest: unknown; pngPath: string };
  assert.equal(rendered.pngPath, out);
  assert.deepEqual(rendered.manifest, expected.manifest);
  assert.deepEqual(readFileSync(out), Buffer.from(expected.png));

  const frameOneExpected = workspace.renderPreview({ mode: 'single', actionId: 'idle', frameIndex: 1 });
  const frameOneOut = join(root, 'render-idle-1.png');
  const frameOne = await toolResult('pxs_render', {
    workspace: root, action: 'idle', frame: 1, out: frameOneOut,
  }) as { manifest: unknown };
  assert.deepEqual(frameOne.manifest, frameOneExpected.manifest);
  assert.deepEqual(readFileSync(frameOneOut), Buffer.from(frameOneExpected.png));

  for (const args of [
    { workspace: root, action: 'idle', frame: 0, out: join(root, 'x.png'), mode: 'single' },
  ]) {
    const error = await toolError('pxs_render', args);
    assert.equal(error.code, 'PATCH_SHAPE');
  }
  for (const frame of [-1, 0.5]) {
    const error = await toolError('pxs_render', { workspace: root, action: 'idle', frame, out: join(root, 'bad.png') });
    assert.equal(error.code, 'INPUT_INVALID');
  }
  const unknownAction = await toolError('pxs_render', { workspace: root, action: 'missing', frame: 0, out: join(root, 'missing.png') });
  assert.equal(unknownAction.code, 'PREVIEW_INVALID');
  const missingOut = await toolError('pxs_render', { workspace: root, action: 'idle', frame: 0 });
  assert.equal(missingOut.code, 'INPUT_INVALID');
});

test('pxs_preview returns a deterministic read-only preview without writing files', async (t) => {
  const root = await makeWorkspace(t);
  const before = treeSnapshot(root);
  const first = await toolResult('pxs_preview', { workspace: root }) as {
    width: number; height: number; manifest: unknown; pngBase64: string;
  };
  assert.deepEqual(treeSnapshot(root), before);
  const workspace = await CharacterWorkspace.open(root);
  const expected = workspace.renderPreview({ mode: 'single', actionId: 'idle', frameIndex: 0 });
  assert.equal(first.width, expected.width);
  assert.equal(first.height, expected.height);
  assert.deepEqual(first.manifest, expected.manifest);
  assert.equal(first.pngBase64, Buffer.from(expected.png).toString('base64'));
  assert.deepEqual(await toolResult('pxs_preview', { workspace: root }), first);
  assert.deepEqual(treeSnapshot(root), before);

  const frameOneExpected = workspace.renderPreview({ mode: 'single', actionId: 'walk', frameIndex: 1 });
  const frameOne = await toolResult('pxs_preview', { workspace: root, action: 'walk', frame: 1 }) as {
    width: number; height: number; manifest: unknown; pngBase64: string;
  };
  assert.equal(frameOne.width, frameOneExpected.width);
  assert.equal(frameOne.height, frameOneExpected.height);
  assert.deepEqual(frameOne.manifest, frameOneExpected.manifest);
  assert.equal(frameOne.pngBase64, Buffer.from(frameOneExpected.png).toString('base64'));
  assert.deepEqual(treeSnapshot(root), before);

  const legacyMode = await toolError('pxs_preview', { workspace: root, mode: 'inspect' });
  assert.equal(legacyMode.code, 'PATCH_SHAPE');
  const badFrame = await toolError('pxs_preview', { workspace: root, frame: -1 });
  assert.equal(badFrame.code, 'INPUT_INVALID');
  const unknownAction = await toolError('pxs_preview', { workspace: root, action: 'missing' });
  assert.equal(unknownAction.code, 'PREVIEW_INVALID');
});

test('pxs_preview leaves a standalone character.json directory byte-for-byte unchanged from first open', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-mcp-standalone-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, 'character.json'), canonicalStringify(fixtureBundle()), 'utf8');
  const before = treeSnapshot(root);
  assert.deepEqual(Object.keys(before), ['character.json']);

  const first = await toolResult('pxs_preview', { workspace: root });
  assert.deepEqual(treeSnapshot(root), before);
  assert.deepEqual(await toolResult('pxs_preview', { workspace: root }), first);
  assert.deepEqual(treeSnapshot(root), before);
  assert.deepEqual(first, await toolResult('pxs_preview', { workspace: await makeWorkspace(t) }));
});

test('pxs_preview reports pending recovery without recovering or modifying the workspace', async (t) => {
  const root = await makeWorkspace(t);
  const original = readFileSync(join(root, 'character.json'), 'utf8');
  writeFileSync(join(root, '.pxs-gen/tmp/2-0.old'), original, 'utf8');
  writeFileSync(join(root, 'character.json'), canonicalStringify({ ...fixtureBundle(), id: 'pending-edit' }), 'utf8');
  writeFileSync(join(root, '.pxs-gen/tmp/journal.json'), JSON.stringify({
    revision: 2,
    files: [{ path: 'character.json', temp: '2-0.new', backup: '2-0.old', existed: true }],
  }), 'utf8');
  const before = treeSnapshot(root);

  const error = await toolError('pxs_preview', { workspace: root });
  assert.equal(error.code, 'RECOVERY_REQUIRED');
  assert.deepEqual(treeSnapshot(root), before);

  await CharacterWorkspace.open(root);
  assert.equal(readFileSync(join(root, 'character.json'), 'utf8'), original);
  assert.equal(existsSync(join(root, '.pxs-gen/tmp/journal.json')), false);
});

test('pxs_build writes deterministic v2 BuildOutputs files', async (t) => {
  const root = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const out = join(root, 'build');
  const built = await toolResult('pxs_build', { workspace: root, out }) as BuildOutputs;
  assert.deepEqual(built, {
    source: join(out, 'character.json'),
    build: join(out, 'character.build.json'),
  });
  assert.equal(readFileSync(built.source, 'utf8'), canonicalStringify(workspace.readBundle()));
  const artifact = await readBuild(built.build);
  assert.equal(artifact.schema, 'pxs-gen/build/2.0');
  assert.equal(artifact.canvas, 64);
  assert.equal(artifact.groundY, 50);

  const secondOut = join(root, 'build-again');
  const second = await toolResult('pxs_build', { workspace: root, out: secondOut }) as BuildOutputs;
  assert.equal(readFileSync(built.source, 'utf8'), readFileSync(second.source, 'utf8'));
  assert.equal(readFileSync(built.build, 'utf8'), readFileSync(second.build, 'utf8'));

  const missingOut = await toolError('pxs_build', { workspace: root });
  assert.equal(missingOut.code, 'INPUT_INVALID');
});

test('pxs_checkpoint and pxs_undo snapshot and restore character.json at new revisions', async (t) => {
  const root = await makeWorkspace(t);
  const missingMessage = await toolError('pxs_checkpoint', { workspace: root });
  assert.equal(missingMessage.code, 'INPUT_INVALID');

  const checkpoint = await toolResult('pxs_checkpoint', { workspace: root, message: 'before-edit' }) as {
    id: string; name: string | null; revision: number; files: string[];
  };
  assert.deepEqual(checkpoint, { id: 'checkpoint-2', name: 'before-edit', revision: 2, files: ['character.json'] });
  const workspace = await CharacterWorkspace.open(root);
  assert.equal(workspace.revision, 2);

  await workspace.upsertPart(part('chest', 'chest', ['1']));
  assert.equal((await CharacterWorkspace.open(root)).revision, 3);
  assert.ok((await CharacterWorkspace.open(root)).readBundle().parts.chest);

  const undone = await toolResult('pxs_undo', { workspace: root }) as {
    dryRun: boolean; revision: number; result: { restored: { id: string } };
  };
  assert.equal(undone.dryRun, false);
  assert.equal(undone.revision, 4);
  assert.equal(undone.result.restored.id, 'checkpoint-2');
  assert.equal((await CharacterWorkspace.open(root)).readBundle().parts.chest, undefined);

  const missing = await toolError('pxs_undo', { workspace: root, checkpointId: 'checkpoint-999' });
  assert.equal(missing.code, 'CHECKPOINT_MISSING');
});

test('pxs_checkpoint preserves init after a direct edit and pxs_undo restores either snapshot', async (t) => {
  const root = await makeWorkspace(t);
  const edited = canonicalStringify({
    ...fixtureBundle(),
    parts: { ...fixtureBundle().parts, chest: part('starter-chest', 'chest', ['1']) },
    equipment: { ...fixtureBundle().equipment, chest: 'starter-chest' },
  });
  writeFileSync(join(root, 'character.json'), edited, 'utf8');

  const checkpoint = await toolResult('pxs_checkpoint', { workspace: root, message: 'edited' }) as {
    id: string; name: string | null; revision: number; files: string[];
  };
  assert.deepEqual(checkpoint, { id: 'checkpoint-2', name: 'edited', revision: 2, files: ['character.json'] });
  const workspace = await CharacterWorkspace.open(root);
  assert.deepEqual(workspace.listCheckpoints().map((entry) => [entry.id, entry.name, entry.revision]), [
    ['checkpoint-1', null, 1],
    ['checkpoint-2', 'edited', 2],
  ]);

  await workspace.patchPartAnchor('hair', { x: 0, y: 1 });
  const latest = await toolResult('pxs_undo', { workspace: root }) as {
    revision: number; result: { restored: { id: string } };
  };
  assert.equal(latest.revision, 4);
  assert.equal(latest.result.restored.id, 'checkpoint-2');
  assert.equal((await CharacterWorkspace.open(root)).readBundle().parts.chest?.id, 'starter-chest');
  assert.deepEqual((await CharacterWorkspace.open(root)).readBundle().parts.hair?.raster.default.anchor, [0, 0]);

  const initial = await toolResult('pxs_undo', { workspace: root, checkpointId: 'checkpoint-1' }) as {
    revision: number; result: { restored: { id: string } };
  };
  assert.equal(initial.revision, 5);
  assert.equal(initial.result.restored.id, 'checkpoint-1');
  assert.deepEqual((await CharacterWorkspace.open(root)).readBundle(), fixtureBundle());
});

test('tool errors return JSON payloads and removed tools fail with METHOD_NOT_FOUND', async (t) => {
  const root = await makeWorkspace(t);
  const relative = await toolError('pxs_validate', { workspace: 'relative/workspace' });
  assert.equal(relative.code, 'INPUT_INVALID');

  const missing = await toolError('pxs_validate', { workspace: join(root, 'missing') });
  assert.equal(missing.code, 'WORKSPACE_INVALID');

  const unknownField = await toolError('pxs_render', { workspace: root, action: 'idle', frame: 0, out: join(root, 'x.png'), bogus: true });
  assert.equal(unknownField.code, 'PATCH_SHAPE');

  for (const removed of REMOVED_TOOLS) {
    await assert.rejects(
      () => callTool(removed, { workspace: root }),
      (error: unknown) => error instanceof Error && (error as Error & { code?: string }).code === 'METHOD_NOT_FOUND',
    );
  }
});

test('importing the MCP library entry does not attach stdin listeners', () => {
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', [
    "process.stdin.on = () => { throw new Error('stdin listener attached on import'); };",
    "await import('./packages/mcp/src/index.ts');",
    "process.stdout.write('ok');",
  ].join('\n')], { cwd: REPO_ROOT, encoding: 'utf8' });
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout, 'ok');
});

test('stdio accepts line input and returns errors as protocol responses without stderr output', async (t) => {
  const root = await makeWorkspace(t);
  const lines = [
    '{bad json',
    JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }),
    JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'pxs_validate', arguments: { workspace: root } } }),
    JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'not-an-unknown-notification' }),
    JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'pxs_simulate', arguments: {} } }),
  ];
  const child = spawnSync(process.execPath, [SERVER_BIN], {
    cwd: REPO_ROOT, encoding: 'utf8', input: `${lines.join('\n')}\n`,
  });
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stderr, '');
  const responses = child.stdout.trim().split('\n').map((line) => JSON.parse(line) as { id?: number; error?: { code: number; message?: string }; result?: { content?: Array<{ text: string }> } });
  assert.equal(responses.length, 5);
  assert.equal(responses[0]?.error?.code, -32700);
  assert.equal(responses[1]?.id, 1);
  assert.equal(responses[2]?.id, 2);
  const validation = JSON.parse(responses[2]?.result?.content?.[0]?.text ?? 'null') as WorkspaceValidation;
  assert.deepEqual(validation, { ok: true, issues: [] });
  assert.equal(responses[3]?.error?.code, -32601);
  assert.equal(responses[4]?.error?.code, -32602);
  assert.equal(responses[4]?.error?.message, 'Unknown tool: pxs_simulate');
});

function treeBytes(root: string, prefix = ''): Record<string, Buffer> {
  const result: Record<string, Buffer> = {};
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    const path = join(root, entry.name);
    if (entry.isDirectory()) Object.assign(result, treeBytes(path, relative));
    else result[relative] = readFileSync(path);
  }
  return result;
}

test('pxs_export returns the export manifest on a fresh workspace and reports unknown formats as INPUT_INVALID', async (t) => {
  const root = await makeWorkspace(t);
  const out = join(root, 'export-out');
  const manifest = await toolResult('pxs_export', { workspace: root, out, formats: 'png,manifest', actions: 'idle' }) as {
    schema: string;
    bundleId: string;
    sheet: { file: string; layout: string } | null;
    options: { actions: string[] };
  };
  assert.equal(manifest.schema, 'pxs-gen/export-manifest/1');
  assert.equal(manifest.bundleId, 'test-hero');
  assert.deepEqual(manifest.options.actions, ['idle']);
  assert.equal(manifest.sheet?.file, 'test-hero-idle.png');
  assert.equal(manifest.sheet?.layout, 'strip');
  assert.equal(readFileSync(join(out, 'test-hero.export.json'), 'utf8'), canonicalStringify(manifest));

  const unknown = await toolError('pxs_export', { workspace: root, out: join(root, 'bad-export'), formats: 'png,bmp' });
  assert.equal(unknown.code, 'INPUT_INVALID');

  const relativeExtension = await toolError('pxs_export', {
    workspace: root, out: join(root, 'relative-export'), extensions: 'wave.json',
  });
  assert.equal(relativeExtension.code, 'INPUT_INVALID');
  assert.equal(existsSync(join(root, 'relative-export')), false);

  const metadataOut = join(root, 'metadata-export');
  const metadataManifest = await toolResult('pxs_export', {
    workspace: root, out: metadataOut, formats: 'godot', actions: 'idle',
  }) as { sheet: { file: string } | null; files: Array<{ path: string }> };
  assert.equal(metadataManifest.sheet?.file, 'test-hero-idle.png');
  assert.equal(metadataManifest.files.some((file) => file.path === 'test-hero-idle.png'), true);
  assert.ok(readFileSync(join(metadataOut, 'test-hero-idle.png')).length > 0);
  assert.ok(
    readFileSync(join(metadataOut, 'test-hero.godot.tres'), 'utf8').includes('path="res://test-hero-idle.png"'),
  );

  const manifestOut = join(root, 'manifest-export');
  const manifestOnly = await toolResult('pxs_export', {
    workspace: root, out: manifestOut, formats: 'manifest', actions: 'idle',
  }) as { sheet: { file: string } | null; files: Array<{ path: string }> };
  assert.equal(manifestOnly.sheet, null);
  assert.equal(manifestOnly.files.length, 0);
});

test('CLI and MCP pxs_export produce identical manifests and byte-identical files', async (t) => {
  const root = await makeWorkspace(t);
  const cliRoot = await makeWorkspace(t);
  const mcpOut = join(root, 'export');
  const cliOut = join(cliRoot, 'export');
  const mcpManifest = await toolResult('pxs_export', {
    workspace: root,
    out: mcpOut,
    formats: 'png,gif,frames,aseprite,texturepacker,godot,manifest,zip',
    actions: 'idle,walk',
    scale: 2,
    padding: 1,
    facing: 'w',
    hideEquipment: true,
    background: '#202020',
    extensions: WAVE_EXTENSION,
  });
  const cli = runCli([
    'export', cliRoot, '--out', cliOut,
    '--formats', 'png,gif,frames,aseprite,texturepacker,godot,manifest,zip',
    '--actions', 'idle,walk', '--scale', '2', '--padding', '1', '--facing', 'w', '--hide-equipment', '--bg', '#202020',
    '--extension', WAVE_EXTENSION,
  ]);
  assert.equal(cli.status, 0, cli.stderr);
  assert.deepEqual(mcpManifest, JSON.parse(cli.stdout));
  assert.deepEqual(treeBytes(mcpOut), treeBytes(cliOut));
});

test('CLI and MCP remain consistent for the shared eight-tool authoring surface', async (t) => {
  const root = await makeWorkspace(t);
  const cliRoot = await makeWorkspace(t);
  const cliValidate = runCli(['validate', cliRoot, '--strict']);
  assert.equal(cliValidate.status, 0, cliValidate.stderr);
  assert.deepEqual(await toolResult('pxs_validate', { workspace: root, strict: true }), JSON.parse(cliValidate.stdout));

  const mcpRender = await toolResult('pxs_render', {
    workspace: root, action: 'idle', frame: 0, out: join(root, 'compare.png'),
  }) as { manifest: unknown };
  const cliRender = runCli(['render', cliRoot, '--action', 'idle', '--frame', '0', '--out', join(cliRoot, 'compare.png')]);
  assert.equal(cliRender.status, 0, cliRender.stderr);
  assert.deepEqual(mcpRender.manifest, JSON.parse(cliRender.stdout));

  const mcpBuild = await toolResult('pxs_build', { workspace: root, out: join(root, 'out') }) as { source: string; build: string };
  const cliBuild = runCli(['build', cliRoot, '--out', join(cliRoot, 'out')]);
  assert.equal(cliBuild.status, 0, cliBuild.stderr);
  const cliPaths = JSON.parse(cliBuild.stdout) as { source: string; build: string };
  assert.equal(readFileSync(mcpBuild.source, 'utf8'), readFileSync(cliPaths.source, 'utf8'));
  assert.equal(readFileSync(mcpBuild.build, 'utf8'), readFileSync(cliPaths.build, 'utf8'));

  const mcpCheckpoint = await toolResult('pxs_checkpoint', { workspace: root, message: 'aligned' });
  const cliCheckpoint = runCli(['checkpoint', cliRoot, '--message', 'aligned']);
  assert.equal(cliCheckpoint.status, 0, cliCheckpoint.stderr);
  assert.deepEqual(mcpCheckpoint, JSON.parse(cliCheckpoint.stdout));
});
