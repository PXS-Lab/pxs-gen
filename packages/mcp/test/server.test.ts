import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { canonicalStringify } from '@pxs-gen/protocol';
import type { CharacterBundle } from '@pxs-gen/protocol';
import { CharacterWorkspace, encodePng, readTemplate } from '@pxs-gen/workspace';

import { handleMessage } from '../src/server.ts';
import { TOOLS } from '../src/tools.ts';
import { ARMOR, SKIN, conceptBundle, fixtureBundle, syntheticConceptPng, workspaceFiles } from '../../workspace/test/fixtures.ts';
import { SIMULATOR_TREE } from '../../../fixtures/behavior-tree.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const SERVER_BIN = resolve(REPO_ROOT, 'packages/mcp/src/bin.ts');

async function makeWorkspace(t: TestContext, bundle: CharacterBundle = fixtureBundle()): Promise<string> {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-mcp-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  await CharacterWorkspace.create(root, workspaceFiles(bundle));
  return root;
}

function runCli(args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function cliResult(args: string[]): unknown {
  const child = runCli(args);
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const value = JSON.parse(child.stdout) as unknown;
  assert.equal(child.stdout, `${canonicalStringify(value)}\n`);
  return value;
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

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, JSON.stringify(value));
}

function bakedContents(value: { source: string; baked: string }): unknown {
  return [JSON.parse(readFileSync(value.source, 'utf8')), JSON.parse(readFileSync(value.baked, 'utf8'))];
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
});

