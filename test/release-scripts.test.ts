import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  INTERNAL_PACKAGES,
  PUBLIC_PACKAGES,
  bumpSemver,
  compareSemver,
  distTagForVersion,
  isValidSemver,
  parseSemver,
} from '../scripts/release-packages.ts';
import { resolveNextVersion } from '../scripts/release-version.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('public and internal package lists cover every package directory cleanly without overlap', () => {
  assert.equal(PUBLIC_PACKAGES[0]?.name, 'pxs-gen');
  assert.equal(PUBLIC_PACKAGES[0]?.isRoot, true);

  const companionIds = PUBLIC_PACKAGES.filter((entry) => !entry.isRoot).map((entry) => entry.id);
  const overlap = companionIds.filter((id) => INTERNAL_PACKAGES.includes(id));
  assert.deepEqual(overlap, []);

  const workspaceDirs = readdirSync(join(REPO_ROOT, 'packages'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const covered = [...companionIds, ...INTERNAL_PACKAGES].sort();
  assert.deepEqual(covered, workspaceDirs);

  for (const internal of INTERNAL_PACKAGES) {
    const manifest = JSON.parse(readFileSync(join(REPO_ROOT, 'packages', internal, 'package.json'), 'utf8')) as {
      private?: boolean;
      version?: string;
    };
    assert.equal(manifest.private, true, `packages/${internal}/package.json stays private`);
    assert.equal(manifest.version, '0.0.0', `packages/${internal}/package.json stays 0.0.0`);
  }
});

test('semver parsing, bumping, comparison, and dist-tag resolution handle prereleases and promotions', () => {
  assert.equal(isValidSemver('0.1.0-alpha.0'), true);
  assert.equal(isValidSemver('1.2.3'), true);
  assert.equal(isValidSemver('not-a-version'), false);
  assert.deepEqual(parseSemver('v0.1.0-alpha.2'), {
    major: 0,
    minor: 1,
    patch: 0,
    prerelease: ['alpha', 2],
    raw: '0.1.0-alpha.2',
  });

  assert.equal(distTagForVersion('0.1.0-alpha.0'), 'next');
  assert.equal(distTagForVersion('0.1.0'), 'latest');

  assert.equal(bumpSemver('0.1.0-alpha.0', 'prerelease', 'alpha'), '0.1.0-alpha.1');
  assert.equal(bumpSemver('0.1.0-alpha.0', 'patch'), '0.1.0');
  assert.equal(bumpSemver('0.1.0', 'patch'), '0.1.1');
  assert.equal(bumpSemver('0.1.0', 'minor'), '0.2.0');
  assert.equal(bumpSemver('0.1.0', 'major'), '1.0.0');
  assert.equal(bumpSemver('0.1.0', 'prerelease', 'rc'), '0.1.1-rc.0');

  assert.ok(compareSemver('11.21.3', '11.5.1') > 0);
  assert.ok(compareSemver('11.5.1', '11.5.1') === 0);
  assert.ok(compareSemver('10.9.0', '11.5.1') < 0);
});

test('resolveNextVersion promotes initial alpha on auto when stable tag does not exist yet', () => {
  assert.equal(
    resolveNextVersion({
      currentVersion: '0.1.0-alpha.0',
      bump: 'auto',
      cliffVersion: '0.1.0-alpha.1',
      existingTags: [],
    }),
    '0.1.0',
  );
  assert.equal(
    resolveNextVersion({
      currentVersion: '0.1.0',
      bump: 'auto',
      cliffVersion: '0.2.0',
      existingTags: ['v0.1.0'],
    }),
    '0.2.0',
  );
  assert.equal(
    resolveNextVersion({
      currentVersion: '0.1.0',
      bump: 'minor',
      explicitVersion: 'v0.3.0-rc.1',
      existingTags: ['v0.1.0'],
    }),
    '0.3.0-rc.1',
  );
});

test('publish-release --dry-run runs cleanly when built packages exist', () => {
  const ready = existsSync(join(REPO_ROOT, 'dist/protocol/src/index.js')) &&
    existsSync(join(REPO_ROOT, 'dist-packages/cli/package.json'));
  assert.equal(ready, true, 'run npm run build && npm run build:packages before running release tests');

  const child = spawnSync(process.execPath, ['scripts/publish-release.ts', '--dry-run'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: {
      ...process.env,
      npm_config_cache: process.env.npm_config_cache ?? '/tmp/pxs-npm-cache',
    },
  });
  assert.equal(child.status, 0, child.stderr || child.stdout);
  const output = JSON.parse(child.stdout) as {
    ok: boolean;
    dryRun: boolean;
    results: Array<{ name: string; status: string }>;
  };
  assert.equal(output.ok, true);
  assert.equal(output.dryRun, true);
  assert.deepEqual(
    output.results.map((entry) => entry.name),
    ['pxs-gen', '@pxs-gen/cli', '@pxs-gen/mcp', '@pxs-gen/voxel', '@pxs-gen/render-pixi', '@pxs-gen/matter'],
  );
});
