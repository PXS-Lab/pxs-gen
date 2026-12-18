import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

import {
  PRESET_ACTION_IDS,
  canonicalStringify,
  validateV2Bundle,
  type LayerGroup,
  type V2Bundle,
} from '@pxs-gen/protocol';
import {
  sliceActionSheet,
  type ActionProposal,
  type GuideBackground,
  type SliceOptions,
} from '@pxs-gen/workspace';

import { CliError, parseCommandArgs, type WorkspaceCommandResult } from './workspace-commands.ts';

export const SLICE_USAGE = [
  'Usage: pxs-gen slice <dir|bundle.json> --sheet <png> --id <action-id> --name <text> --frames <n>',
  '              [--layout strip|grid] [--columns <n>] [--loop|--no-loop] [--duration <ms>]',
  '              [--mask <png>] [--layer <group>=<png>[,...]] [--align 0..8] [--colors 4|8|16]',
  '              [--pass 1|2|3] [--bg transparent|#rrggbb] [--out <file>] [--out-dir <dir>]',
].join('\n');

const VALUE_FLAGS = [
  '--sheet', '--id', '--name', '--frames', '--layout', '--columns', '--loop', '--no-loop',
  '--duration', '--align', '--colors', '--pass', '--bg', '--out', '--out-dir', '--mask', '--layer',
];
const BOOLEAN_FLAGS = ['--loop', '--no-loop'];
const ID_PATTERN = /^[a-z][a-z0-9_]{0,31}$/;
const LAYER_GROUPS_BY_NAME: Readonly<Record<string, true>> = {
  cape: true,
  legs: true,
  torso: true,
  bust: true,
  head: true,
  arms: true,
  offhand: true,
  weapon: true,
  vfx: true,
};

export interface SliceRequest {
  target: string;
  sheet: string;
  options: SliceOptions;
  out?: string;
  outDir?: string;
  mask?: string;
  layers: readonly { layer: LayerGroup; path: string }[];
}

function usage(message: string): CliError {
  return new CliError('USAGE', `${message}\n${SLICE_USAGE}`, null, 1);
}

function parseInteger(
  value: string | undefined,
  flag: string,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === undefined) return fallback;
  if (!/^-?\d+$/.test(value)) throw usage(`${flag} must be an integer`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    throw usage(`${flag} must be an integer between ${min} and ${max}`);
  }
  return parsed;
}

function parseBackground(value: string | undefined): GuideBackground {
  if (value === undefined) return 'transparent';
  if (value !== 'transparent' && !/^#[0-9a-fA-F]{6}$/.test(value)) {
    throw usage('--bg must be transparent or #rrggbb');
  }
  return value === 'transparent' ? 'transparent' : value as `#${string}`;
}

function parseLayerGroups(value: string): { layer: LayerGroup; path: string }[] {
  if (value.length === 0) throw usage('--layer must not be empty');
  const entries: { layer: LayerGroup; path: string }[] = [];
  const seen = new Set<string>();
  for (const entry of value.split(',')) {
    if (entry.length === 0) throw usage('--layer must not contain empty entries');
    const separator = entry.indexOf('=');
    if (separator <= 0 || separator === entry.length - 1) {
      throw usage(`invalid --layer entry "${entry}"; expected <layer>=<png>`);
    }
    const group = entry.slice(0, separator);
    if (Object.hasOwn(LAYER_GROUPS_BY_NAME, group) !== true) throw usage(`unknown layer "${group}" in --layer`);
    if (seen.has(group)) throw usage(`duplicate layer "${group}" in --layer`);
    seen.add(group);
    entries.push({ layer: group as LayerGroup, path: entry.slice(separator + 1) });
  }
  return entries;
}