test('tools/list exposes eighteen workspace tools with JSON schemas', async () => {
  const response = await handleMessage({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  assert.ok(response && !('error' in response));
  const tools = (response as { result: { tools: typeof TOOLS } }).result.tools;
  assert.equal(tools.length, 18);
  assert.deepEqual(tools.map((tool) => tool.name), [
    'pxs_workspace_open', 'pxs_upsert_part', 'pxs_patch_part_region', 'pxs_patch_part_anchor',
    'pxs_patch_clip', 'pxs_import_png', 'pxs_export_aseprite', 'pxs_import_aseprite', 'pxs_bake_character',
    'pxs_compose_motion', 'pxs_set_tree', 'pxs_validate', 'pxs_audit_craft', 'pxs_render_preview', 'pxs_build',
    'pxs_checkpoint', 'pxs_undo', 'pxs_simulate',
  ]);
  for (const tool of tools) {
    assert.equal(tool.inputSchema.type, 'object');
    assert.equal(tool.inputSchema.properties?.workspace.type, 'string');
    assert.equal(tool.inputSchema.required?.includes('workspace'), true);
    assert.ok(tool.description.length > 0);
  }
  assert.deepEqual(new Set(tools.map((tool) => tool.name)), new Set(TOOLS.map((tool) => tool.name)));
});

test('all thirteen tools return the CLI payload for the same workspace operation', async (t) => {
  const root = await makeWorkspace(t);
  const cliRoot = await makeWorkspace(t);
  const bundle = fixtureBundle();
  async function matches(name: string, args: Record<string, unknown>, command: string, flags: string[]): Promise<unknown> {
    const mcp = await toolResult(name, { workspace: root, ...args });
    const cli = cliResult([command, '--workspace', cliRoot, ...flags]);
    assert.deepEqual(mcp, cli);
    return mcp;
  }
  const partPath = join(root, 'upsert.json');
  writeJson(partPath, { ...bundle.parts.torso, name: 'MCP torso' });
  const patchPath = join(root, 'patch.json');
  writeJson(patchPath, { row: 0, col: 1, rows: ['!'] });
  const clipPath = join(root, 'clip.json');
  writeJson(clipPath, { op: 'set_duration', index: 0, durationMs: 150 });
  const pngPath = join(root, 'part.png');
  writeFileSync(pngPath, encodePng(2, 1, new Uint8Array([128, 128, 128, 255, 200, 150, 130, 255])));
  const symbolsPath = join(root, 'symbols.json');
  const pngSymbols = { A: ARMOR, s: SKIN };
  writeJson(symbolsPath, pngSymbols);
  const treePath = join(root, 'tree.json');
  writeJson(treePath, SIMULATOR_TREE);
  const sensorsPath = join(root, 'sensors.json');
  writeJson(sensorsPath, [{ tick: 1, simTimeMs: 16, sensors: { hit: true } }]);

  const opened = await toolResult('pxs_workspace_open', { workspace: root }) as {
    revision: number; characterId: string; partIds: string[]; actionIds: string[]; clipIds: string[];
    hasBehaviorTree: boolean; diagnostics: unknown[];
  };
  assert.equal(opened.revision, 1);
  assert.equal(opened.characterId, bundle.id);
  assert.deepEqual(opened.partIds, ['helmet', 'torso']);
  assert.deepEqual(opened.actionIds, ['idle']);
  assert.deepEqual(opened.clipIds, ['idle']);
  assert.equal(opened.hasBehaviorTree, false);
  assert.deepEqual(opened.diagnostics, []);
  assert.deepEqual(await toolResult('pxs_validate', { workspace: root }), cliResult(['validate', '--workspace', cliRoot]));

  await matches('pxs_upsert_part', { part: JSON.parse(readFileSync(partPath, 'utf8')) }, 'upsert-part', ['--file', partPath]);
  await matches('pxs_patch_part_region', { partId: 'torso', patch: { row: 0, col: 1, rows: ['!'] } }, 'patch-part-region', ['--part', 'torso', '--patch', patchPath]);
  await matches('pxs_patch_part_anchor', { partId: 'torso', x: 1, y: -1 }, 'patch-part-anchor', ['--part', 'torso', '--dx', '1', '--dy', '-1']);
  await matches('pxs_patch_clip', { clipId: 'idle', op: { op: 'set_duration', index: 0, durationMs: 150 } }, 'patch-clip', ['--clip', 'idle', '--op', clipPath]);
  await matches('pxs_import_png', { partId: 'torso', file: pngPath, symbols: pngSymbols }, 'import-png', ['--part', 'torso', '--file', pngPath, '--symbols', symbolsPath]);
  await matches('pxs_set_tree', { tree: SIMULATOR_TREE }, 'set-tree', ['--file', treePath]);

  const previewPath = join(root, 'preview.png');
  const preview = await toolResult('pxs_render_preview', { workspace: root, mode: 'single', out: previewPath, scale: 2 }) as {
    manifest: unknown; pngPath: string;
  };
  assert.equal(preview.pngPath, previewPath);
  assert.equal(existsSync(previewPath), true);
  assert.deepEqual(preview.manifest, cliResult(['render-preview', '--workspace', cliRoot, '--mode', 'single', '--out', previewPath, '--scale', '2']));

  const buildOut = join(root, 'build');
  const built = await toolResult('pxs_build', { workspace: root, out: buildOut }) as { source: string; baked: string };
  assert.deepEqual(bakedContents(built), bakedContents(cliResult(['build', '--workspace', cliRoot, '--out', buildOut]) as { source: string; baked: string }));

  await matches('pxs_checkpoint', { name: 'before undo' }, 'checkpoint', ['--name', 'before undo']);
  await matches('pxs_undo', {}, 'undo', []);
  await matches('pxs_simulate', { ticks: 4, seed: 7, sensorsFile: sensorsPath }, 'simulate', ['--ticks', '4', '--seed', '7', '--sensors', sensorsPath]);
});

test('pxs_export_aseprite and pxs_import_aseprite match CLI payloads and refuse bad inputs atomically', async (t) => {
  const bundle = conceptBundle(48);
  const root = await makeWorkspace(t, bundle);
  const cliRoot = await makeWorkspace(t, bundle);
  const out = join(root, 'idle.aseprite');
  const cliOut = join(cliRoot, 'idle.aseprite');
  const exported = await toolResult('pxs_export_aseprite', { workspace: root, out, actionId: 'idle' }) as {
    bytes: string; sha256: string;
  };
  const cliExported = cliResult(['export-aseprite', '--workspace', cliRoot, '--out', cliOut, '--action', 'idle']);
  assert.deepEqual(exported, cliExported);
  const bytes = readFileSync(out);
  assert.equal(exported.bytes, bytes.toString('base64'));
  assert.equal(exported.sha256, createHash('sha256').update(bytes).digest('hex'));
  assert.deepEqual(readFileSync(cliOut), bytes);
  const repeatOut = join(root, 'repeat.aseprite');
  const repeated = await toolResult('pxs_export_aseprite', { workspace: root, out: repeatOut, actionId: 'idle' }) as {
    bytes: string; sha256: string;
  };
  assert.deepEqual(repeated, exported);
  assert.equal((await CharacterWorkspace.open(root)).revision, 1);

  const patch = await toolResult('pxs_patch_part_region', {
    workspace: root, partId: 'body', patch: { row: 0, col: 0, rows: ['!'] },
  }) as { revision: number };
  assert.equal(patch.revision, 2);
  const dry = await toolResult('pxs_import_aseprite', {
    workspace: root, file: out, dryRun: true, expectedRevision: 2,
  }) as { dryRun: boolean; revision: number; planned: Array<{ path: string }> };
  assert.equal(dry.dryRun, true);
  assert.equal(dry.revision, 2);
  assert.ok(dry.planned.some((change) => change.path === 'character.json'));
  assert.equal((await CharacterWorkspace.open(root)).revision, 2);

  await toolResult('pxs_patch_part_region', {
    workspace: cliRoot, partId: 'body', patch: { row: 0, col: 0, rows: ['!'] },
  });
  const imported = await toolResult('pxs_import_aseprite', {
    workspace: root, file: out, expectedRevision: 2,
  }) as { revision: number; result: { warnings: string[] } };
  const cliImported = cliResult(['import-aseprite', '--workspace', cliRoot, '--file', cliOut]);
  assert.equal(imported.revision, 3);
  assert.deepEqual(imported.result.warnings, []);
  assert.deepEqual(imported, cliImported);
  const restored = (await CharacterWorkspace.open(root)).readBundle();
  assert.deepEqual(restored.parts, bundle.parts);
  assert.deepEqual(restored.clips, bundle.clips);
  assert.deepEqual(restored.actions, bundle.actions);
  assert.deepEqual(restored.palette.slots, bundle.palette.slots);

  const errorCode = (response: Record<string, unknown>): string => {
    const content = response.content as Array<{ text: string }>;
    const payload = JSON.parse(content[0].text) as { code: string };
    return payload.code;
  };
  const stale = await call('pxs_import_aseprite', { workspace: root, file: out, expectedRevision: 1 });
  assert.equal(stale.isError, true);
  assert.equal(errorCode(stale), 'STALE_REVISION');

  const badFile = join(root, 'bad.aseprite');
  writeFileSync(badFile, 'not an aseprite file');
  const beforeBad = (await CharacterWorkspace.open(root)).readBundle();
  const invalid = await call('pxs_import_aseprite', { workspace: root, file: badFile });
  assert.equal(invalid.isError, true);
  assert.equal(errorCode(invalid), 'ASEPRITE_INVALID');
  assert.equal((await CharacterWorkspace.open(root)).revision, 3);
  assert.deepEqual((await CharacterWorkspace.open(root)).readBundle(), beforeBad);

  const missingAction = await call('pxs_export_aseprite', { workspace: root, out: join(root, 'missing.aseprite'), actionId: 'missing' });
  assert.equal(missingAction.isError, true);
  assert.equal(errorCode(missingAction), 'ASEPRITE_MAPPING');
  assert.equal(existsSync(join(root, 'missing.aseprite')), false);
  assert.equal((await CharacterWorkspace.open(root)).revision, 3);
});

test('stale revisions, failed mutations and Bt errors are tool results, not JSON-RPC errors', async (t) => {
  const root = await makeWorkspace(t);
  const before = (await CharacterWorkspace.open(root)).readBundle();
  const stale = await call('pxs_upsert_part', {
    workspace: root, expectedRevision: 99, part: before.parts.torso,
  });
  assert.equal(stale.isError, true);
  const stalePayload = JSON.parse((stale.content as Array<{ text: string }>)[0].text) as { code: string; details: unknown };
  assert.equal(stalePayload.code, 'STALE_REVISION');
  assert.deepEqual(stalePayload.details, { expected: 99, actual: 1 });

  const invalid = await call('pxs_patch_part_region', {
    workspace: root, partId: 'torso', patch: { row: 0, col: 0, rows: ['AAA'] },
  });
  assert.equal(invalid.isError, true);
  assert.equal((JSON.parse((invalid.content as Array<{ text: string }>)[0].text) as { code: string }).code, 'PATCH_BOUNDS');
  assert.deepEqual((await CharacterWorkspace.open(root)).readBundle(), before);

  const invalidTree = await call('pxs_set_tree', {
    workspace: root, tree: { schema: 'pxs-gen/bt/1', id: 'bad', root: { id: 'root', type: 'sequence', children: [] } },
  });
  assert.equal(invalidTree.isError, true);
  const treePayload = JSON.parse((invalidTree.content as Array<{ text: string }>)[0].text) as { code: string; details: unknown };
  assert.ok(['BT_TREE_INVALID', 'VALIDATION_FAILED'].includes(treePayload.code));
  assert.ok(treePayload.details);

  const strict = await call('pxs_validate', { workspace: root, strict: true });
  assert.notEqual(strict.isError, true);
});

test('pxs_compose_motion composes slash VFX/events like CLI and refuses invalid specs', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-mcp-motion-'));
  const cliRoot = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-motion-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  t.after(() => rmSync(cliRoot, { recursive: true, force: true }));
  await CharacterWorkspace.create(root, await readTemplate('pro-vanguard-72'));
  await CharacterWorkspace.create(cliRoot, await readTemplate('pro-vanguard-72'));
  const specPath = resolve(REPO_ROOT, 'packages/bakery/test/fixtures/motion-slash.json');
  const spec = JSON.parse(readFileSync(specPath, 'utf8')) as Record<string, unknown>;
  spec.frameMs = 100;
  const specDir = mkdtempSync(join(tmpdir(), 'pxs-gen-mcp-motion-spec-'));
  t.after(() => rmSync(specDir, { recursive: true, force: true }));
  const changedSpecPath = join(specDir, 'changed-motion.json');
  writeJson(changedSpecPath, spec);

  const dry = await toolResult('pxs_compose_motion', {
    workspace: root, spec, expectedRevision: 1, dryRun: true,
  }) as { dryRun: boolean; revision: number; planned: unknown[]; result: unknown };
  assert.equal(dry.dryRun, true);
  assert.equal(dry.revision, 1);
  assert.ok(dry.planned.some((change) => (change as { path: string }).path === 'parts/vfx_slash.json'));
  assert.equal((await CharacterWorkspace.open(root)).revision, 1);

  const invalid = await call('pxs_compose_motion', { workspace: root, spec: { ...spec, frameCount: 0 } });
  assert.equal(invalid.isError, true);
  const invalidPayload = JSON.parse((invalid.content as Array<{ text: string }>)[0].text) as { code: string };
  assert.equal(invalidPayload.code, 'MOTION_INPUT_INVALID');
  assert.equal((await CharacterWorkspace.open(root)).revision, 1);

  const stale = await call('pxs_compose_motion', { workspace: root, spec, expectedRevision: 99 });
  assert.equal(stale.isError, true);
  const stalePayload = JSON.parse((stale.content as Array<{ text: string }>)[0].text) as { code: string };
  assert.equal(stalePayload.code, 'STALE_REVISION');
  assert.equal((await CharacterWorkspace.open(root)).revision, 1);

  const mcp = await toolResult('pxs_compose_motion', { workspace: root, spec }) as {
    revision: number;
    warnings: Array<{ code: string; target: string; id: string; atMs: number; deltaMs: number }>;
    result: { actionId: string; clipId: string; frameCount: number; eventIds: string[]; vfxPartId: string };
  };
  assert.equal(mcp.revision, 2);
  assert.ok(
    mcp.warnings.some((warning) => warning.code === 'TIME_OFFSET_CHANGED'
      && warning.target === 'volume' && warning.id === 'slash-hitbox' && warning.atMs === 96 && warning.deltaMs === 4),
    `MCP surfaces the volume offset warning: ${JSON.stringify(mcp.warnings)}`,
  );
  assert.deepEqual(mcp.result, {
    actionId: 'slash',
    clipId: 'slash-motion',
    frameCount: 5,
    eventIds: ['hitstop-slash', 'shake-slash'],
    vfxPartId: 'vfx_slash',
  });
  const cli = cliResult(['compose-motion', '--workspace', cliRoot, '--spec', changedSpecPath]);
  assert.deepEqual(mcp, cli);
  const bundle = (await CharacterWorkspace.open(root)).readBundle();
  assert.equal(bundle.equipment.vfx, 'vfx_slash');
  assert.deepEqual(bundle.parts.vfx_slash.visibility, { whenActionTags: ['slash'] });
  assert.equal(bundle.clips['slash-motion']?.frames[2]?.sockets.vfx?.pose, 'f0');
  assert.equal(bundle.clips['slash-motion']?.frames[0]?.sockets.vfx?.hidden, true);
  assert.deepEqual(bundle.actions.slash.events?.map((event) => event.id), ['hitstop-slash', 'shake-slash']);
});

test('pxs_patch_clip accepts replace_frames like the CLI', async (t) => {
  const root = await makeWorkspace(t);
  const cliRoot = await makeWorkspace(t);
  const frames = [{ durationMs: 150, sockets: {} }, { durationMs: 80, sockets: {} }, { durationMs: 100, sockets: {} }];
  const opPath = join(root, 'clip.json');
  writeJson(opPath, { op: 'replace_frames', frames });
  const mcp = await toolResult('pxs_patch_clip', { workspace: root, clipId: 'idle', op: { op: 'replace_frames', frames } }) as {
    revision: number; result: { frames: Array<{ durationMs: number }> };
  };
  const cli = cliResult(['patch-clip', '--workspace', cliRoot, '--clip', 'idle', '--op', opPath]);
  assert.deepEqual(mcp, cli);
  assert.equal(mcp.revision, 2);
  assert.deepEqual(mcp.result.frames.map((frame) => frame.durationMs), [150, 80, 100]);
});

test('pxs_patch_clip rejects unknown ops without changing the revision', async (t) => {
  const root = await makeWorkspace(t);
  const before = (await CharacterWorkspace.open(root)).readBundle();
  const response = await call('pxs_patch_clip', { workspace: root, clipId: 'idle', op: { op: 'bogus' } });
  assert.equal(response.isError, true);
  const payload = JSON.parse((response.content as Array<{ text: string }>)[0].text) as { code: string };
  assert.equal(payload.code, 'INPUT_INVALID');
  assert.equal((await CharacterWorkspace.open(root)).revision, 1);
  assert.deepEqual((await CharacterWorkspace.open(root)).readBundle(), before);
});

test('pxs_import_png rejects malformed symbol tables as input errors', async (t) => {
  const root = await makeWorkspace(t);
  const pngPath = `${root}/symbols.png`;
  writeFileSync(pngPath, encodePng(1, 1, new Uint8Array([128, 128, 128, 255])));
  for (const symbols of [{ A: 1 }, { A: [1, 2, 3] }]) {
    const response = await call('pxs_import_png', { workspace: root, partId: 'torso', file: pngPath, symbols });
    assert.equal(response.isError, true);
    const payload = JSON.parse((response.content as Array<{ text: string }>)[0].text) as { code: string };
    assert.equal(payload.code, 'INPUT_INVALID');
    assert.equal((await CharacterWorkspace.open(root)).revision, 1);
  }
});

test('dry-run mutations return plans without changing the revision', async (t) => {
  const root = await makeWorkspace(t);
  const before = (await CharacterWorkspace.open(root)).readBundle();
  const result = await toolResult('pxs_upsert_part', {
    workspace: root, dryRun: true, expectedRevision: 1, part: { ...before.parts.torso, name: 'Planned' },
  }) as { dryRun: boolean; revision: number; planned: unknown[]; result: { name: string } };
  assert.equal(result.dryRun, true);
  assert.equal(result.revision, 1);
  assert.equal(result.planned.length, 1);
  assert.equal(result.result.name, 'Planned');
  assert.equal((await CharacterWorkspace.open(root)).revision, 1);
  assert.deepEqual((await CharacterWorkspace.open(root)).readBundle(), before);
});

test('pxs_import_png concept mode supports adaptive default, palette option and craft gates', async (t) => {
  const root = await makeWorkspace(t, conceptBundle(128));
  const pngPath = join(root, 'concept.png');
  writeFileSync(pngPath, syntheticConceptPng());
  const adaptive = await toolResult('pxs_import_png', {
    workspace: root, partId: 'body', file: pngPath, mode: 'concept', targetSize: 128,
  }) as { revision: number; result: { width: number; height: number; report: { colorMode: string }; symbols: Record<string, unknown> } };
  assert.equal(adaptive.revision, 2);
  assert.equal(adaptive.result.width, 128);
  assert.equal(adaptive.result.height, 128);
  assert.equal(adaptive.result.report.colorMode, 'adaptive');
  assert.ok(Object.keys(adaptive.result.symbols).length > 0);

  const palette = await toolResult('pxs_import_png', {
    workspace: root, partId: 'body', file: pngPath, mode: 'concept', targetSize: 128, colorMode: 'palette',
  }) as { revision: number; result: { report: { colorMode: string } } };
  assert.equal(palette.revision, 3);
  assert.equal(palette.result.report.colorMode, 'palette');

  for (const extra of [{ targetSize: 128 }, { allowedSlots: ['head', 'torso'] }, { colorMode: 'palette' }, { craft: false }]) {
    const refused = await call('pxs_import_png', { workspace: root, partId: 'body', file: pngPath, ...extra });
    assert.equal(refused.isError, true, JSON.stringify(extra));
    const refusedPayload = JSON.parse((refused.content as Array<{ text: string }>)[0].text) as { code: string };
    assert.equal(refusedPayload.code, 'INPUT_INVALID', JSON.stringify(extra));
  }
  assert.equal((await CharacterWorkspace.open(root)).revision, 3);

  const before = (await CharacterWorkspace.open(root)).readBundle();
  const faceGuard = await call('pxs_import_png', {
    workspace: root, partId: 'body', file: pngPath, mode: 'concept', targetSize: 128, faceGuard: 'semantic',
  });
  assert.equal(faceGuard.isError, true);
  const faceGuardError = JSON.parse((faceGuard.content as Array<{ text: string }>)[0].text) as { code: string };
  assert.equal(faceGuardError.code, 'PATCH_SHAPE');

  const badSlot = await call('pxs_import_png', {
    workspace: root, partId: 'body', file: pngPath, mode: 'concept', targetSize: 128, allowedSlots: ['nope'],
  });
  assert.equal(badSlot.isError, true);
  assert.equal((JSON.parse((badSlot.content as Array<{ text: string }>)[0].text) as { code: string }).code, 'IMPORT_SLOT_UNKNOWN');

  const failed = await call('pxs_import_png', {
    workspace: root, partId: 'body', file: pngPath, mode: 'concept', targetSize: 48, colorMode: 'palette',
  });
  assert.equal(failed.isError, true);
  const failedPayload = JSON.parse((failed.content as Array<{ text: string }>)[0].text) as {
    code: string; details: { audit?: { passed?: boolean } };
  };
  assert.equal(failedPayload.code, 'CRAFT_GATE_FAILED');
  assert.equal(failedPayload.details.audit?.passed, false);
  assert.equal((await CharacterWorkspace.open(root)).revision, 3);
  assert.deepEqual((await CharacterWorkspace.open(root)).readBundle(), before);
});

test('pxs_audit_craft and pxs_validate craft enforce gates and return audits', async (t) => {
  const goodRoot = await makeWorkspace(t, conceptBundle(48));
  const audit = await toolResult('pxs_audit_craft', { workspace: goodRoot, strict: true }) as {
    schema: string; passed: boolean; actions: Record<string, { passed: boolean }>;
  };
  assert.equal(audit.schema, 'pxs-gen/craft-bundle-audit/1');
  assert.equal(audit.passed, true);
  assert.equal(audit.actions.idle.passed, true);

  const goodValidation = await toolResult('pxs_validate', { workspace: goodRoot, strict: true, craft: true }) as {
    ok: boolean; craft?: { passed: boolean };
  };
  assert.equal(goodValidation.ok, true);
  assert.equal(goodValidation.craft?.passed, true);
  assert.equal((await CharacterWorkspace.open(goodRoot)).revision, 1);

  const badRoot = await makeWorkspace(t, fixtureBundle());
  const failed = await call('pxs_audit_craft', { workspace: badRoot });
  assert.equal(failed.isError, true);
  const failedPayload = JSON.parse((failed.content as Array<{ text: string }>)[0].text) as {
    code: string; details: { audit?: { passed?: boolean } };
  };
  assert.equal(failedPayload.code, 'CRAFT_GATE_FAILED');
  assert.equal(failedPayload.details.audit?.passed, false);

  const badValidation = await toolResult('pxs_validate', { workspace: badRoot, craft: true }) as {
    ok: boolean; craft?: { passed: boolean };
  };
  assert.equal(badValidation.ok, false);
  assert.equal(badValidation.craft?.passed, false);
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

test('stdio accepts line input and writes no response for notifications or protocol failures to stderr', async (t) => {
  const root = await makeWorkspace(t);
  const lines = [
    '{bad json',
    JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }),
    JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'pxs_workspace_open', arguments: { workspace: root } } }),
    JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'not-an-unknown-notification' }),
  ];
  const child = spawnSync(process.execPath, [SERVER_BIN], {
    cwd: REPO_ROOT, encoding: 'utf8', input: `${lines.join('\n')}\n`,
  });
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stderr, '');
  const responses = child.stdout.trim().split('\n').map((line) => JSON.parse(line) as { id?: number; error?: { code: number } });
  assert.equal(responses.length, 4);
  assert.equal(responses[0].error?.code, -32700);
  assert.equal(responses[1].id, 1);
  assert.equal(responses[2].id, 2);
  assert.equal(responses[3].error?.code, -32601);
});
