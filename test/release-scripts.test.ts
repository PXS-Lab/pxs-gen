import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  cpSync,
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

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
import { CANONICAL_CLI_EXAMPLES } from '../scripts/verify-v2-docs.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function isolatedReleaseRepo(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-release-repo-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'scripts'), { recursive: true });
  for (const script of ['verify-release-packages.ts', 'build-release-packages.ts', 'release-packages.ts']) {
    copyFileSync(join(REPO_ROOT, 'scripts', script), join(root, 'scripts', script));
  }
  copyFileSync(join(REPO_ROOT, 'package.json'), join(root, 'package.json'));
  copyFileSync(join(REPO_ROOT, 'tsconfig.base.json'), join(root, 'tsconfig.base.json'));
  symlinkSync(join(REPO_ROOT, 'node_modules'), join(root, 'node_modules'), 'dir');
  cpSync(join(REPO_ROOT, 'dist'), join(root, 'dist'), { recursive: true });
  cpSync(join(REPO_ROOT, 'dist-packages'), join(root, 'dist-packages'), { recursive: true });
  mkdirSync(join(root, 'packages', 'viewer'), { recursive: true });
  cpSync(join(REPO_ROOT, 'packages/viewer/assets'), join(root, 'packages/viewer/assets'), { recursive: true });
  cpSync(join(REPO_ROOT, 'packages/viewer/dist'), join(root, 'packages/viewer/dist'), { recursive: true });
  for (const pkg of ['workspace', 'viewer', 'cli', 'mcp'] as const) {
    mkdirSync(join(root, 'packages', pkg), { recursive: true });
    copyFileSync(join(REPO_ROOT, 'packages', pkg, 'package.json'), join(root, 'packages', pkg, 'package.json'));
    if (existsSync(join(REPO_ROOT, 'packages', pkg, 'src'))) {
      cpSync(join(REPO_ROOT, 'packages', pkg, 'src'), join(root, 'packages', pkg, 'src'), { recursive: true });
    }
  }
  cpSync(join(REPO_ROOT, 'fixtures/starter-humanoid'), join(root, 'fixtures/starter-humanoid'), { recursive: true });
  copyFileSync(join(REPO_ROOT, 'LICENSE'), join(root, 'LICENSE'));
  return root;
}

