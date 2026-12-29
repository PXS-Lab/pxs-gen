import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

import { transcodeRigBundle, type RigCharacterBundle, type RigIndicesCodec } from '@pxs-gen/runtime';
import {
  buildRigPack,
  compileRigCharacter,
  getRigProfile,
  maxPaletteColorsForProfile,
  PALETTE_PRESET_NAMES,
  parseRigPackSpecs,
  RIG_PROFILES,
  type CompileRigInput,
  type RawActionInput,
  type RawOutfitInput,
  type RigCharacterBundle as PackRigCharacterBundle,
  type RigProfile,
} from '@pxs-gen/pipeline';

import { resolveBundledVfxBankPath } from './vfx-bank-asset.ts';
import { loadBundledStarterAssets, type BundledStarterAsset } from './starter-asset.ts';
import { CliError, parseCommandArgs, type WorkspaceCommandResult } from './workspace-commands.ts';

type RigCompileConfig = Omit<CompileRigInput, 'profile'> & { profile: string };

function required(values: Map<string, string>, flag: string): string {
  const value = values.get(flag);
  if (value === undefined || value.length === 0) throw new CliError('USAGE', `missing required flag ${flag}`, null, 1);
  return value;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function resolveProfile(id: string): RigProfile {
  if (!Object.hasOwn(RIG_PROFILES, id)) {
    throw new CliError('INPUT_INVALID', `unsupported rig profile: ${id} (supported: ${Object.keys(RIG_PROFILES).join(', ')})`);
  }
  return getRigProfile(id);
}

function parseCodec(value: string): RigIndicesCodec {
  if (value !== 'rle-b64/1' && value !== 'raw-b64/1') {
    throw new CliError('INPUT_INVALID', `invalid codec "${value}" (expected rle-b64/1 or raw-b64/1)`);
  }
  return value;
}

function parseCompileConfig(value: unknown): RigCompileConfig {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new CliError('INPUT_INVALID', 'rig compile config must contain an object');
  }
  const config = value as Record<string, unknown>;
  if (
    typeof config.id !== 'string'
    || config.id.length === 0
    || typeof config.profile !== 'string'
    || config.profile.length === 0
    || !Array.isArray(config.actions)
    || !Array.isArray(config.gear)
    || (config.outfits !== undefined && !Array.isArray(config.outfits))
  ) {
    throw new CliError('INPUT_INVALID', 'rig compile config must contain id, profile, actions, and gear');
  }
  if (config.omitHairLayers !== undefined && typeof config.omitHairLayers !== 'boolean') {
    throw new CliError('INPUT_INVALID', 'rig compile config omitHairLayers must be a boolean');
  }
  if (
    config.baseComposition !== undefined
    && config.baseComposition !== 'complete'
    && config.baseComposition !== 'layered'
  ) {
    throw new CliError('INPUT_INVALID', 'rig compile config baseComposition must be "complete" or "layered"');
  }
  if (
    config.socketReferenceOutfitId !== undefined
    && (typeof config.socketReferenceOutfitId !== 'string' || config.socketReferenceOutfitId.length === 0)
  ) {
    throw new CliError('INPUT_INVALID', 'rig compile config socketReferenceOutfitId must be a non-empty string');
  }
  if (config.outfits !== undefined) {
    const outfits = config.outfits as unknown[];
    for (let i = 0; i < outfits.length; i += 1) {
      const outfit = outfits[i];
      if (outfit === null || typeof outfit !== 'object' || Array.isArray(outfit)) {
        throw new CliError('INPUT_INVALID', `rig compile config outfits[${i}] must be an object`);
      }
      const entry = outfit as Record<string, unknown>;
      if (
        entry.composition !== undefined
        && entry.composition !== 'complete'
        && entry.composition !== 'layered'
      ) {
        throw new CliError('INPUT_INVALID', `rig compile config outfits[${i}].composition must be "complete" or "layered"`);
      }
      const maxPaletteColors = maxPaletteColorsForProfile(config.profile);
      if (
        entry.paletteColors !== undefined
        && (
          typeof entry.paletteColors !== 'number'
          || !Number.isFinite(entry.paletteColors)
          || !Number.isInteger(entry.paletteColors)
          || entry.paletteColors < 8
          || entry.paletteColors > maxPaletteColors
        )
      ) {
        throw new CliError('INPUT_INVALID', `rig compile config outfits[${i}].paletteColors must be an integer between 8 and ${maxPaletteColors}`);
      }
    }
  }
  return config as unknown as RigCompileConfig;
}

