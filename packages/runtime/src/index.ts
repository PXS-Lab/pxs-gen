import type { CharacterBundle, ClipState, DirectionId } from '@pxs-gen/protocol';
import type { RuntimePlugin } from './plugins.ts';

export type RuntimeErrorCode =
  | 'FIXED_DT'
  | 'BUNDLE_INVALID'
  | 'ROUTE_CYCLE'
  | 'PLUGIN_DUPLICATE'
  | 'PLUGIN_VOCAB'
  | 'INTENT_SHAPE'
  | 'UNKNOWN_ACTION'
  | 'UNKNOWN_SLOT'
  | 'PART_SLOT_MISMATCH'
  | 'SLOT_REQUIRED'
  | 'FACING_NOT_ADMITTED'
  | 'DELTA_INVALID'
  | 'RNG_OUTSIDE_TICK';

export class RuntimeError extends Error {
  readonly code: RuntimeErrorCode;
  constructor(code: RuntimeErrorCode, message: string) {
    super(message);
    this.name = 'RuntimeError';
    this.code = code;
  }
}

export interface RuntimeOptions {
  bundle: CharacterBundle;
  seed: number | string;
  fixedDtMs: number;
  maxSubsteps?: number;
  defaultActionId?: string;
  plugins?: readonly RuntimePlugin[];
}

export type Intent =
  | { kind: 'action'; action: string; inputTag?: string; restart?: boolean }
  | { kind: 'equip'; slot: string; part: string }
  | { kind: 'unequip'; slot: string }
  | { kind: 'facing'; direction: DirectionId };

export interface RuntimeEvent {
  ordinal: number;
  tick: number;
  simTimeMs: number;
  source: 'runtime' | 'authored';
  type: string;
  actionId: string;
  instance: number;
  elapsedMs: number;
  eventId?: string;
  payload?: Readonly<Record<string, unknown>>;
}

export interface Transition {
  from: string | null;
  to: string;
  instance: number;
  cause: 'request' | 'combo' | 'default' | 'restart';
}

export interface StepResult {
  tick: number;
  transitions: readonly Transition[];
  rejected: readonly { intent: Intent; reason: 'INTERRUPT_DENIED' | 'UNKNOWN_ACTION' }[];
}

export interface RuntimeSample {
  actionId: string;
  instance: number;
  elapsedMs: number;
  sampleElapsedMs: number;
  phase: 'active' | 'resting';
  clip: ClipState;
}

export interface RuntimeSnapshot {
  tick: number;
  simTimeMs: number;
  stateHash: string;
  eventHash: string;
  lastEventOrdinal: number;
  action: { actionId: string; instance: number; elapsedMs: number; phase: 'active' | 'resting' } | null;
  equipment: Readonly<Record<string, string>>;
  facing: DirectionId | null;
  rngState: number;
  pendingIntents: number;
}

export type { RuntimePlugin, PluginContext, PluginRegistry } from './plugins.ts';
export type { AdvanceResult } from './clock.ts';
export { Runtime } from './runtime.ts';
export { simulateBehaviorTree } from './simulate.ts';
export type { SimulationOptions, SimulationResult } from './simulate.ts';
export { BehaviorTreeRunner, BtError, validateBehaviorTree } from './bt/index.ts';
export type {
  BehaviorTreeSpec,
  Blackboard,
  BtComposite,
  BtDecorator,
  BtErrorCode,
  BtJson,
  BtLeaf,
  BtNode,
  BtRunnerOptions,
  BtRunnerSnapshot,
  BtScalar,
  BtStatus,
  BtVocabularyVerdict,
  IntentEnvelope,
  TickOutput,
  TraceRecord,
  WorldSensorSnapshot,
} from './bt/index.ts';
