import { createHash } from 'node:crypto';
import { access, copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join } from 'node:path';

export type WorkspaceErrorCode =
  | 'WORKSPACE_INVALID'
  | 'STALE_REVISION'
  | 'PATCH_SHAPE'
  | 'PATCH_BOUNDS'
  | 'PART_MISSING'
  | 'PNG_INVALID'
  | 'PREVIEW_INVALID'
  | 'VALIDATION_FAILED'
  | 'CHECKPOINT_MISSING'
  | 'CHECKPOINT_FAILED'
  | 'COMMIT_FAILED'
  | 'RECOVERY_REQUIRED'
  | 'IMPORT_INPUT_INVALID'
  | 'TEMPLATE_UNKNOWN'
  | 'GIF_PALETTE_EXCEEDED'
  | 'EXTENSION_INVALID'
  | 'ACTION_UNKNOWN'
  | 'EXPORT_OUT_NOT_EMPTY'
  | 'ZIP_TOO_LARGE';

export class WorkspaceError extends Error {
  readonly code: WorkspaceErrorCode;
  readonly details?: unknown;

  constructor(code: WorkspaceErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'WorkspaceError';
    this.code = code;
    this.details = details;
  }
}

export type CommitPhase = 'writeTemp' | 'backup' | 'renameData' | 'renameRevision' | 'cleanup';

export interface MutateOptions {
  expectedRevision?: number;
  dryRun?: boolean;
}

export interface FileChange {
  path: string;
  kind: 'create' | 'update' | 'delete';
  sha256: string;
}

export interface ContentChange {
  path: string;
  content: string | null;
}

interface JournalEntry {
  path: string;
  temp: string;
  backup: string;
  existed: boolean;
}

interface CommitJournal {
  revision: number;
  files: JournalEntry[];
}

const PHASES: readonly CommitPhase[] = ['writeTemp', 'backup', 'renameData', 'renameRevision', 'cleanup'];

export const TRACKED_WORKSPACE_FILES = Object.freeze(['character.json'] as const);

const CHECKPOINT_ID_RE = /^checkpoint-[1-9]\d*$/;
const CHECKPOINT_FILE_RE = /^(checkpoint-[1-9]\d*)\.json$/;
const TEMP_BASENAME_RE = /^[1-9]\d*-(?:0|[1-9]\d*)\.new$/;
const BACKUP_BASENAME_RE = /^[1-9]\d*-(?:0|[1-9]\d*)\.old$/;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function unsafeRelativePathReason(path: unknown): string | null {
  if (typeof path !== 'string') return 'path must be a string';
  if (path.length === 0) return 'path is empty';
  if (path.includes('\0')) return 'path contains NUL';
  if (path.includes('\\')) return 'path contains a backslash';
  if (isAbsolute(path) || path.startsWith('/') || /^[A-Za-z]:/.test(path)) return 'path is absolute';
  const segments = path.split('/');
  if (segments.some((segment) => segment.length === 0 || segment === '.' || segment === '..')) {
    return 'path contains an empty, dot or dotdot segment';
  }
  return null;
}

export function assertSafeRelativePath(path: unknown, label = 'path'): asserts path is string {
  const reason = unsafeRelativePathReason(path);
  if (reason !== null) {
    throw new WorkspaceError('WORKSPACE_INVALID', `${label} is invalid: ${reason}`, { label, path });
  }
}

export function assertCheckpointId(id: unknown, label = 'checkpoint id'): asserts id is string {
  if (typeof id !== 'string' || !CHECKPOINT_ID_RE.test(id)) {
    throw new WorkspaceError('WORKSPACE_INVALID', `${label} is invalid`, { checkpointId: id });
  }
}

export function isCheckpointId(value: unknown): value is string {
  return typeof value === 'string' && CHECKPOINT_ID_RE.test(value);
}

export function checkpointIdFromFileName(fileName: string): string {
  const match = CHECKPOINT_FILE_RE.exec(fileName);
  if (!match) throw new WorkspaceError('WORKSPACE_INVALID', 'checkpoint file name is invalid', { fileName });
  return match[1];
}

export function checkpointMetadataPath(id: string): string {
  assertCheckpointId(id, 'checkpoint id');
  return `.pxs-gen/checkpoints/${id}.json`;
}

export function assertTrackedWorkspaceFile(path: unknown, label = 'workspace file'): asserts path is string {
  assertSafeRelativePath(path, label);
  if (!(TRACKED_WORKSPACE_FILES as readonly string[]).includes(path)) {
    throw new WorkspaceError('WORKSPACE_INVALID', `${label} is not a tracked workspace file`, { label, path });
  }
}

