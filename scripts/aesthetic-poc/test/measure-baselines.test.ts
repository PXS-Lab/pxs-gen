import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { decodePng } from '@pxs-gen/workspace';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const SCRIPT = join(REPO_ROOT, 'scripts/aesthetic-poc/measure-baselines.ts');
const STARLIGHT_SINGLE = join(REPO_ROOT, 'docs/assets/sample-starlight-scout-single.png');

function sha256(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function run(researchDir: string) {
  return spawnSync(process.execPath, [SCRIPT, '--research', researchDir], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
}

test('measure-baselines writes deterministic baselines and records the expected shade failures', (t) => {
  const researchDir = mkdtempSync(join(tmpdir(), 'pxs-baselines-'));
  t.after(() => rmSync(researchDir, { recursive: true, force: true }));

  const first = run(researchDir);
  assert.equal(first.status, 0, first.stderr);
  const baselineDir = join(researchDir, 'baseline');
  const names = [
    'starter-humanoid.png',
    'starter-humanoid.metrics.json',
    'starlight-scout.png',
    'starlight-scout.metrics.json',
  ];
  const hashes = new Map<string, string>();
  for (const name of names) {
    const path = join(baselineDir, name);
    assert.ok(existsSync(path), `${name} should exist`);
    hashes.set(name, sha256(path));
  }

  const starter = JSON.parse(readFileSync(join(baselineDir, 'starter-humanoid.metrics.json'), 'utf8')) as {
    schema: string;
    passed: boolean;
    actions: Record<string, { worst: { minShadesPerPrimary: number } }>;
  };
  assert.equal(starter.schema, 'pxs-gen/craft-bundle-audit/1');
  assert.equal(starter.passed, false);
  assert.ok(Object.values(starter.actions).some((audit) => audit.worst.minShadesPerPrimary < 3));

  const starlight = JSON.parse(readFileSync(join(baselineDir, 'starlight-scout.metrics.json'), 'utf8')) as {
    schema: string;
    images: Record<string, { width: number; height: number; audit: { worst: { minShadesPerPrimary: number } } }>;
  };
  assert.equal(starlight.schema, 'pxs-gen/craft-baseline/1');
  assert.ok(starlight.images.single.audit.worst.minShadesPerPrimary < 3);
  assert.ok(starlight.images.inspect.audit.worst.minShadesPerPrimary < 3);
  assert.equal(starlight.images.single.width, 128);
  assert.equal(starlight.images.single.height, 128);

  const starterPng = decodePng(new Uint8Array(readFileSync(join(baselineDir, 'starter-humanoid.png'))));
  assert.equal(starterPng.width, 16);
  assert.equal(starterPng.height, 16);
  const starlightPng = decodePng(new Uint8Array(readFileSync(join(baselineDir, 'starlight-scout.png'))));
  assert.equal(starlightPng.width, 128);
  assert.equal(starlightPng.height, 128);
  assert.deepEqual(
    [...starlightPng.rgba],
    [...decodePng(new Uint8Array(readFileSync(STARLIGHT_SINGLE))).rgba],
  );

  const second = run(researchDir);
  assert.equal(second.status, 0, second.stderr);
  for (const name of names) {
    assert.equal(sha256(join(baselineDir, name)), hashes.get(name), `${name} should be deterministic`);
  }
});
