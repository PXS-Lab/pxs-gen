import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ARCH_GRID,
  ARCH_GRID_2X4,
  canonicalStringify,
  encodePng,
  type RigCharacterBundle,
} from '@pxs-gen/workspace';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const CLI_BIN = join(REPO_ROOT, 'packages/cli/src/bin.ts');

type CliChild = SpawnSyncReturns<string>;
type Rgba4 = readonly [number, number, number, number];

const MAGENTA: Rgba4 = [255, 0, 255, 255];
const SKIN_MID: Rgba4 = [224, 174, 138, 255];
const EYE_DARK: Rgba4 = [24, 24, 34, 255];
const EYE_WHITE: Rgba4 = [250, 250, 248, 255];
const COMPLETE_COLORS: Rgba4[] = Array.from({ length: 20 }, (_, i) => {
  const r = 20 + ((i * 37) % 190);
  const g = 55 + ((i * 53) % 175);
  const b = 30 + ((i * 71) % 160);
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

function makeTemp(t: TestContext, prefix: string): string {
  const root = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function solid(width: number, height: number, color: Rgba4): { width: number; height: number; rgba: Uint8Array } {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set(color, i * 4);
  return { width, height, rgba };
}

/** Paints a crisp 1x4 side_chibi_64 sheet; `colorOffset` varies the body colors between fixtures. */
function makeSideSheet(colorOffset = 0): Buffer {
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
        const color = COMPLETE_COLORS[(colorIndex + colorOffset) % COMPLETE_COLORS.length]!;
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
  return Buffer.from(encodePng(gw, gh, img.rgba));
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

function assertCompletePack(bundle: RigCharacterBundle): void {
  const layers = collectIndexedLayers(bundle);
  assert.ok(layers.length > 0, 'bundle must contain indexed layers');
  for (const layer of layers) assert.equal(layer.codec, 'rle-b64/1');
  for (const info of Object.values(bundle.outfits)) {
    assert.equal(info.composition, 'complete');
  }
  const visitForHair = (node: unknown, path: string): void => {
    if (node === null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((item, index) => visitForHair(item, `${path}[${index}]`));
      return;
    }
    for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
      assert.notEqual(key, 'hairLayers', `${path}.${key} must not be serialized`);
      visitForHair(child, `${path}.${key}`);
    }
  };
  visitForHair(bundle, 'bundle');
}

function createBase(root: string): { basePath: string; sidePath: string; base: RigCharacterBundle } {
  const sidePath = join(root, 'side.png');
  writeFileSync(sidePath, makeSideSheet());
  const basePath = join(root, 'base.rig.json');
  assertSuccess(runCli([
    'rig', 'pack',
    '--id', 'hero',
    '--profile', 'side_chibi_64',
    '--action', `idle=${sidePath}`,
    '--action', `walk=${sidePath}`,
    '--outfit-id', 'tunic',
    '--outfit-label', 'Tunic',
    '--out', basePath,
  ]));
  return { basePath, sidePath, base: JSON.parse(readFileSync(basePath, 'utf8')) as RigCharacterBundle };
}

interface PackSummary {
  id: string;
  profile: string;
  out: string;
  bytes: number;
  actions: string[];
}

test('rig pack --base adds an action, inherits id/profile, and preserves untouched entries byte-for-byte', (t) => {
  const root = makeTemp(t, 'pxs-cli-pack-base-add-');
  const { basePath, sidePath, base } = createBase(root);
  const child = runCli(['rig', 'pack', '--base', basePath, '--action', `run=${sidePath}`], root);
  const summary = assertSuccess<PackSummary>(child);
  assert.equal(summary.id, 'hero');
  assert.equal(summary.profile, 'side_chibi_64');
  assert.equal(summary.out, 'hero.rig.json');
  assert.deepEqual(summary.actions, ['idle', 'run', 'walk']);
  const outPath = join(root, 'hero.rig.json');
  const raw = readFileSync(outPath, 'utf8');
  const added = JSON.parse(raw) as RigCharacterBundle;
  assert.equal(raw, canonicalStringify(added));
  assert.equal(canonicalStringify(added.actions.idle), canonicalStringify(base.actions.idle));
  assert.equal(canonicalStringify(added.actions.walk), canonicalStringify(base.actions.walk));
  assert.equal(canonicalStringify(added.outfits), canonicalStringify(base.outfits));
  assert.ok(added.actions.run !== undefined);
  assertCompletePack(added);
});

test('rig pack --base updates an action from a .pxsrig base while keeping other actions and outfits identical', (t) => {
  const root = makeTemp(t, 'pxs-cli-pack-base-update-');
  const { basePath, base } = createBase(root);
  const pxsrigBase = join(root, 'base.pxsrig');
  copyFileSync(basePath, pxsrigBase);
  const side2Path = join(root, 'side2.png');
  writeFileSync(side2Path, makeSideSheet(4));
  const outPath = join(root, 'updated.rig.json');
  const summary = assertSuccess<PackSummary>(runCli([
    'rig', 'pack',
    '--base', pxsrigBase,
    '--action', `idle=${side2Path}`,
    '--out', outPath,
  ]));
  assert.equal(summary.id, 'hero');
  assert.equal(summary.profile, 'side_chibi_64');
  assert.deepEqual(summary.actions, ['idle', 'walk']);
  assert.equal(readFileSync(outPath, 'utf8'), canonicalStringify(JSON.parse(readFileSync(outPath, 'utf8'))));
  const updated = JSON.parse(readFileSync(outPath, 'utf8')) as RigCharacterBundle;
  assert.notEqual(canonicalStringify(updated.actions.idle), canonicalStringify(base.actions.idle));
  assert.equal(canonicalStringify(updated.actions.walk), canonicalStringify(base.actions.walk));
  assert.equal(canonicalStringify(updated.outfits), canonicalStringify(base.outfits));
  assert.equal(updated.defaultOutfit, 'tunic');
  assertCompletePack(updated);
});

test('rig pack --base exits 2 for a new outfit when base actions have no supplied art', (t) => {
  const root = makeTemp(t, 'pxs-cli-pack-base-outfit-missing-');
  const { basePath, sidePath } = createBase(root);
  const outPath = join(root, 'shadow.rig.json');
  const child = runCli([
    'rig', 'pack',
    '--base', basePath,
    '--action', `idle=${sidePath}`,
    '--outfit-id', 'shadow',
    '--outfit-label', 'Shadow',
    '--out', outPath,
  ], root);
  assert.equal(child.status, 2);
  const error = parseError(child.stderr);
  assert.equal(error.code, 'INPUT_INVALID');
  assert.match(error.message, /cannot add complete outfit "shadow": no art supplied for bundle action\(s\) walk/);
  assert.equal(existsSync(outPath), false);
});

test('rig pack --base adds a new complete outfit covering every bundle action', (t) => {
  const root = makeTemp(t, 'pxs-cli-pack-base-outfit-');
  const { basePath, base } = createBase(root);
  const shadowPath = join(root, 'shadow.png');
  writeFileSync(shadowPath, makeSideSheet(8));
  const outPath = join(root, 'shadow.rig.json');
  assertSuccess(runCli([
    'rig', 'pack',
    '--base', basePath,
    '--action', `idle=${shadowPath}`,
    '--action', `walk=${shadowPath}`,
    '--outfit-id', 'shadow',
    '--outfit-label', 'Shadow',
    '--out', outPath,
  ], root));
  const shadowed = JSON.parse(readFileSync(outPath, 'utf8')) as RigCharacterBundle;
  assert.equal(canonicalStringify(shadowed.outfits.tunic), canonicalStringify(base.outfits.tunic));
  assert.deepEqual(shadowed.outfits.shadow, { id: 'shadow', label: 'Shadow', composition: 'complete' });
  for (const actionId of ['idle', 'walk']) {
    assert.ok(shadowed.actions[actionId]!.outfits?.shadow !== undefined, `${actionId} must include the shadow outfit`);
  }
  assert.equal(
    canonicalStringify(shadowed.actions.idle!.outfits?.tunic),
    canonicalStringify(base.actions.idle!.outfits?.tunic),
  );
  assert.equal(
    canonicalStringify(shadowed.actions.walk!.outfits?.tunic),
    canonicalStringify(base.actions.walk!.outfits?.tunic),
  );
  assert.equal(shadowed.defaultOutfit, 'tunic');
  assertCompletePack(shadowed);
});

test('rig pack --base multi-outfit updates only the selected outfit and refuses ambiguous targets', (t) => {
  const root = makeTemp(t, 'pxs-cli-pack-base-multi-');
  const { basePath } = createBase(root);
  const shadowPath = join(root, 'shadow.png');
  writeFileSync(shadowPath, makeSideSheet(8));
  const multiPath = join(root, 'multi.rig.json');
  assertSuccess(runCli([
    'rig', 'pack',
    '--base', basePath,
    '--action', `idle=${shadowPath}`,
    '--action', `walk=${shadowPath}`,
    '--outfit-id', 'shadow',
    '--outfit-label', 'Shadow',
    '--out', multiPath,
  ], root));
  const multi = JSON.parse(readFileSync(multiPath, 'utf8')) as RigCharacterBundle;

  const side2Path = join(root, 'side2.png');
  writeFileSync(side2Path, makeSideSheet(4));
  const outPath = join(root, 'updated.rig.json');
  assertSuccess(runCli([
    'rig', 'pack',
    '--base', multiPath,
    '--action', `idle=${side2Path}`,
    '--outfit-id', 'tunic',
    '--out', outPath,
  ], root));
  const updated = JSON.parse(readFileSync(outPath, 'utf8')) as RigCharacterBundle;
  assert.equal(
    canonicalStringify(updated.actions.idle!.outfits?.shadow),
    canonicalStringify(multi.actions.idle!.outfits?.shadow),
  );
  assert.notEqual(
    canonicalStringify(updated.actions.idle!.outfits?.tunic),
    canonicalStringify(multi.actions.idle!.outfits?.tunic),
  );
  assert.equal(canonicalStringify(updated.actions.walk), canonicalStringify(multi.actions.walk));
  assert.equal(canonicalStringify(updated.outfits), canonicalStringify(multi.outfits));
  assertCompletePack(updated);

  const ambiguousOut = join(root, 'ambiguous.rig.json');
  const ambiguous = runCli([
    'rig', 'pack',
    '--base', multiPath,
    '--action', `idle=${side2Path}`,
    '--out', ambiguousOut,
  ], root);
  assert.equal(ambiguous.status, 2);
  const ambiguousError = parseError(ambiguous.stderr);
  assert.equal(ambiguousError.code, 'INPUT_INVALID');
  assert.match(ambiguousError.message, /base bundle has multiple outfits \(shadow, tunic\); pass --outfit-id/);
  assert.equal(existsSync(ambiguousOut), false);
});

test('rig pack --base exits 2 when the base profile or cell mismatches', (t) => {
  const root = makeTemp(t, 'pxs-cli-pack-base-reject-');
  const { basePath, sidePath, base } = createBase(root);
  const studioPath = join(root, 'studio.png');
  writeFileSync(studioPath, makeStudioSheet());

  const profileOut = join(root, 'profile-rejected.rig.json');
  const profileMismatch = runCli([
    'rig', 'pack',
    '--base', basePath,
    '--profile', 'studio_64',
    '--action', `walk:S=${studioPath}`,
    '--action', `walk:E=${studioPath}`,
    '--action', `walk:N=${studioPath}`,
    '--out', profileOut,
  ]);
  assert.equal(profileMismatch.status, 2);
  const profileError = parseError(profileMismatch.stderr);
  assert.equal(profileError.code, 'INPUT_INVALID');
  assert.match(profileError.message, /base profile "side_chibi_64" does not match profile "studio_64"/);
  assert.equal(existsSync(profileOut), false);

  const brokenBasePath = join(root, 'broken.rig.json');
  writeFileSync(brokenBasePath, JSON.stringify({ ...base, cell: 32 }));
  const cellOut = join(root, 'cell-rejected.rig.json');
  const cellMismatch = runCli([
    'rig', 'pack',
    '--base', brokenBasePath,
    '--action', `idle=${sidePath}`,
    '--out', cellOut,
  ]);
  assert.equal(cellMismatch.status, 2);
  const cellError = parseError(cellMismatch.stderr);
  assert.equal(cellError.code, 'INPUT_INVALID');
  assert.match(cellError.message, /base cell 32 does not match profile side_chibi_64 cell 64/);
  assert.equal(existsSync(cellOut), false);
});
