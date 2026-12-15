import test from 'node:test';
import assert from 'node:assert/strict';

import { SCHEMA_VERSION } from '../../protocol/src/schema-version.ts';
import type { CharacterBundle } from '../../protocol/src/types.ts';
import { canonicalHash } from '../../protocol/src/hash.ts';
import { BehaviorTreeRunner, BtError, Runtime } from '../src/index.ts';
import type { BehaviorTreeSpec, BtNode, PluginContext, RuntimePlugin, TickOutput, TraceRecord } from '../src/index.ts';

type Json = Record<string, unknown>;

const DT = 10;

function makeBundle(mutate?: (bundle: Json) => void): CharacterBundle {
  const bundle: Json = {
    schemaVersion: SCHEMA_VERSION,
    id: 'bt.runner.hero',
    rig: {
      id: 'humanoid.standard',
      referenceHeight: 1,
      facing: { mode: '4dir', canonicalDirection: 'e' },
      sockets: { root: { pivot: [0, 0, 0] }, hand: { parent: 'root', pivot: [0.2, 0.4, 0] } },
      slots: {
        body: { socket: 'root', group: 'body', required: true },
        weapon: { socket: 'hand', group: 'gear' },
      },
    },
    palette: { id: 'hero', name: 'Hero', slots: { armor: { baseColor: [80, 120, 200, 255] } } },
    parts: {
      torso: { id: 'torso', name: 'Torso', slot: 'body', representations: {} },
      blade: { id: 'blade', name: 'Blade', slot: 'weapon', representations: {} },
    },
    actions: {
      base: { id: 'base', priority: 5, loop: true, clipId: 'idle' },
      attack: { id: 'attack', priority: 10, loop: false, clipId: 'once', durationMs: 100 },
      heavy: { id: 'heavy', priority: 10, loop: false, clipId: 'once', durationMs: 100 },
    },
    clips: {
      idle: { id: 'idle', loop: true, frames: [{ durationMs: 100, sockets: {} }] },
      once: { id: 'once', loop: false, frames: [{ durationMs: 100, sockets: {} }] },
    },
    equipment: { body: 'torso' },
  };
  mutate?.(bundle);
  return bundle as unknown as CharacterBundle;
}

function treeOf(id: string, root: BtNode): BehaviorTreeSpec {
  return { schema: 'pxs-gen/bt/1', id, root };
}

function snapshot(tick: number, sensors: Record<string, number | boolean | string | null> = {}) {
  return { tick, simTimeMs: tick * DT, sensors };
}

function createRunner(
  tree: BehaviorTreeSpec,
  options: { bundle?: CharacterBundle; seed?: number | string; plugins?: RuntimePlugin[]; mode?: 'lenient' | 'strict' } = {},
): { runtime: Runtime; runner: BehaviorTreeRunner } {
  const runtime = new Runtime({
    bundle: options.bundle ?? makeBundle(),
    seed: options.seed ?? 1,
    fixedDtMs: DT,
    ...(options.plugins ? { plugins: options.plugins } : {}),
  });
  const runner = new BehaviorTreeRunner({
    runtime,
    tree,
    seed: options.seed ?? 1,
    fixedDtMs: DT,
    ...(options.mode ? { mode: options.mode } : {}),
  });
  return { runtime, runner };
}

function runTicks(runner: BehaviorTreeRunner, count: number, sensors: Record<string, number | boolean | string | null> = {}): TickOutput[] {
  const outputs: TickOutput[] = [];
  for (let index = 0; index < count; index += 1) {
    const tick = index + 1;
    outputs.push(runner.tick(snapshot(tick, sensors)));
  }
  return outputs;
}

function nodeStatuses(output: TickOutput, nodeId?: string): Array<{ nodeId: string; status: string }> {
  const records: Array<{ nodeId: string; status: string }> = [];
  for (const record of output.trace) {
    if (record.kind === 'node' && (nodeId === undefined || record.nodeId === nodeId)) {
      records.push({ nodeId: record.nodeId, status: record.status });
    }
  }
  return records;
}

function expectBtError(fn: () => void, code: string): void {
  assert.throws(fn, (error: unknown) => error instanceof BtError && error.code === code);
}

// ---------------- F1/F4 replay and isolation ----------------

