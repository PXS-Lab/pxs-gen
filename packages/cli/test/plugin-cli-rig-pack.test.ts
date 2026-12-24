import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ARCH_GRID,
  ARCH_GRID_2X4,
  SIDE_CHIBI_64_ACTION_PRESETS,
  canonicalStringify,
  encodePng,
  type ActionSpec,
  type RigCharacterBundle,
  type SerializedActionDirection,
} from '@pxs-gen/workspace';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const CLI_BIN = join(REPO_ROOT, 'packages/cli/src/bin.ts');
const VFX_BANK_SOURCE = join(REPO_ROOT, 'packages/viewer/assets/vfx-bank.json');

type CliChild = SpawnSyncReturns<string>;
type RgbTuple = readonly [number, number, number];
type Rgba4 = readonly [number, number, number, number];

const MAGENTA: Rgba4 = [255, 0, 255, 255];
const SKIN_MID: Rgba4 = [224, 174, 138, 255];
const EYE_DARK: Rgba4 = [24, 24, 34, 255];
const EYE_WHITE: Rgba4 = [250, 250, 248, 255];
const COMPLETE_COLORS: Rgba4[] = Array.from({ length: 20 }, (_, i) => {
  const r = 20 + ((i * 37) % 190);
  const g = 55 + ((i * 53) % 175);
  const b = 30 + ((i * 71) % 160);
  // Avoid the soft-magenta key so every fixture color survives extraction.
  const safeG = r > 130 && b > 120 && g < Math.min(r, b) - 20 ? Math.min(240, Math.max(r, b)) : g;
  return [r, safeG, b, 255] as const;
});

function runCli(args: readonly string[], cwd = REPO_ROOT): CliChild {
  const child = spawnSync(process.execPath, [CLI_BIN, ...args], { cwd, encoding: 'utf8' });
  assert.ifError(child.error);
  return child;
}

function parseError(stderr: string): { code: string; message: string } {
  const error = JSON.parse(stderr) as { code: string; message: string };
  assert.equal(typeof error.code, 'string');
  assert.equal(typeof error.message, 'string');
  return error;
}

function assertSuccess<T = unknown>(child: CliChild): T {
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const result = JSON.parse(child.stdout) as T;
  assert.equal(child.stdout, `${canonicalStringify(result)}\n`);
  return result;
}

function assertFailure(
  child: CliChild,
  expected: { codes: readonly string[]; message: RegExp },
): { code: string; message: string } {
  assert.notEqual(child.status, 0, child.stdout || child.stderr);
  assert.equal(child.stdout, '');
  const error = parseError(child.stderr);
  assert.ok(expected.codes.includes(error.code), child.stderr);
  assert.match(error.message, expected.message);
  return error;
}

