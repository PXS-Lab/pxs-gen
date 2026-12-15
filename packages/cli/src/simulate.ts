import type { CharacterBundle } from '@pxs-gen/protocol';
import { simulateBehaviorTree } from '@pxs-gen/runtime';
import type { BehaviorTreeSpec, SimulationResult, WorldSensorSnapshot } from '@pxs-gen/runtime';
import { CharacterWorkspace } from '@pxs-gen/workspace';

import { CliError, readJson } from './workspace-commands.ts';

export interface SimulateFilesOptions {
  bundle?: string;
  tree?: string;
  workspace?: string;
  ticks: number;
  seed: number;
  fixedDtMs?: number;
  sensors?: string;
  mode?: 'lenient' | 'strict';
}

function isScalar(value: unknown): boolean {
  return value === null || typeof value === 'string' || typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value));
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
  let bundle: CharacterBundle;
  let tree: BehaviorTreeSpec;
  if (options.workspace !== undefined) {
    const workspace = await CharacterWorkspace.open(options.workspace);
    bundle = workspace.readBundle();
    const workspaceTree = workspace.tree;
    if (options.tree !== undefined) {
      tree = await readJson(options.tree, 'tree') as BehaviorTreeSpec;
    } else if (workspaceTree !== null) {
      tree = workspaceTree;
    } else {
      throw new CliError('INPUT_INVALID', `workspace "${workspace.path}" has no bt.json; pass --tree <file>`);
    }
  } else {
    if (options.bundle === undefined || options.tree === undefined) {
      throw new CliError('USAGE', 'simulate requires --bundle and --tree, or --workspace', null, 1);
    }
    [bundle, tree] = await Promise.all([
      readJson(options.bundle, 'bundle') as Promise<CharacterBundle>,
      readJson(options.tree, 'tree') as Promise<BehaviorTreeSpec>,
    ]);
  }
  const sensors = options.sensors === undefined ? undefined : await readJson(options.sensors, 'sensors');
  return simulateBehaviorTree({
    bundle,
    tree,
    ticks: options.ticks,
    seed: options.seed,
    fixedDtMs: options.fixedDtMs,
    sensorLog: sensors === undefined ? undefined : readSensorLog(sensors),
    mode: options.mode,
  });
}

