import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { validateBundle } from '@pxs-gen/protocol';
import type { DirectionId } from '@pxs-gen/protocol';
import { TIER_DETAIL, craftFramesFromBundle, detectNaiveUpscale, measureDetailDensity } from '@pxs-gen/craft';
import type { CraftFrame } from '@pxs-gen/craft';
import { simulateBehaviorTree } from '@pxs-gen/runtime';
import type { BehaviorTreeSpec } from '@pxs-gen/runtime';
import { CharacterWorkspace } from '@pxs-gen/workspace';

import {
  BAKE_ACTIONS,
  TIER_PROJECTION,
  assertVoxProjectionCorrespondence,
  bakeCharacter,
  bakeToBundle,
  validateBakeSpec,
  type BakeActionId,
  type BakeResult,
  type BakeRigSpec,
} from '../src/index.ts';
import { callTool, toolFailure } from '../../mcp/src/tools.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const FIXTURE_PATH = resolve(REPO_ROOT, 'packages/bakery/test/fixtures/rig-vanguard.json');
const fixture = JSON.parse(readFileSync(FIXTURE_PATH, 'utf8')) as BakeRigSpec;

const bailes = new Map<string, BakeResult>();

function baked(tier: BakeRigSpec['tier'], facing: BakeRigSpec['facing'], actions: readonly BakeActionId[]): BakeResult {
  const key = `${tier}:${facing}:${actions.join(',')}`;
  const cached = bailes.get(key);
  if (cached) return cached;
  const spec = validateBakeSpec({ ...fixture, tier, facing, actions });
  const result = bakeCharacter(spec);
  bailes.set(key, result);
  return result;
}

function upscaleFrame(low: CraftFrame, k: number): CraftFrame {
  const width = low.width * k;
  const height = low.height * k;
  const rgba = new Uint8Array(width * height * 4);
  const material: Array<string | null> = new Array<string | null>(width * height);
  const shade: Array<number | null> = new Array<number | null>(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const source = Math.floor(y / k) * low.width + Math.floor(x / k);
      const target = y * width + x;
      rgba.set(low.rgba.subarray(source * 4, source * 4 + 4), target * 4);
      material[target] = low.material[source] ?? null;
      shade[target] = low.shade[source] ?? null;
    }
  }
  return { width, height, rgba, material, shade };
}

test('vox-3d emission covers rest and every non-rest action frame with canonical cells', () => {
  const result = baked(72, '8dir', [...BAKE_ACTIONS]);
  const tier = 72;
  let frameKeys = 0;
  for (const [partId, part] of Object.entries(result.bundle.parts)) {
    const representations = part.representations as Record<string, { voxelSize: number; pivot: number[]; voxels: unknown[] }>;
    const rest = representations['vox-3d'];
    assert.ok(rest, `${partId} has rest vox-3d`);
    assert.equal(rest.voxelSize, 1 / tier);
    assert.deepEqual(rest.pivot, [0, 0, 0]);
    assert.ok(rest.voxels.length > 0, `${partId} has voxels`);
    for (const voxel of rest.voxels) {
      assert.ok(Array.isArray(voxel) && voxel.length === 4, `${partId} voxel tuple shape`);
      const [x, y, z, slot] = voxel as [number, number, number, string];
      assert.ok(Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(z));
      assert.ok(x >= 0 && x < tier && y >= 0 && y < tier && z >= 0 && z < tier);
      assert.equal(slot, part.slot);
    }
    const frameReps = Object.keys(representations).filter((key) => key.startsWith('vox-3d@'));
    frameKeys += frameReps.length;
    // Rest frames reuse the rest representation; non-rest frames have their own key.
    assert.equal(representations[`vox-3d@${'idle'}.0`], undefined);
    assert.ok(representations['vox-3d@attack.1'], `${partId} has attack.1 voxels`);
    for (const key of frameReps) {
      assert.equal(representations[key]?.voxelSize, 1 / tier);
      assert.ok(Array.isArray(representations[key]?.voxels));
    }
  }
  assert.ok(frameKeys > 0);
  assert.doesNotThrow(() => assertVoxProjectionCorrespondence(result));
  const strict = validateBundle(result.bundle, 'strict');
  assert.equal(strict.ok, true, JSON.stringify(strict.issues.slice(0, 4)));
  assert.deepEqual(bakeToBundle(validateBakeSpec({ ...fixture, tier: 48, facing: '4dir', actions: ['idle', 'attack'] })),
    bakeCharacter(validateBakeSpec({ ...fixture, tier: 48, facing: '4dir', actions: ['idle', 'attack'] })).bundle);
});

