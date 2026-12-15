import test from 'node:test';
import assert from 'node:assert/strict';

import { SCHEMA_VERSION } from '../../protocol/src/schema-version.ts';
import type { CharacterBundle } from '../../protocol/src/types.ts';
import { canonicalHash, canonicalStringify } from '../../protocol/src/hash.ts';
import { Runtime, RuntimeError } from '../src/index.ts';
import type { PluginContext, RuntimeEvent, RuntimePlugin, RuntimeSnapshot } from '../src/index.ts';

type Json = Record<string, any>;

function makeBundle(mutate?: (bundle: Json) => void): CharacterBundle {
  const bundle: Json = {
    schemaVersion: SCHEMA_VERSION,
    id: 'runtime.hero',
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
      idle: { id: 'idle', priority: 0, loop: true, clipId: 'idle' },
      attack: {
        id: 'attack',
        priority: 10,
        loop: false,
        clipId: 'idle',
        durationMs: 200,
        events: [{ id: 'hit', atMs: 80, type: 'hit' }],
      },
    },
    clips: { idle: { id: 'idle', loop: true, frames: [{ durationMs: 100, sockets: {} }] } },
    equipment: { body: 'torso' },
  };
  mutate?.(bundle);
  return bundle as CharacterBundle;
}

function expectCode(fn: () => void, code: string): void {
  assert.throws(fn, (error: unknown) => error instanceof RuntimeError && error.code === code);
}

function plugin(id: string, hooks: Partial<RuntimePlugin>): RuntimePlugin {
  return { id, ...hooks };
}

test('F1 identical seed and intent log under 60/30/144 Hz, a 1000 ms stall and split ticks replay at equal tick', () => {
  const bundle = makeBundle();
  const fixedDtMs = 40;
  const targetTick = 40;
  const scheduledPlugin = () => plugin('schedule', {
    onTick(context: PluginContext, tick) {
      context.random();
      if (tick.tick === 1) context.request({ kind: 'action', action: 'attack' });
      if (tick.tick === 30) context.request({ kind: 'action', action: 'base' });
    },
  });

  function run(deltaAt: (snapshot: RuntimeSnapshot) => number): RuntimeSnapshot {
    const rt = new Runtime({ bundle, seed: 7, fixedDtMs, plugins: [scheduledPlugin()] });
    while (rt.snapshot().tick < targetTick) {
      rt.advance(deltaAt(rt.snapshot()));
    }
    return rt.snapshot();
  }

  const hz60 = run(() => 16);
  const hz30 = run(() => 33);
  const hz144 = run(() => 7);
  const splitPattern = [10, 10, 10, 10, 10, 10, 10, 10];
  const split = run((snapshot) => splitPattern[snapshot.tick % splitPattern.length]);
  const fixed = run(() => fixedDtMs);
  const stall = run((snapshot) => {
    if (snapshot.tick === 0) return 1000;
    return 40;
  });
  assert.equal(hz60.tick, targetTick);
  for (const other of [hz30, hz144, split, fixed, stall]) {
    assert.equal(other.tick, targetTick);
    assert.equal(other.stateHash, hz60.stateHash);
    assert.equal(other.eventHash, hz60.eventHash);
  }
  assert.equal(hz60.lastEventOrdinal > 0, true);
});

test('F3 two runtimes with different seeds and plugins share no RNG, equipment, queue or plugin state', () => {
  let calls = 0;
  const p1 = plugin('alpha', {
    onTick(context: PluginContext) {
      calls += 1;
      context.random();
    },
  });
  let p2Calls = 0;
  const p2 = plugin('beta', {
    onTick() { p2Calls += 1; },
  });
  const r1 = new Runtime({ bundle: makeBundle(), seed: 11, fixedDtMs: 10, plugins: [p1] });
  const r2 = new Runtime({ bundle: makeBundle(), seed: 22, fixedDtMs: 10, plugins: [p2] });

  r1.request({ kind: 'equip', slot: 'weapon', part: 'blade' });
  r1.request({ kind: 'action', action: 'base' });
  assert.equal(r1.snapshot().pendingIntents, 2);
  assert.equal(r2.snapshot().pendingIntents, 0);
  assert.equal(r1.plugins.has('alpha'), true);
  assert.equal(r1.plugins.has('beta'), false);
  assert.equal(r2.plugins.has('beta'), true);
  assert.equal(r2.plugins.has('alpha'), false);
  assert.notEqual(r1.snapshot().rngState, r2.snapshot().rngState);

  r1.step(10);
  r2.step(10);
  assert.equal(calls, 1);
  assert.equal(p2Calls, 1);
  assert.deepEqual(r1.snapshot().equipment, { body: 'torso', weapon: 'blade' });
  assert.deepEqual(r2.snapshot().equipment, { body: 'torso' });
  assert.notEqual(r1.snapshot().stateHash, r2.snapshot().stateHash);
  assert.equal(r1.snapshot().action?.actionId, 'base');
  assert.equal(r2.snapshot().action, null);

  const control = new Runtime({ bundle: makeBundle(), seed: 22, fixedDtMs: 10, plugins: [plugin('beta', {})] });
  control.step(10);
  assert.equal(control.snapshot().stateHash, r2.snapshot().stateHash);
  assert.equal(control.snapshot().eventHash, r2.snapshot().eventHash);
});