function assertWorkspaceChangePath(path: unknown, label: string): asserts path is string {
  assertTrackedWorkspaceFile(path, label);
}

function assertSafeBasename(value: unknown, pattern: RegExp, label: string): asserts value is string {
  if (typeof value !== 'string' || !pattern.test(value)) {
    throw new WorkspaceError('WORKSPACE_INVALID', `${label} is invalid`, { label, value });
  }
}

function validateCommitJournal(input: unknown): CommitJournal {
  if (!isPlainRecord(input)) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'workspace commit journal is malformed', { reason: 'journal must be an object' });
  }
  const revision = input.revision;
  const files = input.files;
  if (!Number.isSafeInteger(revision) || (revision as number) < 1) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'workspace commit journal is malformed', { reason: 'invalid journal revision' });
  }
  if (!Array.isArray(files)) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'workspace commit journal is malformed', { reason: 'journal files must be an array' });
  }
  const seen = new Set<string>();
  const entries: JournalEntry[] = files.map((entry, index) => {
    if (!isPlainRecord(entry)) {
      throw new WorkspaceError('WORKSPACE_INVALID', 'workspace commit journal is malformed', { index, reason: 'journal entry must be an object' });
    }
    const path = entry.path;
    assertWorkspaceChangePath(path, `journal.files[${String(index)}].path`);
    if (seen.has(path)) {
      throw new WorkspaceError('WORKSPACE_INVALID', 'workspace commit journal is malformed', { index, path, reason: 'duplicate journal path' });
    }
    seen.add(path);
    const temp = entry.temp;
    assertSafeBasename(temp, TEMP_BASENAME_RE, `journal.files[${String(index)}].temp`);
    const backup = entry.backup;
    assertSafeBasename(backup, BACKUP_BASENAME_RE, `journal.files[${String(index)}].backup`);
    if (typeof entry.existed !== 'boolean') {
      throw new WorkspaceError('WORKSPACE_INVALID', 'workspace commit journal is malformed', { index, path, reason: 'journal existed flag must be a boolean' });
    }
    return { path, temp, backup, existed: entry.existed };
  });
  return { revision: revision as number, files: entries };
}

export function sha256(content: string | Uint8Array): string {
  return createHash('sha256').update(content).digest('hex');
}

export async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

export async function readRevision(root: string): Promise<number> {
  try {
    const value: unknown = JSON.parse(await readFile(join(root, '.pxs-gen/revision.json'), 'utf8'));
    if (typeof value !== 'object' || value === null) throw new Error('not an object');
    const record = value as Record<string, unknown>;
    if (record.schema !== 'pxs-gen/workspace/1' || !Number.isSafeInteger(record.revision) || (record.revision as number) < 1) {
      throw new Error('invalid revision');
    }
    return record.revision as number;
  } catch (error) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'workspace revision is missing or malformed', error);
  }
}

async function readJournal(root: string): Promise<CommitJournal | null> {
  const path = join(root, '.pxs-gen/tmp/journal.json');
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch (error) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'workspace commit journal is malformed', error);
  }
  return validateCommitJournal(parsed);
}

async function restoreJournal(root: string, journal: CommitJournal): Promise<void> {
  const validated = validateCommitJournal(journal);
  for (const entry of validated.files) {
    const target = join(root, entry.path);
    if (entry.existed) {
      const backup = join(root, '.pxs-gen/tmp', entry.backup);
      await rm(target, { force: true });
      await rename(backup, target);
    } else {
      await rm(target, { force: true });
    }
  }
}

export async function hasPendingCommit(root: string): Promise<boolean> {
  return (await readJournal(root)) !== null;
}

export async function recoverCommit(root: string): Promise<void> {
  const journal = await readJournal(root);
  if (!journal) return;
  if ((await readRevision(root)) === journal.revision) {
    await rm(join(root, '.pxs-gen/tmp'), { recursive: true, force: true });
    await mkdir(join(root, '.pxs-gen/tmp'), { recursive: true });
    return;
  }
  await restoreJournal(root, journal);
  await rm(join(root, '.pxs-gen/tmp'), { recursive: true, force: true });
  await mkdir(join(root, '.pxs-gen/tmp'), { recursive: true });
}