test('F1 same seed and sensor log replay across burst, split and stalled call schedules at equal tick', () => {
  const tree = treeOf('replay.tree', {
    id: 'seq',
    type: 'sequence',
    children: [
      { id: 'sense', type: 'check', params: { key: 'alert', op: 'eq', value: true } },
      { id: 'act', type: 'play_action', params: { action: 'attack' } },
      { id: 'pause', type: 'wait', params: { durationMs: 25 } },
      { id: 'emit', type: 'emit', params: { event: 'hit', payload: { done: true } } },
    ],
  });
  const sensorsFor = (tick: number) => ({ alert: tick % 7 === 1 || tick % 7 === 2 });
  const targetTick = 30;

  function run(chunks: number[]): { outputs: TickOutput[]; runnerSnapshot: ReturnType<BehaviorTreeRunner['snapshot']>; runtimeSnapshot: ReturnType<Runtime['snapshot']> } {
    let runnerRef: BehaviorTreeRunner | undefined;
    const plugin: RuntimePlugin = {
      id: 'noise',
      onTick(context: PluginContext) {
        context.random();
        runnerRef?.random();
      },
    };
    const { runtime, runner } = createRunner(tree, { plugins: [plugin], seed: 7 });
    runnerRef = runner;
    const outputs: TickOutput[] = [];
    let nextTick = 1;
    let chunkIndex = 0;
    while (nextTick <= targetTick) {
      const size = Math.min(chunks[chunkIndex % chunks.length], targetTick - nextTick + 1);
      for (let offset = 0; offset < size; offset += 1) {
        outputs.push(runner.tick(snapshot(nextTick, sensorsFor(nextTick))));
        nextTick += 1;
      }
      chunkIndex += 1;
    }
    return { outputs, runnerSnapshot: runner.snapshot(), runtimeSnapshot: runtime.snapshot() };
  }

  const burst = run([targetTick]);
  const split = run([1, 1, 1, 2, 3]);
  const stalled = run([4, 0 + 1, 6, 2, 9]);
  assert.equal(burst.outputs.length, targetTick);
  assert.deepEqual(split.outputs, burst.outputs);
  assert.deepEqual(stalled.outputs, burst.outputs);
  assert.deepEqual(split.runnerSnapshot, burst.runnerSnapshot);
  assert.deepEqual(stalled.runnerSnapshot, burst.runnerSnapshot);
  assert.equal(split.runtimeSnapshot.stateHash, burst.runtimeSnapshot.stateHash);
  assert.equal(split.runtimeSnapshot.eventHash, burst.runtimeSnapshot.eventHash);
  assert.equal(stalled.runtimeSnapshot.stateHash, burst.runtimeSnapshot.stateHash);
  assert.equal(stalled.runtimeSnapshot.eventHash, burst.runtimeSnapshot.eventHash);
  assert.notEqual(burst.runnerSnapshot.traceHash, '');
  const queuedTicks = burst.outputs
    .filter((output) => output.trace.some((record) => record.kind === 'intent_queued'))
    .map((output) => output.tick);
  assert.deepEqual(queuedTicks, [1, 8, 15, 22, 29]);
  assert.equal(burst.outputs.some((output) => output.trace.some((record) => record.kind === 'emit')), true);
});

test('F4 runners with different seeds and blackboards share no RNG, node, blackboard or trace state', () => {
  const tree = treeOf('isolated.tree', { id: 'wait', type: 'wait', params: { durationMs: 15 } });
  const make = (seed: number) => {
    let runnerRef: BehaviorTreeRunner | undefined;
    const draws: number[] = [];
    const plugin: RuntimePlugin = {
      id: 'draw',
      onTick() {
        const value = runnerRef?.random();
        if (value !== undefined) draws.push(value);
      },
    };
    const { runtime, runner } = createRunner(tree, { plugins: [plugin], seed });
    runnerRef = runner;
    return { runtime, runner, draws };
  };
  const first = make(1);
  const second = make(2);
  first.runner.blackboard.set('persistent', 'owner', 'first');
  second.runner.blackboard.set('persistent', 'owner', 'second');

  const firstOut1 = first.runner.tick(snapshot(1));
  const firstOut2 = first.runner.tick(snapshot(2));
  const firstOut3 = first.runner.tick(snapshot(3));
  assert.equal(firstOut1.status, 'RUNNING');
  assert.equal(firstOut2.status, 'RUNNING');
  assert.equal(firstOut3.status, 'SUCCESS');
  assert.equal(second.runner.snapshot().tick, 0);
  assert.equal(second.runner.blackboard.get('persistent', 'owner'), 'second');

  const secondOut1 = second.runner.tick(snapshot(1));
  assert.equal(secondOut1.status, 'RUNNING');
  assert.equal(first.runner.blackboard.get('persistent', 'owner'), 'first');
  assert.equal(second.runner.blackboard.get('persistent', 'owner'), 'second');
  assert.notEqual(first.runner.snapshot().rngState, second.runner.snapshot().rngState);
  assert.notDeepEqual(first.draws, second.draws);
  assert.notEqual(first.runner.snapshot().traceHash, second.runner.snapshot().traceHash);
  assert.notEqual(first.runtime.snapshot().stateHash, second.runtime.snapshot().stateHash);
  expectBtError(() => first.runner.random(), 'RNG_OUTSIDE_TICK');
  expectBtError(() => second.runner.random(), 'RNG_OUTSIDE_TICK');
});

test('tick refuses inconsistent snapshots with BT_SNAPSHOT and changes nothing', () => {
  const { runtime, runner } = createRunner(treeOf('snap.tree', { id: 'wait', type: 'wait', params: { durationMs: 20 } }));
  const runnerBefore = runner.snapshot();
  const runtimeBefore = runtime.snapshot();
  expectBtError(() => runner.tick({ tick: 2, simTimeMs: 20, sensors: {} }), 'BT_SNAPSHOT');
  expectBtError(() => runner.tick({ tick: 1, simTimeMs: 15, sensors: {} }), 'BT_SNAPSHOT');
  expectBtError(() => runner.tick({ tick: 0, simTimeMs: 0, sensors: {} }), 'BT_SNAPSHOT');
  assert.deepEqual(runner.snapshot(), runnerBefore);
  assert.deepEqual(runtime.snapshot(), runtimeBefore);
  const ok = runner.tick(snapshot(1));
  assert.equal(ok.tick, 1);
  assert.equal(ok.simTimeMs, 10);
  assert.equal(ok.status, 'RUNNING');
  assert.deepEqual(runner.snapshot().activeNodeIds, ['wait']);
});

