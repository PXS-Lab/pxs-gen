import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

import { decodeRigIndices, transcodeRigBundle } from '@pxs-gen/runtime';
import * as workspace from '@pxs-gen/pipeline';
import {
  ARCH_GRID,
  ARCH_GRID_2X4,
  compileRigCharacter,
  decodePng,
  emitAction,
  encodeRgbaPng,
  extractNb3,
  getRigProfile,
} from '@pxs-gen/pipeline';
import type {
  ActionSpec,
  CompileRigInput,
  EmittedAction,
  ExtractResult,
  RigCharacterBundle,
  SerializedActionDirection,
  SerializedIndexedLayer,
  SerializedIndexedSprite,
} from '@pxs-gen/pipeline';

function canonicalStringify(value: unknown): string {
  const fn: unknown = Reflect.get(workspace, 'canonicalStringify');
  assert.equal(typeof fn, 'function', 'missing @pxs-gen/pipeline export: canonicalStringify');
  return (fn as (value: unknown) => string)(value);
}

type RawGearInput = NonNullable<CompileRigInput['gear']>[number];

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const CLI_BIN = join(REPO_ROOT, 'packages/cli/src/bin.ts');
const ACTION_IDS = [
  'idle', 'walk', 'run', 'walk_exhausted', 'skid', 'jump', 'fall', 'roll',
  'guard', 'parry_recoil', 'hit', 'death', 'attack_unarmed', 'cast', 'attack',
] as const;
const SIMPLE_ACTION_IDS = ['idle', 'walk', 'run'] as const;
const ACTION_DIR = join(REPO_ROOT, 'packages/pipeline/actions/side_chibi_64');
const REF_OUTPUTS = ['ref2.png', 'partIdMask.png', 'sockets.json', 'prompts.json'] as const;
const SHIPPED_RIGS = [
  {
    id: 'side_chibi_64_mvp',
    profile: 'side_chibi_64',
    path: 'packages/pipeline/rigs/side_chibi_64_mvp/rig.json',
    layers: 71,
    directions: ['R'],
    actions: [
      'attack_unarmed', 'cast', 'death', 'fall', 'guard', 'hit', 'idle',
      'jump', 'parry_recoil', 'roll', 'run', 'skid', 'walk', 'walk_exhausted',
    ],
  },
  {
    id: 'cozy_48_pilot',
    profile: 'cozy_48',
    path: 'packages/pipeline/rigs/cozy_48_pilot/rig.json',
    layers: 28,
    directions: ['E', 'N', 'S'],
    actions: ['walk'],
  },
  {
    id: 'studio_64_pilot',
    profile: 'studio_64',
    path: 'packages/pipeline/rigs/studio_64_pilot/rig.json',
    layers: 29,
    directions: ['E', 'N', 'S'],
    actions: ['walk'],
  },
  {
    id: 'cozy_48_iso8',
    profile: 'cozy_48_iso8',
    path: 'packages/pipeline/rigs/cozy_48_iso8/rig.json',
    layers: 46,
    directions: ['E', 'N', 'NE', 'S', 'SE'],
    actions: ['walk'],
  },
  {
    id: 'studio_64_iso8',
    profile: 'studio_64_iso8',
    path: 'packages/pipeline/rigs/studio_64_iso8/rig.json',
    layers: 47,
    directions: ['E', 'N', 'NE', 'S', 'SE'],
    actions: ['walk'],
  },
  {
    id: 'chibi_32_iso8',
    profile: 'chibi_32_iso8',
    path: 'packages/pipeline/rigs/chibi_32_iso8/rig.json',
    layers: 47,
    directions: ['E', 'N', 'NE', 'S', 'SE'],
    actions: ['walk'],
  },
  {
    id: 'heroic_128_pilot',
    profile: 'heroic_128',
    path: 'packages/pipeline/rigs/heroic_128_pilot/rig.json',
    layers: 52,
    directions: ['E', 'N', 'S'],
    actions: ['walk'],
  },
  {
    id: 'heroic_256_pilot',
    profile: 'heroic_256',
    path: 'packages/pipeline/rigs/heroic_256_pilot/rig.json',
    layers: 3,
    directions: ['E', 'N', 'S'],
    actions: ['walk'],
  },
  {
    id: 'quad_pet_64_shiba',
    profile: 'quad_pet_64',
    path: 'packages/pipeline/rigs/quad_pet_64_shiba/rig.json',
    layers: 48,
    directions: ['E', 'N', 'NE', 'S', 'SE'],
    actions: ['walk'],
  },
] as const;

type CliChild = SpawnSyncReturns<string>;

function runCli(args: string[], cwd = REPO_ROOT): CliChild {
  const child = spawnSync(process.execPath, [CLI_BIN, ...args], { cwd, encoding: 'utf8' });
  assert.ifError(child.error);
  return child;
}

function parseError(stderr: string): { code: string; message: string; details: unknown } {
  const error = JSON.parse(stderr) as { code: string; message: string; details: unknown };
  assert.equal(typeof error.code, 'string');
  assert.equal(typeof error.message, 'string');
  assert.ok(Object.hasOwn(error, 'details'));
  return error;
}

function assertSuccess(child: CliChild): unknown {
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const result: unknown = JSON.parse(child.stdout);
  assert.equal(child.stdout, `${canonicalStringify(result)}\n`);
  return result;
}

function assertFailure(
  child: CliChild,
  expected: { codes?: readonly string[]; message?: RegExp; absentMessage?: RegExp } = {},
): { code: string; message: string; details: unknown } {
  assert.notEqual(child.status, 0, child.stdout);
  assert.equal(child.stdout, '');
  const error = parseError(child.stderr);
  assert.notEqual(error.code, 'INTERNAL_ERROR', child.stderr);
  if (expected.codes !== undefined) assert.ok(expected.codes.includes(error.code), child.stderr);
  if (expected.message !== undefined) assert.match(error.message, expected.message);
  if (expected.absentMessage !== undefined) assert.doesNotMatch(error.message, expected.absentMessage);
  return error;
}

