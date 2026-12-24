/**
 * Computes and optionally applies the next lockstep release version across
 * root package.json, package-lock.json and the AGY plugin manifest.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  bumpSemver,
  isPrerelease,
  parseSemver,
  type SemverBump,
} from './release-packages.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

interface CliOptions {
  bump: 'auto' | SemverBump;
  explicitVersion?: string;
  preid: string;
  cliffVersion?: string;
  apply: boolean;
  json: boolean;
}

function parseCliArgs(argv: readonly string[]): CliOptions {
  const opts: CliOptions = {
    bump: 'auto',
    preid: 'alpha',
    apply: false,
    json: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--apply') {
      opts.apply = true;
    } else if (arg === '--json') {
      opts.json = true;
    } else if (arg === '--bump') {
      const val = argv[++i];
      if (!val || !['auto', 'patch', 'minor', 'major', 'prerelease'].includes(val)) {
        throw new Error(`invalid --bump "${String(val)}"`);
      }
      opts.bump = val as CliOptions['bump'];
    } else if (arg === '--version') {
      const val = argv[++i];
      if (!val || val.trim().length === 0) throw new Error('--version requires a value');
      opts.explicitVersion = val.trim();
    } else if (arg === '--preid') {
      const val = argv[++i];
      if (!val || val.trim().length === 0) throw new Error('--preid requires a value');
      opts.preid = val.trim();
    } else if (arg === '--cliff-version') {
      const val = argv[++i];
      if (!val || val.trim().length === 0) throw new Error('--cliff-version requires a value');
      opts.cliffVersion = val.trim();
    } else {
      throw new Error(`unknown flag "${arg}"`);
    }
  }
  return opts;
}

export function resolveNextVersion(params: {
  currentVersion: string;
  bump: 'auto' | SemverBump;
  explicitVersion?: string;
  preid?: string;
  cliffVersion?: string;
  existingTags?: readonly string[];
}): string {
  const {
    currentVersion,
    bump,
    explicitVersion,
    preid = 'alpha',
    cliffVersion,
    existingTags = [],
  } = params;

  if (explicitVersion && explicitVersion.trim().length > 0) {
    return parseSemver(explicitVersion).raw;
  }

  const parsedCurrent = parseSemver(currentVersion);
  const stableTarget = `${parsedCurrent.major}.${parsedCurrent.minor}.${parsedCurrent.patch}`;

  if (bump === 'auto') {
    if (isPrerelease(currentVersion) && !existingTags.includes(`v${stableTarget}`)) {
      return stableTarget;
    }
    if (cliffVersion && cliffVersion.trim().length > 0) {
      const parsedCliff = parseSemver(cliffVersion);
      if (parsedCliff.raw !== parsedCurrent.raw) {
        return parsedCliff.raw;
      }
    }
    return bumpSemver(currentVersion, 'patch', preid);
  }

  return bumpSemver(currentVersion, bump, preid);
}

function listReleaseTags(repoRoot: string): string[] {
  const child = spawnSync('git', ['tag', '-l', 'v[0-9]*'], { cwd: repoRoot, encoding: 'utf8' });
  if (child.status !== 0) return [];
  return child.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('release-version.ts')) {
  const opts = parseCliArgs(process.argv.slice(2));
  const pkgPath = join(REPO_ROOT, 'package.json');
  const lockPath = join(REPO_ROOT, 'package-lock.json');
  const pluginPath = join(REPO_ROOT, '.antigravity-plugin/plugin.json');

  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as { version: string; [key: string]: unknown };
  const previousVersion = pkg.version;
  const existingTags = listReleaseTags(REPO_ROOT);

  const nextVersion = resolveNextVersion({
    currentVersion: previousVersion,
    bump: opts.bump,
    explicitVersion: opts.explicitVersion,
    preid: opts.preid,
    cliffVersion: opts.cliffVersion,
    existingTags,
  });

  if (nextVersion === previousVersion) {
    throw new Error(`next version "${nextVersion}" equals current version "${previousVersion}"`);
  }
  if (existingTags.includes(`v${nextVersion}`)) {
    throw new Error(`git tag "v${nextVersion}" already exists`);
  }

  if (opts.apply) {
    const lock = existsSync(lockPath)
      ? (JSON.parse(readFileSync(lockPath, 'utf8')) as {
          version?: string;
          packages?: Record<string, { version?: string; [key: string]: unknown }>;
          [key: string]: unknown;
        })
      : undefined;
    const plugin = existsSync(pluginPath)
      ? (JSON.parse(readFileSync(pluginPath, 'utf8')) as {
          version?: string;
          [key: string]: unknown;
        })
      : undefined;
    pkg.version = nextVersion;
    writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
    if (lock) {
      lock.version = nextVersion;
      if (lock.packages?.['']) {
        lock.packages[''].version = nextVersion;
      }
      writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`);
    }
    if (plugin) {
      plugin.version = nextVersion;
      writeFileSync(pluginPath, `${JSON.stringify(plugin, null, 2)}\n`);
    }
  }

  if (opts.json) {
    process.stdout.write(
      `${JSON.stringify({ previous: previousVersion, version: nextVersion, tag: `v${nextVersion}`, applied: opts.apply })}\n`,
    );
  } else {
    process.stdout.write(`${nextVersion}\n`);
  }
}