// ---------------- F2 leaf nodes ----------------

test('play_action waitForCompletion stages one envelope, binds once, resolves SUCCESS once on action_end and never retriggers while active', () => {
  const { runtime, runner } = createRunner(treeOf('attack.tree', { id: 'attack', type: 'play_action', params: { action: 'attack' }, waitForCompletion: true }));
  const tick1 = runner.tick(snapshot(1));
  assert.equal(tick1.status, 'RUNNING');
  assert.equal(tick1.intents.length, 1);
  assert.deepEqual(
    {
      nodeId: tick1.intents[0].nodeId,
      type: tick1.intents[0].type,
      params: tick1.intents[0].params,
      waitForCompletion: tick1.intents[0].waitForCompletion,
    },
    { nodeId: 'attack', type: 'play_action', params: { action: 'attack' }, waitForCompletion: true },
  );
  assert.deepEqual(tick1.trace.map((record) => record.kind), ['intent_queued', 'node']);
  assert.equal(runner.snapshot().pendingIntentIds.length, 1);
  assert.equal(runtime.snapshot().action, null);

  const outputs: TickOutput[] = [];
  let boundAtTick2: Record<string, number> | undefined;
  for (let tick = 2; tick <= 12; tick += 1) {
    outputs.push(runner.tick(snapshot(tick)));
    if (tick === 2) boundAtTick2 = runner.snapshot().bound;
  }
  const boundOutput = outputs[0];
  assert.ok(boundOutput.trace.some((record) => record.kind === 'intent_bound' && record.instance === 1 && record.nodeId === 'attack'));
  assert.equal(boundOutput.status, 'RUNNING');
  assert.equal(boundOutput.trace.some((record) => record.kind === 'node'), false);
  assert.deepEqual(boundAtTick2, { attack: 1 });

  const during = outputs.slice(1, 9);
  assert.ok(during.every((output) => output.intents.length === 0));
  assert.ok(during.every((output) => output.status === 'RUNNING'));
  assert.ok(during.every((output) => output.trace.every((record) => record.kind !== 'node')));

  const endOutput = outputs[9];
  assert.equal(endOutput.status, 'SUCCESS');
  const resolved = endOutput.trace.find((record) => record.kind === 'intent_resolved');
  assert.ok(resolved && resolved.kind === 'intent_resolved');
  assert.equal(resolved.status, 'SUCCESS');
  assert.equal(resolved.cause, 'action_end');
  assert.equal(resolved.instance, 1);
  assert.deepEqual(nodeStatuses(endOutput, 'attack'), [{ nodeId: 'attack', status: 'SUCCESS' }]);
  assert.equal(endOutput.intents.length, 0);
  assert.deepEqual(runner.snapshot().bound, {});

  const after = outputs[10];
  assert.equal(after.status, 'RUNNING');
  assert.equal(after.intents.length, 1);
  assert.equal(after.trace.filter((record) => record.kind === 'intent_queued').length, 1);
  assert.deepEqual(nodeStatuses(after, 'attack'), [{ nodeId: 'attack', status: 'RUNNING' }]);
});

test('play_action waitForCompletion resolves FAILURE once on action_interrupted', () => {
  const plugins: RuntimePlugin[] = [
    {
      id: 'interruptor',
      onTick(context: PluginContext, tick) {
        if (tick.tick === 2) context.request({ kind: 'action', action: 'heavy' });
      },
    },
  ];
  const { runtime, runner } = createRunner(
    treeOf('interrupt.tree', { id: 'attack', type: 'play_action', params: { action: 'attack' }, waitForCompletion: true }),
    { plugins },
  );
  assert.equal(runner.tick(snapshot(1)).status, 'RUNNING');
  const tick2 = runner.tick(snapshot(2));
  assert.equal(tick2.status, 'RUNNING');
  assert.equal(tick2.transitions.length, 1);
  assert.equal(tick2.transitions[0].to, 'attack');
  const tick3 = runner.tick(snapshot(3));
  assert.equal(tick3.status, 'FAILURE');
  const resolved = tick3.trace.find((record) => record.kind === 'intent_resolved');
  assert.ok(resolved && resolved.kind === 'intent_resolved');
  assert.equal(resolved.status, 'FAILURE');
  assert.equal(resolved.cause, 'action_interrupted');
  assert.equal(resolved.instance, 1);
  assert.ok(tick3.events.some((event) => event.type === 'action_interrupted' && event.instance === 1));
  assert.equal(tick3.events.some((event) => event.type === 'action_start' && event.actionId === 'heavy'), true);
  assert.deepEqual(nodeStatuses(tick3, 'attack'), [{ nodeId: 'attack', status: 'FAILURE' }]);
  assert.equal(runtime.snapshot().action?.actionId, 'heavy');
  const tick4 = runner.tick(snapshot(4));
  assert.equal(tick4.status, 'RUNNING');
  assert.equal(tick4.intents.length, 1);
});