async function rollback(root: string, journal: CommitJournal | null, previousRevision: string | null): Promise<void> {
  if (journal) await restoreJournal(root, journal);
  const revisionPath = join(root, '.pxs-gen/revision.json');
  let current: string | null = null;
  try {
    current = await readFile(revisionPath, 'utf8');
  } catch {
    current = null;
  }
  if (previousRevision === null) {
    await rm(revisionPath, { force: true });
  } else if (current !== previousRevision) {
    await mkdir(dirname(revisionPath), { recursive: true });
    await writeFile(revisionPath, previousRevision, 'utf8');
  }
  await rm(join(root, '.pxs-gen/tmp'), { recursive: true, force: true });
  await mkdir(join(root, '.pxs-gen/tmp'), { recursive: true });
}

export async function commitFiles(
  root: string,
  currentRevision: number,
  changes: readonly ContentChange[],
  onCommitPhase?: (phase: CommitPhase, index: number) => void,
): Promise<FileChange[]> {
  for (const change of changes) assertWorkspaceChangePath(change.path, 'change path');
  const ordered = [...changes].sort((left, right) => left.path < right.path ? -1 : left.path > right.path ? 1 : 0);
  const newRevision = currentRevision + 1;
  const revisionPath = join(root, '.pxs-gen/revision.json');
  let previousRevision: string | null = null;
  try {
    previousRevision = await readFile(revisionPath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const tempRoot = join(root, '.pxs-gen/tmp');
  let journal: CommitJournal | null = null;
  let phase: CommitPhase = 'writeTemp';

  const runPhase = (index: number): void => {
    phase = PHASES[index];
    onCommitPhase?.(phase, index);
  };

  try {
    await rm(tempRoot, { recursive: true, force: true });
    await mkdir(tempRoot, { recursive: true });

    const entries: JournalEntry[] = [];
    for (let index = 0; index < ordered.length; index += 1) {
      const change = ordered[index];
      entries.push({
        path: change.path,
        temp: `${String(newRevision)}-${String(index)}.new`,
        backup: `${String(newRevision)}-${String(index)}.old`,
        existed: await pathExists(join(root, change.path)),
      });
    }

    runPhase(0);
    for (let index = 0; index < ordered.length; index += 1) {
      if (ordered[index].content === null) continue;
      await writeFile(join(tempRoot, entries[index].temp), ordered[index].content as string, 'utf8');
    }

    runPhase(1);
    for (const entry of entries) {
      if (!entry.existed) continue;
      const target = join(root, entry.path);
      const backup = join(tempRoot, entry.backup);
      await mkdir(dirname(backup), { recursive: true });
      await copyFile(target, backup);
    }
    journal = { revision: newRevision, files: entries };
    await writeFile(join(tempRoot, 'journal.json'), JSON.stringify(journal), 'utf8');

    runPhase(2);
    for (let index = 0; index < ordered.length; index += 1) {
      const target = join(root, ordered[index].path);
      if (ordered[index].content === null) {
        await rm(target, { force: true });
      } else {
        await mkdir(dirname(target), { recursive: true });
        await rename(join(tempRoot, entries[index].temp), target);
      }
    }

    runPhase(3);
    const revisionTemp = join(tempRoot, 'revision.new');
    await writeFile(revisionTemp, JSON.stringify({ schema: 'pxs-gen/workspace/1', revision: newRevision }), 'utf8');
    await rename(revisionTemp, revisionPath);

    runPhase(4);
    await rm(tempRoot, { recursive: true, force: true });
    await mkdir(tempRoot, { recursive: true });
    return entries.map((entry, index) => ({
      path: entry.path,
      kind: ordered[index].content === null ? 'delete' : entry.existed ? 'update' : 'create',
      sha256: sha256(ordered[index].content ?? ''),
    }));
  } catch (error) {
    try {
      await rollback(root, journal, previousRevision);
    } catch (rollbackError) {
      throw new WorkspaceError('COMMIT_FAILED', `workspace commit failed during ${phase} and rollback failed`, {
        phase,
        cause: error,
        rollbackError,
      });
    }
    throw new WorkspaceError('COMMIT_FAILED', `workspace commit failed during ${phase}`, { phase, cause: error });
  }
}

export function describeChanges(root: string, changes: readonly ContentChange[]): Promise<FileChange[]> {
  for (const change of changes) assertWorkspaceChangePath(change.path, 'change path');
  return Promise.all(changes.map(async (change) => ({
    path: change.path,
    kind: change.content === null ? 'delete' : await pathExists(join(root, change.path)) ? 'update' : 'create',
    sha256: sha256(change.content ?? ''),
  })));
}
