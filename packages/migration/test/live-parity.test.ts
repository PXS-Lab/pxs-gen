import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, '../../..');
const RUNNER = resolve(HERE, 'live-parity.ts');

test('live parity runner skips cleanly when PIXELALCHEMIST_ROOT is absent', () => {
  const env = { ...process.env };
  delete env.PIXELALCHEMIST_ROOT;
  const child = spawnSync(process.execPath, [RUNNER], { cwd: REPO_ROOT, encoding: 'utf8', env });
  assert.equal(child.status, 0, child.stderr || child.stdout);
  const result = JSON.parse(child.stdout.trim()) as { status: string; reason?: string };
  assert.equal(result.status, 'skipped');
  assert.match(result.reason ?? '', /PIXELALCHEMIST_ROOT/);
});

test(
  'live parity runner matches a local legacy checkout when explicitly opted in',
  { skip: !process.env.PIXELALCHEMIST_ROOT },
  () => {
    const child = spawnSync(process.execPath, [RUNNER], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      env: process.env,
    });
    assert.equal(child.status, 0, child.stderr || child.stdout);
    const result = JSON.parse(child.stdout.trim()) as {
      status: string;
      legacyDirty: boolean;
      forbiddenResolutions: number;
      outputRoot: string;
    };
    assert.equal(result.status, 'ok');
    assert.equal(result.legacyDirty, false);
    assert.equal(result.forbiddenResolutions, 0);
    assert.match(result.outputRoot, /^\.mstar\//);
  },
);