async function loadCompileConfig(path: string): Promise<RigCompileConfig> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    throw new CliError('INPUT_INVALID', `cannot read rig config "${path}": ${errorMessage(error)}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch (error) {
    throw new CliError('INPUT_INVALID', `rig config "${path}" is not valid JSON: ${errorMessage(error)}`);
  }
  return parseCompileConfig(parsed);
}

async function loadBundle(path: string): Promise<{ bundle: RigCharacterBundle; bytes: number }> {
  let data: Buffer;
  try {
    data = await readFile(path);
  } catch (error) {
    throw new CliError('INPUT_INVALID', `cannot read rig bundle "${path}": ${errorMessage(error)}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(data.toString('utf8')) as unknown;
  } catch (error) {
    throw new CliError('INPUT_INVALID', `rig bundle "${path}" is not valid JSON: ${errorMessage(error)}`);
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new CliError('INPUT_INVALID', `rig bundle "${path}" has an invalid shape`);
  }
  const bundle = parsed as Record<string, unknown>;
  if (
    bundle.schemaVersion !== 'pxs-rig-character/1'
    || typeof bundle.id !== 'string'
    || typeof bundle.profile !== 'string'
    || typeof bundle.cell !== 'number'
    || !Number.isFinite(bundle.cell)
    || bundle.cell <= 0
    || typeof bundle.viewport !== 'object'
    || bundle.viewport === null
    || Array.isArray(bundle.viewport)
    || typeof bundle.actions !== 'object'
    || bundle.actions === null
    || Array.isArray(bundle.actions)
    || typeof bundle.weapons !== 'object'
    || bundle.weapons === null
    || Array.isArray(bundle.weapons)
    || typeof bundle.hats !== 'object'
    || bundle.hats === null
    || Array.isArray(bundle.hats)
    || typeof bundle.outfits !== 'object'
    || bundle.outfits === null
    || Array.isArray(bundle.outfits)
  ) {
    throw new CliError('INPUT_INVALID', `rig bundle "${path}" has an invalid shape`);
  }
  return { bundle: bundle as unknown as RigCharacterBundle, bytes: data.byteLength };
}

function resolvePathOrPaths(value: string | readonly string[], configDir: string): string | string[] {
  return typeof value === 'string'
    ? resolve(configDir, value)
    : value.map((path) => resolve(configDir, path));
}

function resolveAction(action: RawActionInput, configDir: string): RawActionInput {
  return {
    ...action,
    ...(action.rawPath === undefined ? {} : { rawPath: resolve(configDir, action.rawPath) }),
    ...(action.baseRawPath === undefined ? {} : { baseRawPath: resolve(configDir, action.baseRawPath) }),
    ...(action.directions === undefined ? {} : {
      directions: Object.fromEntries(Object.entries(action.directions).map(([direction, input]) => [
        direction,
        {
          ...input,
          ...(input.rawPath === undefined ? {} : { rawPath: resolve(configDir, input.rawPath) }),
          ...(input.baseRawPath === undefined ? {} : { baseRawPath: resolve(configDir, input.baseRawPath) }),
          ...(input.rawPaths === undefined ? {} : { rawPaths: input.rawPaths.map((path) => resolve(configDir, path)) }),
          ...(input.baseRawPaths === undefined ? {} : { baseRawPaths: input.baseRawPaths.map((path) => resolve(configDir, path)) }),
        },
      ])),
    }),
  };
}