test('palette/equipment swaps preserve anchors and strict simulation', () => {
  const baseSpec = validateBakeSpec({ ...fixture, tier: 48, facing: '4dir', actions: ['idle', 'attack'] });
  const base = bakeCharacter(baseSpec);
  const paletteSwap = bakeCharacter(validateBakeSpec({
    ...fixture,
    tier: 48,
    facing: '4dir',
    actions: ['idle', 'attack'],
    palette: {
      ...fixture.palette,
      slots: Object.fromEntries(Object.entries(fixture.palette.slots).map(([slot, entry]) => [slot, {
        ...entry,
        baseColor: [entry.baseColor[2], entry.baseColor[0], entry.baseColor[1], 255],
      }])),
    },
  }));
  assert.notEqual(paletteSwap.hash, base.hash);
  for (const [partId, part] of Object.entries(base.bundle.parts)) {
    const swapped = paletteSwap.bundle.parts[partId];
    assert.deepEqual(
      (swapped?.representations['pxs-2d'] as { anchor: number[] }).anchor,
      (part.representations['pxs-2d'] as { anchor: number[] }).anchor,
    );
  }

  const equipmentSwap = bakeCharacter(validateBakeSpec({
    ...fixture,
    tier: 48,
    facing: '4dir',
    actions: ['idle', 'attack'],
    equipment: { ...fixture.equipment, torso: 'torso_alt' },
  }));
  assert.equal(equipmentSwap.bundle.parts.torso_alt?.slot, 'torso');
  assert.equal(equipmentSwap.bundle.parts.torso, undefined);
  assert.deepEqual(
    (equipmentSwap.bundle.parts.torso_alt?.representations['pxs-2d'] as { anchor: number[] }).anchor,
    (base.bundle.parts.torso?.representations['pxs-2d'] as { anchor: number[] }).anchor,
  );

  const tree: BehaviorTreeSpec = {
    schema: 'pxs-gen/bt/1',
    id: 'integration-tree',
    root: {
      id: 'root.sequence',
      type: 'sequence',
      children: [
        { id: 'action.attack', type: 'play_action', params: { action: 'attack' }, waitForCompletion: true },
        { id: 'wait.settle', type: 'wait', params: { durationMs: 320 } },
      ],
    },
  };
  const simulation = simulateBehaviorTree({ bundle: base.bundle, tree, ticks: 20, seed: 1, mode: 'strict' });
  assert.equal(simulation.stats.duplicateTriggers, 0);
  assert.equal(simulation.stats.rejectedIntents, 0);
});

test('every tier meets detail minimums and resists naive upscale detection', () => {
  assert.deepEqual(TIER_DETAIL[128], {
    boundaryTurns: 60, headShadePairs: 10, foldSegments: 3, hardwareBlobs: 3, stairRunLengths: 2, maxUniformBlockRatioVs48: null,
  });
  assert.ok(TIER_DETAIL[128].boundaryTurns >= Math.floor(TIER_DETAIL[48].boundaryTurns * 2.5));
  assert.ok(TIER_DETAIL[256].boundaryTurns >= TIER_DETAIL[48].boundaryTurns * 5);
  assert.ok(TIER_DETAIL[256].headShadePairs >= TIER_DETAIL[48].headShadePairs * 4);

  const frames = new Map<number, CraftFrame>();
  for (const tier of [48, 72, 128, 256] as const) {
    const result = tier <= 72
      ? baked(tier, '8dir', tier === 48 ? ['idle', 'walk', 'attack'] : [...BAKE_ACTIONS])
      : baked(tier, '4dir', ['idle']);
    for (const report of result.cel) assert.ok(report.tier === tier && report.specklePct <= 1, `speckle ${report.specklePct}`);
    const compiled = craftFramesFromBundle(result.bundle, { actions: ['idle'], facing: 'e' });
    const frame = compiled[0]?.frames[0];
    assert.ok(frame, `tier ${tier} canonical frame`);
    frames.set(tier, frame);
    const report = measureDetailDensity(frame, tier);
    assert.equal(report.tier, tier);
    assert.equal(report.meetsTierDetail, true, `tier ${tier} detail ${JSON.stringify(report)}`);
    for (const k of [2, 3, 4]) {
      assert.equal(detectNaiveUpscale(frame, null, k), false, `tier ${tier} looks like ${k}x upscale`);
    }
  }
  const low128 = frames.get(128);
  const high256 = frames.get(256);
  assert.ok(low128 && high256);
  assert.equal(detectNaiveUpscale(high256, low128, 2), false);
  assert.equal(detectNaiveUpscale(upscaleFrame(low128, 2), low128, 2), true);
  assert.equal(detectNaiveUpscale(upscaleFrame(low128, 2), null, 2), true);
  assert.equal(TIER_PROJECTION[48].cellWidth, 48);
});

