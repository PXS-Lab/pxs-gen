import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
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
import { decodePng, encodePng } from '@pxs-gen/workspace';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const STARTER_DIR = resolve(REPO_ROOT, 'fixtures/starter-humanoid');
const STARTER = JSON.parse(
  readFileSync(join(STARTER_DIR, 'character.json'), 'utf8'),
) as V2Bundle;

function runCli(args: string[], cwd: string = REPO_ROOT): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd, encoding: 'utf8' });
}

function hashTree(root: string): string {
  const hash = createHash('sha256');
  const visit = (path: string): void => {
    if (statSync(path).isFile()) {
      hash.update(relative(REPO_ROOT, path));
      hash.update(readFileSync(path));
      return;
    }
    for (const entry of readdirSync(path, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      visit(join(path, entry.name));
    }
  };
  visit(root);
  return hash.digest('hex');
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

function openArmsMaskSheet(): Uint8Array {
  const rgba = new Uint8Array(64 * 64 * 4);
  for (const [y, x0, x1] of [[36, 8, 55], [37, 8, 55], [38, 24, 39], [39, 24, 39], [40, 24, 39], [41, 24, 39]] as const) {
    for (let x = x0; x <= x1; x += 1) {
      const at = (y * 64 + x) * 4;
      rgba[at] = 0x00;
      rgba[at + 1] = 0xff;
      rgba[at + 2] = 0x00;
      rgba[at + 3] = 255;
    }
  }
  return sheetFromFrames([normalize(rgba)], 1, 2);
}

function openArmsInputs(root: string): { sheet: string; mask: string } {
  const sheet = join(root, 'open-arms.png');
  const mask = join(root, 'open-arms-mask.png');
  writeFileSync(sheet, openArmsSheet());
  writeFileSync(mask, openArmsMaskSheet());
  return { sheet, mask };
}

function openArmsFrameRgba(): Uint8Array {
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
  return normalize(rgba);
}

function maskFrameFrom(frame: Uint8Array): Uint8Array {
  const out = new Uint8Array(64 * 64 * 4);
  for (let index = 0; index < 64 * 64; index += 1) {
    if (frame[index * 4 + 3] === 0) continue;
    out[index * 4] = 0x00;
    out[index * 4 + 1] = 0xff;
    out[index * 4 + 2] = 0x00;
    out[index * 4 + 3] = 255;
  }
  return out;
}

function closedArmsFrameRgba(): Uint8Array {
  const silhouette = renderLayerSilhouette('arms', 'default');
  const rgba = new Uint8Array(64 * 64 * 4);
  for (let index = 0; index < 64 * 64; index += 1) {
    if (silhouette[index] !== 1) continue;
    rgba[index * 4] = 232;
    rgba[index * 4 + 1] = 176;
    rgba[index * 4 + 2] = 136;
    rgba[index * 4 + 3] = 255;
  }
  return normalize(rgba);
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

test('slice closed-pose success writes the canonical extension to --out and prints the summary shape', (t: TestContext) => {
  const root = tempDir(t);
  const sheet = join(root, 'walk-sheet.png');
  writeFileSync(sheet, walkSheet());
  const maskPath = join(root, 'walk-mask.png');
  writeFileSync(maskPath, walkMaskSheet());
  const out = join(root, 'walk.json');
  const child = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--mask', maskPath,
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

test('slice raw four-frame walk strip exits 0 and matches closed-pose pixels outside the overlay footprint', (t: TestContext) => {
  const root = tempDir(t);
  const source = walkFrames();
  const sheetPath = join(root, 'raw-walk.png');
  writeFileSync(sheetPath, sheetFromFrames(source, source.length, 2));
  const out = join(root, 'raw-walk.json');
  const child = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheetPath,
    '--id', 'walk_raw_cli',
    '--name', 'Walk Raw CLI',
    '--frames', '4',
    '--out', out,
  ]);
  assert.equal(child.status, 0, child.stderr || child.stdout);
  const extension = parsePayload(child.stdout).output as Record<string, unknown>;
  assert.equal(validateActionExtension(extension, { presetIds: PRESET_ACTION_IDS }).ok, true);
  const emitted = compileV2Character({ ...STARTER, actionExtensions: [extension as never] }).frames.walk_raw_cli!.frames;
  assert.equal(emitted.length, source.length);
  const overlay = { x0: 23, x1: 40, y0: 32, y1: 49 } as const;
  for (let frameIndex = 0; frameIndex < source.length; frameIndex += 1) {
    for (let pixel = 0; pixel < 64 * 64; pixel += 1) {
      const rgba = emitted[frameIndex]!.rgba;
      const expected = source[frameIndex]!;
      let differs = false;
      for (let channel = 0; channel < 4; channel += 1) {
        if (rgba[pixel * 4 + channel] !== expected[pixel * 4 + channel]) differs = true;
      }
      if (!differs) continue;
      const x = pixel % 64;
      const y = Math.floor(pixel / 64);
      assert.ok(
        x >= overlay.x0 && x <= overlay.x1 && y >= overlay.y0 && y <= overlay.y1,
        `raw frame ${frameIndex} unexpected diff at ${x},${y}`,
      );
    }
  }
});

test('slice rejects invalid usage with exit code 1', (t: TestContext) => {
  const root = tempDir(t);
  const sheet = join(root, 'walk-sheet.png');
  writeFileSync(sheet, walkSheet());
  const base = ['slice', STARTER_DIR, '--sheet', sheet, '--id', 'wave', '--name', 'Wave'];
  const cases: string[][] = [
    [...base, '--frames', '0'],
    [...base, '--frames', '4', '--layer', 'arms'],
  ];
  for (const args of cases) {
    const child = runCli(args);
    assert.equal(child.status, 1, `${args.join(' ')} exits 1: ${child.stderr}`);
    assert.equal(child.stdout, '');
    const error = parseCliError(child.stderr);
    assert.equal(error.code, 'USAGE');
  }
});

test('slice exits 2 with INPUT_INVALID for an unknown --layer group', (t: TestContext) => {
  const root = tempDir(t);
  const sheet = join(root, 'walk-sheet.png');
  writeFileSync(sheet, walkSheet());
  const child = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--id', 'unknown_layer',
    '--name', 'Unknown layer',
    '--frames', '4',
    '--layer', 'bogus=arms.png',
  ]);
  assert.equal(child.status, 2, child.stderr || child.stdout);
  assert.equal(child.stdout, '');
  const error = parseCliError(child.stderr);
  assert.equal(error.code, 'INPUT_INVALID');
});

test('top-level CLI usage documents action guide mask flags and slice mask/layer flags', () => {
  const child = runCli([]);
  assert.equal(child.status, 1);
  const usage = parseCliError(child.stderr).message;
  for (const token of ['--mask', '--layer', '--no-masks']) {
    assert.ok(usage.includes(token), `top-level usage mentions ${token}`);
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

test('slice exits 3 and writes the proposal bundle for the open-arms sheet', (t: TestContext) => {
  const root = tempDir(t);
  const { sheet, mask } = openArmsInputs(root);
  const outDir = join(root, 'proposal');
  const child = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--mask', mask,
    '--id', 'open_arms_cli',
    '--name', 'Open arms',
    '--frames', '1',
    '--out-dir', outDir,
  ]);
  assert.equal(child.status, 3, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const payload = parsePayload(child.stdout);
  assert.equal(payload.ok, false);
  assert.equal('output' in payload, false);
  const diagnostics = payload.diagnostics as Array<{ code: string; layer?: string }>;
  assert.ok(diagnostics.some((entry) => entry.code === 'POSE_OUTSIDE_CLOSED_SET' && entry.layer === 'arms'));

  const proposalPath = join(outDir, 'open_arms_cli.proposal.json');
  assert.equal(existsSync(proposalPath), true);
  const proposalText = readFileSync(proposalPath, 'utf8');
  const proposal = JSON.parse(proposalText) as {
    schema: string;
    actionId: string;
    name: string;
    frameCount: number;
    loop: boolean;
    durationMs: number;
    basedOnBundle: string;
    openPoses: Array<{ layer: string; frames: number[]; samplePrefix: string }>;
    frames: Array<{ durationMs: number; layers: Record<string, { variant?: string; dx?: number; dy?: number }> }>;
    requiredChanges: string[];
  };
  assert.equal(proposalText, canonicalStringify(proposal));
  assert.deepEqual(Object.keys(proposal).sort(), [
    'actionId', 'basedOnBundle', 'durationMs', 'frameCount', 'frames', 'loop', 'name',
    'openPoses', 'requiredChanges', 'schema',
  ]);
  assert.equal(proposal.schema, 'pxs-action-ext-proposal/1');
  assert.equal(proposal.actionId, 'open_arms_cli');
  assert.equal(proposal.name, 'Open arms');
  assert.equal(proposal.frameCount, 1);
  assert.equal(proposal.loop, true);
  assert.equal(proposal.durationMs, 140);
  assert.equal(proposal.basedOnBundle, 'starter-humanoid');
  const armsOpen = proposal.openPoses.find((entry) => entry.layer === 'arms');
  assert.ok(armsOpen, JSON.stringify(proposal.openPoses));
  assert.equal(armsOpen.samplePrefix, 'open-poses/arms');
  assert.equal(proposal.frames[0]!.layers.arms?.variant, 'arms_open_1');

  for (const open of proposal.openPoses) {
    for (const frame of open.frames) {
      const samplePath = join(outDir, `${open.samplePrefix}-${frame}.png`);
      assert.equal(existsSync(samplePath), true, samplePath);
      const decoded = decodePng(readFileSync(samplePath), { maxDimension: 64 });
      assert.equal(decoded.width, 64);
      assert.equal(decoded.height, 64);
    }
  }
  const readme = readFileSync(join(outDir, 'README.md'), 'utf8');
  assert.match(readme, /^<!-- pxs-action-proposal -->/);
  assert.match(readme, /Motion brief/);
  assert.match(readme, /actionLib: "2\.0\.0"/);
  assert.match(readme, /reviewed PR/);
  for (const path of proposal.requiredChanges) {
    assert.ok(readme.includes(path), `README lists required change ${path}`);
  }
  for (const open of proposal.openPoses) {
    for (const frame of open.frames) {
      assert.ok(readme.includes(`./${open.samplePrefix}-${frame}.png`), `README links ${open.samplePrefix}-${frame}.png`);
    }
  }
});

test('slice proposal defaults --out-dir to ./pxs-action-proposals/<id>/ under the cwd', (t: TestContext) => {
  const root = tempDir(t);
  const { sheet, mask } = openArmsInputs(root);
  const child = runCli([
    'slice', join(STARTER_DIR, 'character.json'),
    '--sheet', sheet,
    '--mask', mask,
    '--id', 'open_arms_default',
    '--name', 'Open arms',
    '--frames', '1',
  ], root);
  assert.equal(child.status, 3, child.stderr || child.stdout);
  const outDir = join(root, 'pxs-action-proposals', 'open_arms_default');
  assert.equal(existsSync(join(outDir, 'open_arms_default.proposal.json')), true);
  assert.equal(existsSync(join(outDir, 'README.md')), true);
  assert.equal(existsSync(join(outDir, 'open-poses', 'arms-0.png')), true);
});

test('open-pose slice run never mutates packages, fixtures or the input workspace', (t: TestContext) => {
  const root = tempDir(t);
  const { sheet, mask } = openArmsInputs(root);
  const inputWorkspace = join(root, 'workspace');
  mkdirSync(inputWorkspace, { recursive: true });
  writeFileSync(join(inputWorkspace, 'character.json'), readFileSync(join(STARTER_DIR, 'character.json')));
  const packagesDir = resolve(REPO_ROOT, 'packages');
  const fixturesDir = resolve(REPO_ROOT, 'fixtures');
  const before = [hashTree(packagesDir), hashTree(fixturesDir), hashTree(inputWorkspace)];

  const bundleChild = runCli([
    'slice', join(STARTER_DIR, 'character.json'),
    '--sheet', sheet,
    '--mask', mask,
    '--id', 'open_arms_bundle',
    '--name', 'Open arms',
    '--frames', '1',
    '--out-dir', join(root, 'out-bundle'),
  ]);
  assert.equal(bundleChild.status, 3, bundleChild.stderr || bundleChild.stdout);
  const workspaceChild = runCli([
    'slice', inputWorkspace,
    '--sheet', sheet,
    '--mask', mask,
    '--id', 'open_arms_workspace',
    '--name', 'Open arms',
    '--frames', '1',
    '--out-dir', join(root, 'out-workspace'),
  ], root);
  assert.equal(workspaceChild.status, 3, workspaceChild.stderr || workspaceChild.stdout);

  assert.deepEqual([hashTree(packagesDir), hashTree(fixturesDir), hashTree(inputWorkspace)], before);
  assert.equal(existsSync(join(STARTER_DIR, '.pxs-gen')), false);
  assert.equal(existsSync(join(inputWorkspace, '.pxs-gen')), false);
  assert.equal(existsSync(join(root, '.pxs-gen')), false);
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

test('slice refuses an --out-dir under packages/ or fixtures/ with OUTPUT_PATH_REFUSED', (t: TestContext) => {
  const root = tempDir(t);
  const sheet = join(root, 'walk-sheet.png');
  writeFileSync(sheet, walkSheet());
  for (const outDir of ['packages/slice-out', 'fixtures/slice-out']) {
    const child = runCli([
      'slice', STARTER_DIR,
      '--sheet', sheet,
      '--id', 'wave_outdir',
      '--name', 'Wave',
      '--frames', '4',
      '--out-dir', outDir,
    ]);
    assert.equal(child.status, 2, child.stderr || child.stdout);
    assert.equal(child.stdout, '');
    const error = parseCliError(child.stderr);
    assert.equal(error.code, 'OUTPUT_PATH_REFUSED');
  }
});

test('nested cwd inside packages/ refuses the default proposal out-dir without writing', (t: TestContext) => {
  const root = tempDir(t);
  const { sheet, mask } = openArmsInputs(root);
  const cwd = resolve(REPO_ROOT, 'packages', 'cli');
  const defaultDir = join(cwd, 'pxs-action-proposals', 'open_arms_nested');
  const existed = existsSync(defaultDir);
  const child = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--mask', mask,
    '--id', 'open_arms_nested',
    '--name', 'Open arms',
    '--frames', '1',
  ], cwd);
  assert.equal(child.status, 2, child.stderr || child.stdout);
  assert.equal(child.stdout, '');
  assert.equal(parseCliError(child.stderr).code, 'OUTPUT_PATH_REFUSED');
  assert.equal(existsSync(defaultDir), existed);
});

test('proposal out-dir refuses a symlink child that resolves into a protected file', (t: TestContext) => {
  const root = tempDir(t);
  const { sheet, mask } = openArmsInputs(root);
  const outDir = join(root, 'proposal');
  mkdirSync(outDir, { recursive: true });
  const protectedFile = resolve(REPO_ROOT, 'fixtures/starter-humanoid/character.json');
  const protectedBefore = readFileSync(protectedFile);
  symlinkSync(protectedFile, join(outDir, 'README.md'));
  const child = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--mask', mask,
    '--id', 'open_arms_link',
    '--name', 'Open arms',
    '--frames', '1',
    '--out-dir', outDir,
  ]);
  assert.equal(child.status, 2, child.stderr || child.stdout);
  assert.equal(child.stdout, '');
  assert.equal(parseCliError(child.stderr).code, 'OUTPUT_PATH_REFUSED');
  assert.deepEqual(readFileSync(protectedFile), protectedBefore);
  assert.equal(existsSync(join(outDir, 'open_arms_link.proposal.json')), false);
});

test('closed --out refuses the input bundle and its symlink alias without modifying it', (t: TestContext) => {
  const root = tempDir(t);
  const bundlePath = join(root, 'character.json');
  writeFileSync(bundlePath, readFileSync(join(STARTER_DIR, 'character.json')));
  const bundleBefore = readFileSync(bundlePath);
  const sheet = join(root, 'walk-sheet.png');
  writeFileSync(sheet, walkSheet());
  const same = runCli([
    'slice', bundlePath,
    '--sheet', sheet,
    '--id', 'walk_same',
    '--name', 'Walk',
    '--frames', '4',
    '--out', bundlePath,
  ]);
  assert.equal(same.status, 2, same.stderr || same.stdout);
  assert.equal(same.stdout, '');
  assert.equal(parseCliError(same.stderr).code, 'OUTPUT_PATH_REFUSED');
  assert.deepEqual(readFileSync(bundlePath), bundleBefore);

  const alias = join(root, 'alias.json');
  symlinkSync(bundlePath, alias);
  const aliased = runCli([
    'slice', root,
    '--sheet', sheet,
    '--id', 'walk_alias',
    '--name', 'Walk',
    '--frames', '4',
    '--out', alias,
  ]);
  assert.equal(aliased.status, 2, aliased.stderr || aliased.stdout);
  assert.equal(aliased.stdout, '');
  assert.equal(parseCliError(aliased.stderr).code, 'OUTPUT_PATH_REFUSED');
  assert.deepEqual(readFileSync(bundlePath), bundleBefore);
});

test('proposal --out-dir . and an unrelated existing README.md are refused unchanged', (t: TestContext) => {
  const root = tempDir(t);
  const { sheet, mask } = openArmsInputs(root);
  writeFileSync(join(root, 'README.md'), '# unrelated project readme\n');
  const readmePath = join(root, 'README.md');
  const dot = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--mask', mask,
    '--id', 'open_arms_dot',
    '--name', 'Open arms',
    '--frames', '1',
    '--out-dir', '.',
  ], root);
  assert.equal(dot.status, 2, dot.stderr || dot.stdout);
  assert.equal(dot.stdout, '');
  assert.equal(parseCliError(dot.stderr).code, 'OUTPUT_PATH_REFUSED');
  assert.equal(readFileSync(readmePath, 'utf8'), '# unrelated project readme\n');
  assert.equal(existsSync(join(root, 'open_arms_dot.proposal.json')), false);

  const outDir = join(root, 'proposal');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'README.md'), '# hand-written notes\n');
  const nested = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--mask', mask,
    '--id', 'open_arms_readme',
    '--name', 'Open arms',
    '--frames', '1',
    '--out-dir', outDir,
  ]);
  assert.equal(nested.status, 2, nested.stderr || nested.stdout);
  assert.equal(nested.stdout, '');
  assert.equal(parseCliError(nested.stderr).code, 'OUTPUT_PATH_REFUSED');
  assert.equal(readFileSync(join(outDir, 'README.md'), 'utf8'), '# hand-written notes\n');
  assert.equal(existsSync(join(outDir, 'open_arms_readme.proposal.json')), false);
});

