import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { compileV2Character } from '@pxs-gen/pixel';
import { canonicalStringify, type V2Bundle } from '@pxs-gen/protocol';
import { CharacterWorkspace, readBuild } from '@pxs-gen/workspace';

import { part } from '../../workspace/test/fixtures.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const SKILL_PATH = resolve(REPO_ROOT, 'skills/pxs-character-gen/SKILL.md');
const SHIPPED_COMMANDS = ['build', 'checkpoint', 'export', 'guide', 'import', 'init', 'preview', 'render', 'simulate', 'slice', 'undo', 'validate'];
const SHIPPED_TOOLS = ['pxs_build', 'pxs_checkpoint', 'pxs_export', 'pxs_init', 'pxs_preview', 'pxs_render', 'pxs_undo', 'pxs_validate'];

interface SimulateOutput {
  actionId: string;
  ticks: number;
  samples: Array<{ frameIndex: number; elapsedMs: number; finished: boolean }>;
  transitions: Array<{ tick: number; frameIndex?: number; fromFrameIndex: number; toFrameIndex: number }>;
}

interface CheckpointPayload {
  id: string;
  name: string | null;
  revision: number;
  files: string[];
}

function runCli(args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function runOk<T>(args: string[]): T {
  const child = runCli(args);
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const output: unknown = JSON.parse(child.stdout);
  assert.equal(child.stdout, `${canonicalStringify(output)}\n`);
  return output as T;
}

function tempDir(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-skill-workflow-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test('Skill documents only the shipped delta-only 2.0 commands, tools, closed vocabulary and Viewer drop workflow', () => {
  const text = readFileSync(SKILL_PATH, 'utf8');
  assert.match(text, /starter-humanoid/);
  assert.match(text, /humanoid-64/);
  assert.match(text, /pxs-gen\/2\.0/);
  assert.match(text, /actionLib/);
  assert.match(text, /2\.0\.0/);
  assert.match(text, /28 (?:locked |preset )?actions/i);
  assert.match(text, /pose/i);
  assert.match(text, /slot/i);
  assert.match(text, /Viewer/);
  assert.match(text, /drop/i);
  assert.match(text, /ActionExtension|actionExtensions/);
  assert.match(text, /3-tone/);
  assert.match(text, /6-tone ramps/);
  assert.match(text, /materials/);
  assert.match(text, /symbols/);
  assert.match(text, /REQUIRED_LAYER_POSES/);
  assert.match(text, /qa-fidelity/);
  assert.match(text, /__PXS_VIEWER_DIAGNOSTICS__/);
  for (const character of ['starter-humanoid', 'knight', 'mage', 'rogue', 'engineer', 'archer']) {
    assert.ok(text.includes(character), `Skill documents ${character}`);
  }
  assert.doesNotMatch(text, /4\.9\s*\/\s*5|10\s*\/\s*10|neutral-palette|\bblind\b|auto-cycle/i);

  const documentedCommands = [...new Set([...text.matchAll(/pxs-gen ([a-z][a-z-]*)/g)].map((match) => match[1]!))].sort();
  assert.deepEqual(documentedCommands, SHIPPED_COMMANDS);
  const documentedTools = [...new Set([...text.matchAll(/pxs_[a-z_]+/g)].map((match) => match[0]))].sort();
  assert.deepEqual(documentedTools, SHIPPED_TOOLS);

  const forbidden = /pro-vanguard|bake-character|pxs_bake_character|audit-craft|render-preview|export-aseprite|import-aseprite|patch-clip|compose-motion|set-tree|upsert-part|patch-part-region|patch-part-anchor|import-png|fixtures\/templates|multi-tier|tier|pxs-gen\/1\.0|behavior tree|18 tools|BakedCharacterBank|validateBundle/i;
  const match = forbidden.exec(text);
  assert.equal(match, null, `Skill retains obsolete guidance "${match?.[0] ?? ''}"`);
});

test('fresh starter-humanoid delta workflow executes every documented CLI gate', async (t: TestContext) => {
  const root = join(tempDir(t), 'workspace');

  const initialized = runOk<{ template: string; revision: number; checkpoints: CheckpointPayload[] }>(['init', root]);
  assert.equal(initialized.template, 'humanoid-64');
  assert.equal(initialized.revision, 1);
  assert.deepEqual(initialized.checkpoints, [{ id: 'checkpoint-1', name: 'init', revision: 1, files: ['character.json'] }]);
  const starter = JSON.parse(readFileSync(join(root, 'character.json'), 'utf8')) as V2Bundle;
  assert.equal(starter.id, 'starter-humanoid');
  assert.equal(starter.base, 'humanoid-64');
  assert.equal(starter.actionLib, '2.0.0');
  for (const slot of ['head', 'torso', 'bust', 'arms', 'legs', 'hair'] as const) {
    assert.ok(starter.parts[slot], `starter bundle includes ${slot}`);
  }

  const strictClean = runOk<{ ok: boolean; issues: unknown[] }>(['validate', root, '--strict']);
  assert.deepEqual(strictClean, { ok: true, issues: [] });

  // Delta-only authoring: add one equipment slot on top of the immutable base.
  const authored: V2Bundle = {
    ...starter,
    palette: {
      ...starter.palette,
      slotRamps: { ...starter.palette.slotRamps, chest: 'tunic' },
    },
    parts: {
      ...starter.parts,
      chest: part('starter-chest', 'chest', ['111', '111'], [1, 1]),
    },
    equipment: { ...starter.equipment, chest: 'starter-chest' },
  };
  assert.equal(authored.base, 'humanoid-64');
  assert.equal(authored.actionLib, '2.0.0');
  writeFileSync(join(root, 'character.json'), canonicalStringify(authored), 'utf8');
  assert.deepEqual(runOk<{ ok: boolean; issues: unknown[] }>(['validate', root, '--strict']), { ok: true, issues: [] });

  writeFileSync(join(root, 'character.json'), JSON.stringify({ ...authored, clips: {} }), 'utf8');
  const invalid = runCli(['validate', root]);
  assert.equal(invalid.status, 3, invalid.stderr);
  const invalidResult = JSON.parse(invalid.stdout) as { ok: boolean; issues: Array<{ code: string; path: string }> };
  assert.equal(invalidResult.ok, false);
  assert.ok(invalidResult.issues.some((issue) => issue.code === 'V2_FIELD_FORBIDDEN' && issue.path === '/clips'));
  writeFileSync(join(root, 'character.json'), canonicalStringify(authored), 'utf8');

  const workspace = await CharacterWorkspace.open(root);
  const renderOut = join(root, '.pxs-gen', 'previews', 'idle-0.png');
  const manifest = runOk<{ schema: string; actionId: string; frameIndex: number }>([
    'render', root, '--action', 'idle', '--frame', '0', '--out', renderOut,
  ]);
  const expectedPreview = workspace.renderPreview({ mode: 'single', actionId: 'idle', frameIndex: 0 });
  assert.deepEqual(manifest, expectedPreview.manifest);
  assert.equal(manifest.schema, 'pxs-gen/spatial-manifest/2.0');
  assert.equal(readFileSync(renderOut).subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.deepEqual(readFileSync(renderOut), Buffer.from(expectedPreview.png));

  const out = join(root, 'dist');
  const built = runOk<{ source: string; build: string }>(['build', root, '--out', out]);
  assert.equal(built.source, join(out, 'character.json'));
  assert.equal(built.build, join(out, 'character.build.json'));
  assert.equal(readFileSync(built.source, 'utf8'), canonicalStringify(authored));
  const artifact = await readBuild(built.build);
  assert.equal(artifact.schema, 'pxs-gen/build/2.0');
  assert.equal(artifact.contentHash, compileV2Character(authored, { facing: 'e' }).contentHash);
  assert.ok(artifact.frames.idle.frames.length > 0);
  const repeatedOut = join(root, 'dist-repeat');
  runOk<{ source: string; build: string }>(['build', root, '--out', repeatedOut]);
  assert.equal(readFileSync(built.build, 'utf8'), readFileSync(join(repeatedOut, 'character.build.json'), 'utf8'));

  const checkpoint = runOk<CheckpointPayload>(['checkpoint', root, '--message', 'aligned']);
  assert.deepEqual(checkpoint, { id: 'checkpoint-2', name: 'aligned', revision: 2, files: ['character.json'] });
  assert.deepEqual(
    (await CharacterWorkspace.open(root)).listCheckpoints().map((entry) => [entry.id, entry.name, entry.revision]),
    [['checkpoint-1', 'init', 1], ['checkpoint-2', 'aligned', 2]],
  );
  await workspace.upsertPart(part('head', 'head', ['1']));
  const undone = runOk<{ revision: number; result: { restored: { id: string } } }>(['undo', root]);
  assert.equal(undone.revision, 4);
  assert.equal(undone.result.restored.id, checkpoint.id);
  const restored = await CharacterWorkspace.open(root);
  assert.equal(restored.readBundle().parts.head?.id, 'starter-head');
  assert.equal(restored.readBundle().parts.chest?.id, 'starter-chest');
  assert.deepEqual(restored.validate({ strict: true }), { ok: true, issues: [] });
  const initial = await workspace.undo('checkpoint-1');
  assert.equal(initial.dryRun, false);
  if (initial.dryRun) return;
  assert.equal(initial.revision, 5);
  assert.equal(readFileSync(join(root, 'character.json'), 'utf8'), canonicalStringify(starter));
  assert.deepEqual((await CharacterWorkspace.open(root)).validate({ strict: true }), { ok: true, issues: [] });

  const simulateArgs = [
    'simulate', '--bundle', join(out, 'character.json'), '--ticks', '300', '--seed', '42', '--strict',
  ];
  const firstSimulation = runCli(simulateArgs);
  assert.equal(firstSimulation.status, 0, firstSimulation.stderr);
  const simulated = JSON.parse(firstSimulation.stdout) as SimulateOutput;
  assert.equal(firstSimulation.stdout, `${canonicalStringify(simulated)}\n`);
  assert.equal(simulated.ticks, 300);
  assert.equal(simulated.samples.length, 300);
  assert.ok(simulated.transitions.length > 0);
  const repeatedChild = runCli(simulateArgs);
  assert.equal(repeatedChild.status, 0, repeatedChild.stderr);
  assert.equal(repeatedChild.stdout, firstSimulation.stdout);

  const workspaceSimulation = runOk<SimulateOutput>(['simulate', '--workspace', root, '--ticks', '20']);
  assert.equal(workspaceSimulation.samples.length, 20);
});

test('documented preview gate serves the static Viewer build and closes cleanly', { timeout: 15_000 }, async (t: TestContext) => {
  const distDir = await mkdtemp(join(tmpdir(), 'pxs-gen-skill-preview-'));
  t.after(() => rm(distDir, { recursive: true, force: true }));
  await mkdir(join(distDir, 'runtime', 'src'), { recursive: true });
  await writeFile(join(distDir, 'runtime', 'src', 'index.js'), 'export const runtimeFixture = true;\n', 'utf8');
  const child = spawn(process.execPath, [CLI_BIN, 'preview', '--port', '0', '--dist', distDir], {
    cwd: REPO_ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk: string) => { stderr += chunk; });
  t.after(() => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  });
  const lines = createInterface({ input: child.stdout });
  const first = await lines[Symbol.asyncIterator]().next();
  lines.close();
  const url = typeof first.value === 'string' ? first.value.trim() : '';
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/$/, stderr || 'preview did not print a URL');
  const page = await fetch(url);
  assert.equal(page.status, 200);
  child.kill('SIGTERM');
  const [code] = await once(child, 'exit');
  assert.equal(code, 0, stderr);
});
