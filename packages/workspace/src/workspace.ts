import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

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
  commitFiles,
  describeChanges,
  pathExists,
  readRevision,
  recoverCommit,
  WorkspaceError,
  type CommitPhase,
  type ContentChange,
  type FileChange,
  type MutateOptions,
} from './transaction.ts';
import { validateWorkspaceBundle, type WorkspaceValidation } from './validate.ts';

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

function checkExpected(expected: number | undefined, actual: number): void {
  if (expected !== undefined && expected !== actual) {
    throw new WorkspaceError('STALE_REVISION', `expected revision ${String(expected)} but workspace is at ${String(actual)}`, { expected, actual });
  }
}

export class CharacterWorkspace {
  readonly path: string;
  private readonly onCommitPhase?: (phase: CommitPhase, index: number) => void;

  private constructor(path: string, options: OpenOptions = {}) {
    this.path = path;
    this.onCommitPhase = options.onCommitPhase;
  }

  static async open(path: string, options: OpenOptions = {}): Promise<CharacterWorkspace> {
    const root = resolve(path);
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
    const name = options.checkpointName ?? null;
    const checkpoint: CheckpointFile = {
      id: 'checkpoint-1',
      name,
      revision: 1,
      files: { 'character.json': files['character.json'] },
    };
    const changes: ContentChange[] = [
      { path: 'character.json', content: files['character.json'] },
      { path: '.pxs-gen/checkpoints/checkpoint-1.json', content: canonicalStringify(checkpoint) },
    ];
    await commitFiles(root, 0, changes);
    return CharacterWorkspace.open(root);
  }

  get revision(): number {
    return revisionSync(this.path);
  }

  readBundle(): V2Bundle {
    return parseBundle(readFileSync(join(this.path, 'character.json'), 'utf8'));
  }

  validate(): WorkspaceValidation {
    return validateWorkspaceBundle(this.readBundle());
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
    const meta: CheckpointMeta = {
      id: `checkpoint-${String(currentRevision)}`,
      name: name ?? null,
      revision: currentRevision,
      files: Object.keys(files).sort(),
    };
    const checkpoint: CheckpointFile = { ...meta, files };
    const content = canonicalStringify(checkpoint);
    if (options.dryRun === true) return meta;
    await commitFiles(this.path, currentRevision, [{ path: `.pxs-gen/checkpoints/${meta.id}.json`, content }], this.onCommitPhase);
    return meta;
  }

  listCheckpoints(): CheckpointMeta[] {
    const root = join(this.path, '.pxs-gen/checkpoints');
    if (!existsSync(root)) return [];
    return readdirSync(root).filter((name) => name.endsWith('.json')).sort().map((name) => {
      const value = parseJson(readFileSync(join(root, name), 'utf8'), `checkpoint ${name}`) as Record<string, unknown>;
      if (
        typeof value.id !== 'string' ||
        typeof value.revision !== 'number' ||
        typeof value.files !== 'object' ||
        value.files === null ||
        Array.isArray(value.files)
      ) {
        throw new WorkspaceError('WORKSPACE_INVALID', `checkpoint ${name} is malformed`);
      }
      return { id: value.id, name: typeof value.name === 'string' ? value.name : null, revision: value.revision, files: Object.keys(value.files).sort() };
    }).sort((left, right) => left.revision - right.revision || left.id.localeCompare(right.id));
  }

  async undo(checkpointId?: string, options: MutateOptions = {}): Promise<MutationResult<{ restored: CheckpointMeta }> | DryRunResult<{ restored: CheckpointMeta }>> {
    const currentRevision = this.revision;
    checkExpected(options.expectedRevision, currentRevision);
    const checkpoints = this.listCheckpoints();
    const meta = checkpointId === undefined ? checkpoints[checkpoints.length - 1] : checkpoints.find((entry) => entry.id === checkpointId);
    if (!meta) throw new WorkspaceError('CHECKPOINT_MISSING', `checkpoint "${checkpointId ?? 'latest'}" is not declared`);
    const checkpoint = parseJson(await readFile(join(this.path, '.pxs-gen/checkpoints', `${meta.id}.json`), 'utf8'), meta.id) as CheckpointFile;
    if (typeof checkpoint.files !== 'object' || checkpoint.files === null || Array.isArray(checkpoint.files)) {
      throw new WorkspaceError('CHECKPOINT_MISSING', `checkpoint "${meta.id}" has no file snapshot`);
    }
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