function readText(path: string): string {
  return readFileSync(path, 'utf8');
}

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

  const removedPackage = spawnSync(
    process.execPath,
    ['scripts/publish-release.ts', '--only', 'cli,@pxs-gen/matter', '--dry-run'],
    { cwd: REPO_ROOT, encoding: 'utf8', env },
  );
  assert.notEqual(removedPackage.status, 0);
  assert.match(removedPackage.stderr, /unknown --only package selector\(s\): @pxs-gen\/matter/);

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
  assert.match(ci, /globSync\("test\/\*\*\/\*\.test\.ts"\)/);
  assert.match(ci, /globSync\("packages\/\*\/test\/\*\*\/\*\.test\.ts"\)/);
  assert.doesNotMatch(ci, /globSync\("(?:test|packages\/\*\/test)\/\*\.test\.ts"\)/);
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
    /validateBundle|LiveCharacterBank|character\.baked|--craft|18 tools/i,
  ];
  for (const [name, text] of [['verify-release-packages.ts', verifyRelease], ['verify-external-consumer.ts', verifyExternal]] as const) {
    for (const pattern of staleProbePatterns) {
      assert.doesNotMatch(text, pattern, `${name} retains stale probe ${pattern}`);
    }
  }
  for (const api of ['validateV2Bundle', 'compileV2Character', 'createV2Playback', 'drawFrame']) {
    assert.ok(verifyRelease.includes(api), `verify-release-packages probes ${api}`);
  }
  for (const tool of ['pxs_init', 'pxs_validate', 'pxs_render', 'pxs_build', 'pxs_checkpoint', 'pxs_undo', 'pxs_preview', 'pxs_export']) {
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
  assert.doesNotMatch(releasing, /static Viewer assets only/i);
  assert.match(releasing, /Viewer server \+ assets/i);

  const rootManifest = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
    description?: string;
    keywords?: string[];
  };
  assert.doesNotMatch(rootManifest.description ?? '', /voxel/i);
  assert.match(rootManifest.description ?? '', /\b64x64\b/);
  assert.match(rootManifest.description ?? '', /2\.0/);
  assert.match(rootManifest.description ?? '', /pixel/i);
  assert.equal(rootManifest.keywords?.includes('voxel'), false);
  assert.equal(rootManifest.keywords?.includes('behavior-tree'), false);
  for (const keyword of ['pixel-art', 'pixel-character', '64x64', 'pxs-gen']) {
    assert.equal(rootManifest.keywords?.includes(keyword), true, `root keywords include ${keyword}`);
  }
  for (const companion of ['cli', 'mcp'] as const) {
    const companionManifest = JSON.parse(
      readFileSync(join(REPO_ROOT, 'packages', companion, 'package.json'), 'utf8'),
    ) as { description?: string; keywords?: string[]; exports?: Record<string, unknown> };
    assert.match(companionManifest.description ?? '', /\b64x64\b/, `${companion} description states 64x64`);
    assert.match(companionManifest.description ?? '', /2\.0/, `${companion} description states 2.0`);
    assert.equal(companionManifest.keywords?.includes('pxs-gen'), true, `${companion} keywords include pxs-gen`);
    assert.equal(companionManifest.keywords?.includes('pixel-art'), true, `${companion} keywords include pixel-art`);
    assert.ok(companionManifest.exports && Object.hasOwn(companionManifest.exports, '.'), `${companion} exports root`);
  }

  const buildRelease = readFileSync(join(REPO_ROOT, 'scripts/build-release-packages.ts'), 'utf8');
  for (const pattern of [/--craft/, /behavior-tree/i, /pro-vanguard/i, /voxel|bakery/i, /18 tools/i]) {
    assert.doesNotMatch(buildRelease, pattern, `release bundle builder retains stale CLI claim ${pattern}`);
  }
  assert.doesNotMatch(buildRelease, /pxs-gen preview[^\n]*--dist/);
  for (const command of ['init', 'validate', 'simulate', 'render', 'build', 'checkpoint', 'undo', 'preview', 'export']) {
    assert.ok(buildRelease.includes(`pxs-gen ${command}`), `release bundle readme documents pxs-gen ${command}`);
  }
  const staleCliPatterns = [
    /\binit\b[^\n]*--template\s+starter-humanoid\b/,
    /\b(?:validate|render|build|checkpoint|undo)[^\n]*--workspace\b/,
    /\bcheckpoint\b[^\n]*--name\b/,
    /\bundo\b[^\n]*--id\b/,
    /^(?![^\n]*\bpxs-gen export\b)[^\n]*--(?:mode|manifest|expected-revision|scale|part)\b/m,
    /\bpxs-gen export\b[^\n]*--(?:mode|manifest|expected-revision|part)\b/,
  ];
  for (const pattern of staleCliPatterns) {
    pattern.lastIndex = 0;
    assert.doesNotMatch(
      'pxs-gen export ./my-hero --out ./dist/my-hero-export --scale 2',
      pattern,
      `export --scale stays allowed: ${pattern}`,
    );
  }
  for (const sample of [
    'pxs-gen render ./my-hero --scale 2',
    'pxs-gen export ./my-hero --out ./dist/my-hero-export --mode inspect',
    'pxs-gen export ./my-hero --out ./dist/my-hero-export --manifest ./m.json',
  ]) {
    assert.ok(
      staleCliPatterns.some((pattern) => {
        pattern.lastIndex = 0;
        return pattern.test(sample);
      }),
      `stale sample rejected: ${sample}`,
    );
  }
  const cliDocSurfaces: Array<[string, string]> = [
    ['scripts/build-release-packages.ts', buildRelease],
    ['README.md', readFileSync(join(REPO_ROOT, 'README.md'), 'utf8')],
    ['README.zh-CN.md', readFileSync(join(REPO_ROOT, 'README.zh-CN.md'), 'utf8')],
    ['docs/protocol-v2.md', readFileSync(join(REPO_ROOT, 'docs/protocol-v2.md'), 'utf8')],
  ];
  for (const [name, text] of cliDocSurfaces) {
    for (const example of CANONICAL_CLI_EXAMPLES) {
      assert.ok(text.includes(example), `${name} includes canonical CLI example: ${example}`);
    }
    for (const pattern of staleCliPatterns) {
      assert.doesNotMatch(text, pattern, `${name} retains stale CLI syntax ${pattern}`);
    }
  }
});

