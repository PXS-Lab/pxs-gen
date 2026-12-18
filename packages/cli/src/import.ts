import { realpathSync, readFileSync, statSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';

import {
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  POSE_VARIANTS,
  canonicalStringify,
  validateV2Bundle,
  type CharacterSlot,
  type PoseVariant,
  type V2Bundle,
} from '@pxs-gen/protocol';
import {
  CharacterWorkspace,
  WorkspaceError,
  commitFiles,
  convertPngToParts,
  validateWorkspaceBundle,
  type GuideBackground,
} from '@pxs-gen/workspace';

import { CliError, parseCommandArgs, type WorkspaceCommandResult } from './workspace-commands.ts';

const VALUE_FLAGS = ['--parts', '--poses', '--id', '--ramp', '--bg', '--name-ramp', '--out'];
const BOOLEAN_FLAGS = ['--write', '--fit'];
const SLOTS_BY_NAME: Readonly<Record<string, true>> = Object.fromEntries(
  [...BODY_SLOTS, ...EQUIPMENT_SLOTS].map((slot) => [slot, true]),
);
const POSES_BY_NAME: Readonly<Record<string, true>> = Object.fromEntries(
  POSE_VARIANTS.map((variant) => [variant, true]),
);

export const IMPORT_USAGE = [
  'Usage: pxs-gen import <dir|bundle.json> --parts <slot>=<png>[,...] [--poses <slot>:<variant>=<png>[,...]] [--id <character-id>]',
  '              [--ramp 3|6] [--bg transparent|#rrggbb] [--name-ramp <slot>=<name>[,...]] [--fit] [--out <file>] [--write]',
].join('\n');

export interface ImportRequest {
  target: string;
  parts: { slot: CharacterSlot; path: string }[];
  poses: { slot: CharacterSlot; variant: PoseVariant; path: string }[];
  id: string | undefined;
  ramp: 3 | 6;
  background: GuideBackground;
  rampNames: Partial<Record<CharacterSlot, string>>;
  fit: boolean;
  out: string | undefined;
  write: boolean;
}

function usage(message: string): CliError {
  return new CliError('USAGE', `${message}\n${IMPORT_USAGE}`, null, 1);
}

function parseList(value: string, flag: string): string[] {
  if (value.length === 0) throw usage(`${flag} must not be empty`);
  const items = value.split(',');
  if (items.some((item) => item.length === 0)) throw usage(`${flag} must not contain empty entries`);
  return items;
}

function parseSlot(raw: string, flag: string): CharacterSlot {
  if (!Object.hasOwn(SLOTS_BY_NAME, raw)) {
    throw new WorkspaceError('IMPORT_INPUT_INVALID', `unknown slot "${raw}" in ${flag}`, { slot: raw, flag });
  }
  return raw as CharacterSlot;
}

function parseRamp(value: string | undefined): 3 | 6 {
  if (value === undefined) return 3;
  if (value !== '3' && value !== '6') throw usage('--ramp must be 3 or 6');
  return Number(value) as 3 | 6;
}

function parseBackground(value: string | undefined): GuideBackground {
  if (value === undefined) return 'transparent';
  if (value !== 'transparent' && !/^#[0-9a-fA-F]{6}$/.test(value)) {
    throw usage('--bg must be transparent or #rrggbb');
  }
  return value === 'transparent' ? 'transparent' : (value as `#${string}`);
}

function parseParts(value: string): { slot: CharacterSlot; path: string }[] {
  return parseList(value, '--parts').map((entry) => {
    const separator = entry.indexOf('=');
    if (separator <= 0 || separator === entry.length - 1) {
      throw usage(`invalid --parts entry "${entry}"; expected <slot>=<png>`);
    }
    const slot = parseSlot(entry.slice(0, separator), '--parts');
    return { slot, path: entry.slice(separator + 1) };
  });
}

function parsePoses(value: string): { slot: CharacterSlot; variant: PoseVariant; path: string }[] {
  return parseList(value, '--poses').map((entry) => {
    const separator = entry.indexOf('=');
    const head = entry.slice(0, separator);
    const colon = head.indexOf(':');
    if (separator <= 0 || separator === entry.length - 1 || colon <= 0 || colon === head.length - 1) {
      throw usage(`invalid --poses entry "${entry}"; expected <slot>:<variant>=<png>`);
    }
    const slot = parseSlot(head.slice(0, colon), '--poses');
    const variant = head.slice(colon + 1);
    if (variant === 'default' || !Object.hasOwn(POSES_BY_NAME, variant)) {
      throw new WorkspaceError('IMPORT_INPUT_INVALID', `unknown pose variant "${variant}" in --poses`, {
        slot,
        variant,
      });
    }
    return { slot, variant: variant as PoseVariant, path: entry.slice(separator + 1) };
  });
}

function parseRampNames(value: string): Partial<Record<CharacterSlot, string>> {
  const names: Partial<Record<CharacterSlot, string>> = {};
  for (const entry of parseList(value, '--name-ramp')) {
    const separator = entry.indexOf('=');
    if (separator <= 0 || separator === entry.length - 1) {
      throw usage(`invalid --name-ramp entry "${entry}"; expected <slot>=<name>`);
    }
    names[parseSlot(entry.slice(0, separator), '--name-ramp')] = entry.slice(separator + 1);
  }
  return names;
}

export function parseImportArgs(args: readonly string[]): ImportRequest {
  const { positionals, values, booleans } = parseCommandArgs(args, {
    values: VALUE_FLAGS,
    booleans: BOOLEAN_FLAGS,
  });
  if (positionals.length !== 1) {
    throw usage('import requires exactly one workspace directory or bundle file');
  }
  const target = positionals[0]!;
  const rawParts = values.get('--parts');
  if (rawParts === undefined) throw usage('missing required flag --parts');
  const out = values.get('--out');
  if (out !== undefined && out.length === 0) throw usage('--out must not be empty');
  const id = values.get('--id');
  if (id !== undefined && id.length === 0) throw usage('--id must not be empty');
  const write = booleans.has('--write');
  const fit = booleans.has('--fit');
  if (out !== undefined && write) throw usage('--out and --write cannot be used together');
  if (write && target.endsWith('.json')) {
    throw new WorkspaceError('IMPORT_INPUT_INVALID', '--write requires a workspace directory positional', { target });
  }
  const rawPoses = values.get('--poses');
  const rawRampNames = values.get('--name-ramp');
  return {
    target,
    parts: parseParts(rawParts),
    poses: rawPoses === undefined ? [] : parsePoses(rawPoses),
    id,
    ramp: parseRamp(values.get('--ramp')),
    background: parseBackground(values.get('--bg')),
    rampNames: rawRampNames === undefined ? {} : parseRampNames(rawRampNames),
    fit,
    out,
    write,
  };
}

function readBundleFile(path: string, code: 'IMPORT_INPUT_INVALID' | 'WORKSPACE_INVALID'): V2Bundle {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    throw new WorkspaceError(code, `cannot read bundle "${path}"`, {
      path,
      reason: error instanceof Error ? error.message : String(error),
    });
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch (error) {
    throw new WorkspaceError(code, `bundle "${path}" is not valid JSON`, {
      path,
      reason: error instanceof Error ? error.message : String(error),
    });
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new WorkspaceError(code, `bundle "${path}" must be a JSON object`, { path });
  }
  return parsed as V2Bundle;
}

function readPng(path: string): Uint8Array {
  try {
    return readFileSync(path);
  } catch (error) {
    throw new WorkspaceError('IMPORT_INPUT_INVALID', `cannot read PNG "${path}"`, {
      path,
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}

function canonicalPath(path: string): string {
  const absolute = resolve(path);
  try {
    return realpathSync(absolute);
  } catch {
    try {
      return join(realpathSync(dirname(absolute)), basename(absolute));
    } catch {
      return absolute;
    }
  }
}

function assertOutNotBase(inputPath: string, outPath: string): void {
  let same = canonicalPath(inputPath) === canonicalPath(outPath);
  if (!same) {
    try {
      const input = statSync(inputPath);
      const out = statSync(outPath);
      same = input.dev === out.dev && input.ino === out.ino;
    } catch {
      same = false;
    }
  }
  if (!same) return;
  throw new CliError(
    'INPUT_INVALID',
    '--out must not resolve to the input character.json; use --write for in-place updates',
    { out: outPath, input: inputPath },
    2,
  );
}

function validateBaseShape(base: V2Bundle, path: string): void {
  const validation = validateV2Bundle(base);
  if (validation.ok) return;
  throw new WorkspaceError('WORKSPACE_INVALID', `base bundle "${path}" failed shape validation`, {
    path,
    issues: validation.issues,
  });
}

export async function runImport(request: ImportRequest): Promise<WorkspaceCommandResult> {
  let workspace: CharacterWorkspace | undefined;
  const inputPath = request.target.endsWith('.json')
    ? request.target
    : join(request.target, 'character.json');
  if (request.out !== undefined) assertOutNotBase(inputPath, request.out);

  let base = readBundleFile(
    inputPath,
    request.target.endsWith('.json') ? 'IMPORT_INPUT_INVALID' : 'WORKSPACE_INVALID',
  );
  validateBaseShape(base, inputPath);
  if (request.write) {
    workspace = await CharacterWorkspace.open(request.target);
    base = workspace.readBundle();
  }

  const partsRecord: Partial<Record<CharacterSlot, Uint8Array>> = {};
  for (const entry of request.parts) partsRecord[entry.slot] = readPng(entry.path);
  const posesRecord: Partial<Record<CharacterSlot, Partial<Record<PoseVariant, Uint8Array>>>> = {};
  for (const entry of request.poses) {
    const slotPoses = posesRecord[entry.slot] ?? {};
    slotPoses[entry.variant] = readPng(entry.path);
    posesRecord[entry.slot] = slotPoses;
  }

  const result = convertPngToParts(base, {
    background: request.background,
    ramp: request.ramp,
    characterId: request.id ?? `${base.id}-variant`,
    parts: partsRecord,
    poses: posesRecord,
    rampNames: request.rampNames,
    fit: request.fit,
  });

  let written: string | undefined;
  if (result.ok && result.bundle !== null) {
    if (request.out !== undefined) {
      await mkdir(dirname(request.out), { recursive: true });
      await writeFile(request.out, canonicalStringify(result.bundle), 'utf8');
      written = request.out;
    } else if (request.write && workspace !== undefined) {
      const validation = validateWorkspaceBundle(result.bundle);
      if (!validation.ok) {
        throw new WorkspaceError('VALIDATION_FAILED', 'imported bundle failed validation', { issues: validation.issues });
      }
      await workspace.checkpoint('before-import');
      await commitFiles(workspace.path, workspace.revision, [{
        path: 'character.json',
        content: canonicalStringify(result.bundle),
      }]);
      written = join(workspace.path, 'character.json');
    }
  }

  const payload = written === undefined
    ? { ok: result.ok, diagnostics: result.diagnostics, parts: result.parts }
    : { ok: result.ok, diagnostics: result.diagnostics, parts: result.parts, written };
  return { result: payload, exitCode: result.ok ? 0 : 3 };
}
