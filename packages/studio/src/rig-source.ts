import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RIG_SCHEMA = 'pxs-rig-character/1';
export const RIGS_MANIFEST_SCHEMA = 'pxs-rigs-manifest/1';
export const MAX_RIG_BYTES = 10 * 1024 * 1024;
export const DEFAULT_RIG_ID = 'side_chibi_64_mvp';

const RIG_EXTENSIONS = ['.json', '.rig.json', '.pxsrig'];
const DEFAULT_PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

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

function loadBuiltin(rigId: string, pluginRoot: string): RigLoadResult {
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
