import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  TIER_DETAIL,
  craftFrameFromRgba,
  detectNaiveUpscale,
  measureDetailDensity,
  type DetailDensityReport,
} from '@pxs-gen/craft';
import { decodePng } from '@pxs-gen/workspace';

import {
  DIRECTION_ORDER,
  bakePocRig,
  craftFrameForCompiled,
  normalizePixelCraft,
  validateBakeRigSpec,
  type BakeRigSpec,
  type PocBakeResult,
} from '../lib/voxel-bake.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const SCRIPT = join(REPO_ROOT, 'scripts/aesthetic-poc/poc-a-voxel-bake.ts');
const FIXTURE = join(REPO_ROOT, 'scripts/aesthetic-poc/fixtures/rig-vanguard.json');
const TIERS = [48, 72, 128, 256] as const;
const SHEET_ROWS = 3;

function sha256(bytes: Uint8Array | Uint8ClampedArray): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function sha256File(path: string): string {
  return sha256(readFileSync(path));
}

const spec: BakeRigSpec = validateBakeRigSpec(JSON.parse(readFileSync(FIXTURE, 'utf8')));
const baked = new Map<number, PocBakeResult>();

function bake(tier: (typeof TIERS)[number]): PocBakeResult {
  let result = baked.get(tier);
  if (!result) {
    result = bakePocRig({ ...spec, tier }, { tuning: 0 });
    baked.set(tier, result);
  }
  return result;
}

