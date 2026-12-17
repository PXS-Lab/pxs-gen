import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

import { canonicalStringify, type V2Bundle, type V2Part } from '@pxs-gen/protocol';

import { renderWorkspacePreview } from './preview.ts';
import type { PreviewOptions, PreviewResult } from './manifest.ts';
import {
  applyWorkspaceOperation,
  type AppliedOperation,
  type ExactPngImportResult,
  type RegionPatch,
  type WorkspaceOperation,
} from './patch.ts';
import {
  assertCheckpointId,
  assertTrackedWorkspaceFile,
  checkpointIdFromFileName,
  checkpointMetadataPath,
  commitFiles,
  describeChanges,
  hasPendingCommit,
  pathExists,
  readRevision,
  recoverCommit,
  WorkspaceError,
  type CommitPhase,
  type ContentChange,
  type FileChange,
  type MutateOptions,
} from './transaction.ts';
import {
  validateWorkspaceBundle,
  type WorkspaceValidation,
  type WorkspaceValidationOptions,
} from './validate.ts';

export interface MutationResult<T> {
  dryRun: false;
  revision: number;
  changes: FileChange[];
  result: T;
}

export interface DryRunResult<T> {
  dryRun: true;
  revision: number;
  planned: FileChange[];
  result: T;
}

export interface CheckpointMeta {
  id: string;
  name: string | null;
  revision: number;
  files: string[];
}

interface CheckpointFile extends Omit<CheckpointMeta, 'files'> {
  files: Record<string, string>;
}

interface OpenOptions {
  onCommitPhase?: (phase: CommitPhase, index: number) => void;
  revision?: number;
}

function parseJson(text: string, label: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new WorkspaceError('WORKSPACE_INVALID', `${label} is malformed`, error);
  }
}

function parseBundle(text: string, label = 'character.json'): V2Bundle {
  const value = parseJson(text, label);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new WorkspaceError('WORKSPACE_INVALID', `${label} must contain an object`);
  }
  return value as V2Bundle;
}

