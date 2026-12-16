import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';

import { canonicalStringify } from '@pxs-gen/protocol';
import type { ActionEvent, ActionSpec, CharacterBundle, ClipRule, ClipSpec, PartAsset, Pxs2DSymbolDef, RGBA } from '@pxs-gen/protocol';
import { validateBehaviorTree } from '@pxs-gen/runtime';
import type { BehaviorTreeSpec } from '@pxs-gen/runtime';
import { auditBundleCraft, type AsepriteImport, type BundleCraftAudit, type CraftThresholds, type ImportReport } from '@pxs-gen/craft';

import { renderWorkspacePreview } from './preview.ts';
import type { PreviewOptions, PreviewResult } from './manifest.ts';
import { applyWorkspaceOperation, type AppliedOperation, type ComposeMotionPatch, type ConceptImportOptions, type RegionPatch, type TimeOffsetWarning, type WorkspaceOperation, type ClipFrameOp } from './patch.ts';
import { commitFiles, describeChanges, pathExists, readRevision, recoverCommit, WorkspaceError, type CommitPhase, type ContentChange, type FileChange, type MutateOptions } from './transaction.ts';
import { validateWorkspaceBundle, type WorkspaceValidation } from './validate.ts';

export interface MutationResult<T> {
  dryRun: false;
  revision: number;
  changes: FileChange[];
  warnings: TimeOffsetWarning[];
  result: T;
}

export interface DryRunResult<T> {
  dryRun: true;
  revision: number;
  planned: FileChange[];
  warnings: TimeOffsetWarning[];
  result: T;
}

export interface ExactPngImportResult {
  width: number;
  height: number;
  grid: string[];
}

export interface ConceptPngImportResult extends ExactPngImportResult {
  symbols: Record<string, Pxs2DSymbolDef>;
  report: ImportReport;
}

export type PngImportResult = ExactPngImportResult | ConceptPngImportResult;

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

function assertSafePath(path: string): void {
  if (!path || isAbsolute(path) || path.includes('\\') || path.split('/').some((segment) => segment === '' || segment === '.' || segment === '..')) {
    throw new WorkspaceError('WORKSPACE_INVALID', `unsafe workspace path "${path}"`);
  }
}