test('test discovery recursively includes all eight nested v2 suites and example archetype suite', () => {
  const exampleSuites = globSync('examples/characters/**/*.test.ts').sort();
  assert.deepEqual(exampleSuites, ['examples/characters/archetypes.test.ts'], 'actual example suites');
  const nestedSuites = [
    'packages/pixel/test/v2/compile.test.ts',
    'packages/pixel/test/v2/composit.test.ts',
    'packages/pixel/test/v2/diagnostics.test.ts',
    'packages/protocol/test/v2/extensions.test.ts',
    'packages/protocol/test/v2/fallback.test.ts',
    'packages/protocol/test/v2/library-data.test.ts',
    'packages/protocol/test/v2/types.test.ts',
    'packages/protocol/test/v2/validate.test.ts',
  ];
  assert.deepEqual(globSync('packages/*/test/v2/*.test.ts').sort(), nestedSuites, 'actual nested v2 suites');
  assert.equal(nestedSuites.length, 8);

  const ci = readFileSync(join(REPO_ROOT, '.github/workflows/ci.yml'), 'utf8');
  const ciPatterns = [...ci.matchAll(/globSync\("([^"]+\.test\.ts)"\)/g)].map((match) => match[1]!);
  assert.ok(ciPatterns.length >= 2, 'CI discovery patterns found');
  const ciSelected = ciPatterns.flatMap((pattern) => globSync(pattern));
  assert.ok(ciSelected.includes('test/release-scripts.test.ts'), 'CI selects root tests');
  for (const suite of nestedSuites) {
    assert.ok(ciSelected.includes(suite), `CI discovery selects ${suite}`);
  }
  const scriptSuites = globSync('scripts/*.test.ts').sort();
  assert.deepEqual(
    scriptSuites,
    [
      'scripts/generate-v2-library.test.ts',
      'scripts/generate-viewer-showcase.test.ts',
      'scripts/qa-fidelity.test.ts',
      'scripts/qa-viewer.test.ts',
      'scripts/render-v2-showcase.test.ts',
      'scripts/verify-v2-docs.test.ts',
    ],
    'actual retained script suites',
  );
  for (const suite of scriptSuites) {
    assert.ok(ciSelected.includes(suite), `CI discovery selects ${suite}`);
  }
  for (const suite of exampleSuites) {
    assert.ok(ciSelected.includes(suite), `CI discovery selects ${suite}`);
  }

  const rootManifest = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
    scripts?: Record<string, string>;
  };
  const rootScript = rootManifest.scripts?.test ?? '';
  const rootPatterns = [...rootScript.matchAll(/["']([^"']+\.test\.ts)["']/g)].map((match) => match[1]!);
  assert.ok(rootPatterns.length >= 2, 'root test script patterns found');
  const rootSelected = rootPatterns.flatMap((pattern) => globSync(pattern));
  assert.ok(rootSelected.includes('test/release-scripts.test.ts'), 'root test script selects root tests');
  for (const suite of nestedSuites) {
    assert.ok(rootSelected.includes(suite), `root test script selects ${suite}`);
  }
  for (const suite of scriptSuites) {
    assert.ok(rootSelected.includes(suite), `root test script selects ${suite}`);
  }
  for (const suite of exampleSuites) {
    assert.ok(rootSelected.includes(suite), `root test script selects ${suite}`);
  }

  const rootTsconfig = JSON.parse(readFileSync(join(REPO_ROOT, 'tsconfig.json'), 'utf8')) as {
    include?: string[];
  };
  const rootTypecheckPatterns = rootTsconfig.include ?? [];
  assert.ok(rootTypecheckPatterns.length >= 2, 'root tsconfig include patterns found');
  const rootTypechecked = rootTypecheckPatterns.flatMap((pattern) => globSync(pattern));
  for (const suite of exampleSuites) {
    assert.ok(rootTypechecked.includes(suite), `root typecheck includes ${suite}`);
  }

  for (const pkg of ['protocol', 'pixel'] as const) {
    const pkgDir = join(REPO_ROOT, 'packages', pkg);
    const manifest = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8')) as {
      scripts?: Record<string, string>;
    };
    const script = manifest.scripts?.test ?? '';
    const patterns = [...script.matchAll(/["']([^"']+\.test\.ts)["']/g)].map((match) => match[1]!);
    assert.ok(patterns.length >= 1, `${pkg} test script patterns found`);
    const selected = patterns.flatMap((pattern) => globSync(pattern, { cwd: pkgDir }));
    assert.ok(selected.length > 0, `${pkg} test script selects tests`);
    for (const suite of nestedSuites.filter((entry) => entry.startsWith(`packages/${pkg}/`))) {
      const relativeSuite = `test/v2/${suite.split('/').pop()!}`;
      assert.ok(selected.includes(relativeSuite), `${pkg} test script selects ${relativeSuite}`);
    }
  }
});