test('re-running into a prior proposal directory and prior closed --out file is allowed', (t: TestContext) => {
  const root = tempDir(t);
  const { sheet: openSheet, mask: openMask } = openArmsInputs(root);
  const outDir = join(root, 'proposal');
  const openArgs = [
    'slice', STARTER_DIR,
    '--sheet', openSheet,
    '--mask', openMask,
    '--id', 'open_arms_rerun',
    '--name', 'Open arms',
    '--frames', '1',
    '--out-dir', outDir,
  ];
  const first = runCli(openArgs);
  assert.equal(first.status, 3, first.stderr || first.stdout);
  const firstReadme = readFileSync(join(outDir, 'README.md'), 'utf8');
  const firstProposal = readFileSync(join(outDir, 'open_arms_rerun.proposal.json'), 'utf8');
  const firstSample = readFileSync(join(outDir, 'open-poses', 'arms-0.png'));
  const second = runCli(openArgs);
  assert.equal(second.status, 3, second.stderr || second.stdout);
  assert.equal(readFileSync(join(outDir, 'README.md'), 'utf8'), firstReadme);
  assert.equal(readFileSync(join(outDir, 'open_arms_rerun.proposal.json'), 'utf8'), firstProposal);
  assert.deepEqual(readFileSync(join(outDir, 'open-poses', 'arms-0.png')), firstSample);

  const walkSheetPath = join(root, 'walk-sheet.png');
  writeFileSync(walkSheetPath, walkSheet());
  const walkMaskPath = join(root, 'walk-mask.png');
  writeFileSync(walkMaskPath, walkMaskSheet());
  const closedOut = join(root, 'walk.json');
  const closedArgs = [
    'slice', STARTER_DIR,
    '--sheet', walkSheetPath,
    '--mask', walkMaskPath,
    '--id', 'walk_closed_rerun',
    '--name', 'Walk',
    '--frames', '4',
    '--out', closedOut,
  ];
  const closedFirst = runCli(closedArgs);
  assert.equal(closedFirst.status, 0, closedFirst.stderr || closedFirst.stdout);
  const firstText = readFileSync(closedOut, 'utf8');
  const closedSecond = runCli(closedArgs);
  assert.equal(closedSecond.status, 0, closedSecond.stderr || closedSecond.stdout);
  assert.equal(readFileSync(closedOut, 'utf8'), firstText);
});