test('play_action waitForCompletion resolves FAILURE on INTERRUPT_DENIED, UNKNOWN_ACTION and NOT_STARTED refusals', () => {
  // INTERRUPT_DENIED: the two envelopes are staged together and requested in staging order.
  const deniedBundle = makeBundle((bundle) => {
    const actions = bundle.actions as Record<string, Record<string, unknown>>;
    actions.base.interruptibleBy = false;
  });
  const deniedTree = treeOf('denied.tree', {
    id: 'seq',
    type: 'sequence',
    children: [
      { id: 'start', type: 'play_action', params: { action: 'base' } },
      { id: 'attack', type: 'play_action', params: { action: 'attack' }, waitForCompletion: true },
    ],
  });
  const denied = createRunner(deniedTree, { bundle: deniedBundle });
  const staged = denied.runner.tick(snapshot(1));
  assert.equal(staged.status, 'RUNNING');
  assert.equal(staged.intents.length, 2);
  const refused = denied.runner.tick(snapshot(2));
  assert.equal(refused.status, 'FAILURE');
  assert.equal(refused.rejected.length, 1);
  assert.equal(refused.rejected[0].reason, 'INTERRUPT_DENIED');
  const deniedRejection = refused.trace.find((record) => record.kind === 'intent_rejected');
  assert.ok(deniedRejection && deniedRejection.kind === 'intent_rejected');
  assert.equal(deniedRejection.nodeId, 'attack');
  assert.equal(deniedRejection.reason, 'INTERRUPT_DENIED');
  assert.deepEqual(nodeStatuses(refused, 'attack'), [{ nodeId: 'attack', status: 'FAILURE' }]);

  // UNKNOWN_ACTION: request() throws and the leaf resolves FAILURE.
  const unknown = createRunner(treeOf('unknown.tree', { id: 'strike', type: 'play_action', params: { action: 'missing' }, waitForCompletion: true }));
  assert.equal(unknown.runner.tick(snapshot(1)).status, 'RUNNING');
  const unknownFail = unknown.runner.tick(snapshot(2));
  assert.equal(unknownFail.status, 'FAILURE');
  const unknownReject = unknownFail.trace.find((record) => record.kind === 'intent_rejected');
  assert.ok(unknownReject && unknownReject.kind === 'intent_rejected');
  assert.equal(unknownReject.reason, 'UNKNOWN_ACTION');

  // NOT_STARTED: plugin action is accepted and emitted, but has no runtime instance to bind.
  const plugin: RuntimePlugin = { id: 'custom', vocabulary: { actions: ['plugin_strike'] } };
  const pluginTree = treeOf('plugin.tree', { id: 'strike', type: 'play_action', params: { action: 'plugin_strike' }, waitForCompletion: true });
  const pluginRunner = createRunner(pluginTree, { plugins: [plugin] });
  assert.equal(pluginRunner.runner.tick(snapshot(1)).status, 'RUNNING');
  const notStarted = pluginRunner.runner.tick(snapshot(2));
  assert.equal(notStarted.status, 'FAILURE');
  const notStartedReject = notStarted.trace.find((record) => record.kind === 'intent_rejected');
  assert.ok(notStartedReject && notStartedReject.kind === 'intent_rejected');
  assert.equal(notStartedReject.reason, 'NOT_STARTED');
  assert.ok(notStarted.events.some((event) => event.type === 'custom_action'));
});

test('timeout expiry cancels a bound instance, resolves FAILURE once and returns FAILURE', () => {
  const tree = treeOf('timeout.tree', {
    id: 'limit',
    type: 'timeout',
    durationMs: 25,
    child: { id: 'attack', type: 'play_action', params: { action: 'attack' }, waitForCompletion: true },
  });
  const { runtime, runner } = createRunner(tree);
  assert.equal(runner.tick(snapshot(1)).status, 'RUNNING');
  const bound = runner.tick(snapshot(2));
  assert.ok(bound.trace.some((record) => record.kind === 'intent_bound' && record.instance === 1));
  assert.equal(runner.tick(snapshot(3)).status, 'RUNNING');
  const expired = runner.tick(snapshot(4));
  assert.equal(expired.status, 'FAILURE');
  const cancelled = expired.trace.find((record) => record.kind === 'intent_resolved');
  assert.ok(cancelled && cancelled.kind === 'intent_resolved');
  assert.equal(cancelled.cause, 'cancelled');
  assert.equal(cancelled.status, 'FAILURE');
  assert.equal(cancelled.instance, 1);
  assert.equal(cancelled.nodeId, 'attack');
  assert.deepEqual(runner.snapshot().bound, {});
  assert.equal(runtime.snapshot().action?.actionId, 'attack');
  assert.deepEqual(nodeStatuses(expired, 'limit'), [{ nodeId: 'limit', status: 'FAILURE' }]);
  const fresh = runner.tick(snapshot(5));
  assert.equal(fresh.status, 'RUNNING');
  assert.equal(fresh.intents.length, 1);
});

test('parallel terminal result cancels a staged envelope before it is requested', () => {
  const tree = treeOf('staged-cancel.tree', {
    id: 'par',
    type: 'parallel',
    policy: 'require_one',
    children: [
      { id: 'attack', type: 'play_action', params: { action: 'attack' }, waitForCompletion: true },
      { id: 'done', type: 'emit', params: { event: 'hit' } },
    ],
  });
  const { runtime, runner } = createRunner(tree);
  const tick1 = runner.tick(snapshot(1));
  assert.equal(tick1.status, 'SUCCESS');
  assert.equal(tick1.intents.length, 1);
  assert.equal(tick1.intents[0].nodeId, 'attack');
  const cancelled = tick1.trace.find((record) => record.kind === 'intent_resolved');
  assert.ok(cancelled && cancelled.kind === 'intent_resolved');
  assert.equal(cancelled.cause, 'cancelled');
  assert.equal(cancelled.status, 'FAILURE');
  assert.equal(cancelled.instance, 0);
  assert.deepEqual(runner.snapshot().pendingIntentIds, []);
  const tick2 = runner.tick(snapshot(2));
  assert.equal(tick2.intents.length, 1);
  assert.equal(runtime.snapshot().action, null);
  assert.equal(tick2.events.some((event) => event.type === 'action_start'), false);
});