test('drainEvents is destructive and leaves eventHash unchanged', () => {
  const rt = new Runtime({ bundle: makeBundle(), seed: 1, fixedDtMs: 10 });
  rt.request({ kind: 'action', action: 'attack' });
  rt.step(10);
  const before = rt.snapshot();
  const events = rt.drainEvents();
  assert.ok(events.length > 0);
  assert.deepEqual(rt.drainEvents(), []);
  const after = rt.snapshot();
  assert.equal(after.eventHash, before.eventHash);
  assert.equal(after.lastEventOrdinal, before.lastEventOrdinal);
  assert.equal(after.stateHash, before.stateHash);
});

test('step(x) with x !== fixedDtMs throws FIXED_DT and changes nothing', () => {
  const rt = new Runtime({ bundle: makeBundle(), seed: 1, fixedDtMs: 10 });
  rt.request({ kind: 'action', action: 'base' });
  const before = rt.snapshot();
  expectCode(() => rt.step(20), 'FIXED_DT');
  expectCode(() => rt.step(0), 'FIXED_DT');
  assert.deepEqual(rt.snapshot(), before);
});

test('step and advance drive the same tick body; step leaves the advance accumulator untouched', () => {
  let ticks = 0;
  const rt = new Runtime({
    bundle: makeBundle(),
    seed: 1,
    fixedDtMs: 10,
    maxSubsteps: 8,
    plugins: [plugin('counter', { onTick() { ticks += 1; } })],
  });
  rt.request({ kind: 'action', action: 'base' });
  const first = rt.advance(15);
  assert.deepEqual(first, { ticks: 1, pendingMs: 5 });
  assert.equal(ticks, 1);
  assert.equal(rt.snapshot().tick, 1);

  rt.step(10);
  assert.equal(ticks, 2);
  assert.equal(rt.snapshot().tick, 2);

  const rest = rt.advance(5);
  assert.deepEqual(rest, { ticks: 1, pendingMs: 0 });
  assert.equal(ticks, 3);
  assert.equal(rt.snapshot().tick, 3);

  const direct = rt.advance(0);
  assert.deepEqual(direct, { ticks: 0, pendingMs: 0 });
  assert.equal(ticks, 3);
});

test('snapshot stateHash includes pending intent queue contents', () => {
  const rt = new Runtime({ bundle: makeBundle(), seed: 1, fixedDtMs: 10 });
  const empty = rt.snapshot();
  rt.request({ kind: 'action', action: 'base' });
  const withBase = rt.snapshot();
  const { stateHash: _a, eventHash: _b, ...baseRest } = withBase;
  assert.deepEqual(baseRest.pendingIntents, 1);
  assert.notEqual(withBase.stateHash, empty.stateHash);
  assert.notEqual(
    withBase.stateHash,
    (() => {
      const other = new Runtime({ bundle: makeBundle(), seed: 1, fixedDtMs: 10 });
      other.request({ kind: 'action', action: 'attack' });
      return other.snapshot().stateHash;
    })(),
  );
});

test('queue contents and stateHash change deterministically for different pending queues', () => {
  const r1 = new Runtime({ bundle: makeBundle(), seed: 1, fixedDtMs: 10 });
  const r2 = new Runtime({ bundle: makeBundle(), seed: 1, fixedDtMs: 10 });
  r1.request({ kind: 'action', action: 'base' });
  r2.request({ kind: 'action', action: 'attack' });
  assert.equal(r1.snapshot().pendingIntents, r2.snapshot().pendingIntents);
  assert.notEqual(r1.snapshot().stateHash, r2.snapshot().stateHash);
});

test('canonicalStringify serializes sparse arrays as null entries', () => {
  const sparse = [1, , 3] as unknown[];
  assert.equal(canonicalStringify(sparse), '[1,null,3]');
  assert.equal(canonicalHash(sparse), canonicalHash([1, null, 3]));
  assert.equal(canonicalStringify([,]), '[null]');
});

test('RNG deterministic draws inside onTick and onEvent are reflected in stateHash and replay equal', () => {
  const make = () => plugin('draw', {
    onTick(context: PluginContext) { context.random(); },
    onEvent(context: PluginContext, event: RuntimeEvent) {
      if (event.actionId === 'base') context.random();
    },
  });
  const r1 = new Runtime({ bundle: makeBundle(), seed: 99, fixedDtMs: 10, plugins: [make()] });
  const r2 = new Runtime({ bundle: makeBundle(), seed: 99, fixedDtMs: 10, plugins: [make()] });
  for (const rt of [r1, r2]) {
    rt.request({ kind: 'action', action: 'base' });
    rt.step(10);
    rt.step(10);
  }
  assert.deepEqual(r1.snapshot(), r2.snapshot());
  assert.notEqual(r1.snapshot().rngState, 99);
});
