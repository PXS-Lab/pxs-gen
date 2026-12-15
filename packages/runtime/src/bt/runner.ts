import { canonicalHash, canonicalStringify, resolveActionId } from '@pxs-gen/protocol';
import type { CharacterBundle } from '@pxs-gen/protocol';
import { RuntimeError } from '../index.ts';
import type { Intent, Runtime, RuntimeEvent, StepResult, Transition } from '../index.ts';
import { createRng } from '../rng.ts';
import type { Rng } from '../rng.ts';
import { cloneBtJson, createBlackboard } from './blackboard.ts';
import { createNodeState, evaluateNode, isCompositeNode, isDecoratorNode } from './nodes.ts';
import type { EvalContext, NodeMachineState } from './nodes.ts';
import { BtError } from './types.ts';
import type {
  BehaviorTreeSpec,
  Blackboard,
  BtComposite,
  BtDecorator,
  BtJson,
  BtLeaf,
  BtNode,
  BtRunnerOptions,
  BtRunnerSnapshot,
  BtStatus,
  BtVocabularyVerdict,
  IntentEnvelope,
  TickOutput,
  TraceDraft,
  TraceRecord,
  WorldSensorSnapshot,
} from './types.ts';
import { validateBehaviorTree } from './validate.ts';

interface PendingEnvelope {
  envelope: IntentEnvelope;
  node: BtLeaf;
}

interface RequestedEnvelope {
  envelope: IntentEnvelope;
  node: BtLeaf;
  intent: Intent;
  intentKey: string;
}