test('generated companion readmes describe only shipped v2 commands and eight MCP tools', () => {
  const cliReadmePath = join(REPO_ROOT, 'dist-packages/cli/README.md');
  const mcpReadmePath = join(REPO_ROOT, 'dist-packages/mcp/README.md');
  assert.equal(existsSync(cliReadmePath), true, 'run npm run build:packages before running release tests');
  assert.equal(existsSync(mcpReadmePath), true, 'run npm run build:packages before running release tests');
  const cliReadme = readFileSync(cliReadmePath, 'utf8');
  for (const pattern of [/--craft/, /behavior-tree/i, /pro-vanguard/i, /voxel|bakery/i]) {
    assert.doesNotMatch(cliReadme, pattern, `generated CLI readme retains stale claim ${pattern}`);
  }
  for (const command of ['init', 'validate', 'simulate', 'render', 'build', 'checkpoint', 'undo', 'preview', 'export']) {
    assert.ok(cliReadme.includes(`pxs-gen ${command}`), `generated CLI readme documents pxs-gen ${command}`);
  }
  const generatedCliExamples = cliReadme
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('pxs-gen '));
  assert.deepEqual(generatedCliExamples, [...CANONICAL_CLI_EXAMPLES], 'generated CLI readme emits exactly the canonical shipped commands');
  const rootReadme = readFileSync(join(REPO_ROOT, 'README.md'), 'utf8');
  for (const example of CANONICAL_CLI_EXAMPLES) {
    assert.ok(rootReadme.includes(example), `root README matches generated CLI example: ${example}`);
  }
  for (const pattern of [
    /init[^\n]*--template\s+starter-humanoid/,
    /(?:validate|render|build|checkpoint|undo)[^\n]*--workspace/,
    /\bcheckpoint\b[^\n]*--name\b/,
    /\bundo\b[^\n]*--id\b/,
    /--(?:mode|manifest|expected-revision|scale|part)\b/,
  ]) {
    assert.doesNotMatch(cliReadme, pattern, `generated CLI readme retains stale CLI syntax ${pattern}`);
    assert.doesNotMatch(rootReadme, pattern, `root README retains stale CLI syntax ${pattern}`);
  }
  const previewLine = cliReadme.split('\n').map((line) => line.trim()).find((line) => line.startsWith('pxs-gen preview'));
  assert.ok(previewLine, 'generated CLI readme documents preview');
  const previewTokens = previewLine.split(/\s+/);
  assert.deepEqual(previewTokens.slice(0, 2), ['pxs-gen', 'preview']);
  assert.equal(previewTokens.includes('--dist'), false, 'preview example must use the default installed runtime dist');
  for (const token of previewTokens.slice(2)) {
    assert.match(token, /^(?:--port|\d+)$/, `preview example uses only static server flags: ${token}`);
  }
  assert.equal(existsSync(join(REPO_ROOT, 'dist-packages/cli/dist/viewer/src/server.js')), true);
  assert.equal(existsSync(join(REPO_ROOT, 'dist-packages/cli/dist/viewer/src/static-server.js')), true);
  assert.equal(existsSync(join(REPO_ROOT, 'dist-packages/cli/dist/viewer/assets/index.html')), true);
  assert.equal(existsSync(join(REPO_ROOT, 'dist-packages/cli/dist/viewer/index.html')), true);
  assert.equal(existsSync(join(REPO_ROOT, 'dist-packages/cli/dist/viewer/vendor/runtime/src/index.js')), true);
  const mcpReadme = readFileSync(mcpReadmePath, 'utf8');
  assert.match(mcpReadme, /eight/i);
  for (const tool of ['pxs_init', 'pxs_validate', 'pxs_render', 'pxs_build', 'pxs_checkpoint', 'pxs_undo', 'pxs_preview', 'pxs_export']) {
    assert.ok(mcpReadme.includes(tool), `generated MCP readme documents ${tool}`);
  }
});