test('fire-and-forget play_action is never bound and still emits one envelope per entry', () => {
  const tree = treeOf('fire.bind.tree', { id: 'attack', type: 'play_action', params: { action: 'attack' } });
  const { runner } = createRunner(tree);
  const outputs = runTicks(runner, 3);
  assert.deepEqual(outputs.map((output) => output.status), ['SUCCESS', 'SUCCESS', 'SUCCESS']);
  assert.deepEqual(outputs.map((output) => output.intents.length), [1, 1, 1]);
  assert.deepEqual(
    outputs.map((output) => output.trace.filter((record) => record.kind === 'intent_queued').length),
    [1, 1, 1],
  );
  for (const output of outputs) {
    assert.equal(output.trace.some((record) => record.kind === 'intent_bound'), false);
    assert.equal(output.trace.some((record) => record.kind === 'intent_resolved'), false);
  }
  assert.deepEqual(outputs[1].trace.map((record) => record.kind), ['intent_queued']);
  assert.deepEqual(runner.snapshot().bound, {});
});

test('fire-and-forget play_action returns SUCCESS once per entry and cooldown is the rate limiter', () => {
  const tree = treeOf('fire.tree', {
    id: 'rate',
    type: 'cooldown',
    durationMs: 30,
    child: { id: 'attack', type: 'play_action', params: { action: 'attack' } },
  });
  const { runtime, runner } = createRunner(tree);
  const outputs = runTicks(runner, 5);
  assert.deepEqual(outputs.map((output) => output.status), ['SUCCESS', 'FAILURE', 'FAILURE', 'SUCCESS', 'FAILURE']);
  assert.deepEqual(outputs.map((output) => output.intents.length), [1, 0, 0, 1, 0]);
  const queuedTicks = outputs
    .map((output, index) => ({ tick: index + 1, queued: output.trace.filter((record) => record.kind === 'intent_queued').length }))
    .filter((entry) => entry.queued > 0)
    .map((entry) => entry.tick);
  assert.deepEqual(queuedTicks, [1, 4]);
  assert.equal(runtime.snapshot().action?.actionId, 'attack');
});

test('wait reads simTimeMs only and returns SUCCESS once then restarts', () => {
  const { runner } = createRunner(treeOf('wait.tree', { id: 'wait', type: 'wait', params: { durationMs: 25 } }));
  const outputs = runTicks(runner, 5);
  assert.deepEqual(outputs.map((output) => output.status), ['RUNNING', 'RUNNING', 'RUNNING', 'SUCCESS', 'RUNNING']);
  assert.deepEqual(nodeStatuses(outputs[0]), [{ nodeId: 'wait', status: 'RUNNING' }]);
  assert.deepEqual(nodeStatuses(outputs[1]), []);
  assert.deepEqual(nodeStatuses(outputs[2]), []);
  assert.deepEqual(nodeStatuses(outputs[3]), [{ nodeId: 'wait', status: 'SUCCESS' }]);
  assert.deepEqual(nodeStatuses(outputs[4]), [{ nodeId: 'wait', status: 'RUNNING' }]);
});

test('cooldown does not start its timer while the child is RUNNING and suppresses the child inside the cooldown window', () => {
  const tree = treeOf('cooldown.tree', {
    id: 'cool',
    type: 'cooldown',
    durationMs: 30,
    child: { id: 'wait', type: 'wait', params: { durationMs: 20 } },
  });
  const { runner } = createRunner(tree);
  const outputs = runTicks(runner, 6);
  assert.deepEqual(outputs.map((output) => output.status), ['RUNNING', 'RUNNING', 'SUCCESS', 'FAILURE', 'FAILURE', 'RUNNING']);
  assert.deepEqual(nodeStatuses(outputs[3], 'wait'), []);
  assert.deepEqual(nodeStatuses(outputs[4], 'wait'), []);
  assert.deepEqual(nodeStatuses(outputs[5], 'wait'), [{ nodeId: 'wait', status: 'RUNNING' }]);
});

