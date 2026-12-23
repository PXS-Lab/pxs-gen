import { WorkspaceError } from '@pxs-gen/workspace';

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
      TEMPLATE_UNKNOWN: true,
      EXTENSION_INVALID: true,
      ACTION_UNKNOWN: true,
      EXPORT_OUT_NOT_EMPTY: true,
      GIF_PALETTE_EXCEEDED: true,
      ZIP_TOO_LARGE: true,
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