test('proposal re-run refuses a hand-authored open-poses sample with no prior proposal', (t: TestContext) => {
  const root = tempDir(t);
  const { sheet, mask } = openArmsInputs(root);
  const outDir = join(root, 'proposal');
  mkdirSync(join(outDir, 'open-poses'), { recursive: true });
  const samplePath = join(outDir, 'open-poses', 'arms-0.png');
  writeFileSync(samplePath, 'hand-authored');
  const child = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--mask', mask,
    '--id', 'open_arms_unowned',
    '--name', 'Open arms',
    '--frames', '1',
    '--out-dir', outDir,
  ]);
  assert.equal(child.status, 2, child.stderr || child.stdout);
  assert.equal(child.stdout, '');
  assert.equal(parseCliError(child.stderr).code, 'OUTPUT_PATH_REFUSED');
  assert.equal(readFileSync(samplePath, 'utf8'), 'hand-authored');
  assert.equal(existsSync(join(outDir, 'README.md')), false);
  assert.equal(existsSync(join(outDir, 'open_arms_unowned.proposal.json')), false);
});

test('proposal re-run refuses a directory owned by a different action', (t: TestContext) => {
  const root = tempDir(t);
  const { sheet, mask } = openArmsInputs(root);
  const outDir = join(root, 'proposal');
  const first = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--mask', mask,
    '--id', 'open_arms_owner',
    '--name', 'Open arms',
    '--frames', '1',
    '--out-dir', outDir,
  ]);
  assert.equal(first.status, 3, first.stderr || first.stdout);
  const priorReadme = readFileSync(join(outDir, 'README.md'), 'utf8');
  const second = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--mask', mask,
    '--id', 'open_arms_other',
    '--name', 'Open arms other',
    '--frames', '1',
    '--out-dir', outDir,
  ]);
  assert.equal(second.status, 2, second.stderr || second.stdout);
  assert.equal(second.stdout, '');
  assert.equal(parseCliError(second.stderr).code, 'OUTPUT_PATH_REFUSED');
  assert.equal(readFileSync(join(outDir, 'README.md'), 'utf8'), priorReadme);
  assert.equal(existsSync(join(outDir, 'open_arms_other.proposal.json')), false);
});

