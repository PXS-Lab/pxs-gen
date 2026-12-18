import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import { CharacterWorkspace, WorkspaceError, writeBuild } from '@pxs-gen/workspace';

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

export interface ParsedCommandArgs {
  positionals: string[];
  values: Map<string, string>;
  booleans: Set<string>;
}

const COMMAND_FLAGS: Record<string, { values: string[]; booleans?: string[] }> = {
  validate: { values: [], booleans: ['--strict'] },
  render: { values: ['--action', '--frame', '--out'] },
  build: { values: ['--out'] },
  checkpoint: { values: ['--message'] },
  undo: { values: [] },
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
      EXTENSION_INVALID: true,
      ACTION_UNKNOWN: true,
      EXPORT_OUT_NOT_EMPTY: true,
      GIF_PALETTE_EXCEEDED: true,
      ZIP_TOO_LARGE: true,
      OUTPUT_PATH_REFUSED: true,
      SHEET_INVALID: true,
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

export function parseArgs(args: readonly string[], valueFlags: string[], booleanFlags: string[] = []): {
  values: Map<string, string>;
  booleans: Set<string>;
} {
  const { values, booleans } = parseCommandArgs(args, { values: valueFlags, booleans: booleanFlags });
  return { values, booleans };
}

export function parseCommandArgs(
  args: readonly string[],
  options: { values?: readonly string[]; booleans?: readonly string[] } = {},
): ParsedCommandArgs {
  const valueFlags = options.values ?? [];
  const booleanFlags = options.booleans ?? [];
  const positionals: string[] = [];
  const values = new Map<string, string>();
  const booleans = new Set<string>();
  const seen = new Set<string>();
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === undefined) continue;
    if (booleanFlags.includes(argument)) {
      if (seen.has(argument)) throw new CliError('USAGE', `duplicate flag ${argument}`, null, 1);
      seen.add(argument);
      booleans.add(argument);
      continue;
    }
    if (valueFlags.includes(argument)) {
      const value = args[index + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new CliError('USAGE', `missing value for ${argument}`, null, 1);
      }
      if (seen.has(argument)) throw new CliError('USAGE', `duplicate flag ${argument}`, null, 1);
      seen.add(argument);
      values.set(argument, value);
      index += 1;
      continue;
    }
    if (argument.startsWith('--')) throw new CliError('USAGE', `unknown flag "${argument}"`, null, 1);
    positionals.push(argument);
  }
  return { positionals, values, booleans };
}

function required(values: Map<string, string>, flag: string): string {
  const value = values.get(flag);
  if (value === undefined) throw new CliError('USAGE', `missing required flag ${flag}`, null, 1);
  return value;
}

function requiredNumber(values: Map<string, string>, flag: string, integer = false): number {
  const text = required(values, flag);
  const value = Number(text);
  if ((integer && !Number.isSafeInteger(value)) || !Number.isFinite(value)) {
    throw new CliError('INPUT_INVALID', `${flag} must be ${integer ? 'a safe integer' : 'a finite number'}`);
  }
  return value;
}

export async function runWorkspaceCommand(command: string, args: readonly string[]): Promise<WorkspaceCommandResult> {
  const flags = COMMAND_FLAGS[command];
  if (flags === undefined) throw new CliError('USAGE', `unknown command "${command}"`, null, 1);
  const { positionals, values, booleans } = parseCommandArgs(args, flags);
  if (positionals.length !== 1) {
    throw new CliError('USAGE', `${command} requires exactly one workspace directory`, null, 1);
  }
  const workspace = await CharacterWorkspace.open(positionals[0]!);

  switch (command) {
    case 'validate': {
      const validation = workspace.validate({ strict: booleans.has('--strict') });
      return { result: validation, exitCode: validation.ok ? 0 : 3 };
    }
    case 'render': {
      const action = required(values, '--action');
      const frame = requiredNumber(values, '--frame', true);
      if (frame < 0) throw new CliError('INPUT_INVALID', '--frame must be a non-negative safe integer');
      const out = required(values, '--out');
      const preview = workspace.renderPreview({ mode: 'single', actionId: action, frameIndex: frame });
      await mkdir(dirname(out), { recursive: true });
      await writeFile(out, preview.png);
      return { result: preview.manifest, exitCode: 0 };
    }
    case 'build':
      return { result: await writeBuild(workspace, required(values, '--out')), exitCode: 0 };
    case 'checkpoint':
      return { result: await workspace.checkpoint(required(values, '--message')), exitCode: 0 };
    case 'undo':
      return { result: await workspace.undo(), exitCode: 0 };
    default:
      throw new CliError('USAGE', `unknown command "${command}"`, null, 1);
  }
}
