import test from 'node:test';
import assert from 'node:assert/strict';

import { BtError, simulateBehaviorTree } from '@pxs-gen/runtime';
import type { SimulationOptions, TraceRecord, WorldSensorSnapshot } from '@pxs-gen/runtime';

import { SIMULATOR_BUNDLE, SIMULATOR_TREE } from '../../../fixtures/behavior-tree.ts';

const baseOptions: SimulationOptions = {
  bundle: SIMULATOR_BUNDLE,
  tree: SIMULATOR_TREE,
  ticks: 30,
  seed: 42,
};

function assertOrdered(trace: TraceRecord[]): void {
  let previousSeq = 0;
  let previousTick = 0;
  for (const record of trace) {
    assert.ok(record.tick >= previousTick, `tick regressed at seq ${record.seq}`);
    assert.equal(record.seq, previousSeq + 1, `seq is not contiguous at tick ${record.tick}`);
    previousSeq = record.seq;
    previousTick = record.tick;
  }
}

function expectSimulateInvalid(options: SimulationOptions): void {
  assert.throws(
    () => simulateBehaviorTree(options),
    (error: unknown) => error instanceof BtError && error.code === 'BT_SIMULATE_INVALID',
  );
}

test('F1/F5 fixed ticks, seed and sensorLog replay with ordered traces and stable hashes', () => {
  const sensorLog: WorldSensorSnapshot[] = [
    { tick: 90, simTimeMs: 900, sensors: { ready: true } },
    { tick: 91, simTimeMs: 910, sensors: { ready: false } },
  ];
  const options: SimulationOptions = { ...baseOptions, sensorLog, mode: 'strict' };
  const first = simulateBehaviorTree(options);
  const second = simulateBehaviorTree(options);

  assert.deepEqual(first, second);
  assert.equal(first.tickCount, 30);
  assert.equal(first.finalSnapshot.tick, 30);
  assert.equal(first.finalSnapshot.simTimeMs, 480);
  assert.equal(first.runner.tick, 30);
  assert.equal(first.runner.simTimeMs, 480);
  assertOrdered(first.trace);
  assert.ok(first.events.length > 0);
  assert.equal(first.stateHash, first.finalSnapshot.stateHash);
  assert.equal(first.eventHash, first.finalSnapshot.eventHash);
  assert.equal(first.traceHash, first.runner.traceHash);
  assert.equal(
    first.stats.playActionIntents,
    first.trace.filter((record) => record.kind === 'intent_queued' && record.type === 'play_action').length,
  );
  assert.equal(
    first.stats.rejectedIntents,
    first.trace.filter((record) => record.kind === 'intent_rejected').length,
  );
  assert.equal(first.stats.duplicateTriggers, 0);
});

test('fire-and-forget play_action emits one intent per leaf entry and reports zero duplicateTriggers', () => {
  const result = simulateBehaviorTree({
    ...baseOptions,
    ticks: 4,
    tree: {
      schema: 'pxs-gen/bt/1',
      id: 'fire-and-forget.simulate',
      root: { id: 'action.greet', type: 'play_action', params: { action: 'greet' } },
    },
  });
  const queued = result.trace.filter((record) => record.kind === 'intent_queued' && record.type === 'play_action');
  assert.equal(queued.length, 4);
  assert.deepEqual(
    queued.map((record) => record.tick),
    [1, 2, 3, 4],
  );
  assert.equal(result.stats.playActionIntents, 4);
  assert.equal(result.stats.duplicateTriggers, 0);
  assert.equal(result.trace.some((record) => record.kind === 'intent_bound'), false);
});

test('sensor selection uses tick index, repeats the last entry, and falls back to empty sensors', () => {
  const sensorLog: WorldSensorSnapshot[] = [
    { tick: 70, simTimeMs: 700, sensors: { value: 'first' } },
    { tick: 80, simTimeMs: 800, sensors: { value: 'second' } },
  ];
  const originalLog = structuredClone(sensorLog);
  const result = simulateBehaviorTree({
    ...baseOptions,
    ticks: 4,
    tree: {
      schema: 'pxs-gen/bt/1',
      id: 'sensor.check',
      root: { id: 'check.value', type: 'check', params: { key: 'value', op: 'eq', value: 'second' } },
    },
    sensorLog,
  });

  assert.deepEqual(
    result.trace.filter((record) => record.kind === 'node'),
    [
      { seq: 1, tick: 1, simTimeMs: 16, kind: 'node', nodeId: 'check.value', status: 'FAILURE' },
      { seq: 2, tick: 2, simTimeMs: 32, kind: 'node', nodeId: 'check.value', status: 'SUCCESS' },
    ],
  );
  assert.deepEqual(sensorLog, originalLog);
  assert.equal(result.finalSnapshot.simTimeMs, 64);

  const empty = simulateBehaviorTree({
    ...baseOptions,
    ticks: 1,
    tree: {
      schema: 'pxs-gen/bt/1',
      id: 'sensor.empty',
      root: { id: 'check.missing', type: 'check', params: { key: 'missing', op: 'exists' } },
    },
  });
  assert.equal(empty.runner.status, 'FAILURE');
});

test('non-positive, non-integer and oversized tick counts throw BT_SIMULATE_INVALID', () => {
  for (const ticks of [0, -1, 1.5, 1_000_001, Number.NaN, Number.POSITIVE_INFINITY]) {
    expectSimulateInvalid({ ...baseOptions, ticks });
  }
});

test('non-positive or non-finite fixedDtMs throws BT_SIMULATE_INVALID', () => {
  for (const fixedDtMs of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    expectSimulateInvalid({ ...baseOptions, fixedDtMs });
  }
});