export function parseSliceArgs(args: readonly string[]): SliceRequest {
  const { positionals, values, booleans } = parseCommandArgs(args, {
    values: VALUE_FLAGS,
    booleans: BOOLEAN_FLAGS,
  });
  if (positionals.length !== 1) throw usage('slice requires exactly one workspace directory or bundle file');
  const target = positionals[0]!;
  const sheet = values.get('--sheet');
  if (sheet === undefined || sheet.length === 0) throw usage('missing required flag --sheet');
  const id = values.get('--id');
  if (id === undefined || !ID_PATTERN.test(id)) {
    throw usage('--id must match ^[a-z][a-z0-9_]{0,31}$');
  }
  const name = values.get('--name');
  if (name === undefined || name.trim().length === 0) throw usage('missing required flag --name');
  if (!values.has('--frames')) throw usage('missing required flag --frames');
  const frames = parseInteger(values.get('--frames'), '--frames', 0, 1, 256);
  const layoutValue = values.get('--layout') ?? 'strip';
  if (layoutValue !== 'strip' && layoutValue !== 'grid') throw usage('--layout must be strip or grid');
  const columns = values.has('--columns')
    ? parseInteger(values.get('--columns'), '--columns', 1, 1, 256)
    : undefined;
  const durationMs = parseInteger(values.get('--duration'), '--duration', 140, 1, 1000);
  const align = parseInteger(values.get('--align'), '--align', 2, 0, 8);
  const colorsValue = parseInteger(values.get('--colors'), '--colors', 16, 4, 16);
  if (colorsValue !== 4 && colorsValue !== 8 && colorsValue !== 16) throw usage('--colors must be 4, 8 or 16');
  const colors = colorsValue as 4 | 8 | 16;
  const passValue = parseInteger(values.get('--pass'), '--pass', 1, 1, 3);
  const pass = passValue as 1 | 2 | 3;
  const bg = parseBackground(values.get('--bg'));
  if (booleans.has('--loop') && booleans.has('--no-loop')) {
    throw usage('--loop and --no-loop are mutually exclusive');
  }
  const loop = !booleans.has('--no-loop');
  const out = values.get('--out');
  if (out !== undefined && out.length === 0) throw usage('--out must not be empty');
  const outDir = values.get('--out-dir');
  if (outDir !== undefined && outDir.length === 0) throw usage('--out-dir must not be empty');
  if (out !== undefined && outDir !== undefined) throw usage('--out and --out-dir are mutually exclusive');
  const mask = values.get('--mask');
  if (mask !== undefined && mask.length === 0) throw usage('--mask must not be empty');
  const layers = values.has('--layer') ? parseLayerGroups(values.get('--layer')!) : [];
  return {
    target,
    sheet,
    options: {
      id,
      name,
      frames,
      layout: layoutValue,
      columns,
      loop,
      durationMs,
      align,
      colors,
      pass,
      bg,
    },
    out,
    outDir,
    mask,
    layers,
  };
}

