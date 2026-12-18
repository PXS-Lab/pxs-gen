import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { compileV2Character, composeV2Frame, type V2LayerTransform, type V2ScenePart } from '@pxs-gen/pixel';
import {
  ACTION_LIBRARY,
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  GROUND_Y,
  HUMANOID_64_BASE,
  LAYER_GROUPS,
  PRESET_ACTION_IDS,
  canonicalStringify,
  resolvePose,
  validateActionExtension,
  type CharacterSlot,
  type LayerGroup,
  type PoseRaster,
  type PoseVariant,
  type V2Bundle,
  type V2Part,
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

function walkFrames(): Uint8Array[] {
  const character = compileV2Character(STARTER);
  return character.frames.walk!.frames.map((frame) => normalize(frame.rgba));
}

function walkSheet(): Uint8Array {
  const frames = walkFrames();
  return sheetFromFrames(frames, frames.length, 2);
}

const MASK_KEYS: Readonly<Record<LayerGroup, readonly [number, number, number]>> = {
  cape: [0xaa, 0x00, 0xff],
  legs: [0xff, 0xff, 0x00],
  torso: [0x00, 0xff, 0xff],
  bust: [0xff, 0x00, 0xff],
  head: [0xff, 0x88, 0x00],
  arms: [0x00, 0xff, 0x00],
  offhand: [0x00, 0x00, 0xff],
  weapon: [0xff, 0x00, 0x00],
  vfx: [0xff, 0xff, 0xff],
};

const SLOT_LAYER: Readonly<Record<CharacterSlot | 'vfx', LayerGroup>> = {
  head: 'head',
  torso: 'torso',
  bust: 'bust',
  arms: 'arms',
  legs: 'legs',
  hair: 'head',
  helmet: 'head',
  chest: 'torso',
  arms_gear: 'arms',
  legs_gear: 'legs',
  cape: 'cape',
  weapon: 'weapon',
  offhand: 'offhand',
  vfx: 'vfx',
};

function frameShift(rgba: Uint8ClampedArray | Uint8Array): { dx: number; dy: number } {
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
  return { dx: 32 - Math.floor((x0 + x1 + 1) / 2), dy: GROUND_Y - 1 - y1 };
}

function effectiveLayerParts(layer: LayerGroup): { slot: CharacterSlot; part: V2Part; isBase: boolean }[] {
  const entries: { slot: CharacterSlot; part: V2Part; isBase: boolean }[] = [];
  for (const slot of BODY_SLOTS) {
    if (SLOT_LAYER[slot] !== layer) continue;
    const supplied = STARTER.parts[slot];
    entries.push(supplied
      ? { slot, part: supplied, isBase: false }
      : { slot, part: HUMANOID_64_BASE.bodyParts[slot], isBase: true });
  }
  for (const slot of EQUIPMENT_SLOTS) {
    if (SLOT_LAYER[slot] !== layer) continue;
    const supplied = STARTER.parts[slot];
    if (supplied && STARTER.equipment[slot] === supplied.id) entries.push({ slot, part: supplied, isBase: false });
  }
  return entries;
}

function renderLayerSilhouette(layer: LayerGroup, variant: PoseVariant): Uint8Array {
  const scene: V2ScenePart[] = [];
  for (const entry of effectiveLayerParts(layer)) {
    const available: Record<string, PoseRaster> = { default: entry.part.raster.default };
    if (entry.part.raster.poses) Object.assign(available, entry.part.raster.poses);
    const resolution = resolvePose(variant, available);
    if (!resolution) continue;
    const used = resolution.used;
    const raster = used === 'default'
      ? entry.part.raster.default
      : entry.part.raster.poses?.[used] ?? entry.part.raster.default;
    scene.push({
      slot: entry.slot,
      part: entry.part,
      layer,
      isBase: entry.isBase,
      raster,
      dx: 0,
      dy: 0,
      requestedPose: variant,
      resolvedPose: used,
      fallbackSource: used === variant ? 'exact' : entry.isBase ? 'base' : 'part',
      sourcePath: entry.isBase ? `/base/bodyParts/${entry.slot}` : `/parts/${entry.slot}`,
      noOutline: entry.part.noOutline === true,
    });
  }
  const silhouette = new Uint8Array(64 * 64);
  if (scene.length === 0) return silhouette;
  const transforms = {} as Record<LayerGroup, V2LayerTransform>;
  for (const group of LAYER_GROUPS) {
    transforms[group] = { dx: 0, dy: 0, variant: group === layer ? variant : 'default', hidden: group !== layer, partOverride: null };
  }
  const composed = composeV2Frame(scene, transforms, STARTER.palette);
  for (let index = 0; index < silhouette.length; index += 1) {
    if (composed.rgba[index * 4 + 3]! > 0) silhouette[index] = 1;
  }
  return silhouette;
}

function walkFrameShifts(): { dx: number; dy: number }[] {
  return compileV2Character(STARTER).frames.walk!.frames.map((frame) => frameShift(frame.rgba));
}

function layerShiftedSilhouette(layer: LayerGroup, frameIndex: number, shift: { dx: number; dy: number }): Uint8Array {
  const transform = ACTION_LIBRARY.walk.frames[frameIndex]!.layers[layer];
  const silhouette = renderLayerSilhouette(layer, transform?.variant ?? 'default');
  if (transform?.hidden === true) return new Uint8Array(64 * 64);
  const dx = (transform?.dx ?? 0) + shift.dx;
  const dy = (transform?.dy ?? 0) + shift.dy;
  const out = new Uint8Array(64 * 64);
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      if (silhouette[y * 64 + x] !== 1) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= 64 || ny < 0 || ny >= 64) continue;
      out[ny * 64 + nx] = 1;
    }
  }
  return out;
}