function makeTemp(t: TestContext, prefix: string): string {
  const root = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function blank(width: number, height: number): { width: number; height: number; rgba: Uint8Array } {
  return { width, height, rgba: new Uint8Array(width * height * 4) };
}

function solid(width: number, height: number, color: Rgba4): { width: number; height: number; rgba: Uint8Array } {
  const img = blank(width, height);
  for (let i = 0; i < width * height; i += 1) img.rgba.set(color, i * 4);
  return img;
}

/** Paints a crisp 1x4 side_chibi_64 sheet with 20+ colors upscaled so autoPitch recovers exact cells. */
function makeSideSheet(): Buffer {
  const cfg = ARCH_GRID.side_chibi_64;
  const [gw, gh] = cfg.grid;
  const scale = 6;
  const img = solid(gw, gh, MAGENTA);
  const paint = (frame: number, cx: number, cy: number, color: Rgba4): void => {
    const center = cfg.centers[frame]!;
    const gx = center - Math.floor(cfg.cell / 2) + cx;
    const gy = cfg.base_y - cfg.foot_y + cy;
    if (gx < 0 || gx >= gw || gy < 0 || gy >= gh) return;
    img.rgba.set(color, (gy * gw + gx) * 4);
  };
  for (let frame = 0; frame < 4; frame += 1) {
    for (let y = 14; y < 60; y += 1) {
      for (let x = 22; x < 42; x += 1) paint(frame, x, y, SKIN_MID);
    }
    paint(frame, 28, 25, EYE_WHITE);
    paint(frame, 34, 25, EYE_WHITE);
    for (let y = 26; y <= 28; y += 1) {
      paint(frame, 28, y, EYE_DARK);
      paint(frame, 34, y, EYE_DARK);
    }
    let colorIndex = 0;
    for (let y = 32; y < 60; y += 2) {
      for (let x = 24; x < 40; x += 2) {
        const color = COMPLETE_COLORS[colorIndex % COMPLETE_COLORS.length]!;
        colorIndex += 1;
        for (let dy = 0; dy < 2; dy += 1) {
          for (let dx = 0; dx < 2; dx += 1) paint(frame, x + dx, y + dy, color);
        }
      }
    }
  }
  const width = gw * scale;
  const height = gh * scale;
  const scaled = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const sy = Math.floor(y / scale);
    for (let x = 0; x < width; x += 1) {
      const sx = Math.floor(x / scale);
      const source = (sy * gw + sx) * 4;
      scaled.set(img.rgba.subarray(source, source + 4), (y * width + x) * 4);
    }
  }
  return Buffer.from(encodePng(width, height, scaled));
}

/** Paints a crisp 2x4 studio_64 sheet at native virtual-grid pitch. */
function makeStudioSheet(): Buffer {
  const cfg = ARCH_GRID_2X4.studio_64;
  const [gw, gh] = cfg.grid;
  const img = solid(gw, gh, MAGENTA);
  for (let frame = 0; frame < 8; frame += 1) {
    const row = Math.floor(frame / 4);
    const col = frame % 4;
    const center = cfg.centers[col]!;
    const left = center - Math.floor(cfg.cell / 2);
    const top = cfg.row_base_y[row]! - cfg.foot_y;
    const paint = (cx: number, cy: number, color: Rgba4): void => {
      const gx = left + cx;
      const gy = top + cy;
      if (gx < 0 || gx >= gw || gy < 0 || gy >= gh) return;
      img.rgba.set(color, (gy * gw + gx) * 4);
    };
    for (let y = 16; y < 58; y += 1) {
      for (let x = 22; x < 42; x += 1) paint(x, y, SKIN_MID);
    }
    paint(28, 25, EYE_DARK);
    paint(35, 25, EYE_DARK);
    for (let y = 30; y < 58; y += 2) {
      for (let x = 24; x < 40; x += 2) {
        paint(x, y, COMPLETE_COLORS[((x + y) / 2) % COMPLETE_COLORS.length]!);
      }
    }
  }
  return Buffer.from(encodePng(img.width, img.height, img.rgba));
}

/** Paints a heroic_128 1x4 card with one distinct color block per frame. */
function makeHeroicCard(colors: readonly RgbTuple[]): Buffer {
  const cfg = ARCH_GRID.heroic_128;
  const [gw, gh] = cfg.grid;
  const scale = 4;
  const width = gw * scale;
  const height = gh * scale;
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set(MAGENTA, i * 4);
  const fill = (x0: number, y0: number, x1: number, y1: number, color: RgbTuple): void => {
    for (let vy = y0; vy <= y1; vy += 1) {
      for (let vx = x0; vx <= x1; vx += 1) {
        for (let y = vy * scale; y < (vy + 1) * scale; y += 1) {
          for (let x = vx * scale; x < (vx + 1) * scale; x += 1) {
            rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
          }
        }
      }
    }
  };
  colors.forEach((color, frame) => {
    const center = cfg.centers[frame]!;
    fill(center - 8, cfg.base_y - 24, center + 7, cfg.base_y - 1, color);
  });
  return Buffer.from(encodePng(width, height, rgba));
}

