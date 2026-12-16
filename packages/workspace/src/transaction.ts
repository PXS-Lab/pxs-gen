import { createHash } from 'node:crypto';
import { access, copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export type WorkspaceErrorCode =
  | 'WORKSPACE_INVALID'
  | 'STALE_REVISION'
  | 'PATCH_SHAPE'
  | 'PATCH_BOUNDS'
  | 'PART_MISSING'
  | 'CLIP_MISSING'
  | 'PNG_INVALID'
  | 'PREVIEW_INVALID'
  | 'VALIDATION_FAILED'
  | 'CHECKPOINT_MISSING'
  | 'CHECKPOINT_FAILED'
  | 'COMMIT_FAILED'
  | 'IMPORT_SLOT_UNKNOWN'
  | 'IMPORT_SLOT_UNDEFINED'
  | 'IMPORT_INPUT_INVALID'
  | 'IMPORT_EMPTY'
  | 'IMPORT_SYMBOL_EXHAUSTED'
  | 'IMPORT_NORMALIZE_UNSTABLE'
  | 'CRAFT_INPUT_INVALID'
  | 'CRAFT_FRAME_EMPTY'
  | 'CRAFT_LUT_MISS'
  | 'CRAFT_GATE_FAILED'
  | 'TEMPLATE_UNKNOWN';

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
  strict?: boolean;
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
  try {
    const journal = JSON.parse(text) as CommitJournal;
    if (!Number.isSafeInteger(journal.revision) || !Array.isArray(journal.files)) throw new Error('invalid journal');
    return journal;
  } catch (error) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'workspace commit journal is malformed', error);
  }
}

async function restoreJournal(root: string, journal: CommitJournal): Promise<void> {
  for (const entry of journal.files) {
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
  return Promise.all(changes.map(async (change) => ({
    path: change.path,
    kind: change.content === null ? 'delete' : await pathExists(join(root, change.path)) ? 'update' : 'create',
    sha256: sha256(change.content ?? ''),
  })));
}