test('check evaluates operators over sensor, persistent and episode sources', () => {
  const checkRunner = (params: Record<string, unknown>, sensors: Record<string, string | number | boolean | null>, setup?: (runner: BehaviorTreeRunner) => void) => {
    const tree = treeOf('check.tree', { id: 'check', type: 'check', params } as unknown as BtNode);
    const { runner } = createRunner(tree);
    setup?.(runner);
    return runner.tick(snapshot(1, sensors)).status;
  };
  assert.equal(checkRunner({ key: 'hp', op: 'exists' }, { hp: 5 }), 'SUCCESS');
  assert.equal(checkRunner({ key: 'hp', op: 'exists' }, {}), 'FAILURE');
  assert.equal(checkRunner({ key: 'hp', op: 'lt', value: 5 }, { hp: 3 }), 'SUCCESS');
  assert.equal(checkRunner({ key: 'hp', op: 'lt', value: 3 }, { hp: 3 }), 'FAILURE');
  assert.equal(checkRunner({ key: 'hp', op: 'lte', value: 3 }, { hp: 3 }), 'SUCCESS');
  assert.equal(checkRunner({ key: 'hp', op: 'gt', value: 2 }, { hp: 3 }), 'SUCCESS');
  assert.equal(checkRunner({ key: 'hp', op: 'gte', value: 4 }, { hp: 3 }), 'FAILURE');
  assert.equal(checkRunner({ key: 'hp', op: 'eq', value: 3 }, { hp: 3 }), 'SUCCESS');
  assert.equal(checkRunner({ key: 'hp', op: 'ne', value: 3 }, { hp: 3 }), 'FAILURE');
  assert.equal(checkRunner({ key: 'mood', op: 'eq', value: 'calm' }, { mood: 'calm' }), 'SUCCESS');
  assert.equal(checkRunner({ key: 'mood', op: 'lt', value: 3 }, { mood: 'calm' }), 'FAILURE');
  assert.equal(checkRunner({ key: 'hp', op: 'ne', value: 3 }, {}), 'FAILURE');
  assert.equal(checkRunner({ key: 'missing', op: 'exists', from: 'persistent' }, {}, (runner) => runner.blackboard.set('persistent', 'other', 1)), 'FAILURE');
  assert.equal(checkRunner({ key: 'level', op: 'gte', value: 2, from: 'persistent' }, {}, (runner) => runner.blackboard.set('persistent', 'level', 3)), 'SUCCESS');
  assert.equal(checkRunner({ key: 'flag', op: 'eq', value: true, from: 'episode' }, {}, (runner) => runner.blackboard.set('episode', 'flag', true)), 'SUCCESS');
  assert.equal(checkRunner({ key: 'flag', op: 'exists', from: 'episode' }, {}), 'FAILURE');
  assert.equal(checkRunner({ key: 'hp', op: 'eq', value: null }, { hp: null }), 'SUCCESS');

  const { runner } = createRunner(treeOf('check-change.tree', { id: 'check', type: 'check', params: { key: 'on', op: 'exists' } }));
  const snapshots = [snapshot(1, { on: true }), snapshot(2), snapshot(3), snapshot(4, { on: true })];
  const statuses = snapshots.map((sensorSnapshot) => runner.tick(sensorSnapshot));
  assert.deepEqual(statuses.map((output) => output.status), ['SUCCESS', 'FAILURE', 'FAILURE', 'SUCCESS']);
  assert.deepEqual(nodeStatuses(statuses[0]), [{ nodeId: 'check', status: 'SUCCESS' }]);
  assert.deepEqual(nodeStatuses(statuses[1]), [{ nodeId: 'check', status: 'FAILURE' }]);
  assert.deepEqual(nodeStatuses(statuses[2]), []);
  assert.deepEqual(nodeStatuses(statuses[3]), [{ nodeId: 'check', status: 'SUCCESS' }]);
});

