import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { canonicalStringify } from '@pxs-gen/protocol';
import type { DirectionId, PartAsset, RGBA } from '@pxs-gen/protocol';
import { BtError, RuntimeError } from '@pxs-gen/runtime';
import type { BehaviorTreeSpec } from '@pxs-gen/runtime';
import { BakeryError, bakeCharacter, bakeWorkspaceFiles, composeProceduralMotion, validateBakeSpec, type MotionSpec } from '@pxs-gen/bakery';
import { AsepriteError, CraftError, ImportError, exportBundleAseprite, type CraftTier } from '@pxs-gen/craft';
import { CharacterWorkspace, WorkspaceError, writeBuild } from '@pxs-gen/workspace';
import type { ClipFrameOp, ConceptImportOptions, FileChange, PreviewOptions, RegionPatch } from '@pxs-gen/workspace';

export interface CliFailure {
  code: string;
  message: string;
  details: unknown;
  exitCode: number;
}

export interface WorkspaceCommandResult {
  result: unknown;
  exitCode: number;
}

interface ParsedArgs {
  values: Map<string, string>;
  booleans: Set<string>;
}

interface OutputFile {
  path: string;
  content: string | Uint8Array;
}

const DIRECTIONS: readonly DirectionId[] = ['e', 'w', 'n', 's', 'ne', 'nw', 'se', 'sw'];
const COMMON_VALUES = ['--workspace', '--expected-revision'];
const COMMAND_FLAGS: Record<string, { values: string[]; booleans?: string[] }> = {
  'upsert-part': { values: ['--file'] },
  'patch-part-region': { values: ['--part', '--patch', '--variant', '--bounds', '--anchor-dx', '--anchor-dy'] },
  'patch-part-anchor': { values: ['--part', '--dx', '--dy', '--variant'] },
  'patch-clip': { values: ['--clip', '--op'] },
  'import-png': {
    values: ['--part', '--file', '--symbols', '--mode', '--target-size', '--allowed-slots', '--color-mode'],
    booleans: ['--no-craft'],
  },
  'export-aseprite': { values: ['--out', '--action', '--facing'] },
  'import-aseprite': { values: ['--file', '--mode'] },
  'audit-craft': { values: [], booleans: ['--strict', '--json'] },
  'bake-character': { values: ['--spec', '--out', '--facing'], booleans: ['--no-craft'] },
  'compose-motion': { values: ['--spec'] },
  'set-tree': { values: ['--file'] },
  validate: { values: [], booleans: ['--strict', '--craft'] },
  'render-preview': {
    values: ['--mode', '--out', '--manifest', '--part', '--action', '--frame', '--scale', '--facing', '--overlay'],
    booleans: ['--hide-equipment'],
  },
  build: { values: ['--out'] },
  checkpoint: { values: ['--name'] },
  undo: { values: ['--id'] },
};

export class CliError extends Error {
  readonly code: string;
  readonly details: unknown;
  readonly exitCode: number;

  constructor(code: string, message: string, details: unknown = null, exitCode = 2) {
    super(message);
    this.name = 'CliError';
    this.code = code;
    this.details = details;
    this.exitCode = exitCode;
  }
}

