import { canonicalStringify } from '@pxs-gen/protocol';
import type { DirectionId } from '@pxs-gen/protocol';
import type { Intent } from '../index.ts';
import { cloneBtJson } from './blackboard.ts';
import type {
  Blackboard,
  BtComposite,
  BtDecorator,
  BtJson,
  BtLeaf,
  BtNode,
  BtScalar,
  BtStatus,
  IntentEnvelope,
} from './types.ts';

export interface LeafRuntimeState {
  type: string;
  waitForCompletion: boolean;
  readyAtMs: number | null;
  stagedIntentId: string | null;
  bound: { intentId: string; instance: number } | null;
  resolved: BtStatus | null;
}

export interface NodeMachineState {
  leaf?: LeafRuntimeState;
  sequenceIndex?: number;
  selectorIndex?: number;
  parallelActive?: boolean;
  parallelStatuses?: Array<BtStatus | null>;
  deadlineMs?: number | null;
  lastTerminalMs?: number | null;
}

export interface EvalContext {
  tick: number;
  simTimeMs: number;
  sensors: Readonly<Record<string, BtScalar>>;
  blackboard: Blackboard;
  stateOf(node: BtNode): NodeMachineState;
  report(nodeId: string, status: BtStatus): void;
  stageIntent(
    node: BtLeaf,
    params: Record<string, BtJson>,
    type: string,
    waitForCompletion: boolean,
    queueForRuntime: boolean,
  ): IntentEnvelope;
  requestRuntime(intent: Intent, envelope: IntentEnvelope): string | null;
  emitEvent(nodeId: string, event: string, payload?: BtJson): void;
  dropPending(nodeId: string, intentId: string): boolean;
  emitResolved(
    intentId: string,
    nodeId: string,
    instance: number,
    status: 'SUCCESS' | 'FAILURE',
    cause: 'action_end' | 'action_interrupted' | 'cancelled',
  ): void;
  unbind(nodeId: string, instance: number): void;
  cancelStatus(nodeId: string): void;
}

const COMPOSITE_TYPES = new Set(['sequence', 'selector', 'parallel']);
const DECORATOR_TYPES = new Set(['cooldown', 'timeout']);

export function isCompositeNode(node: BtNode): node is BtComposite {
  return COMPOSITE_TYPES.has(node.type);
}

export function isDecoratorNode(node: BtNode): node is BtDecorator {
  return DECORATOR_TYPES.has(node.type);
}

export function createNodeState(node: BtNode): NodeMachineState {
  if (isCompositeNode(node)) {
    return { sequenceIndex: 0, selectorIndex: 0, parallelActive: false };
  }
  if (isDecoratorNode(node)) {
    return node.type === 'cooldown' ? { lastTerminalMs: null } : { deadlineMs: null };
  }
  return {
    leaf: {
      type: node.type,
      waitForCompletion: node.waitForCompletion === true,
      readyAtMs: null,
      stagedIntentId: null,
      bound: null,
      resolved: null,
    },
  };
}

function stagePlayAction(node: BtLeaf, state: LeafRuntimeState, ctx: EvalContext): void {
  const params = node.params ?? {};
  const envelopeParams: Record<string, BtJson> = { action: params.action };
  if (params.inputTag !== undefined) envelopeParams.inputTag = params.inputTag;
  if (params.restart !== undefined) envelopeParams.restart = params.restart;
  ctx.stageIntent(node, envelopeParams, 'play_action', state.waitForCompletion, true);
}

function checkComparison(params: Record<string, BtJson>, actual: BtJson | undefined): boolean {
  const op = params.op;
  if (op === 'exists') return actual !== undefined;
  if (actual === undefined) return false;
  const hasValue = Object.hasOwn(params, 'value');
  const expected = params.value;
  if (op === 'eq') {
    if (!hasValue) return false;
    return canonicalStringify(actual) === canonicalStringify(expected);
  }
  if (op === 'ne') {
    if (!hasValue) return true;
    return canonicalStringify(actual) !== canonicalStringify(expected);
  }
  if (typeof actual === 'number' && typeof expected === 'number') {
    if (op === 'lt') return actual < expected;
    if (op === 'lte') return actual <= expected;
    if (op === 'gt') return actual > expected;
    return actual >= expected;
  }
  if (typeof actual === 'string' && typeof expected === 'string') {
    if (op === 'lt') return actual < expected;
    if (op === 'lte') return actual <= expected;
    if (op === 'gt') return actual > expected;
    return actual >= expected;
  }
  return false;
}

