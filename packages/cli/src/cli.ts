import { canonicalStringify } from '@pxs-gen/protocol';

import { initWorkspace } from './init.ts';
import { simulatePlayback } from './simulate.ts';
import type { SimulateOptions, SimulateSpeed } from './simulate.ts';
import { CliError, cliError, parseArgs, runWorkspaceCommand } from './workspace-commands.ts';

const SIMULATE_FLAGS = ['--workspace', '--action', '--ticks', '--dt', '--speed', '--facing'];
const USAGE = 'Usage: pxs-gen simulate --workspace <dir> --ticks <n> [--action <id>] [--dt <ms>] [--speed 0.25|0.5|1|2] [--facing e|w] [--hide-equipment]';

function usage(message: string): CliError {
  return new CliError('USAGE', `${message}\n${USAGE}`, null, 1);
}

function parseSimulateArgs(args: readonly string[]): SimulateOptions {
  const { values, booleans } = parseArgs(args, SIMULATE_FLAGS, ['--hide-equipment']);
  const workspace = values.get('--workspace');
  if (workspace === undefined) throw usage('missing required flag --workspace');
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
  return {
    workspace,
    actionId: values.get('--action'),
    ticks,
    dtMs,
    speed,
    facing,
    hideEquipment: booleans.has('--hide-equipment'),
  };
}

export async function main(args: readonly string[] = process.argv.slice(2), options: { distDir?: string } = {}): Promise<number> {
  try {
    const command = args[0];
    if (command === undefined) throw new CliError('USAGE', 'missing command', null, 1);
    if (command === 'preview') {
      const { runPreview } = await import('./preview.ts');
      return await runPreview(args.slice(1), options.distDir);
    }
    const output = command === 'simulate'
      ? { result: await simulatePlayback(parseSimulateArgs(args.slice(1))), exitCode: 0 }
      : command === 'init'
        ? await initWorkspace(args.slice(1))
        : await runWorkspaceCommand(command, args.slice(1));
    process.stdout.write(`${canonicalStringify(output.result)}\n`);
    return output.exitCode;
  } catch (error) {
    const failure = cliError(error);
    const { code, message, details } = failure;
    process.stderr.write(`${canonicalStringify({ code, message, details })}\n`);
    return failure.exitCode;
  }
}
