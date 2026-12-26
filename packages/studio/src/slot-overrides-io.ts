import { createHash, randomBytes } from 'node:crypto';
import {
  closeSync,
  constants as fsConstants,
  fstatSync,
  fsyncSync,
  lstatSync,
  openSync,
  readFileSync,
  realpathSync,
  renameSync,
  unlinkSync,
  writeSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import {
  emptySlotOverrides,
  validateSlotOverrides,
  type SlotOverrides,
  type SlotValidationOptions,
} from '@pxs-gen/pipeline';

import { MAX_RIG_BYTES, RIG_SCHEMA, resolveExistingWorkspaceRoots } from './rig-source.ts';

export const SLOTS_STORE_SCHEMA = 'pxs-slot-overrides-store/1' as const;
export const MAX_SINGLE_SLOTS_BYTES = 64 * 1024;
export const MAX_SLOTS_STORE_BYTES = 1024 * 1024;

const RIG_EXTENSIONS = ['.json', '.rig.json', '.pxsrig'];
const RIG_ID_RE = /^[a-z0-9_]{1,64}$/;
const SHA256_HEX_RE = /^[0-9a-f]{64}$/i;
const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export type OverridesIoErrorCode =
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'OUT_OF_BOUNDS'
  | 'SYMLINK_ESCAPE'
  | 'TOO_LARGE'
  | 'INVALID_JSON'
  | 'INVALID_SCHEMA'
  | 'SLOTS_INVALID'
  | 'CONFLICT'
  | 'WRITE_FAILED';

export interface SafeTargetSuccess {
  ok: true;
  workspaceRoot: string;
  relPath: string;
  parentReal: string;
  targetPath: string;
}

export interface OverridesIoFailure {
  ok: false;
  code: OverridesIoErrorCode;
  message: string;
  currentSha256?: string;
}

export type SafeTargetResult = SafeTargetSuccess | OverridesIoFailure;

export interface WriteRigSlotOverridesOptions {
  workspaceRoot: string;
  workspaceRoots?: readonly string[];
  path: string;
  overrides: unknown;
  expectedSha256?: string;
}

export interface WriteSlotsFileOverridesOptions {
  workspaceRoot: string;
  workspaceRoots?: readonly string[];
  path: string;
  rigId?: string;
  overrides: unknown;
  expectedSha256?: string;
}

export interface WriteOverridesSuccess {
  ok: true;
  target: 'rig' | 'slots_file';
  path: string;
  rigId?: string;
  sha256: string;
  bytes: number;
  slotOverrides: SlotOverrides;
}

export type WriteOverridesResult = WriteOverridesSuccess | OverridesIoFailure;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(code: OverridesIoErrorCode, message: string, currentSha256?: string): OverridesIoFailure {
  return {
    ok: false,
    code,
    message,
    ...(currentSha256 !== undefined ? { currentSha256 } : {}),
  };
}

function isWithin(root: string, candidate: string): boolean {
  const rel = relative(root, candidate);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

function isErrno(error: unknown, code: string): boolean {
  return error instanceof Error && 'code' in error && error.code === code;
}

function makeCodedError(code: OverridesIoErrorCode, message: string): Error & { code: OverridesIoErrorCode } {
  return Object.assign(new Error(message), { code });
}

export function sha256Hex(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex');
}

export function isValidRigId(rigId: string): boolean {
  return RIG_ID_RE.test(rigId)
    && !RESERVED_KEYS.has(rigId)
    && !Object.hasOwn(Object.prototype, rigId);
}

/**
 * Resolves a workspace-relative target strictly inside `workspaceRoot`.
 * Rejects empty/control-char/NUL/absolute paths, `..` traversal, symlinks on
 * ancestor segments or the target itself, and post-realpath escapes.
 */
export function resolveWorkspaceSafeTarget(workspaceRoot: string, relPath: string): SafeTargetResult {
  if (typeof relPath !== 'string' || relPath.trim().length === 0) {
    return fail('INVALID_INPUT', 'path must be a non-empty string');
  }
  if (/[\u0000-\u001f\u007f]/.test(relPath)) {
    return fail('INVALID_INPUT', 'path must not contain control characters or NUL bytes');
  }
  if (isAbsolute(relPath) || relPath.startsWith('/') || relPath.startsWith('\\') || /^[a-zA-Z]:[\\/]/.test(relPath)) {
    return fail('OUT_OF_BOUNDS', 'absolute paths are not allowed');
  }
  const segments = relPath.split(/[\\/]+/).filter((segment) => segment.length > 0 && segment !== '.');
  if (segments.length === 0) {
    return fail('INVALID_INPUT', 'path must name a file inside the workspace');
  }
  if (segments.some((segment) => segment === '..')) {
    return fail('OUT_OF_BOUNDS', 'path traversal is not allowed');
  }

  let realWorkspaceRoot: string;
  try {
    realWorkspaceRoot = realpathSync(workspaceRoot);
  } catch {
    return fail('NOT_FOUND', 'workspace root does not exist');
  }

  // Walk every ancestor segment to block symlinks and post-realpath escapes before touching the target.
  let current = realWorkspaceRoot;
  for (let i = 0; i < segments.length - 1; i++) {
    const next = join(current, segments[i]!);
    let stat;
    try {
      stat = lstatSync(next);
    } catch (error) {
      if (isErrno(error, 'ENOENT')) {
        return fail('NOT_FOUND', `parent directory does not exist: ${segments.slice(0, i + 1).join('/')}`);
      }
      return fail('INVALID_INPUT', `cannot access parent directory: ${segments.slice(0, i + 1).join('/')}`);
    }
    if (stat.isSymbolicLink()) {
      return fail('SYMLINK_ESCAPE', 'symlink ancestor segments are not allowed');
    }
    if (!stat.isDirectory()) {
      return fail('INVALID_INPUT', 'parent path segment is not a directory');
    }
    let nextReal: string;
    try {
      nextReal = realpathSync(next);
    } catch {
      return fail('NOT_FOUND', 'parent directory is not accessible');
    }
    if (!isWithin(realWorkspaceRoot, nextReal) || nextReal !== next) {
      return fail('SYMLINK_ESCAPE', 'parent directory resolves outside the workspace root');
    }
    current = nextReal;
  }

  const fileName = segments[segments.length - 1]!;
  if (fileName === '.' || fileName === '..') {
    return fail('INVALID_INPUT', 'path must name a regular file');
  }
  const targetPath = join(current, fileName);
  if (!isWithin(realWorkspaceRoot, targetPath)) {
    return fail('OUT_OF_BOUNDS', 'target path escapes the workspace root');
  }

  try {
    const stat = lstatSync(targetPath);
    if (stat.isSymbolicLink()) {
      return fail('SYMLINK_ESCAPE', 'target path must not be a symbolic link');
    }
    if (!stat.isFile()) {
      return fail('INVALID_INPUT', 'target path must be a regular file');
    }
    const realTarget = realpathSync(targetPath);
    if (!isWithin(realWorkspaceRoot, realTarget) || realTarget !== targetPath) {
      return fail('SYMLINK_ESCAPE', 'target path resolves outside the workspace root');
    }
  } catch (error) {
    if (!isErrno(error, 'ENOENT')) {
      return fail('INVALID_INPUT', 'cannot inspect target path');
    }
  }

  return {
    ok: true,
    workspaceRoot: realWorkspaceRoot,
    relPath: segments.join('/'),
    parentReal: current,
    targetPath,
  };
}

/**
 * Resolves a target inside one of the authorized `workspaceRoots`.
 * Relative paths are searched in root order (returning SYMLINK_ESCAPE immediately
 * if an earlier root contains an escaping symlink). Absolute paths are accepted
 * only when strictly contained within an authorized root (with full ancestor/target
 * symlink refusal).
 */
export function resolveWorkspaceSafeTargetInRoots(
  workspaceRoots: readonly string[],
  rawPath: string,
): SafeTargetResult {
  if (typeof rawPath !== 'string' || rawPath.trim().length === 0) {
    return fail('INVALID_INPUT', 'path must be a non-empty string');
  }
  if (/[\u0000-\u001f\u007f]/.test(rawPath)) {
    return fail('INVALID_INPUT', 'path must not contain control characters or NUL bytes');
  }
  if (/^[a-zA-Z]:[\\/]/.test(rawPath) && !isAbsolute(rawPath)) {
    return fail('OUT_OF_BOUNDS', 'absolute paths are not allowed');
  }
  const hasTraversal = rawPath.split(/[\\/]+/).some((segment) => segment === '..');
  if (hasTraversal) {
    return fail('OUT_OF_BOUNDS', 'path traversal is not allowed');
  }
  const roots = resolveExistingWorkspaceRoots(workspaceRoots);
  if (roots.length === 0) {
    return fail('NOT_FOUND', 'workspace root does not exist');
  }
  if (isAbsolute(rawPath) || rawPath.startsWith('/') || rawPath.startsWith('\\')) {
    const candidate = resolve(rawPath);
    for (const root of roots) {
      const base = isWithin(root.realRoot, candidate)
        ? root.realRoot
        : (isWithin(root.lexicalRoot, candidate) ? root.lexicalRoot : null);
      if (base === null) continue;
      const rel = relative(base, candidate);
      return resolveWorkspaceSafeTarget(root.realRoot, rel);
    }
    return fail('OUT_OF_BOUNDS', 'absolute path escapes authorized workspace roots');
  }
  let firstOk: SafeTargetSuccess | null = null;
  let firstFailure: OverridesIoFailure | null = null;
  for (const root of roots) {
    const resolved = resolveWorkspaceSafeTarget(root.realRoot, rawPath);
    if (!resolved.ok) {
      if (resolved.code === 'SYMLINK_ESCAPE') return resolved;
      if (firstFailure === null) firstFailure = resolved;
      continue;
    }
    try {
      lstatSync(resolved.targetPath);
      return resolved;
    } catch (error) {
      if (isErrno(error, 'ENOENT')) {
        if (firstOk === null) firstOk = resolved;
        continue;
      }
      return fail('INVALID_INPUT', 'cannot inspect target path');
    }
  }
  return firstOk ?? firstFailure ?? fail('NOT_FOUND', 'target path could not be resolved');
}

function hasRigExtension(relPath: string): boolean {
  const lower = relPath.toLowerCase();
  return RIG_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function formatResultPath(
  resolved: SafeTargetSuccess,
  workspaceRoots?: readonly string[],
): string {
  if (!workspaceRoots || workspaceRoots.length === 0) return resolved.relPath;
  const primary = resolveExistingWorkspaceRoots(workspaceRoots)[0];
  if (primary && resolved.workspaceRoot === primary.realRoot) return resolved.relPath;
  return resolved.targetPath;
}

export function validateRigFileTarget(workspaceRoot: string, relPath: string): SafeTargetResult {
  if (typeof relPath === 'string' && relPath.startsWith('builtin:')) {
    return fail('INVALID_INPUT', 'built-in demo rigs are read-only and cannot be saved');
  }
  const resolved = resolveWorkspaceSafeTarget(workspaceRoot, relPath);
  if (!resolved.ok) return resolved;
  if (!hasRigExtension(resolved.relPath)) {
    return fail('INVALID_INPUT', 'rig path must end with .json, .rig.json, or .pxsrig');
  }
  return resolved;
}

function verifyTargetNoFollow(target: SafeTargetSuccess, requireExists: boolean): OverridesIoFailure | null {
  let parentNow: string;
  try {
    parentNow = realpathSync(dirname(target.targetPath));
  } catch {
    return fail('NOT_FOUND', 'target parent directory is no longer accessible');
  }
  if (parentNow !== target.parentReal || !isWithin(target.workspaceRoot, parentNow)) {
    return fail('SYMLINK_ESCAPE', 'target parent directory changed identity');
  }
  try {
    const stat = lstatSync(target.targetPath);
    if (stat.isSymbolicLink()) return fail('SYMLINK_ESCAPE', 'target path must not be a symbolic link');
    if (!stat.isFile()) return fail('INVALID_INPUT', 'target path must be a regular file');
    const realTarget = realpathSync(target.targetPath);
    if (realTarget !== target.targetPath || !isWithin(target.workspaceRoot, realTarget)) {
      return fail('SYMLINK_ESCAPE', 'target path resolves outside the workspace root');
    }
  } catch (error) {
    if (isErrno(error, 'ENOENT')) {
      return requireExists ? fail('NOT_FOUND', 'target file not found') : null;
    }
    return fail('INVALID_INPUT', 'cannot inspect target file');
  }
  return null;
}

interface PreWriteSnapshot {
  existed: boolean;
  dev?: number;
  ino?: number;
  sha256?: string;
  maxBytes: number;
}

function readRegularFileNoFollow(
  filePath: string,
  maxBytes: number,
): { ok: true; buffer: Buffer; dev: number; ino: number } | OverridesIoFailure {
  let fd: number;
  try {
    fd = openSync(filePath, fsConstants.O_RDONLY | fsConstants.O_NOFOLLOW);
  } catch (error) {
    if (isErrno(error, 'ENOENT')) return fail('NOT_FOUND', 'file not found');
    if (isErrno(error, 'ELOOP')) return fail('SYMLINK_ESCAPE', 'target file must not be a symbolic link');
    return fail('INVALID_INPUT', 'cannot open file safely for reading');
  }
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) return fail('INVALID_INPUT', 'target path is not a regular file');
    if (stat.size > maxBytes) {
      return fail('TOO_LARGE', `file is ${stat.size} bytes, exceeding the ${maxBytes}-byte limit`);
    }
    const buffer = readFileSync(fd);
    if (buffer.byteLength > maxBytes) {
      return fail('TOO_LARGE', `file is ${buffer.byteLength} bytes, exceeding the ${maxBytes}-byte limit`);
    }
    return { ok: true, buffer, dev: stat.dev, ino: stat.ino };
  } finally {
    closeSync(fd);
  }
}

function writeRegularFileNoFollow(
  target: SafeTargetSuccess,
  payload: Buffer,
  snapshot: PreWriteSnapshot,
): OverridesIoFailure | null {
  const recheck = verifyTargetNoFollow(target, false);
  if (recheck) return recheck;
  const tmpPath = join(target.parentReal, `.${basename(target.targetPath)}.${process.pid}.${randomBytes(8).toString('hex')}.tmp`);
  let fd: number | undefined;
  let renamed = false;
  try {
    try {
      fd = openSync(
        tmpPath,
        fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_EXCL | fsConstants.O_NOFOLLOW,
        0o600,
      );
    } catch (error) {
      if (isErrno(error, 'ELOOP')) return fail('SYMLINK_ESCAPE', 'temp file must not be a symbolic link');
      return fail('WRITE_FAILED', `cannot create temp file for writing: ${error instanceof Error ? error.message : String(error)}`);
    }
    let offset = 0;
    while (offset < payload.byteLength) {
      offset += writeSync(fd, payload, offset, payload.byteLength - offset);
    }
    fsyncSync(fd);
    closeSync(fd);
    fd = undefined;

    const commitCheck = verifyTargetNoFollow(target, snapshot.existed);
    if (commitCheck) {
      if (snapshot.existed && commitCheck.code === 'NOT_FOUND') {
        return fail('CONFLICT', 'target file was removed concurrently before commit');
      }
      return commitCheck;
    }

    if (!snapshot.existed) {
      const created = readRegularFileNoFollow(target.targetPath, snapshot.maxBytes);
      if (created.ok) {
        return fail('CONFLICT', 'target file was created concurrently before commit', sha256Hex(created.buffer));
      }
      if (created.code !== 'NOT_FOUND') return created;
    } else {
      const currentStat = lstatSync(target.targetPath);
      if (currentStat.dev !== snapshot.dev || currentStat.ino !== snapshot.ino) {
        const currentRead = readRegularFileNoFollow(target.targetPath, snapshot.maxBytes);
        return fail(
          'CONFLICT',
          'target file changed concurrently before commit',
          currentRead.ok ? sha256Hex(currentRead.buffer) : undefined,
        );
      }
      const currentRead = readRegularFileNoFollow(target.targetPath, snapshot.maxBytes);
      if (!currentRead.ok) {
        if (currentRead.code === 'NOT_FOUND') {
          return fail('CONFLICT', 'target file was removed concurrently before commit');
        }
        return currentRead;
      }
      const currentSha = sha256Hex(currentRead.buffer);
      if (currentRead.dev !== snapshot.dev || currentRead.ino !== snapshot.ino || currentSha !== snapshot.sha256) {
        return fail('CONFLICT', 'target file changed concurrently before commit', currentSha);
      }
    }

    renameSync(tmpPath, target.targetPath);
    renamed = true;
    return null;
  } catch (error) {
    if (isErrno(error, 'ELOOP')) return fail('SYMLINK_ESCAPE', 'target file must not be a symbolic link');
    return fail('WRITE_FAILED', `failed writing file: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    if (fd !== undefined) {
      try { closeSync(fd); } catch { /* ignore close error */ }
    }
    if (!renamed) {
      try { unlinkSync(tmpPath); } catch { /* ignore unlink error */ }
    }
  }
}

function checkExpectedSha256(expectedSha256: string | undefined, currentSha256: string, label: string): OverridesIoFailure | null {
  if (expectedSha256 === undefined) return null;
  if (typeof expectedSha256 !== 'string' || !SHA256_HEX_RE.test(expectedSha256)) {
    return fail('INVALID_INPUT', 'expectedSha256 must be a 64-character hex SHA-256 digest');
  }
  if (expectedSha256.toLowerCase() !== currentSha256.toLowerCase()) {
    return fail('CONFLICT', `${label} changed on disk (expected sha256 mismatch)`, currentSha256);
  }
  return null;
}

function deriveRigValidationOptions(rig: Record<string, unknown>): SlotValidationOptions {
  const actionIds = isPlainObject(rig.actions) ? Object.keys(rig.actions) : undefined;
  const itemIds: string[] = [];
  if (isPlainObject(rig.weapons)) itemIds.push(...Object.keys(rig.weapons));
  if (isPlainObject(rig.hats)) itemIds.push(...Object.keys(rig.hats));
  return {
    ...(actionIds !== undefined ? { actionIds } : {}),
    itemIds,
  };
}

function validateOverridesSafe(overrides: unknown, options: SlotValidationOptions = {}): { ok: true; value: SlotOverrides } | OverridesIoFailure {
  try {
    return { ok: true, value: validateSlotOverrides(overrides, options) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const issues = error instanceof Error && 'issues' in error && Array.isArray(error.issues)
      ? error.issues.slice(0, 3).map((issue) => {
          const item = isPlainObject(issue) ? issue : {};
          return `${String(item.path ?? '$')}: ${String(item.message ?? 'invalid')}`;
        }).join('; ')
      : '';
    return fail('SLOTS_INVALID', issues ? `${message} (${issues})` : message);
  }
}

function parseSlotsStore(raw: unknown): Record<string, SlotOverrides> {
  if (!isPlainObject(raw) || raw.schemaVersion !== SLOTS_STORE_SCHEMA || !isPlainObject(raw.rigs)) {
    throw makeCodedError('INVALID_SCHEMA', `slots file must use "${SLOTS_STORE_SCHEMA}" with a rigs object`);
  }
  const rigs: Record<string, SlotOverrides> = Object.create(null);
  for (const [rigId, entry] of Object.entries(raw.rigs)) {
    if (!isValidRigId(rigId)) {
      throw makeCodedError('SLOTS_INVALID', `slots store contains invalid rig id "${rigId}"`);
    }
    rigs[rigId] = validateSlotOverrides(entry);
  }
  return rigs;
}

/** Writes validated `slotOverrides` directly into a workspace `pxs-rig-character/1` bundle. */
export function writeRigSlotOverrides(options: WriteRigSlotOverridesOptions): WriteOverridesResult {
  if (typeof options.path === 'string' && options.path.startsWith('builtin:')) {
    return fail('INVALID_INPUT', 'built-in demo rigs are read-only and cannot be saved');
  }
  const useMultiRoot = options.workspaceRoots !== undefined && options.workspaceRoots.length > 0;
  const target = useMultiRoot
    ? resolveWorkspaceSafeTargetInRoots(options.workspaceRoots!, options.path)
    : validateRigFileTarget(options.workspaceRoot, options.path);
  if (!target.ok) return target;
  if (useMultiRoot && !hasRigExtension(target.relPath)) {
    return fail('INVALID_INPUT', 'rig path must end with .json, .rig.json, or .pxsrig');
  }
  const precheck = verifyTargetNoFollow(target, true);
  if (precheck) return precheck;

  const read = readRegularFileNoFollow(target.targetPath, MAX_RIG_BYTES);
  if (!read.ok) return read;
  const currentSha256 = sha256Hex(read.buffer);
  const conflict = checkExpectedSha256(options.expectedSha256, currentSha256, 'rig file');
  if (conflict) return conflict;

  let rig: unknown;
  try {
    rig = JSON.parse(read.buffer.toString('utf8'));
  } catch {
    return fail('INVALID_JSON', 'rig file is not valid JSON');
  }
  if (!isPlainObject(rig) || rig.schemaVersion !== RIG_SCHEMA) {
    return fail('INVALID_SCHEMA', `rig schemaVersion must be "${RIG_SCHEMA}"`);
  }

  const validated = validateOverridesSafe(options.overrides, deriveRigValidationOptions(rig));
  if (!validated.ok) return validated;

  const updated = { ...rig, slotOverrides: validated.value };
  const payload = Buffer.from(JSON.stringify(updated), 'utf8');
  if (payload.byteLength > MAX_RIG_BYTES) {
    return fail('TOO_LARGE', `updated rig is ${payload.byteLength} bytes, exceeding the 10 MiB limit`);
  }

  const recheckTarget = validateRigFileTarget(target.workspaceRoot, target.relPath);
  if (!recheckTarget.ok) return recheckTarget;
  if (recheckTarget.targetPath !== target.targetPath || recheckTarget.parentReal !== target.parentReal) {
    return fail('SYMLINK_ESCAPE', 'rig file path identity changed before write');
  }

  const writeError = writeRegularFileNoFollow(recheckTarget, payload, {
    existed: true,
    dev: read.dev,
    ino: read.ino,
    sha256: currentSha256,
    maxBytes: MAX_RIG_BYTES,
  });
  if (writeError) return writeError;

  return {
    ok: true,
    target: 'rig',
    path: formatResultPath(recheckTarget, options.workspaceRoots),
    sha256: sha256Hex(payload),
    bytes: payload.byteLength,
    slotOverrides: validated.value,
  };
}

/**
 * Reads a single-rig `pxs-slot-overrides/1` file (`<= 64 KiB`) or, when `rigId`
 * is provided, a multi-rig `pxs-slot-overrides-store/1` file (`<= 1 MiB`).
 * Returns `emptySlotOverrides()` when the file does not exist yet.
 */
export function readSlotsFileOverrides(filePath: string, rigId?: string): SlotOverrides {
  if (typeof filePath !== 'string' || filePath.trim().length === 0 || /[\u0000-\u001f\u007f]/.test(filePath)) {
    throw makeCodedError('INVALID_INPUT', 'slots file path must be a non-empty string without control characters');
  }
  if (rigId !== undefined && !isValidRigId(rigId)) {
    throw makeCodedError('INVALID_INPUT', 'rigId must be a non-reserved [a-z0-9_]{1,64} identifier');
  }
  const requested = resolve(filePath);
  const name = basename(requested);
  if (!name || name === '.' || name === '..') {
    throw makeCodedError('INVALID_INPUT', 'slots file path must name a file');
  }
  let parentReal: string;
  try {
    parentReal = realpathSync(dirname(requested));
  } catch {
    return emptySlotOverrides();
  }
  const targetPath = join(parentReal, name);
  const fromParent = relative(parentReal, targetPath);
  if (fromParent === '..' || fromParent.startsWith(`..${sep}`) || isAbsolute(fromParent)) {
    throw makeCodedError('OUT_OF_BOUNDS', 'slots file path escapes its parent directory');
  }
  try {
    const stat = lstatSync(targetPath);
    if (stat.isSymbolicLink() || !stat.isFile()) {
      throw makeCodedError('SYMLINK_ESCAPE', 'slots file must be a regular file (not a symlink or directory)');
    }
    const realTarget = realpathSync(targetPath);
    if (realTarget !== targetPath) {
      throw makeCodedError('SYMLINK_ESCAPE', 'slots file must not resolve through a symlink');
    }
  } catch (error) {
    if (isErrno(error, 'ENOENT')) return emptySlotOverrides();
    throw error;
  }

  const maxBytes = rigId === undefined ? MAX_SINGLE_SLOTS_BYTES : MAX_SLOTS_STORE_BYTES;
  const read = readRegularFileNoFollow(targetPath, maxBytes);
  if (!read.ok) {
    if (read.code === 'NOT_FOUND') return emptySlotOverrides();
    throw makeCodedError(read.code, read.message);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(read.buffer.toString('utf8'));
  } catch {
    throw makeCodedError('INVALID_JSON', 'slots file is not valid JSON');
  }
  if (rigId === undefined) {
    return validateSlotOverrides(parsed);
  }
  if (isPlainObject(parsed) && parsed.schemaVersion === 'pxs-slot-overrides/1') {
    return emptySlotOverrides();
  }
  const store = parseSlotsStore(parsed);
  return Object.hasOwn(store, rigId) ? store[rigId]! : emptySlotOverrides();
}

/** Writes validated `pxs-slot-overrides/1` (or multi-rig store entry when `rigId` is given). */
export function writeSlotsFileOverrides(options: WriteSlotsFileOverridesOptions): WriteOverridesResult {
  if (typeof options.path === 'string' && options.path.startsWith('builtin:')) {
    return fail('INVALID_INPUT', 'built-in demo rigs are read-only and cannot be saved');
  }
  if (options.rigId !== undefined && (typeof options.rigId !== 'string' || !isValidRigId(options.rigId))) {
    return fail('INVALID_INPUT', 'rigId must be a non-reserved [a-z0-9_]{1,64} identifier');
  }
  const useMultiRoot = options.workspaceRoots !== undefined && options.workspaceRoots.length > 0;
  const target = useMultiRoot
    ? resolveWorkspaceSafeTargetInRoots(options.workspaceRoots!, options.path)
    : resolveWorkspaceSafeTarget(options.workspaceRoot, options.path);
  if (!target.ok) return target;
  const precheck = verifyTargetNoFollow(target, false);
  if (precheck) return precheck;

  const validated = validateOverridesSafe(options.overrides);
  if (!validated.ok) return validated;

  const maxBytes = options.rigId === undefined ? MAX_SINGLE_SLOTS_BYTES : MAX_SLOTS_STORE_BYTES;
  let existingRaw: unknown = undefined;
  let snapshot: PreWriteSnapshot = { existed: false, maxBytes };
  const existingRead = readRegularFileNoFollow(target.targetPath, maxBytes);
  if (!existingRead.ok) {
    if (existingRead.code !== 'NOT_FOUND') return existingRead;
    if (options.expectedSha256 !== undefined) {
      return fail('CONFLICT', 'slots file does not exist (expected sha256 mismatch)', '');
    }
  } else {
    const currentSha256 = sha256Hex(existingRead.buffer);
    const conflict = checkExpectedSha256(options.expectedSha256, currentSha256, 'slots file');
    if (conflict) return conflict;
    snapshot = {
      existed: true,
      dev: existingRead.dev,
      ino: existingRead.ino,
      sha256: currentSha256,
      maxBytes,
    };
    try {
      existingRaw = JSON.parse(existingRead.buffer.toString('utf8'));
    } catch {
      return fail('INVALID_JSON', 'existing slots file is not valid JSON');
    }
  }

  let payloadText: string;
  if (options.rigId === undefined) {
    payloadText = `${JSON.stringify(validated.value)}\n`;
  } else {
    if (isPlainObject(existingRaw) && existingRaw.schemaVersion === 'pxs-slot-overrides/1') {
      return fail('INVALID_SCHEMA', 'cannot write rigId entry into a single-rig pxs-slot-overrides/1 file');
    }
    let store: Record<string, SlotOverrides>;
    if (existingRaw === undefined) {
      store = Object.create(null);
    } else {
      try {
        store = parseSlotsStore(existingRaw);
      } catch (error) {
        const code = error instanceof Error && 'code' in error ? (error.code as OverridesIoErrorCode) : 'INVALID_SCHEMA';
        return fail(code, error instanceof Error ? error.message : String(error));
      }
    }
    store[options.rigId] = validated.value;
    payloadText = `${JSON.stringify({ schemaVersion: SLOTS_STORE_SCHEMA, rigs: store })}\n`;
  }

  const payload = Buffer.from(payloadText, 'utf8');
  if (payload.byteLength > maxBytes) {
    return fail(
      'TOO_LARGE',
      `slots payload is ${payload.byteLength} bytes, exceeding the ${options.rigId === undefined ? '64 KiB' : '1 MiB'} limit`,
    );
  }

  const recheckTarget = resolveWorkspaceSafeTarget(target.workspaceRoot, target.relPath);
  if (!recheckTarget.ok) return recheckTarget;
  if (recheckTarget.targetPath !== target.targetPath || recheckTarget.parentReal !== target.parentReal) {
    return fail('SYMLINK_ESCAPE', 'slots file path identity changed before write');
  }

  const writeError = writeRegularFileNoFollow(recheckTarget, payload, snapshot);
  if (writeError) return writeError;

  return {
    ok: true,
    target: 'slots_file',
    path: formatResultPath(recheckTarget, options.workspaceRoots),
    ...(options.rigId !== undefined ? { rigId: options.rigId } : {}),
    sha256: sha256Hex(payload),
    bytes: payload.byteLength,
    slotOverrides: validated.value,
  };
}