function makeTemp(t: TestContext, prefix: string): string {
  const root = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

function writePng(path: string, image: { width: number; height: number; rgba: Uint8Array }): void {
  writeFileSync(path, encodeRgbaPng(image));
}

function assertRefOutputs(out: string, expected: EmittedAction): unknown {
  assert.deepEqual(readdirSync(out).sort(), [...REF_OUTPUTS].sort());
  assert.deepEqual(readFileSync(join(out, 'ref2.png')), Buffer.from(expected.card.png));
  assert.deepEqual(readFileSync(join(out, 'partIdMask.png')), Buffer.from(expected.partMask.png));
  assert.deepEqual(readJson(join(out, 'sockets.json')), JSON.parse(canonicalStringify(expected.sockets)));

  const prompts = readJson<unknown>(join(out, 'prompts.json'));
  const promptJson = canonicalStringify(prompts);
  assert.match(promptJson, /"channel":"A"|Mode A/);
  assert.match(promptJson, /"channel":"B"|Mode B/);
  assert.ok(promptJson.includes(expected.actionId), 'prompts identify the selected action');
  assert.ok(promptJson.includes(expected.profile), 'prompts identify the selected profile');
  return prompts;
}

function refBytes(out: string): Buffer[] {
  return REF_OUTPUTS.map((name) => readFileSync(join(out, name)));
}

function syntheticRawCard(layout: '1x4' | '2x4'): Uint8Array {
  const grid = layout === '1x4' ? ARCH_GRID.studio_64.grid : ARCH_GRID_2X4.studio_64.grid;
  const scale = 12;
  const width = grid[0] * scale;
  const height = grid[1] * scale;
  const rgba = new Uint8Array(width * height * 4);
  for (let offset = 0; offset < rgba.length; offset += 4) rgba.set([255, 0, 255, 255], offset);

  const paint = (x0: number, y0: number, x1: number, y1: number, color: readonly number[]): void => {
    for (let vy = y0; vy <= y1; vy += 1) {
      for (let vx = x0; vx <= x1; vx += 1) {
        for (let y = vy * scale; y < (vy + 1) * scale; y += 1) {
          for (let x = vx * scale; x < (vx + 1) * scale; x += 1) {
            rgba.set([color[0]!, color[1]!, color[2]!, 255], (y * width + x) * 4);
          }
        }
      }
    }
  };
  const drawFrame = (left: number, baseY: number): void => {
    paint(left + 20, baseY - 48, left + 28, baseY - 8, [245, 200, 170]);
    paint(left + 18, baseY - 8, left + 30, baseY - 1, [100, 140, 190]);
    paint(left + 20, baseY - 1, left + 22, baseY, [12, 12, 12]);
    paint(left + 27, baseY - 1, left + 29, baseY, [12, 12, 12]);
  };

  if (layout === '1x4') {
    const config = ARCH_GRID.studio_64;
    config.centers.forEach((center, index) => drawFrame(center - 32, config.base_y));
    assert.equal(config.centers.length, 4);
  } else {
    const config = ARCH_GRID_2X4.studio_64;
    for (let row = 0; row < 2; row += 1) {
      for (let column = 0; column < 4; column += 1) {
        drawFrame(config.x_bounds[column]!, config.row_base_y[row]!);
      }
    }
  }
  return encodeRgbaPng({ width, height, rgba });
}

function syntheticCozyRawCard(): Uint8Array {
  const cfg = ARCH_GRID_2X4.cozy_48;
  const scale = 8;
  const width = cfg.grid[0] * scale;
  const height = cfg.grid[1] * scale;
  const rgba = new Uint8Array(width * height * 4);
  for (let offset = 0; offset < rgba.length; offset += 4) rgba.set([255, 0, 255, 255], offset);
  for (let frame = 0; frame < 8; frame += 1) {
    const row = Math.floor(frame / 4);
    const col = frame % 4;
    const vx0 = cfg.x_bounds[col]!;
    const vy0 = cfg.y_bounds[row]!;
    for (let y = vy0 + 10; y <= vy0 + 40; y += 1) {
      for (let x = vx0 + 10; x <= vx0 + 24; x += 1) {
        for (let yy = y * scale; yy < (y + 1) * scale; yy += 1) {
          for (let xx = x * scale; xx < (x + 1) * scale; xx += 1) {
            rgba.set([90, 130, 190, 255], (yy * width + xx) * 4);
          }
        }
      }
    }
  }
  return encodeRgbaPng({ width, height, rgba });
}

function extractionTelemetry(result: ExtractResult): Omit<ExtractResult, 'strip'> {
  const { strip: _strip, ...telemetry } = result;
  return telemetry;
}

function assertExtractOutputs(out: string, expected: ExtractResult, direction: string): void {
  assert.deepEqual(readdirSync(out).sort(), ['strip.png', 'telemetry.json']);
  assert.deepEqual(readFileSync(join(out, 'strip.png')), Buffer.from(encodeRgbaPng(expected.strip)));
  const telemetry = readJson<unknown>(join(out, 'telemetry.json'));
  assert.deepEqual(telemetry, { ...extractionTelemetry(expected), direction });
  const frames = telemetry.frames;
  assert.equal(frames.length, expected.frames.length);
  for (const frame of frames) assert.equal(typeof frame.footY, 'number');
}

interface IndexedRef {
  path: string;
  sprite: SerializedIndexedSprite | SerializedIndexedLayer;
}

function indexedLayers(bundle: unknown): IndexedRef[] {
  const refs: IndexedRef[] = [];
  const visit = (value: unknown, path: string): void => {
    if (value === null || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, `${path}.${index}`));
      return;
    }
    const object = value as Record<string, unknown>;
    if (typeof object.indices === 'string') {
      refs.push({ path, sprite: object as unknown as IndexedRef['sprite'] });
      return;
    }
    for (const [key, child] of Object.entries(object)) visit(child, path === '' ? key : `${path}.${key}`);
  };
  visit(bundle, '');
  return refs;
}

function decodedLayers(bundle: unknown): Array<{ path: string; indices: Uint8Array }> {
  return indexedLayers(bundle).map(({ path, sprite }) => ({
    path,
    indices: decodeRigIndices(sprite, sprite.width * sprite.height),
  }));
}

function expectedStats(
  rig: (typeof SHIPPED_RIGS)[number],
  codec: 'rle-b64/1' | 'raw-b64/1',
  bytes: number,
): unknown {
  return {
    schemaVersion: 'pxs-rig-character/1',
    id: rig.id,
    profile: rig.profile,
    codecs: [codec],
    layerCount: rig.layers,
    directions: rig.directions,
    actions: rig.actions,
    bytes,
  };
}

test('AC-1 ref --list-profiles lists exactly the shipped profiles without writing files', (t) => {
  const cwd = makeTemp(t, 'pxs-cli-ref-list-');
  assert.deepEqual(assertSuccess(runCli(['ref', '--list-profiles'], cwd)), {
    profiles: [
      'side_chibi_64',
      'cozy_48',
      'cozy_48_iso8',
      'studio_64',
      'studio_64_iso8',
      'chibi_32',
      'chibi_32_iso8',
      'heroic_128',
      'heroic_128_iso8',
      'heroic_256',
      'heroic_256_iso8',
      'quad_pet_64',
    ],
    actions: {
      side_chibi_64: [...ACTION_IDS],
      cozy_48: [...SIMPLE_ACTION_IDS],
      cozy_48_iso8: [...SIMPLE_ACTION_IDS],
      studio_64: [...SIMPLE_ACTION_IDS],
      studio_64_iso8: [...SIMPLE_ACTION_IDS],
      chibi_32: [...SIMPLE_ACTION_IDS],
      chibi_32_iso8: [...SIMPLE_ACTION_IDS],
      heroic_128: [...SIMPLE_ACTION_IDS],
      heroic_128_iso8: [...SIMPLE_ACTION_IDS],
      heroic_256: [...SIMPLE_ACTION_IDS],
      heroic_256_iso8: [...SIMPLE_ACTION_IDS],
      quad_pet_64: [...SIMPLE_ACTION_IDS],
    },
    species: ['cat_chibi', 'dog_shiba', 'fox_spirit', 'teacup_piggy'],
  });
  assert.deepEqual(readdirSync(cwd), []);
});