function evaluateLeaf(node: BtLeaf, state: LeafRuntimeState, ctx: EvalContext): BtStatus {
  const params = node.params ?? {};
  const type = node.type;

  if (type === 'play_action') {
    if (state.resolved !== null) {
      const status = state.resolved;
      state.resolved = null;
      ctx.report(node.id, status);
      return status;
    }
    if (state.waitForCompletion) {
      if (state.stagedIntentId !== null || state.bound !== null) {
        ctx.report(node.id, 'RUNNING');
        return 'RUNNING';
      }
      stagePlayAction(node, state, ctx);
      ctx.report(node.id, 'RUNNING');
      return 'RUNNING';
    }
    stagePlayAction(node, state, ctx);
    ctx.report(node.id, 'SUCCESS');
    return 'SUCCESS';
  }

  if (type === 'move_to') {
    ctx.stageIntent(
      node,
      { target: cloneBtJson(params.target) },
      'move_to',
      false,
      false,
    );
    ctx.report(node.id, 'SUCCESS');
    return 'SUCCESS';
  }

  if (type === 'face') {
    const direction = params.direction as DirectionId;
    const envelope = ctx.stageIntent(node, { direction }, 'face', false, false);
    const error = ctx.requestRuntime({ kind: 'facing', direction }, envelope);
    const status: BtStatus = error === null ? 'SUCCESS' : 'FAILURE';
    ctx.report(node.id, status);
    return status;
  }

  if (type === 'equip') {
    const slot = params.slot as string;
    const part = params.part as string;
    const envelope = ctx.stageIntent(node, { slot, part }, 'equip', false, false);
    const error = ctx.requestRuntime({ kind: 'equip', slot, part }, envelope);
    const status: BtStatus = error === null ? 'SUCCESS' : 'FAILURE';
    ctx.report(node.id, status);
    return status;
  }

  if (type === 'wait') {
    if (state.readyAtMs === null) state.readyAtMs = ctx.simTimeMs + (params.durationMs as number);
    if (ctx.simTimeMs < state.readyAtMs) {
      ctx.report(node.id, 'RUNNING');
      return 'RUNNING';
    }
    state.readyAtMs = null;
    ctx.report(node.id, 'SUCCESS');
    return 'SUCCESS';
  }

  if (type === 'check') {
    const key = params.key as string;
    const from = (params.from as string | undefined) ?? 'sensor';
    const actual = from === 'sensor' ? ctx.sensors[key] : ctx.blackboard.get(from as 'persistent' | 'episode', key);
    const status: BtStatus = checkComparison(params, actual) ? 'SUCCESS' : 'FAILURE';
    ctx.report(node.id, status);
    return status;
  }

  if (type === 'set_bb') {
    const scope = (params.scope as string | undefined) === 'persistent' ? 'persistent' : 'episode';
    ctx.blackboard.set(scope, params.key as string, params.value);
    ctx.report(node.id, 'SUCCESS');
    return 'SUCCESS';
  }

  if (type === 'emit') {
    ctx.emitEvent(node.id, params.event as string, Object.hasOwn(params, 'payload') ? params.payload : undefined);
    ctx.report(node.id, 'SUCCESS');
    return 'SUCCESS';
  }

  ctx.stageIntent(node, { ...params }, type, node.waitForCompletion === true, false);
  ctx.report(node.id, 'SUCCESS');
  return 'SUCCESS';
}

function evaluateLeafNode(node: BtLeaf, ctx: EvalContext): BtStatus {
  const state = ctx.stateOf(node).leaf as LeafRuntimeState;
  return evaluateLeaf(node, state, ctx);
}

