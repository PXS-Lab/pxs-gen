import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

import { canonicalStringify, RIG_PROFILES } from '@pxs-gen/workspace';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const CLI_BIN = join(REPO_ROOT, 'packages/cli/src/bin.ts');
const VFX_BANK_SOURCE = join(REPO_ROOT, 'packages/viewer/assets/vfx-bank.json');

type CliChild = SpawnSyncReturns<string>;
type RgbTuple = readonly [number, number, number];
type Rgba4 = readonly [number, number, number, number];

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

function makeSprite(width: number, height: number): Record<string, unknown> {
  const palette: RgbTuple[] = [[0, 0, 0], [200, 40, 60], [40, 120, 200]];
  const luts = { original: palette, ember: palette, frost: palette, forest: palette };
  const indices = Buffer.from(new Uint8Array(width * height).fill(1)).toString('base64');
  return { width, height, transparentIndex: 0, indices, palette, groups: [], luts };
}

function makeBundle(id = 'test_rig'): Record<string, unknown> {
  const cell = 4;
  const frames = 2;
  return {
    schemaVersion: 'pxs-rig-character/1',
    id,
    profile: 'side_chibi_64',
    cell,
    viewport: { width: cell, height: cell, baseOffsetY: 0 },
    actions: {
      idle: {
        id: 'idle',
        frameDurationMs: 100,
        loop: true,
        weaponSocket: 'weapon_float',
        strip: makeSprite(cell * frames, cell),
        sockets: [
          {
            frame: 0,
            sockets: {
              hand_R: { x: 2, y: 2, z: 0, angleDeg: 0, layer: 'front' },
              weapon_float: { x: 2, y: 2, z: 0, angleDeg: 0, layer: 'back' },
              hand_top: { x: 2, y: 1, z: 0, angleDeg: 0, layer: 'front' },
            },
          },
          {
            frame: 1,
            sockets: {
              hand_R: { x: 2, y: 2, z: 0, angleDeg: 0, layer: 'front' },
              weapon_float: { x: 2, y: 2, z: 0, angleDeg: 0, layer: 'back' },
              hand_top: { x: 2, y: 1, z: 0, angleDeg: 0, layer: 'front' },
            },
          },
        ],
      },
      walk: {
        id: 'walk',
        frameDurationMs: 120,
        loop: true,
        weaponSocket: 'weapon_float',
        strip: makeSprite(cell * frames, cell),
        sockets: [
          { frame: 0, sockets: { hand_R: { x: 2, y: 2, z: 0, angleDeg: 0, layer: 'front' } } },
          { frame: 1, sockets: { hand_R: { x: 2, y: 2, z: 0, angleDeg: 0, layer: 'front' } } },
        ],
      },
    },
    weapons: {},
    hats: {},
    outfits: {},
    telemetry: {},
  };
}

function makeVfxBank(assetId: string): Record<string, unknown> {
  const palette: RgbTuple[] = [[0, 0, 0], [250, 220, 40]];
  const luts = { original: palette, ember: palette, frost: palette, forest: palette };
  return {
    schemaVersion: 'vfx-bank/1',
    assets: {
      [assetId]: {
        schemaVersion: 'vfx-asset/1',
        id: assetId,
        label: 'Custom Slash',
        frameDurationMs: 70,
        loop: true,
        cell: 2,
        strip: {
          width: 2,
          height: 2,
          transparentIndex: 0,
          indices: Buffer.from(new Uint8Array([1, 1, 1, 1])).toString('base64'),
          palette,
          groups: ['glow'],
          luts,
        },
      },
    },
  };
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, JSON.stringify(value), 'utf8');
}

const REQUIRED_CONTROLS = [
  'id="action-select"',
  'id="direction-select"',
  'id="lut-controls"',
  'data-lut="original"',
  'data-lut="ember"',
  'data-lut="frost"',
  'data-lut="forest"',
  'id="zoom-input"',
  'id="play-toggle"',
  'id="step-btn"',
  'id="outfit-select"',
  'id="weapon-select"',
  'id="hat-select"',
  'id="vfx-toggle"',
];

function assertSelfContainedHtml(html: string): void {
  assert.equal(/https?:\/\//i.test(html), false, 'HTML must not contain external URL references');
  assert.equal(/<script[^>]+\bsrc\s*=/i.test(html), false, 'HTML must not reference external scripts');
  assert.equal(/<link[^>]+\bhref\s*=/i.test(html), false, 'HTML must not reference external stylesheets');
  assert.equal(/@import\b/i.test(html), false, 'CSS must not import external resources');
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<style>/);
  assert.match(html, /<script>/);
  assert.match(html, /@media \(prefers-color-scheme: dark\)/);
  assert.match(html, /--bg:/);
  for (const control of REQUIRED_CONTROLS) assert.ok(html.includes(control), `missing control ${control}`);
  for (const lut of ['original', 'ember', 'frost', 'forest']) {
    assert.ok(html.includes(`data-lut="${lut}"`), `missing LUT ${lut}`);
  }
}

