import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { compileV2Character } from '@pxs-gen/pixel';
import {
  GROUND_Y,
  PRESET_ACTION_IDS,
  canonicalStringify,
  validateActionExtension,
  type V2Bundle,
} from '@pxs-gen/protocol';
import { encodePng } from '@pxs-gen/workspace';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const STARTER_DIR = resolve(REPO_ROOT, 'fixtures/starter-humanoid');
const STARTER = JSON.parse(
  readFileSync(join(STARTER_DIR, 'character.json'), 'utf8'),
) as V2Bundle;

function runCli(args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function tempDir(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-slice-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function normalize(rgba: Uint8ClampedArray | Uint8Array): Uint8Array {
  let x0 = 64;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      if (rgba[(y * 64 + x) * 4 + 3] === 0) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  const center = Math.floor((x0 + x1 + 1) / 2);
  const dx = 32 - center;
  const dy = GROUND_Y - 1 - y1;
  const out = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      const sx = x - dx;
      const sy = y - dy;
      if (sx < 0 || sx >= 64 || sy < 0 || sy >= 64) continue;
      const from = (sy * 64 + sx) * 4;
      const to = (y * 64 + x) * 4;
      for (let channel = 0; channel < 4; channel += 1) out[to + channel] = rgba[from + channel]!;
    }
  }
  return out;
}

function sheetFromFrames(frames: readonly Uint8Array[], columns: number, scale = 2): Uint8Array {
  const rows = Math.ceil(frames.length / columns);
  const width = columns * 64 * scale;
  const height = rows * 64 * scale;
  const rgba = new Uint8Array(width * height * 4);
  frames.forEach((frame, index) => {
    const cellX = (index % columns) * 64 * scale;
    const cellY = Math.floor(index / columns) * 64 * scale;
    for (let y = 0; y < 64; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        const from = (y * 64 + x) * 4;
        for (let oy = 0; oy < scale; oy += 1) {
          for (let ox = 0; ox < scale; ox += 1) {
            const to = ((cellY + y * scale + oy) * width + (cellX + x * scale + ox)) * 4;
            for (let channel = 0; channel < 4; channel += 1) rgba[to + channel] = frame[from + channel]!;
          }
        }
      }
    }
  });
  return encodePng(width, height, rgba);
}

function walkSheet(): Uint8Array {
  const character = compileV2Character(STARTER);
  const frames = character.frames.walk!.frames.map((frame) => normalize(frame.rgba));
  return sheetFromFrames(frames, frames.length, 2);
}

function openArmsSheet(): Uint8Array {
  const rgba = new Uint8Array(64 * 64 * 4);
  for (const [y, x0, x1] of [[36, 8, 55], [37, 8, 55], [38, 24, 39], [39, 24, 39], [40, 24, 39], [41, 24, 39]] as const) {
    for (let x = x0; x <= x1; x += 1) {
      const at = (y * 64 + x) * 4;
      rgba[at] = 232;
      rgba[at + 1] = 176;
      rgba[at + 2] = 136;
      rgba[at + 3] = 255;
    }
  }
  return sheetFromFrames([normalize(rgba)], 1, 2);
}

function parsePayload(stdout: string): Record<string, unknown> {
  const payload = JSON.parse(stdout) as Record<string, unknown>;
  assert.equal(stdout, `${canonicalStringify(payload)}\n`);
  return payload;
}

function parseCliError(stderr: string): { code: string; message: string; details: unknown } {
  const lines = stderr.trimEnd().split('\n');
  assert.equal(lines.length, 1, `expected a single canonical stderr line: ${stderr}`);
  const error = JSON.parse(stderr) as { code: string; message: string; details: unknown };
  assert.equal(stderr, `${canonicalStringify(error)}\n`);
  return error;
}

