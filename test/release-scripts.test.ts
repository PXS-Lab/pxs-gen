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
    ['pxs-gen', '@pxs-gen/cli', '@pxs-gen/mcp'],
  );
});

test('publish-release --only rejects unknown selectors and selects exact valid subsets', () => {
  const ready = existsSync(join(REPO_ROOT, 'dist/protocol/src/index.js')) &&
    existsSync(join(REPO_ROOT, 'dist-packages/cli/package.json'));
  assert.equal(ready, true, 'run npm run build && npm run build:packages before running release tests');

  const env = {
    ...process.env,
    npm_config_cache: process.env.npm_config_cache ?? '/tmp/pxs-npm-cache',
  };

  const mixedUnknown = spawnSync(
    process.execPath,
    ['scripts/publish-release.ts', '--only', 'cli,@pxs-gen/nonexistent', '--dry-run'],
    { cwd: REPO_ROOT, encoding: 'utf8', env },
  );
  assert.notEqual(mixedUnknown.status, 0);
  assert.match(mixedUnknown.stderr, /unknown --only package selector\(s\): @pxs-gen\/nonexistent/);

  const emptySelectors = spawnSync(
    process.execPath,
    ['scripts/publish-release.ts', '--only', ' , ', '--dry-run'],
    { cwd: REPO_ROOT, encoding: 'utf8', env },
  );
  assert.notEqual(emptySelectors.status, 0);
  assert.match(emptySelectors.stderr, /--only requires a comma-separated package list/);

  const validSubset = spawnSync(
    process.execPath,
    ['scripts/publish-release.ts', '--only', 'cli,@pxs-gen/mcp', '--dry-run'],
    { cwd: REPO_ROOT, encoding: 'utf8', env },
  );
  assert.equal(validSubset.status, 0, validSubset.stderr || validSubset.stdout);
  const output = JSON.parse(validSubset.stdout) as { results: Array<{ name: string }> };
  assert.deepEqual(
    output.results.map((entry) => entry.name),
    ['@pxs-gen/cli', '@pxs-gen/mcp'],
  );
});

test('release-version rejects missing or empty --version and --cliff-version values', () => {
  for (const args of [
    ['--version'],
    ['--version', '   '],
    ['--cliff-version'],
    ['--cliff-version', '  '],
  ]) {
    const child = spawnSync(process.execPath, ['scripts/release-version.ts', ...args], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
    assert.notEqual(child.status, 0, `expected failure for ${args.join(' ')}`);
    assert.match(child.stderr, /requires a value/);
  }

  const rootManifest = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
    version: string;
  };
  const expectedVersion = bumpSemver(rootManifest.version, 'prerelease', 'alpha');

  const dryPrerelease = spawnSync(
    process.execPath,
    ['scripts/release-version.ts', '--bump', 'prerelease', '--preid', 'alpha', '--json'],
    { cwd: REPO_ROOT, encoding: 'utf8' },
  );
  assert.equal(dryPrerelease.status, 0, dryPrerelease.stderr || dryPrerelease.stdout);
  const parsed = JSON.parse(dryPrerelease.stdout) as {
    previous: string;
    version: string;
    tag: string;
    applied: boolean;
  };
  assert.equal(parsed.previous, rootManifest.version);
  assert.equal(parsed.version, expectedVersion);
  assert.equal(parsed.tag, `v${expectedVersion}`);
  assert.equal(parsed.applied, false);
});

test('release-publish workflow checks out and verifies merged PR commit SHA on main', () => {
  const workflow = readFileSync(join(REPO_ROOT, '.github/workflows/release-publish.yml'), 'utf8');
  assert.match(workflow, /github\.event\.pull_request\.merge_commit_sha/);
  assert.match(workflow, /git rev-parse HEAD/);
  assert.match(workflow, /git merge-base --is-ancestor/);
});