test('AC-2 ref --action writes deterministic cards, masks, sockets, and directional dual-channel prompts', (t) => {
  const root = makeTemp(t, 'pxs-cli-ref-action-');
  const action = readJson<ActionSpec>(join(ACTION_DIR, 'walk.json'));
  const expected = emitAction({ action, profile: getRigProfile('side_chibi_64') });
  const first = join(root, 'e-first');
  const second = join(root, 'e-second');
  const north = join(root, 'north');

  assertSuccess(runCli([
    'ref', '--action', join(ACTION_DIR, 'walk.json'), '--profile', 'side_chibi_64', '--dir', 'E', '--out', first,
  ]));
  assertSuccess(runCli([
    'ref', '--action', join(ACTION_DIR, 'walk.json'), '--profile', 'side_chibi_64', '--dir', 'E', '--out', second,
  ]));
  assertSuccess(runCli([
    'ref', '--action', join(ACTION_DIR, 'walk.json'), '--profile', 'side_chibi_64', '--dir', 'N', '--out', north,
  ]));

  const eastPrompts = assertRefOutputs(first, expected);
  assertRefOutputs(second, expected);
  const northPrompts = assertRefOutputs(north, expected);
  assert.deepEqual(refBytes(second), refBytes(first), 'repeated ref output is byte-deterministic');
  assert.match(canonicalStringify(eastPrompts), /Camera & Facing: E/);
  assert.match(canonicalStringify(northPrompts), /Camera & Facing: N/);
  assert.notDeepEqual(northPrompts, eastPrompts, '--dir changes the emitted prompt contract');
});

test('AC-3 exported side_chibi_64 action presets deep-equal every shipped action JSON', async (t) => {
  if (!existsSync(ACTION_DIR)) {
    t.skip('shipped side_chibi_64 action assets are absent outside the repository');
    return;
  }
  // A static named import would abort the whole fails-first suite before the preset export exists.
  const workspace = await import('@pxs-gen/pipeline') as {
    SIDE_CHIBI_64_ACTION_PRESETS?: Record<string, ActionSpec>;
  };
  const presets = workspace.SIDE_CHIBI_64_ACTION_PRESETS;
  assert.ok(presets, 'SIDE_CHIBI_64_ACTION_PRESETS must be exported by @pxs-gen/pipeline');
  assert.deepEqual(Object.keys(presets).sort(), [...ACTION_IDS].sort());
  for (const id of ACTION_IDS) {
    assert.deepEqual(presets[id], readJson<ActionSpec>(join(ACTION_DIR, `${id}.json`)), `${id} preset drift`);
  }
});

test('AC-3 ref --id emits all fifteen approved action presets through the CLI', async (t) => {
  const root = makeTemp(t, 'pxs-cli-ref-id-');
  // A static named import would abort the whole fails-first suite before the preset export exists.
  const workspace = await import('@pxs-gen/pipeline') as {
    SIDE_CHIBI_64_ACTION_PRESETS?: Record<string, ActionSpec>;
  };
  const presets = workspace.SIDE_CHIBI_64_ACTION_PRESETS;
  assert.ok(presets, 'SIDE_CHIBI_64_ACTION_PRESETS must be exported by @pxs-gen/pipeline');
  assert.deepEqual(Object.keys(presets).sort(), [...ACTION_IDS].sort());

  for (const id of ACTION_IDS) {
    const action = presets[id];
    assert.ok(action, `${id} typed preset`);
    const expected = emitAction({ action, profile: getRigProfile('side_chibi_64') });
    const out = join(root, id);
    assertSuccess(runCli(['ref', '--id', id, '--profile', 'side_chibi_64', '--dir', 'R', '--out', out], root));
    assertRefOutputs(out, expected);
  }
});

test('AC-4 extract 1x4 writes a normalized strip, full telemetry, direction, and auto-pitch data', (t) => {
  const root = makeTemp(t, 'pxs-cli-extract-1x4-');
  const input = join(root, 'raw-1x4.png');
  writeFileSync(input, syntheticRawCard('1x4'));
  const expected = extractNb3(decodePng(readFileSync(input), { maxDimension: 4096 }), {
    archetype: 'studio_64', layout: '1x4', autoPitch: true,
  });
  assert.ok(expected.nativePitch, 'synthetic native pitch is detectable');
  const out = join(root, 'out');
  assertSuccess(runCli([
    'extract', '--input', input, '--profile', 'studio_64', '--layout', '1x4', '--dir', 'S', '--auto-pitch', '--out', out,
  ]));
  assertExtractOutputs(out, expected, 'S');
  const telemetry = readJson<ExtractResult>(join(out, 'telemetry.json'));
  assert.equal(telemetry.layout, '1x4-auto-pitch');
  assert.equal(typeof telemetry.leak_pct, 'number');
  assert.equal(typeof telemetry.var_score, 'number');
  assert.equal(typeof telemetry.floatingFootAlert, 'boolean');
});

test('AC-4 extract 2x4 writes eight normalized frames and retains direction in telemetry', (t) => {
  const root = makeTemp(t, 'pxs-cli-extract-2x4-');
  const input = join(root, 'raw-2x4.png');
  writeFileSync(input, syntheticRawCard('2x4'));
  const expected = extractNb3(decodePng(readFileSync(input), { maxDimension: 4096 }), {
    archetype: 'studio_64', layout: '2x4',
  });
  const out = join(root, 'out');
  assertSuccess(runCli([
    'extract', '--input', input, '--profile', 'studio_64', '--layout', '2x4', '--dir', 'N', '--out', out,
  ]));
  assertExtractOutputs(out, expected, 'N');
  const telemetry = readJson<ExtractResult>(join(out, 'telemetry.json'));
  assert.equal(telemetry.layout, '2x4');
  assert.equal(telemetry.frames.length, 8);
});

