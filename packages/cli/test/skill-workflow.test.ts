import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { canonicalStringify } from '@pxs-gen/protocol';
import type { CharacterBundle, PartAsset } from '@pxs-gen/protocol';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');

interface MutationOutput {
  dryRun: false;
  revision: number;
  changes: Array<{ path: string; kind: string }>;
  warnings: unknown[];
  result: unknown;
}

interface ValidationOutput {
  ok: boolean;
  issues: Array<{ code: string; severity: string }>;
}

interface ManifestOutput {
  schema: string;
  revision: number;
  mode: string;
  scale: number;
  width: number;
  height: number;
  partAnchorPx: Record<string, { x: number; y: number; cell: [number, number] }>;
  occupiedBBoxPx: { parts: Record<string, { x0: number; y0: number; x1: number; y1: number }> };
  cellMap: { frames: Record<string, Array<{ x: number; y: number }>> };
}

interface SimulationOutput {
  tickCount: number;
  eventHash: string;
  stats: { playActionIntents: number; duplicateTriggers: number; rejectedIntents: number };
}

function runCli(args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function runOk<T>(args: string[]): T {
  const child = runCli(args);
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const output = JSON.parse(child.stdout) as T;
  assert.equal(child.stdout, `${canonicalStringify(output)}\n`);
  return output;
}

function tempDir(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-skill-workflow-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function assertPng(path: string, width: number, height: number): void {
  const png = readFileSync(path);
  assert.equal(png.toString('ascii', 1, 4), 'PNG');
  assert.equal(png.readUInt32BE(16), width);
  assert.equal(png.readUInt32BE(20), height);
}

function assertInsideFrame(rect: { x0: number; y0: number; x1: number; y1: number }, width: number, height: number): void {
  assert.ok(rect.x0 >= 0 && rect.y0 >= 0 && rect.x1 <= width && rect.y1 <= height, JSON.stringify(rect));
}

test('F16 skill workflow gates run end to end on fresh synthetic data', (t: TestContext) => {
  const skill = readFileSync(join(REPO_ROOT, 'skills/pxs-character-gen/SKILL.md'), 'utf8');
  const frontmatter = /^---\n([\s\S]*?)\n---/.exec(skill)?.[1];
  assert.ok(frontmatter, 'SKILL.md needs frontmatter');
  assert.match(frontmatter, /^name: pxs-character-gen$/m);
  const description = /^description:\s*(.+)$/m.exec(frontmatter)?.[1] ?? '';
  for (const trigger of ['creat', 'generat', 'edit', 'character workspace', 'pixel', 'voxel', 'template', 'concept-imported']) {
    assert.ok(description.toLowerCase().includes(trigger), `description missing trigger ${trigger}`);
  }
  for (let step = 1; step <= 6; step += 1) assert.match(skill, new RegExp(`^## Step ${step}\\b`, 'm'));
  assert.match(skill, /60-30-10/);
  assert.match(skill, /pro-vanguard-48[\s\S]*pro-vanguard-72[\s\S]*pro-vanguard-128[\s\S]*pro-vanguard-256/);
  assert.match(skill, /--mode concept[\s\S]{0,200}--color-mode adaptive/);
  assert.match(skill, /starter-humanoid[^\n]*legacy 16×16 template/i);
  assert.doesNotMatch(skill, /--face-guard|template-only|never hand-written/i);
  for (const command of [
    'pxs-gen init <dir> --template pro-vanguard-<48|72|128|256>',
    'pxs-gen import-png --workspace <dir> --part <part-id> --file <concept.png> --mode concept --target-size <48|72|128|256> --color-mode adaptive',
    'pxs-gen bake-character --spec <rig.spec.json> --out <dir>',
    'pxs-gen compose-motion --workspace <dir> --spec <motion.json>',
    'pxs-gen validate --workspace <dir> --strict --craft',
    'pxs-gen simulate --workspace <dir> --ticks 300 --seed 42 --strict',
    'pxs-gen audit-craft --workspace <dir> --strict --json',
    'pxs-gen render-preview --mode part_aligned --part <id> --scale 8',
    'pxs-gen render-preview --mode inspect',
    'pxs-gen checkpoint --name aligned --workspace <dir>',
    'pxs-gen build --out <dir>/dist --workspace <dir>',
    'pxs-gen export-aseprite --workspace <dir> --out <file.aseprite> --action <id>',
    'pxs-gen import-aseprite --workspace <dir> --file <file.aseprite>',
    'node --test test/starter-standalone.test.ts',
  ]) assert.ok(skill.includes(command), `SKILL.md missing gate command: ${command}`);

  const root = tempDir(t);
  const workspace = join(root, 'workspace');
  const initialized = runOk<{
    path: string;
    template: string;
    revision: number;
    checkpoints: Array<{ id: string; name: string | null; revision: number }>;
  }>(['init', '--template', 'starter-humanoid', workspace]);
  assert.equal(initialized.path, workspace);
  assert.equal(initialized.template, 'starter-humanoid');
  assert.equal(initialized.revision, 1);
  assert.deepEqual(initialized.checkpoints.map(({ id, name }) => ({ id, name })), [{ id: 'checkpoint-1', name: 'init' }]);

  const part: PartAsset = {
    id: 'badge',
    name: 'Workflow badge',
    slot: 'head',
    representations: {
      'pxs-2d': {
        anchor: [2, 3],
        noOutline: true,
       symbols: { x: { kind: 'ink', rgba: [120, 80, 200, 255] } },
        grid: ['....', '.xx.', '.xx.', '....'],
      },
    },
  };
  const partPath = join(root, 'badge.json');
  writeFileSync(partPath, JSON.stringify(part));
  const upserted = runOk<MutationOutput>(['upsert-part', '--workspace', workspace, '--file', partPath]);
  assert.equal(upserted.dryRun, false);
  assert.equal(upserted.revision, 2);
  assert.ok(upserted.changes.some((change) => change.path === 'parts/badge.json' && change.kind === 'create'));

  const patchPath = join(root, 'badge-patch.json');
  writeFileSync(patchPath, JSON.stringify({ row: 1, col: 1, rows: ['x.'] }));
  const patched = runOk<MutationOutput>(['patch-part-region', '--workspace', workspace, '--part', 'badge', '--patch', patchPath]);
  assert.equal(patched.revision, 3);
  assert.ok(patched.changes.some((change) => change.path === 'parts/badge.json' && change.kind === 'update'));
  const storedPart = JSON.parse(readFileSync(join(workspace, 'parts/badge.json'), 'utf8')) as PartAsset;
  const representation = storedPart.representations['pxs-2d'];
  assert.ok(representation && typeof representation === 'object' && 'grid' in representation);
  assert.ok(Array.isArray(representation.grid));
  assert.deepEqual(representation.grid, ['....', '.x..', '.xx.', '....']);

  const validated = runOk<ValidationOutput>(['validate', '--strict', '--workspace', workspace]);
  assert.equal(validated.ok, true);
  assert.deepEqual(validated.issues.filter((issue) => ['RAGGED_ROW', 'UNKNOWN_SYMBOL', 'POSE_DRIFT'].includes(issue.code)), []);

  const alignedPng = join(root, 'badge-aligned.png');
  const alignedJson = join(root, 'badge-aligned.json');
  const aligned = runOk<ManifestOutput>([
    'render-preview', '--mode', 'part_aligned', '--part', 'badge', '--scale', '8',
    '--workspace', workspace, '--out', alignedPng, '--manifest', alignedJson,
  ]);
  assert.equal(aligned.schema, 'pxs-gen/spatial-manifest/1');
  assert.equal(aligned.mode, 'part_aligned');
  assert.equal(aligned.scale, 8);
  assert.deepEqual(JSON.parse(readFileSync(alignedJson, 'utf8')), aligned);
  assert.ok(aligned.partAnchorPx.badge);
  assert.ok(aligned.occupiedBBoxPx.parts.badge);
  assertInsideFrame(aligned.occupiedBBoxPx.parts.badge, aligned.width, aligned.height);
  assertPng(alignedPng, aligned.width, aligned.height);

  const anchored = runOk<MutationOutput>(['patch-part-anchor', '--workspace', workspace, '--part', 'badge', '--dx', '1', '--dy', '0']);
  assert.equal(anchored.revision, 4);
  const corrected = runOk<ManifestOutput>([
    'render-preview', '--mode', 'part_aligned', '--part', 'badge', '--scale', '8',
    '--workspace', workspace, '--out', alignedPng, '--manifest', alignedJson,
  ]);
  assert.deepEqual(corrected.partAnchorPx.badge.cell, [aligned.partAnchorPx.badge.cell[0] - 1, aligned.partAnchorPx.badge.cell[1]]);
  assertInsideFrame(corrected.occupiedBBoxPx.parts.badge, corrected.width, corrected.height);
  assertPng(alignedPng, corrected.width, corrected.height);

  const inspectPng = join(root, 'inspect.png');
  const inspectJson = join(root, 'inspect.json');
  const inspected = runOk<ManifestOutput>([
    'render-preview', '--mode', 'inspect', '--workspace', workspace,
    '--out', inspectPng, '--manifest', inspectJson,
  ]);
  assert.equal(inspected.mode, 'inspect');
  assert.ok(inspected.cellMap.frames.idle.length > 0);
  assert.deepEqual(JSON.parse(readFileSync(inspectJson, 'utf8')), inspected);
  assertPng(inspectPng, inspected.width, inspected.height);

  const checkpoint = runOk<{ id: string; name: string | null; revision: number; files: string[] }>([
    'checkpoint', '--name', 'aligned', '--workspace', workspace,
  ]);
  assert.equal(checkpoint.id, 'checkpoint-4');
  assert.equal(checkpoint.name, 'aligned');
  assert.equal(checkpoint.revision, 4);
  assert.ok(checkpoint.files.includes('parts/badge.json'));
  const revisionFile = JSON.parse(readFileSync(join(workspace, '.pxs-gen/revision.json'), 'utf8')) as { revision: number };
  assert.equal(revisionFile.revision, 5);

  const simulation = runOk<SimulationOutput>(['simulate', '--workspace', workspace, '--ticks', '300', '--seed', '42', '--strict']);
  assert.equal(simulation.tickCount, 300);
  assert.equal(simulation.stats.duplicateTriggers, 0);
  assert.equal(simulation.stats.rejectedIntents, 0);
  assert.equal(typeof simulation.eventHash, 'string');

  const finalValidation = runOk<ValidationOutput>(['validate', '--strict', '--workspace', workspace]);
  assert.equal(finalValidation.ok, true);
  assert.deepEqual(finalValidation.issues.filter((issue) => issue.severity === 'error'), []);

  const out = join(workspace, 'dist');
  const built = runOk<{ source: string; baked: string }>(['build', '--workspace', workspace, '--out', out]);
  assert.equal(built.source, join(out, 'character.source.json'));
  assert.equal(built.baked, join(out, 'character.baked.json'));
  assert.ok(existsSync(built.source));
  assert.ok(existsSync(built.baked));
  const bundle = JSON.parse(readFileSync(built.source, 'utf8')) as CharacterBundle;
  assert.ok(bundle.parts.badge);
  const baked = JSON.parse(readFileSync(built.baked, 'utf8')) as { schema: string };
  assert.equal(baked.schema, 'pxs-gen/baked-json/1');
});
