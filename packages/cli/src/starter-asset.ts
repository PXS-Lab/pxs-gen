import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CliError } from './workspace-commands.ts';

const STARTER_MANIFEST_CANDIDATES = [
  join('rigs', 'rigs-manifest.json'),
  join('packages', 'pipeline', 'rigs', 'rigs-manifest.json'),
  join('viewer', 'assets', 'rigs-manifest.json'),
  join('assets', 'rigs-manifest.json'),
  join('packages', 'viewer', 'assets', 'rigs-manifest.json'),
];

export interface BundledStarterAsset {
  id: string;
  profile: string;
  label: string;
  dataPath: string;
}

function resolveManifestPath(startDir: string): string {
  let dir = startDir;
  for (let depth = 0; depth < 10; depth += 1) {
    for (const relative of STARTER_MANIFEST_CANDIDATES) {
      const candidate = join(dir, relative);
      if (existsSync(candidate)) return candidate;
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new CliError(
    'INPUT_INVALID',
    `bundled rigs manifest not found near ${startDir} (expected rigs/rigs-manifest.json)`,
  );
}

function resolveStarterDataPath(manifestPath: string, data: string): string {
  const manifestDir = dirname(manifestPath);
  const viewerRoot = basename(manifestDir) === 'assets' ? dirname(manifestDir) : manifestDir;
  return resolve(viewerRoot, data);
}

/** Loads the built-in starter catalog from a checkout or staged CLI asset layout. */
export function loadBundledStarterAssets(
  startDir: string = dirname(fileURLToPath(import.meta.url)),
): BundledStarterAsset[] {
  const manifestPath = resolveManifestPath(startDir);
  let text: string;
  try {
    text = readFileSync(manifestPath, 'utf8');
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new CliError('INPUT_INVALID', `cannot read bundled rigs manifest "${manifestPath}": ${reason}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch (error) {
    throw new CliError(
      'INPUT_INVALID',
      `bundled rigs manifest "${manifestPath}" is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new CliError('INPUT_INVALID', `bundled rigs manifest "${manifestPath}" has an invalid shape`);
  }
  const manifest = parsed as Record<string, unknown>;
  if (
    manifest.schemaVersion !== 'pxs-rigs-manifest/1'
    || !Array.isArray(manifest.rigs)
    || manifest.rigs.length === 0
  ) {
    throw new CliError('INPUT_INVALID', `bundled rigs manifest "${manifestPath}" is not a pxs-rigs-manifest/1 document`);
  }
  return manifest.rigs.map((raw, index) => {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new CliError('INPUT_INVALID', `bundled rigs manifest "${manifestPath}" entry ${index} is invalid`);
    }
    const rig = raw as Record<string, unknown>;
    if (
      typeof rig.id !== 'string'
      || rig.id.length === 0
      || typeof rig.profile !== 'string'
      || rig.profile.length === 0
      || typeof rig.label !== 'string'
      || typeof rig.data !== 'string'
      || rig.data.length === 0
    ) {
      throw new CliError('INPUT_INVALID', `bundled rigs manifest "${manifestPath}" entry ${index} is invalid`);
    }
    return {
      id: rig.id,
      profile: rig.profile,
      label: rig.label,
      dataPath: resolveStarterDataPath(manifestPath, rig.data),
    };
  });
}