test('release verification rejects unmapped browser specifiers and stale staged Viewer bytes', (t: TestContext) => {
  assert.equal(
    existsSync(join(REPO_ROOT, 'dist/protocol/src/index.js')),
    true,
    'run npm run build before running release tests',
  );
  assert.equal(
    existsSync(join(REPO_ROOT, 'dist-packages/cli/dist/viewer/assets/app.js')),
    true,
    'run npm run build:packages before running release tests',
  );
  const stagedRoot = join(REPO_ROOT, 'dist-packages');
  const cases = [
    {
      name: 'unmapped @pxs-gen browser specifier',
      mutate: (stageRoot: string): void => {
        const file = join(stageRoot, 'cli/dist/viewer/assets/app.js');
        writeFileSync(file, `import '@pxs-gen/workspace';\n${readText(file)}`);
      },
      error: /unmapped browser specifier "@pxs-gen\/workspace"/,
    },
    {
      name: 'unmapped pxs-gen browser specifier',
      mutate: (stageRoot: string): void => {
        const file = join(stageRoot, 'cli/dist/viewer/assets/deck.js');
        writeFileSync(file, `import 'pxs-gen/viewer';\n${readText(file)}`);
      },
      error: /unmapped browser specifier "pxs-gen\/viewer"/,
    },
    {
      name: 'staged asset bytes',
      mutate: (stageRoot: string): void => {
        const file = join(stageRoot, 'cli/dist/viewer/assets/app.js');
        writeFileSync(file, `${readText(file)}\n// stale staged asset\n`);
      },
      error: /staged CLI Viewer assets bytes differ for app\.js/,
    },
    {
      name: 'staged vendor bytes',
      mutate: (stageRoot: string): void => {
        const file = join(stageRoot, 'cli/dist/viewer/vendor/protocol/src/index.js');
        writeFileSync(file, `${readText(file)}\n// stale staged vendor\n`);
      },
      error: /staged CLI Viewer vendor bytes differ for protocol\/src\/index\.js/,
    },
  ];

  for (const entry of cases) {
    const tempRoot = mkdtempSync(join(tmpdir(), 'pxs-gen-release-freshness-'));
    t.after(() => rmSync(tempRoot, { recursive: true, force: true }));
    const stageRoot = join(tempRoot, 'dist-packages');
    cpSync(stagedRoot, stageRoot, { recursive: true });
    entry.mutate(stageRoot);
    const verify = spawnSync(process.execPath, ['scripts/verify-release-packages.ts'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      env: { ...process.env, PXS_GEN_PACKAGES_DIR: stageRoot },
    });
    assert.notEqual(verify.status, 0, `${entry.name}: ${verify.stderr || verify.stdout}`);
    assert.match(verify.stderr, entry.error, `${entry.name}: ${verify.stderr}`);
  }
});