test('release workflows, verification scripts and release metadata match the three-package v2 topology', () => {
  const ci = readFileSync(join(REPO_ROOT, '.github/workflows/ci.yml'), 'utf8');
  const releaseCut = readFileSync(join(REPO_ROOT, '.github/workflows/release-cut.yml'), 'utf8');
  const releasePublish = readFileSync(join(REPO_ROOT, '.github/workflows/release-publish.yml'), 'utf8');
  const staleWorkflowPatterns = [
    /bakery/i,
    /freeze-report/i,
    /verify-skill-showcase/i,
    /six[- ]package/i,
    /all 6 packages/i,
    /\b6 (?:release )?packages\b/i,
    /@pxs-gen\/(?:voxel|render-pixi|matter)\b/i,
    /pro-vanguard/i,
  ];
  for (const [name, text] of [['ci.yml', ci], ['release-cut.yml', releaseCut], ['release-publish.yml', releasePublish]] as const) {
    for (const pattern of staleWorkflowPatterns) {
      assert.doesNotMatch(text, pattern, `${name} retains stale release topology ${pattern}`);
    }
  }
  assert.match(ci, /["']--test["']/);
  assert.match(ci, /test\/\*\.test\.ts/);
  assert.match(ci, /packages\/\*\/test\/\*\.test\.ts/);
  assert.match(ci, /npm run verify:package/);
  assert.match(ci, /npm run verify:release-packages/);
  assert.match(ci, /npm run test:examples/);
  assert.match(ci, /3 release package tarballs/i);
  assert.match(releaseCut, /3 packages/i);
  assert.match(releasePublish, /3 packages/i);
  for (const name of ['pxs-gen', '@pxs-gen/cli', '@pxs-gen/mcp']) {
    assert.ok(releaseCut.includes(`\`${name}\``), `release-cut lists ${name}`);
  }

  const verifyRelease = readFileSync(join(REPO_ROOT, 'scripts/verify-release-packages.ts'), 'utf8');
  const verifyExternal = readFileSync(join(REPO_ROOT, 'scripts/verify-external-consumer.ts'), 'utf8');
  const staleProbePatterns = [
    /@pxs-gen\/(?:voxel|render-pixi|matter)\b/i,
    /\b(?:voxel|voxel-fixture|bakery|render-pixi|matter|pro-vanguard)\b/i,
    /validateBundle|LiveCharacterBank|character\.baked|--craft|--strict|18 tools/i,
  ];
  for (const [name, text] of [['verify-release-packages.ts', verifyRelease], ['verify-external-consumer.ts', verifyExternal]] as const) {
    for (const pattern of staleProbePatterns) {
      assert.doesNotMatch(text, pattern, `${name} retains stale probe ${pattern}`);
    }
  }
  for (const api of ['validateV2Bundle', 'compileV2Character', 'createV2Playback', 'drawFrame']) {
    assert.ok(verifyRelease.includes(api), `verify-release-packages probes ${api}`);
  }
  for (const tool of ['pxs_init', 'pxs_validate', 'pxs_render', 'pxs_build', 'pxs_checkpoint', 'pxs_undo', 'pxs_preview']) {
    assert.ok(verifyRelease.includes(tool), `verify-release-packages expects ${tool}`);
  }
  assert.match(verifyRelease, /v2-assets/);
  assert.match(verifyRelease, /provenance/i);

  const releasing = readFileSync(join(REPO_ROOT, 'docs/releasing.md'), 'utf8');
  for (const pattern of [
    /multi-tier/i,
    /@pxs-gen\/(?:voxel|render-pixi|matter|craft|bakery|voxel-fixture)\b/i,
    /18 (?:character )?tools/i,
    /\b6 (?:lockstep|packages)\b/i,
    /\b9 internal\b/i,
  ]) {
    assert.doesNotMatch(releasing, pattern, `docs/releasing.md retains stale claim ${pattern}`);
  }
  assert.match(releasing, /3 lockstep-versioned public packages/i);
  assert.match(releasing, /6 internal workspace modules/i);
  assert.match(releasing, /@pxs-gen\/cli/);
  assert.match(releasing, /@pxs-gen\/mcp/);

  const rootManifest = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
    description?: string;
    keywords?: string[];
  };
  assert.doesNotMatch(rootManifest.description ?? '', /voxel/i);
  assert.equal(rootManifest.keywords?.includes('voxel'), false);
  assert.equal(rootManifest.keywords?.includes('behavior-tree'), false);

  const buildRelease = readFileSync(join(REPO_ROOT, 'scripts/build-release-packages.ts'), 'utf8');
  for (const pattern of [/--strict/, /--seed/, /--craft/, /behavior-tree/i, /pro-vanguard/i, /voxel|bakery/i, /18 tools/i]) {
    assert.doesNotMatch(buildRelease, pattern, `release bundle builder retains stale CLI claim ${pattern}`);
  }
  for (const command of ['init', 'validate', 'simulate', 'render', 'build', 'checkpoint', 'undo', 'preview']) {
    assert.ok(buildRelease.includes(`pxs-gen ${command}`), `release bundle readme documents pxs-gen ${command}`);
  }
});

test('generated companion readmes describe only shipped v2 commands and seven MCP tools', () => {
  const cliReadmePath = join(REPO_ROOT, 'dist-packages/cli/README.md');
  const mcpReadmePath = join(REPO_ROOT, 'dist-packages/mcp/README.md');
  assert.equal(existsSync(cliReadmePath), true, 'run npm run build:packages before running release tests');
  assert.equal(existsSync(mcpReadmePath), true, 'run npm run build:packages before running release tests');
  const cliReadme = readFileSync(cliReadmePath, 'utf8');
  for (const pattern of [/--strict/, /--seed/, /--craft/, /behavior-tree/i, /pro-vanguard/i, /voxel|bakery/i]) {
    assert.doesNotMatch(cliReadme, pattern, `generated CLI readme retains stale claim ${pattern}`);
  }
  for (const command of ['init', 'validate', 'simulate', 'render', 'build', 'checkpoint', 'undo', 'preview']) {
    assert.ok(cliReadme.includes(`pxs-gen ${command}`), `generated CLI readme documents pxs-gen ${command}`);
  }
  const mcpReadme = readFileSync(mcpReadmePath, 'utf8');
  assert.match(mcpReadme, /seven/i);
  for (const tool of ['pxs_init', 'pxs_validate', 'pxs_render', 'pxs_build', 'pxs_checkpoint', 'pxs_undo', 'pxs_preview']) {
    assert.ok(mcpReadme.includes(tool), `generated MCP readme documents ${tool}`);
  }
});