test('move_to, face, equip, set_bb and emit terminal semantics', () => {
  const moved = createRunner(treeOf('move.tree', { id: 'move', type: 'move_to', params: { target: [1, 2, 3] } }));
  const moveOut = moved.runner.tick(snapshot(1));
  assert.equal(moveOut.status, 'SUCCESS');
  assert.equal(moveOut.intents.length, 1);
  assert.equal(moveOut.intents[0].type, 'move_to');
  assert.deepEqual(moveOut.intents[0].params, { target: [1, 2, 3] });
  assert.equal(moveOut.intents[0].waitForCompletion, false);
  assert.equal(moved.runtime.snapshot().action, null);
  assert.equal(moved.runtime.snapshot().pendingIntents, 0);

  const faced = createRunner(treeOf('face.tree', { id: 'face', type: 'face', params: { direction: 'w' } }));
  const faceOut = faced.runner.tick(snapshot(1));
  assert.equal(faceOut.status, 'SUCCESS');
  assert.equal(faceOut.intents[0].type, 'face');
  assert.deepEqual(faceOut.intents[0].params, { direction: 'w' });
  faced.runner.tick(snapshot(2));
  assert.equal(faced.runtime.snapshot().facing, 'w');

  const badFacing = createRunner(treeOf('face.bad.tree', { id: 'face', type: 'face', params: { direction: 'sw' } }));
  const badFaceOut = badFacing.runner.tick(snapshot(1));
  assert.equal(badFaceOut.status, 'FAILURE');
  const faceReject = badFaceOut.trace.find((record) => record.kind === 'intent_rejected');
  assert.ok(faceReject && faceReject.kind === 'intent_rejected');
  assert.equal(faceReject.reason, 'FACING_NOT_ADMITTED');

  const equipped = createRunner(treeOf('equip.tree', { id: 'equip', type: 'equip', params: { slot: 'weapon', part: 'blade' } }));
  const equipOut = equipped.runner.tick(snapshot(1));
  assert.equal(equipOut.status, 'SUCCESS');
  assert.equal(equipOut.intents[0].type, 'equip');
  assert.deepEqual(equipOut.intents[0].params, { slot: 'weapon', part: 'blade' });
  equipped.runner.tick(snapshot(2));
  assert.equal(equipped.runtime.snapshot().equipment.weapon, 'blade');

  const badEquip = createRunner(treeOf('equip.bad.tree', { id: 'equip', type: 'equip', params: { slot: 'body', part: 'blade' } }));
  const badEquipOut = badEquip.runner.tick(snapshot(1));
  assert.equal(badEquipOut.status, 'FAILURE');
  const equipReject = badEquipOut.trace.find((record) => record.kind === 'intent_rejected');
  assert.ok(equipReject && equipReject.kind === 'intent_rejected');
  assert.equal(equipReject.reason, 'PART_SLOT_MISMATCH');

  const setEpisode = createRunner(treeOf('set.tree', { id: 'set', type: 'set_bb', params: { key: 'mood', value: 'calm' } }));
  assert.equal(setEpisode.runner.tick(snapshot(1)).status, 'SUCCESS');
  assert.equal(setEpisode.runner.blackboard.get('episode', 'mood'), 'calm');
  assert.equal(setEpisode.runner.blackboard.get('persistent', 'mood'), undefined);
  const setPersistent = createRunner(
    treeOf('set.persistent.tree', { id: 'set', type: 'set_bb', params: { key: 'seen', value: 1, scope: 'persistent' } }),
  );
  assert.equal(setPersistent.runner.tick(snapshot(1)).status, 'SUCCESS');
  assert.equal(setPersistent.runner.blackboard.get('persistent', 'seen'), 1);

  const emitted = createRunner(treeOf('emit.tree', { id: 'emit', type: 'emit', params: { event: 'hit', payload: { amount: 2 } } }));
  const emitOut = emitted.runner.tick(snapshot(1));
  assert.equal(emitOut.status, 'SUCCESS');
  const emitRecord = emitOut.trace.find((record) => record.kind === 'emit');
  assert.ok(emitRecord && emitRecord.kind === 'emit');
  assert.equal(emitRecord.nodeId, 'emit');
  assert.equal(emitRecord.event, 'hit');
  assert.deepEqual(emitRecord.payload, { amount: 2 });
  assert.deepEqual(nodeStatuses(emitOut, 'emit'), [{ nodeId: 'emit', status: 'SUCCESS' }]);

  const unknown = createRunner(treeOf('unknown-leaf.tree', { id: 'mystery', type: 'dance' } as unknown as BtNode));
  const unknownOut = unknown.runner.tick(snapshot(1));
  assert.equal(unknownOut.status, 'SUCCESS');
  assert.equal(unknownOut.intents.length, 1);
  assert.equal(unknownOut.intents[0].type, 'dance');
  assert.equal(unknownOut.intents[0].nodeId, 'mystery');
  assert.equal(unknown.runtime.snapshot().action, null);
});

// ---------------- F2 composites and decorators ----------------

test('sequence has memory and resumes at its running index', () => {
  const tree = treeOf('sequence.tree', {
    id: 'seq',
    type: 'sequence',
    children: [
      { id: 'a', type: 'wait', params: { durationMs: 10 } },
      { id: 'b', type: 'wait', params: { durationMs: 20 } },
      { id: 'c', type: 'wait', params: { durationMs: 10 } },
    ],
  });
  const { runner } = createRunner(tree);
  const outputs = runTicks(runner, 6);
  assert.deepEqual(outputs.map((output) => output.status), ['RUNNING', 'RUNNING', 'RUNNING', 'RUNNING', 'SUCCESS', 'RUNNING']);
  assert.deepEqual(nodeStatuses(outputs[1]), [
    { nodeId: 'a', status: 'SUCCESS' },
    { nodeId: 'b', status: 'RUNNING' },
  ]);
  assert.deepEqual(nodeStatuses(outputs[2]), []);
  assert.deepEqual(nodeStatuses(outputs[3]), [
    { nodeId: 'b', status: 'SUCCESS' },
    { nodeId: 'c', status: 'RUNNING' },
  ]);
  assert.deepEqual(nodeStatuses(outputs[4]), [
    { nodeId: 'c', status: 'SUCCESS' },
    { nodeId: 'seq', status: 'SUCCESS' },
  ]);
  assert.deepEqual(nodeStatuses(outputs[5]), [
    { nodeId: 'a', status: 'RUNNING' },
    { nodeId: 'seq', status: 'RUNNING' },
  ]);
  assert.equal(outputs[0].trace.filter((record) => record.kind === 'node').map((record) => (record as TraceRecord & { nodeId: string }).nodeId).join(','), 'a,seq');
});

test('selector has memory and resumes at its running index', () => {
  const tree = treeOf('selector.tree', {
    id: 'sel',
    type: 'selector',
    children: [
      { id: 'gate', type: 'check', params: { key: 'ok', op: 'exists' } },
      { id: 'wait', type: 'wait', params: { durationMs: 20 } },
    ],
  });
  const { runner } = createRunner(tree);
  const outputs = [
    runner.tick(snapshot(1, {})),
    runner.tick(snapshot(2, { ok: true })),
    runner.tick(snapshot(3, { ok: true })),
    runner.tick(snapshot(4, { ok: true })),
  ];
  assert.deepEqual(outputs.map((output) => output.status), ['RUNNING', 'RUNNING', 'SUCCESS', 'SUCCESS']);
  assert.deepEqual(nodeStatuses(outputs[0]), [
    { nodeId: 'gate', status: 'FAILURE' },
    { nodeId: 'wait', status: 'RUNNING' },
    { nodeId: 'sel', status: 'RUNNING' },
  ]);
  assert.deepEqual(nodeStatuses(outputs[1]), []);
  assert.deepEqual(nodeStatuses(outputs[2]), [
    { nodeId: 'wait', status: 'SUCCESS' },
    { nodeId: 'sel', status: 'SUCCESS' },
  ]);
  assert.deepEqual(nodeStatuses(outputs[3]), [{ nodeId: 'gate', status: 'SUCCESS' }]);
});