test('proposal re-run refuses input-image aliases and multiply-linked samples', (t: TestContext) => {
  const root = tempDir(t);
  const { sheet, mask } = openArmsInputs(root);
  const outDir = join(root, 'proposal');
  const args = [
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--mask', mask,
    '--id', 'open_arms_links',
    '--name', 'Open arms',
    '--frames', '1',
    '--out-dir', outDir,
  ];
  const first = runCli(args);
  assert.equal(first.status, 3, first.stderr || first.stdout);
  const samplePath = join(outDir, 'open-poses', 'arms-0.png');
  const sampleBefore = readFileSync(samplePath);
  const sheetBefore = readFileSync(sheet);
  rmSync(samplePath);
  linkSync(sheet, samplePath);
  const aliased = runCli(args);
  assert.equal(aliased.status, 2, aliased.stderr || aliased.stdout);
  assert.equal(parseCliError(aliased.stderr).code, 'OUTPUT_PATH_REFUSED');

  rmSync(samplePath);
  writeFileSync(sheet, sheetBefore);
  writeFileSync(samplePath, sampleBefore);
  linkSync(samplePath, join(root, 'extra.png'));
  const linked = runCli(args);
  assert.equal(linked.status, 2, linked.stderr || linked.stdout);
  assert.equal(parseCliError(linked.stderr).code, 'OUTPUT_PATH_REFUSED');
});