test('preview --out-html writes one self-contained HTML file with controls and embedded bundle', (t) => {
  const root = makeTemp(t, 'pxs-preview-html-');
  const bundlePath = join(root, 'test.rig.json');
  const outPath = join(root, 'nested', 'dir', 'preview.html');
  writeJson(bundlePath, makeBundle());

  const child = runCli(['preview', '--bundle', bundlePath, '--out-html', outPath, '--title', 'Rig Preview']);
  const result = assertSuccess<{ out: string; bytes: number; title: string }>(child);
  assert.equal(result.out, outPath);
  assert.equal(result.title, 'Rig Preview');
  assert.ok(existsSync(outPath));

  const html = readFileSync(outPath, 'utf8');
  assert.equal(result.bytes, Buffer.byteLength(html, 'utf8'));
  assertSelfContainedHtml(html);
  assert.match(html, /<title>Rig Preview<\/title>/);
  assert.match(html, /<h1>Rig Preview<\/h1>/);
  assert.ok(html.includes('test_rig'));
  assert.ok(html.includes('"idle"'));
  assert.match(html, /var EMBEDDED_VFX_BANK = null;/);
  assert.match(html, /id="stage-canvas"/);
  assert.match(html, /createImageData|putImageData/);
  assert.match(html, />Pause</);
  assert.match(html, />Step</);

  const directionsMatch = /var PROFILE_DIRECTIONS = (\{[^\n]*\});/.exec(html);
  assert.ok(directionsMatch, 'preview HTML must embed PROFILE_DIRECTIONS');
  const expectedDirections = Object.fromEntries(Object.entries(RIG_PROFILES).flatMap(([id, profile]) => (
    profile === undefined ? [] : [[id, {
      codes: profile.directions.codes,
      canonical: profile.directions.canonical,
      mirror: profile.directions.mirror,
    }]]
  )));
  assert.deepEqual(JSON.parse(directionsMatch[1]!), expectedDirections);
});

test('preview --out-html defaults the title and escapes script-breaking title text', (t) => {
  const root = makeTemp(t, 'pxs-preview-title-');
  const bundlePath = join(root, 'default.rig.json');
  writeJson(bundlePath, makeBundle('default_rig'));

  const defaultOut = join(root, 'default.html');
  const defaultResult = assertSuccess<{ out: string; bytes: number; title: string }>(
    runCli(['preview', '--bundle', bundlePath, '--out-html', defaultOut]),
  );
  assert.equal(defaultResult.title, 'default_rig preview');
  const defaultHtml = readFileSync(defaultOut, 'utf8');
  assert.match(defaultHtml, /<title>default_rig preview<\/title>/);

  const trickyTitle = 'Preview "A" </script> https://example.test';
  const trickyOut = join(root, 'tricky.html');
  const trickyResult = assertSuccess<{ out: string; bytes: number; title: string }>(
    runCli(['preview', '--bundle', bundlePath, '--out-html', trickyOut, '--title', trickyTitle]),
  );
  assert.equal(trickyResult.title, trickyTitle);
  const trickyHtml = readFileSync(trickyOut, 'utf8');
  assertSelfContainedHtml(trickyHtml);
  assert.equal((trickyHtml.match(/<script\b/gi) ?? []).length, 1);
  assert.equal((trickyHtml.match(/<\/script>/gi) ?? []).length, 1);
  assert.ok(trickyHtml.includes('&lt;/script&gt;'));
  assert.ok(trickyHtml.includes('https&#58;//example.test'));
});

test('preview --with-default-vfx embeds the bundled vfx-bank asset', (t) => {
  const root = makeTemp(t, 'pxs-preview-default-vfx-');
  const bundlePath = join(root, 'test.rig.json');
  const outPath = join(root, 'preview.html');
  writeJson(bundlePath, makeBundle());
  const sourceBank = JSON.parse(readFileSync(VFX_BANK_SOURCE, 'utf8')) as { assets: Record<string, unknown> };
  const assetId = Object.keys(sourceBank.assets)[0]!;

  const result = assertSuccess<{ out: string; bytes: number; title: string }>(
    runCli(['preview', '--bundle', bundlePath, '--with-default-vfx', '--out-html', outPath]),
  );
  assert.equal(result.out, outPath);
  const html = readFileSync(outPath, 'utf8');
  assertSelfContainedHtml(html);
  assert.equal(/var EMBEDDED_VFX_BANK = null;/.test(html), false);
  assert.ok(html.includes(assetId), 'expected bundled VFX asset id in HTML');
});

test('preview --vfx embeds a user-provided vfx-bank asset', (t) => {
  const root = makeTemp(t, 'pxs-preview-vfx-');
  const bundlePath = join(root, 'test.rig.json');
  const vfxPath = join(root, 'custom-vfx.json');
  const outPath = join(root, 'preview.html');
  writeJson(bundlePath, makeBundle());
  writeJson(vfxPath, makeVfxBank('vfx_custom_test'));

  const result = assertSuccess<{ out: string; bytes: number; title: string }>(
    runCli(['preview', '--bundle', bundlePath, '--vfx', vfxPath, '--out-html', outPath]),
  );
  assert.equal(result.out, outPath);
  const html = readFileSync(outPath, 'utf8');
  assertSelfContainedHtml(html);
  assert.ok(html.includes('vfx_custom_test'));
  assert.equal(/var EMBEDDED_VFX_BANK = null;/.test(html), false);
});

