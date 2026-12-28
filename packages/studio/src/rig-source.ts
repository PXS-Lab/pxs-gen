import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  compileModularToRigBundle,
  loadModularAssetDir,
  type CharacterRecipe,
  type ModularAssetDatabase,
} from '@pxs-gen/pipeline';

export const RIG_SCHEMA = 'pxs-rig-character/1';
export const RIGS_MANIFEST_SCHEMA = 'pxs-rigs-manifest/1';
export const VFX_BANK_SCHEMA = 'vfx-bank/1';
export const MODULAR_BUILTIN_PREFIX = 'modular:';
export const MAX_RIG_BYTES = 10 * 1024 * 1024;
export const DEFAULT_RIG_ID = 'side_chibi_64_mvp';

const RIG_EXTENSIONS = ['.json', '.rig.json', '.pxsrig'];
const MODULAR_RECIPE_ID_RE = /^[a-z0-9_-]+$/i;
const DEFAULT_PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

interface CachedModularRig {
  rig: Record<string, unknown>;
  bytes: number;
  label: string;
  profile: string;
  actionCount: number;
}

interface CachedVfxBank {
  vfxBank: Record<string, unknown>;
  assetCount: number;
  bytes: number;
}

const modularRigCache = new Map<string, CachedModularRig>();
const vfxBankCache = new Map<string, CachedVfxBank>();

export type RigSourceErrorCode =
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'OUT_OF_BOUNDS'
  | 'SYMLINK_ESCAPE'
  | 'TOO_LARGE'
  | 'INVALID_JSON'
  | 'INVALID_SCHEMA';

export interface RigSourceRef {
  kind: 'builtin' | 'path';
  id: string;
  path?: string;
  label?: string;
}

export interface RigLoadSuccess {
  ok: true;
  rig: Record<string, unknown>;
  source: RigSourceRef;
  bytes: number;
  schemaVersion: string;
  sha256?: string;
}

export interface RigLoadFailure {
  ok: false;
  code: RigSourceErrorCode;
  message: string;
}

export type RigLoadResult = RigLoadSuccess | RigLoadFailure;

export interface LoadRigInput {
  path?: string;
  rigId?: string;
  workspaceRoot?: string;
  workspaceRoots?: readonly string[];
  pluginRoot?: string;
}

export interface BuiltinModularRigSummary {
  id: string;
  recipeId: string;
  label: string;
  profile: string;
  pipeline: 'modular-64';
  paletteId: string;
  actionCount: number;
}

export interface VfxBankLoadSuccess {
  ok: true;
  vfxBank: Record<string, unknown>;
  assetCount: number;
  bytes: number;
}

export type VfxBankLoadResult = VfxBankLoadSuccess | RigLoadFailure;