test('closed action from nested cwd writes --out; open action without explicit out-dir is refused', (t: TestContext) => {
  const root = tempDir(t);
  const walkSheetPath = join(root, 'walk-sheet.png');
  writeFileSync(walkSheetPath, walkSheet());
  const walkMaskPath = join(root, 'walk-mask.png');
  writeFileSync(walkMaskPath, walkMaskSheet());
  const cwd = resolve(REPO_ROOT, 'packages', 'cli');
  const closedOut = join(root, 'walk.json');
  const closed = runCli([
    'slice', STARTER_DIR,
    '--sheet', walkSheetPath,
    '--mask', walkMaskPath,
    '--id', 'walk_nested_closed',
    '--name', 'Walk',
    '--frames', '4',
    '--out', closedOut,
  ], cwd);
  assert.equal(closed.status, 0, closed.stderr || closed.stdout);
  assert.equal(existsSync(closedOut), true);

  const { sheet, mask } = openArmsInputs(root);
  const defaultDir = join(cwd, 'pxs-action-proposals', 'open_arms_nested_open');
  const open = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--mask', mask,
    '--id', 'open_arms_nested_open',
    '--name', 'Open arms',
    '--frames', '1',
  ], cwd);
  assert.equal(open.status, 2, open.stderr || open.stdout);
  assert.equal(open.stdout, '');
  assert.equal(parseCliError(open.stderr).code, 'OUTPUT_PATH_REFUSED');
  assert.equal(existsSync(defaultDir), false);
});