export function cliError(error: unknown): CliFailure {
  if (error instanceof CliError) {
    return { code: error.code, message: error.message, details: error.details, exitCode: error.exitCode };
  }
  if (error instanceof BakeryError) {
    return {
      code: error.code, message: error.message, details: error.details ?? null,
      exitCode: error.code === 'BAKE_CRAFT_FAILED' || error.code === 'BAKE_CEL_SPECKLE' ? 3 : 2,
    };
  }
  if (error instanceof AsepriteError) {
    return { code: error.code, message: error.message, details: error.details ?? null, exitCode: 2 };
  }
  if (error instanceof CraftError || error instanceof ImportError) {
    return {
      code: error.code, message: error.message, details: error.details ?? null,
      exitCode: error.code === 'CRAFT_GATE_FAILED' ? 3 : 2,
    };
  }
  if (error instanceof WorkspaceError) {
    if (error.code === 'VALIDATION_FAILED') {
      const issues = error.details && typeof error.details === 'object' && 'issues' in error.details
        ? error.details.issues
        : null;
      if (Array.isArray(issues) && issues.some((issue) => issue && typeof issue === 'object' && 'code' in issue && issue.code === 'BT_TREE_INVALID')) {
        return { code: 'BT_TREE_INVALID', message: error.message, details: error.details ?? null, exitCode: 2 };
      }
      return { code: error.code, message: error.message, details: error.details ?? null, exitCode: 3 };
    }
    if (error.code === 'CRAFT_GATE_FAILED') {
      return { code: error.code, message: error.message, details: error.details ?? null, exitCode: 3 };
    }
    const inputErrorCodes: Record<string, true> = {
      WORKSPACE_INVALID: true,
      PNG_INVALID: true,
      IMPORT_INPUT_INVALID: true,
      IMPORT_EMPTY: true,
      IMPORT_SLOT_UNKNOWN: true,
      IMPORT_SLOT_UNDEFINED: true,
      IMPORT_SYMBOL_EXHAUSTED: true,
      IMPORT_NORMALIZE_UNSTABLE: true,
      CRAFT_INPUT_INVALID: true,
      CRAFT_FRAME_EMPTY: true,
      CRAFT_LUT_MISS: true,
    };
    const exitCode = Object.hasOwn(inputErrorCodes, error.code) ? 2 : 4;
    return { code: error.code, message: error.message, details: error.details ?? null, exitCode };
  }
  if (error instanceof BtError) {
    return { code: error.code, message: error.message, details: null, exitCode: error.code === 'BT_UNKNOWN_VOCAB' ? 3 : 2 };
  }
  if (error instanceof RuntimeError) {
    return { code: error.code, message: error.message, details: null, exitCode: 2 };
  }
  return {
    code: 'INTERNAL_ERROR',
    message: error instanceof Error ? error.message : String(error),
    details: null,
    exitCode: 2,
  };
}

export function parseArgs(args: readonly string[], valueFlags: string[], booleanFlags: string[] = []): ParsedArgs {
  const values = new Map<string, string>();
  const booleans = new Set<string>();
  const seen = new Set<string>();
  for (let index = 0; index < args.length; index += 1) {
    const flag = args[index];
    if (booleanFlags.includes(flag)) {
      if (seen.has(flag)) throw new CliError('USAGE', `duplicate flag ${flag}`, null, 1);
      seen.add(flag);
      booleans.add(flag);
      continue;
    }
    if (!valueFlags.includes(flag)) throw new CliError('USAGE', `unknown flag "${flag}"`, null, 1);
    const value = args[index + 1];
    if (value === undefined || value.startsWith('--')) throw new CliError('USAGE', `missing value for ${flag}`, null, 1);
    if (seen.has(flag)) throw new CliError('USAGE', `duplicate flag ${flag}`, null, 1);
    seen.add(flag);
    values.set(flag, value);
    index += 1;
  }
  return { values, booleans };
}

export async function readJson(path: string, label: string): Promise<unknown> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    throw new CliError('INPUT_INVALID', `cannot read ${label} file "${path}"`, {
      path,
      cause: error instanceof Error ? error.message : String(error),
    });
  }
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new CliError('INPUT_INVALID', `malformed JSON in ${label} file "${path}"`, {
      path,
      cause: error instanceof Error ? error.message : String(error),
    });
  }
}

function required(values: Map<string, string>, flag: string): string {
  const value = values.get(flag);
  if (value === undefined) throw new CliError('USAGE', `missing required flag ${flag}`, null, 1);
  return value;
}

function numberFlag(values: Map<string, string>, flag: string, integer = false): number | undefined {
  const text = values.get(flag);
  if (text === undefined) return undefined;
  const value = Number(text);
  if ((integer && !Number.isSafeInteger(value)) || !Number.isFinite(value)) {
    throw new CliError('INPUT_INVALID', `${flag} must be ${integer ? 'a safe integer' : 'a finite number'}`);
  }
  return value;
}

function direction(value: string): DirectionId {
  if (!DIRECTIONS.includes(value as DirectionId)) throw new CliError('INPUT_INVALID', `unknown facing "${value}"`);
  return value as DirectionId;
}

async function regionPatch(path: string, values: Map<string, string>): Promise<RegionPatch> {
  const value = await readJson(path, 'patch');
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new CliError('INPUT_INVALID', 'patch file must contain an object');
  }
  const patch = value as Record<string, unknown>;
  const bounds = values.get('--bounds') ?? 'strict';
  if (bounds !== 'strict' && bounds !== 'clip') throw new CliError('INPUT_INVALID', '--bounds must be strict or clip');
  const variant = values.get('--variant');
  const dx = numberFlag(values, '--anchor-dx');
  const dy = numberFlag(values, '--anchor-dy');
  if ((dx === undefined) !== (dy === undefined)) throw new CliError('USAGE', '--anchor-dx and --anchor-dy must be used together', null, 1);
  // The kernel owns patch shape, bounds and grid semantics.
  return {
    row: patch.row as number,
    col: patch.col as number,
    rows: patch.rows as string[],
    boundsMode: bounds,
    variant,
    anchorDelta: dx === undefined || dy === undefined ? undefined : { x: dx, y: dy },
  };
}

