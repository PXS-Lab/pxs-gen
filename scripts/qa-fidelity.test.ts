import assert from 'node:assert/strict';
import { spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test, { type TestContext } from 'node:test';

import {
  ACTION_LIB_VERSION,
  BASE_ID,
  PRESET_ACTION_IDS,
  type V2Bundle,
} from '../packages/protocol/src/index.ts';
import {
  QA_SCHEMA,
  buildQaReport,
  contactSheetPixels,
  strictGatePasses,
  summarizeBundle,
  type QaReport,
} from './qa-fidelity.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = join(REPO_ROOT, 'scripts', 'qa-fidelity.ts');

function runCli(args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function twoFrameBundle(): V2Bundle {
  return {
    schemaVersion: 'pxs-gen/2.0',
    id: 'qa-two-frame',
    base: BASE_ID,
    actionLib: ACTION_LIB_VERSION,
    palette: {
      ramps: { cloth: ['#112233', '#445566', '#778899'] },
      slotRamps: {},
      outline: 'classic_ink',
      ink: '#000000',
    },
    parts: {},
    equipment: {},
    actionExtensions: [{
      schemaVersion: 'pxs-action-ext/2.0',
      id: 'probe',
      name: 'Probe',
      loop: false,
      frames: [
        { durationMs: 100, layers: { torso: { dx: 0 } } },
        { durationMs: 100, layers: { torso: { dx: 1 } } },
      ],
    }],
  };
}

function missingPoseBundle(): V2Bundle {
  const base = twoFrameBundle();
  return {
    ...base,
    palette: { ...base.palette, slotRamps: { cape: 'cloth' } },
    parts: {
      cape: {
        id: 'cape_probe',
        slot: 'cape',
        raster: { default: { grid: ['1'], anchor: [0, 0] } },
      },
    },
    equipment: { cape: 'cape_probe' },
    actionExtensions: [{
      schemaVersion: 'pxs-action-ext/2.0',
      id: 'missing_pose',
      name: 'Missing pose',
      loop: false,
      frames: [{ durationMs: 100, layers: { cape: { variant: 'idle_a' } } }],
    }],
  };
}

test('summarize reports distinct frame hashes and per-action code counts', () => {
  const summary = summarizeBundle(twoFrameBundle());
  assert.equal(summary.bundleId, 'qa-two-frame');
  assert.equal(summary.actionLib, '2.0.0');
  assert.equal(summary.perAction.probe?.frameCount, 2);
  assert.equal(summary.perAction.probe?.uniqueFrameHashes, 2);
  assert.equal(summary.perAction.probe?.errors, 0);
  assert.equal(summary.perAction.probe?.codes.POSE_MISSING, 0);
  assert.equal(summary.actionCount, 29);
  assert.deepEqual(summary.brokenActions, []);
  assert.equal(summary.errorCount, 0);
  assert.equal(summary.poseMissingCount, 0);
  assert.equal(summary.overflowCount, 0);
});

test('strict gate passes only clean bundles with >=2 hashes on all 28 preset actions', () => {
  const clean = summarizeBundle(twoFrameBundle());
  assert.equal(strictGatePasses([clean]), true);
  const report = buildQaReport([{ bundle: missingPoseBundle() }], { strict: true });
  assert.equal(report.ok, false);
  assert.equal(report.strict, true);
  assert.equal(report.schema, QA_SCHEMA);
  assert.ok(report.bundles[0]!.poseMissingCount > 0);
  assert.equal(strictGatePasses(report.bundles), false);

  const lowHash = structuredClone(clean);
  lowHash.perAction[PRESET_ACTION_IDS[0]]!.uniqueFrameHashes = 1;
  assert.equal(strictGatePasses([lowHash]), false);

  const overflow = structuredClone(clean);
  overflow.overflowCount = 1;
  assert.equal(strictGatePasses([overflow]), false);
});

test('whitebox report is clean and deterministic across runs', (t: TestContext) => {
  const dir = mkdtempSync(join(tmpdir(), 'pxs-gen-qa-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const jsonA = join(dir, 'a.json');
  const jsonB = join(dir, 'b.json');
  const first = runCli(['--bundle', 'whitebox', '--strict', '--json', jsonA]);
  const second = runCli(['--bundle', 'whitebox', '--strict', '--json', jsonB]);
  assert.equal(first.status, 0, String(first.stderr));
  assert.equal(second.status, 0, String(second.stderr));
  assert.equal(String(first.stdout), String(second.stdout));
  assert.equal(readFileSync(jsonA, 'utf8'), readFileSync(jsonB, 'utf8'));

  const report = JSON.parse(readFileSync(jsonA, 'utf8')) as QaReport;
  assert.equal(report.schema, 'pxs-gen/qa/1');
  assert.equal(report.strict, true);
  assert.equal(report.ok, true);
  assert.equal(report.bundles.length, 1);
  const bundle = report.bundles[0]!;
  assert.equal(bundle.bundleId, 'humanoid-64');
  assert.equal(bundle.actionLib, '2.0.0');
  assert.equal(bundle.actionCount, 28);
  assert.deepEqual(bundle.brokenActions, []);
  assert.equal(bundle.errorCount, 0);
  assert.equal(bundle.poseMissingCount, 0);
  assert.equal(bundle.overflowCount, 0);
  for (const presetId of PRESET_ACTION_IDS) {
    assert.ok((bundle.perAction[presetId]?.uniqueFrameHashes ?? 0) >= 2, `${presetId} unique hashes`);
    assert.equal(bundle.perAction[presetId]?.errors, 0, `${presetId} errors`);
  }
  assert.equal(bundle.perAction.walk?.uniqueFrameHashes, 4, 'walk cycle has four distinct frames');
});

test('strict mode exits 1 on POSE_MISSING and 2 on usage or input errors', (t: TestContext) => {
  const dir = mkdtempSync(join(tmpdir(), 'pxs-gen-qa-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bundlePath = join(dir, 'missing.json');
  writeFileSync(bundlePath, JSON.stringify(missingPoseBundle()), 'utf8');
  const strict = runCli(['--bundle', bundlePath, '--strict']);
  assert.equal(strict.status, 1, String(strict.stderr));
  const report = JSON.parse(String(strict.stdout)) as QaReport;
  assert.equal(report.ok, false);
  assert.ok(report.bundles[0]!.poseMissingCount > 0);

  assert.equal(runCli([]).status, 2);
  assert.equal(runCli(['--bundle', join(dir, 'missing-dir'), '--strict']).status, 2);
  assert.equal(runCli(['--bundle', 'whitebox', '--facing', 'n']).status, 2);
  assert.equal(runCli(['--bundle', 'whitebox', '--sheets', 'idle']).status, 2);
  assert.equal(runCli(['--bundle', 'whitebox', '--out', join(dir, 'out'), '--sheets', 'nope']).status, 2);
});

test('extension layer variant outside the whitelist is rejected as an input error', (t: TestContext) => {
  const dir = mkdtempSync(join(tmpdir(), 'pxs-gen-qa-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bundle = twoFrameBundle();
  bundle.actionExtensions = [{
    schemaVersion: 'pxs-action-ext/2.0',
    id: 'invalid_variant',
    name: 'Invalid variant',
    loop: false,
    frames: [{ durationMs: 100, layers: { head: { variant: 'thrust' } } }],
  }];
  const bundlePath = join(dir, 'invalid-variant.json');
  writeFileSync(bundlePath, JSON.stringify(bundle), 'utf8');
  const result = runCli(['--bundle', bundlePath]);
  assert.equal(result.status, 2, String(result.stderr));
});

test('duplicate output paths are rejected before writing while JSON-only runs are unaffected', (t: TestContext) => {
  const dir = mkdtempSync(join(tmpdir(), 'pxs-gen-qa-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const out = join(dir, 'out');
  const colliding = runCli([
    '--bundle', 'whitebox',
    '--bundle', 'whitebox',
    '--out', out,
    '--sheets', 'idle',
    '--gifs', 'walk',
    '--json', join(out, 'qa.json'),
  ]);
  assert.equal(colliding.status, 2, String(colliding.stderr));
  assert.match(String(colliding.stderr), /duplicate output path/);
  assert.equal(existsSync(join(out, 'contact-sheet-humanoid-64-idle.png')), false);
  assert.equal(existsSync(join(out, 'humanoid-64-walk.gif')), false);
  assert.equal(existsSync(join(out, 'qa.json')), false);

  const jsonOnly = runCli(['--bundle', 'whitebox', '--bundle', 'whitebox']);
  assert.equal(jsonOnly.status, 0, String(jsonOnly.stderr));
  const report = JSON.parse(String(jsonOnly.stdout)) as QaReport;
  assert.equal(report.bundles.length, 2);
});

test('contact sheets and GIFs are written with deterministic PNG and GIF bytes', (t: TestContext) => {
  const dir = mkdtempSync(join(tmpdir(), 'pxs-gen-qa-assets-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const outA = join(dir, 'a');
  const outB = join(dir, 'b');
  for (const out of [outA, outB]) {
    const result = runCli([
      '--bundle', 'whitebox',
      '--out', out,
      '--sheets', 'idle,walk',
      '--gifs', 'walk',
      '--json', join(out, 'qa.json'),
    ]);
    assert.equal(result.status, 0, String(result.stderr));
  }
  const pngA = readFileSync(join(outA, 'contact-sheet-humanoid-64-idle.png'));
  const pngB = readFileSync(join(outB, 'contact-sheet-humanoid-64-idle.png'));
  assert.deepEqual([...pngA.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.deepEqual(pngA, pngB);
  const walkSheet = readFileSync(join(outA, 'contact-sheet-humanoid-64-walk.png'));
  assert.deepEqual([...walkSheet.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const walkFrames = 4;
  const expectedWidth = walkFrames * 64 * 4 + (walkFrames - 1) * 4;
  const walkView = new DataView(walkSheet.buffer, walkSheet.byteOffset, walkSheet.byteLength);
  assert.equal(walkView.getUint32(16, false), expectedWidth);
  assert.equal(walkView.getUint32(20, false), 256);

  const gifA = readFileSync(join(outA, 'humanoid-64-walk.gif'));
  const gifB = readFileSync(join(outB, 'humanoid-64-walk.gif'));
  assert.equal(gifA.subarray(0, 6).toString('ascii'), 'GIF89a');
  assert.deepEqual(gifA, gifB);

  assert.equal(contactSheetPixels([new Uint8Array(64 * 64 * 4)], 1, 4).width, 64 + 0);
});