function resolveOutfit(outfit: RawOutfitInput, configDir: string): RawOutfitInput {
  return {
    ...outfit,
    ...(outfit.rawPaths === undefined ? {} : {
      rawPaths: Object.fromEntries(Object.entries(outfit.rawPaths).map(([action, path]) => [action, resolve(configDir, path)])),
    }),
    ...(outfit.directionRawPaths === undefined ? {} : {
      directionRawPaths: Object.fromEntries(Object.entries(outfit.directionRawPaths).map(([action, paths]) => [
        action,
        Object.fromEntries(Object.entries(paths).map(([direction, path]) => [direction, resolvePathOrPaths(path, configDir)])),
      ])),
    }),
  };
}

function countIndexedPayloads(value: unknown, codecs: Set<string>): number {
  if (Array.isArray(value)) return value.reduce((count, item) => count + countIndexedPayloads(item, codecs), 0);
  if (value === null || typeof value !== 'object') return 0;
  if ('indices' in value && typeof value.indices === 'string') {
    const codec = 'codec' in value ? value.codec ?? 'raw-b64/1' : 'raw-b64/1';
    if (typeof codec !== 'string') throw new CliError('INPUT_INVALID', 'indexed payload codec must be a string');
    codecs.add(codec);
    return 1;
  }
  return Object.values(value).reduce((count, child) => count + countIndexedPayloads(child, codecs), 0);
}

async function runCompile(args: readonly string[]): Promise<WorkspaceCommandResult> {
  const { positionals, values } = parseCommandArgs(args, { values: ['--config', '--out'] });
  if (positionals.length !== 0) throw new CliError('USAGE', `rig compile does not accept positional arguments: ${positionals.join(' ')}`, null, 1);
  const configPath = required(values, '--config');
  const out = required(values, '--out');
  if (resolve(configPath) === resolve(out)) throw new CliError('INPUT_INVALID', 'rig compile output must differ from the config file');

  const config = await loadCompileConfig(configPath);
  const configDir = dirname(resolve(configPath));
  const profile = resolveProfile(config.profile);
  let bundle: RigCharacterBundle;
  try {
    const compiled = await compileRigCharacter({
      id: config.id,
      profile,
      actions: config.actions.map((action) => resolveAction(action, configDir)),
      ...(config.outfits === undefined ? {} : { outfits: config.outfits.map((outfit) => resolveOutfit(outfit, configDir)) }),
      ...(config.defaultOutfit === undefined ? {} : { defaultOutfit: config.defaultOutfit }),
      ...(config.omitHairLayers === undefined ? {} : { omitHairLayers: config.omitHairLayers }),
      ...(config.baseComposition === undefined ? {} : { baseComposition: config.baseComposition }),
      ...(config.socketReferenceOutfitId === undefined ? {} : { socketReferenceOutfitId: config.socketReferenceOutfitId }),
      gear: config.gear.map((item) => ({ ...item, rawPath: resolve(configDir, item.rawPath) })),
    });
    bundle = transcodeRigBundle(compiled, 'rle-b64/1');
  } catch (error) {
    throw new CliError('INPUT_INVALID', `cannot compile rig "${configPath}": ${errorMessage(error)}`);
  }

  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(bundle));
  return { result: { id: bundle.id, profile: bundle.profile, out }, exitCode: 0 };
}

