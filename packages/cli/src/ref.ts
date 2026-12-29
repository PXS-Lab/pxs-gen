import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import {
  buildPrompt,
  canonicalStringify,
  emitAction,
  getRigProfile,
  listRefProfiles,
  PROFILE_ARCHETYPE,
  RIG_PROFILES,
  synthesizeRef1,
  synthesizeRefAction,
  type ActionSpec,
  type Archetype,
  type EmittedAction,
  type RefProfileCatalog,
  type RigProfile,
} from '@pxs-gen/pipeline';

import { CliError, parseCommandArgs, type WorkspaceCommandResult } from './workspace-commands.ts';

const VALUE_FLAGS = ['--action', '--id', '--profile', '--dir', '--out', '--species', '--layout', '--background'];
const BOOLEAN_FLAGS = ['--list-profiles', '--ref1'];
const LEGACY_DIRECTIONS: Readonly<Record<string, true>> = { R: true, S: true, E: true, N: true };
const DEFAULT_QUAD_SPECIES = 'dog_shiba';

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

function parseIdDirections(value: string | undefined, profile: RigProfile): string[] {
  if (value === undefined) return [profile.directions.canonical[0] ?? profile.directions.codes[0]!];
  if (value === 'all') return [...profile.directions.canonical];
  if (!profile.directions.codes.includes(value)) {
    throw new CliError('INPUT_INVALID', `invalid direction "${value}" for profile ${profile.id} (expected ${profile.directions.codes.join(', ')} or all)`);
  }
  return [value];
}

function resolveProfile(id: string): RigProfile {
  if (!Object.hasOwn(RIG_PROFILES, id)) {
    throw new CliError('INPUT_INVALID', `unsupported rig profile: ${id} (supported: ${Object.keys(RIG_PROFILES).join(', ')})`);
  }
  return getRigProfile(id);
}

function validateSpecies(value: string | undefined, profile: RigProfile, catalog: RefProfileCatalog): string | undefined {
  if (value === undefined) return undefined;
  if (profile.id !== 'quad_pet_64') {
    throw new CliError('INPUT_INVALID', `--species is only supported for profile quad_pet_64 (got ${profile.id})`);
  }
  if (!catalog.species.includes(value)) {
    throw new CliError('INPUT_INVALID', `unknown quad species "${value}" (supported: ${catalog.species.join(', ')})`);
  }
  return value;
}