test('AC-4 extract supports cozy_48_iso8 through the cozy_48 archetype and rejects invalid layouts cleanly', (t) => {
  const root = makeTemp(t, 'pxs-cli-extract-cozy-iso8-');
  const input = join(root, 'raw-cozy-2x4.png');
  writeFileSync(input, syntheticCozyRawCard());
  const image = decodePng(readFileSync(input), { maxDimension: 4096 });

  const expected2x4 = extractNb3(image, { archetype: 'cozy_48', layout: '2x4' });
  const out2x4 = join(root, 'out-2x4');
  assertSuccess(runCli([
    'extract', '--input', input, '--profile', 'cozy_48_iso8', '--layout', '2x4', '--dir', 'S', '--out', out2x4,
  ]));
  assertExtractOutputs(out2x4, expected2x4, 'S');
  assert.equal(readJson<ExtractResult>(join(out2x4, 'telemetry.json')).frames.length, 8);

  const expectedAuto = extractNb3(image, { archetype: 'cozy_48', layout: 'auto' });
  const outAuto = join(root, 'out-auto');
  assertSuccess(runCli([
    'extract', '--input', input, '--profile', 'cozy_48_iso8', '--out', outAuto,
  ]));
  assertExtractOutputs(outAuto, expectedAuto, 'R');
  assert.equal(readJson<ExtractResult>(join(outAuto, 'telemetry.json')).layout, '2x4');

  for (const layout of ['3x4', '4x4']) {
    assertFailure(runCli([
      'extract', '--input', input, '--profile', 'cozy_48_iso8', '--layout', layout, '--out', join(root, `out-${layout}`),
    ]), { codes: ['INPUT_INVALID'], message: new RegExp(layout) });
  }
});