async function clipOperation(path: string): Promise<ClipFrameOp> {
  const value = await readJson(path, 'clip operation');
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new CliError('INPUT_INVALID', 'clip operation must contain an object');
  }
  const operation = value as Record<string, unknown>;
  if (!['insert_frame', 'delete_frame', 'reorder_frame', 'set_duration', 'replace_frames'].includes(String(operation.op))) {
    throw new CliError('INPUT_INVALID', 'clip operation must have a supported op');
  }
  // Frame contents and indices are validated by the workspace mutation gate.
  return value as unknown as ClipFrameOp;
}

async function symbolTable(path: string | undefined): Promise<Record<string, RGBA> | undefined> {
  if (path === undefined) return undefined;
  const value = await readJson(path, 'symbols');
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new CliError('INPUT_INVALID', 'symbols file must contain an object');
  }
  for (const [symbol, rgba] of Object.entries(value)) {
    if (!Array.isArray(rgba) || rgba.length !== 4 || !rgba.every((channel) => Number.isInteger(channel) && channel >= 0 && channel <= 255)) {
      throw new CliError('INPUT_INVALID', `symbol "${symbol}" must map to four RGBA bytes`);
    }
  }
  return value as Record<string, RGBA>;
}

async function openWorkspace(path: string, expectedRevision: number | undefined): Promise<CharacterWorkspace> {
  const workspace = await CharacterWorkspace.open(path);
  if (expectedRevision !== undefined && workspace.revision !== expectedRevision) {
    throw new WorkspaceError('STALE_REVISION', 'workspace revision does not match --expected-revision', {
      expected: expectedRevision,
      actual: workspace.revision,
    });
  }
  return workspace;
}

function outputPlan(files: OutputFile[]): FileChange[] {
  return [...files].sort((left, right) => left.path < right.path ? -1 : left.path > right.path ? 1 : 0).map((file) => ({
    path: file.path,
    kind: existsSync(file.path) ? 'update' : 'create',
    sha256: createHash('sha256').update(file.content).digest('hex'),
  }));
}

function dryRunOutputs(workspace: CharacterWorkspace, files: OutputFile[], result: unknown): WorkspaceCommandResult {
  return {
    result: { dryRun: true, revision: workspace.revision, planned: outputPlan(files), warnings: [], result },
    exitCode: 0,
  };
}

async function renderPreview(workspace: CharacterWorkspace, values: Map<string, string>, booleans: Set<string>, dryRun: boolean): Promise<WorkspaceCommandResult> {
  const mode = required(values, '--mode');
  if (mode !== 'single' && mode !== 'part_aligned' && mode !== 'inspect') {
    throw new CliError('INPUT_INVALID', '--mode must be single, part_aligned or inspect');
  }
  const out = required(values, '--out');
  const manifestPath = values.get('--manifest');
  const part = values.get('--part');
  const action = values.get('--action');
  const facingValue = values.get('--facing');
  const facing = facingValue === undefined ? undefined : direction(facingValue);
  const frameIndex = numberFlag(values, '--frame');
  const scale = numberFlag(values, '--scale');
  const overlayNames = values.get('--overlay')?.split(',');
  const overlays = overlayNames === undefined ? undefined : {
    ground: overlayNames.includes('ground'),
    center: overlayNames.includes('center'),
    sockets: overlayNames.includes('sockets'),
    anchors: overlayNames.includes('anchors'),
    volumes: overlayNames.includes('volumes'),
  };
  if (overlayNames?.some((name) => !['ground', 'center', 'sockets', 'anchors', 'volumes'].includes(name))) {
    throw new CliError('INPUT_INVALID', '--overlay contains an unknown overlay');
  }
  const options: PreviewOptions = {
    mode,
    partId: part,
    actionId: action,
    frameIndex,
    scale,
    facing,
    hideEquipment: booleans.has('--hide-equipment'),
    overlays,
  };
  const preview = workspace.renderPreview(options);
  const files: OutputFile[] = [{ path: out, content: preview.png }];
  if (manifestPath !== undefined) files.push({ path: manifestPath, content: canonicalStringify(preview.manifest) });
  if (dryRun) return dryRunOutputs(workspace, files, preview.manifest);

  for (const file of files) {
    await mkdir(dirname(file.path), { recursive: true });
    await writeFile(file.path, file.content);
  }
  return { result: preview.manifest, exitCode: 0 };
}