async function runStats(args: readonly string[]): Promise<WorkspaceCommandResult> {
  const { positionals } = parseCommandArgs(args);
  if (positionals.length !== 1) throw new CliError('USAGE', 'rig stats requires exactly one bundle file', null, 1);
  const path = positionals[0]!;
  const { bundle, bytes } = await loadBundle(path);
  const profile = resolveProfile(bundle.profile);
  const codecs = new Set<string>();
  const layerCount = countIndexedPayloads(bundle, codecs);
  const directions = new Set<string>();
  for (const action of Object.values(bundle.actions)) {
    if (action === null || typeof action !== 'object' || Array.isArray(action)) {
      throw new CliError('INPUT_INVALID', `rig bundle "${path}" contains an invalid action`);
    }
    if (action.directions !== undefined) {
      if (action.directions === null || typeof action.directions !== 'object' || Array.isArray(action.directions)) {
        throw new CliError('INPUT_INVALID', `rig bundle "${path}" contains invalid action directions`);
      }
      for (const direction of Object.keys(action.directions)) directions.add(direction);
    } else {
      for (const direction of profile.directions.canonical) directions.add(direction);
    }
  }
  return {
    result: {
      schemaVersion: bundle.schemaVersion,
      id: bundle.id,
      profile: bundle.profile,
      codecs: [...codecs].sort(),
      layerCount,
      directions: [...directions].sort(),
      actions: Object.keys(bundle.actions).sort(),
      bytes,
    },
    exitCode: 0,
  };
}

async function runTranscode(args: readonly string[]): Promise<WorkspaceCommandResult> {
  const { positionals, values } = parseCommandArgs(args, { values: ['--codec', '--out'] });
  if (positionals.length !== 1) throw new CliError('USAGE', 'rig transcode requires exactly one bundle file', null, 1);
  const input = positionals[0]!;
  const codec = parseCodec(required(values, '--codec'));
  const out = required(values, '--out');
  if (resolve(input) === resolve(out)) throw new CliError('INPUT_INVALID', 'rig transcode output must differ from the input file');

  const { bundle } = await loadBundle(input);
  let transcoded: RigCharacterBundle;
  try {
    transcoded = transcodeRigBundle(bundle, codec);
  } catch (error) {
    throw new CliError('INPUT_INVALID', `cannot transcode rig "${input}": ${errorMessage(error)}`);
  }
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(transcoded));
  return { result: { codec, out }, exitCode: 0 };
}

const RIG_PACK_VALUE_FLAGS: Readonly<Record<string, true>> = {
  '--id': true,
  '--profile': true,
  '--action': true,
  '--outfit-id': true,
  '--outfit-label': true,
  '--out': true,
  '--base': true,
};

/** Pack-local parser: `--action` may repeat, every other value flag may not. */
function parseRigPackArgs(args: readonly string[]): { values: Map<string, string>; actions: string[] } {
  const values = new Map<string, string>();
  const actions: string[] = [];
  for (let index = 0; index < args.length; index += 1) {
    const flag = args[index]!;
    if (!Object.hasOwn(RIG_PACK_VALUE_FLAGS, flag)) {
      if (flag.startsWith('--')) throw new CliError('USAGE', `unknown flag "${flag}"`, null, 1);
      throw new CliError('USAGE', `rig pack does not accept positional arguments: ${flag}`, null, 1);
    }
    const value = args[index + 1];
    if (value === undefined || value.length === 0 || value.startsWith('--')) {
      throw new CliError('USAGE', `missing value for ${flag}`, null, 1);
    }
    index += 1;
    if (flag === '--action') {
      actions.push(value);
      continue;
    }
    if (values.has(flag)) throw new CliError('USAGE', `duplicate flag ${flag}`, null, 1);
    values.set(flag, value);
  }
  return { values, actions };
}

