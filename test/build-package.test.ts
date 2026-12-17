import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, parse, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BUILD_SCRIPT = resolve(REPO_ROOT, 'scripts/build-package.ts');
const SUBPATHS = ['protocol', 'pixel', 'runtime', 'render-canvas2d'] as const;
const V2_ASSETS = resolve(REPO_ROOT, 'packages/protocol/src/v2-assets');

function tempDir(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-build-package-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function runBuild(distDir: string, viewerDistDir?: string) {
  return spawnSync(process.execPath, [BUILD_SCRIPT], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: {
      ...process.env,
      PXS_GEN_DIST_DIR: distDir,
      ...(viewerDistDir === undefined ? {} : { PXS_GEN_VIEWER_DIST_DIR: viewerDistDir }),
    },
  });
}

test('build package rejects unsafe dist override targets without deleting them', (t: TestContext) => {
  const tempRoot = tempDir(t);
  const sentinel = join(tempRoot, 'sentinel.txt');
  writeFileSync(sentinel, 'keep');

  const cases = [
    { name: 'repository root', value: REPO_ROOT, sentinel: join(REPO_ROOT, 'package.json') },
    { name: 'relative repository root', value: '.', sentinel: join(REPO_ROOT, 'package.json') },
    { name: 'ancestor temp directory', value: tempRoot, sentinel },
    { name: 'filesystem root', value: parse(tempRoot).root, sentinel: null },
  ];

  for (const entry of cases) {
    const child = runBuild(entry.value);
    assert.equal(child.signal, null, `${entry.name}: ${child.stderr || child.stdout}`);
    assert.equal(child.status, 1, `${entry.name}: ${child.stderr || child.stdout}`);
    assert.match(child.stderr, /unsafe PXS_GEN_DIST_DIR/);
    if (entry.sentinel) assert.ok(existsSync(entry.sentinel), `${entry.name}: sentinel was deleted`);
  }
});

test('build package emits all subpaths into a safe temporary dist override', (t: TestContext) => {
  const tempRoot = tempDir(t);
  const distDir = join(tempRoot, 'dist');
  mkdirSync(distDir);
  const stale = join(distDir, 'stale.txt');
  writeFileSync(stale, 'stale');

  const child = runBuild(distDir);
  assert.equal(child.signal, null, child.stderr || child.stdout);
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(existsSync(stale), false);
  for (const subpath of SUBPATHS) {
    assert.ok(existsSync(join(distDir, subpath, 'src/index.js')), `${subpath}/index.js missing`);
    assert.ok(existsSync(join(distDir, subpath, 'src/index.d.ts')), `${subpath}/index.d.ts missing`);
  }
});

test('build package emits a copied viewer static distribution from the same core build', (t: TestContext) => {
  const tempRoot = tempDir(t);
  const distDir = join(tempRoot, 'dist');
  const viewerDistDir = join(tempRoot, 'packages', 'viewer', 'dist');
  const child = runBuild(distDir, viewerDistDir);
  assert.equal(child.signal, null, child.stderr || child.stdout);
  assert.equal(child.status, 0, child.stderr || child.stdout);

  assert.equal(existsSync(join(viewerDistDir, 'index.html')), true);
  assert.equal(existsSync(join(viewerDistDir, 'assets/app.js')), true);
  assert.equal(existsSync(join(viewerDistDir, 'assets/measure.js')), true);
  assert.equal(existsSync(join(viewerDistDir, 'assets/index.d.ts')), false);
  for (const subpath of SUBPATHS) {
    const emitted = readFileSync(join(distDir, subpath, 'src/index.js'), 'utf8');
    const copied = readFileSync(join(viewerDistDir, 'vendor', subpath, 'src/index.js'), 'utf8');
    assert.equal(copied, emitted, `${subpath} vendor bytes match core build`);
  }
  const index = readFileSync(join(viewerDistDir, 'index.html'), 'utf8');
  assert.match(index, /\.\/vendor\/protocol\/src\/index\.js/);
});

test('build package copies protocol v2-assets provenance into dist with matching hashes', (t: TestContext) => {
  const tempRoot = tempDir(t);
  const distDir = join(tempRoot, 'dist');
  mkdirSync(distDir);
  const child = runBuild(distDir);
  assert.equal(child.signal, null, child.stderr || child.stdout);
  assert.equal(child.status, 0, child.stderr || child.stdout);

  const outDir = join(distDir, 'protocol', 'src', 'v2-assets');
  assert.equal(existsSync(outDir), true, 'protocol v2-assets provenance is emitted into dist');
  assert.deepEqual(readdirSync(outDir).sort(), readdirSync(V2_ASSETS).sort(), 'all v2-assets files are copied');

  const manifest = JSON.parse(readFileSync(join(outDir, 'LICENSE-MANIFEST.json'), 'utf8')) as {
    schema: string;
    files: Record<string, { sourceKind: string; author: string; license: string; sha256: string }>;
  };
  assert.equal(manifest.schema, 'pxs-gen/license-manifest/1');
  const entries = Object.entries(manifest.files);
  assert.ok(entries.length >= 2, 'provenance manifest covers base and action assets');
  for (const [name, meta] of entries) {
    assert.equal(meta.sourceKind, 'original', `${name} sourceKind`);
    assert.equal(meta.license, 'MIT', `${name} license`);
    assert.ok(meta.author.length > 0, `${name} author`);
    const copied = createHash('sha256').update(readFileSync(join(outDir, name))).digest('hex');
    const original = createHash('sha256').update(readFileSync(join(V2_ASSETS, name))).digest('hex');
    assert.equal(copied, original, `${name} copied hash matches source`);
    assert.equal(meta.sha256, copied, `${name} manifest hash matches copied bytes`);
  }
});