function cloneParams(params: Record<string, BtJson>): Record<string, BtJson> {
  const copy: Record<string, BtJson> = {};
  for (const key of Object.keys(params)) {
    Object.defineProperty(copy, key, {
      value: cloneBtJson(params[key]),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return copy;
}

function collectNodes(node: BtNode, out: BtNode[]): void {
  out.push(node);
  if (isCompositeNode(node)) {
    for (const child of (node as BtComposite).children) collectNodes(child, out);
  } else if (isDecoratorNode(node)) {
    collectNodes((node as BtDecorator).child, out);
  }
}

/** The Runtime keeps its bundle private; the runner is an internal same-package consumer. */
function bundleOf(runtime: Runtime): CharacterBundle {
  const internals = runtime as unknown as { bundle: CharacterBundle };
  return internals.bundle;
}

export class BehaviorTreeRunner {
  readonly blackboard: Blackboard;
  readonly vocabulary: readonly BtVocabularyVerdict[];
  private readonly runtime: Runtime;
  private readonly bundle: CharacterBundle;
  private readonly tree: BehaviorTreeSpec;
  private readonly fixedDtMs: number;
  private readonly rng: Rng;
  private readonly nodeStates = new Map<string, NodeMachineState>();
  private readonly nodeById = new Map<string, BtNode>();
  private readonly lastStatus = new Map<string, BtStatus>();
  private readonly pending: PendingEnvelope[] = [];
  private readonly boundMap = new Map<string, number>();
  private stepCount = 0;
  private simTimeMs = 0;
  private status: BtStatus = 'RUNNING';
  private traceHash: string = canonicalHash([]);
  private seq = 0;
  private intentCounter = 0;
  private inTick = false;
  private tickRecords: TraceRecord[] = [];
  private tickIntents: IntentEnvelope[] = [];
  private currentTick = 0;
  private currentSimTimeMs = 0;

  constructor(options: BtRunnerOptions) {
    this.runtime = options.runtime;
    this.bundle = bundleOf(options.runtime);
    this.tree = options.tree;
    this.fixedDtMs = options.fixedDtMs;
    const validation = validateBehaviorTree(options.tree, this.bundle, {
      mode: options.mode,
      plugins: this.runtime.plugins.list(),
    });
    const structural = validation.issues.find((issue) => issue.code === 'BT_TREE_INVALID');
    if (structural) {
      throw new BtError('BT_TREE_INVALID', `${structural.code} at ${structural.path}: ${structural.message}`);
    }
    const vocabError = validation.issues.find((issue) => issue.code === 'unknown_preserved' && issue.severity === 'error');
    if (vocabError) {
      throw new BtError('BT_UNKNOWN_VOCAB', `${vocabError.code} at ${vocabError.path}: ${vocabError.message}`);
    }
    this.vocabulary = validation.vocabulary;
    this.blackboard = options.blackboard ?? createBlackboard();
    const nodes: BtNode[] = [];
    collectNodes(this.tree.root, nodes);
    for (const node of nodes) {
      this.nodeById.set(node.id, node);
      this.nodeStates.set(node.id, createNodeState(node));
    }
    this.rng = createRng(options.seed, () => {
      if (!this.inTick) throw new BtError('RNG_OUTSIDE_TICK', 'random() is only allowed during tick()');
      return true;
    });
  }

  random(): number {
    return this.rng.random();
  }

  private appendTrace(draft: TraceDraft): TraceRecord {
    this.seq += 1;
    const base = { seq: this.seq, tick: this.currentTick, simTimeMs: this.currentSimTimeMs };
    const record = { ...base, ...draft } as TraceRecord;
    this.traceHash = canonicalHash([this.traceHash, record]);
    this.tickRecords.push(record);
    return record;
  }

  private report(nodeId: string, status: BtStatus): void {
    if (this.lastStatus.get(nodeId) === status) return;
    this.lastStatus.set(nodeId, status);
    this.appendTrace({ kind: 'node', nodeId, status });
  }

  private contextFor(snapshot: WorldSensorSnapshot): EvalContext {
    const ctx: EvalContext = {
      tick: this.currentTick,
      simTimeMs: this.currentSimTimeMs,
      sensors: snapshot.sensors,
      blackboard: this.blackboard,
      stateOf: (node: BtNode) => this.nodeStates.get(node.id) as NodeMachineState,
      report: (nodeId, status) => this.report(nodeId, status),
      stageIntent: (node, params, type, waitForCompletion, queueForRuntime) => {
        this.intentCounter += 1;
        const envelope: IntentEnvelope = {
          id: `intent-${this.intentCounter}`,
          nodeId: node.id,
          type,
          params: cloneParams(params),
          waitForCompletion,
        };
        this.tickIntents.push(envelope);
        this.appendTrace({
          kind: 'intent_queued',
          intentId: envelope.id,
          nodeId: envelope.nodeId,
          type: envelope.type,
          waitForCompletion: envelope.waitForCompletion,
        });
        if (queueForRuntime) {
          this.pending.push({ envelope, node });
          const leaf = this.nodeStates.get(node.id)?.leaf;
          if (leaf) leaf.stagedIntentId = envelope.id;
        }
        return envelope;
      },
      requestRuntime: (intent, envelope) => {
        try {
          this.runtime.request(intent);
          return null;
        } catch (error) {
          if (error instanceof RuntimeError) {
            this.appendTrace({
              kind: 'intent_rejected',
              intentId: envelope.id,
              nodeId: envelope.nodeId,
              reason: error.code,
            });
            return error.code;
          }
          throw error;
        }
      },
      emitEvent: (nodeId, event, payload) => {
        if (payload !== undefined) this.appendTrace({ kind: 'emit', nodeId, event, payload: cloneBtJson(payload) });
        else this.appendTrace({ kind: 'emit', nodeId, event });
      },
      dropPending: (nodeId, intentId) => {
        const index = this.pending.findIndex((entry) => entry.envelope.id === intentId && entry.node.id === nodeId);
        if (index === -1) return false;
        this.pending.splice(index, 1);
        return true;
      },
      emitResolved: (intentId, nodeId, instance, status, cause) => {
        this.appendTrace({ kind: 'intent_resolved', intentId, nodeId, instance, status, cause });
      },
      unbind: (nodeId, instance) => {
        if (this.boundMap.get(nodeId) === instance) this.boundMap.delete(nodeId);
      },
      cancelStatus: (nodeId) => {
        if (this.lastStatus.get(nodeId) === 'RUNNING') this.report(nodeId, 'FAILURE');
      },
    };
    return ctx;
  }

  private activeNodeIds(): string[] {
    const ids: string[] = [];
    for (const [nodeId, status] of this.lastStatus) {
      if (status === 'RUNNING') ids.push(nodeId);
    }
    ids.sort();
    return ids;
  }

  tick(snapshot: WorldSensorSnapshot): TickOutput {
    const nextTick = this.stepCount + 1;
    const expectedSimTimeMs = snapshot.tick * this.fixedDtMs;
    if (snapshot.tick !== nextTick || snapshot.simTimeMs !== expectedSimTimeMs) {
      throw new BtError(
        'BT_SNAPSHOT',
        `expected tick ${nextTick} and simTimeMs ${nextTick * this.fixedDtMs}; received tick ${String(snapshot.tick)} and simTimeMs ${String(snapshot.simTimeMs)}`,
      );
    }
    this.stepCount = nextTick;
    this.simTimeMs = snapshot.simTimeMs;
    this.currentTick = snapshot.tick;
    this.currentSimTimeMs = snapshot.simTimeMs;
    this.tickRecords = [];
    this.tickIntents = [];
    this.inTick = true;
    try {
      // Step 2: request staged envelopes in staging order.
      const requested: RequestedEnvelope[] = [];
      const staged = this.pending.splice(0, this.pending.length);
      for (const entry of staged) {
        const leaf = this.nodeStates.get(entry.node.id)?.leaf;
        if (leaf && leaf.stagedIntentId === entry.envelope.id) leaf.stagedIntentId = null;
        const params = entry.envelope.params;
        const intent: Intent = {
          kind: 'action',
          action: params.action as string,
          ...(typeof params.inputTag === 'string' ? { inputTag: params.inputTag } : {}),
          ...(typeof params.restart === 'boolean' ? { restart: params.restart } : {}),
        };
        try {
          this.runtime.request(intent);
        } catch (error) {
          if (error instanceof RuntimeError) {
            this.appendTrace({
              kind: 'intent_rejected',
              intentId: entry.envelope.id,
              nodeId: entry.envelope.nodeId,
              reason: error.code,
            });
            if (leaf && leaf.waitForCompletion) if (leaf.waitForCompletion) leaf.resolved = 'FAILURE';
            continue;
          }
          throw error;
        }
        requested.push({ envelope: entry.envelope, node: entry.node, intent, intentKey: canonicalStringify(intent) });
      }

      // Step 3: advance the runtime and drain its events.
      const stepResult: StepResult = this.runtime.step(this.fixedDtMs);
      const events: RuntimeEvent[] = this.runtime.drainEvents();

      // Step 4: bind requested envelopes to runtime instances or reject them.
      const consumedTransitions = new Set<number>();
      for (const entry of requested) {
        const leaf = this.nodeStates.get(entry.node.id)?.leaf;
        if (!leaf) continue;
        const params = entry.envelope.params;
        const actionId = params.action as string;
        const rejectedEntry = stepResult.rejected.find((rejected) => canonicalStringify(rejected.intent) === entry.intentKey);
        if (rejectedEntry) {
          this.appendTrace({
            kind: 'intent_rejected',
            intentId: entry.envelope.id,
            nodeId: entry.envelope.nodeId,
            reason: rejectedEntry.reason,
          });
          if (leaf.waitForCompletion) leaf.resolved = 'FAILURE';
          continue;
        }
        const resolvedId = resolveActionId(this.bundle, actionId)?.actionId ?? null;
        let instance: number | null = null;
        if (resolvedId !== null) {
          for (let index = 0; index < stepResult.transitions.length; index += 1) {
            if (consumedTransitions.has(index)) continue;
            const transition = stepResult.transitions[index];
            if (transition.cause === 'default') continue;
            if (transition.to !== resolvedId) continue;
            consumedTransitions.add(index);
            instance = transition.instance;
            break;
          }
          if (instance === null) {
            const action = this.runtime.snapshot().action;
            if (action !== null && action.actionId === resolvedId && action.phase === 'active') instance = action.instance;
          }
        }
        if (instance === null) {
          this.appendTrace({
            kind: 'intent_rejected',
            intentId: entry.envelope.id,
            nodeId: entry.envelope.nodeId,
            reason: 'NOT_STARTED',
          });
          if (leaf.waitForCompletion) leaf.resolved = 'FAILURE';
          continue;
        }
        leaf.bound = { intentId: entry.envelope.id, instance };
        this.boundMap.set(entry.node.id, instance);
        this.appendTrace({
          kind: 'intent_bound',
          intentId: entry.envelope.id,
          nodeId: entry.envelope.nodeId,
          instance,
          actionId: resolvedId as string,
        });
      }

      // Step 5: resolve bound leaves from runtime action events.
      const resolutions: Array<{ nodeId: string; intentId: string; instance: number; status: 'SUCCESS' | 'FAILURE'; cause: 'action_end' | 'action_interrupted' }> = [];
      for (const [nodeId, instance] of this.boundMap) {
        const leaf = this.nodeStates.get(nodeId)?.leaf;
        if (!leaf || !leaf.bound || leaf.bound.instance !== instance) continue;
        let cause: 'action_end' | 'action_interrupted' | null = null;
        for (const event of events) {
          if (event.instance !== instance) continue;
          if (event.type === 'action_end') {
            cause = 'action_end';
            break;
          }
          if (event.type === 'action_interrupted') {
            cause = 'action_interrupted';
            break;
          }
        }
        if (cause === null) continue;
        const status: 'SUCCESS' | 'FAILURE' = cause === 'action_end' ? 'SUCCESS' : 'FAILURE';
        resolutions.push({ nodeId, intentId: leaf.bound.intentId, instance, status, cause });
        leaf.bound = null;
      }
      for (const resolution of resolutions) {
        this.boundMap.delete(resolution.nodeId);
        const leaf = this.nodeStates.get(resolution.nodeId)?.leaf;
        if (leaf && leaf.waitForCompletion) leaf.resolved = resolution.status;
        this.appendTrace({
          kind: 'intent_resolved',
          intentId: resolution.intentId,
          nodeId: resolution.nodeId,
          instance: resolution.instance,
          status: resolution.status,
          cause: resolution.cause,
        });
      }

      // Step 6: evaluate the tree with this tick's sensor snapshot.
      const ctx = this.contextFor(snapshot);
      const rootStatus = evaluateNode(this.tree.root, ctx);
      this.status = rootStatus;
      const activeNodeIds = this.activeNodeIds();
      const output: TickOutput = {
        tick: snapshot.tick,
        simTimeMs: snapshot.simTimeMs,
        status: rootStatus,
        trace: this.tickRecords,
        intents: this.tickIntents,
        events,
        transitions: stepResult.transitions,
        rejected: stepResult.rejected,
        activeNodeIds,
      };
      return output;
    } finally {
      this.inTick = false;
    }
  }

  snapshot(): BtRunnerSnapshot {
    const bound: Record<string, number> = {};
    for (const nodeId of [...this.boundMap.keys()].sort()) {
      bound[nodeId] = this.boundMap.get(nodeId) as number;
    }
    return {
      tick: this.stepCount,
      simTimeMs: this.simTimeMs,
      status: this.status,
      activeNodeIds: this.activeNodeIds(),
      pendingIntentIds: this.pending.map((entry) => entry.envelope.id),
      bound,
      rngState: this.rng.state,
      traceHash: this.traceHash,
    };
  }
}
