/**
 * Packed-artifact proof: build the four core subpaths into an isolated temp
 * package root and run `scripts/verify-external-consumer.ts` to install the
 * tarball into a clean external consumer without workspace aliases. Building
 * into a temp root keeps this test from mutating or racing shared repo dist.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TestContext } from 'node:test';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('packed tarball serves four built subpaths from a clean external consumer', (t: TestContext) => {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-package-exports-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const scriptsDir = join(root, 'scripts');
  mkdirSync(scriptsDir);
  for (const file of ['LICENSE', 'README.md', 'README.zh-CN.md', 'package.json']) {
    copyFileSync(join(REPO_ROOT, file), join(root, file));
  }
  copyFileSync(
    join(REPO_ROOT, 'scripts', 'verify-external-consumer.ts'),
    join(scriptsDir, 'verify-external-consumer.ts'),
  );
  symlinkSync(join(REPO_ROOT, 'node_modules'), join(root, 'node_modules'), 'dir');

  const build = spawnSync(process.execPath, [join(REPO_ROOT, 'scripts', 'build-package.ts')], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, PXS_GEN_DIST_DIR: join(root, 'dist') },
  });
  assert.equal(build.status, 0, build.stderr || build.stdout);

  const verify = spawnSync(process.execPath, [join(scriptsDir, 'verify-external-consumer.ts')], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(verify.status, 0, verify.stderr || verify.stdout);
});
