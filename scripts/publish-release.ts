/**
 * Publishes both pxs-gen npm packages in lockstep order (pxs-gen first, then
 * @pxs-gen/cli), supporting OIDC Trusted Publishing
 * in GitHub Actions (--provenance) and initial local bootstrap (--bootstrap).
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CORE_SUBPATHS,
  MIN_OIDC_NPM_VERSION,
  PUBLIC_PACKAGES,
  compareSemver,
  distTagForVersion,
  isValidSemver,
  type PublicPackageMeta,
} from './release-packages.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

interface PublishOptions {
  dryRun: boolean;
  bootstrap: boolean;
  skipChecks: boolean;
  tag?: string;
  only?: Set<string>;
}

function parseArgs(argv: readonly string[]): PublishOptions {
  const opts: PublishOptions = {
    dryRun: false,
    bootstrap: false,
    skipChecks: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--bootstrap') opts.bootstrap = true;
    else if (arg === '--skip-checks') opts.skipChecks = true;
    else if (arg === '--tag') {
      const val = argv[++i];
      if (!val || val.trim().length === 0) throw new Error('--tag requires a value');
      opts.tag = val.trim();
    } else if (arg === '--only') {
      const val = argv[++i];
      const selectors = val ? val.split(',').map((item) => item.trim()).filter(Boolean) : [];
      if (selectors.length === 0) throw new Error('--only requires a comma-separated package list');
      opts.only = new Set(selectors);
    } else {
      throw new Error(`unknown flag "${arg}"`);
    }
  }
  return opts;
}

function assertPreparedArtifacts(version: string, targets: readonly PublicPackageMeta[]): void {
  const coreDist = join(REPO_ROOT, 'dist');
  for (const artifact of ['index.js', 'index.d.ts']) {
    const entry = join(coreDist, artifact);
    if (!existsSync(entry)) {
      throw new Error(`missing built root package artifact ${entry}; run "pnpm run build" first`);
    }
  }
  for (const subpath of CORE_SUBPATHS) {
    for (const suffix of ['index.js', 'index.d.ts']) {
      const entry = join(coreDist, subpath, 'src', suffix);
      if (!existsSync(entry)) {
        throw new Error(`missing built core subpath ${entry}; run "pnpm run build" first`);
      }
    }
  }

  for (const pkg of targets) {
    if (pkg.isRoot) continue;
    const pkgDir = resolve(REPO_ROOT, pkg.dir);
    const manifestPath = join(pkgDir, 'package.json');
    if (!existsSync(manifestPath)) {
      throw new Error(`missing staged manifest ${manifestPath}; run "pnpm run build:packages" first`);
    }
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      name?: string;
      version?: string;
      dependencies?: Record<string, string>;
    };
    if (manifest.name !== pkg.name) {
      throw new Error(`staged manifest ${manifestPath} name=${String(manifest.name)}, expected ${pkg.name}`);
    }
    if (manifest.version !== version) {
      throw new Error(
        `staged manifest ${manifestPath} version=${String(manifest.version)}, expected lockstep version ${version}; run "pnpm run build:packages"`,
      );
    }
    if (manifest.dependencies?.['pxs-gen'] !== version) {
      throw new Error(
        `staged manifest ${manifestPath} pxs-gen dependency=${String(manifest.dependencies?.['pxs-gen'])}, expected ${version}`,
      );
    }
  }
}

function assertOidcNpmVersion(): string {
  const child = spawnSync('npm', ['--version'], { cwd: REPO_ROOT, encoding: 'utf8' });
  if (child.status !== 0) {
    throw new Error(`failed to check npm version: ${child.stderr}`);
  }
  const npmVersion = child.stdout.trim();
  if (compareSemver(npmVersion, MIN_OIDC_NPM_VERSION) < 0) {
    throw new Error(
      `npm ${npmVersion} is too old for Trusted Publishers (OIDC); require >= ${MIN_OIDC_NPM_VERSION}`,
    );
  }
  return npmVersion;
}

function isAlreadyPublished(pkgName: string, version: string): boolean {
  const child = spawnSync('npm', ['view', `${pkgName}@${version}`, 'version'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  return child.status === 0 && child.stdout.trim() === version;
}

const opts = parseArgs(process.argv.slice(2));
const rootManifest = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
  version: string;
  private?: boolean;
};

const version = rootManifest.version;
if (!isValidSemver(version) || version === '0.0.0') {
  throw new Error(`invalid publish version "${version}" in root package.json`);
}
if (rootManifest.private === true) {
  throw new Error('root package.json must not set "private": true for publishing');
}

if (opts.only) {
  const knownSelectors = new Set(PUBLIC_PACKAGES.flatMap((pkg) => [pkg.id, pkg.name]));
  const unknownSelectors = [...opts.only].filter((selector) => !knownSelectors.has(selector));
  if (unknownSelectors.length > 0) {
    throw new Error(`unknown --only package selector(s): ${unknownSelectors.join(', ')}`);
  }
}

const targets = opts.only
  ? PUBLIC_PACKAGES.filter((pkg) => opts.only!.has(pkg.id) || opts.only!.has(pkg.name))
  : PUBLIC_PACKAGES;

if (targets.length === 0) {
  throw new Error('no matching packages selected for publishing');
}

assertPreparedArtifacts(version, targets);

const distTag = opts.tag ?? distTagForVersion(version);
const useProvenance = !opts.bootstrap && (!opts.dryRun || process.env.GITHUB_ACTIONS === 'true');
let npmVersion: string | undefined;
if (useProvenance && !opts.skipChecks) {
  npmVersion = assertOidcNpmVersion();
}

const results: Array<{ name: string; version: string; tag: string; status: 'published' | 'skipped' | 'dry-run' }> = [];

for (const pkg of targets) {
  if (!opts.dryRun && isAlreadyPublished(pkg.name, version)) {
    process.stderr.write(`[skip] ${pkg.name}@${version} is already published on npm\n`);
    results.push({ name: pkg.name, version, tag: distTag, status: 'skipped' });
    continue;
  }

  const pkgDir = resolve(REPO_ROOT, pkg.dir);
  const args = ['publish', '--registry', 'https://registry.npmjs.org', '--access', 'public', '--tag', distTag];
  if (useProvenance) args.push('--provenance');
  if (opts.dryRun) args.push('--dry-run', '--offline');

  process.stderr.write(`[publish] ${pkg.name}@${version} (${args.join(' ')}) in ${pkg.dir}\n`);
  const child = spawnSync('npm', args, {
    cwd: pkgDir,
    encoding: 'utf8',
  });
  if (child.status !== 0) {
    throw new Error(
      `npm publish failed for ${pkg.name}@${version} (exit ${String(child.status)}):\n${child.stderr}\n${child.stdout}`,
    );
  }
  results.push({ name: pkg.name, version, tag: distTag, status: opts.dryRun ? 'dry-run' : 'published' });
}

process.stdout.write(
  `${JSON.stringify({
    ok: true,
    version,
    distTag,
    bootstrap: opts.bootstrap,
    dryRun: opts.dryRun,
    provenance: useProvenance,
    ...(npmVersion ? { npmVersion } : {}),
    results,
  })}\n`,
);