const MASK_PAINT_ORDER: readonly LayerGroup[] = [
  'cape', 'torso', 'bust', 'legs', 'vfx', 'weapon', 'arms', 'head', 'offhand',
];

function walkMaskSheet(): Uint8Array {
  const scale = 2;
  const frames = walkFrames();
  const shifts = walkFrameShifts();
  const width = frames.length * 64 * scale;
  const height = 64 * scale;
  const rgba = new Uint8Array(width * height * 4);
  frames.forEach((_, frameIndex) => {
    const cellX = frameIndex * 64 * scale;
    for (const layer of MASK_PAINT_ORDER) {
      const silhouette = layerShiftedSilhouette(layer, frameIndex, shifts[frameIndex]!);
      const [r, g, b] = MASK_KEYS[layer];
      for (let y = 0; y < 64; y += 1) {
        for (let x = 0; x < 64; x += 1) {
          if (silhouette[y * 64 + x] !== 1) continue;
          for (let oy = 0; oy < scale; oy += 1) {
            for (let ox = 0; ox < scale; ox += 1) {
              const at = ((y * scale + oy) * width + cellX + x * scale + ox) * 4;
              rgba[at] = r;
              rgba[at + 1] = g;
              rgba[at + 2] = b;
              rgba[at + 3] = 255;
            }
          }
        }
      }
    }
  });
  return encodePng(width, height, rgba);
}

function walkLayerSheet(layer: LayerGroup): Uint8Array {
  const scale = 2;
  const frames = walkFrames();
  const shifts = walkFrameShifts();
  const width = frames.length * 64 * scale;
  const height = 64 * scale;
  const rgba = new Uint8Array(width * height * 4);
  frames.forEach((_, frameIndex) => {
    const cellX = frameIndex * 64 * scale;
    const silhouette = layerShiftedSilhouette(layer, frameIndex, shifts[frameIndex]!);
    for (let y = 0; y < 64; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        if (silhouette[y * 64 + x] !== 1) continue;
        for (let oy = 0; oy < scale; oy += 1) {
          for (let ox = 0; ox < scale; ox += 1) {
            const at = ((y * scale + oy) * width + cellX + x * scale + ox) * 4;
            rgba[at] = 255;
            rgba[at + 1] = 255;
            rgba[at + 2] = 255;
            rgba[at + 3] = 255;
          }
        }
      }
    }
  });
  return encodePng(width, height, rgba);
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

test('slice --mask and --layer produce validated extensions from explicit layer inputs', (t: TestContext) => {
  const root = tempDir(t);
  const sheet = join(root, 'walk-sheet.png');
  writeFileSync(sheet, walkSheet());
  const mask = join(root, 'walk-mask.png');
  writeFileSync(mask, walkMaskSheet());
  const masked = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--mask', mask,
    '--id', 'walk_mask_cli',
    '--name', 'Walk Mask',
    '--frames', '4',
  ]);
  assert.equal(masked.status, 0, masked.stderr || masked.stdout);
  assert.equal(masked.stderr, '');
  const maskedPayload = parsePayload(masked.stdout);
  assert.equal(maskedPayload.ok, true);
  assert.equal(
    validateActionExtension(maskedPayload.output as Record<string, unknown>, { presetIds: PRESET_ACTION_IDS }).ok,
    true,
  );

  const legs = join(root, 'walk-legs.png');
  const arms = join(root, 'walk-arms.png');
  writeFileSync(legs, walkLayerSheet('legs'));
  writeFileSync(arms, walkLayerSheet('arms'));
  const layered = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--layer', `legs=${legs},arms=${arms}`,
    '--id', 'walk_layered_cli',
    '--name', 'Walk Layered',
    '--frames', '4',
  ]);
  assert.equal(layered.status, 0, layered.stderr || layered.stdout);
  assert.equal(layered.stderr, '');
  const layeredPayload = parsePayload(layered.stdout);
  assert.equal(layeredPayload.ok, true);
  assert.equal(
    validateActionExtension(layeredPayload.output as Record<string, unknown>, { presetIds: PRESET_ACTION_IDS }).ok,
    true,
  );
});

test('slice exits 2 for unreadable --mask and --layer files', (t: TestContext) => {
  const root = tempDir(t);
  const sheet = join(root, 'walk-sheet.png');
  writeFileSync(sheet, walkSheet());
  const missing = join(root, 'missing.png');
  for (const extra of [['--mask', missing], ['--layer', `legs=${missing}`]]) {
    const child = runCli([
      'slice', STARTER_DIR,
      '--sheet', sheet,
      '--id', 'missing_input',
      '--name', 'Missing input',
      '--frames', '4',
      ...extra,
    ]);
    assert.equal(child.status, 2, child.stderr || child.stdout);
    assert.equal(child.stdout, '');
    assert.equal(parseCliError(child.stderr).code, 'INPUT_INVALID');
  }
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