test('AC-4 extract rejects --layout 1x4 for quad_pet_64 with INPUT_INVALID', (t) => {
  const root = makeTemp(t, 'pxs-cli-extract-quad-');
  const input = join(root, 'raw-quad.png');
  writePng(input, { width: 800, height: 600, rgba: (() => {
    const rgba = new Uint8Array(800 * 600 * 4);
    for (let offset = 0; offset < rgba.length; offset += 4) rgba.set([255, 0, 255, 255], offset);
    return rgba;
  })() });
  assertFailure(runCli([
    'extract', '--input', input, '--profile', 'quad_pet_64', '--layout', '1x4', '--out', join(root, 'out-1x4'),
  ]), { codes: ['INPUT_INVALID'], message: /1x4/ });
  const out = join(root, 'out-2x4');
  assertSuccess(runCli(['extract', '--input', input, '--profile', 'quad_pet_64', '--layout', '2x4', '--out', out]));
  const telemetry = readJson<ExtractResult>(join(out, 'telemetry.json'));
  assert.equal(telemetry.layout, '2x4-quad-fixed-slot');
  assert.equal(telemetry.frames.length, 8);
  assert.deepEqual(telemetry.frames.map((frame) => frame.frame), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('AC-4 extract supports studio_64_iso8 through the studio_64 archetype', (t) => {
  const root = makeTemp(t, 'pxs-cli-extract-studio-iso8-');
  const input = join(root, 'raw-studio-2x4.png');
  writeFileSync(input, syntheticRawCard('2x4'));
  const image = decodePng(readFileSync(input), { maxDimension: 4096 });

  const expected2x4 = extractNb3(image, { archetype: 'studio_64', layout: '2x4' });
  const out2x4 = join(root, 'out-2x4');
  assertSuccess(runCli([
    'extract', '--input', input, '--profile', 'studio_64_iso8', '--layout', '2x4', '--dir', 'S', '--out', out2x4,
  ]));
  assertExtractOutputs(out2x4, expected2x4, 'S');
  assert.equal(readJson<ExtractResult>(join(out2x4, 'telemetry.json')).frames.length, 8);

  const expectedAuto = extractNb3(image, { archetype: 'studio_64', layout: 'auto' });
  const outAuto = join(root, 'out-auto');
  assertSuccess(runCli([
    'extract', '--input', input, '--profile', 'studio_64_iso8', '--out', outAuto,
  ]));
  assertExtractOutputs(outAuto, expectedAuto, 'R');
  assert.equal(readJson<ExtractResult>(join(outAuto, 'telemetry.json')).layout, '2x4');
});

test('AC-4 extract --preserve-air-lift keeps the jump apex above its grounded foot line', (t) => {
  const root = makeTemp(t, 'pxs-cli-extract-lift-');
  const action = readJson<ActionSpec>(join(ACTION_DIR, 'jump.json'));
  const input = join(root, 'jump.png');
  writePng(input, emitAction({ action, profile: getRigProfile('side_chibi_64') }).card.image);
  const image = decodePng(readFileSync(input), { maxDimension: 4096 });
  const grounded = extractNb3(image, { archetype: 'side_chibi_64', layout: '1x4' });
  const lifted = extractNb3(image, { archetype: 'side_chibi_64', layout: '1x4', preserveAirLift: true });
  assert.ok(lifted.frames[2]!.footY! < grounded.frames[2]!.footY!, 'preserve-air-lift changes the apex extraction');

  const out = join(root, 'out');
  assertSuccess(runCli([
    'extract', '--input', input, '--profile', 'side_chibi_64', '--layout', '1x4', '--dir', 'E',
    '--preserve-air-lift', '--out', out,
  ]));
  assertExtractOutputs(out, lifted, 'E');
});

test('AC-5 ref resolves all iso8 profile aliases through PROFILE_ARCHETYPE and accepts SE/NE directions', (t) => {
  const root = makeTemp(t, 'pxs-cli-ref-iso8-alias-');
  const makeAction = (profile: string, frameCount: 4 | 8): ActionSpec => ({
    schemaVersion: 'pxs-action/1',
    id: 'walk',
    profile: profile as unknown as ActionSpec['profile'],
    frameDurationMs: 120,
    loop: true,
    weaponSocket: 'weapon_float',
    frames: Array.from({ length: frameCount }, () => ({})),
  });
  const cases = [
    { profile: 'cozy_48_iso8', archetype: 'cozy_48', layout: '2x4', frames: 8, dir: 'SE' },
    { profile: 'studio_64_iso8', archetype: 'studio_64', layout: '2x4', frames: 8, dir: 'NE' },
    { profile: 'chibi_32_iso8', archetype: 'chibi_32', layout: '2x4', frames: 8, dir: 'SE' },
    { profile: 'heroic_128_iso8', archetype: 'heroic_128', layout: '1x4', frames: 4, dir: 'NE' },
  ] as const;
  for (const entry of cases) {
    const actionPath = join(root, `${entry.profile}.json`);
    writeFileSync(actionPath, JSON.stringify(makeAction(entry.profile, entry.frames)));
    const out = join(root, `out-${entry.profile}`);
    const result = assertSuccess(runCli([
      'ref', '--action', actionPath, '--profile', entry.profile, '--dir', entry.dir, '--out', out,
    ])) as { actionId: string; profile: string; direction: string; out: string };
    assert.equal(result.actionId, 'walk', entry.profile);
    assert.equal(result.profile, entry.profile, entry.profile);
    assert.equal(result.direction, entry.dir, entry.profile);
    assert.deepEqual(readdirSync(out).sort(), [...REF_OUTPUTS].sort(), entry.profile);
    const prompts = canonicalStringify(readJson<unknown>(join(out, 'prompts.json')));
    assert.ok(
      prompts.includes(`(${entry.archetype}, ${entry.layout})`),
      `${entry.profile} card prompts use the aliased archetype ${entry.archetype} and layout ${entry.layout}`,
    );
    assert.ok(prompts.includes(`Camera & Facing: ${entry.dir}`), `${entry.profile} prompt preserves ${entry.dir}`);
    const sockets = readJson<{ profile: string; layout: string; frames: unknown[] }>(join(out, 'sockets.json'));
    assert.equal(sockets.profile, entry.profile, entry.profile);
    assert.equal(sockets.layout, entry.layout, entry.profile);
    assert.equal(sockets.frames.length, entry.frames, entry.profile);
  }

  const quadAction = join(root, 'quad_pet_64.json');
  writeFileSync(quadAction, JSON.stringify(makeAction('quad_pet_64', 8)));
  assertFailure(runCli([
    'ref', '--action', quadAction, '--profile', 'quad_pet_64', '--dir', 'SE', '--out', join(root, 'out-quad-ref'),
  ]), { codes: ['INPUT_INVALID'], message: /quad_iso8/ });

  const topdownAction = join(root, 'studio_64.json');
  writeFileSync(topdownAction, JSON.stringify(makeAction('studio_64', 8)));
  assertFailure(runCli([
    'ref', '--action', topdownAction, '--profile', 'studio_64', '--dir', 'SE', '--out', join(root, 'out-bad-ref'),
  ]), { codes: ['INPUT_INVALID'], message: /SE/ });
});

test('AC-5 extract accepts valid SE/NE for iso8 profiles and rejects them for topdown4 profiles', (t) => {
  const root = makeTemp(t, 'pxs-cli-extract-iso8-dir-');
  const input = join(root, 'raw-studio-2x4.png');
  writeFileSync(input, syntheticRawCard('2x4'));
  const image = decodePng(readFileSync(input), { maxDimension: 4096 });
  const expected = extractNb3(image, { archetype: 'studio_64', layout: '2x4' });
  for (const direction of ['SE', 'NE'] as const) {
    const out = join(root, `out-${direction}`);
    assertSuccess(runCli([
      'extract', '--input', input, '--profile', 'studio_64_iso8', '--layout', '2x4', '--dir', direction, '--out', out,
    ]));
    assertExtractOutputs(out, expected, direction);
    assert.equal(readJson<ExtractResult & { direction?: string }>(join(out, 'telemetry.json')).direction, direction);
  }
  assertFailure(runCli([
    'extract', '--input', input, '--profile', 'studio_64', '--layout', '2x4', '--dir', 'SE', '--out', join(root, 'out-bad'),
  ]), { codes: ['INPUT_INVALID'], message: /SE/ });
});

test('AC-5 ref rejects null, array, and non-object action JSON with INPUT_INVALID', (t) => {
  const root = makeTemp(t, 'pxs-cli-ref-malformed-json-');
  const cases = [
    ['null', 'null'],
    ['array', '[]'],
    ['string', '"idle"'],
    ['number', '42'],
  ] as const;
  for (const [name, text] of cases) {
    const actionPath = join(root, `${name}.json`);
    writeFileSync(actionPath, text);
    const out = join(root, `out-${name}`);
    assertFailure(runCli([
      'ref', '--action', actionPath, '--profile', 'side_chibi_64', '--out', out,
    ]), { codes: ['INPUT_INVALID'], message: /object/i });
    assert.equal(existsSync(out), false, `${name} action JSON writes no output`);
  }
});

test('AC-5 extract rejects a PNG dimension above 8192 and invalid layout, direction, and profile values', (t) => {
  const root = makeTemp(t, 'pxs-cli-extract-invalid-');
  const oversized = join(root, 'oversized.png');
  writePng(oversized, { width: 8193, height: 1, rgba: new Uint8Array(8193 * 4).fill(255) });
  const valid = join(root, 'valid.png');
  writeFileSync(valid, syntheticRawCard('1x4'));
  const cases = [
    {
      args: ['extract', '--input', oversized, '--profile', 'studio_64', '--layout', '1x4', '--out', join(root, 'oversized-out')],
      codes: ['PNG_INVALID'], message: /8192/,
    },
    {
      args: ['extract', '--input', valid, '--profile', 'studio_64', '--layout', '3x4', '--out', join(root, 'layout-out')],
      codes: ['USAGE', 'INPUT_INVALID'], message: /3x4/,
    },
    {
      args: ['extract', '--input', valid, '--profile', 'studio_64', '--layout', '1x4', '--dir', 'Q', '--out', join(root, 'direction-out')],
      codes: ['USAGE', 'INPUT_INVALID'], message: /Q/,
    },
    {
      args: ['extract', '--input', valid, '--profile', 'unknown-profile', '--layout', '1x4', '--out', join(root, 'profile-out')],
      codes: ['USAGE', 'INPUT_INVALID'], message: /unknown-profile/,
    },
  ];
  for (const { args, ...expected } of cases) assertFailure(runCli(args), expected);
  assert.equal(existsSync(join(root, 'oversized-out')), false);
});

test('AC-6 rig compile resolves config-relative assets and emits compact rle-b64/1 payloads matching the compiler', async (t) => {
  const root = makeTemp(t, 'pxs-cli-rig-compile-');
  const configDir = join(root, 'config', 'nested');
  const assetDir = join(configDir, 'assets');
  await mkdir(assetDir, { recursive: true });
  const action = readJson<ActionSpec>(join(ACTION_DIR, 'idle.json'));
  const card = emitAction({ action, profile: getRigProfile('side_chibi_64') }).card.image;
  const cardPath = join(assetDir, 'idle.png');
  writePng(cardPath, card);
  const weaponPath = join(assetDir, 'weapon.png');
  writePng(weaponPath, { width: 8, height: 8, rgba: new Uint8Array(8 * 8 * 4).fill(220) });
  const hatPath = join(assetDir, 'hat.png');
  writePng(hatPath, { width: 8, height: 8, rgba: new Uint8Array(8 * 8 * 4).fill(180) });

  const gear: RawGearInput[] = [
    {
      id: 'test_sword', label: 'Test Sword', kind: 'weapon', rawPath: weaponPath,
      target: { width: 8, height: 16 }, anchorFraction: { x: 0.5, y: 0.5 }, offset: { x: 0, y: 0 },
      mount: 'weapon_grip', socket: 'hand_R', rotateWithSocket: true,
    },
    {
      id: 'test_hat', label: 'Test Hat', kind: 'hat', rawPath: hatPath,
      target: { width: 12, height: 8 }, anchorFraction: { x: 0.5, y: 0.5 }, offset: { x: 0, y: 0 },
      mount: 'headwear', socket: 'head_top', rotateWithSocket: false, hairMode: 'hat',
    },
  ];
  const configPath = join(configDir, 'rig-compile.json');
  writeFileSync(configPath, canonicalStringify({
    id: 'cli_compile_acceptance',
    profile: 'side_chibi_64',
    actions: [{ id: 'idle', rawPath: 'assets/idle.png', baseRawPath: 'assets/idle.png', keyframes: action }],
    outfits: [{ id: 'test_outfit', label: 'Test Outfit', rawPaths: { idle: 'assets/idle.png' } }],
    gear: gear.map((item) => ({ ...item, rawPath: item.rawPath.slice(item.rawPath.indexOf('/assets/') + 1) })),
  }));
  const compiled = await compileRigCharacter({
    id: 'cli_compile_acceptance',
    profile: getRigProfile('side_chibi_64'),
    actions: [{ id: 'idle', rawPath: cardPath, baseRawPath: cardPath, keyframes: action }],
    outfits: [{ id: 'test_outfit', label: 'Test Outfit', rawPaths: { idle: cardPath } }],
    gear,
  });
  const expected = transcodeRigBundle(compiled, 'rle-b64/1');
  const output = join(root, 'compiled', 'rig.json');
  assertSuccess(runCli(['rig', 'compile', '--config', configPath, '--out', output], root));

  const text = readFileSync(output, 'utf8');
  const bundle = readJson<RigCharacterBundle>(output);
  assert.equal(text, JSON.stringify(bundle), 'compiled rig JSON is compact');
  assert.deepEqual(bundle, expected, 'config-relative assets compile identically to absolute assets');
  const layers = indexedLayers(bundle);
  assert.ok(layers.some(({ path }) => path.endsWith('.strip')));
  assert.ok(layers.some(({ path }) => path.includes('.outfits.test_outfit.frames.')));
  assert.ok(layers.some(({ path }) => path === 'weapons.test_sword.sprite'));
  assert.ok(layers.some(({ path }) => path === 'hats.test_hat.sprite'));
  for (const { path, sprite } of layers) {
    assert.equal(sprite.codec, 'rle-b64/1', path);
    assert.equal(decodeRigIndices(sprite, sprite.width * sprite.height).length, sprite.width * sprite.height, path);
  }
  assert.deepEqual(decodedLayers(bundle), decodedLayers(expected));
});

test('AC-6 rig compile resolves multi-direction config-relative action and outfit paths', async (t) => {
  const root = makeTemp(t, 'pxs-cli-rig-multidir-');
  const configDir = join(root, 'config', 'nested');
  const assetDir = join(configDir, 'assets');
  await mkdir(assetDir, { recursive: true });
  const directions = ['S', 'E', 'N'] as const;
  const sheet = syntheticRawCard('2x4');
  const actionDirections: Record<string, { rawPath: string; baseRawPath: string }> = {};
  const outfitDirections: Record<string, string> = {};
  for (const direction of directions) {
    const path = `assets/${direction}.png`;
    writeFileSync(join(configDir, path), sheet);
    actionDirections[direction] = { rawPath: path, baseRawPath: path };
    outfitDirections[direction] = path;
  }
  const configPath = join(configDir, 'rig.json');
  writeFileSync(configPath, canonicalStringify({
    id: 'cli_multidir_acceptance',
    profile: 'studio_64',
    actions: [{ id: 'walk', directions: actionDirections }],
    outfits: [{ id: 'test_outfit', label: 'Test Outfit', directionRawPaths: { walk: outfitDirections } }],
    gear: [],
  }));
  const absoluteDirections = Object.fromEntries(directions.map((direction) => {
    const paths = actionDirections[direction]!;
    return [direction, {
      rawPath: join(configDir, paths.rawPath),
      baseRawPath: join(configDir, paths.baseRawPath),
    }];
  }));
  const absoluteOutfitDirections = Object.fromEntries(directions.map((direction) => [
    direction,
    join(configDir, outfitDirections[direction]!),
  ]));
  const compiled = await compileRigCharacter({
    id: 'cli_multidir_acceptance',
    profile: getRigProfile('studio_64'),
    actions: [{ id: 'walk', directions: absoluteDirections }],
    outfits: [{
      id: 'test_outfit',
      label: 'Test Outfit',
      directionRawPaths: { walk: absoluteOutfitDirections },
    }],
    gear: [],
  });
  const expected = transcodeRigBundle(compiled, 'rle-b64/1');
  const output = join(root, 'compiled', 'rig.json');
  assertSuccess(runCli(['rig', 'compile', '--config', configPath, '--out', output], root));

  const text = readFileSync(output, 'utf8');
  const bundle = readJson<RigCharacterBundle>(output);
  assert.equal(text, JSON.stringify(bundle), 'compiled rig JSON is compact');
  assert.deepEqual(bundle, expected, 'multi-direction relative assets compile identically to absolute assets');
  const walk = bundle.actions.walk;
  assert.ok(walk);
  const views = walk.directions;
  assert.ok(views);
  assert.deepEqual(Object.keys(views), directions);
  for (const direction of directions) {
    const view: SerializedActionDirection = views[direction]!;
    assert.ok(view.strip, `${direction} action strip`);
    assert.equal(view.outfits?.test_outfit?.frames.length, 8, `${direction} outfit frames`);
  }
});

function syntheticHeroicCard(colors: readonly (readonly [number, number, number])[]): Uint8Array {
  const cfg = ARCH_GRID.heroic_128;
  const scale = 4;
  const width = cfg.grid[0] * scale;
  const height = cfg.grid[1] * scale;
  const rgba = new Uint8Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) rgba.set([255, 0, 255, 255], index * 4);
  colors.forEach((color, frame) => {
    const center = cfg.centers[frame]!;
    for (let vy = cfg.base_y - 24; vy <= cfg.base_y - 1; vy += 1) {
      for (let vx = center - 8; vx <= center + 7; vx += 1) {
        for (let y = vy * scale; y < (vy + 1) * scale; y += 1) {
          for (let x = vx * scale; x < (vx + 1) * scale; x += 1) {
            rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
          }
        }
      }
    }
  });
  return encodeRgbaPng({ width, height, rgba });
}

test('AC-6 rig compile resolves config-relative path arrays for stitched heroic actions and outfits', async (t) => {
  const root = makeTemp(t, 'pxs-cli-rig-path-arrays-');
  const configDir = join(root, 'config', 'nested');
  const assetDir = join(configDir, 'assets');
  await mkdir(assetDir, { recursive: true });
  const cards = [
    syntheticHeroicCard([[220, 70, 70], [70, 200, 90], [230, 190, 50], [70, 160, 230]]),
    syntheticHeroicCard([[220, 140, 50], [150, 210, 90], [200, 90, 120], [120, 170, 220]]),
  ];
  const relativeCards = ['assets/heroic-h0.png', 'assets/heroic-h1.png'];
  cards.forEach((bytes, index) => writeFileSync(join(configDir, relativeCards[index]!), bytes));
  const directions = ['S', 'E', 'N'] as const;
  const relativeDirections = Object.fromEntries(directions.map((direction) => [direction, {
    rawPaths: relativeCards,
    baseRawPaths: relativeCards,
  }]));
  const configPath = join(configDir, 'rig.json');
  writeFileSync(configPath, canonicalStringify({
    id: 'cli_heroic_arrays',
    profile: 'heroic_128',
    actions: [{ id: 'walk', frameDurationMs: 100, loop: true, weaponSocket: 'weapon_float', directions: relativeDirections }],
    outfits: [{ id: 'test_outfit', label: 'Test Outfit', directionRawPaths: { walk: Object.fromEntries(directions.map((direction) => [direction, relativeCards])) } }],
    gear: [],
  }));
  const absoluteCards = relativeCards.map((path) => join(configDir, path));
  const absoluteDirections = Object.fromEntries(directions.map((direction) => [direction, {
    rawPaths: absoluteCards,
    baseRawPaths: absoluteCards,
  }]));
  const compiled = await compileRigCharacter({
    id: 'cli_heroic_arrays',
    profile: getRigProfile('heroic_128'),
    actions: [{ id: 'walk', frameDurationMs: 100, loop: true, weaponSocket: 'weapon_float', directions: absoluteDirections }],
    outfits: [{
      id: 'test_outfit',
      label: 'Test Outfit',
      directionRawPaths: { walk: Object.fromEntries(directions.map((direction) => [direction, absoluteCards])) },
    }],
    gear: [],
  });
  const expected = transcodeRigBundle(compiled, 'rle-b64/1');
  const output = join(root, 'compiled', 'rig.json');
  assertSuccess(runCli(['rig', 'compile', '--config', configPath, '--out', output], root));

  const bundle = readJson<RigCharacterBundle>(output);
  assert.deepEqual(bundle, expected, 'relative path arrays compile identically to absolute arrays');
  const walk = bundle.actions.walk;
  assert.ok(walk?.directions);
  for (const direction of directions) {
    const view: SerializedActionDirection = walk.directions[direction]!;
    assert.equal(view.strip.width, 128 * 8, `${direction} stitched strip width`);
    assert.equal(view.outfits?.test_outfit?.frames.length, 8, `${direction} outfit frames`);
  }
});

test('AC-7 rig stats reports exact codecs, layer counts, directions, actions, and byte size for all shipped rigs', () => {
  for (const rig of SHIPPED_RIGS) {
    const path = join(REPO_ROOT, rig.path);
    const bytes = readFileSync(path).length;
    assert.deepEqual(
      assertSuccess(runCli(['rig', 'stats', path])),
      expectedStats(rig, 'rle-b64/1', bytes),
      rig.id,
    );
  }
});

test('AC-7 rig stats treats omitted indexed codecs as raw-b64/1', (t) => {
  const root = makeTemp(t, 'pxs-cli-rig-stats-legacy-');
  const shipped = SHIPPED_RIGS[0];
  const bundle = transcodeRigBundle(readJson<RigCharacterBundle>(join(REPO_ROOT, shipped.path)), 'raw-b64/1');
  for (const { sprite } of indexedLayers(bundle)) delete sprite.codec;
  const path = join(root, 'legacy-raw.json');
  writeFileSync(path, JSON.stringify(bundle));
  assert.deepEqual(
    assertSuccess(runCli(['rig', 'stats', path])),
    expectedStats(shipped, 'raw-b64/1', readFileSync(path).length),
  );
});

test('AC-8 rig transcode round-trips rle to raw to rle with decoded-index parity and immutable inputs', (t) => {
  const root = makeTemp(t, 'pxs-cli-rig-transcode-');
  const input = join(root, 'shipped-rle.json');
  writeFileSync(input, readFileSync(join(REPO_ROOT, SHIPPED_RIGS[0].path)));
  const inputBefore = readFileSync(input);
  const shipped = readJson<RigCharacterBundle>(input);
  const expectedLayers = decodedLayers(shipped);
  const raw = join(root, 'raw.json');
  const rle = join(root, 'round-trip.json');

  assertSuccess(runCli(['rig', 'transcode', input, '--codec', 'raw-b64/1', '--out', raw]));
  assert.deepEqual(readFileSync(input), inputBefore, 'rle input is immutable');
  const rawText = readFileSync(raw, 'utf8');
  const rawBundle = readJson<RigCharacterBundle>(raw);
  assert.equal(rawText, JSON.stringify(rawBundle), 'raw output is compact');
  for (const { path, sprite } of indexedLayers(rawBundle)) {
    assert.ok(sprite.codec === undefined || sprite.codec === 'raw-b64/1', path);
  }
  assert.deepEqual(decodedLayers(rawBundle), expectedLayers);

  const rawBefore = readFileSync(raw);
  assertSuccess(runCli(['rig', 'transcode', raw, '--codec', 'rle-b64/1', '--out', rle]));
  assert.deepEqual(readFileSync(raw), rawBefore, 'raw input is immutable');
  const rleText = readFileSync(rle, 'utf8');
  const rleBundle = readJson<RigCharacterBundle>(rle);
  assert.equal(rleText, JSON.stringify(rleBundle), 'rle output is compact');
  for (const { path, sprite } of indexedLayers(rleBundle)) assert.equal(sprite.codec, 'rle-b64/1', path);
  assert.deepEqual(decodedLayers(rleBundle), expectedLayers);
});

test('AC-9 preview stays registered and rig export runs through the CLI', (t) => {
  const root = makeTemp(t, 'pxs-cli-nb3-routes-');
  const previewFailure = assertFailure(runCli(['preview', '--port', '70000']));
  assert.equal(previewFailure.code, 'USAGE');
  assert.match(previewFailure.message, /--port must be an integer/, 'preview remains registered and validates its own arguments');

  const exportDir = join(root, 'export');
  const exported = assertSuccess(runCli([
    'export', join(REPO_ROOT, SHIPPED_RIGS[0].path), '--actions', 'idle', '--formats', 'manifest', '--out', exportDir,
  ])) as { schema: string; rigId: string; actions: Array<{ id: string }> };
  assert.equal(exported.schema, 'pxs-gen/rig-export-manifest/1');
  assert.equal(exported.rigId, SHIPPED_RIGS[0].id);
  assert.deepEqual(exported.actions.map((action) => action.id), ['idle']);
  assert.ok(existsSync(join(exportDir, `${SHIPPED_RIGS[0].id}.export.json`)));
});

test('top-level USAGE documents Wave 14 preview, rig inspect and rig pack --base commands', () => {
  const failure = assertFailure(runCli([]), { codes: ['USAGE'] });
  for (const expected of [
    'pxs-gen preview [--port <n>] [--dist <dir>] [--slots-file <path>] [--dir <dir>]',
    'pxs-gen preview --bundle <rig.json|file.pxsrig> --out-html <file.html>',
    'pxs-gen rig inspect <file>',
    'pxs-gen rig pack --id <charId> --profile <id> --action <spec> [--action <spec> ...] [--base <file>]',
  ]) {
    assert.ok(failure.message.includes(expected), `USAGE must include: ${expected}`);
  }
});

test('AC-9 removed init, validate, render, build, and simulate routes return USAGE exit 1', (t) => {
  const root = makeTemp(t, 'pxs-cli-retired-');
  const workspace = join(root, 'workspace');
  const cases: Array<{ command: string; args: string[] }> = [
    { command: 'init', args: ['init', workspace] },
    { command: 'validate', args: ['validate', workspace] },
    { command: 'render', args: ['render', workspace, '--action', 'idle', '--frame', '0', '--out', join(root, 'idle.png')] },
    { command: 'build', args: ['build', workspace, '--out', join(root, 'build')] },
    { command: 'simulate', args: ['simulate', '--bundle', join(root, 'character.json'), '--ticks', '1', '--seed', '0'] },
  ];
  for (const { command, args } of cases) {
    const child = runCli(args);
    assert.equal(child.status, 1, `${command}: ${child.stderr || child.stdout}`);
    assert.equal(child.stdout, '', command);
    const error = parseError(child.stderr);
    assert.equal(error.code, 'USAGE', command);
    assert.match(error.message, new RegExp(command), command);
  }
  assert.deepEqual(readdirSync(root), [], 'removed routes write nothing');
});

test('AC-9 malformed new commands return structured errors and non-zero exits', (t) => {
  const root = makeTemp(t, 'pxs-cli-malformed-');
  const action = join(ACTION_DIR, 'idle.json');
  const raw = join(root, 'raw.png');
  writeFileSync(raw, syntheticRawCard('1x4'));
  const rig = join(REPO_ROOT, SHIPPED_RIGS[0].path);
  const cases = [
    { args: ['ref'], message: /ref/ },
    { args: ['ref', '--list-profiles', '--out', join(root, 'list-write')], message: /ref|--list-profiles|--out/ },
    { args: ['ref', '--action', action, '--profile', 'unknown-profile', '--out', join(root, 'ref-profile')], message: /unknown-profile/ },
    { args: ['ref', '--id', 'idle', '--profile', 'side_chibi_64', '--dir', 'Q', '--out', join(root, 'ref-direction')], message: /Q/ },
    { args: ['ref', '--id', 'idle', '--out', join(root, 'ref-missing-profile')], message: /--profile/ },
    { args: ['extract', '--input', raw, '--profile', 'studio_64', '--layout', '1x4'], message: /extract|--out/ },
    { args: ['extract', '--input', raw, '--profile', 'studio_64', '--layout', '1x4', '--unknown', '--out', join(root, 'extract-flag')], message: /--unknown/ },
    { args: ['rig'], message: /rig/ },
    { args: ['rig', 'compile', '--out', join(root, 'compile.json')], message: /rig|compile|--config/ },
    { args: ['rig', 'stats'], message: /rig|stats/ },
    { args: ['rig', 'transcode', rig, '--codec', 'invalid-codec', '--out', join(root, 'transcode.json')], message: /invalid-codec/ },
    { args: ['rig', 'unknown'], message: /unknown/ },
  ];
  for (const { args, message } of cases) {
    assertFailure(runCli(args), { message, absentMessage: /unknown command/i });
  }
  assert.equal(existsSync(join(root, 'list-write')), false, 'invalid ref invocations do not write output');
});

test('AC-9 rig refuses same-path compile and transcode outputs without changing inputs', (t) => {
  const root = makeTemp(t, 'pxs-cli-rig-same-path-');
  const configPath = join(root, 'config.json');
  const configBytes = Buffer.from(canonicalStringify({
    id: 'same_path_config',
    profile: 'side_chibi_64',
    actions: [],
    gear: [],
  }));
  writeFileSync(configPath, configBytes);
  const compile = runCli(['rig', 'compile', '--config', configPath, '--out', configPath]);
  assert.equal(compile.status, 2, compile.stderr || compile.stdout);
  assertFailure(compile, { codes: ['INPUT_INVALID'], message: /output must differ from the config file/ });
  assert.deepEqual(readFileSync(configPath), configBytes, 'compile config bytes are unchanged');

  const bundlePath = join(root, 'bundle.json');
  writeFileSync(bundlePath, readFileSync(join(REPO_ROOT, SHIPPED_RIGS[0].path)));
  const bundleBytes = readFileSync(bundlePath);
  const transcode = runCli(['rig', 'transcode', bundlePath, '--codec', 'rle-b64/1', '--out', bundlePath]);
  assert.equal(transcode.status, 2, transcode.stderr || transcode.stdout);
  assertFailure(transcode, { codes: ['INPUT_INVALID'], message: /output must differ from the input file/ });
  assert.deepEqual(readFileSync(bundlePath), bundleBytes, 'transcode input bytes are unchanged');
});

test('AC-9 rig maps missing compile assets to INPUT_INVALID without writing output', (t) => {
  const root = makeTemp(t, 'pxs-cli-rig-missing-asset-');
  const configPath = join(root, 'missing-asset.json');
  writeFileSync(configPath, canonicalStringify({
    id: 'missing_asset',
    profile: 'side_chibi_64',
    actions: [{
      id: 'idle',
      rawPath: 'assets/missing.png',
      baseRawPath: 'assets/missing.png',
      keyframes: readJson<ActionSpec>(join(ACTION_DIR, 'idle.json')),
    }],
    gear: [],
  }));
  const output = join(root, 'output', 'rig.json');
  const child = runCli(['rig', 'compile', '--config', configPath, '--out', output]);
  assert.equal(child.status, 2, child.stderr || child.stdout);
  assertFailure(child, { codes: ['INPUT_INVALID'], message: /cannot compile rig/ });
  assert.equal(existsSync(output), false, 'failed compile writes no output file');
});

test('rig stats and transcode accept .pxsrig inputs and outputs', (t) => {
  const root = makeTemp(t, 'pxs-cli-rig-pxsrig-');
  const source = readFileSync(join(REPO_ROOT, 'packages/pipeline/rigs/cozy_48_pilot/rig.json'));
  const input = join(root, 'cozy_48_pilot.pxsrig');
  writeFileSync(input, source);

  const stats = assertSuccess(runCli(['rig', 'stats', input])) as { id: string; bytes: number };
  assert.equal(stats.id, 'cozy_48_pilot');
  assert.equal(stats.bytes, source.byteLength);

  const out = join(root, 'out', 'cozy.pxsrig');
  assertSuccess(runCli(['rig', 'transcode', input, '--codec', 'raw-b64/1', '--out', out]));
  const bundle = readJson<RigCharacterBundle>(out);
  assert.equal(bundle.schemaVersion, 'pxs-rig-character/1');
  assert.equal(bundle.id, 'cozy_48_pilot');
});