function customActionSpec(): ActionSpec {
  const spec = structuredClone(SIDE_CHIBI_64_ACTION_PRESETS.idle!);
  spec.id = 'dash';
  spec.frameDurationMs = 175;
  spec.loop = false;
  spec.preserveAirLift = true;
  return spec;
}

function collectIndexedLayers(value: unknown): Array<Record<string, unknown>> {
  const layers: Array<Record<string, unknown>> = [];
  const visit = (node: unknown): void => {
    if (node === null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    const record = node as Record<string, unknown>;
    if (typeof record.indices === 'string') {
      layers.push(record);
      return;
    }
    for (const child of Object.values(record)) visit(child);
  };
  visit(value);
  return layers;
}

function assertRleLayers(bundle: RigCharacterBundle): void {
  const layers = collectIndexedLayers(bundle);
  assert.ok(layers.length > 0, 'bundle must contain indexed layers');
  for (const layer of layers) assert.equal(layer.codec, 'rle-b64/1');
}

// CLI stdout is canonical JSON, so summary keys serialize alphabetically.
const SUMMARY_KEYS = [
  'actions',
  'bytes',
  'directions',
  'floatingFootAlerts',
  'id',
  'layerCount',
  'maxLeakPct',
  'out',
  'profile',
];

interface PackSummary {
  id: string;
  profile: string;
  out: string;
  bytes: number;
  layerCount: number;
  actions: string[];
  directions: string[];
  maxLeakPct: number;
  floatingFootAlerts: number;
}

test('rig pack compiles side preset and custom action specs with outfit mapping, deterministic output, and default --out', (t) => {
  const root = makeTemp(t, 'pxs-cli-rig-pack-side-');
  writeFileSync(join(root, 'side.png'), makeSideSheet());
  writeFileSync(join(root, 'dash.json'), JSON.stringify(customActionSpec()));

  const out = join(root, 'nested', 'dir', 'rig.json');
  const first = assertSuccess<PackSummary>(runCli([
    'rig', 'pack',
    '--id', 'rig_pack_side',
    '--profile', 'side_chibi_64',
    '--action', 'idle=side.png',
    '--action', 'dash=side.png@dash.json',
    '--outfit-id', 'knight',
    '--outfit-label', 'Knight',
    '--out', out,
  ], root));

  assert.deepEqual(Object.keys(first), SUMMARY_KEYS);
  assert.equal(first.id, 'rig_pack_side');
  assert.equal(first.profile, 'side_chibi_64');
  assert.equal(first.out, out);
  assert.deepEqual(first.actions, ['dash', 'idle']);
  assert.deepEqual(first.directions, ['R']);
  assert.equal(first.maxLeakPct, 0);
  assert.equal(first.floatingFootAlerts, 0);
  assert.equal(first.layerCount, 10, 'two base strips + two actions x four outfit frames');

  const fileText = readFileSync(out, 'utf8');
  assert.equal(first.bytes, Buffer.byteLength(fileText, 'utf8'));
  assert.equal(first.layerCount, collectIndexedLayers(JSON.parse(fileText) as unknown).length);
  const bundle = JSON.parse(fileText) as RigCharacterBundle;
  assert.equal(fileText, canonicalStringify(bundle));
  assert.equal(bundle.schemaVersion, 'pxs-rig-character/1');
  assert.deepEqual(Object.keys(bundle.actions), ['dash', 'idle']);
  assert.deepEqual(bundle.outfits.knight, { id: 'knight', label: 'Knight', composition: 'complete' });
  assert.equal(bundle.defaultOutfit, 'knight');
  assert.ok(bundle.telemetry.palette.colors > 16 && bundle.telemetry.palette.colors <= 24);
  assertRleLayers(bundle);
  for (const action of Object.values(bundle.actions)) {
    assert.equal('hairLayers' in action, false);
    assert.equal(action.directions, undefined);
    assert.equal(action.outfits?.knight?.frames.length, 4);
  }
  const idleAction = bundle.actions.idle!;
  assert.equal(idleAction.frameDurationMs, SIDE_CHIBI_64_ACTION_PRESETS.idle!.frameDurationMs);
  assert.equal(idleAction.loop, SIDE_CHIBI_64_ACTION_PRESETS.idle!.loop);
  assert.deepEqual(idleAction.taxonomy, SIDE_CHIBI_64_ACTION_PRESETS.idle!.taxonomy);
  const dashAction = bundle.actions.dash!;
  assert.equal(dashAction.frameDurationMs, 175);
  assert.equal(dashAction.loop, false);

  // Reversing spec order must produce byte-identical canonical JSON and summaries.
  const secondOut = join(root, 'second.json');
  const second = assertSuccess<PackSummary>(runCli([
    'rig', 'pack',
    '--id', 'rig_pack_side',
    '--profile', 'side_chibi_64',
    '--action', 'dash=side.png@dash.json',
    '--action', 'idle=side.png',
    '--outfit-id', 'knight',
    '--outfit-label', 'Knight',
    '--out', secondOut,
  ], root));
  assert.equal(readFileSync(secondOut, 'utf8'), fileText);
  assert.equal(second.bytes, first.bytes);
  assert.deepEqual(second.actions, first.actions);
  assert.equal(second.layerCount, first.layerCount);

  // Omitted --out writes a deterministic file in the current working directory.
  const cwd = makeTemp(t, 'pxs-cli-rig-pack-cwd-');
  const defaulted = assertSuccess<PackSummary>(runCli([
    'rig', 'pack',
    '--id', 'hero',
    '--profile', 'side_chibi_64',
    '--action', `idle=${join(root, 'side.png')}`,
  ], cwd));
  assert.equal(defaulted.out, 'hero.rig.json');
  const defaultedText = readFileSync(join(cwd, 'hero.rig.json'), 'utf8');
  assert.equal(defaulted.bytes, Buffer.byteLength(defaultedText, 'utf8'));
  assert.deepEqual(defaulted.actions, ['idle']);
});

test('rig pack compiles multi-direction 2x4 and heroic_128 dual-card specs', (t) => {
  const root = makeTemp(t, 'pxs-cli-rig-pack-multi-');
  writeFileSync(join(root, 'studio.png'), makeStudioSheet());
  writeFileSync(join(root, 'h0.png'), makeHeroicCard([[240, 50, 50], [236, 54, 54], [50, 50, 240], [240, 240, 50]]));
  writeFileSync(join(root, 'h1.png'), makeHeroicCard([[240, 150, 40], [40, 200, 200], [30, 30, 30], [240, 240, 240]]));

  const studioOut = join(root, 'studio-rig.json');
  const studio = assertSuccess<PackSummary>(runCli([
    'rig', 'pack',
    '--id', 'rig_pack_studio',
    '--profile', 'studio_64',
    '--action', 'walk:S=studio.png',
    '--action', 'walk:E=studio.png',
    '--action', 'walk:N=studio.png',
    '--out', studioOut,
  ], root));
  assert.equal(studio.id, 'rig_pack_studio');
  assert.equal(studio.profile, 'studio_64');
  assert.equal(studio.out, studioOut);
  assert.deepEqual(studio.actions, ['walk']);
  assert.deepEqual(studio.directions, ['E', 'N', 'S']);
  assert.equal(studio.layerCount, 3);
  const studioText = readFileSync(studioOut, 'utf8');
  assert.equal(studio.bytes, Buffer.byteLength(studioText, 'utf8'));
  const studioBundle = JSON.parse(studioText) as RigCharacterBundle;
  assert.equal(studioText, canonicalStringify(studioBundle));
  assertRleLayers(studioBundle);
  const studioWalk = studioBundle.actions.walk!;
  assert.equal('hairLayers' in studioWalk, false);
  const studioDirections = studioWalk.directions;
  assert.ok(studioDirections, 'studio_64 walk must serialize as multi-direction');
  assert.deepEqual(Object.keys(studioDirections), ['E', 'N', 'S']);
  for (const direction of ['S', 'E', 'N']) {
    const view: SerializedActionDirection = studioDirections[direction]!;
    assert.deepEqual([view.strip.width, view.strip.height], [64 * 8, 64]);
    assert.equal(view.strip.codec, 'rle-b64/1');
    assert.equal(view.sockets.length, 8);
  }

  const canonicalByProfile: Record<string, string[]> = {
    heroic_128: ['S', 'E', 'N'],
    heroic_128_iso8: ['S', 'SE', 'E', 'NE', 'N'],
  };
  for (const [profile, canonical] of Object.entries(canonicalByProfile)) {
    const out = join(root, `${profile}.json`);
    const specs = canonical.map((direction) => ['--action', `walk:${direction}=h0.png,h1.png`]).flat();
    const summary = assertSuccess<PackSummary>(runCli([
      'rig', 'pack',
      '--id', `rig_pack_${profile}`,
      '--profile', profile,
      ...specs,
      '--out', out,
    ], root));
    assert.equal(summary.profile, profile);
    assert.deepEqual(summary.actions, ['walk']);
    assert.deepEqual(summary.directions, [...canonical].sort());
    assert.equal(summary.layerCount, canonical.length);
    const text = readFileSync(out, 'utf8');
    assert.equal(summary.bytes, Buffer.byteLength(text, 'utf8'));
    assert.equal(typeof summary.maxLeakPct, 'number');
    assert.ok(Number.isFinite(summary.maxLeakPct) && summary.maxLeakPct >= 0);
    assert.equal(typeof summary.floatingFootAlerts, 'number');
    assert.ok(Number.isInteger(summary.floatingFootAlerts) && summary.floatingFootAlerts >= 0);
    const bundle = JSON.parse(text) as RigCharacterBundle;
    assert.equal(text, canonicalStringify(bundle));
    assertRleLayers(bundle);
    const action = bundle.actions.walk!;
    assert.equal('hairLayers' in action, false);
    const directions = action.directions;
    assert.ok(directions, `${profile} walk must be multi-direction`);
    assert.deepEqual(Object.keys(directions), [...canonical].sort());
    for (const direction of canonical) {
      const view: SerializedActionDirection = directions[direction]!;
      assert.deepEqual([view.strip.width, view.strip.height], [128 * 8, 128]);
      assert.equal(view.strip.codec, 'rle-b64/1');
      assert.equal(view.sockets.length, 8);
    }
  }
});

test('rig pack rejects invalid specs and malformed flags without writing output', (t) => {
  const root = makeTemp(t, 'pxs-cli-rig-pack-errors-');
  writeFileSync(join(root, 'side.png'), makeSideSheet());
  writeFileSync(join(root, 'studio.png'), makeStudioSheet());
  let index = 0;
  const nextOut = (): string => join(root, `out-${index++}.json`);

  const invalidSpecs: Array<{ args: string[]; message: RegExp }> = [
    { args: ['--id', 'bad', '--profile', 'side_chibi_64', '--action', 'idle'], message: /malformed action spec/ },
    { args: ['--id', 'bad', '--profile', 'side_chibi_64', '--action', 'nope=side.png'], message: /unknown action "nope"/ },
    { args: ['--id', 'bad', '--profile', 'side_chibi_64', '--action', 'idle=missing.png'], message: /missing raw sheet/ },
    { args: ['--id', 'bad', '--profile', 'unknown_profile', '--action', 'idle=side.png'], message: /unsupported rig profile/ },
    { args: ['--id', 'bad', '--profile', 'studio_64', '--action', 'walk:S=studio.png'], message: /missing canonical direction/ },
  ];
  for (const tc of invalidSpecs) {
    const out = nextOut();
    assertFailure(
      runCli(['rig', 'pack', ...tc.args, '--out', out], root),
      { codes: ['INPUT_INVALID'], message: tc.message },
    );
    assert.equal(existsSync(out), false, `no output for ${tc.args.join(' ')}`);
  }

  const invalidFlags: Array<{ args: string[]; message: RegExp }> = [
    { args: ['rig', 'pack', '--profile', 'side_chibi_64', '--action', 'idle=side.png'], message: /--id/ },
    { args: ['rig', 'pack', '--id', 'x', '--action', 'idle=side.png'], message: /--profile/ },
    { args: ['rig', 'pack', '--id', 'x', '--profile', 'side_chibi_64'], message: /--action/ },
    { args: ['rig', 'pack', '--id', 'x', '--id', 'y', '--profile', 'side_chibi_64', '--action', 'idle=side.png'], message: /duplicate flag --id/ },
    { args: ['rig', 'pack', '--id', 'x', '--profile', 'side_chibi_64', '--action'], message: /missing value for --action/ },
    { args: ['rig', 'pack', '--bogus'], message: /unknown flag "--bogus"/ },
    { args: ['rig', 'pack', 'oops'], message: /positional arguments/ },
  ];
  for (const tc of invalidFlags) {
    assertFailure(runCli(tc.args, root), { codes: ['USAGE'], message: tc.message });
  }
});

test('rig vfx-bank writes the bundled vfx-bank/1 JSON and creates parent directories', (t) => {
  const cwd = makeTemp(t, 'pxs-cli-rig-vfx-');
  const out = join(cwd, 'deep', 'nested', 'vfx-bank.json');
  const result = assertSuccess<{ out: string; bytes: number; schemaVersion: string; assetCount: number }>(
    runCli(['rig', 'vfx-bank', '--out', out], cwd),
  );
  assert.equal(result.out, out);
  assert.equal(result.schemaVersion, 'vfx-bank/1');
  assert.ok(existsSync(out), 'vfx-bank output must exist');
  const written = readFileSync(out, 'utf8');
  const source = readFileSync(VFX_BANK_SOURCE, 'utf8');
  assert.equal(written, source);
  assert.equal(result.bytes, Buffer.byteLength(written, 'utf8'));
  const parsed = JSON.parse(written) as { schemaVersion: string; assets: Record<string, unknown> };
  assert.equal(parsed.schemaVersion, 'vfx-bank/1');
  const sourceAssets = (JSON.parse(source) as { assets: Record<string, unknown> }).assets;
  assert.equal(result.assetCount, Object.keys(sourceAssets).length);
  assert.ok(result.assetCount > 0);

  assertFailure(runCli(['rig', 'vfx-bank'], cwd), { codes: ['USAGE'], message: /--out/ });
  assertFailure(runCli(['rig', 'vfx-bank', '--out', out, '--out', out], cwd), {
    codes: ['USAGE'],
    message: /duplicate flag --out/,
  });
  assertFailure(runCli(['rig', 'vfx-bank', 'extra', '--out', out], cwd), {
    codes: ['USAGE'],
    message: /positional arguments/,
  });
});

test('rig pack writes a .pxsrig output file', (t) => {
  const root = makeTemp(t, 'pxs-cli-rig-pack-pxsrig-');
  writeFileSync(join(root, 'side.png'), makeSideSheet());
  const out = join(root, 'packed.pxsrig');
  const summary = assertSuccess<PackSummary>(runCli([
    'rig', 'pack',
    '--id', 'rig_pack_pxsrig',
    '--profile', 'side_chibi_64',
    '--action', 'idle=side.png',
    '--out', out,
  ], root));
  assert.equal(summary.id, 'rig_pack_pxsrig');
  assert.equal(summary.out, out);
  assert.ok(existsSync(out), 'pack output .pxsrig must exist');
  const bundle = JSON.parse(readFileSync(out, 'utf8')) as RigCharacterBundle;
  assert.equal(bundle.schemaVersion, 'pxs-rig-character/1');
  assertRleLayers(bundle);
});