function isWithin(parent: string, child: string): boolean {
  const rel = relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

function assertSafeOutput(path: string, flag: string): string {
  const absolute = resolve(path);
  const cwd = process.cwd();
  const protectedRoots = [resolve(cwd, 'packages'), resolve(cwd, 'fixtures')];
  const segments = absolute.split(sep);
  const refused = protectedRoots.some((root) => isWithin(root, absolute))
    || segments.includes('.pxs-gen')
    || basename(absolute) === 'character.json';
  if (refused) {
    throw new CliError(
      'OUTPUT_PATH_REFUSED',
      `${flag} must not point inside packages/, fixtures/, .pxs-gen or character.json`,
      { flag, path, resolved: absolute },
      2,
    );
  }
  return absolute;
}

function proposalDocument(proposal: ActionProposal): Record<string, unknown> {
  return {
    schema: proposal.schema,
    actionId: proposal.actionId,
    name: proposal.name,
    frameCount: proposal.frameCount,
    loop: proposal.loop,
    durationMs: proposal.durationMs,
    basedOnBundle: proposal.basedOnBundle,
    openPoses: proposal.openPoses,
    frames: proposal.frames,
    requiredChanges: proposal.requiredChanges,
  };
}

function proposalReadme(proposal: ActionProposal): string {
  const rows: string[] = [];
  for (const open of proposal.openPoses) {
    for (const frame of open.frames) {
      const variant = proposal.frames[frame]?.layers[open.layer]?.variant ?? '';
      const sample = `${open.samplePrefix}-${frame}.png`;
      rows.push(`| \`${open.layer}\` | ${frame} | \`${variant}\` | [${sample}](./${sample}) |`);
    }
  }
  return [
    `# PR: contribute action \`${proposal.actionId}\` (${proposal.name}) to actionLib: "2.0.0"`,
    '',
    '## Motion brief',
    '',
    `- Action id: \`${proposal.actionId}\``,
    `- Name: ${proposal.name}`,
    `- Frames: ${proposal.frameCount}`,
    `- Loop: ${proposal.loop}`,
    `- Duration per frame: ${proposal.durationMs} ms`,
    `- Based on bundle: \`${proposal.basedOnBundle}\``,
    '',
    '## Open poses',
    '',
    '| Layer | Frame | Placeholder variant | Sample |',
    '| :--- | :--- | :--- | :--- |',
    ...rows,
    '',
    `Proposal document: [\`${proposal.actionId}.proposal.json\`](./${proposal.actionId}.proposal.json)`,
    '',
    '## Required changes',
    '',
    ...proposal.requiredChanges.map((path) => `- \`${path}\``),
    '',
    '## Non-mutation rule',
    '',
    '`actionLib: "2.0.0"` changes only through this reviewed PR. Slicing and decomposition never write protocol, package or fixture files; this proposal is a draft outside the shipped protocol.',
    '',
  ].join('\n');
}

async function loadBundle(target: string): Promise<V2Bundle> {
  const bundlePath = target.endsWith('.json') ? target : join(target, 'character.json');
  let raw: string;
  try {
    raw = await readFile(bundlePath, 'utf8');
  } catch {
    throw new CliError('INPUT_INVALID', `cannot read bundle "${bundlePath}"`, { path: bundlePath }, 2);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw new CliError('INPUT_INVALID', `bundle "${bundlePath}" is not valid JSON`, { path: bundlePath }, 2);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new CliError('INPUT_INVALID', 'bundle must be a JSON object', { path: bundlePath }, 2);
  }
  const bundle = parsed as V2Bundle;
  const validation = validateV2Bundle(bundle);
  if (!validation.ok) {
    throw new CliError(
      'WORKSPACE_INVALID',
      `bundle "${bundlePath}" failed validation`,
      { issues: validation.issues },
      2,
    );
  }
  return bundle;
}

export async function runSlice(request: SliceRequest): Promise<WorkspaceCommandResult> {
  if (request.out !== undefined) assertSafeOutput(request.out, '--out');
  if (request.outDir !== undefined) assertSafeOutput(request.outDir, '--out-dir');
  const bundle = await loadBundle(request.target);
  const existingIds = new Set((bundle.actionExtensions ?? []).map((extension) => extension.id));
  if ((PRESET_ACTION_IDS as readonly string[]).includes(request.options.id) || existingIds.has(request.options.id)) {
    throw new CliError(
      'INPUT_INVALID',
      `action id "${request.options.id}" duplicates a preset or extension id`,
      { id: request.options.id },
      2,
    );
  }
  let sheet: Uint8Array;
  try {
    sheet = await readFile(request.sheet);
  } catch {
    throw new CliError('INPUT_INVALID', `cannot read sheet "${request.sheet}"`, { sheet: request.sheet }, 2);
  }
  let mask: Uint8Array | undefined;
  if (request.mask !== undefined) {
    try {
      mask = await readFile(request.mask);
    } catch {
      throw new CliError('INPUT_INVALID', `cannot read mask "${request.mask}"`, { mask: request.mask }, 2);
    }
  }
  const layers: Partial<Record<LayerGroup, Uint8Array>> = {};
  for (const entry of request.layers) {
    try {
      layers[entry.layer] = await readFile(entry.path);
    } catch {
      throw new CliError(
        'INPUT_INVALID',
        `cannot read layer sheet "${entry.path}"`,
        { layer: entry.layer, path: entry.path },
        2,
      );
    }
  }
  const result = sliceActionSheet(bundle, sheet, {
    ...request.options,
    ...(mask === undefined ? {} : { mask }),
    ...(request.layers.length === 0 ? {} : { layers }),
  });
  const output = result.ok && result.extension !== null ? result.extension : undefined;
  if (output && request.out !== undefined) {
    await mkdir(dirname(request.out), { recursive: true });
    await writeFile(request.out, canonicalStringify(output), 'utf8');
  }
  if (result.proposal !== null) {
    const proposal = result.proposal;
    const outDir = request.outDir === undefined
      ? assertSafeOutput(join('pxs-action-proposals', request.options.id), '--out-dir')
      : resolve(request.outDir);
    await mkdir(join(outDir, 'open-poses'), { recursive: true });
    await writeFile(
      join(outDir, `${request.options.id}.proposal.json`),
      canonicalStringify(proposalDocument(proposal)),
      'utf8',
    );
    for (const sample of proposal.samples) {
      await writeFile(join(outDir, sample.path), sample.png);
    }
    await writeFile(join(outDir, 'README.md'), proposalReadme(proposal), 'utf8');
  }
  const payload = {
    ok: result.ok,
    manualRedrawShare: result.manualRedrawShare,
    diagnostics: result.diagnostics,
    perFrame: result.perFrame,
    ...(output === undefined ? {} : { output }),
  };
  return { result: payload, exitCode: result.ok ? 0 : 3 };
}