test('preview rejects missing, conflicting, mixed, and invalid HTML flags or inputs', (t) => {
  const root = makeTemp(t, 'pxs-preview-errors-');
  const bundlePath = join(root, 'test.rig.json');
  const outPath = join(root, 'preview.html');
  writeJson(bundlePath, makeBundle());
  const vfxPath = join(root, 'vfx.json');
  writeJson(vfxPath, makeVfxBank('vfx_fixture'));
  const badJsonPath = join(root, 'bad.json');
  writeFileSync(badJsonPath, '{not json', 'utf8');
  const wrongSchemaPath = join(root, 'wrong.json');
  writeJson(wrongSchemaPath, { schemaVersion: 'other/1', assets: {} });

  assertFailure(runCli(['preview', '--out-html', outPath]), {
    codes: ['USAGE'],
    message: /missing required flag --bundle/,
  });
  assertFailure(runCli(['preview', '--bundle', bundlePath, '--title', 'Solo']), {
    codes: ['USAGE'],
    message: /missing required flag --out-html/,
  });
  assertFailure(runCli(['preview', '--bundle', bundlePath, '--out-html', outPath, '--port', '4173']), {
    codes: ['USAGE'],
    message: /cannot mix --out-html preview flags with server flags/,
  });
  assertFailure(runCli(['preview', '--bundle', bundlePath, '--out-html', outPath, '--vfx', vfxPath, '--with-default-vfx']), {
    codes: ['USAGE'],
    message: /use either --vfx or --with-default-vfx/,
  });
  assertFailure(runCli(['preview', '--bundle', bundlePath, '--bundle', bundlePath, '--out-html', outPath]), {
    codes: ['USAGE'],
    message: /duplicate flag --bundle/,
  });
  assertFailure(runCli(['preview', '--bundle', bundlePath, '--out-html', outPath, '--nope']), {
    codes: ['USAGE'],
    message: /unknown flag "--nope"/,
  });
  assertFailure(runCli(['preview', '--bundle', bundlePath, '--out-html', outPath, '--title']), {
    codes: ['USAGE'],
    message: /missing value for --title/,
  });
  assertFailure(runCli(['preview', '--port', 'abc']), {
    codes: ['USAGE'],
    message: /--port must be an integer/,
  });
  assertFailure(runCli(['preview', '--bundle', join(root, 'missing.json'), '--out-html', outPath]), {
    codes: ['INPUT_INVALID'],
    message: /cannot read rig bundle/,
  });
  assertFailure(runCli(['preview', '--bundle', badJsonPath, '--out-html', outPath]), {
    codes: ['INPUT_INVALID'],
    message: /is not valid JSON/,
  });
  assertFailure(runCli(['preview', '--bundle', wrongSchemaPath, '--out-html', outPath]), {
    codes: ['INPUT_INVALID'],
    message: /is not a pxs-rig-character\/1 document/,
  });
  assertFailure(runCli(['preview', '--bundle', bundlePath, '--vfx', join(root, 'missing-vfx.json'), '--out-html', outPath]), {
    codes: ['INPUT_INVALID'],
    message: /cannot read vfx bank/,
  });
  const badVfxPath = join(root, 'bad-vfx.json');
  writeJson(badVfxPath, { schemaVersion: 'other/1', assets: {} });
  assertFailure(runCli(['preview', '--bundle', bundlePath, '--vfx', badVfxPath, '--out-html', outPath]), {
    codes: ['INPUT_INVALID'],
    message: /is not a vfx-bank\/1 document/,
  });
  assertFailure(runCli(['preview', '--vfx', vfxPath]), {
    codes: ['USAGE'],
    message: /missing required flag --bundle/,
  });
  assert.equal(existsSync(outPath), false, 'failed inputs must not write the output HTML');
});

test('preview --bundle accepts .pxsrig bundles identically to .json', (t) => {
  const root = makeTemp(t, 'pxs-preview-pxsrig-');
  const bundlePath = join(root, 'test.pxsrig');
  const outPath = join(root, 'preview.html');
  writeJson(bundlePath, makeBundle('pxsrig_rig'));
  const result = assertSuccess<{ out: string; bytes: number; title: string }>(runCli([
    'preview', '--bundle', bundlePath, '--out-html', outPath,
  ]));
  assert.equal(result.out, outPath);
  assert.equal(result.title, 'pxsrig_rig preview');
  const html = readFileSync(outPath, 'utf8');
  assert.equal(result.bytes, Buffer.byteLength(html, 'utf8'));
  assert.ok(html.includes('pxsrig_rig'));
});
