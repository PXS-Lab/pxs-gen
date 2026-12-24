import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

import { canonicalStringify } from '@pxs-gen/workspace';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const CLI_BIN = join(REPO_ROOT, 'packages/cli/src/bin.ts');
const SHIPPED_RIG = join(REPO_ROOT, 'packages/workspace/rigs/side_chibi_64_mvp/rig.json');

type CliChild = SpawnSyncReturns<string>;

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

interface InspectResult {
  schemaVersion: string;
  id: string;
  profile: string;
  cell: number;
  viewport: { width: number; height: number; baseOffsetY: number };
  defaultOutfit: string | null;
  outfits: string[];
  actions: string[];
  directions: { canonical: string[]; all: string[] };
  weapons: string[];
  hats: string[];
  palettes: string[];
  codecs: string[];
  bytes: number;
  snippet: { html: string; js: string };
}

test('rig inspect prints the frozen consumer metadata shape for a shipped bundle', () => {
  const result = assertSuccess<InspectResult>(runCli(['rig', 'inspect', SHIPPED_RIG]));
  assert.deepEqual(Object.keys(result), [
    'actions',
    'bytes',
    'cell',
    'codecs',
    'defaultOutfit',
    'directions',
    'hats',
    'id',
    'outfits',
    'palettes',
    'profile',
    'schemaVersion',
    'snippet',
    'viewport',
    'weapons',
  ]);
  const shipped = JSON.parse(readFileSync(SHIPPED_RIG, 'utf8')) as {
    actions: Record<string, unknown>;
  };
  assert.equal(result.schemaVersion, 'pxs-rig-character/1');
  assert.equal(result.id, 'side_chibi_64_mvp');
  assert.equal(result.profile, 'side_chibi_64');
  assert.equal(result.cell, 64);
  assert.deepEqual(result.viewport, { width: 64, height: 80, baseOffsetY: 14 });
  assert.equal(result.defaultOutfit, 'adventurer_tunic');
  assert.deepEqual(result.outfits, ['adventurer_tunic']);
  assert.deepEqual(result.actions, Object.keys(shipped.actions).sort());
  assert.deepEqual(result.directions, { canonical: ['R'], all: ['R', 'L'] });
  assert.deepEqual(result.weapons, ['spirit_grimoire']);
  assert.deepEqual(result.hats, []);
  assert.deepEqual(result.palettes, ['original', 'ember', 'frost', 'forest']);
  assert.deepEqual(result.codecs, ['rle-b64/1']);
  assert.equal(result.bytes, statSync(SHIPPED_RIG).size);
  assert.equal(
    result.snippet.html,
    '<canvas id="pxs-rig-side_chibi_64_mvp" width="64" height="64"></canvas>',
  );
  assert.equal(
    result.snippet.js,
    [
      "import { loadRig, mountRig } from 'pxs-gen';",
      'const bundle = await loadRig("/rigs/side_chibi_64_mvp/rig.json");',
      'mountRig(document.getElementById("pxs-rig-side_chibi_64_mvp"), bundle, { action: "idle", direction: "R", outfit: "adventurer_tunic", palette: "original", scale: 4 });',
    ].join('\n'),
  );
});