async function runPack(args: readonly string[]): Promise<WorkspaceCommandResult> {
  const { values, actions: specs } = parseRigPackArgs(args);
  const basePath = values.get('--base');
  const base = basePath === undefined
    ? undefined
    : (await loadBundle(basePath)).bundle as unknown as PackRigCharacterBundle;
  const id = values.get('--id') ?? base?.id;
  if (id === undefined || id.length === 0) {
    throw new CliError('USAGE', 'missing required flag --id', null, 1);
  }
  const profile = values.get('--profile') ?? base?.profile;
  if (profile === undefined || profile.length === 0) {
    throw new CliError('USAGE', 'missing required flag --profile', null, 1);
  }
  if (specs.length === 0) throw new CliError('USAGE', 'rig pack requires at least one --action spec', null, 1);
  const out = values.get('--out') ?? `${id}.rig.json`;
  const outfitId = values.get('--outfit-id');
  const outfitLabel = values.get('--outfit-label');
  try {
    const actions = parseRigPackSpecs(specs, profile, (path) => resolve(path));
    const { summary } = await buildRigPack({
      id,
      profile,
      actions,
      out,
      ...(base === undefined ? {} : { base }),
      ...(outfitId === undefined ? {} : { outfitId }),
      ...(outfitLabel === undefined ? {} : { outfitLabel }),
    });
    return { result: summary, exitCode: 0 };
  } catch (error) {
    if (error instanceof CliError) throw error;
    throw new CliError('INPUT_INVALID', errorMessage(error));
  }
}

function collectLutNames(value: unknown, names: Set<string>): void {
  if (Array.isArray(value)) {
    for (const item of value) collectLutNames(item, names);
    return;
  }
  if (value === null || typeof value !== 'object') return;
  const record = value as Record<string, unknown>;
  if (record.luts !== null && typeof record.luts === 'object' && !Array.isArray(record.luts)) {
    for (const name of Object.keys(record.luts as Record<string, unknown>)) names.add(name);
  }
  for (const child of Object.values(record)) collectLutNames(child, names);
}

function escapeSnippetAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildRigSnippet(bundle: RigCharacterBundle, profile: RigProfile): { html: string; js: string } {
  const actionId = Object.hasOwn(bundle.actions, 'idle') ? 'idle' : Object.keys(bundle.actions).sort()[0] ?? 'idle';
  const direction = profile.directions.canonical[0] ?? profile.directions.codes[0] ?? '';
  const canvasId = `pxs-rig-${bundle.id}`;
  const src = `/rigs/${encodeURIComponent(bundle.id)}/rig.json`;
  const html = `<canvas id="${escapeSnippetAttribute(canvasId)}" width="${escapeSnippetAttribute(String(bundle.cell))}" height="${escapeSnippetAttribute(String(bundle.cell))}"></canvas>`;
  const mountOptions = [
    `action: ${JSON.stringify(actionId)}`,
    `direction: ${JSON.stringify(direction)}`,
    ...(bundle.defaultOutfit === undefined ? [] : [`outfit: ${JSON.stringify(bundle.defaultOutfit)}`]),
    `palette: ${JSON.stringify('original')}`,
    'scale: 4',
  ].join(', ');
  const js = [
    "import { loadRig, mountRig } from 'pxs-gen';",
    `const bundle = await loadRig(${JSON.stringify(src)});`,
    `mountRig(document.getElementById(${JSON.stringify(canvasId)}), bundle, { ${mountOptions} });`,
  ].join('\n');
  return { html, js };
}