function validateActionId(actionId: string, profile: RigProfile, catalog: RefProfileCatalog): string {
  const supported = catalog.actions[profile.id] ?? [];
  if (!supported.includes(actionId)) {
    throw new CliError('INPUT_INVALID', `unknown action "${actionId}" for profile ${profile.id} (supported: ${supported.join(', ')})`);
  }
  return actionId;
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

function parseBackground(value: string | undefined): 'transparent' | 'magenta' {
  if (value === undefined) return 'transparent';
  if (value === 'transparent' || value === 'magenta') return value;
  throw new CliError('INPUT_INVALID', `invalid background "${value}" (expected transparent or magenta)`);
}

function parseLayout(value: string | undefined): '1x2' | '1x4' | '2x4' | undefined {
  if (value === undefined) return undefined;
  if (value === '1x2' || value === '1x4' || value === '2x4') return value;
  throw new CliError('INPUT_INVALID', `invalid layout "${value}" (expected 1x2, 1x4, or 2x4)`);
}

function validateProfileLayout(layout: '1x2' | '1x4' | '2x4' | undefined, profile: RigProfile): void {
  if (layout === undefined) return;
  const isHeroic128 = profile.id === 'heroic_128' || profile.id === 'heroic_128_iso8';
  const isHeroic256 = profile.id === 'heroic_256' || profile.id === 'heroic_256_iso8';
  if (isHeroic128) {
    if (layout !== '1x4' && layout !== '2x4') {
      throw new CliError('INPUT_INVALID', `layout ${layout} is unsupported for profile ${profile.id}; expected 1x4 or 2x4`);
    }
    return;
  }
  if (isHeroic256) {
    if (layout !== '1x2' && layout !== '1x4') {
      throw new CliError('INPUT_INVALID', `layout ${layout} is unsupported for profile ${profile.id}; expected 1x2 or 1x4`);
    }
    return;
  }
  if (layout !== profile.virtualGrid.layout) {
    throw new CliError('INPUT_INVALID', `layout ${layout} is unsupported for profile ${profile.id}; expected ${profile.virtualGrid.layout}`);
  }
}

export async function runRef(args: readonly string[]): Promise<WorkspaceCommandResult> {
  const { positionals, values, booleans } = parseCommandArgs(args, { values: VALUE_FLAGS, booleans: BOOLEAN_FLAGS });
  const catalog = listRefProfiles();
  if (booleans.has('--list-profiles')) {
    if (positionals.length !== 0 || values.size !== 0 || booleans.size > 1) {
      throw new CliError('USAGE', '--list-profiles cannot be combined with other ref arguments', null, 1);
    }
    return { result: catalog, exitCode: 0 };
  }
  if (positionals.length !== 0) throw new CliError('USAGE', `ref does not accept positional arguments: ${positionals.join(' ')}`, null, 1);

  const background = parseBackground(values.get('--background'));
  const actionPath = values.get('--action');
  const actionId = values.get('--id');
  const ref1 = booleans.has('--ref1');
  if (ref1) {
    if (actionPath !== undefined || actionId !== undefined) {
      throw new CliError('USAGE', 'ref --ref1 cannot be combined with --action or --id', null, 1);
    }
    if (values.has('--dir')) throw new CliError('USAGE', 'ref --ref1 does not accept --dir', null, 1);
    if (values.has('--layout')) throw new CliError('USAGE', 'ref --ref1 does not accept --layout', null, 1);
    const profile = resolveProfile(required(values, '--profile'));
    const requestedSpecies = validateSpecies(values.get('--species'), profile, catalog);
    const species = requestedSpecies ?? (profile.id === 'quad_pet_64' ? DEFAULT_QUAD_SPECIES : undefined);
    const out = required(values, '--out');
    const { files } = await synthesizeRef1(profile.id, species, out, { background });
    return {
      result: { profile: profile.id, ...(species === undefined ? {} : { species }), out, files },
      exitCode: 0,
    };
  }

  if (actionPath === undefined && actionId === undefined) {
    throw new CliError('USAGE', 'ref requires --action, --id, --ref1, or --list-profiles', null, 1);
  }
  if (actionPath !== undefined && actionId !== undefined) {
    throw new CliError('USAGE', 'ref accepts only one of --action or --id', null, 1);
  }

  if (actionPath !== undefined) {
    if (values.has('--species')) throw new CliError('USAGE', 'ref --action does not accept --species', null, 1);
    if (values.has('--layout')) throw new CliError('USAGE', 'ref --action does not accept --layout', null, 1);
    const out = required(values, '--out');
    const action = await loadAction(actionPath);
    const profileId = values.get('--profile') ?? action.profile;
    const profile = resolveProfile(profileId);
    const archetype = (PROFILE_ARCHETYPE[profile.id] ?? profile.id) as Archetype;
    const direction = parseDirection(values.get('--dir'), action.direction ?? 'R', profile);
    const emitted = emit(action, profile, actionPath);
    const prompts = (['A', 'B'] as const).map((channel) => buildPrompt({
      channel,
      kind: 'action',
      archetype,
      actionId: emitted.actionId,
      layout: emitted.sockets.layout,
      direction,
      background,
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

  const layout = parseLayout(values.get('--layout'));
  const profile = resolveProfile(required(values, '--profile'));
  validateProfileLayout(layout, profile);
  const id = validateActionId(actionId!, profile, catalog);
  const requestedSpecies = validateSpecies(values.get('--species'), profile, catalog);
  const species = requestedSpecies ?? (profile.id === 'quad_pet_64' ? DEFAULT_QUAD_SPECIES : undefined);
  const directions = parseIdDirections(values.get('--dir'), profile);
  const out = required(values, '--out');
  const speciesField = species === undefined ? {} : { species };
  const synthOptions = { ...(layout === undefined ? {} : { layout }), background };

  if (directions.length > 1 || values.get('--dir') === 'all') {
    const files: string[] = [];
    for (const direction of directions) {
      const result = await synthesizeRefAction(profile.id, id, direction, species, join(out, direction), synthOptions);
      for (const file of result.files) files.push(join(direction, file));
    }
    return {
      result: { actionId: id, profile: profile.id, direction: 'all', ...speciesField, out, files },
      exitCode: 0,
    };
  }

  const direction = directions[0]!;
  const { files } = await synthesizeRefAction(profile.id, id, direction, species, out, synthOptions);
  return {
    result: { actionId: id, profile: profile.id, direction, ...speciesField, out, files },
    exitCode: 0,
  };
}
