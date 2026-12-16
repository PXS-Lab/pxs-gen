/**
 * Single source of truth for publishable npm packages, internal workspace modules,
 * repository metadata, and semver helpers used by release build/version/publish scripts.
 */

export const REPO_URL = 'git+https://github.com/PXS-Lab/pxs-gen.git';
export const REPO_HOMEPAGE = 'https://github.com/PXS-Lab/pxs-gen#readme';
export const REPO_BUGS = 'https://github.com/PXS-Lab/pxs-gen/issues';
export const MIN_OIDC_NPM_VERSION = '11.5.1';

export type PublicPackageId = 'pxs-gen' | 'cli' | 'mcp' | 'voxel' | 'render-pixi' | 'matter';
export type CompanionPackageId = Exclude<PublicPackageId, 'pxs-gen'>;

export interface PublicPackageMeta {
  readonly id: PublicPackageId;
  readonly name: string;
  /** Relative path from repository root to the directory passed to `npm pack` / `npm publish`. */
  readonly dir: string;
  readonly repositoryDirectory?: string;
  readonly description: string;
  readonly isRoot: boolean;
}

/** Ordered for lockstep publishing: core umbrella `pxs-gen` must land before companions. */
export const PUBLIC_PACKAGES: readonly PublicPackageMeta[] = [
  {
    id: 'pxs-gen',
    name: 'pxs-gen',
    dir: '.',
    description: 'Concept-first character protocol, pixel compiler, deterministic behavior-tree runtime, and Canvas 2D renderer',
    isRoot: true,
  },
  {
    id: 'cli',
    name: '@pxs-gen/cli',
    dir: 'dist-packages/cli',
    repositoryDirectory: 'packages/cli',
    description: 'Command-line authoring, concept import, craft audit, preview viewer, and build tool for pxs-gen',
    isRoot: false,
  },
  {
    id: 'mcp',
    name: '@pxs-gen/mcp',
    dir: 'dist-packages/mcp',
    repositoryDirectory: 'packages/mcp',
    description: 'Model Context Protocol (MCP) stdio server exposing 18 character authoring and verification tools',
    isRoot: false,
  },
  {
    id: 'voxel',
    name: '@pxs-gen/voxel',
    dir: 'dist-packages/voxel',
    repositoryDirectory: 'packages/voxel',
    description: 'MagicaVoxel .vox importer and Three.js voxel scene adapter for pxs-gen characters',
    isRoot: false,
  },
  {
    id: 'render-pixi',
    name: '@pxs-gen/render-pixi',
    dir: 'dist-packages/render-pixi',
    repositoryDirectory: 'packages/render-pixi',
    description: 'PixiJS v8 character renderer adapter for pxs-gen',
    isRoot: false,
  },
  {
    id: 'matter',
    name: '@pxs-gen/matter',
    dir: 'dist-packages/matter',
    repositoryDirectory: 'packages/matter',
    description: 'Optional pxs.matter extension validator and deterministic runtime plugin for pxs-gen',
    isRoot: false,
  },
] as const;

export const INTERNAL_PACKAGES: readonly string[] = [
  'protocol',
  'pixel',
  'runtime',
  'render-canvas2d',
  'craft',
  'bakery',
  'workspace',
  'viewer',
  'voxel-fixture',
] as const;

export interface ParsedSemver {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
  readonly prerelease: readonly (string | number)[];
  readonly raw: string;
}

const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

export function parseSemver(version: string): ParsedSemver {
  const clean = version.trim().replace(/^v/, '');
  const match = SEMVER_RE.exec(clean);
  if (!match) {
    throw new Error(`invalid semver "${version}"`);
  }
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  const prerelease = match[4]
    ? match[4].split('.').map((part) => (/^\d+$/.test(part) ? Number(part) : part))
    : [];
  return { major, minor, patch, prerelease, raw: clean };
}

export function isValidSemver(version: string): boolean {
  try {
    parseSemver(version);
    return true;
  } catch {
    return false;
  }
}

export function isPrerelease(version: string): boolean {
  return parseSemver(version).prerelease.length > 0;
}

export function distTagForVersion(version: string): 'latest' | 'next' {
  return isPrerelease(version) ? 'next' : 'latest';
}

export type SemverBump = 'patch' | 'minor' | 'major' | 'prerelease';

export function bumpSemver(current: string, bump: SemverBump, preid = 'alpha'): string {
  const parsed = parseSemver(current);
  const { major, minor, patch, prerelease } = parsed;
  if (bump === 'major') {
    if (prerelease.length > 0 && minor === 0 && patch === 0) return `${major}.0.0`;
    return `${major + 1}.0.0`;
  }
  if (bump === 'minor') {
    if (prerelease.length > 0 && patch === 0) return `${major}.${minor}.0`;
    return `${major}.${minor + 1}.0`;
  }
  if (bump === 'patch') {
    if (prerelease.length > 0) return `${major}.${minor}.${patch}`;
    return `${major}.${minor}.${patch + 1}`;
  }
  // prerelease
  if (!/^[0-9A-Za-z-]+$/.test(preid)) {
    throw new Error(`invalid prerelease identifier "${preid}"`);
  }
  if (prerelease.length === 0) {
    return `${major}.${minor}.${patch + 1}-${preid}.0`;
  }
  if (prerelease[0] === preid && prerelease.length === 2 && typeof prerelease[1] === 'number') {
    return `${major}.${minor}.${patch}-${preid}.${prerelease[1] + 1}`;
  }
  const last = prerelease[prerelease.length - 1];
  if (prerelease[0] === preid && typeof last === 'number') {
    const next = [...prerelease.slice(0, -1), last + 1];
    return `${major}.${minor}.${patch}-${next.join('.')}`;
  }
  return `${major}.${minor}.${patch}-${preid}.0`;
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (pa.major !== pb.major) return pa.major - pb.major;
  if (pa.minor !== pb.minor) return pa.minor - pb.minor;
  if (pa.patch !== pb.patch) return pa.patch - pb.patch;
  if (pa.prerelease.length === 0 && pb.prerelease.length === 0) return 0;
  if (pa.prerelease.length === 0) return 1;
  if (pb.prerelease.length === 0) return -1;
  const len = Math.max(pa.prerelease.length, pb.prerelease.length);
  for (let i = 0; i < len; i += 1) {
    const va = pa.prerelease[i];
    const vb = pb.prerelease[i];
    if (va === undefined) return -1;
    if (vb === undefined) return 1;
    if (va === vb) continue;
    if (typeof va === 'number' && typeof vb === 'number') return va - vb;
    if (typeof va === 'number') return -1;
    if (typeof vb === 'number') return 1;
    return va < vb ? -1 : 1;
  }
  return 0;
}
