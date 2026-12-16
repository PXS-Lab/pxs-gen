import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { canonicalStringify } from '@pxs-gen/protocol';
import { CharacterWorkspace, WorkspaceError, writeBuild } from '@pxs-gen/workspace';
import type { BuildOutputs, FileChange, PreviewOptions } from '@pxs-gen/workspace';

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

const COMMON_VALUES = ['--workspace', '--expected-revision'];
const COMMAND_FLAGS: Record<string, { values: string[]; booleans?: string[] }> = {
  validate: { values: [] },
  render: {
    values: ['--mode', '--out', '--manifest', '--part', '--action', '--frame', '--scale', '--facing', '--overlay'],
    booleans: ['--hide-equipment', '--dry-run'],
  },
  build: { values: ['--out'], booleans: ['--dry-run'] },
  checkpoint: { values: ['--name'], booleans: ['--dry-run'] },
  undo: { values: ['--id'], booleans: ['--dry-run'] },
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
  if (error instanceof WorkspaceError) {
    if (error.code === 'VALIDATION_FAILED') {
      return { code: error.code, message: error.message, details: error.details ?? null, exitCode: 3 };
    }
    const inputErrorCodes: Record<string, true> = {
      WORKSPACE_INVALID: true,
      PNG_INVALID: true,
      IMPORT_INPUT_INVALID: true,
      TEMPLATE_UNKNOWN: true,
    };
    return {
      code: error.code,
      message: error.message,
      details: error.details ?? null,
      exitCode: Object.hasOwn(inputErrorCodes, error.code) ? 2 : 4,
    };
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

function facing(value: string): 'e' | 'w' {
  if (value !== 'e' && value !== 'w') throw new CliError('INPUT_INVALID', `unknown facing "${value}"`);
  return value;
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
    result: { dryRun: true, revision: workspace.revision, planned: outputPlan(files), result },
    exitCode: 0,
  };
}

async function renderPreview(
  workspace: CharacterWorkspace,
  values: Map<string, string>,
  booleans: Set<string>,
  dryRun: boolean,
): Promise<WorkspaceCommandResult> {
  const rawMode = required(values, '--mode');
  if (rawMode !== 'single' && rawMode !== 'inspect') {
    throw new CliError('INPUT_INVALID', '--mode must be single or inspect');
  }
  const mode: PreviewOptions['mode'] = rawMode;
  const out = required(values, '--out');
  const manifestPath = values.get('--manifest');
  const rawFacing = values.get('--facing');
  const overlayNames = values.get('--overlay')?.split(',');
  if (overlayNames?.some((name) => !['ground', 'center', 'anchors'].includes(name))) {
    throw new CliError('INPUT_INVALID', '--overlay contains an unknown overlay');
  }
  const options: PreviewOptions = {
    mode,
    partId: values.get('--part'),
    actionId: values.get('--action'),
    frameIndex: numberFlag(values, '--frame'),
    scale: numberFlag(values, '--scale'),
    facing: rawFacing === undefined ? undefined : facing(rawFacing),
    hideEquipment: booleans.has('--hide-equipment'),
    overlays: overlayNames === undefined ? undefined : {
      ground: overlayNames.includes('ground'),
      center: overlayNames.includes('center'),
      anchors: overlayNames.includes('anchors'),
    },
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
    const source = join(out, 'character.json');
    const buildPath = join(out, 'character.build.json');
    const files: OutputFile[] = [
      { path: source, content: await readFile(built.source) },
      { path: buildPath, content: await readFile(built.build) },
    ];
    const result: BuildOutputs = { source, build: buildPath };
    return dryRunOutputs(workspace, files, result);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

export async function runWorkspaceCommand(command: string, args: readonly string[]): Promise<WorkspaceCommandResult> {
  const flags = COMMAND_FLAGS[command];
  if (flags === undefined) throw new CliError('USAGE', `unknown command "${command}"`, null, 1);
  const parsed = parseArgs(args, [...COMMON_VALUES, ...flags.values], flags.booleans ?? []);
  const { values, booleans } = parsed;
  const workspacePath = required(values, '--workspace');
  const expectedRevision = numberFlag(values, '--expected-revision', true);
  const dryRun = booleans.has('--dry-run');
  const workspace = await openWorkspace(workspacePath, expectedRevision);
  const options = { expectedRevision, dryRun };

  switch (command) {
    case 'validate': {
      const validation = workspace.validate();
      return { result: validation, exitCode: validation.ok ? 0 : 3 };
    }
    case 'render':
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