test('parallel require_all waits for every child and cancels running children on failure', () => {
  const allTree = treeOf('all.tree', {
    id: 'par',
    type: 'parallel',
    policy: 'require_all',
    children: [
      { id: 'fast', type: 'wait', params: { durationMs: 10 } },
      { id: 'slow', type: 'wait', params: { durationMs: 25 } },
    ],
  });
  const all = createRunner(allTree);
  const allOutputs = runTicks(all.runner, 4);
  assert.deepEqual(allOutputs.map((output) => output.status), ['RUNNING', 'RUNNING', 'RUNNING', 'SUCCESS']);
  assert.deepEqual(nodeStatuses(allOutputs[1], 'fast'), [{ nodeId: 'fast', status: 'SUCCESS' }]);
  assert.deepEqual(nodeStatuses(allOutputs[2], 'fast'), []);
  assert.deepEqual(nodeStatuses(allOutputs[3], 'slow'), [{ nodeId: 'slow', status: 'SUCCESS' }]);

  const failTree = treeOf('fail.tree', {
    id: 'par',
    type: 'parallel',
    policy: 'require_all',
    children: [
      { id: 'gate', type: 'check', params: { key: 'never', op: 'exists' } },
      { id: 'attack', type: 'play_action', params: { action: 'base' }, waitForCompletion: true },
    ],
  });
  const fail = createRunner(failTree);
  const failOut = fail.runner.tick(snapshot(1));
  assert.equal(failOut.status, 'FAILURE');
  assert.equal(failOut.intents.length, 1);
  const cancelled = failOut.trace.find((record) => record.kind === 'intent_resolved');
  assert.ok(cancelled && cancelled.kind === 'intent_resolved');
  assert.equal(cancelled.cause, 'cancelled');
  assert.equal(cancelled.nodeId, 'attack');
  assert.deepEqual(nodeStatuses(failOut, 'attack'), [
    { nodeId: 'attack', status: 'RUNNING' },
    { nodeId: 'attack', status: 'FAILURE' },
  ]);
});

test('parallel require_one succeeds on the first terminal child and fails when all children fail', () => {
  const oneTree = treeOf('one.tree', {
    id: 'par',
    type: 'parallel',
    policy: 'require_one',
    children: [
      { id: 'slow', type: 'wait', params: { durationMs: 20 } },
      { id: 'fast', type: 'wait', params: { durationMs: 10 } },
    ],
  });
  const one = createRunner(oneTree);
  const outputs = runTicks(one.runner, 2);
  assert.equal(outputs[0].status, 'RUNNING');
  assert.equal(outputs[1].status, 'SUCCESS');
  assert.deepEqual(nodeStatuses(outputs[1]), [
    { nodeId: 'fast', status: 'SUCCESS' },
    { nodeId: 'slow', status: 'FAILURE' },
    { nodeId: 'par', status: 'SUCCESS' },
  ]);

  const failTree = treeOf('one.fail.tree', {
    id: 'par',
    type: 'parallel',
    policy: 'require_one',
    children: [
      { id: 'a', type: 'check', params: { key: 'a', op: 'exists' } },
      { id: 'b', type: 'check', params: { key: 'b', op: 'exists' } },
    ],
  });
  const fail = createRunner(failTree);
  const failOut = fail.runner.tick(snapshot(1));
  assert.equal(failOut.status, 'FAILURE');
  assert.equal(nodeStatuses(failOut, 'a').length, 1);
  assert.equal(nodeStatuses(failOut, 'b').length, 1);
});

test('trace seq increases, node records only change, and traceHash chains canonical records', () => {
  const { runner } = createRunner(
    treeOf('trace.tree', {
      id: 'seq',
      type: 'sequence',
      children: [
        { id: 'wait', type: 'wait', params: { durationMs: 20 } },
        { id: 'attack', type: 'play_action', params: { action: 'attack' }, waitForCompletion: true },
      ],
    }),
  );
  const outputs = runTicks(runner, 6);
  const all = outputs.flatMap((output) => output.trace);
  assert.ok(all.length > 0);
  assert.deepEqual(all.map((record) => record.seq), all.map((_, index) => index + 1));
  for (const output of outputs) {
    assert.ok(output.trace.every((record) => record.tick === output.tick && record.simTimeMs === output.simTimeMs));
  }
  let expectedHash = canonicalHash([]);
  for (const record of all) expectedHash = canonicalHash([expectedHash, record]);
  assert.equal(runner.snapshot().traceHash, expectedHash);
  const waitRecords = outputs.flatMap((output) => nodeStatuses(output, 'wait'));
  assert.deepEqual(waitRecords, [
    { nodeId: 'wait', status: 'RUNNING' },
    { nodeId: 'wait', status: 'SUCCESS' },
  ]);
});
