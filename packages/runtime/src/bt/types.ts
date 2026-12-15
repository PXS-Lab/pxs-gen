import type { CharacterBundle } from '@pxs-gen/protocol';
import type { Issue } from '@pxs-gen/protocol';
import type { Runtime, RuntimeEvent, StepResult, Transition } from '../index.ts';
import type { RuntimePlugin } from '../plugins.ts';

export type BtStatus = 'RUNNING' | 'SUCCESS' | 'FAILURE';
export type BtScalar = number | boolean | string | null;
export type BtJson = BtScalar | BtJson[] | { [key: string]: BtJson };

export interface BtLeaf {
  id: string;
  type: string;
  params?: Record<string, BtJson>;
  waitForCompletion?: boolean;
}

export interface BtComposite {
  id: string;
  type: 'sequence' | 'selector' | 'parallel';
  policy?: 'require_all' | 'require_one';
  children: BtNode[];
}

export interface BtDecorator {
  id: string;
  type: 'cooldown' | 'timeout';
  durationMs: number;
  child: BtNode;
}

export type BtNode = BtLeaf | BtComposite | BtDecorator;

export interface BtLeafNode extends BtLeaf {
  params?: Record<string, BtJson>;
}

export interface BehaviorTreeSpec {
  schema: 'pxs-gen/bt/1';
  id: string;
  root: BtNode;
}

export interface WorldSensorSnapshot {
  tick: number;
  simTimeMs: number;
  sensors: Readonly<Record<string, BtScalar>>;
  ttlMs?: number;
}

export interface IntentEnvelope {
  id: string;
  nodeId: string;
  type: string;
  params: Readonly<Record<string, BtJson>>;
  waitForCompletion: boolean;
}

export interface Blackboard {
  get(scope: 'persistent' | 'episode', key: string): BtJson | undefined;
  set(scope: 'persistent' | 'episode', key: string, value: BtJson): void;
  snapshot(): { persistent: Record<string, BtJson>; episode: Record<string, BtJson> };
  resetEpisode(): void;
}

export type TraceRecord =
  | { seq: number; tick: number; simTimeMs: number; kind: 'node'; nodeId: string; status: BtStatus }
  | { seq: number; tick: number; simTimeMs: number; kind: 'intent_queued'; intentId: string; nodeId: string; type: string; waitForCompletion: boolean }
  | { seq: number; tick: number; simTimeMs: number; kind: 'intent_bound'; intentId: string; nodeId: string; instance: number; actionId: string }
  | { seq: number; tick: number; simTimeMs: number; kind: 'intent_rejected'; intentId: string; nodeId: string; reason: string }
  | { seq: number; tick: number; simTimeMs: number; kind: 'intent_resolved'; intentId: string; nodeId: string; instance: number; status: 'SUCCESS' | 'FAILURE'; cause: 'action_end' | 'action_interrupted' | 'cancelled' }
  | { seq: number; tick: number; simTimeMs: number; kind: 'emit'; nodeId: string; event: string; payload?: BtJson };

export type TraceDraft =
  | { kind: 'node'; nodeId: string; status: BtStatus }
  | { kind: 'intent_queued'; intentId: string; nodeId: string; type: string; waitForCompletion: boolean }
  | { kind: 'intent_bound'; intentId: string; nodeId: string; instance: number; actionId: string }
  | { kind: 'intent_rejected'; intentId: string; nodeId: string; reason: string }
  | { kind: 'intent_resolved'; intentId: string; nodeId: string; instance: number; status: 'SUCCESS' | 'FAILURE'; cause: 'action_end' | 'action_interrupted' | 'cancelled' }
  | { kind: 'emit'; nodeId: string; event: string; payload?: BtJson };

export interface TickOutput {
  tick: number;
  simTimeMs: number;
  status: BtStatus;
  trace: TraceRecord[];
  intents: IntentEnvelope[];
  events: RuntimeEvent[];
  transitions: readonly Transition[];
  rejected: readonly StepResult['rejected'][number][];
  activeNodeIds: string[];
}

export interface BtRunnerSnapshot {
  tick: number;
  simTimeMs: number;
  status: BtStatus;
  activeNodeIds: string[];
  pendingIntentIds: string[];
  bound: Record<string, number>;
  rngState: number;
  traceHash: string;
}

export type BtVocabularyVerdict = {
  path: string;
  kind: 'intent' | 'action' | 'event';
  name: string;
  verdict: 'valid_builtin' | 'valid_registered' | 'unknown_preserved';
};

export type BtErrorCode =
  | 'BT_TREE_INVALID'
  | 'BT_SNAPSHOT'
  | 'BT_UNKNOWN_VOCAB'
  | 'BT_BLACKBOARD_VALUE'
  | 'BT_SIMULATE_INVALID'
  | 'RNG_OUTSIDE_TICK';

export class BtError extends Error {
  readonly code: BtErrorCode;
  constructor(code: BtErrorCode, message: string) {
    super(message);
    this.name = 'BtError';
    this.code = code;
  }
}

export interface BtRunnerOptions {
  runtime: Runtime;
  tree: BehaviorTreeSpec;
  seed: number | string;
  fixedDtMs: number;
  mode?: 'lenient' | 'strict';
  blackboard?: Blackboard;
}

export interface BtValidationOptions {
  mode?: 'lenient' | 'strict';
  plugins?: readonly RuntimePlugin[];
}

export interface BtValidationResult {
  ok: boolean;
  issues: Issue[];
  vocabulary: BtVocabularyVerdict[];
}

export type { CharacterBundle };
