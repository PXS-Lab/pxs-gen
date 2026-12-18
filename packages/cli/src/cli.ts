import { readFile } from 'node:fs/promises';

import { compileV2Character } from '@pxs-gen/pixel';
import { canonicalStringify, type V2Bundle } from '@pxs-gen/protocol';
import { createV2Playback, type V2PlaybackSample } from '@pxs-gen/runtime';
import { CharacterWorkspace, validateWorkspaceBundle } from '@pxs-gen/workspace';

import { parseExportArgs, runExport } from './export.ts';
import { parseGuideArgs, runGuide } from './guide.ts';
import { parseImportArgs, runImport } from './import.ts';
import { initWorkspace } from './init.ts';
import { simulatePlayback } from './simulate.ts';
import type { SimulateSpeed } from './simulate.ts';
import { parseSliceArgs, runSlice } from './slice.ts';
import { CliError, cliError, parseArgs, runWorkspaceCommand, type WorkspaceCommandResult } from './workspace-commands.ts';

const SIMULATE_VALUE_FLAGS = ['--bundle', '--workspace', '--action', '--ticks', '--dt', '--speed', '--facing', '--seed'];
const SIMULATE_BOOLEAN_FLAGS = ['--hide-equipment', '--strict'];
const USAGE = [
  'Usage: pxs-gen init <dir> [--template humanoid-64]',
  '       pxs-gen validate <dir> [--strict]',
  '       pxs-gen render <dir> --action <id> --frame <n> --out <file>',
  '       pxs-gen build <dir> --out <dir>',
  '       pxs-gen checkpoint <dir> --message <text>',
  '       pxs-gen undo <dir>',
  '       pxs-gen preview [--port <n>] [--dist <dir>]',
  '       pxs-gen simulate --bundle <file> --ticks <n> --seed <n> [--strict]',
  '       pxs-gen simulate --workspace <dir> --ticks <n> [--action <id>] [--dt <ms>] [--speed 0.25|0.5|1|2] [--facing e|w] [--hide-equipment]',
  '       pxs-gen export <dir|bundle.json> --out <dir> [...]',
  '       pxs-gen guide --subject character --out <dir> [--bg transparent|#rrggbb] [--scale 1..8]',
  '       pxs-gen guide --subject action --id <action-id> --name <text> --frames <n> --out <dir> [--loop] [--masks|--no-masks] [--bg transparent|#rrggbb]',
  '       pxs-gen import <dir|bundle.json> --parts <slot>=<png>[,...] [--poses <slot>:<variant>=<png>[,...]] [--id <character-id>]',
  '              [--ramp 3|6] [--bg transparent|#rrggbb] [--name-ramp <slot>=<name>[,...]] [--out <file>] [--write]',
  '       pxs-gen slice <dir|bundle.json> --sheet <png> --id <action-id> --name <text> --frames <n> [--layout strip|grid]',
  '              [--columns <n>] [--loop|--no-loop] [--duration <ms>] [--mask <png>] [--layer <group>=<png>[,...]]',
  '              [--align 0..8] [--colors 4|8|16] [--pass 1|2|3] [--bg transparent|#rrggbb] [--out <file>] [--out-dir <dir>]',
].join('\n');

interface SimulateCommonOptions {
  actionId?: string;
  ticks: number;
  dtMs?: number;
  speed?: SimulateSpeed;
  facing?: 'e' | 'w';
  hideEquipment?: boolean;
  seed?: number;
  strict: boolean;
}

interface SimulateRequest {
  source: { kind: 'bundle'; path: string } | { kind: 'workspace'; path: string };
  options: SimulateCommonOptions;
}

interface SimulateTransition {
  tick: number;
  actionId: string;
  fromFrameIndex: number;
  toFrameIndex: number;
  finished: boolean;
}

function usage(message: string): CliError {
  return new CliError('USAGE', `${message}\n${USAGE}`, null, 1);
}

function parseSimulateArgs(args: readonly string[]): SimulateRequest {
  const { values, booleans } = parseArgs(args, SIMULATE_VALUE_FLAGS, SIMULATE_BOOLEAN_FLAGS);
  const bundle = values.get('--bundle');
  const workspace = values.get('--workspace');
  if ((bundle === undefined) === (workspace === undefined)) {
    throw usage('simulate requires exactly one of --bundle or --workspace');
  }
  const rawTicks = values.get('--ticks');
  if (rawTicks === undefined) throw usage('missing required flag --ticks');
  const ticks = Number(rawTicks);
  if (!Number.isSafeInteger(ticks) || ticks < 1) {
    throw new CliError('INPUT_INVALID', '--ticks must be a positive safe integer');
  }
  const rawDt = values.get('--dt');
  let dtMs: number | undefined;
  if (rawDt !== undefined) {
    dtMs = Number(rawDt);
    if (!Number.isFinite(dtMs) || dtMs <= 0) throw new CliError('INPUT_INVALID', '--dt must be a positive finite number');
  }
  const rawSpeed = values.get('--speed');
  let speed: SimulateSpeed | undefined;
  if (rawSpeed !== undefined) {
    speed = Number(rawSpeed) as SimulateSpeed;
    if (speed !== 0.25 && speed !== 0.5 && speed !== 1 && speed !== 2) {
      throw new CliError('INPUT_INVALID', '--speed must be 0.25, 0.5, 1 or 2');
    }
  }
  const rawFacing = values.get('--facing');
  let facing: 'e' | 'w' | undefined;
  if (rawFacing !== undefined) {
    if (rawFacing !== 'e' && rawFacing !== 'w') throw new CliError('INPUT_INVALID', '--facing must be e or w');
    facing = rawFacing;
  }
  const rawSeed = values.get('--seed');
  let seed: number | undefined;
  if (rawSeed !== undefined) {
    seed = Number(rawSeed);
    if (!Number.isFinite(seed)) throw new CliError('INPUT_INVALID', '--seed must be a finite number');
  }
  return {
    source: bundle !== undefined ? { kind: 'bundle', path: bundle } : { kind: 'workspace', path: workspace! },
    options: {
      actionId: values.get('--action'),
      ticks,
      dtMs,
      speed,
      facing,
      hideEquipment: booleans.has('--hide-equipment'),
      seed,
      strict: booleans.has('--strict'),
    },
  };
}