test('proposal rerun deletes only stale prior-listed samples and stays idempotent', (t: TestContext) => {
  const root = tempDir(t);
  const outDir = join(root, 'proposal');
  const openFrame = openArmsFrameRgba();
  const openMask = maskFrameFrom(openFrame);
  const closedFrame = closedArmsFrameRgba();
  const closedMask = maskFrameFrom(closedFrame);
  const sheet1 = join(root, 'sheet-1.png');
  const mask1 = join(root, 'mask-1.png');
  writeFileSync(sheet1, sheetFromFrames([openFrame, openFrame], 2, 2));
  writeFileSync(mask1, sheetFromFrames([openMask, openMask], 2, 2));
  const first = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet1,
    '--mask', mask1,
    '--id', 'open_reconcile',
    '--name', 'Open reconcile',
    '--frames', '2',
    '--out-dir', outDir,
  ]);
  assert.equal(first.status, 3, first.stderr || first.stdout);
  assert.equal(existsSync(join(outDir, 'open-poses', 'arms-0.png')), true);
  assert.equal(existsSync(join(outDir, 'open-poses', 'arms-1.png')), true);
  const firstProposal = JSON.parse(readFileSync(join(outDir, 'open_reconcile.proposal.json'), 'utf8')) as {
    openPoses: Array<{ layer: string; frames: number[] }>;
  };
  assert.deepEqual(firstProposal.openPoses, [{ layer: 'arms', frames: [0, 1], samplePrefix: 'open-poses/arms' }]);

  const sheet2 = join(root, 'sheet-2.png');
  const mask2 = join(root, 'mask-2.png');
  writeFileSync(sheet2, sheetFromFrames([openFrame, closedFrame], 2, 2));
  writeFileSync(mask2, sheetFromFrames([openMask, closedMask], 2, 2));
  const secondArgs = [
    'slice', STARTER_DIR,
    '--sheet', sheet2,
    '--mask', mask2,
    '--id', 'open_reconcile',
    '--name', 'Open reconcile',
    '--frames', '2',
    '--out-dir', outDir,
  ];
  const second = runCli(secondArgs);
  assert.equal(second.status, 3, second.stderr || second.stdout);
  assert.equal(existsSync(join(outDir, 'open-poses', 'arms-0.png')), true);
  assert.equal(existsSync(join(outDir, 'open-poses', 'arms-1.png')), false);
  const secondProposal = JSON.parse(readFileSync(join(outDir, 'open_reconcile.proposal.json'), 'utf8')) as {
    openPoses: Array<{ layer: string; frames: number[] }>;
  };
  assert.deepEqual(secondProposal.openPoses, [{ layer: 'arms', frames: [0], samplePrefix: 'open-poses/arms' }]);
  const secondReadme = readFileSync(join(outDir, 'README.md'), 'utf8');

  const third = runCli(secondArgs);
  assert.equal(third.status, 3, third.stderr || third.stdout);
  assert.equal(existsSync(join(outDir, 'open-poses', 'arms-0.png')), true);
  assert.equal(existsSync(join(outDir, 'open-poses', 'arms-1.png')), false);
  assert.equal(readFileSync(join(outDir, 'README.md'), 'utf8'), secondReadme);
});