async function runInspect(args: readonly string[]): Promise<WorkspaceCommandResult> {
  const { positionals } = parseCommandArgs(args);
  if (positionals.length !== 1) throw new CliError('USAGE', 'rig inspect requires exactly one bundle file', null, 1);
  const path = positionals[0]!;
  const { bundle, bytes } = await loadBundle(path);
  const profile = resolveProfile(bundle.profile);
  const codecs = new Set<string>();
  countIndexedPayloads(bundle, codecs);
  const lutNames = new Set<string>();
  collectLutNames(bundle, lutNames);
  const presetOrder = new Map<string, number>(PALETTE_PRESET_NAMES.map((name, index) => [name, index]));
  const palettes = [...lutNames].sort((left, right) => {
    const leftOrder = presetOrder.get(left);
    const rightOrder = presetOrder.get(right);
    if (leftOrder !== undefined && rightOrder !== undefined) return leftOrder - rightOrder;
    if (leftOrder !== undefined) return -1;
    if (rightOrder !== undefined) return 1;
    return left.localeCompare(right);
  });
  return {
    result: {
      schemaVersion: bundle.schemaVersion,
      id: bundle.id,
      profile: bundle.profile,
      cell: bundle.cell,
      viewport: bundle.viewport,
      defaultOutfit: bundle.defaultOutfit ?? null,
      outfits: Object.keys(bundle.outfits).sort(),
      actions: Object.keys(bundle.actions).sort(),
      directions: {
        canonical: [...profile.directions.canonical],
        all: [...profile.directions.codes],
      },
      weapons: Object.keys(bundle.weapons).sort(),
      hats: Object.keys(bundle.hats).sort(),
      palettes,
      codecs: [...codecs].sort(),
      bytes,
      snippet: buildRigSnippet(bundle, profile),
    },
    exitCode: 0,
  };
}