function evaluateComposite(node: BtComposite, ctx: EvalContext): BtStatus {
  const machine = ctx.stateOf(node);
  if (node.type === 'sequence') {
    let index = machine.sequenceIndex ?? 0;
    while (index < node.children.length) {
      const status = evaluateNode(node.children[index], ctx);
      if (status === 'RUNNING') {
        machine.sequenceIndex = index;
        ctx.report(node.id, 'RUNNING');
        return 'RUNNING';
      }
      if (status === 'FAILURE') {
        machine.sequenceIndex = 0;
        ctx.report(node.id, 'FAILURE');
        return 'FAILURE';
      }
      index += 1;
    }
    machine.sequenceIndex = 0;
    ctx.report(node.id, 'SUCCESS');
    return 'SUCCESS';
  }

  if (node.type === 'selector') {
    let index = machine.selectorIndex ?? 0;
    while (index < node.children.length) {
      const status = evaluateNode(node.children[index], ctx);
      if (status === 'RUNNING') {
        machine.selectorIndex = index;
        ctx.report(node.id, 'RUNNING');
        return 'RUNNING';
      }
      if (status === 'SUCCESS') {
        machine.selectorIndex = 0;
        ctx.report(node.id, 'SUCCESS');
        return 'SUCCESS';
      }
      index += 1;
    }
    machine.selectorIndex = 0;
    ctx.report(node.id, 'FAILURE');
    return 'FAILURE';
  }

  if (!machine.parallelActive) {
    machine.parallelActive = true;
    machine.parallelStatuses = node.children.map(() => null);
  }
  const statuses = machine.parallelStatuses as Array<BtStatus | null>;
  for (let index = 0; index < node.children.length; index += 1) {
    const previous = statuses[index];
    if (previous === 'SUCCESS' || previous === 'FAILURE') continue;
    statuses[index] = evaluateNode(node.children[index], ctx);
  }
  let overall: BtStatus;
  if (node.policy === 'require_all') {
    if (statuses.includes('FAILURE')) overall = 'FAILURE';
    else if (statuses.every((status) => status === 'SUCCESS')) overall = 'SUCCESS';
    else overall = 'RUNNING';
  } else {
    if (statuses.includes('SUCCESS')) overall = 'SUCCESS';
    else if (statuses.every((status) => status === 'FAILURE')) overall = 'FAILURE';
    else overall = 'RUNNING';
  }
  if (overall !== 'RUNNING') {
    for (let index = 0; index < node.children.length; index += 1) {
      if (statuses[index] === 'RUNNING') cancelNode(node.children[index], ctx);
    }
    machine.parallelActive = false;
    machine.parallelStatuses = undefined;
  }
  ctx.report(node.id, overall);
  return overall;
}

function evaluateDecorator(node: BtDecorator, ctx: EvalContext): BtStatus {
  const machine = ctx.stateOf(node);
  if (node.type === 'cooldown') {
    const last = machine.lastTerminalMs ?? null;
    if (last !== null && ctx.simTimeMs < last + node.durationMs) {
      ctx.report(node.id, 'FAILURE');
      return 'FAILURE';
    }
    const status = evaluateNode(node.child, ctx);
    if (status === 'SUCCESS' || status === 'FAILURE') {
      machine.lastTerminalMs = ctx.simTimeMs;
      ctx.report(node.id, status);
      return status;
    }
    ctx.report(node.id, 'RUNNING');
    return 'RUNNING';
  }

  if (machine.deadlineMs === null || machine.deadlineMs === undefined) {
    machine.deadlineMs = ctx.simTimeMs + node.durationMs;
  }
  if (ctx.simTimeMs >= machine.deadlineMs) {
    machine.deadlineMs = null;
    cancelNode(node.child, ctx);
    ctx.report(node.id, 'FAILURE');
    return 'FAILURE';
  }
  const status = evaluateNode(node.child, ctx);
  if (status !== 'RUNNING') machine.deadlineMs = null;
  ctx.report(node.id, status);
  return status;
}

export function evaluateNode(node: BtNode, ctx: EvalContext): BtStatus {
  if (isCompositeNode(node)) return evaluateComposite(node, ctx);
  if (isDecoratorNode(node)) return evaluateDecorator(node, ctx);
  return evaluateLeafNode(node as BtLeaf, ctx);
}

function cancelLeaf(node: BtLeaf, state: LeafRuntimeState, ctx: EvalContext): void {
  if (state.stagedIntentId !== null) {
    const intentId = state.stagedIntentId;
    state.stagedIntentId = null;
    if (ctx.dropPending(node.id, intentId)) {
      ctx.emitResolved(intentId, node.id, 0, 'FAILURE', 'cancelled');
    }
  }
  if (state.bound !== null) {
    const binding = state.bound;
    state.bound = null;
    ctx.unbind(node.id, binding.instance);
    ctx.emitResolved(binding.intentId, node.id, binding.instance, 'FAILURE', 'cancelled');
  }
  state.resolved = null;
  state.readyAtMs = null;
  ctx.cancelStatus(node.id);
}

export function cancelNode(node: BtNode, ctx: EvalContext): void {
  const machine = ctx.stateOf(node);
  if (isCompositeNode(node)) {
    machine.sequenceIndex = 0;
    machine.selectorIndex = 0;
    machine.parallelActive = false;
    machine.parallelStatuses = undefined;
    for (const child of node.children) cancelNode(child, ctx);
    ctx.cancelStatus(node.id);
    return;
  }
  if (isDecoratorNode(node)) {
    if (node.type === 'timeout') machine.deadlineMs = null;
    cancelNode(node.child, ctx);
    ctx.cancelStatus(node.id);
    return;
  }
  cancelLeaf(node as BtLeaf, machine.leaf as LeafRuntimeState, ctx);
}
