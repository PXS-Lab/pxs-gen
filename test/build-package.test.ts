import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, parse, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BUILD_SCRIPT = resolve(REPO_ROOT, 'scripts/build-package.ts');
const SUBPATHS = ['protocol', 'pixel', 'runtime', 'render-canvas2d'] as const;

function tempDir(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-build-package-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function runBuild(distDir: string) {
  return spawnSync(process.execPath, [BUILD_SCRIPT], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, PXS_GEN_DIST_DIR: distDir },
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