async function runVfxBank(args: readonly string[]): Promise<WorkspaceCommandResult> {
  const { positionals, values } = parseCommandArgs(args, { values: ['--out'] });
  if (positionals.length !== 0) {
    throw new CliError('USAGE', `rig vfx-bank does not accept positional arguments: ${positionals.join(' ')}`, null, 1);
  }
  const out = required(values, '--out');
  const source = resolveBundledVfxBankPath();
  let text: string;
  try {
    text = await readFile(source, 'utf8');
  } catch (error) {
    throw new CliError('INPUT_INVALID', `cannot read bundled vfx-bank "${source}": ${errorMessage(error)}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch (error) {
    throw new CliError('INPUT_INVALID', `bundled vfx-bank "${source}" is not valid JSON: ${errorMessage(error)}`);
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new CliError('INPUT_INVALID', `bundled vfx-bank "${source}" is not a vfx-bank/1 document`);
  }
  if (!('schemaVersion' in parsed) || parsed.schemaVersion !== 'vfx-bank/1') {
    throw new CliError('INPUT_INVALID', `bundled vfx-bank "${source}" is not a vfx-bank/1 document`);
  }
  const assets = 'assets' in parsed ? parsed.assets : undefined;
  const assetCount = assets !== null && typeof assets === 'object' && !Array.isArray(assets)
    ? Object.keys(assets).length
    : 0;
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, text, 'utf8');
  return {
    result: { out, bytes: Buffer.byteLength(text, 'utf8'), schemaVersion: 'vfx-bank/1', assetCount },
    exitCode: 0,
  };
}

interface StarterListing {
  id: string;
  profile: string;
  label: string;
  cell: number;
  actions: string[];
  directions: string[];
}

async function readStarterData(asset: BundledStarterAsset): Promise<Buffer> {
  try {
    return await readFile(asset.dataPath);
  } catch (error) {
    throw new CliError(
      'INPUT_INVALID',
      `cannot read bundled starter "${asset.id}" at "${asset.dataPath}": ${errorMessage(error)}`,
    );
  }
}

function summarizeStarter(asset: BundledStarterAsset, data: Buffer): StarterListing {
  let parsed: unknown;
  try {
    parsed = JSON.parse(data.toString('utf8')) as unknown;
  } catch (error) {
    throw new CliError('INPUT_INVALID', `bundled starter "${asset.id}" is not valid JSON: ${errorMessage(error)}`);
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new CliError('INPUT_INVALID', `bundled starter "${asset.id}" has an invalid rig bundle shape`);
  }
  const bundle = parsed as Record<string, unknown>;
  const cell = bundle.cell;
  const actions = bundle.actions;
  if (
    bundle.id !== asset.id
    || bundle.profile !== asset.profile
    || !Number.isInteger(cell)
    || (cell as number) <= 0
    || actions === null
    || typeof actions !== 'object'
    || Array.isArray(actions)
  ) {
    throw new CliError('INPUT_INVALID', `bundled starter "${asset.id}" has an invalid rig bundle shape`);
  }
  const profile = resolveProfile(asset.profile);
  return {
    id: asset.id,
    profile: asset.profile,
    label: asset.label,
    cell: cell as number,
    actions: Object.keys(actions as Record<string, unknown>).sort(),
    directions: [...profile.directions.codes],
  };
}

/** Exports a bundled starter rig, or lists the built-in starter catalog. */
export async function runRigStarter(args: readonly string[]): Promise<WorkspaceCommandResult> {
  const { positionals, values, booleans } = parseCommandArgs(args, {
    values: ['--id', '--out'],
    booleans: ['--list', '--with-vfx'],
  });
  if (positionals.length !== 0) {
    throw new CliError('USAGE', `rig starter does not accept positional arguments: ${positionals.join(' ')}`, null, 1);
  }
  const assets = loadBundledStarterAssets();
  if (booleans.has('--list')) {
    if (values.has('--id') || values.has('--out') || booleans.has('--with-vfx')) {
      throw new CliError('USAGE', 'rig starter --list cannot be combined with --id, --out, or --with-vfx', null, 1);
    }
    const starters: StarterListing[] = [];
    for (const asset of assets) {
      starters.push(summarizeStarter(asset, await readStarterData(asset)));
    }
    return { result: starters, exitCode: 0 };
  }
  const id = required(values, '--id');
  const outArg = required(values, '--out');
  const asset = assets.find((candidate) => candidate.id === id);
  if (asset === undefined) {
    throw new CliError(
      'INPUT_INVALID',
      `unknown starter "${id}" (available: ${assets.map((candidate) => candidate.id).join(', ')})`,
    );
  }
  const data = await readStarterData(asset);
  const fileMode = outArg.endsWith('.json') || outArg.endsWith('.pxsrig');
  const out = fileMode ? outArg : join(outArg, 'rig.json');
  let vfxData: Buffer | undefined;
  let vfxOut: string | undefined;
  if (booleans.has('--with-vfx')) {
    const vfxSource = resolveBundledVfxBankPath();
    try {
      vfxData = await readFile(vfxSource);
    } catch (error) {
      throw new CliError('INPUT_INVALID', `cannot read bundled vfx-bank "${vfxSource}": ${errorMessage(error)}`);
    }
    vfxOut = join(dirname(out), 'vfx-bank.json');
  }
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, data);
  if (vfxOut !== undefined && vfxData !== undefined) {
    await mkdir(dirname(vfxOut), { recursive: true });
    await writeFile(vfxOut, vfxData);
  }
  return {
    result: {
      id: asset.id,
      profile: asset.profile,
      out,
      bytes: data.byteLength,
      ...(vfxOut === undefined ? {} : { vfxOut }),
    },
    exitCode: 0,
  };
}

export async function runRig(args: readonly string[]): Promise<WorkspaceCommandResult> {
  const [subcommand, ...rest] = args;
  if (subcommand === 'compile') return runCompile(rest);
  if (subcommand === 'stats') return runStats(rest);
  if (subcommand === 'transcode') return runTranscode(rest);
  if (subcommand === 'pack') return runPack(rest);
  if (subcommand === 'vfx-bank') return runVfxBank(rest);
  if (subcommand === 'starter') return runRigStarter(rest);
  if (subcommand === 'inspect') return runInspect(rest);
  if (subcommand === undefined) {
    throw new CliError('USAGE', 'rig requires compile, stats, transcode, pack, inspect, vfx-bank, or starter', null, 1);
  }
  throw new CliError('USAGE', `unknown rig subcommand "${subcommand}" (expected compile, stats, transcode, pack, inspect, vfx-bank, or starter)`, null, 1);
}
