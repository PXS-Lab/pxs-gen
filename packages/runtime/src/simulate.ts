import { Runtime } from './runtime.ts';
import { BehaviorTreeRunner, BtError } from './bt/index.ts';
import type {
  BehaviorTreeSpec,
  BtRunnerSnapshot,
  RuntimeEvent,
  RuntimeSnapshot,
  TraceRecord,
  WorldSensorSnapshot,
} from './index.ts';
import type { CharacterBundle } from '@pxs-gen/protocol';

export interface SimulationOptions {
  bundle: CharacterBundle;
  tree: BehaviorTreeSpec;
  ticks: number;
  seed: number | string;
  fixedDtMs?: number;
  sensorLog?: readonly WorldSensorSnapshot[];
  mode?: 'lenient' | 'strict';
}

export interface SimulationResult {
  tickCount: number;
  trace: TraceRecord[];
  events: RuntimeEvent[];
  finalSnapshot: RuntimeSnapshot;
  runner: BtRunnerSnapshot;
  stateHash: string;
  eventHash: string;
  traceHash: string;
  stats: { playActionIntents: number; duplicateTriggers: number; rejectedIntents: number };
}

export function simulateBehaviorTree(options: SimulationOptions): SimulationResult {
  const fixedDtMs = options.fixedDtMs ?? 16;
  if (!Number.isInteger(options.ticks) || options.ticks <= 0 || options.ticks > 1_000_000) {
    throw new BtError('BT_SIMULATE_INVALID', 'ticks must be a positive integer at most 1000000');
  }
  if (!Number.isFinite(fixedDtMs) || fixedDtMs <= 0) {
    throw new BtError('BT_SIMULATE_INVALID', 'fixedDtMs must be a positive finite number');
  }

  const runtime = new Runtime({ bundle: options.bundle, seed: options.seed, fixedDtMs });
  const runner = new BehaviorTreeRunner({
    runtime,
    tree: options.tree,
    seed: options.seed,
    fixedDtMs,
    mode: options.mode,
  });
  const trace: TraceRecord[] = [];
  const events: RuntimeEvent[] = [];
  const sensorLog = options.sensorLog ?? [];
  const outstandingPlayActions = new Set<string>();
  const stats = { playActionIntents: 0, duplicateTriggers: 0, rejectedIntents: 0 };

  for (let tick = 1; tick <= options.ticks; tick += 1) {
    const source = sensorLog[tick - 1] ?? sensorLog[sensorLog.length - 1] ?? { sensors: {} };
    const output = runner.tick({ ...source, tick, simTimeMs: tick * fixedDtMs });
    for (const record of output.trace) {
      trace.push(record);
      if (record.kind === 'intent_queued' && record.type === 'play_action') {
        stats.playActionIntents += 1;
        if (record.waitForCompletion) {
          if (outstandingPlayActions.has(record.nodeId)) stats.duplicateTriggers += 1;
          outstandingPlayActions.add(record.nodeId);
        }
      } else if ((record.kind === 'intent_rejected' || record.kind === 'intent_resolved') && outstandingPlayActions.has(record.nodeId)) {
        outstandingPlayActions.delete(record.nodeId);
      }
      if (record.kind === 'intent_rejected') stats.rejectedIntents += 1;
    }
    for (const event of output.events) events.push(event);
  }

  const finalSnapshot = runtime.snapshot();
  const runnerSnapshot = runner.snapshot();
  return {
    tickCount: options.ticks,
    trace,
    events,
    finalSnapshot,
    runner: runnerSnapshot,
    stateHash: finalSnapshot.stateHash,
    eventHash: finalSnapshot.eventHash,
    traceHash: runnerSnapshot.traceHash,
    stats,
  };
}