test('release verification and package staging reject stale Viewer dist relative to source and core output', (t: TestContext) => {
  assert.equal(
    existsSync(join(REPO_ROOT, 'dist-packages/cli/dist/viewer/assets/app.js')),
    true,
    'run npm run build && npm run build:packages before running release tests',
  );
  const cases = [
    {
      name: 'verify stale Viewer dist asset',
      script: 'verify-release-packages.ts',
      mutate: (root: string): void => {
        const file = join(root, 'packages/viewer/dist/assets/app.js');
        writeFileSync(file, `${readText(file)}\n// stale viewer dist asset\n`);
      },
      error: /Viewer dist assets vs source bytes differ for app\.js/,
    },
    {
      name: 'verify source asset newer than Viewer dist',
      script: 'verify-release-packages.ts',
      mutate: (root: string): void => {
        const file = join(root, 'packages/viewer/assets/app.js');
        writeFileSync(file, `${readText(file)}\n// newer source asset\n`);
      },
      error: /Viewer dist assets vs source bytes differ for app\.js/,
    },
    {
      name: 'verify core output newer than Viewer dist vendor',
      script: 'verify-release-packages.ts',
      mutate: (root: string): void => {
        const file = join(root, 'dist/protocol/src/index.js');
        writeFileSync(file, `${readText(file)}\n// newer core output\n`);
      },
      error: /Viewer dist vendor\/protocol vs core dist bytes differ for src\/index\.js/,
    },
    {
      name: 'build:packages stale Viewer dist asset',
      script: 'build-release-packages.ts',
      mutate: (root: string): void => {
        const file = join(root, 'packages/viewer/dist/assets/app.js');
        writeFileSync(file, `${readText(file)}\n// stale viewer dist asset\n`);
      },
      error: /Viewer dist assets vs source bytes differ for app\.js/,
    },
  ];

  for (const entry of cases) {
    const root = isolatedReleaseRepo(t);
    entry.mutate(root);
    const result = spawnSync(process.execPath, [`scripts/${entry.script}`], {
      cwd: root,
      encoding: 'utf8',
      env: {
        ...process.env,
        ...(entry.script === 'build-release-packages.ts'
          ? { PXS_GEN_PACKAGES_DIR: join(root, 'out', 'dist-packages') }
          : {}),
      },
    });
    assert.notEqual(result.status, 0, `${entry.name}: ${result.stderr || result.stdout}`);
    assert.match(result.stderr, entry.error, `${entry.name}: ${result.stderr}`);
  }
});

test('package staging carries exact companion source descriptions and keywords', (t: TestContext) => {
  const root = isolatedReleaseRepo(t);
  const cliSourcePath = join(root, 'packages/cli/package.json');
  const cliSource = JSON.parse(readText(cliSourcePath)) as { description?: string; keywords?: string[] };
  cliSource.description = 'Source-driven CLI staging description';
  cliSource.keywords = ['source-driven-cli', 'pxs-gen'];
  writeFileSync(cliSourcePath, `${JSON.stringify(cliSource, null, 2)}\n`);
  const outRoot = join(root, 'out', 'dist-packages');
  const build = spawnSync(process.execPath, ['scripts/build-release-packages.ts'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, PXS_GEN_PACKAGES_DIR: outRoot },
  });
  assert.equal(build.status, 0, build.stderr || build.stdout);
  const staged = JSON.parse(readFileSync(join(outRoot, 'cli', 'package.json'), 'utf8')) as {
    description?: string;
    keywords?: string[];
  };
  assert.equal(staged.description, cliSource.description);
  assert.deepEqual(staged.keywords, cliSource.keywords);
});