async function simulateBundle(bundlePath: string, options: SimulateCommonOptions): Promise<unknown> {
  let raw: string;
  try {
    raw = await readFile(bundlePath, 'utf8');
  } catch (error) {
    throw new CliError('INPUT_INVALID', `cannot read bundle "${bundlePath}"`, null, 2);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch (error) {
    throw new CliError('INPUT_INVALID', `bundle "${bundlePath}" is not valid JSON`, null, 2);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new CliError('INPUT_INVALID', 'bundle must contain an object', null, 2);
  }
  const bundle = parsed as V2Bundle;
  const validation = validateWorkspaceBundle(bundle, { strict: options.strict });
  if (!validation.ok) {
    throw new CliError('VALIDATION_FAILED', 'bundle failed validation', { issues: validation.issues }, 3);
  }
  const facing = options.facing ?? 'e';
  const hideEquipment = options.hideEquipment === true;
  const character = compileV2Character(bundle, { facing, hideEquipment });
  const runtime = createV2Playback(character);
  const actionId = options.actionId ?? 'idle';
  if (!runtime.actionIds.includes(actionId)) {
    throw new CliError('INPUT_INVALID', `unknown action "${actionId}"`, { actionId, actionIds: runtime.actionIds });
  }
  const dtMs = options.dtMs ?? 16;
  const speed = options.speed ?? 1;
  runtime.setSpeed(speed);
  runtime.play(actionId);
  const samples: V2PlaybackSample[] = [];
  const transitions: SimulateTransition[] = [];
  let previous: V2PlaybackSample | null = null;
  for (let tick = 0; tick < options.ticks; tick += 1) {
    const sample = runtime.step(dtMs);
    samples.push(sample);
    if (previous !== null && (previous.frameIndex !== sample.frameIndex || previous.finished !== sample.finished)) {
      transitions.push({
        tick,
        actionId: sample.actionId,
        fromFrameIndex: previous.frameIndex,
        toFrameIndex: sample.frameIndex,
        finished: sample.finished,
      });
    }
    previous = sample;
  }
  return {
    characterId: bundle.id,
    contentHash: character.contentHash,
    actionId,
    ticks: options.ticks,
    dtMs,
    speed,
    facing,
    samples,
    transitions,
  };
}

async function simulateWorkspace(workspacePath: string, options: SimulateCommonOptions): Promise<unknown> {
  if (options.strict) {
    const workspace = await CharacterWorkspace.open(workspacePath);
    const validation = workspace.validate({ strict: true });
    if (!validation.ok) {
      throw new CliError('VALIDATION_FAILED', 'workspace bundle failed validation', { issues: validation.issues }, 3);
    }
  }
  return simulatePlayback({
    workspace: workspacePath,
    actionId: options.actionId,
    ticks: options.ticks,
    dtMs: options.dtMs,
    speed: options.speed,
    facing: options.facing,
    hideEquipment: options.hideEquipment,
  });
}

export async function main(args: readonly string[] = process.argv.slice(2), options: { distDir?: string } = {}): Promise<number> {
  try {
    const command = args[0];
    if (command === undefined) throw new CliError('USAGE', `missing command\n${USAGE}`, null, 1);
    if (command === 'preview') {
      const { runPreview } = await import('./preview.ts');
      return await runPreview(args.slice(1), options.distDir);
    }
    let output: WorkspaceCommandResult;
    if (command === 'simulate') {
      const request = parseSimulateArgs(args.slice(1));
      const result = request.source.kind === 'bundle'
        ? await simulateBundle(request.source.path, request.options)
        : await simulateWorkspace(request.source.path, request.options);
      output = { result, exitCode: 0 };
    } else if (command === 'export') {
      const result = await runExport(parseExportArgs(args.slice(1)));
      output = { result: result.manifest, exitCode: 0 };
    } else if (command === 'guide') {
      const result = await runGuide(parseGuideArgs(args.slice(1)));
      output = { result, exitCode: 0 };
    } else if (command === 'import') {
      output = await runImport(parseImportArgs(args.slice(1)));
    } else if (command === 'slice') {
      output = await runSlice(parseSliceArgs(args.slice(1)));
    } else if (command === 'init') {
      output = await initWorkspace(args.slice(1));
    } else {
      output = await runWorkspaceCommand(command, args.slice(1));
    }
    process.stdout.write(`${canonicalStringify(output.result)}\n`);
    return output.exitCode;
  } catch (error) {
    const failure = cliError(error);
    const { code, message, details } = failure;
    process.stderr.write(`${canonicalStringify({ code, message, details })}\n`);
    return failure.exitCode;
  }
}