function runDriver(researchDir: string) {
  return spawnSync(process.execPath, [SCRIPT, '--research', researchDir, '--tuning', '0'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
}

test('normalizePixelCraft removes spurs and fills L-corners', () => {
  const symbols = {
    a: { kind: 'color' as const, slot: 'torso', shade: 1 },
    b: { kind: 'color' as const, slot: 'torso', shade: 3 },
    c: { kind: 'color' as const, slot: 'torso', shade: 4 },
  };
  const spurGrid = [
    '.....',
    '.aaa.',
    '.aaa.',
    '.aaa.',
    '..a..',
  ];
  const removed = normalizePixelCraft(spurGrid, symbols, { spurPolicy: 'remove' });
  assert.equal(removed.spurRemoved, 1);
  assert.equal(removed.grid[4][2], '.');
  assert.equal(removed.grid[3][2], 'a');
  const kept = normalizePixelCraft(spurGrid, symbols, { spurPolicy: 'keep' });
  assert.equal(kept.spurRemoved, 0);
  assert.deepEqual(kept.grid, spurGrid);

  const cornerGrid = [
    '.....',
    '..a..',
    '...b.',
    '.....',
  ];
  const filled = normalizePixelCraft(cornerGrid, symbols, { spurPolicy: 'remove' });
  assert.equal(filled.grid[1][3], '.');
  assert.equal(filled.grid[2][2], 'a');
  assert.ok(filled.lCornerFilled >= 1);
});

test('POC A bakes 8 directions x 4 tiers through the unmodified compiler with tier detail', () => {
  for (const tier of TIERS) {
    const result = bake(tier);
    assert.equal(result.styleId, 'sel_out_unified');
    assert.deepEqual(Object.keys(result.frames).sort(), [...DIRECTION_ORDER].sort());
    for (const direction of DIRECTION_ORDER) {
      const frames = result.frames[direction];
      assert.equal(frames.idle.length, 1, `${tier} ${direction} idle frames`);
      assert.equal(frames.attack.length, 2, `${tier} ${direction} attack frames`);
      for (const rgba of [...frames.idle, ...frames.attack]) {
        assert.equal(rgba.length, tier * tier * 4, `${tier} ${direction} frame size`);
        let opaque = 0;
        for (let offset = 3; offset < rgba.length; offset += 4) if (rgba[offset] > 0) opaque += 1;
        assert.ok(opaque > 0, `${tier} ${direction} frame is non-empty`);
      }
    }
    const detail = measureDetailDensity(
      craftFrameForCompiled(result.bundle, tier, tier, result.frames.n.idle[0]),
      tier,
      { headBounds: result.headBounds.n },
    );
    assert.equal(detail.meetsTierDetail, true, `tier ${tier} meets TIER_DETAIL: ${JSON.stringify(detail)}`);
    const minimum = TIER_DETAIL[tier];
    assert.ok(detail.boundaryTurns >= minimum.boundaryTurns);
    assert.ok(detail.headShadePairs >= minimum.headShadePairs);
    assert.ok(detail.foldSegments >= minimum.foldSegments);
    assert.ok(detail.hardwareBlobs >= minimum.hardwareBlobs);
    assert.ok(detail.stairRunLengths >= minimum.stairRunLengths);
    if (minimum.maxUniformBlockRatioVs48 !== null) {
      assert.ok(detail.uniformBlockRatioVs48 <= minimum.maxUniformBlockRatioVs48, `tier ${tier} uniform block ratio ${detail.uniformBlockRatioVs48}`);
    }
  }
});

test('POC A orbit is deterministic across in-process repeats', () => {
  const first = bake(72);
  const second = bakePocRig({ ...spec, tier: 72 }, { tuning: 0 });
  for (const direction of DIRECTION_ORDER) {
    for (const action of ['idle', 'attack'] as const) {
      const a = first.frames[direction][action];
      const b = second.frames[direction][action];
      assert.equal(a.length, b.length);
      for (let index = 0; index < a.length; index += 1) {
        assert.equal(sha256(a[index]), sha256(b[index]), `${direction} ${action} f${index}`);
      }
    }
  }
});

test('POC A driver emits deterministic sheets, contacts, metrics and bake timing', (t) => {
  const firstDir = mkdtempSync(join(tmpdir(), 'pxs-poc-a-1-'));
  const secondDir = mkdtempSync(join(tmpdir(), 'pxs-poc-a-2-'));
  t.after(() => {
    rmSync(firstDir, { recursive: true, force: true });
    rmSync(secondDir, { recursive: true, force: true });
  });

  const first = runDriver(firstDir);
  assert.equal(first.status, 0, first.stderr);

  const hashes = new Map<string, string>();
  const details = new Map<number, DetailDensityReport>();
  for (const tier of TIERS) {
    for (const [folder, name] of [['poc-a', `sheet-${tier}.png`], ['poc-a', `contact-${tier}.png`], ['metrics', `poc-a-${tier}.json`]] as const) {
      const path = join(firstDir, folder, name);
      assert.ok(existsSync(path), `${folder}/${name} should exist`);
      hashes.set(`${folder}/${name}`, sha256File(path));
    }
    const sheet = decodePng(new Uint8Array(readFileSync(join(firstDir, 'poc-a', `sheet-${tier}.png`))), { maxDimension: 16384 });
    assert.equal(sheet.width, DIRECTION_ORDER.length * tier + (DIRECTION_ORDER.length - 1));
    assert.equal(sheet.height, SHEET_ROWS * tier + (SHEET_ROWS - 1));
    const contact = decodePng(new Uint8Array(readFileSync(join(firstDir, 'poc-a', `contact-${tier}.png`))), { maxDimension: 16384 });
    assert.equal(contact.width, sheet.width * 4);
    assert.equal(contact.height, sheet.height * 4 + SHEET_ROWS * 16);

    const metricsText = readFileSync(join(firstDir, 'metrics', `poc-a-${tier}.json`), 'utf8');
    assert.ok(!metricsText.includes('bakeMs'), 'timing must not live in hashed metrics');
    const metrics = JSON.parse(metricsText) as {
      schema: string;
      tier: number;
      tuning: number;
      craft: { schema: string; passed: boolean; frames: unknown[] };
      detail: DetailDensityReport;
    };
    assert.equal(metrics.schema, 'pxs-gen/poc-a-metrics/1');
    assert.equal(metrics.tier, tier);
    assert.equal(metrics.tuning, 0);
    assert.equal(metrics.craft.schema, 'pxs-gen/craft-audit/1');
    assert.equal(typeof metrics.craft.passed, 'boolean');
    assert.equal(metrics.craft.frames.length, DIRECTION_ORDER.length * SHEET_ROWS);
    assert.equal(metrics.detail.meetsTierDetail, true, `tier ${tier} detail: ${JSON.stringify(metrics.detail)}`);
    details.set(tier, metrics.detail);
  }

  const timing = JSON.parse(readFileSync(join(firstDir, 'metrics', 'bake-timing.json'), 'utf8')) as {
    bakeMs: number;
    runsMs: number[];
    tuning: number;
  };
  assert.equal(timing.tuning, 0);
  assert.equal(timing.runsMs.length, 3);
  assert.equal(timing.bakeMs, Math.min(...timing.runsMs));
  assert.ok(timing.bakeMs >= 0 && timing.bakeMs < 5000, `bakeMs ${timing.bakeMs} must be under 5000ms`);

  const d128 = details.get(128)!;
  const d256 = details.get(256)!;
  assert.ok(d128.boundaryTurns >= 2.5 * TIER_DETAIL[48].boundaryTurns);
  assert.ok(d128.headShadePairs >= 2.5 * TIER_DETAIL[48].headShadePairs);
  assert.ok(d128.foldSegments >= 3 * TIER_DETAIL[48].foldSegments);
  assert.ok(d128.hardwareBlobs >= 3 * TIER_DETAIL[48].hardwareBlobs);
  assert.ok(d256.boundaryTurns >= 5 * TIER_DETAIL[48].boundaryTurns);
  assert.ok(d256.headShadePairs >= 4 * TIER_DETAIL[48].headShadePairs);
  assert.ok(d256.foldSegments >= 5 * TIER_DETAIL[48].foldSegments);
  assert.ok(d256.hardwareBlobs >= 5 * TIER_DETAIL[48].hardwareBlobs);

  const second = runDriver(secondDir);
  assert.equal(second.status, 0, second.stderr);
  for (const [name, hash] of hashes) {
    assert.equal(sha256File(join(secondDir, name)), hash, `${name} should be deterministic across fresh processes`);
  }
});

test('tuning shifts 1 and 2 keep every tier at native detail and never fake upscaling', () => {
  for (const tuning of [1, 2] as const) {
    const results = new Map<number, PocBakeResult>();
    for (const tier of TIERS) {
      const result = bakePocRig({ ...spec, tier }, { tuning });
      results.set(tier, result);
      const detail = measureDetailDensity(
        craftFrameForCompiled(result.bundle, tier, tier, result.frames.n.idle[0]),
        tier,
        { headBounds: result.headBounds.n },
      );
      assert.equal(detail.meetsTierDetail, true, `tuning ${tuning} tier ${tier}: ${JSON.stringify(detail)}`);
    }
    if (tuning === 2) {
      const low = results.get(128)!;
      const high = results.get(256)!;
      const lowCraft = craftFrameForCompiled(low.bundle, 128, 128, low.frames.n.idle[0]);
      const highCraft = craftFrameForCompiled(high.bundle, 256, 256, high.frames.n.idle[0]);
      assert.equal(detectNaiveUpscale(highCraft, lowCraft, 2), false);
    }
  }
});

test('POC A native tiers defeat naive upscaling (128 -> 256 falsifier)', () => {
  const low = bake(128);
  const high = bake(256);
  const lowCraft = craftFrameForCompiled(low.bundle, 128, 128, low.frames.n.idle[0]);
  const highCraft = craftFrameForCompiled(high.bundle, 256, 256, high.frames.n.idle[0]);
  assert.equal(detectNaiveUpscale(highCraft, lowCraft, 2), false);

  const lowRgba = low.frames.n.idle[0];
  const upscaled = new Uint8Array(256 * 256 * 4);
  for (let y = 0; y < 256; y += 1) {
    for (let x = 0; x < 256; x += 1) {
      const source = ((Math.floor(y / 2) * 128 + Math.floor(x / 2)) * 4);
      const target = (y * 256 + x) * 4;
      upscaled[target] = lowRgba[source];
      upscaled[target + 1] = lowRgba[source + 1];
      upscaled[target + 2] = lowRgba[source + 2];
      upscaled[target + 3] = lowRgba[source + 3];
    }
  }
  const lowFromRgba = craftFrameFromRgba(128, 128, lowRgba);
  const upscaledCraft = craftFrameFromRgba(256, 256, upscaled);
  assert.equal(detectNaiveUpscale(upscaledCraft, lowFromRgba, 2), true);
  assert.equal(measureDetailDensity(upscaledCraft, 256).meetsTierDetail, false);
});