test('proposal rerun refuses a directory at a prior-listed sample path without changes', (t: TestContext) => {
  const root = tempDir(t);
  const { sheet, mask } = openArmsInputs(root);
  const outDir = join(root, 'proposal');
  const args = [
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--mask', mask,
    '--id', 'open_dir_target',
    '--name', 'Open dir target',
    '--frames', '1',
    '--out-dir', outDir,
  ];
  const first = runCli(args);
  assert.equal(first.status, 3, first.stderr || first.stdout);
  const samplePath = join(outDir, 'open-poses', 'arms-0.png');
  rmSync(samplePath);
  mkdirSync(samplePath);
  const before = hashTree(outDir);
  const second = runCli(args);
  assert.equal(second.status, 2, second.stderr || second.stdout);
  assert.equal(second.stdout, '');
  assert.equal(parseCliError(second.stderr).code, 'OUTPUT_PATH_REFUSED');
  assert.equal(hashTree(outDir), before);
});

test('closed --out refuses an existing unrelated file and leaves it unchanged', (t: TestContext) => {
  const root = tempDir(t);
  const sheet = join(root, 'walk-sheet.png');
  writeFileSync(sheet, walkSheet());
  const out = join(root, 'notes.md');
  writeFileSync(out, '# notes\n');
  const child = runCli([
    'slice', STARTER_DIR,
    '--sheet', sheet,
    '--id', 'walk_unrelated',
    '--name', 'Walk',
    '--frames', '4',
    '--out', out,
  ]);
  assert.equal(child.status, 2, child.stderr || child.stdout);
  assert.equal(child.stdout, '');
  assert.equal(parseCliError(child.stderr).code, 'OUTPUT_PATH_REFUSED');
  assert.equal(readFileSync(out, 'utf8'), '# notes\n');
});
