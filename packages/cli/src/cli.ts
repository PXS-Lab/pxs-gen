import { canonicalStringify } from '@pxs-gen/protocol';

import { CliError, simulateFromFiles, simulationError } from './simulate.ts';
import type { SimulateFilesOptions } from './simulate.ts';

const FLAGS: Record<string, true> = {
  '--bundle': true,
  '--tree': true,
  '--ticks': true,
  '--seed': true,
  '--fixed-dt': true,
  '--sensors': true,
};
const USAGE = 'Usage: pxs-gen simulate --bundle <file> --tree <file> --ticks <n> --seed <n> [--fixed-dt <ms>] [--sensors <file>] [--strict]';

function usage(message: string): CliError {
  return new CliError('USAGE', `${message}\n${USAGE}`, null, 1);
}

function parseArgs(args: readonly string[]): SimulateFilesOptions {
  const values = new Map<string, string>();
  let strict = false;
  for (let index = 0; index < args.length; index += 1) {
    const flag = args[index];
    if (flag === '--strict') {
      strict = true;
      continue;
    }
    if (!Object.hasOwn(FLAGS, flag)) throw usage(`unknown flag "${flag}"`);
    const value = args[index + 1];
    if (value === undefined || value.startsWith('--')) throw usage(`missing value for ${flag}`);
    if (values.has(flag)) throw usage(`duplicate flag ${flag}`);
    values.set(flag, value);
    index += 1;
  }
  for (const required of ['--bundle', '--tree', '--ticks', '--seed']) {
    if (!values.has(required)) throw usage(`missing required flag ${required}`);
  }
  const ticks = Number(values.get('--ticks'));
  const seed = Number(values.get('--seed'));
  if (!Number.isFinite(seed)) throw new CliError('INPUT_INVALID', '--seed must be a finite number');
  return {
    bundle: values.get('--bundle') as string,
    tree: values.get('--tree') as string,
    ticks,
    seed,
    fixedDtMs: values.has('--fixed-dt') ? Number(values.get('--fixed-dt')) : undefined,
    sensors: values.get('--sensors'),
    mode: strict ? 'strict' : undefined,
  };
}

export async function main(args: readonly string[] = process.argv.slice(2)): Promise<number> {
  try {
    if (args[0] !== 'simulate') throw usage(args.length === 0 ? 'missing command' : `unknown command "${args[0]}"`);
    const result = await simulateFromFiles(parseArgs(args.slice(1)));
    process.stdout.write(`${canonicalStringify(result)}\n`);
    return 0;
  } catch (error) {
    const failure = simulationError(error);
    const { code, message, details } = failure;
    process.stderr.write(`${canonicalStringify({ code, message, details })}\n`);
    return failure.exitCode;
  }
}