test('slice raw-sheet success writes the canonical extension to --out and prints the summary shape', (t: TestContext) => {
  const root = tempDir(t);
  const sheet = join(root, 'walk-sheet.png');
  writeFileSync(sheet, walkSheet());
  const out = join(root, 'walk.json');
  const child = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--id', 'walk_cli',
    '--name', 'Walk CLI',
    '--frames', '4',
    '--out', out,
  ]);
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const payload = parsePayload(child.stdout);
  assert.deepEqual(Object.keys(payload).sort(), ['diagnostics', 'manualRedrawShare', 'ok', 'output', 'perFrame']);
  assert.equal(payload.ok, true);
  assert.equal(typeof payload.manualRedrawShare, 'number');
  assert.ok(Array.isArray(payload.diagnostics));
  assert.ok(Array.isArray(payload.perFrame) && payload.perFrame.length === 4);
  const extension = payload.output as Record<string, unknown>;
  assert.equal(extension.schemaVersion, 'pxs-action-ext/2.0');
  assert.equal(extension.id, 'walk_cli');
  assert.equal(extension.name, 'Walk CLI');
  assert.equal(extension.loop, true);
  assert.equal(readFileSync(out, 'utf8'), canonicalStringify(extension));
  const validation = validateActionExtension(extension, { presetIds: PRESET_ACTION_IDS });
  assert.equal(validation.ok, true, JSON.stringify(validation.issues));
});

test('slice rejects invalid usage with exit code 1', (t: TestContext) => {
  const root = tempDir(t);
  const sheet = join(root, 'walk-sheet.png');
  writeFileSync(sheet, walkSheet());
  const base = ['slice', STARTER_DIR, '--sheet', sheet, '--id', 'wave', '--name', 'Wave'];
  const cases: string[][] = [
    [...base, '--frames', '0'],
    [...base, '--frames', '4', '--layer', 'bogus=arms.png'],
  ];
  for (const args of cases) {
    const child = runCli(args);
    assert.equal(child.status, 1, `${args.join(' ')} exits 1: ${child.stderr}`);
    assert.equal(child.stdout, '');
    const error = parseCliError(child.stderr);
    assert.equal(error.code, 'USAGE');
  }
});

test('slice exits 2 for a wrong-size sheet', (t: TestContext) => {
  const root = tempDir(t);
  const sheet = join(root, 'wrong-size.png');
  writeFileSync(sheet, encodePng(128, 128, new Uint8Array(128 * 128 * 4)));
  const child = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--id', 'wrong_size',
    '--name', 'Wrong size',
    '--frames', '4',
  ]);
  assert.equal(child.status, 2, child.stderr || child.stdout);
  assert.equal(child.stdout, '');
  const error = parseCliError(child.stderr);
  assert.equal(error.code, 'SHEET_INVALID');
});

test('slice exits 3 and omits output for the open-arms sheet', (t: TestContext) => {
  const root = tempDir(t);
  const sheet = join(root, 'open-arms.png');
  writeFileSync(sheet, openArmsSheet());
  const child = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--id', 'open_arms_cli',
    '--name', 'Open arms',
    '--frames', '1',
  ]);
  assert.equal(child.status, 3, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const payload = parsePayload(child.stdout);
  assert.equal(payload.ok, false);
  assert.equal('output' in payload, false);
  const diagnostics = payload.diagnostics as Array<{ code: string; layer?: string }>;
  assert.ok(diagnostics.some((entry) => entry.code === 'POSE_OUTSIDE_CLOSED_SET' && entry.layer === 'arms'));
});

test('slice refuses an --out-dir under packages/ with OUTPUT_PATH_REFUSED', (t: TestContext) => {
  const root = tempDir(t);
  const sheet = join(root, 'walk-sheet.png');
  writeFileSync(sheet, walkSheet());
  const child = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--id', 'wave_outdir',
    '--name', 'Wave',
    '--frames', '4',
    '--out-dir', 'packages/slice-out',
  ]);
  assert.equal(child.status, 2, child.stderr || child.stdout);
  assert.equal(child.stdout, '');
  const error = parseCliError(child.stderr);
  assert.equal(error.code, 'OUTPUT_PATH_REFUSED');
});