interface ManifestEntry {
  id?: unknown;
  label?: unknown;
  data?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function failure(code: RigSourceErrorCode, message: string): RigLoadFailure {
  return { ok: false, code, message };
}

function isWithin(root: string, candidate: string): boolean {
  const rel = relative(root, candidate);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

function hasTraversalSegment(rawPath: string): boolean {
  if (rawPath.includes('\0')) return true;
  const segments = rawPath.split(/[\\/]+/);
  return segments.some((segment) => segment === '..');
}

export interface NormalizedWorkspaceRoot {
  lexicalRoot: string;
  realRoot: string;
  isPrimary: boolean;
}

/** Resolves and deduplicates workspace roots while preserving priority order. */
export function normalizeWorkspaceRoots(
  workspaceRoot?: string,
  workspaceRoots?: readonly string[],
): string[] {
  const raw = workspaceRoots && workspaceRoots.length > 0
    ? workspaceRoots
    : [workspaceRoot ?? process.cwd()];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (typeof entry !== 'string' || entry.trim().length === 0) continue;
    if (/[\u0000-\u001f\u007f]/.test(entry)) continue;
    const lexical = resolve(entry);
    let key = lexical;
    try {
      key = realpathSync(lexical);
    } catch {
      key = lexical;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(lexical);
  }
  return out;
}

/** Resolves existing authorized workspace roots to their lexical and canonical real paths. */
export function resolveExistingWorkspaceRoots(workspaceRoots: readonly string[]): NormalizedWorkspaceRoot[] {
  const out: NormalizedWorkspaceRoot[] = [];
  const seenReal = new Set<string>();
  for (let i = 0; i < workspaceRoots.length; i++) {
    const lexicalRoot = resolve(workspaceRoots[i]!);
    let realRoot: string;
    try {
      realRoot = realpathSync(lexicalRoot);
      if (!statSync(realRoot).isDirectory()) continue;
    } catch {
      continue;
    }
    if (seenReal.has(realRoot)) continue;
    seenReal.add(realRoot);
    out.push({ lexicalRoot, realRoot, isPrimary: out.length === 0 });
  }
  return out;
}

function parseRigFile(absolutePath: string, source: RigSourceRef): RigLoadResult {
  let size: number;
  try {
    const stat = statSync(absolutePath);
    if (!stat.isFile()) return failure('INVALID_INPUT', 'path is not a regular file');
    size = stat.size;
  } catch {
    return failure('NOT_FOUND', 'rig file not found');
  }
  if (size > MAX_RIG_BYTES) {
    return failure('TOO_LARGE', `rig file is ${size} bytes, exceeding the 10 MiB limit`);
  }
  let buffer: Buffer;
  try {
    buffer = readFileSync(absolutePath);
  } catch {
    return failure('NOT_FOUND', 'rig file could not be read');
  }
  if (buffer.byteLength > MAX_RIG_BYTES) {
    return failure('TOO_LARGE', `rig file is ${buffer.byteLength} bytes, exceeding the 10 MiB limit`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(buffer.toString('utf8'));
  } catch {
    return failure('INVALID_JSON', 'rig file is not valid JSON');
  }
  if (!isRecord(parsed) || parsed.schemaVersion !== RIG_SCHEMA) {
    return failure('INVALID_SCHEMA', `rig schemaVersion must be "${RIG_SCHEMA}"`);
  }
  const rigId = typeof parsed.id === 'string' && parsed.id.length > 0 ? parsed.id : source.id;
  const sha256 = source.kind === 'path' ? createHash('sha256').update(buffer).digest('hex') : undefined;
  return {
    ok: true,
    rig: parsed,
    source: { ...source, id: rigId },
    bytes: buffer.byteLength,
    schemaVersion: RIG_SCHEMA,
    ...(sha256 !== undefined ? { sha256 } : {}),
  };
}

/**
 * Resolves `<pluginRoot>/packages/pipeline/modular-assets` with realpath containment.
 * Avoids `resolveBuiltinModularAssetsDir()` which breaks once bundled into `scripts/pxs-mcp-studio.mjs`.
 */
export function resolveModularAssetsRoot(
  pluginRoot: string,
): { ok: true; realRoot: string } | RigLoadFailure {
  const resolvedPluginRoot = resolve(pluginRoot);
  let realPluginRoot: string;
  try {
    realPluginRoot = realpathSync(resolvedPluginRoot);
  } catch {
    return failure('NOT_FOUND', 'plugin root directory does not exist');
  }
  const lexical = join(resolvedPluginRoot, 'packages', 'pipeline', 'modular-assets');
  if (!existsSync(lexical)) {
    return failure('NOT_FOUND', 'built-in modular-assets directory is missing');
  }
  let realTarget: string;
  try {
    realTarget = realpathSync(lexical);
    if (!statSync(realTarget).isDirectory()) {
      return failure('NOT_FOUND', 'built-in modular-assets path is not a directory');
    }
  } catch {
    return failure('NOT_FOUND', 'built-in modular-assets directory is missing');
  }
  if (!isWithin(realPluginRoot, realTarget)) {
    return failure('SYMLINK_ESCAPE', 'built-in modular-assets directory escapes the plugin root');
  }
  return { ok: true, realRoot: realTarget };
}

function getOwnRecipe(db: ModularAssetDatabase, recipeId: string): CharacterRecipe | undefined {
  return Object.prototype.hasOwnProperty.call(db.recipes, recipeId) ? db.recipes[recipeId] : undefined;
}

function compileAndCacheModularRig(
  realModularRoot: string,
  recipe: CharacterRecipe,
  db: ModularAssetDatabase,
): { ok: true; entry: CachedModularRig } | RigLoadFailure {
  const rigId = `${MODULAR_BUILTIN_PREFIX}${recipe.id}`;
  const cacheKey = `${realModularRoot}:${recipe.id}`;
  const cached = modularRigCache.get(cacheKey);
  if (cached) return { ok: true, entry: cached };

  let compiled: unknown;
  try {
    compiled = compileModularToRigBundle(recipe, db, { id: rigId });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return failure('INVALID_SCHEMA', `failed to compile modular rig "${recipe.id}": ${message}`);
  }
  let serialized: string;
  try {
    serialized = JSON.stringify(compiled);
  } catch {
    return failure('INVALID_JSON', `failed to serialize modular rig "${recipe.id}"`);
  }
  const bytes = Buffer.byteLength(serialized, 'utf8');
  if (bytes > MAX_RIG_BYTES) {
    return failure('TOO_LARGE', `compiled modular rig "${recipe.id}" is ${bytes} bytes, exceeding the 10 MiB limit`);
  }
  const plainRig = JSON.parse(serialized) as Record<string, unknown>;
  const label = `${recipe.name} (Modular 64)`;
  const profile = typeof plainRig.profile === 'string' && plainRig.profile.length > 0 ? plainRig.profile : 'side_chibi_64';
  const actionCount = isRecord(plainRig.actions) ? Object.keys(plainRig.actions).length : 0;
  const entry: CachedModularRig = { rig: plainRig, bytes, label, profile, actionCount };
  modularRigCache.set(cacheKey, entry);
  return { ok: true, entry };
}

/** Lists built-in modular 64x64 character recipes from `<pluginRoot>/packages/pipeline/modular-assets`. */
export function listBuiltinModularRigs(pluginRoot: string): BuiltinModularRigSummary[] {
  const rootResult = resolveModularAssetsRoot(pluginRoot);
  if (!rootResult.ok) return [];
  let db: ModularAssetDatabase;
  try {
    db = loadModularAssetDir(rootResult.realRoot);
  } catch {
    return [];
  }
  const recipes = Object.values(db.recipes)
    .filter((recipe): recipe is CharacterRecipe => isRecord(recipe) && typeof recipe.id === 'string' && MODULAR_RECIPE_ID_RE.test(recipe.id))
    .sort((a, b) => a.id.localeCompare(b.id));
  const out: BuiltinModularRigSummary[] = [];
  for (const recipe of recipes) {
    const compiled = compileAndCacheModularRig(rootResult.realRoot, recipe, db);
    if (!compiled.ok) continue;
    out.push({
      id: `${MODULAR_BUILTIN_PREFIX}${recipe.id}`,
      recipeId: recipe.id,
      label: compiled.entry.label,
      profile: compiled.entry.profile,
      pipeline: 'modular-64',
      paletteId: typeof recipe.paletteId === 'string' ? recipe.paletteId : '',
      actionCount: compiled.entry.actionCount,
    });
  }
  return out;
}

/** Loads and caches the bundled `vfx-bank/1` JSON from `<pluginRoot>/packages/pipeline/vfx/vfx-bank.json`. */
export function loadBuiltinVfxBank(pluginRoot: string): VfxBankLoadResult {
  const resolvedPluginRoot = resolve(pluginRoot);
  let realPluginRoot: string;
  try {
    realPluginRoot = realpathSync(resolvedPluginRoot);
  } catch {
    return failure('NOT_FOUND', 'plugin root directory does not exist');
  }
  const lexical = join(resolvedPluginRoot, 'packages', 'pipeline', 'vfx', 'vfx-bank.json');
  if (!existsSync(lexical)) {
    return failure('NOT_FOUND', 'built-in vfx-bank.json is missing');
  }
  let realVfxPath: string;
  try {
    realVfxPath = realpathSync(lexical);
  } catch {
    return failure('NOT_FOUND', 'built-in vfx-bank.json is missing');
  }
  if (!isWithin(realPluginRoot, realVfxPath)) {
    return failure('SYMLINK_ESCAPE', 'built-in vfx-bank.json escapes the plugin root');
  }
  const cached = vfxBankCache.get(realVfxPath);
  if (cached) {
    return {
      ok: true,
      vfxBank: cached.vfxBank,
      assetCount: cached.assetCount,
      bytes: cached.bytes,
    };
  }
  let size: number;
  try {
    const stat = statSync(realVfxPath);
    if (!stat.isFile()) return failure('INVALID_INPUT', 'vfx-bank.json is not a regular file');
    size = stat.size;
  } catch {
    return failure('NOT_FOUND', 'built-in vfx-bank.json is missing');
  }
  if (size > MAX_RIG_BYTES) {
    return failure('TOO_LARGE', `vfx-bank.json is ${size} bytes, exceeding the 10 MiB limit`);
  }
  let buffer: Buffer;
  try {
    buffer = readFileSync(realVfxPath);
  } catch {
    return failure('NOT_FOUND', 'built-in vfx-bank.json could not be read');
  }
  if (buffer.byteLength > MAX_RIG_BYTES) {
    return failure('TOO_LARGE', `vfx-bank.json is ${buffer.byteLength} bytes, exceeding the 10 MiB limit`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(buffer.toString('utf8'));
  } catch {
    return failure('INVALID_JSON', 'built-in vfx-bank.json is not valid JSON');
  }
  if (!isRecord(parsed) || parsed.schemaVersion !== VFX_BANK_SCHEMA || !isRecord(parsed.assets)) {
    return failure('INVALID_SCHEMA', `built-in vfx-bank.json must use "${VFX_BANK_SCHEMA}" with an assets object`);
  }
  const assetCount = Object.keys(parsed.assets).length;
  const entry: CachedVfxBank = { vfxBank: parsed, assetCount, bytes: buffer.byteLength };
  vfxBankCache.set(realVfxPath, entry);
  return {
    ok: true,
    vfxBank: parsed,
    assetCount,
    bytes: buffer.byteLength,
  };
}

function loadBuiltinModular(rigId: string, pluginRoot: string): RigLoadResult {
  const recipeId = rigId.slice(MODULAR_BUILTIN_PREFIX.length);
  if (!MODULAR_RECIPE_ID_RE.test(recipeId)) {
    return failure('INVALID_INPUT', `invalid modular built-in rigId "${rigId}"`);
  }
  const rootResult = resolveModularAssetsRoot(pluginRoot);
  if (!rootResult.ok) return rootResult;

  const cacheKey = `${rootResult.realRoot}:${recipeId}`;
  const cached = modularRigCache.get(cacheKey);
  if (cached) {
    return {
      ok: true,
      rig: cached.rig,
      source: { kind: 'builtin', id: rigId, label: cached.label },
      bytes: cached.bytes,
      schemaVersion: RIG_SCHEMA,
    };
  }

  let db: ModularAssetDatabase;
  try {
    db = loadModularAssetDir(rootResult.realRoot);
  } catch {
    return failure('INVALID_JSON', 'built-in modular assets could not be loaded');
  }
  const recipe = getOwnRecipe(db, recipeId);
  if (!recipe) {
    return failure('NOT_FOUND', `unknown modular built-in rigId "${rigId}"`);
  }
  const compiled = compileAndCacheModularRig(rootResult.realRoot, recipe, db);
  if (!compiled.ok) return compiled;
  return {
    ok: true,
    rig: compiled.entry.rig,
    source: { kind: 'builtin', id: rigId, label: compiled.entry.label },
    bytes: compiled.entry.bytes,
    schemaVersion: RIG_SCHEMA,
  };
}

function loadBuiltin(rigId: string, pluginRoot: string): RigLoadResult {
  if (rigId.startsWith(MODULAR_BUILTIN_PREFIX)) {
    return loadBuiltinModular(rigId, pluginRoot);
  }
  const rigsRoot = join(pluginRoot, 'packages', 'pipeline', 'rigs');
  const manifestPath = join(rigsRoot, 'rigs-manifest.json');
  if (!existsSync(manifestPath)) {
    return failure('NOT_FOUND', 'built-in rigs manifest is missing');
  }
  let manifest: unknown;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  } catch {
    return failure('INVALID_JSON', 'built-in rigs manifest is not valid JSON');
  }
  if (!isRecord(manifest) || manifest.schemaVersion !== RIGS_MANIFEST_SCHEMA || !Array.isArray(manifest.rigs)) {
    return failure('INVALID_SCHEMA', `built-in rigs manifest must use "${RIGS_MANIFEST_SCHEMA}"`);
  }
  const entries = manifest.rigs.filter(isRecord) as ManifestEntry[];
  const entry = entries.find((candidate) => candidate.id === rigId);
  if (!entry || typeof entry.data !== 'string') {
    return failure('NOT_FOUND', `unknown built-in rigId "${rigId}"`);
  }
  let realRigsRoot: string;
  try {
    realRigsRoot = realpathSync(rigsRoot);
  } catch {
    return failure('NOT_FOUND', 'built-in rigs directory is missing');
  }
  const lexical = resolve(realRigsRoot, entry.data);
  if (!isWithin(realRigsRoot, lexical)) {
    return failure('OUT_OF_BOUNDS', 'built-in rig manifest entry escapes the rigs directory');
  }
  if (!existsSync(lexical)) {
    return failure('NOT_FOUND', `built-in rig data for "${rigId}" is missing`);
  }
  const realTarget = realpathSync(lexical);
  if (!isWithin(realRigsRoot, realTarget)) {
    return failure('SYMLINK_ESCAPE', 'built-in rig data escapes the rigs directory');
  }
  const label = typeof entry.label === 'string' ? entry.label : rigId;
  return parseRigFile(realTarget, { kind: 'builtin', id: rigId, label });
}

function loadWorkspacePath(rawPath: string, workspaceRoots: readonly string[]): RigLoadResult {
  if (/[\u0000-\u001f\u007f]/.test(rawPath)) {
    return failure('INVALID_INPUT', 'path must not contain control characters');
  }
  if (hasTraversalSegment(rawPath)) {
    return failure('OUT_OF_BOUNDS', 'path traversal is not allowed');
  }
  const lower = rawPath.toLowerCase();
  if (!RIG_EXTENSIONS.some((extension) => lower.endsWith(extension))) {
    return failure('INVALID_INPUT', 'rig path must end with .json, .rig.json, or .pxsrig');
  }
  const roots = resolveExistingWorkspaceRoots(workspaceRoots);
  if (roots.length === 0) {
    return failure('NOT_FOUND', 'workspace root does not exist');
  }
  if (isAbsolute(rawPath)) {
    const candidate = resolve(rawPath);
    if (!existsSync(candidate)) {
      return failure('NOT_FOUND', 'rig file not found');
    }
    let realTarget: string;
    try {
      realTarget = realpathSync(candidate);
    } catch {
      return failure('NOT_FOUND', 'rig file not found');
    }
    if (!roots.some((root) => isWithin(root.realRoot, realTarget))) {
      const lexicalInside = roots.some((root) => isWithin(root.realRoot, candidate) || isWithin(root.lexicalRoot, candidate));
      return failure(
        lexicalInside ? 'SYMLINK_ESCAPE' : 'OUT_OF_BOUNDS',
        lexicalInside ? 'rig path symlink escapes the workspace root' : 'rig path escapes the workspace root',
      );
    }
    return parseRigFile(realTarget, { kind: 'path', id: rawPath, path: rawPath });
  }
  for (const root of roots) {
    const candidate = resolve(root.lexicalRoot, rawPath);
    if (!existsSync(candidate)) continue;
    let realTarget: string;
    try {
      realTarget = realpathSync(candidate);
    } catch {
      continue;
    }
    if (!isWithin(root.realRoot, realTarget)) {
      return failure('SYMLINK_ESCAPE', 'rig path symlink escapes the workspace root');
    }
    return parseRigFile(realTarget, { kind: 'path', id: rawPath, path: rawPath });
  }
  return failure('NOT_FOUND', 'rig file not found');
}

export const BUILTIN_RIG_REF_PREFIX = 'builtin:';

/** Parses a `builtin:<id>` reference; returns null when the value is not a well-formed builtin ref. */
export function parseBuiltinRigRef(value: unknown): string | null {
  if (typeof value !== 'string' || !value.startsWith(BUILTIN_RIG_REF_PREFIX)) return null;
  const id = value.slice(BUILTIN_RIG_REF_PREFIX.length).trim();
  if (!id || /[\\/]/.test(id) || /[\u0000-\u001f\u007f]/.test(id)) return null;
  return id;
}

export function loadRigSource(input: LoadRigInput = {}): RigLoadResult {
  const { path: rawPath, rigId: rawRigId } = input;
  if (rawPath !== undefined && typeof rawPath !== 'string') {
    return failure('INVALID_INPUT', 'path must be a string');
  }
  if (rawRigId !== undefined && typeof rawRigId !== 'string') {
    return failure('INVALID_INPUT', 'rigId must be a string');
  }
  const hasPath = rawPath !== undefined;
  const hasRigId = rawRigId !== undefined;
  if (hasPath && rawPath.trim().length === 0) {
    return failure('INVALID_INPUT', 'path must not be empty');
  }
  if (hasRigId && rawRigId.trim().length === 0) {
    return failure('INVALID_INPUT', 'rigId must not be empty');
  }
  if (hasPath && hasRigId) {
    return failure('INVALID_INPUT', 'provide either path or rigId, not both');
  }
  const pluginRoot = input.pluginRoot ? resolve(input.pluginRoot) : DEFAULT_PLUGIN_ROOT;
  if ((hasPath && rawPath.startsWith(BUILTIN_RIG_REF_PREFIX)) || (hasRigId && rawRigId.startsWith(BUILTIN_RIG_REF_PREFIX))) {
    const builtinId = parseBuiltinRigRef(hasPath ? rawPath : rawRigId);
    if (!builtinId) return failure('INVALID_INPUT', 'built-in rig reference must be builtin:<id> without path separators');
    return loadBuiltin(builtinId, pluginRoot);
  }
  if (hasPath) {
    const workspaceRoots = normalizeWorkspaceRoots(input.workspaceRoot, input.workspaceRoots);
    return loadWorkspacePath(rawPath, workspaceRoots);
  }
  return loadBuiltin(hasRigId ? rawRigId : DEFAULT_RIG_ID, pluginRoot);
}

export function validateRigSourcePath(
  rawPath: string,
  workspaceRoot: string,
  workspaceRoots?: readonly string[],
): RigLoadFailure | null {
  if (/[\u0000-\u001f\u007f]/.test(rawPath)) {
    return failure('INVALID_INPUT', 'path must not contain control characters');
  }
  if (hasTraversalSegment(rawPath)) {
    return failure('OUT_OF_BOUNDS', 'path traversal is not allowed');
  }
  const normalized = normalizeWorkspaceRoots(workspaceRoot, workspaceRoots);
  const roots = resolveExistingWorkspaceRoots(normalized);
  if (roots.length === 0) {
    throw new Error('workspace root does not exist');
  }
  if (isAbsolute(rawPath)) {
    const candidate = resolve(rawPath);
    let realTarget: string | null = null;
    try {
      realTarget = realpathSync(candidate);
    } catch {
      realTarget = null;
    }
    const lexicalInside = roots.some((root) => isWithin(root.realRoot, candidate) || isWithin(root.lexicalRoot, candidate));
    if (realTarget === null) {
      if (!lexicalInside) return failure('OUT_OF_BOUNDS', 'path escapes the workspace root');
      return null;
    }
    if (!roots.some((root) => isWithin(root.realRoot, realTarget))) {
      return failure(
        lexicalInside ? 'SYMLINK_ESCAPE' : 'OUT_OF_BOUNDS',
        lexicalInside ? 'path symlink escapes the workspace root' : 'path escapes the workspace root',
      );
    }
    return null;
  }
  for (const root of roots) {
    const candidate = resolve(root.lexicalRoot, rawPath);
    let realTarget: string;
    try {
      realTarget = realpathSync(candidate);
    } catch {
      continue;
    }
    if (!isWithin(root.realRoot, realTarget)) {
      return failure('SYMLINK_ESCAPE', 'path symlink escapes the workspace root');
    }
    return null;
  }
  return null;
}
