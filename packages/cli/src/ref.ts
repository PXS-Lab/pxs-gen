import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { canonicalStringify } from '@pxs-gen/protocol';
import {
  buildPrompt,
  emitAction,
  getRigProfile,
  PROFILE_ARCHETYPE,
  RIG_PROFILES,
  SIDE_CHIBI_64_ACTION_PRESETS,
  type ActionSpec,
  type Archetype,
  type EmittedAction,
  type RigProfile,
} from '@pxs-gen/workspace';

import { CliError, parseCommandArgs, type WorkspaceCommandResult } from './workspace-commands.ts';

const VALUE_FLAGS = ['--action', '--id', '--profile', '--dir', '--out'];
const BOOLEAN_FLAGS = ['--list-profiles'];
const LEGACY_DIRECTIONS: Readonly<Record<string, true>> = { R: true, S: true, E: true, N: true };

function required(values: Map<string, string>, flag: string): string {
  const value = values.get(flag);
  if (value === undefined || value.length === 0) throw new CliError('USAGE', `missing required flag ${flag}`, null, 1);
  return value;
}

function parseDirection(value: string | undefined, fallback: string, profile: RigProfile): string {
  const direction = value ?? fallback;
  if (Object.hasOwn(LEGACY_DIRECTIONS, direction) || profile.directions.codes.includes(direction)) {
    return direction;
  }
  throw new CliError('INPUT_INVALID', `invalid direction "${direction}" for profile ${profile.id} (expected ${profile.directions.codes.join(', ')})`);
}

function resolveProfile(id: string): RigProfile {
  if (!Object.hasOwn(RIG_PROFILES, id)) {
    throw new CliError('INPUT_INVALID', `unsupported rig profile: ${id} (supported: ${Object.keys(RIG_PROFILES).join(', ')})`);
  }
  return getRigProfile(id);
}

async function loadAction(path: string): Promise<ActionSpec> {
  let action: unknown;
  try {
    action = JSON.parse(await readFile(path, 'utf8')) as unknown;
  } catch (error) {
    throw new CliError('INPUT_INVALID', `cannot read action "${path}": ${error instanceof Error ? error.message : String(error)}`);
  }
  if (action === null || typeof action !== 'object' || Array.isArray(action)) {
    throw new CliError('INPUT_INVALID', `action "${path}" must be a JSON object`);
  }
  return action as ActionSpec;
}

function emit(action: ActionSpec, profile: RigProfile, actionPath: string): EmittedAction {
  try {
    return emitAction({ action, profile });
  } catch (error) {
    throw new CliError('INPUT_INVALID', `invalid action "${actionPath}": ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function runRef(args: readonly string[]): Promise<WorkspaceCommandResult> {
  const { positionals, values, booleans } = parseCommandArgs(args, { values: VALUE_FLAGS, booleans: BOOLEAN_FLAGS });
  if (booleans.has('--list-profiles')) {
    if (positionals.length !== 0 || values.size !== 0) {
      throw new CliError('USAGE', '--list-profiles cannot be combined with other ref arguments', null, 1);
    }
    return { result: { profiles: Object.keys(RIG_PROFILES) }, exitCode: 0 };
  }
  if (positionals.length !== 0) throw new CliError('USAGE', `ref does not accept positional arguments: ${positionals.join(' ')}`, null, 1);

  const actionPath = values.get('--action');
  const actionId = values.get('--id');
  if (actionPath === undefined && actionId === undefined) {
    throw new CliError('USAGE', 'ref requires --action, --id, or --list-profiles', null, 1);
  }
  if (actionPath !== undefined && actionId !== undefined) {
    throw new CliError('USAGE', 'ref accepts only one of --action or --id', null, 1);
  }

  const out = required(values, '--out');
  let action: ActionSpec;
  if (actionPath !== undefined) {
    action = await loadAction(actionPath);
  } else {
    const id = actionId!;
    if (!Object.hasOwn(SIDE_CHIBI_64_ACTION_PRESETS, id)) {
      throw new CliError('INPUT_INVALID', `unknown side_chibi_64 action "${id}" (supported: ${Object.keys(SIDE_CHIBI_64_ACTION_PRESETS).join(', ')})`);
    }
    action = SIDE_CHIBI_64_ACTION_PRESETS[id]!;
  }

  const profileId = actionId === undefined ? values.get('--profile') ?? action.profile : required(values, '--profile');
  const profile = resolveProfile(profileId);
  const archetype = (PROFILE_ARCHETYPE[profile.id] ?? profile.id) as Archetype;
  const direction = parseDirection(values.get('--dir'), action.direction ?? 'R', profile);
  const emitted = emit(action, profile, actionPath ?? actionId!);
  const prompts = (['A', 'B'] as const).map((channel) => buildPrompt({
    channel,
    kind: 'action',
    archetype,
    actionId: emitted.actionId,
    layout: emitted.sockets.layout,
    direction,
  }));

  await mkdir(out, { recursive: true });
  await Promise.all([
    writeFile(join(out, 'ref2.png'), emitted.card.png),
    writeFile(join(out, 'partIdMask.png'), emitted.partMask.png),
    writeFile(join(out, 'sockets.json'), canonicalStringify(emitted.sockets)),
    writeFile(join(out, 'prompts.json'), canonicalStringify(prompts)),
  ]);
  return { result: { actionId: emitted.actionId, profile: emitted.profile, direction, out }, exitCode: 0 };
}
