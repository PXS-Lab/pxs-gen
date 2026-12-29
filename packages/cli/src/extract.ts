import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import {
  ARCH_GRID_1X2,
  ARCH_GRID_2X4,
  canonicalStringify,
  decodePng,
  encodeRgbaPng,
  extractNb3,
  getRigProfile,
  PROFILE_ARCHETYPE,
  RIG_PROFILES,
  type Archetype,
  type ExtractLayout,
  type RigProfile,
} from '@pxs-gen/pipeline';

import { CliError, parseCommandArgs, type WorkspaceCommandResult } from './workspace-commands.ts';

const VALUE_FLAGS = ['--input', '--profile', '--layout', '--out', '--dir'];
const BOOLEAN_FLAGS = ['--preserve-air-lift', '--auto-pitch'];
const LEGACY_DIRECTIONS: Readonly<Record<string, true>> = { R: true, S: true, E: true, N: true };

function required(values: Map<string, string>, flag: string): string {
  const value = values.get(flag);
  if (value === undefined || value.length === 0) throw new CliError('USAGE', `missing required flag ${flag}`, null, 1);
  return value;
}

function parseLayout(value: string | undefined): ExtractLayout {
  if (value === undefined) return 'auto';
  if (value !== '1x2' && value !== '1x4' && value !== '2x4') {
    throw new CliError('INPUT_INVALID', `invalid layout "${value}" (expected 1x2, 1x4, or 2x4)`);
  }
  return value;
}

function parseDirection(value: string | undefined, profile: RigProfile): string {
  const direction = value ?? 'R';
  if (Object.hasOwn(LEGACY_DIRECTIONS, direction) || profile.directions.codes.includes(direction)) {
    return direction;
  }
  throw new CliError('INPUT_INVALID', `invalid direction "${direction}" for profile ${profile.id} (expected ${profile.directions.codes.join(', ')})`);
}

export async function runExtract(args: readonly string[]): Promise<WorkspaceCommandResult> {
  const { positionals, values, booleans } = parseCommandArgs(args, { values: VALUE_FLAGS, booleans: BOOLEAN_FLAGS });
  if (positionals.length !== 0) throw new CliError('USAGE', `extract does not accept positional arguments: ${positionals.join(' ')}`, null, 1);

  const input = required(values, '--input');
  const profileId = required(values, '--profile');
  const out = required(values, '--out');
  const layout = parseLayout(values.get('--layout'));
  if (!Object.hasOwn(RIG_PROFILES, profileId)) {
    throw new CliError('INPUT_INVALID', `unsupported rig profile: ${profileId} (supported: ${Object.keys(RIG_PROFILES).join(', ')})`);
  }
  const profile = getRigProfile(profileId);
  const direction = parseDirection(values.get('--dir'), profile);
  const archetype = (PROFILE_ARCHETYPE[profile.id] ?? profile.id) as Archetype;
  if (layout === '1x2' && !Object.hasOwn(ARCH_GRID_1X2, archetype)) {
    throw new CliError('INPUT_INVALID', `1x2 layout unsupported for profile ${profileId}`);
  }
  if (layout === '2x4' && !Object.hasOwn(ARCH_GRID_2X4, archetype)) {
    throw new CliError('INPUT_INVALID', `2x4 layout unsupported for profile ${profileId}`);
  }
  if ((layout === '1x4' || layout === '1x2') && archetype === 'quad_pet_64') {
    throw new CliError('INPUT_INVALID', `${layout} layout unsupported for profile ${profileId}`);
  }

  let bytes: Uint8Array;
  try {
    bytes = await readFile(input);
  } catch (error) {
    throw new CliError('INPUT_INVALID', `cannot read input "${input}": ${error instanceof Error ? error.message : String(error)}`);
  }
  const image = decodePng(bytes, { maxDimension: 8192 });
  const extracted = extractNb3(image, {
    archetype,
    layout,
    autoPitch: booleans.has('--auto-pitch'),
    preserveAirLift: booleans.has('--preserve-air-lift'),
  });
  const { strip, ...telemetry } = extracted;

  await mkdir(out, { recursive: true });
  await Promise.all([
    writeFile(join(out, 'strip.png'), encodeRgbaPng(strip)),
    writeFile(join(out, 'telemetry.json'), canonicalStringify({ ...telemetry, direction })),
  ]);
  return { result: { profile: profileId, layout: telemetry.layout, direction, out }, exitCode: 0 };
}