test('CLI bake-character and MCP pxs_bake_character create valid workspaces', async () => {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-bake-surface-'));
  try {
    const specPath = join(root, 'rig.spec.json');
    const cliOut = join(root, 'cli-workspace');
    const spec = { ...fixture, tier: 48, facing: '4dir', actions: ['idle', 'attack'] };
    writeFileSync(specPath, JSON.stringify(spec));
    const child = spawnSync(process.execPath, [CLI_BIN, 'bake-character', '--spec', specPath, '--out', cliOut, '--facing', '4dir'], {
      cwd: REPO_ROOT, encoding: 'utf8',
    });
    assert.equal(child.status, 0, child.stderr);
    const cliResult = JSON.parse(child.stdout) as {
      revision: number; hash: string; timingMs: number; craft: unknown; cel: unknown[];
    };
    assert.equal(cliResult.revision, 1);
    assert.equal(cliResult.hash.length, 64);
    assert.ok(Array.isArray(cliResult.cel) && cliResult.cel.length > 0);
    for (const file of ['character.json', 'bt.json', 'rig.spec.json', 'parts/torso.json']) {
      assert.equal(existsSync(join(cliOut, file)), true, `${file} exists`);
    }
    const cliWorkspace = await CharacterWorkspace.open(cliOut);
    assert.equal(cliWorkspace.validate({ strict: true }).ok, true);
    const cliTree = cliWorkspace.tree as BehaviorTreeSpec;
    const simulated = simulateBehaviorTree({ bundle: cliWorkspace.readBundle(), tree: cliTree, ticks: 10, seed: 3, mode: 'strict' });
    assert.equal(simulated.stats.duplicateTriggers, 0);

    const mcpOut = join(root, 'mcp-workspace');
    const mcpResult = await callTool('pxs_bake_character', {
      workspace: mcpOut, spec: { ...fixture, tier: 48, actions: ['idle', 'attack'] }, facing: '4dir', craft: true,
    }) as { revision: number; hash: string; timingMs: number; craft: unknown; cel: unknown[] };
    assert.equal(mcpResult.revision, 1);
    assert.equal(mcpResult.hash.length, 64);
    assert.equal(existsSync(join(mcpOut, 'parts/head.json')), true);

    const invalidOut = join(root, 'invalid-workspace');
    let failure: unknown;
    try {
      await callTool('pxs_bake_character', { workspace: invalidOut, spec: { ...fixture, tier: 96 } });
    } catch (error) {
      failure = toolFailure(error);
    }
    assert.deepEqual(
      { code: (failure as { code: string }).code, details: null },
      { code: 'BAKE_TIER_UNSUPPORTED', details: null },
    );

    const badSpecPath = join(root, 'bad.spec.json');
    writeFileSync(badSpecPath, JSON.stringify({ ...fixture, tier: 96 }));
    const badChild = spawnSync(process.execPath, [CLI_BIN, 'bake-character', '--spec', badSpecPath, '--out', join(root, 'bad-out')], {
      cwd: REPO_ROOT, encoding: 'utf8',
    });
    assert.equal(badChild.status, 2, badChild.stderr);
    assert.equal((JSON.parse(badChild.stderr) as { code: string }).code, 'BAKE_TIER_UNSUPPORTED');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