function bundleFromFiles(files: Record<string, string>): CharacterBundle {
  const character = parseJson(files['character.json'] ?? '', 'character.json');
  if (typeof character !== 'object' || character === null || Array.isArray(character)) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'character.json must contain an object');
  }
  const parts: Record<string, PartAsset> = {};
  for (const path of Object.keys(files).sort()) {
    const match = /^parts\/([^/]+)\.json$/.exec(path);
    if (!match) continue;
    const value = parseJson(files[path], path);
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new WorkspaceError('WORKSPACE_INVALID', `${path} must contain an object`);
    }
    parts[match[1]] = value as PartAsset;
  }
  return { ...(character as Record<string, unknown>), parts } as unknown as CharacterBundle;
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

  static async create(
    path: string,
    files: Record<string, string>,
    options: { checkpointName?: string } = {},
  ): Promise<CharacterWorkspace> {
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
    for (const filePath of Object.keys(files)) assertSafePath(filePath);
    const bundle = bundleFromFiles(files);
    const validation = validateWorkspaceBundle(bundle);
    if (!validation.ok) throw new WorkspaceError('VALIDATION_FAILED', 'initial workspace bundle is invalid', { issues: validation.issues });
    const name = options.checkpointName ?? null;
    const checkpoint: CheckpointFile = {
      id: 'checkpoint-1',
      name,
      revision: 1,
      files: Object.fromEntries(Object.entries(files).sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)),
    };
    const changes: ContentChange[] = [
      ...Object.entries(files).map(([filePath, content]) => ({ path: filePath, content })),
      { path: '.pxs-gen/checkpoints/checkpoint-1.json', content: canonicalStringify(checkpoint) },
    ];
    await commitFiles(root, 0, changes);
    return CharacterWorkspace.open(root);
  }

  get revision(): number {
    return revisionSync(this.path);
  }

  get tree(): BehaviorTreeSpec | null {
    const path = join(this.path, 'bt.json');
    if (!existsSync(path)) return null;
    return parseJson(readFileSync(path, 'utf8'), 'bt.json') as BehaviorTreeSpec;
  }

  readBundle(): CharacterBundle {
    const files: Record<string, string> = {
      'character.json': readFileSync(join(this.path, 'character.json'), 'utf8'),
    };
    let names: string[] = [];
    try {
      names = readdirSync(join(this.path, 'parts')).filter((name) => name.endsWith('.json')).sort();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    for (const name of names) files[`parts/${name}`] = readFileSync(join(this.path, 'parts', name), 'utf8');
    return bundleFromFiles(files);
  }

  auditCraft(options: { thresholds?: Partial<CraftThresholds>; actions?: string[] } = {}): BundleCraftAudit {
    const bundle = this.readBundle();
    return auditBundleCraft(
      bundle,
      options.thresholds,
      options.actions === undefined ? undefined : { actions: options.actions },
    );
  }

  validate(options: { strict?: boolean; craft?: boolean } = {}): WorkspaceValidation & { craft?: BundleCraftAudit } {
    const bundle = this.readBundle();
    const result: WorkspaceValidation & { craft?: BundleCraftAudit } = validateWorkspaceBundle(bundle, options);
    const tree = this.tree;
    if (tree !== null) {
      const checked = validateBehaviorTree(tree, bundle, { mode: options.strict === true ? 'strict' : 'lenient' });
      result.issues.push(...checked.issues);
      result.ok = !result.issues.some((issue) => issue.severity === 'error');
    }
    if (options.craft === true) {
      const craft = auditBundleCraft(bundle);
      result.craft = craft;
      if (!craft.passed) result.ok = false;
    }
    return result;
  }

  private async trackedFiles(): Promise<Record<string, string>> {
    const files: Record<string, string> = {
      'character.json': await readFile(join(this.path, 'character.json'), 'utf8'),
    };
    let names: string[] = [];
    try {
      names = (await readdir(join(this.path, 'parts'))).filter((name) => name.endsWith('.json')).sort();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    for (const name of names) files[`parts/${name}`] = await readFile(join(this.path, 'parts', name), 'utf8');
    if (await pathExists(join(this.path, 'bt.json'))) files['bt.json'] = await readFile(join(this.path, 'bt.json'), 'utf8');
    return files;
  }

  private operationChanges(operation: WorkspaceOperation, applied: AppliedOperation, previous?: CharacterBundle): ContentChange[] {
    const bundle = applied.bundle;
    switch (operation.kind) {
      case 'upsert_part':
        return [{ path: `parts/${operation.part.id}.json`, content: canonicalStringify(bundle.parts[operation.part.id]) }];
      case 'patch_part_region':
      case 'patch_part_anchor':
      case 'import_png':
        return [{ path: `parts/${operation.partId}.json`, content: canonicalStringify(bundle.parts[operation.partId]) }];
      case 'patch_clip':
      case 'patch_action_events':
      case 'patch_clip_rules': {
        const { parts: _parts, ...character } = bundle;
        return [{ path: 'character.json', content: canonicalStringify(character) }];
      }
      case 'patch_compose_motion': {
        const { parts: _parts, ...character } = bundle;
        const changes: ContentChange[] = [{ path: 'character.json', content: canonicalStringify(character) }];
        const partIds = new Set<string>();
        if (operation.patch.vfxPart) partIds.add(operation.patch.vfxPart.id);
        for (const partId of Object.keys(operation.patch.visibility ?? {})) {
          if (Object.hasOwn(bundle.parts, partId) && operation.patch.vfxPart?.id !== partId) partIds.add(partId);
        }
        for (const partId of [...partIds].sort()) {
          changes.push({ path: `parts/${partId}.json`, content: canonicalStringify(bundle.parts[partId]) });
        }
        for (const partId of Object.keys(previous?.parts ?? {}).sort()) {
          if (!Object.hasOwn(bundle.parts, partId)) changes.push({ path: `parts/${partId}.json`, content: null });
        }
        return changes;
      }
      case 'import_aseprite': {
        const { parts: _parts, ...character } = bundle;
        const imported = applied.result as AsepriteImport;
        return [
          { path: 'character.json', content: canonicalStringify(character) },
          ...imported.parts.map((part) => ({ path: `parts/${part.id}.json`, content: canonicalStringify(bundle.parts[part.id]) })),
        ];
      }
      case 'set_tree':
        return [{ path: 'bt.json', content: canonicalStringify(operation.tree) }];
    }
  }

  async mutate<T>(operation: WorkspaceOperation, options: MutateOptions = {}): Promise<MutationResult<T> | DryRunResult<T>> {
    const currentRevision = this.revision;
    checkExpected(options.expectedRevision, currentRevision);
    const before = this.readBundle();
    const applied = applyWorkspaceOperation(before, operation, options);
    const validation = validateWorkspaceBundle(applied.bundle, options);
    if (!validation.ok) throw new WorkspaceError('VALIDATION_FAILED', 'workspace mutation failed validation', { issues: validation.issues });
    const contentChanges = this.operationChanges(operation, applied, before);
    const planned = await describeChanges(this.path, contentChanges);
    if (options.dryRun === true) {
      return { dryRun: true, revision: currentRevision, planned, warnings: applied.warnings, result: applied.result as T };
    }
    const changes = await commitFiles(this.path, currentRevision, contentChanges, this.onCommitPhase);
    return { dryRun: false, revision: currentRevision + 1, changes, warnings: applied.warnings, result: applied.result as T };
  }

  upsertPart(part: PartAsset, options: MutateOptions = {}): Promise<MutationResult<PartAsset> | DryRunResult<PartAsset>> {
    return this.mutate({ kind: 'upsert_part', part }, options);
  }

  patchPartRegion(
    partId: string,
    patch: RegionPatch,
    options: MutateOptions = {},
  ): Promise<MutationResult<PartAsset> | DryRunResult<PartAsset>> {
    return this.mutate({ kind: 'patch_part_region', partId, patch }, options);
  }

  patchPartAnchor(
    partId: string,
    delta: { x: number; y: number },
    options: MutateOptions & { variant?: string } = {},
  ): Promise<MutationResult<PartAsset> | DryRunResult<PartAsset>> {
    return this.mutate({ kind: 'patch_part_anchor', partId, delta, variant: options.variant }, options);
  }

  patchClip(
    clipId: string,
    op: ClipFrameOp,
    options: MutateOptions = {},
  ): Promise<MutationResult<ClipSpec> | DryRunResult<ClipSpec>> {
    return this.mutate({ kind: 'patch_clip', clipId, op }, options);
  }

  patchActionEvents(
    actionId: string,
    events: ActionEvent[],
    options: MutateOptions = {},
  ): Promise<MutationResult<ActionSpec> | DryRunResult<ActionSpec>> {
    return this.mutate({ kind: 'patch_action_events', actionId, events }, options);
  }

  patchClipRules(
    actionId: string,
    clipRules: ClipRule[],
    options: MutateOptions = {},
  ): Promise<MutationResult<ActionSpec> | DryRunResult<ActionSpec>> {
    return this.mutate({ kind: 'patch_clip_rules', actionId, clipRules }, options);
  }

  patchComposeMotion(
    actionId: string,
    patch: ComposeMotionPatch,
    options: MutateOptions = {},
  ): Promise<MutationResult<{ actionId: string; clipId: string; frameCount: number; eventIds: string[]; vfxPartId?: string }> | DryRunResult<{ actionId: string; clipId: string; frameCount: number; eventIds: string[]; vfxPartId?: string }>> {
    return this.mutate({ kind: 'patch_compose_motion', actionId, patch }, options);
  }

  importPng(
    partId: string,
    bytes: Uint8Array,
    options: MutateOptions & { mode: 'concept'; concept: ConceptImportOptions; symbols?: Record<string, RGBA> },
  ): Promise<MutationResult<ConceptPngImportResult> | DryRunResult<ConceptPngImportResult>>;
  importPng(
    partId: string,
    bytes: Uint8Array,
    options?: MutateOptions & { symbols?: Record<string, RGBA>; mode?: 'exact'; concept?: never },
  ): Promise<MutationResult<ExactPngImportResult> | DryRunResult<ExactPngImportResult>>;
  importPng(
    partId: string,
    bytes: Uint8Array,
    options?: MutateOptions & { symbols?: Record<string, RGBA>; mode?: 'exact' | 'concept'; concept?: ConceptImportOptions },
  ): Promise<MutationResult<PngImportResult> | DryRunResult<PngImportResult>>;
  importPng(
    partId: string,
    bytes: Uint8Array,
    options: MutateOptions & { symbols?: Record<string, RGBA>; mode?: 'exact' | 'concept'; concept?: ConceptImportOptions } = {},
  ): Promise<MutationResult<PngImportResult> | DryRunResult<PngImportResult>> {
    return this.mutate(
      { kind: 'import_png', partId, bytes, symbols: options.symbols, mode: options.mode, concept: options.concept },
      options,
    );
  }

  importAseprite(
    bytes: Uint8Array,
    options: MutateOptions & { mode?: 'append' | 'replace' } = {},
  ): Promise<MutationResult<AsepriteImport> | DryRunResult<AsepriteImport>> {
    return this.mutate({ kind: 'import_aseprite', bytes, mode: options.mode }, options);
  }

  setTree(tree: BehaviorTreeSpec, options: MutateOptions = {}): Promise<MutationResult<BehaviorTreeSpec> | DryRunResult<BehaviorTreeSpec>> {
    return this.mutate({ kind: 'set_tree', tree }, options);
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
    const validation = validateWorkspaceBundle(bundleFromFiles(snapshot), options);
    if (!validation.ok) throw new WorkspaceError('VALIDATION_FAILED', 'checkpoint restore failed validation', { issues: validation.issues });
    const planned = await describeChanges(this.path, changes);
    if (options.dryRun === true) {
      return { dryRun: true, revision: currentRevision, planned, warnings: [], result: { restored: meta } };
    }
    const committed = await commitFiles(this.path, currentRevision, changes, this.onCommitPhase);
    return { dryRun: false, revision: currentRevision + 1, changes: committed, warnings: [], result: { restored: meta } };
  }

  renderPreview(options: PreviewOptions): PreviewResult {
    return renderWorkspacePreview(this.readBundle(), this.revision, options);
  }
}

export { decodeGridFromPng, decodePng, encodePng } from './png.ts';
export { validateWorkspaceBundle } from './validate.ts';
export type { WorkspaceIssue, WorkspaceValidation } from './validate.ts';
export type { PreviewOptions, PreviewResult, Rect, SpatialManifest } from './manifest.ts';
export type { ClipFrameOp, ConceptImportOptions, RegionPatch, TimeOffsetWarning, WorkspaceOperation } from './patch.ts';
export { WorkspaceError } from './transaction.ts';
export type { CommitPhase, FileChange, MutateOptions, WorkspaceErrorCode } from './transaction.ts';
export { readBakedBuild, writeBuild } from './build.ts';