function bundleFromFiles(files: Record<string, string>): V2Bundle {
  const content = files['character.json'];
  if (content === undefined) throw new WorkspaceError('WORKSPACE_INVALID', 'character.json is required');
  return parseBundle(content);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateCheckpointFile(value: unknown, label: string, fileName: string): CheckpointFile {
  if (!isPlainRecord(value)) throw new WorkspaceError('WORKSPACE_INVALID', `${label} is malformed`);
  const id = value.id;
  assertCheckpointId(id, `${label} id`);
  if (fileName !== `${id}.json`) {
    throw new WorkspaceError('WORKSPACE_INVALID', `${label} id does not match its file name`, { id, fileName });
  }
  const revision = value.revision;
  if (!Number.isSafeInteger(revision) || (revision as number) < 1) {
    throw new WorkspaceError('WORKSPACE_INVALID', `${label} revision is malformed`, { id, revision });
  }
  if (id !== `checkpoint-${String(revision)}`) {
    throw new WorkspaceError('WORKSPACE_INVALID', `${label} id does not match its revision`, { id, revision });
  }
  const name = value.name;
  if (name !== null && typeof name !== 'string') {
    throw new WorkspaceError('WORKSPACE_INVALID', `${label} name is malformed`, { id });
  }
  const files = value.files;
  if (!isPlainRecord(files)) {
    throw new WorkspaceError('WORKSPACE_INVALID', `${label} files are malformed`, { id });
  }
  const normalized: Record<string, string> = {};
  for (const key of Object.keys(files)) {
    assertTrackedWorkspaceFile(key, `${label} files key`);
    const content = files[key];
    if (typeof content !== 'string') {
      throw new WorkspaceError('WORKSPACE_INVALID', `${label} file content is malformed`, { id, key });
    }
    normalized[key] = content;
  }
  if (!Object.hasOwn(normalized, 'character.json')) {
    throw new WorkspaceError('WORKSPACE_INVALID', `${label} snapshot must include character.json`, { id });
  }
  return { id, name, revision: revision as number, files: normalized };
}

async function prepareCheckpointMetadata(
  root: string,
  checkpoint: CheckpointFile,
): Promise<{ tempPath: string; finalPath: string }> {
  const finalPath = join(root, checkpointMetadataPath(checkpoint.id));
  await mkdir(dirname(finalPath), { recursive: true });
  const tempPath = `${finalPath}.tmp`;
  await writeFile(tempPath, canonicalStringify(checkpoint), 'utf8');
  return { tempPath, finalPath };
}

function revisionSync(root: string): number {
  try {
    const value: unknown = JSON.parse(readFileSync(join(root, '.pxs-gen/revision.json'), 'utf8'));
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

async function readCharacterObject(root: string): Promise<void> {
  let character: unknown;
  try {
    character = parseJson(await readFile(join(root, 'character.json'), 'utf8'), 'character.json');
  } catch (error) {
    if (error instanceof WorkspaceError) throw error;
    throw new WorkspaceError('WORKSPACE_INVALID', `workspace "${root}" has no readable character.json`, error);
  }
  if (typeof character !== 'object' || character === null || Array.isArray(character)) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'character.json must contain an object');
  }
}

function checkExpected(expected: number | undefined, actual: number): void {
  if (expected !== undefined && expected !== actual) {
    throw new WorkspaceError('STALE_REVISION', `expected revision ${String(expected)} but workspace is at ${String(actual)}`, { expected, actual });
  }
}

export class CharacterWorkspace {
  readonly path: string;
  private readonly onCommitPhase?: (phase: CommitPhase, index: number) => void;
  private readonly readOnlyRevision?: number;

  private constructor(path: string, options: OpenOptions = {}) {
    this.path = path;
    this.onCommitPhase = options.onCommitPhase;
    this.readOnlyRevision = options.revision;
  }

  static async open(path: string, options: OpenOptions = {}): Promise<CharacterWorkspace> {
    const root = resolve(path);
    await readCharacterObject(root);
    const revisionPath = join(root, '.pxs-gen/revision.json');
    if (await pathExists(revisionPath)) {
      await readRevision(root);
      await recoverCommit(root);
    } else {
      await mkdir(join(root, '.pxs-gen'), { recursive: true });
      const temp = join(root, '.pxs-gen/revision.new');
      await writeFile(temp, JSON.stringify({ schema: 'pxs-gen/workspace/1', revision: 1 }), 'utf8');
      await rename(temp, revisionPath);
    }
    await mkdir(join(root, '.pxs-gen/tmp'), { recursive: true });
    return new CharacterWorkspace(root, options);
  }

  static async openReadOnly(path: string): Promise<CharacterWorkspace> {
    const root = resolve(path);
    await readCharacterObject(root);
    const revisionPath = join(root, '.pxs-gen/revision.json');
    const revision = (await pathExists(revisionPath)) ? await readRevision(root) : 1;
    if (await hasPendingCommit(root)) {
      throw new WorkspaceError('RECOVERY_REQUIRED', 'workspace has a pending commit journal; reopen the workspace to recover before previewing');
    }
    return new CharacterWorkspace(root, { revision });
  }

  // Workspaces are a fixed single-file set: only character.json is tracked. Template license/provenance files are not workspace files.
  static async create(
    path: string,
    files: Record<string, string>,
    options: { checkpointName?: string } = {},
  ): Promise<CharacterWorkspace> {
    const unsupported = Object.keys(files).filter((key) => key !== 'character.json').sort();
    if (unsupported.length > 0) {
      throw new WorkspaceError('WORKSPACE_INVALID', 'workspace create accepts only character.json', { unsupported });
    }
    if (!Object.hasOwn(files, 'character.json')) {
      throw new WorkspaceError('WORKSPACE_INVALID', 'workspace create requires character.json');
    }
    const root = resolve(path);
    if (existsSync(root)) {
      let entries: string[];
      try {
        entries = await readdir(root);
      } catch (error) {
        throw new WorkspaceError('WORKSPACE_INVALID', `workspace path "${root}" is not a directory`, error);
      }
      if (entries.length > 0) throw new WorkspaceError('WORKSPACE_INVALID', 'workspace create requires an empty or absent directory');
    } else {
      await mkdir(root, { recursive: true });
    }
    const bundle = bundleFromFiles(files);
    const validation = validateWorkspaceBundle(bundle);
    if (!validation.ok) throw new WorkspaceError('VALIDATION_FAILED', 'initial workspace bundle is invalid', { issues: validation.issues });
    const content = canonicalStringify(bundle);
    const name = options.checkpointName ?? null;
    const checkpoint: CheckpointFile = {
      id: 'checkpoint-1',
      name,
      revision: 1,
      files: { 'character.json': content },
    };
    validateCheckpointFile(checkpoint, 'initial checkpoint', 'checkpoint-1.json');
    const prepared = await prepareCheckpointMetadata(root, checkpoint);
    try {
      await commitFiles(root, 0, [{ path: 'character.json', content }]);
      await rename(prepared.tempPath, prepared.finalPath);
    } catch (error) {
      await rm(prepared.tempPath, { force: true });
      throw error;
    }
    return CharacterWorkspace.open(root);
  }

  get revision(): number {
    return this.readOnlyRevision ?? revisionSync(this.path);
  }

  readBundle(): V2Bundle {
    return parseBundle(readFileSync(join(this.path, 'character.json'), 'utf8'));
  }

  validate(options: WorkspaceValidationOptions = {}): WorkspaceValidation {
    return validateWorkspaceBundle(this.readBundle(), options);
  }

  private async trackedFiles(): Promise<Record<string, string>> {
    return {
      'character.json': await readFile(join(this.path, 'character.json'), 'utf8'),
    };
  }

  private operationChanges(applied: AppliedOperation): ContentChange[] {
    return [{ path: 'character.json', content: canonicalStringify(applied.bundle) }];
  }

  async mutate<T>(operation: WorkspaceOperation, options: MutateOptions = {}): Promise<MutationResult<T> | DryRunResult<T>> {
    const currentRevision = this.revision;
    checkExpected(options.expectedRevision, currentRevision);
    const before = this.readBundle();
    const applied = applyWorkspaceOperation(before, operation);
    const validation = validateWorkspaceBundle(applied.bundle);
    if (!validation.ok) throw new WorkspaceError('VALIDATION_FAILED', 'workspace mutation failed validation', { issues: validation.issues });
    const contentChanges = this.operationChanges(applied);
    const planned = await describeChanges(this.path, contentChanges);
    if (options.dryRun === true) {
      return { dryRun: true, revision: currentRevision, planned, result: applied.result as T };
    }
    const changes = await commitFiles(this.path, currentRevision, contentChanges, this.onCommitPhase);
    return { dryRun: false, revision: currentRevision + 1, changes, result: applied.result as T };
  }

  upsertPart(part: V2Part, options: MutateOptions = {}): Promise<MutationResult<V2Part> | DryRunResult<V2Part>> {
    return this.mutate({ kind: 'upsert_part', part }, options);
  }

  patchPartRegion(
    partId: string,
    patch: RegionPatch,
    options: MutateOptions = {},
  ): Promise<MutationResult<V2Part> | DryRunResult<V2Part>> {
    return this.mutate({ kind: 'patch_part_region', partId, patch }, options);
  }

  patchPartAnchor(
    partId: string,
    delta: { x: number; y: number },
    options: MutateOptions & { variant?: RegionPatch['variant'] } = {},
  ): Promise<MutationResult<V2Part> | DryRunResult<V2Part>> {
    return this.mutate({ kind: 'patch_part_anchor', partId, delta, variant: options.variant }, options);
  }

  importPng(
    partId: string,
    bytes: Uint8Array,
    options: MutateOptions = {},
  ): Promise<MutationResult<ExactPngImportResult> | DryRunResult<ExactPngImportResult>> {
    for (const key of Object.keys(options)) {
      if (key !== 'expectedRevision' && key !== 'dryRun') {
        throw new WorkspaceError('PATCH_SHAPE', `unsupported importPng option "${key}"`);
      }
    }
    return this.mutate({ kind: 'import_png', partId, bytes }, options);
  }

  async checkpoint(name?: string, options: MutateOptions = {}): Promise<CheckpointMeta> {
    const currentRevision = this.revision;
    checkExpected(options.expectedRevision, currentRevision);
    const files = await this.trackedFiles();
    const newRevision = currentRevision + 1;
    const meta: CheckpointMeta = {
      id: `checkpoint-${String(newRevision)}`,
      name: name ?? null,
      revision: newRevision,
      files: Object.keys(files).sort(),
    };
    const checkpoint: CheckpointFile = { ...meta, files };
    validateCheckpointFile(checkpoint, 'checkpoint', `${meta.id}.json`);
    if (options.dryRun === true) return meta;
    if (await pathExists(join(this.path, checkpointMetadataPath(meta.id)))) {
      throw new WorkspaceError('CHECKPOINT_FAILED', `checkpoint "${meta.id}" already exists`);
    }
    const prepared = await prepareCheckpointMetadata(this.path, checkpoint);
    try {
      await commitFiles(this.path, currentRevision, [], this.onCommitPhase);
      await rename(prepared.tempPath, prepared.finalPath);
    } catch (error) {
      await rm(prepared.tempPath, { force: true });
      throw error;
    }
    return meta;
  }

  listCheckpoints(): CheckpointMeta[] {
    const root = join(this.path, '.pxs-gen/checkpoints');
    if (!existsSync(root)) return [];
    return readdirSync(root).filter((name) => name.endsWith('.json')).sort().map((name) => {
      const id = checkpointIdFromFileName(name);
      const value = parseJson(readFileSync(join(root, name), 'utf8'), `checkpoint ${name}`);
      const checkpoint = validateCheckpointFile(value, `checkpoint ${name}`, name);
      return {
        id: checkpoint.id,
        name: checkpoint.name,
        revision: checkpoint.revision,
        files: Object.keys(checkpoint.files).sort(),
      };
    }).sort((left, right) => left.revision - right.revision || left.id.localeCompare(right.id));
  }

  async undo(checkpointId?: string, options: MutateOptions = {}): Promise<MutationResult<{ restored: CheckpointMeta }> | DryRunResult<{ restored: CheckpointMeta }>> {
    const currentRevision = this.revision;
    checkExpected(options.expectedRevision, currentRevision);
    if (checkpointId !== undefined) assertCheckpointId(checkpointId, 'checkpoint id');
    const checkpoints = this.listCheckpoints();
    const meta = checkpointId === undefined ? checkpoints[checkpoints.length - 1] : checkpoints.find((entry) => entry.id === checkpointId);
    if (!meta) throw new WorkspaceError('CHECKPOINT_MISSING', `checkpoint "${checkpointId ?? 'latest'}" is not declared`);
    const checkpointPath = checkpointMetadataPath(meta.id);
    const rawCheckpoint = parseJson(await readFile(join(this.path, checkpointPath), 'utf8'), meta.id);
    const checkpoint = validateCheckpointFile(rawCheckpoint, `checkpoint ${meta.id}`, `${meta.id}.json`);
    const snapshot = checkpoint.files;
    const current = await this.trackedFiles();
    const paths = [...new Set([...Object.keys(snapshot), ...Object.keys(current)])].sort();
    const changes: ContentChange[] = paths.map((path) => ({ path, content: Object.hasOwn(snapshot, path) ? snapshot[path] : null }));
    const validation = validateWorkspaceBundle(bundleFromFiles(snapshot));
    if (!validation.ok) throw new WorkspaceError('VALIDATION_FAILED', 'checkpoint restore failed validation', { issues: validation.issues });
    const planned = await describeChanges(this.path, changes);
    if (options.dryRun === true) {
      return { dryRun: true, revision: currentRevision, planned, result: { restored: meta } };
    }
    const committed = await commitFiles(this.path, currentRevision, changes, this.onCommitPhase);
    return { dryRun: false, revision: currentRevision + 1, changes: committed, result: { restored: meta } };
  }

  renderPreview(options: PreviewOptions): PreviewResult {
    return renderWorkspacePreview(this.readBundle(), this.revision, options);
  }
}
