import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { canonicalStringify } from '@pxs-gen/protocol';
import type { V2Bundle } from '@pxs-gen/protocol';
import { CharacterWorkspace, readBuild } from '@pxs-gen/workspace';
import type { BuildOutputs, WorkspaceValidation } from '@pxs-gen/workspace';

import { handleMessage } from '../src/server.ts';
import { TOOLS, callTool } from '../src/tools.ts';
import { fixtureBundle, part, workspaceFiles } from '../../workspace/test/fixtures.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const SERVER_BIN = resolve(REPO_ROOT, 'packages/mcp/src/bin.ts');
const REMOVED_TOOLS = [
  'pxs_workspace_open', 'pxs_upsert_part', 'pxs_patch_part_region', 'pxs_patch_part_anchor', 'pxs_patch_clip',
  'pxs_import_png', 'pxs_export_aseprite', 'pxs_import_aseprite', 'pxs_bake_character', 'pxs_compose_motion',
  'pxs_set_tree', 'pxs_audit_craft', 'pxs_render_preview', 'pxs_simulate',
];

type ToolProperty = { type?: string; enum?: string[]; description?: string; additionalProperties?: boolean; properties?: Record<string, ToolProperty>; required?: string[] };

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

async function call(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const response = await handleMessage({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
  assert.ok(response && !('error' in response), JSON.stringify(response));
  return (response as { result: Record<string, unknown> }).result;
}

async function toolResult(name: string, args: Record<string, unknown>): Promise<unknown> {
  const result = await call(name, args);
  assert.notEqual(result.isError, true, JSON.stringify(result));
  const content = result.content as Array<{ type: string; text: string }>;
  assert.equal(content.length, 1);
  assert.equal(content[0].type, 'text');
  const value = JSON.parse(content[0].text) as unknown;
  assert.equal(content[0].text, canonicalStringify(value));
  return value;
}

async function toolError(name: string, args: Record<string, unknown>): Promise<{ code: string; message: string; details: unknown }> {
  const result = await call(name, args);
  assert.equal(result.isError, true, JSON.stringify(result));
  const content = result.content as Array<{ type: string; text: string }>;
  assert.equal(content.length, 1);
  const payload = JSON.parse(content[0].text) as { code: string; message: string; details: unknown };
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

test('tools/list exposes exactly the seven v2 tools in order with v2 schemas', async () => {
  const response = await handleMessage({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  assert.ok(response && !('error' in response));
  const tools = (response as { result: { tools: typeof TOOLS } }).result.tools;
  assert.equal(tools.length, 7);
  assert.deepEqual(tools.map((tool) => tool.name), [
    'pxs_init', 'pxs_validate', 'pxs_render', 'pxs_build', 'pxs_checkpoint', 'pxs_undo', 'pxs_preview',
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

  const [init, validate, render, build, checkpoint, undo, preview] = tools;
  assert.deepEqual(init.inputSchema.required, ['workspace', 'template']);
  assert.equal(propertiesOf(init).template.type, 'string');

  assert.deepEqual(Object.keys(propertiesOf(validate)).sort(), ['workspace']);
  assert.deepEqual(validate.inputSchema.required, ['workspace']);
  assert.equal(Object.hasOwn(propertiesOf(validate), 'strict'), false);
  assert.equal(Object.hasOwn(propertiesOf(validate), 'craft'), false);

  assert.deepEqual(render.inputSchema.required, ['workspace', 'mode']);
  assert.deepEqual(propertiesOf(render).mode.enum, ['single', 'inspect']);
  assert.deepEqual(propertiesOf(render).facing.enum, ['e', 'w']);
  assert.deepEqual(Object.keys(propertiesOf(render)).sort(), [
    'actionId', 'facing', 'frameIndex', 'hideEquipment', 'mode', 'out', 'overlays', 'partId', 'scale', 'workspace',
  ]);
  assert.equal(propertiesOf(render).overlays?.additionalProperties, false);
  assert.deepEqual(Object.keys(propertiesOf(render).overlays?.properties ?? {}).sort(), ['anchors', 'center', 'ground']);
  assert.equal(propertiesOf(render).out.type, 'string');

  assert.deepEqual(build.inputSchema.required, ['workspace', 'out']);
  assert.deepEqual(Object.keys(propertiesOf(build)).sort(), ['out', 'workspace']);

  assert.deepEqual(Object.keys(propertiesOf(checkpoint)).sort(), ['dryRun', 'expectedRevision', 'name', 'workspace']);
  assert.deepEqual(Object.keys(propertiesOf(undo)).sort(), ['checkpointId', 'dryRun', 'expectedRevision', 'workspace']);

  assert.deepEqual(preview.inputSchema.required, ['workspace', 'mode']);
  assert.deepEqual(propertiesOf(preview).mode.enum, ['single', 'inspect']);
  assert.deepEqual(propertiesOf(preview).facing.enum, ['e', 'w']);
  assert.deepEqual(Object.keys(propertiesOf(preview)).sort(), [
    'actionId', 'facing', 'frameIndex', 'hideEquipment', 'mode', 'overlays', 'partId', 'scale', 'workspace',
  ]);
  assert.equal(propertiesOf(preview).overlays?.additionalProperties, false);
  assert.deepEqual(Object.keys(propertiesOf(preview).overlays?.properties ?? {}).sort(), ['anchors', 'center', 'ground']);
});

test('MCP sources import no craft, runtime or bakery package and retain no legacy tool paths', () => {
  const sourceDir = resolve(REPO_ROOT, 'packages/mcp/src');
  const forbidden = /@pxs-gen\/(craft|runtime|bakery)|BehaviorTree|bt\.json|bake|aseprite|concept|motion|multi-tier|pxs_workspace_open|pxs_upsert_part|pxs_simulate/i;
  for (const name of readdirSync(sourceDir).filter((entry) => entry.endsWith('.ts')).sort()) {
    const source = readFileSync(join(sourceDir, name), 'utf8');
    assert.equal(forbidden.test(source), false, `${name} retains legacy MCP surface`);
  }
});

test('pxs_init filters templates to character.json and creates an init checkpoint', async (t) => {
  const root = join(mkdtempSync(join(tmpdir(), 'pxs-gen-mcp-init-')), 'workspace');
  t.after(() => rmSync(dirname(root), { recursive: true, force: true }));
  const template = {
    'character.json': canonicalStringify(fixtureBundle()),
    'LICENSE-MANIFEST.json': JSON.stringify({ schema: 'pxs-gen/license-manifest/1', license: 'MIT' }),
    'parts/head.json': '{}',
    'bt.json': '{}',
  };
  const result = await callTool(
    'pxs_init',
    { workspace: root, template: 'starter-humanoid' },
    { readTemplate: async () => template },
  ) as Record<string, unknown>;
  assert.deepEqual(result, {
    path: root,
    template: 'starter-humanoid',
    revision: 1,
    checkpoints: [{ id: 'checkpoint-1', name: 'init', revision: 1, files: ['character.json'] }],
  });
  assert.deepEqual(readdirSync(root).filter((name) => name !== '.pxs-gen').sort(), ['character.json']);
  assert.equal(existsSync(join(root, 'LICENSE-MANIFEST.json')), false);
  assert.equal(existsSync(join(root, 'parts')), false);
  assert.equal(existsSync(join(root, 'bt.json')), false);
  const workspace = await CharacterWorkspace.open(root);
  assert.equal(workspace.validate().ok, true);
  assert.deepEqual(workspace.listCheckpoints().map((entry) => entry.files), [['character.json']]);

  const unknownRoot = join(dirname(root), 'unknown');
  const unknown = await toolError('pxs_init', { workspace: unknownRoot, template: 'unknown' });
  assert.equal(unknown.code, 'TEMPLATE_UNKNOWN');
  assert.equal(existsSync(unknownRoot), false);
});

test('pxs_validate returns v2 workspace validation without removed options', async (t) => {
  const root = await makeWorkspace(t);
  const expected = (await CharacterWorkspace.open(root)).validate();
  const clean = await toolResult('pxs_validate', { workspace: root }) as WorkspaceValidation;
  assert.deepEqual(clean, expected);
  assert.deepEqual(clean, { ok: true, issues: [] });

  const strict = await toolError('pxs_validate', { workspace: root, strict: true });
  assert.equal(strict.code, 'PATCH_SHAPE');
  const craft = await toolError('pxs_validate', { workspace: root, craft: true });
  assert.equal(craft.code, 'PATCH_SHAPE');

  writeJson(join(root, 'character.json'), { ...fixtureBundle(), clips: {} });
  const invalid = await toolResult('pxs_validate', { workspace: root }) as WorkspaceValidation;
  assert.equal(invalid.ok, false);
  assert.ok(invalid.issues.some((issue) => issue.code === 'V2_FIELD_FORBIDDEN' && issue.path === '/clips'));
});

test('pxs_render writes deterministic single and inspect previews matching workspace.renderPreview', async (t) => {
  const root = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const out = join(root, 'render-single.png');
  const options = { mode: 'single' as const, scale: 2, facing: 'w' as const, overlays: { ground: true, center: true, anchors: true } };
  const expected = workspace.renderPreview(options);
  const rendered = await toolResult('pxs_render', {
    workspace: root, mode: 'single', out, scale: 2, facing: 'w', overlays: { ground: true, center: true, anchors: true },
  }) as { manifest: unknown; pngPath: string };
  assert.equal(rendered.pngPath, out);
  assert.deepEqual(rendered.manifest, expected.manifest);
  assert.deepEqual(readFileSync(out), Buffer.from(expected.png));

  const defaultOut = join(root, '.pxs-gen/previews/inspect-r1.png');
  const inspectExpected = workspace.renderPreview({ mode: 'inspect', facing: 'e' });
  const inspected = await toolResult('pxs_render', { workspace: root, mode: 'inspect' }) as { manifest: unknown; pngPath: string };
  assert.equal(inspected.pngPath, defaultOut);
  assert.deepEqual(inspected.manifest, inspectExpected.manifest);
  assert.deepEqual(readFileSync(defaultOut), Buffer.from(inspectExpected.png));

  const partExpected = workspace.renderPreview({ mode: 'single', partId: 'helmet' });
  const partOut = join(root, 'render-part.png');
  const partRendered = await toolResult('pxs_render', { workspace: root, mode: 'single', partId: 'helmet', out: partOut }) as { manifest: unknown };
  assert.deepEqual(partRendered.manifest, partExpected.manifest);

  for (const args of [
    { workspace: root, mode: 'part_aligned' },
    { workspace: root, mode: 'single', facing: 'n' },
    { workspace: root, mode: 'single', overlays: { sockets: true } },
  ]) {
    const error = await toolError('pxs_render', args);
    assert.equal(error.code, 'INPUT_INVALID');
  }
  const unknownPart = await toolError('pxs_render', { workspace: root, mode: 'single', partId: 'missing', out: join(root, 'missing.png') });
  assert.equal(unknownPart.code, 'PREVIEW_INVALID');
});

test('pxs_preview returns a deterministic read-only preview matching workspace.renderPreview', async (t) => {
  const root = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const before = readdirSync(root, { recursive: true, encoding: 'utf8' }).sort();
  const options = { mode: 'single' as const, scale: 2, facing: 'w' as const, overlays: { anchors: true } };
  const expected = workspace.renderPreview(options);
  const first = await toolResult('pxs_preview', {
    workspace: root, mode: 'single', scale: 2, facing: 'w', overlays: { anchors: true },
  }) as { width: number; height: number; manifest: unknown; pngBase64: string };
  assert.equal(first.width, expected.width);
  assert.equal(first.height, expected.height);
  assert.deepEqual(first.manifest, expected.manifest);
  assert.equal(first.pngBase64, Buffer.from(expected.png).toString('base64'));
  const second = await toolResult('pxs_preview', {
    workspace: root, mode: 'single', scale: 2, facing: 'w', overlays: { anchors: true },
  });
  assert.deepEqual(second, first);
  assert.deepEqual(readdirSync(root, { recursive: true, encoding: 'utf8' }).sort(), before);

  const inspectExpected = workspace.renderPreview({ mode: 'inspect' });
  const inspected = await toolResult('pxs_preview', { workspace: root, mode: 'inspect' }) as {
    width: number; height: number; manifest: unknown; pngBase64: string;
  };
  assert.equal(inspected.width, inspectExpected.width);
  assert.equal(inspected.height, inspectExpected.height);
  assert.deepEqual(inspected.manifest, inspectExpected.manifest);
  assert.equal(inspected.pngBase64, Buffer.from(inspectExpected.png).toString('base64'));

  for (const args of [
    { workspace: root, mode: 'part_aligned' },
    { workspace: root, mode: 'single', facing: 's' },
  ]) {
    const error = await toolError('pxs_preview', args);
    assert.equal(error.code, 'INPUT_INVALID');
  }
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

test('pxs_checkpoint and pxs_undo return v2 checkpoint payloads and enforce revisions', async (t) => {
  const root = await makeWorkspace(t);
  const checkpoint = await toolResult('pxs_checkpoint', { workspace: root, name: 'before-edit' }) as {
    id: string; name: string | null; revision: number; files: string[];
  };
  assert.deepEqual(checkpoint, { id: 'checkpoint-1', name: 'before-edit', revision: 1, files: ['character.json'] });
  const workspace = await CharacterWorkspace.open(root);
  assert.equal(workspace.revision, 2);

  const dry = await toolResult('pxs_checkpoint', {
    workspace: root, name: 'dry', dryRun: true, expectedRevision: 2,
  }) as { id: string; name: string | null; revision: number; files: string[] };
  assert.deepEqual(dry, { id: 'checkpoint-2', name: 'dry', revision: 2, files: ['character.json'] });
  assert.equal((await CharacterWorkspace.open(root)).revision, 2);

  const stale = await toolError('pxs_checkpoint', { workspace: root, expectedRevision: 1 });
  assert.equal(stale.code, 'STALE_REVISION');

  await workspace.upsertPart(part('chest', 'chest', ['1']));
  assert.equal((await CharacterWorkspace.open(root)).revision, 3);
  const dryUndo = await toolResult('pxs_undo', { workspace: root, dryRun: true }) as {
    dryRun: boolean; revision: number; result: { restored: { id: string } };
  };
  assert.equal(dryUndo.dryRun, true);
  assert.equal(dryUndo.revision, 3);
  assert.ok(dryUndo.result.restored.id);

  const undone = await toolResult('pxs_undo', { workspace: root, checkpointId: 'checkpoint-1' }) as {
    dryRun: boolean; revision: number; result: { restored: { id: string } };
  };
  assert.equal(undone.dryRun, false);
  assert.equal(undone.revision, 4);
  assert.equal(undone.result.restored.id, 'checkpoint-1');
  assert.equal((await CharacterWorkspace.open(root)).readBundle().parts.chest, undefined);

  const missing = await toolError('pxs_undo', { workspace: root, checkpointId: 'checkpoint-999' });
  assert.equal(missing.code, 'CHECKPOINT_MISSING');
});

test('tool errors return JSON payloads and removed tools fail with METHOD_NOT_FOUND', async (t) => {
  const root = await makeWorkspace(t);
  const relative = await toolError('pxs_validate', { workspace: 'relative/workspace' });
  assert.equal(relative.code, 'INPUT_INVALID');

  const missing = await toolError('pxs_validate', { workspace: join(root, 'missing') });
  assert.equal(missing.code, 'WORKSPACE_INVALID');

  const unknownField = await toolError('pxs_render', { workspace: root, mode: 'single', bogus: true });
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
  assert.equal(responses[0].error?.code, -32700);
  assert.equal(responses[1].id, 1);
  assert.equal(responses[2].id, 2);
  const validation = JSON.parse(responses[2].result?.content?.[0]?.text ?? 'null') as WorkspaceValidation;
  assert.deepEqual(validation, { ok: true, issues: [] });
  assert.equal(responses[3].error?.code, -32601);
  assert.equal(responses[4].error?.code, -32602);
  assert.equal(responses[4].error?.message, 'Unknown tool: pxs_simulate');
});

test('CLI and MCP remain consistent for the shared retained v2 surface', async (t) => {
  const root = await makeWorkspace(t);
  const cliRoot = await makeWorkspace(t);
  const cliValidate = runCli(['validate', '--workspace', cliRoot]);
  assert.equal(cliValidate.status, 0, cliValidate.stderr);
  assert.deepEqual(await toolResult('pxs_validate', { workspace: root }), JSON.parse(cliValidate.stdout));

  const mcpRender = await toolResult('pxs_render', {
    workspace: root, mode: 'single', out: join(root, 'compare.png'), scale: 2,
  }) as { manifest: unknown };
  const cliRender = runCli(['render', '--workspace', cliRoot, '--mode', 'single', '--out', join(cliRoot, 'compare.png'), '--scale', '2']);
  assert.equal(cliRender.status, 0, cliRender.stderr);
  assert.deepEqual(mcpRender.manifest, JSON.parse(cliRender.stdout));

  const mcpBuild = await toolResult('pxs_build', { workspace: root, out: join(root, 'out') }) as { source: string; build: string };
  const cliBuild = runCli(['build', '--workspace', cliRoot, '--out', join(cliRoot, 'out')]);
  assert.equal(cliBuild.status, 0, cliBuild.stderr);
  const cliPaths = JSON.parse(cliBuild.stdout) as { source: string; build: string };
  assert.equal(readFileSync(mcpBuild.source, 'utf8'), readFileSync(cliPaths.source, 'utf8'));
  assert.equal(readFileSync(mcpBuild.build, 'utf8'), readFileSync(cliPaths.build, 'utf8'));

  const mcpCheckpoint = await toolResult('pxs_checkpoint', { workspace: root, name: 'aligned' });
  const cliCheckpoint = runCli(['checkpoint', '--workspace', cliRoot, '--name', 'aligned']);
  assert.equal(cliCheckpoint.status, 0, cliCheckpoint.stderr);
  assert.deepEqual(mcpCheckpoint, JSON.parse(cliCheckpoint.stdout));
});