async function build(workspace: CharacterWorkspace, out: string, dryRun: boolean): Promise<WorkspaceCommandResult> {
  if (!dryRun) return { result: await writeBuild(workspace, out), exitCode: 0 };
  const temp = await mkdtemp(join(tmpdir(), 'pxs-gen-build-'));
  try {
    const built = await writeBuild(workspace, temp);
    const files: OutputFile[] = [
      { path: join(out, 'character.source.json'), content: await readFile(built.source) },
      { path: join(out, 'character.baked.json'), content: await readFile(built.baked) },
    ];
    return dryRunOutputs(workspace, files, { source: files[0].path, baked: files[1].path });
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

export async function runWorkspaceCommand(command: string, args: readonly string[]): Promise<WorkspaceCommandResult> {
  const flags = COMMAND_FLAGS[command];
  if (flags === undefined) throw new CliError('USAGE', `unknown command "${command}"`, null, 1);
  const parsed = parseArgs(args, [...COMMON_VALUES, ...flags.values], ['--dry-run', ...(flags.booleans ?? [])]);
  const { values, booleans } = parsed;
  if (command === 'bake-character') {
    const raw = await readJson(required(values, '--spec'), 'rig spec');
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      throw new BakeryError('BAKE_INPUT_INVALID', 'rig spec must contain an object');
    }
    const facing = values.get('--facing');
    if (facing !== undefined && facing !== '4dir' && facing !== '8dir') {
      throw new BakeryError('BAKE_INPUT_INVALID', '--facing must be 4dir or 8dir');
    }
    const specInput = { ...(raw as Record<string, unknown>), ...(facing === undefined ? {} : { facing }) };
    const spec = validateBakeSpec(specInput);
    const baked = bakeCharacter(spec, { craft: !booleans.has('--no-craft') });
    const workspace = await CharacterWorkspace.create(required(values, '--out'), bakeWorkspaceFiles(baked, spec));
    return {
      result: {
        revision: workspace.revision,
        hash: baked.hash,
        timingMs: baked.timingMs,
        craft: baked.craft,
        cel: baked.cel,
      },
      exitCode: 0,
    };
  }
  const workspacePath = required(values, '--workspace');
  const expectedRevision = numberFlag(values, '--expected-revision', true);
  const dryRun = booleans.has('--dry-run');
  const workspace = await openWorkspace(workspacePath, expectedRevision);
  const options = { expectedRevision, dryRun };

  switch (command) {
    case 'upsert-part': {
      const part = await readJson(required(values, '--file'), 'part');
      return { result: await workspace.upsertPart(part as PartAsset, options), exitCode: 0 };
    }
    case 'patch-part-region':
      return {
        result: await workspace.patchPartRegion(required(values, '--part'), await regionPatch(required(values, '--patch'), values), options),
        exitCode: 0,
      };
    case 'patch-part-anchor': {
      const dx = numberFlag(values, '--dx');
      const dy = numberFlag(values, '--dy');
      if (dx === undefined || dy === undefined) throw new CliError('USAGE', '--dx and --dy are required', null, 1);
      return {
        result: await workspace.patchPartAnchor(required(values, '--part'), { x: dx, y: dy }, { ...options, variant: values.get('--variant') }),
        exitCode: 0,
      };
    }
    case 'patch-clip':
      return { result: await workspace.patchClip(required(values, '--clip'), await clipOperation(required(values, '--op')), options), exitCode: 0 };
    case 'import-png': {
      const path = required(values, '--file');
      let bytes: Uint8Array;
      try {
        bytes = await readFile(path);
      } catch (error) {
        throw new CliError('INPUT_INVALID', `cannot read PNG file "${path}"`, { path, cause: error instanceof Error ? error.message : String(error) });
      }
      const rawMode = values.get('--mode');
      if (rawMode !== undefined && rawMode !== 'exact' && rawMode !== 'concept') {
        throw new CliError('INPUT_INVALID', '--mode must be exact or concept');
      }
      const rawTarget = values.get('--target-size');
      let targetSize: CraftTier | undefined;
      if (rawTarget !== undefined) {
        const parsed = Number(rawTarget);
        if (!Number.isSafeInteger(parsed) || ![48, 72, 128, 256].includes(parsed)) {
          throw new CliError('INPUT_INVALID', '--target-size must be 48, 72, 128 or 256');
        }
        targetSize = parsed as CraftTier;
      }
      const rawColorMode = values.get('--color-mode');
      if (rawColorMode !== undefined && rawColorMode !== 'palette' && rawColorMode !== 'adaptive') {
        throw new CliError('INPUT_INVALID', '--color-mode must be palette or adaptive');
      }
      const allowedText = values.get('--allowed-slots');
      const allowedSlots = allowedText === undefined ? undefined : allowedText.split(',');
      const noCraft = booleans.has('--no-craft');
      const conceptOnly = targetSize !== undefined || allowedSlots !== undefined || rawColorMode !== undefined || noCraft;
      let concept: ConceptImportOptions | undefined;
      if (rawMode === 'concept') {
        if (targetSize === undefined) throw new CliError('INPUT_INVALID', '--target-size is required with --mode concept');
        concept = {
          targetSize,
          allowedSlots,
          colorMode: rawColorMode,
          craft: noCraft ? false : undefined,
        };
      } else if (conceptOnly) {
        throw new CliError('INPUT_INVALID', 'concept flags require --mode concept');
      }
      return {
        result: await workspace.importPng(required(values, '--part'), bytes, {
          ...options,
          symbols: await symbolTable(values.get('--symbols')),
          mode: rawMode,
          concept,
        }),
        exitCode: 0,
      };
    }
    case 'export-aseprite': {
      const out = required(values, '--out');
      const actionId = required(values, '--action');
      const rawFacing = values.get('--facing');
      const facing = rawFacing === undefined ? undefined : direction(rawFacing);
      const bytes = exportBundleAseprite(workspace.readBundle(), { actionId, facing });
      const sha256 = createHash('sha256').update(bytes).digest('hex');
      if (dryRun) return dryRunOutputs(workspace, [{ path: out, content: bytes }], { sha256 });
      await mkdir(dirname(out), { recursive: true });
      await writeFile(out, bytes);
      return { result: { bytes: Buffer.from(bytes).toString('base64'), sha256 }, exitCode: 0 };
    }
    case 'import-aseprite': {
      const file = required(values, '--file');
      let bytes: Uint8Array;
      try {
        bytes = await readFile(file);
      } catch (error) {
        throw new CliError('INPUT_INVALID', `cannot read Aseprite file "${file}"`, {
          file, cause: error instanceof Error ? error.message : String(error),
        });
      }
      const mode = values.get('--mode') ?? 'replace';
      if (mode !== 'append' && mode !== 'replace') {
        throw new CliError('INPUT_INVALID', '--mode must be append or replace');
      }
      return { result: await workspace.importAseprite(bytes, { ...options, mode }), exitCode: 0 };
    }
    case 'audit-craft': {
      if (booleans.has('--strict')) {
        const validation = workspace.validate({ strict: true });
        if (!validation.ok) throw new WorkspaceError('VALIDATION_FAILED', 'workspace validation failed', { issues: validation.issues });
      }
      const audit = workspace.auditCraft();
      if (!audit.passed) throw new WorkspaceError('CRAFT_GATE_FAILED', 'craft audit failed', { audit });
      return { result: audit, exitCode: 0 };
    }
    case 'compose-motion': {
      const raw = await readJson(required(values, '--spec'), 'motion spec');
      const bundle = workspace.readBundle();
      const projection = (bundle.rig.extensions?.['pxs.rig2d'] as {
        defaultProjection?: { pixelsPerUnit?: number };
      } | undefined)?.defaultProjection;
      const pixelsPerUnit = projection?.pixelsPerUnit;
      const patch = composeProceduralMotion(raw as MotionSpec, {
        pixelsPerUnit: typeof pixelsPerUnit === 'number' ? pixelsPerUnit : Number.NaN,
        motionScale: bundle.rig.motionScale,
      });
      return {
        result: await workspace.patchComposeMotion((raw as MotionSpec).actionId, patch, options),
        exitCode: 0,
      };
    }
    case 'set-tree':
      return { result: await workspace.setTree(await readJson(required(values, '--file'), 'tree') as BehaviorTreeSpec, options), exitCode: 0 };
    case 'validate': {
      const validation = workspace.validate({ strict: booleans.has('--strict'), craft: booleans.has('--craft') });
      return { result: validation, exitCode: validation.ok ? 0 : 3 };
    }
    case 'render-preview':
      return renderPreview(workspace, values, booleans, dryRun);
    case 'build':
      return build(workspace, required(values, '--out'), dryRun);
    case 'checkpoint':
      return { result: await workspace.checkpoint(values.get('--name'), options), exitCode: 0 };
    case 'undo':
      return { result: await workspace.undo(values.get('--id'), options), exitCode: 0 };
    default:
      throw new CliError('USAGE', `unknown command "${command}"`, null, 1);
  }
}
