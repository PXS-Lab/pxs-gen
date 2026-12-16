/**
 * Packed-artifact proof: `npm run build` + `scripts/verify-external-consumer.ts`
 * must install the tarball into a temp consumer without workspace aliases and
 * verify v2 provenance, four subpaths, and DOM-free imports.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('packed tarball serves four built subpaths from a clean external consumer', () => {
  const build = spawnSync('npm', ['run', 'build'], { cwd: REPO_ROOT, encoding: 'utf8' });
  assert.equal(build.status, 0, build.stderr || build.stdout);

  const verify = spawnSync(process.execPath, ['scripts/verify-external-consumer.ts'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert.equal(verify.status, 0, verify.stderr || verify.stdout);
});
