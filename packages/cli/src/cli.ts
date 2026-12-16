import { canonicalStringify } from '@pxs-gen/protocol';

import { initWorkspace } from './init.ts';
import { runPreview } from './preview.ts';
import { simulateFromFiles } from './simulate.ts';
import type { SimulateFilesOptions } from './simulate.ts';
import { CliError, cliError, parseArgs, runWorkspaceCommand } from './workspace-commands.ts';

const SIMULATE_FLAGS = [
  '--bundle', '--tree', '--workspace', '--ticks', '--seed', '--fixed-dt', '--sensors',
];
const USAGE = 'Usage: pxs-gen simulate --bundle <file> --tree <file> --ticks <n> --seed <n> [--fixed-dt <ms>] [--sensors <file>] [--strict]\n       pxs-gen simulate --workspace <dir> --ticks <n> --seed <n> [--tree <file>] [--fixed-dt <ms>] [--sensors <file>] [--strict]\n       pxs-gen bake-character --spec <rig.spec.json> --out <dir> [--facing 4dir|8dir] [--no-craft]\n         Bake a parametric structural under-drawing/multi-pose rig, not finished hero pixels.';

function usage(message: string): CliError {
  return new CliError('USAGE', `${message}\n${USAGE}`, null, 1);
}

function parseSimulateArgs(args: readonly string[]): SimulateFilesOptions {
  const { values, booleans } = parseArgs(args, SIMULATE_FLAGS, ['--strict']);
  const hasBundle = values.has('--bundle');
  const hasWorkspace = values.has('--workspace');
  if (hasBundle === hasWorkspace) throw usage('specify exactly one of --bundle or --workspace');
  if (!hasWorkspace && !values.has('--tree')) throw usage('missing required flag --tree');
  for (const required of ['--ticks', '--seed']) {
    if (!values.has(required)) throw usage(`missing required flag ${required}`);
  }
  const ticks = Number(values.get('--ticks'));
  const seed = Number(values.get('--seed'));
  if (!Number.isFinite(seed)) throw new CliError('INPUT_INVALID', '--seed must be a finite number');
  return {
    bundle: values.get('--bundle'),
    tree: values.get('--tree'),
    workspace: values.get('--workspace'),
    ticks,
    seed,
    fixedDtMs: values.has('--fixed-dt') ? Number(values.get('--fixed-dt')) : undefined,
    sensors: values.get('--sensors'),
    mode: booleans.has('--strict') ? 'strict' : undefined,
  };
}

export async function main(args: readonly string[] = process.argv.slice(2), options: { distDir?: string } = {}): Promise<number> {
  try {
    const command = args[0];
    if (command === undefined) throw usage('missing command');
    if (command === 'bake-character' && args.slice(1).includes('--help')) {
      process.stdout.write(`${USAGE}\n`);
      return 0;
    }
    if (command === 'preview') return await runPreview(args.slice(1), options.distDir);
    const output = command === 'simulate'
      ? { result: await simulateFromFiles(parseSimulateArgs(args.slice(1))), exitCode: 0 }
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
