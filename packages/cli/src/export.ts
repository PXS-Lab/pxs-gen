import { readdir, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import {
  exportRigCharacter,
  type ExportFormat,
  type ExportOptions,
  type RigExportResult,
} from '@pxs-gen/workspace';

import { CliError, parseCommandArgs } from './workspace-commands.ts';

const EXPORT_FORMATS: readonly ExportFormat[] = [
  'png', 'gif', 'frames', 'aseprite', 'texturepacker', 'godot', 'indexed', 'lut', 'manifest', 'zip',
];
const DEFAULT_FORMATS: readonly ExportFormat[] = ['indexed', 'lut'];
const VALUE_FLAGS = ['--out', '--formats', '--actions', '--scale', '--padding', '--facing', '--bg', '--extension', '--slots-file', '--outfit'];
const BOOLEAN_FLAGS = ['--hide-equipment'];

export const EXPORT_USAGE = [
  'Usage: pxs-gen export <rig.json|rig-dir> --out <dir> [--formats <list>] [--actions <list>] [--scale 1|2|4]',
  '              [--padding 0..16] [--facing e|w] [--hide-equipment] [--bg transparent|#rrggbb] [--extension <list>]',
  '              [--slots-file <slot-overrides.json>] [--outfit <id|none>]',
].join('\n');

export interface ExportRequest {
  source: { kind: 'bundle' | 'workspace'; path: string };
  options: ExportOptions;
}

function usage(message: string): CliError {
  return new CliError('USAGE', `${message}\n${EXPORT_USAGE}`, null, 1);
}

function parseList(value: string, flag: string): string[] {
  if (value.length === 0) throw usage(`${flag} must not be empty`);
  const items = value.split(',');
  if (items.some((item) => item.length === 0)) throw usage(`${flag} must not contain empty entries`);
  return items;
}

function parseScale(value: string | undefined): 1 | 2 | 4 {
  if (value === undefined) return 1;
  if (value !== '1' && value !== '2' && value !== '4') throw usage('--scale must be 1, 2 or 4');
  return Number(value) as 1 | 2 | 4;
}

function parsePadding(value: string | undefined): number {
  if (value === undefined) return 0;
  const padding = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(padding) || padding > 16) {
    throw usage('--padding must be an integer between 0 and 16');
  }
  return padding;
}

function parseFacing(value: string | undefined): 'e' | 'w' {
  if (value === undefined) return 'e';
  if (value !== 'e' && value !== 'w') throw usage('--facing must be e or w');
  return value;
}

function parseBackground(value: string | undefined): 'transparent' | `#${string}` {
  if (value === undefined) return 'transparent';
  if (value !== 'transparent' && !/^#[0-9a-fA-F]{6}$/.test(value)) {
    throw usage('--bg must be transparent or #rrggbb');
  }
  return value === 'transparent' ? 'transparent' : (value as `#${string}`);
}

export function parseExportArgs(args: readonly string[]): ExportRequest {
  const { positionals, values, booleans } = parseCommandArgs(args, { values: VALUE_FLAGS, booleans: BOOLEAN_FLAGS });
  if (positionals.length !== 1) {
    throw usage('export requires exactly one rig directory or rig bundle file');
  }
  const out = values.get('--out');
  if (out === undefined || out.length === 0) throw usage('missing required flag --out');

  const rawFormats = values.get('--formats');
  const formats = rawFormats === undefined
    ? DEFAULT_FORMATS
    : parseList(rawFormats, '--formats').map((item): ExportFormat => {
      if (!(EXPORT_FORMATS as readonly string[]).includes(item)) {
        throw new CliError('INPUT_INVALID', `unknown export format "${item}"`, { format: item, formats: EXPORT_FORMATS });
      }
      return item as ExportFormat;
    });
  const rawActions = values.get('--actions');
  const rawExtensions = values.get('--extension');
  const rawSlotsFile = values.get('--slots-file');
  if (rawSlotsFile !== undefined && rawSlotsFile.length === 0) throw usage('--slots-file must not be empty');
  const rawOutfit = values.get('--outfit');
  if (rawOutfit !== undefined && rawOutfit.length === 0) throw usage('--outfit must not be empty');
  const target = positionals[0]!;

  return {
    source: target.endsWith('.json') || target.endsWith('.pxsrig') ? { kind: 'bundle', path: target } : { kind: 'workspace', path: target },
    options: {
      out,
      formats,
      actions: rawActions === undefined ? undefined : parseList(rawActions, '--actions'),
      scale: parseScale(values.get('--scale')),
      padding: parsePadding(values.get('--padding')),
      facing: parseFacing(values.get('--facing')),
      hideEquipment: booleans.has('--hide-equipment'),
      background: parseBackground(values.get('--bg')),
      extensions: rawExtensions === undefined
        ? []
        : parseList(rawExtensions, '--extension').map((path) => resolve(path)),
      ...(rawSlotsFile === undefined ? {} : { slotsFile: resolve(rawSlotsFile) }),
      ...(rawOutfit === undefined ? {} : { outfit: rawOutfit }),
    },
  };
}

async function resolveWorkspaceBundle(dir: string): Promise<string> {
  const preferred = join(dir, 'rig.json');
  try {
    await stat(preferred);
    return preferred;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw new CliError('INPUT_INVALID', `cannot read rig bundle "${preferred}": ${error instanceof Error ? error.message : String(error)}`, null, 2);
    }
  }
  const entries = await readdir(dir, { withFileTypes: true }).catch((error: unknown) => {
    throw new CliError('INPUT_INVALID', `cannot read rig bundle "${preferred}": ${error instanceof Error ? error.message : String(error)}`, null, 2);
  });
  const candidates = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.pxsrig'))
    .map((entry) => entry.name)
    .sort();
  if (candidates.length === 1) return join(dir, candidates[0]!);
  if (candidates.length === 0) {
    throw new CliError('INPUT_INVALID', `no rig bundle found in "${dir}": expected rig.json or a single top-level *.pxsrig; pass the explicit bundle file path`, null, 2);
  }
  throw new CliError('INPUT_INVALID', `multiple .pxsrig bundles found in "${dir}" (${candidates.join(', ')}); pass the explicit bundle file path`, null, 2);
}

async function rigSourcePath(source: ExportRequest['source']): Promise<string> {
  const candidate = source.kind === 'bundle' ? source.path : await resolveWorkspaceBundle(source.path);
  let text: string;
  try {
    text = await readFile(candidate, 'utf8');
  } catch (error) {
    throw new CliError('INPUT_INVALID', `cannot read rig bundle "${candidate}": ${error instanceof Error ? error.message : String(error)}`, null, 2);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    throw new CliError('INPUT_INVALID', `rig bundle "${candidate}" is not valid JSON`, null, 2);
  }
  if (typeof parsed !== 'object' || parsed === null || !('schemaVersion' in parsed) || parsed.schemaVersion !== 'pxs-rig-character/1') {
    throw new CliError('INPUT_INVALID', `"${candidate}" is not a pxs-rig-character/1 rig bundle`, null, 2);
  }
  return candidate;
}

export async function runExport(request: ExportRequest): Promise<RigExportResult> {
  return exportRigCharacter(await rigSourcePath(request.source), request.options);
}