test('staged CLI and MCP manifests carry exact source descriptions and package-specific keywords', () => {
  for (const companion of ['cli', 'mcp'] as const) {
    const source = JSON.parse(
      readFileSync(join(REPO_ROOT, 'packages', companion, 'package.json'), 'utf8'),
    ) as { description?: string; keywords?: string[] };
    const stagedPath = join(REPO_ROOT, 'dist-packages', companion, 'package.json');
    assert.equal(existsSync(stagedPath), true, 'run npm run build:packages before running release tests');
    const staged = JSON.parse(readFileSync(stagedPath, 'utf8')) as { description?: string; keywords?: string[] };
    assert.equal(staged.description, source.description, `${companion} staged description matches source`);
    assert.deepEqual(staged.keywords, source.keywords, `${companion} staged keywords match source`);
  }
});

test('release verification rejects stale staged package metadata', (t: TestContext) => {
  assert.equal(
    existsSync(join(REPO_ROOT, 'dist-packages/cli/package.json')),
    true,
    'run npm run build:packages before running release tests',
  );
  const tempRoot = mkdtempSync(join(tmpdir(), 'pxs-gen-release-meta-'));
  t.after(() => rmSync(tempRoot, { recursive: true, force: true }));
  const stageRoot = join(tempRoot, 'dist-packages');
  cpSync(join(REPO_ROOT, 'dist-packages'), stageRoot, { recursive: true });
  const manifestPath = join(stageRoot, 'cli/package.json');
  const manifest = JSON.parse(readText(manifestPath)) as { description?: string; keywords?: string[] };
  manifest.description = 'Command-line authoring, preview viewer, and build tool for pxs-gen';
  manifest.keywords = ['pixel-art', 'voxel', 'pxs-gen'];
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  const verify = spawnSync(process.execPath, ['scripts/verify-release-packages.ts'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, PXS_GEN_PACKAGES_DIR: stageRoot },
  });
  assert.notEqual(verify.status, 0, verify.stderr || verify.stdout);
  assert.match(verify.stderr, /staged @pxs-gen\/cli manifest description does not match source/);
});

test('release verification honors PXS_GEN_PACKAGES_DIR staging override', (t: TestContext) => {
  const ready = existsSync(join(REPO_ROOT, 'dist/protocol/src/index.js'));
  assert.equal(ready, true, 'run npm run build before running release tests');
  const tempRoot = mkdtempSync(join(tmpdir(), 'pxs-gen-packages-override-'));
  t.after(() => rmSync(tempRoot, { recursive: true, force: true }));
  const stageRoot = join(tempRoot, 'dist-packages');
  mkdirSync(stageRoot, { recursive: true });
  const env = {
    ...process.env,
    PXS_GEN_PACKAGES_DIR: stageRoot,
    npm_config_cache: process.env.npm_config_cache ?? '/tmp/pxs-npm-cache',
  };

  const build = spawnSync(process.execPath, ['scripts/build-release-packages.ts'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env,
  });
  assert.equal(build.status, 0, build.stderr || build.stdout);

  const verify = spawnSync(process.execPath, ['scripts/verify-release-packages.ts'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env,
  });
  assert.equal(verify.status, 0, verify.stderr || verify.stdout);
  const output = JSON.parse(verify.stdout) as {
    stagingRoot: string;
    packages: Array<{ name: string }>;
  };
  assert.equal(output.stagingRoot, resolve(stageRoot));
  assert.equal(output.packages.length, 3);
});