test('rig inspect accepts .pxsrig and .rig.json and derives snippet values from the actual bundle', (t) => {
  const root = makeTemp(t, 'pxs-rig-inspect-suffix-');
  const pxsrig = join(root, 'hero.pxsrig');
  const rigJson = join(root, 'hero.rig.json');
  copyFileSync(SHIPPED_RIG, pxsrig);
  copyFileSync(SHIPPED_RIG, rigJson);
  const fromPxsrig = assertSuccess<InspectResult>(runCli(['rig', 'inspect', pxsrig]));
  const fromRigJson = assertSuccess<InspectResult>(runCli(['rig', 'inspect', rigJson]));
  assert.equal(fromPxsrig.bytes, statSync(pxsrig).size);
  assert.equal(fromRigJson.bytes, statSync(rigJson).size);
  const { bytes: _left, ...left } = fromPxsrig;
  const { bytes: _right, ...right } = fromRigJson;
  assert.deepEqual(left, right);

  const fixture = JSON.parse(readFileSync(SHIPPED_RIG, 'utf8')) as {
    id: string;
    defaultOutfit?: string;
    actions: Record<string, unknown>;
  };
  fixture.id = 'custom_hero';
  fixture.defaultOutfit = 'shadow';
  fixture.actions = { walk: fixture.actions.walk };
  const customPath = join(root, 'custom.pxsrig');
  writeFileSync(customPath, JSON.stringify(fixture));
  const custom = assertSuccess<InspectResult>(runCli(['rig', 'inspect', customPath]));
  assert.equal(custom.id, 'custom_hero');
  assert.equal(custom.defaultOutfit, 'shadow');
  assert.deepEqual(custom.actions, ['walk']);
  assert.ok(custom.snippet.html.includes('id="pxs-rig-custom_hero"'));
  assert.ok(custom.snippet.js.includes('/rigs/custom_hero/rig.json'));
  assert.ok(custom.snippet.js.includes('action: "walk"'));
  assert.ok(custom.snippet.js.includes('direction: "R"'));
  assert.ok(custom.snippet.js.includes('outfit: "shadow"'));
});

test('rig inspect snippet html and js run together through mountRig', (t) => {
  const root = makeTemp(t, 'pxs-rig-inspect-run-');
  const result = assertSuccess<InspectResult>(runCli(['rig', 'inspect', SHIPPED_RIG]));
  const canvasId = /<canvas id="([^"]+)"/.exec(result.snippet.html)?.[1];
  assert.equal(canvasId, 'pxs-rig-side_chibi_64_mvp');
  writeFileSync(join(root, 'stub.mjs'), [
    'export const calls = globalThis.__calls = [];',
    'export async function loadRig(url) { calls.push({ type: "loadRig", url }); return globalThis.__bundle; }',
    'export function mountRig(canvas, bundle, options) { calls.push({ type: "mountRig", canvas, bundle, options }); return { destroy() {} }; }',
  ].join('\n'));
  writeFileSync(
    join(root, 'snippet.mjs'),
    result.snippet.js.replace("from 'pxs-gen'", "from './stub.mjs'"),
  );
  writeFileSync(join(root, 'runner.mjs'), [
    'globalThis.document = { getElementById(id) { return { id }; } };',
    'globalThis.__bundle = { cell: 64 };',
    "await import('./snippet.mjs');",
    'process.stdout.write(JSON.stringify(globalThis.__calls));',
  ].join('\n'));
  const child = spawnSync(process.execPath, [join(root, 'runner.mjs')], { encoding: 'utf8' });
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  assert.deepEqual(JSON.parse(child.stdout), [
    { type: 'loadRig', url: '/rigs/side_chibi_64_mvp/rig.json' },
    {
      type: 'mountRig',
      canvas: { id: 'pxs-rig-side_chibi_64_mvp' },
      bundle: { cell: 64 },
      options: { action: 'idle', direction: 'R', outfit: 'adventurer_tunic', palette: 'original', scale: 4 },
    },
  ]);
});

test('rig inspect rejects missing bundles and malformed arguments', (t) => {
  const root = makeTemp(t, 'pxs-rig-inspect-errors-');
  const missing = runCli(['rig', 'inspect', join(root, 'missing.pxsrig')]);
  assert.equal(missing.status, 2);
  assert.equal(parseError(missing.stderr).code, 'INPUT_INVALID');
  assert.match(parseError(missing.stderr).message, /cannot read rig bundle/);
  const noArgs = runCli(['rig', 'inspect']);
  assert.equal(noArgs.status, 1);
  assert.equal(parseError(noArgs.stderr).code, 'USAGE');
  const extra = runCli(['rig', 'inspect', SHIPPED_RIG, SHIPPED_RIG]);
  assert.equal(extra.status, 1);
  assert.equal(parseError(extra.stderr).code, 'USAGE');
});
