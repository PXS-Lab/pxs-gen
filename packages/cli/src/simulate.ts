import { readFile } from 'node:fs/promises';

import type { CharacterBundle } from '@pxs-gen/protocol';
import { BtError, RuntimeError, simulateBehaviorTree } from '@pxs-gen/runtime';
import type { BehaviorTreeSpec, SimulationResult, WorldSensorSnapshot } from '@pxs-gen/runtime';

export interface SimulateFilesOptions {
  bundle: string;
  tree: string;
  ticks: number;
  seed: number;
  fixedDtMs?: number;
  sensors?: string;
  mode?: 'lenient' | 'strict';
}

export class CliError extends Error {
  readonly code: string;
  readonly details: unknown;
  readonly exitCode: number;

  constructor(code: string, message: string, details: unknown = null, exitCode = 2) {
    super(message);
    this.name = 'CliError';
    this.code = code;
    this.details = details;
    this.exitCode = exitCode;
  }
}

function isScalar(value: unknown): boolean {
  return value === null || typeof value === 'string' || typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value));
}

async function readJson(path: string, label: string): Promise<unknown> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    throw new CliError('INPUT_INVALID', `cannot read ${label} file "${path}"`, {
      path,
      cause: error instanceof Error ? error.message : String(error),
    });
  }
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new CliError('INPUT_INVALID', `malformed JSON in ${label} file "${path}"`, {
      path,
      cause: error instanceof Error ? error.message : String(error),
    });
  }
}

function readSensorLog(value: unknown): WorldSensorSnapshot[] {
  if (!Array.isArray(value)) throw new CliError('INPUT_INVALID', 'sensors file must contain a JSON array');
  return value.map((entry, index) => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry) || !('sensors' in entry)) {
      throw new CliError('INPUT_INVALID', `sensors[${index}] must contain a scalar sensors object`, { index });
    }
    const { sensors } = entry;
    if (typeof sensors !== 'object' || sensors === null || Array.isArray(sensors) ||
      !Object.values(sensors).every(isScalar)) {
      throw new CliError('INPUT_INVALID', `sensors[${index}] must contain a scalar sensors object`, { index });
    }
    return entry as unknown as WorldSensorSnapshot;
  });
}

export async function simulateFromFiles(options: SimulateFilesOptions): Promise<SimulationResult> {
  const [bundle, tree, sensors] = await Promise.all([
    readJson(options.bundle, 'bundle'),
    readJson(options.tree, 'tree'),
    options.sensors === undefined ? undefined : readJson(options.sensors, 'sensors'),
  ]);
  return simulateBehaviorTree({
    bundle: bundle as CharacterBundle,
    tree: tree as BehaviorTreeSpec,
    ticks: options.ticks,
    seed: options.seed,
    fixedDtMs: options.fixedDtMs,
    sensorLog: sensors === undefined ? undefined : readSensorLog(sensors),
    mode: options.mode,
  });
}

export function simulationError(error: unknown): { code: string; message: string; details: unknown; exitCode: number } {
  if (error instanceof CliError) {
    return { code: error.code, message: error.message, details: error.details, exitCode: error.exitCode };
  }
  if (error instanceof BtError) {
    return {
      code: error.code,
      message: error.message,
      details: null,
      exitCode: error.code === 'BT_UNKNOWN_VOCAB' ? 3 : 2,
    };
  }
  if (error instanceof RuntimeError) {
    return { code: error.code, message: error.message, details: null, exitCode: 2 };
  }
  return {
    code: 'INTERNAL_ERROR',
    message: error instanceof Error ? error.message : String(error),
    details: null,
    exitCode: 2,
  };
}
