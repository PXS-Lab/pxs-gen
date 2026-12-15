import test from 'node:test';
import assert from 'node:assert/strict';

import { SCHEMA_VERSION } from '../../protocol/src/schema-version.ts';
import type { CharacterBundle } from '../../protocol/src/types.ts';
import { resolveActionTimeline } from '../../protocol/src/timeline.ts';
import { Runtime, RuntimeError } from '../src/index.ts';
import type { Intent, PluginContext, RuntimeEvent, RuntimeOptions, RuntimePlugin, StepResult } from '../src/index.ts';

type Json = Record<string, any>;

const DT = 10;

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
      attack: { id: 'attack', priority: 10, loop: false, clipId: 'once', durationMs: 100 },
      heavy: { id: 'heavy', priority: 10, loop: false, clipId: 'once', durationMs: 100 },
      block: { id: 'block', priority: 1, loop: false, clipId: 'once', durationMs: 100 },
    },
    clips: {
      idle: { id: 'idle', loop: true, frames: [{ durationMs: 100, sockets: {} }] },
      once: { id: 'once', loop: false, frames: [{ durationMs: 100, sockets: {} }] },
      short: { id: 'short', loop: false, frames: [{ durationMs: 100, sockets: {} }] },
      two: { id: 'two', loop: false, frames: [{ durationMs: 100, sockets: {} }, { durationMs: 100, sockets: {} }] },
    },
    equipment: { body: 'torso' },
  };
  mutate?.(bundle);
  return bundle as CharacterBundle;
}

function createRuntime(bundle: CharacterBundle, options: Partial<RuntimeOptions> = {}): Runtime {
  return new Runtime({ bundle, seed: 1, fixedDtMs: DT, ...options });
}

function expectCode(fn: () => void, code: string): void {
  assert.throws(fn, (error: unknown) => error instanceof RuntimeError && error.code === code);
}

function start(rt: Runtime, action = 'base'): StepResult {
  rt.request({ kind: 'action', action });
  return rt.step(DT);
}

function stepTimes(rt: Runtime, count: number, dt = DT): StepResult {
  let result: StepResult = { tick: rt.snapshot().tick, transitions: [], rejected: [] };
  for (let i = 0; i < count; i += 1) result = rt.step(dt);
  return result;
}

function types(events: readonly RuntimeEvent[]): string[] {
  return events.map((event) => event.type);
}

// ---------------- F4 symmetric interrupts ----------------

test('F4 each interrupt rule arm denies alone and reports INTERRUPT_DENIED', () => {
  const cases: Array<{ name: string; mutate: (bundle: Json) => void }> = [
    {
      name: 'canInterrupt false',
      mutate: (b) => { b.actions.heavy.canInterrupt = false; },
    },
    {
      name: 'non-matching targetTags',
      mutate: (b) => {
        b.actions.base.tags = ['fire'];
        b.actions.heavy.canInterrupt = { targetTags: ['ice'] };
      },
    },
    {
      name: 'lowerPriorityOnly',
      mutate: (b) => {
        b.actions.heavy.priority = 1;
        b.actions.heavy.canInterrupt = { lowerPriorityOnly: true };
      },
    },
    {
      name: 'interruptibleBy false',
      mutate: (b) => { b.actions.base.interruptibleBy = false; },
    },
    {
      name: 'afterMs',
      mutate: (b) => { b.actions.base.interruptibleBy = { afterMs: 50 }; },
    },
    {
      name: 'non-matching tags',
      mutate: (b) => {
        b.actions.base.interruptibleBy = { tags: ['magic'] };
        b.actions.heavy.tags = ['fire'];
      },
    },
    {
      name: 'higherPriorityOnly',
      mutate: (b) => {
        b.actions.base.interruptibleBy = { higherPriorityOnly: true };
        b.actions.heavy.priority = 3;
      },
    },
  ];

  for (const { name, mutate } of cases) {
    const rt = createRuntime(makeBundle((b) => {
      b.actions.heavy.priority = 10;
      b.actions.base.priority = 5;
      mutate(b);
    }));
    start(rt, 'base');
    rt.request({ kind: 'action', action: 'heavy' });
    const result = rt.step(DT);
    assert.equal(result.transitions.length, 0, `${name}: should not transition`);
    assert.equal(result.rejected.length, 1, `${name}: should reject`);
    assert.equal(result.rejected[0].reason, 'INTERRUPT_DENIED', `${name}: reason`);
    assert.equal(result.rejected[0].intent.kind, 'action', `${name}: intent`);
    assert.equal(rt.snapshot().action?.actionId, 'base', `${name}: current stays`);
  }
});

test('F4 empty tag arrays do not restrict interrupts', () => {
  const rt = createRuntime(makeBundle((b) => {
    b.actions.base.interruptibleBy = { tags: [] };
    b.actions.heavy.canInterrupt = { targetTags: [], lowerPriorityOnly: false };
  }));
  start(rt, 'base');
  rt.request({ kind: 'action', action: 'heavy' });
  const result = rt.step(DT);
  assert.equal(result.rejected.length, 0);
  assert.equal(result.transitions.length, 1);
  assert.equal(result.transitions[0].to, 'heavy');
});

test('F4 equal priority fails both only rules', () => {
  const lower = createRuntime(makeBundle((b) => {
    b.actions.base.priority = 5;
    b.actions.heavy.priority = 5;
    b.actions.heavy.canInterrupt = { lowerPriorityOnly: true };
  }));
  start(lower, 'base');
  lower.request({ kind: 'action', action: 'heavy' });
  const lowerResult = lower.step(DT);
  assert.equal(lowerResult.transitions.length, 0);
  assert.equal(lowerResult.rejected.length, 1);

  const higher = createRuntime(makeBundle((b) => {
    b.actions.base.priority = 5;
    b.actions.heavy.priority = 5;
    b.actions.base.interruptibleBy = { higherPriorityOnly: true };
  }));
  start(higher, 'base');
  higher.request({ kind: 'action', action: 'heavy' });
  const higherResult = higher.step(DT);
  assert.equal(higherResult.transitions.length, 0);
  assert.equal(higherResult.rejected.length, 1);
});

test('F4 resting instance always passes the outgoing check', () => {
  const rt = createRuntime(makeBundle((b) => {
    b.actions.base.loop = false;
    b.actions.base.durationMs = 20;
    b.actions.base.interruptibleBy = false;
  }));
  start(rt, 'base');
  const ending = rt.step(DT);
  assert.equal(ending.transitions.length, 0);
  assert.equal(rt.snapshot().action?.phase, 'resting');
  rt.request({ kind: 'action', action: 'heavy' });
  const result = rt.step(DT);
  assert.equal(result.rejected.length, 0);
  assert.equal(result.transitions.length, 1);
  assert.equal(result.transitions[0].to, 'heavy');
});

// ---------------- F5 combo ----------------

function comboBundle(restrict: boolean): CharacterBundle {
  return makeBundle((b) => {
    b.actionMap = { heavy: 'base' };
    b.actions.combo = {
      id: 'combo',
      priority: 5,
      loop: true,
      clipId: 'idle',
      canInterrupt: false,
      interruptibleBy: false,
      combo: { windowStartMs: 50, windowEndMs: 150, branches: [{ inputTag: 'heavy', nextActionId: 'heavy' }] },
    };
    if (!restrict) {
      delete b.actions.combo.canInterrupt;
      delete b.actions.combo.interruptibleBy;
    }
  });
}

test('F5 combo hits at windowStartMs, bypasses interrupts and targets branch.nextActionId without routing', () => {
  const rt = createRuntime(comboBundle(true));
  start(rt, 'combo');
  stepTimes(rt, 4); // instance elapsed reaches 50
  rt.request({ kind: 'action', action: 'base', inputTag: 'heavy' });
  const result = rt.step(DT);
  assert.equal(result.rejected.length, 0);
  assert.equal(result.transitions.length, 1);
  assert.deepEqual({ ...result.transitions[0] }, { from: 'combo', to: 'heavy', instance: 2, cause: 'combo' });
  assert.equal(rt.snapshot().action?.actionId, 'heavy');
});

test('F5 combo input at windowEndMs falls through to intent.action', () => {
  const rt = createRuntime(comboBundle(false));
  start(rt, 'combo');
  stepTimes(rt, 14); // instance elapsed reaches 150
  assert.equal(rt.sample()?.elapsedMs, 150);
  rt.request({ kind: 'action', action: 'base', inputTag: 'heavy' });
  const result = rt.step(DT);
  assert.equal(result.transitions.length, 1);
  assert.equal(result.transitions[0].to, 'base');
  assert.equal(result.transitions[0].cause, 'request');
});

test('F5 wrong inputTag uses intent.action', () => {
  const rt = createRuntime(comboBundle(false));
  start(rt, 'combo');
  stepTimes(rt, 4);
  rt.request({ kind: 'action', action: 'base', inputTag: 'light' });
  const result = rt.step(DT);
  assert.equal(result.transitions.length, 1);
  assert.equal(result.transitions[0].to, 'base');
  assert.equal(result.transitions[0].cause, 'request');
});

test('F5 same-action combo input hits before same-action ignore', () => {
  const rt = createRuntime(comboBundle(true));
  start(rt, 'combo');
  stepTimes(rt, 4);
  rt.request({ kind: 'action', action: 'combo', inputTag: 'heavy' });
  const result = rt.step(DT);
  assert.equal(result.rejected.length, 0);
  assert.equal(result.transitions.length, 1);
  assert.deepEqual({ ...result.transitions[0] }, { from: 'combo', to: 'heavy', instance: 2, cause: 'combo' });
  assert.equal(rt.snapshot().action?.actionId, 'heavy');
});

test('F5 same-action intent with non-matching inputTag is still ignored', () => {
  const rt = createRuntime(comboBundle(false));
  start(rt, 'combo');
  stepTimes(rt, 4);
  rt.request({ kind: 'action', action: 'combo', inputTag: 'light' });
  const result = rt.step(DT);
  assert.equal(result.transitions.length, 0);
  assert.equal(result.rejected.length, 0);
  assert.equal(rt.snapshot().action?.actionId, 'combo');
  assert.equal(rt.snapshot().action?.instance, 1);
});

// ---------------- F6 authored events ----------------

function eventBundle(): CharacterBundle {
  return makeBundle((b) => {
    b.actions.ev = {
      id: 'ev',
      priority: 5,
      loop: false,
      clipId: 'short',
      durationMs: 100,
      events: [
        { id: 'neg', atMs: -5, type: 'neg' },
        { id: 'zero', atMs: 0, type: 'zero' },
        { id: 'fifteen', atMs: 15, type: 'fifteen' },
        { id: 'twentyA', atMs: 20, type: 'twenty' },
        { id: 'twentyB', atMs: 20, type: 'twenty' },
        { id: 'edge', atMs: 100, type: 'edge' },
        { id: 'late', atMs: 101, type: 'late' },
      ],
    };
    b.actions.long = {
      id: 'long',
      priority: 5,
      loop: true,
      clipId: 'idle',
      events: [{ id: 'mid', atMs: 20, type: 'mid' }],
    };
  });
}

test('F6 atMs = 0 and negative raw authored events fire at instance start; later events fire by (atMs, index)', () => {
  const rt = createRuntime(eventBundle());
  start(rt, 'ev');
  const tick1 = rt.drainEvents();
  assert.deepEqual(types(tick1), ['action_start', 'neg', 'zero']);
  assert.deepEqual(tick1.slice(1).map((event) => event.eventId), ['neg', 'zero']);
  assert.ok(tick1.slice(1).every((event) => event.source === 'authored' && event.tick === 1 && event.elapsedMs === 0));
  assert.ok(tick1[1].ordinal < tick1[2].ordinal);

  const tick2Result = rt.step(DT);
  assert.equal(tick2Result.transitions.length, 0);
  const tick2 = rt.drainEvents();
  assert.deepEqual(tick2.map((event) => event.eventId), ['fifteen', 'twentyA', 'twentyB']);
  assert.deepEqual(types(tick2), ['fifteen', 'twenty', 'twenty']);
  assert.ok(tick2[0].ordinal < tick2[1].ordinal && tick2[1].ordinal < tick2[2].ordinal);
});

test('bounded looping timeline excludes events beyond endMs', () => {
  const bundle = makeBundle((b) => {
    b.actions.bounded = {
      id: 'bounded',
      priority: 5,
      loop: true,
      clipId: 'once',
      durationMs: 1000,
      maxDurationMs: 150,
      events: [
        { id: 'inside', atMs: 100, type: 'inside' },
        { id: 'beyond', atMs: 200, type: 'beyond' },
      ],
    };
  });
  const timeline = resolveActionTimeline(bundle, 'bounded');
  assert.equal(timeline.endMs, 150);
  assert.deepEqual(timeline.events.map((event) => event.eventId), ['inside']);
});

test('F6 looping action bounded by maxDurationMs never emits authored events beyond endMs', () => {
  const rt = createRuntime(makeBundle((b) => {
    b.actions.bounded = {
      id: 'bounded',
      priority: 5,
      loop: true,
      clipId: 'once',
      durationMs: 1000,
      maxDurationMs: 150,
      events: [
        { id: 'inside', atMs: 100, type: 'inside' },
        { id: 'beyond', atMs: 200, type: 'beyond' },
      ],
    };
  }), { fixedDtMs: 100 });
  rt.request({ kind: 'action', action: 'bounded' });
  rt.step(100);
  const firstEvents = rt.drainEvents();
  assert.deepEqual(types(firstEvents), ['action_start', 'inside']);
  const ending = rt.step(100);
  assert.equal(ending.transitions.length, 0);
  const endEvents = rt.drainEvents();
  assert.deepEqual(types(endEvents), ['action_end']);
  assert.ok(!endEvents.some((event) => event.eventId === 'beyond'));
  assert.equal(rt.snapshot().action?.phase, 'resting');
});

test('F6 atMs == durationMs fires before action_end and atMs > durationMs never fires', () => {
  const rt = createRuntime(eventBundle());
  start(rt, 'ev');
  rt.drainEvents();
  stepTimes(rt, 9); // elapsed 100, end tick (tick 1 already advanced to 10)
  const events = rt.drainEvents();
  const edgeIndex = events.findIndex((event) => event.eventId === 'edge');
  const endIndex = events.findIndex((event) => event.type === 'action_end');
  assert.ok(edgeIndex >= 0, 'edge event fires');
  assert.ok(endIndex > edgeIndex, 'action_end follows edge event');
  assert.ok(!events.some((event) => event.eventId === 'late'), 'late event never fires');
  stepTimes(rt, 2);
  assert.ok(!rt.drainEvents().some((event) => event.eventId === 'late'));
});

test('F6 interrupted instance emits none of its remaining events', () => {
  const rt = createRuntime(eventBundle());
  start(rt, 'long');
  rt.drainEvents();
  rt.request({ kind: 'action', action: 'base' });
  const result = rt.step(DT);
  assert.equal(result.transitions.length, 1);
  const events = rt.drainEvents();
  assert.deepEqual(types(events), ['action_interrupted', 'action_start']);
  assert.ok(!events.some((event) => event.eventId === 'mid'));
  stepTimes(rt, 5);
  assert.ok(!rt.drainEvents().some((event) => event.eventId === 'mid'));
});

test('F6 restart emits fresh ordinals and no duplicate (instance, eventId)', () => {
  const rt = createRuntime(eventBundle());
  start(rt, 'ev');
  const firstEvents = rt.drainEvents();
  rt.request({ kind: 'action', action: 'ev', restart: true });
  const result = rt.step(DT);
  assert.equal(result.transitions.length, 1);
  assert.equal(result.transitions[0].cause, 'restart');
  const secondEvents = rt.drainEvents();
  assert.deepEqual(types(secondEvents), ['action_interrupted', 'action_start', 'neg', 'zero']);
  const all = [...firstEvents, ...secondEvents];
  for (let i = 1; i < all.length; i += 1) {
    assert.ok(all[i].ordinal > all[i - 1].ordinal, 'ordinals strictly increase');
  }
  const emittedAuthored = all.filter((event) => event.source === 'authored');
  assert.deepEqual(emittedAuthored.map((event) => [event.instance, event.eventId]), [
    [1, 'neg'],
    [1, 'zero'],
    [2, 'neg'],
    [2, 'zero'],
  ]);
  const pairs = new Set(emittedAuthored.map((event) => `${event.instance}:${event.eventId}`));
  assert.equal(pairs.size, emittedAuthored.length);
});

// ---------------- F7 reentrancy ----------------

function plugin(id: string, hooks: Partial<RuntimePlugin>): RuntimePlugin {
  return { id, ...hooks };
}

test('F7 FIFO order and sequential judgments across two transitions in one batch', () => {
  const rt = createRuntime(makeBundle());
  start(rt, 'base');
  rt.request({ kind: 'action', action: 'heavy' });
  rt.request({ kind: 'action', action: 'attack' });
  const result = rt.step(DT);
  assert.equal(result.transitions.length, 2);
  assert.equal(result.transitions[0].to, 'heavy');
  assert.equal(result.transitions[1].from, 'heavy');
  assert.equal(result.transitions[1].to, 'attack');
  assert.equal(rt.snapshot().action?.actionId, 'attack');
});

test('F7 non-consecutive duplicate intents are last-wins FIFO', () => {
  const rt = createRuntime(makeBundle());
  start(rt, 'base');
  rt.request({ kind: 'action', action: 'heavy' });
  rt.request({ kind: 'action', action: 'attack' });
  rt.request({ kind: 'action', action: 'heavy' });
  assert.equal(rt.snapshot().pendingIntents, 2);
  const result = rt.step(DT);
  assert.equal(result.transitions.length, 2);
  assert.equal(result.transitions[0].to, 'attack');
  assert.equal(result.transitions[1].to, 'heavy');
  assert.equal(rt.snapshot().action?.actionId, 'heavy');

  const equipping = createRuntime(makeBundle((b) => {
    b.parts.blade2 = { id: 'blade2', name: 'Blade2', slot: 'weapon', representations: {} };
    b.parts.shield = { id: 'shield', name: 'Shield', slot: 'weapon', representations: {} };
  }));
  equipping.request({ kind: 'equip', slot: 'weapon', part: 'blade' });
  equipping.request({ kind: 'equip', slot: 'weapon', part: 'shield' });
  equipping.request({ kind: 'equip', slot: 'weapon', part: 'blade' });
  assert.equal(equipping.snapshot().pendingIntents, 2);
  equipping.step(DT);
  assert.deepEqual(equipping.snapshot().equipment, { body: 'torso', weapon: 'blade' });
});

test('F7 callback requesting the same action twice yields one transition on the next tick', () => {
  let requested = false;
  const requester = plugin('requester', {
    onTick(context: PluginContext) {
      if (requested) return;
      requested = true;
      context.request({ kind: 'action', action: 'heavy' });
      context.request({ kind: 'action', action: 'heavy' });
    },
  });
  const rt = createRuntime(makeBundle(), { plugins: [requester] });
  start(rt, 'base');
  assert.equal(rt.snapshot().pendingIntents, 1, 'duplicate pending request coalesced');
  const next = rt.step(DT);
  assert.equal(next.transitions.length, 1);
  assert.equal(next.transitions[0].to, 'heavy');
});

test('F7 callback requests land on the next tick', () => {
  const requester = plugin('requester', {
    onEvent(context: PluginContext, event: RuntimeEvent) {
      if (event.type === 'action_start' && event.actionId === 'base') {
        context.request({ kind: 'action', action: 'heavy' });
      }
    },
  });
  const rt = createRuntime(makeBundle(), { plugins: [requester] });
  const first = start(rt, 'base');
  assert.equal(first.transitions.length, 1);
  assert.equal(first.transitions[0].to, 'base');
  assert.equal(rt.snapshot().pendingIntents, 1);
  const second = rt.step(DT);
  assert.equal(second.transitions.length, 1);
  assert.equal(second.transitions[0].to, 'heavy');
});

test('F7 invalid vocabulary throws at request() and never inside step; denied interrupt is rejected', () => {
  const rt = createRuntime(makeBundle((b) => { b.actions.heavy.canInterrupt = false; }));
  expectCode(() => rt.request({ kind: 'action', action: 'missing' }), 'UNKNOWN_ACTION');
  expectCode(() => rt.request({ kind: 'equip', slot: 'missing', part: 'blade' }), 'UNKNOWN_SLOT');
  expectCode(() => rt.request({ kind: 'equip', slot: 'weapon', part: 'missing' }), 'PART_SLOT_MISMATCH');
  expectCode(() => rt.request({ kind: 'unequip', slot: 'body' }), 'SLOT_REQUIRED');
  expectCode(() => rt.request({ kind: 'facing', direction: 'ne' }), 'FACING_NOT_ADMITTED');
  expectCode(() => rt.request({ kind: 'nope' } as unknown as Intent), 'INTENT_SHAPE');
  expectCode(() => rt.request({ kind: 'action', action: 42 } as unknown as Intent), 'INTENT_SHAPE');
  expectCode(() => rt.plugins.register({ id: 'Bad Id' }), 'PLUGIN_VOCAB');
  assert.equal(rt.snapshot().pendingIntents, 0);

  start(rt, 'base');
  rt.request({ kind: 'action', action: 'heavy' });
  let result: StepResult | undefined;
  assert.doesNotThrow(() => { result = rt.step(DT); });
  assert.equal(result?.transitions.length, 0);
  assert.equal(result?.rejected.length, 1);
  assert.equal(result?.rejected[0].reason, 'INTERRUPT_DENIED');
});

test('F7 same action id without restart is ignored while active and restart starts a new instance', () => {
  const rt = createRuntime(makeBundle());
  start(rt, 'base');
  rt.request({ kind: 'action', action: 'base' });
  const ignored = rt.step(DT);
  assert.equal(ignored.transitions.length, 0);
  assert.equal(ignored.rejected.length, 0);
  assert.equal(rt.snapshot().action?.instance, 1);
  assert.equal(rt.snapshot().action?.phase, 'active');

  rt.request({ kind: 'action', action: 'base', restart: true });
  const restarted = rt.step(DT);
  assert.equal(restarted.rejected.length, 0);
  assert.equal(restarted.transitions.length, 1);
  assert.deepEqual({ ...restarted.transitions[0] }, { from: 'base', to: 'base', instance: 2, cause: 'restart' });
  assert.equal(rt.snapshot().action?.instance, 2);
});

test('resting one-shot action can be re-requested without restart', () => {
  const rt = createRuntime(makeBundle());
  start(rt, 'attack');
  stepTimes(rt, 10); // 100 ms one-shot ends
  assert.equal(rt.snapshot().action?.actionId, 'attack');
  assert.equal(rt.snapshot().action?.phase, 'resting');
  const restingInstance = rt.snapshot().action?.instance;
  assert.equal(restingInstance, 1);

  rt.request({ kind: 'action', action: 'attack' });
  const result = rt.step(DT);
  assert.equal(result.rejected.length, 0);
  assert.equal(result.transitions.length, 1);
  assert.deepEqual({ ...result.transitions[0] }, { from: 'attack', to: 'attack', instance: 2, cause: 'request' });
  assert.equal(rt.snapshot().action?.actionId, 'attack');
  assert.equal(rt.snapshot().action?.instance, 2);
  assert.equal(rt.snapshot().action?.phase, 'active');
});

test('equip-then-action batch routes through the newly equipped override', () => {
  const bundle = makeBundle((b) => {
    delete b.actions.base;
    b.parts.blade.actionOverrides = { base: 'attack' };
  });
  const rt = createRuntime(bundle);
  assert.equal(rt.snapshot().action, null);
  assert.doesNotThrow(() => rt.request({ kind: 'equip', slot: 'weapon', part: 'blade' }));
  assert.doesNotThrow(() => rt.request({ kind: 'action', action: 'base' }));
  const result = rt.step(DT);
  assert.equal(result.rejected.length, 0);
  assert.equal(result.transitions.length, 1);
  assert.equal(result.transitions[0].to, 'attack');
  assert.equal(rt.snapshot().action?.actionId, 'attack');
  assert.deepEqual(rt.snapshot().equipment, { body: 'torso', weapon: 'blade' });
});

test('truly unknown action ids still throw UNKNOWN_ACTION synchronously at request()', () => {
  const rt = createRuntime(makeBundle());
  expectCode(() => rt.request({ kind: 'action', action: 'nowhere' }), 'UNKNOWN_ACTION');
  rt.request({ kind: 'equip', slot: 'weapon', part: 'blade' });
  expectCode(() => rt.request({ kind: 'action', action: 'nowhere' }), 'UNKNOWN_ACTION');
  assert.equal(rt.snapshot().pendingIntents, 1);
});

// ---------------- duration / end ----------------

test('non-looping action ends at durationMs and samples its last frame', () => {
  const rt = createRuntime(makeBundle((b) => {
    b.actions.once = { id: 'once', priority: 5, loop: false, clipId: 'two' };
  }), { fixedDtMs: 100 });
  rt.request({ kind: 'action', action: 'once' });
  rt.step(100);
  assert.equal(rt.snapshot().action?.phase, 'active');
  assert.equal(rt.sample()?.clip.frameIndex, 1);
  const ending = rt.step(100);
  assert.equal(ending.transitions.length, 0);
  assert.equal(rt.snapshot().action?.phase, 'resting');
  assert.equal(rt.snapshot().action?.elapsedMs, 200);
  const sample = rt.sample();
  assert.equal(sample?.elapsedMs, 200);
  assert.equal(sample?.sampleElapsedMs, 200);
  assert.equal(sample?.clip.frameIndex, 1);
  assert.equal(sample?.clip.elapsedMsInFrame, 100);
  rt.step(100);
  assert.equal(rt.snapshot().action?.elapsedMs, 200);
});

test('queued action whose route is removed by an earlier equipment change is rejected with UNKNOWN_ACTION', () => {
  const bundle = makeBundle((b) => {
    delete b.actions.base;
    b.parts.blade.actionOverrides = { base: 'attack' };
    b.equipment.weapon = 'blade';
  });
  const rt = createRuntime(bundle);
  rt.request({ kind: 'unequip', slot: 'weapon' });
  assert.doesNotThrow(() => rt.request({ kind: 'action', action: 'base' }));
  let result: StepResult | undefined;
  assert.doesNotThrow(() => { result = rt.step(DT); });
  assert.equal(result?.transitions.length, 0);
  assert.equal(result?.rejected.length, 1);
  assert.equal(result?.rejected[0].reason, 'UNKNOWN_ACTION');
  assert.deepEqual({ ...result?.rejected[0].intent }, { kind: 'action', action: 'base' });
  assert.equal(rt.snapshot().action, null);
});

test('defaultActionId invalidated by an equipment change is rejected with UNKNOWN_ACTION without throwing', () => {
  const bundle = makeBundle((b) => {
    b.parts.blade.actionOverrides = { alt: 'attack' };
    b.equipment.weapon = 'blade';
  });
  const rt = createRuntime(bundle, { defaultActionId: 'alt', fixedDtMs: 100 });
  rt.request({ kind: 'unequip', slot: 'weapon' });
  rt.request({ kind: 'action', action: 'attack' });
  let result: StepResult | undefined;
  assert.doesNotThrow(() => { result = rt.step(100); });
  assert.equal(result?.transitions.length, 1);
  assert.equal(result?.transitions[0].to, 'attack');
  assert.equal(result?.rejected.length, 1);
  assert.equal(result?.rejected[0].reason, 'UNKNOWN_ACTION');
  assert.deepEqual({ ...result?.rejected[0].intent }, { kind: 'action', action: 'alt' });
  assert.equal(rt.snapshot().action?.actionId, 'attack');
  assert.equal(rt.snapshot().action?.phase, 'resting');
});

test('defaultActionId equal to the ended action starts a fresh instance with cause default', () => {
  const rt = createRuntime(makeBundle((b) => {
    b.actions.selfdefault = { id: 'selfdefault', priority: 0, loop: true, maxDurationMs: 100, clipId: 'idle' };
  }), { defaultActionId: 'selfdefault', fixedDtMs: 50 });
  rt.request({ kind: 'action', action: 'selfdefault' });
  rt.step(50); // tick 1: instance 1 starts, elapsed 50
  assert.equal(rt.snapshot().action?.instance, 1);
  rt.drainEvents();
  const result = rt.step(50); // tick 2: instance 1 reaches maxDurationMs 100 and self-defaults
  assert.equal(result.rejected.length, 0);
  assert.equal(result.transitions.length, 1);
  assert.deepEqual({ ...result.transitions[0] }, { from: 'selfdefault', to: 'selfdefault', instance: 2, cause: 'default' });
  assert.equal(rt.snapshot().action?.actionId, 'selfdefault');
  assert.equal(rt.snapshot().action?.instance, 2);
  assert.equal(rt.snapshot().action?.phase, 'active');
  assert.equal(rt.snapshot().action?.elapsedMs, 0);
  const events = rt.drainEvents();
  assert.deepEqual(types(events), ['action_end', 'action_start']);
  assert.equal(events[1].instance, 2);
});

test('defaultActionId transitions in the same tick and passes the incoming check', () => {
  const rt = createRuntime(makeBundle((b) => {
    b.actions.attack.interruptibleBy = false;
  }), { defaultActionId: 'idle' });
  start(rt, 'attack');
  stepTimes(rt, 8);
  rt.drainEvents();
  const result = rt.step(DT);
  assert.equal(result.transitions.length, 1);
  assert.deepEqual({ ...result.transitions[0] }, { from: 'attack', to: 'idle', instance: 2, cause: 'default' });
  assert.equal(rt.snapshot().action?.actionId, 'idle');
  assert.equal(rt.snapshot().action?.phase, 'active');
  const events = rt.drainEvents();
  assert.deepEqual(types(events), ['action_end', 'action_start']);
  assert.ok(events[0].ordinal < events[1].ordinal);

  const denied = createRuntime(makeBundle((b) => {
    b.actions.idle.canInterrupt = false;
  }), { defaultActionId: 'idle' });
  start(denied, 'attack');
  stepTimes(denied, 8);
  assert.equal(denied.snapshot().action?.elapsedMs, 90);
  const deniedResult = denied.step(DT);
  assert.equal(deniedResult.transitions.length, 0);
  assert.equal(deniedResult.rejected.length, 1);
  assert.equal(deniedResult.rejected[0].reason, 'INTERRUPT_DENIED');
  assert.equal(denied.snapshot().action?.actionId, 'attack');
  assert.equal(denied.snapshot().action?.phase, 'resting');
});

test('looping action wraps and maxDurationMs ends a looping action', () => {
  const wrapping = createRuntime(makeBundle(), { fixedDtMs: 100 });
  wrapping.request({ kind: 'action', action: 'base' });
  wrapping.step(100);
  assert.equal(wrapping.snapshot().action?.elapsedMs, 100);
  assert.equal(wrapping.sample()?.sampleElapsedMs, 0);
  wrapping.step(100);
  assert.equal(wrapping.snapshot().action?.elapsedMs, 200);
  assert.equal(wrapping.sample()?.sampleElapsedMs, 0);

  const bounded = createRuntime(makeBundle((b) => {
    b.actions.base.maxDurationMs = 150;
  }), { fixedDtMs: 100 });
  bounded.request({ kind: 'action', action: 'base' });
  bounded.step(100);
  assert.equal(bounded.snapshot().action?.phase, 'active');
  bounded.drainEvents();
  bounded.step(100);
  assert.equal(bounded.snapshot().action?.phase, 'resting');
  assert.equal(bounded.snapshot().action?.elapsedMs, 150);
  const boundedEvents = bounded.drainEvents();
  assert.deepEqual(types(boundedEvents), ['action_end']);
  assert.equal(boundedEvents[0].elapsedMs, 150);
  assert.equal(bounded.sample()?.elapsedMs, 150);
  assert.equal(bounded.sample()?.sampleElapsedMs, 150);
});

test('looping action with maxDurationMs below durationMs clamps and reports endMs on end, snapshot and sample', () => {
  const rt = createRuntime(makeBundle((b) => {
    b.actions.bounded = {
      id: 'bounded',
      priority: 5,
      loop: true,
      clipId: 'once',
      durationMs: 1000,
      maxDurationMs: 150,
    };
  }), { fixedDtMs: 100 });
  rt.request({ kind: 'action', action: 'bounded' });
  rt.step(100);
  assert.equal(rt.snapshot().action?.phase, 'active');
  rt.drainEvents();
  rt.step(100);
  const events = rt.drainEvents();
  assert.deepEqual(types(events), ['action_end']);
  assert.equal(events[0].elapsedMs, 150);
  assert.equal(rt.snapshot().action?.phase, 'resting');
  assert.equal(rt.snapshot().action?.elapsedMs, 150);
  assert.equal(rt.sample()?.elapsedMs, 150);
  assert.equal(rt.sample()?.sampleElapsedMs, 150);
});

test('locked action timeline participates in stateHash when live facing and elapsed match', () => {
  const bundle = makeBundle((b) => {
    b.actions.face = { id: 'face', priority: 5, loop: false, clipId: 'facing' };
    b.clips.facing = {
      id: 'facing',
      loop: false,
      frames: [{ durationMs: 100, sockets: {} }, { durationMs: 100, sockets: {} }],
      facingClips: { w: [{ durationMs: 100, sockets: {} }, { durationMs: 100, sockets: {} }, { durationMs: 100, sockets: {} }] },
    };
  });
  const rt = createRuntime(bundle, { fixedDtMs: 50 });
  rt.request({ kind: 'facing', direction: 'e' });
  rt.request({ kind: 'action', action: 'face' });
  rt.step(50); // tick 1: locked to the e-facing 200 ms clip
  rt.request({ kind: 'facing', direction: 'w' });
  rt.step(50); // tick 2: elapsed 100, live facing w, locked timeline still 200 ms

  const alreadyWest = createRuntime(bundle, { fixedDtMs: 50 });
  alreadyWest.request({ kind: 'facing', direction: 'w' });
  alreadyWest.request({ kind: 'action', action: 'face' });
  alreadyWest.step(50);
  alreadyWest.step(50); // tick 2: elapsed 100, live facing w, locked timeline 300 ms

  const lockedEast = rt.snapshot();
  const lockedWest = alreadyWest.snapshot();
  assert.equal(lockedEast.tick, lockedWest.tick);
  assert.equal(lockedEast.action?.elapsedMs, lockedWest.action?.elapsedMs);
  assert.equal(lockedEast.action?.actionId, lockedWest.action?.actionId);
  assert.equal(lockedEast.action?.instance, lockedWest.action?.instance);
  assert.deepEqual(lockedEast.equipment, lockedWest.equipment);
  assert.equal(lockedEast.facing, 'w');
  assert.equal(lockedWest.facing, 'w');
  assert.notEqual(lockedEast.stateHash, lockedWest.stateHash);
});

test('mid-instance facing change alters sample().clip but not the locked endMs', () => {
  const rt = createRuntime(makeBundle((b) => {
    b.actions.face = { id: 'face', priority: 5, loop: false, clipId: 'facing' };
    b.clips.facing = {
      id: 'facing',
      loop: false,
      frames: [{ durationMs: 100, sockets: {} }, { durationMs: 100, sockets: {} }],
      facingClips: { w: [{ durationMs: 100, sockets: {} }, { durationMs: 100, sockets: {} }, { durationMs: 100, sockets: {} }] },
    };
  }), { fixedDtMs: 50 });
  rt.request({ kind: 'action', action: 'face' });
  rt.step(50);
  const eastClip = rt.sample()?.clip;
  assert.equal(eastClip?.frameIndex, 0);
  rt.request({ kind: 'facing', direction: 'w' });
  rt.step(50); // tick 2: facing changes, elapsed 100, still active
  assert.equal(rt.facing, 'w');
  const westClip = rt.sample()?.clip;
  assert.notDeepEqual(westClip, eastClip);
  assert.equal(westClip?.frameIndex, 1);
  assert.equal(westClip?.elapsedMsInFrame, 0);
  assert.equal(rt.snapshot().action?.phase, 'active');
  assert.equal(rt.snapshot().action?.elapsedMs, 100);
  rt.step(50); // tick 3: elapsed 150 < locked 200
  assert.equal(rt.snapshot().action?.phase, 'active');
  rt.step(50); // tick 4: reaches locked endMs 200
  assert.equal(rt.snapshot().action?.phase, 'resting');
  assert.equal(rt.snapshot().action?.elapsedMs, 200);
});

// ---------------- RNG ----------------

test('random() inside onTick/onEvent is deterministic and reflected in stateHash', () => {
  function drawPlugin(): RuntimePlugin {
    return plugin('drawer', {
      onTick(context: PluginContext) { context.random(); },
      onEvent(context: PluginContext, event: RuntimeEvent) {
        if (event.type === 'action_start') context.random();
      },
    });
  }
  const run = (seed: number) => {
    const rt = createRuntime(makeBundle(), { seed, plugins: [drawPlugin()] });
    start(rt, 'base');
    stepTimes(rt, 2);
    return rt.snapshot();
  };
  const a = run(42);
  const b = run(42);
  const c = run(43);
  assert.deepEqual(a, b);
  assert.notEqual(a.rngState, c.rngState);
  assert.notEqual(a.stateHash, c.stateHash);
  assert.notEqual(a.rngState, 42);
});

test('random() outside step(fixedDtMs) throws RNG_OUTSIDE_TICK', () => {
  let captured: PluginContext | undefined;
  const rt = createRuntime(makeBundle(), {
    plugins: [plugin('capture', {
      onTick(context: PluginContext) { captured = context; },
    })],
  });
  expectCode(() => rt.random(), 'RNG_OUTSIDE_TICK');
  start(rt, 'base');
  assert.ok(captured);
  expectCode(() => rt.random(), 'RNG_OUTSIDE_TICK');
  expectCode(() => captured!.random(), 'RNG_OUTSIDE_TICK');
});

// ---------------- accepted Task 1 corrections ----------------

test('custom slots are validated vocabulary only and equip still requires a frozen rig slot and matching part.slot', () => {
  const customSlotPlugin: RuntimePlugin = {
    id: 'custom_slot_plugin',
    vocabulary: { slots: ['aura'], actions: ['dash'] },
  };
  const rt = createRuntime(makeBundle(), { plugins: [customSlotPlugin] });
  assert.equal(rt.plugins.has('custom_slot_plugin'), true);
  assert.deepEqual(rt.plugins.list().find((plugin) => plugin.id === 'custom_slot_plugin')?.vocabulary, {
    slots: ['aura'],
    actions: ['dash'],
  });
  expectCode(() => rt.request({ kind: 'equip', slot: 'aura', part: 'blade' }), 'UNKNOWN_SLOT');
  expectCode(() => rt.request({ kind: 'equip', slot: 'weapon', part: 'torso' }), 'PART_SLOT_MISMATCH');
  expectCode(() => rt.request({ kind: 'equip', slot: 'aura', part: 'torso' }), 'UNKNOWN_SLOT');
  assert.equal(rt.snapshot().pendingIntents, 0);
  assert.deepEqual(rt.snapshot().equipment, { body: 'torso' });
});

test('custom action emits exactly one targeted custom_action event to its declaring plugin', () => {
  const received: Array<{ plugin: string; event: RuntimeEvent }> = [];
  const owner: RuntimePlugin = {
    id: 'custom_action_owner',
    vocabulary: { actions: ['dash'] },
    onEvent(_context, event) { received.push({ plugin: 'owner', event }); },
  };
  const other: RuntimePlugin = {
    id: 'other_listener',
    onEvent(_context, event) { received.push({ plugin: 'other', event }); },
  };
  const rt = createRuntime(makeBundle(), { plugins: [owner, other] });
  rt.request({ kind: 'action', action: 'dash' });
  const result = rt.step(DT);
  assert.equal(result.transitions.length, 0);
  assert.equal(result.rejected.length, 0);
  assert.equal(rt.snapshot().action, null);
  const customEvents = rt.drainEvents().filter((event) => event.type === 'custom_action');
  assert.equal(customEvents.length, 1);
  assert.equal(customEvents[0].actionId, 'dash');
  assert.equal(customEvents[0].source, 'runtime');
  const delivered = received.filter((entry) => entry.event.type === 'custom_action');
  assert.deepEqual(delivered.map((entry) => entry.plugin), ['owner']);
  assert.equal(delivered[0].event.ordinal, customEvents[0].ordinal);
});

test('defaultActionId is validated at construction and plugin-declared defaults are accepted', () => {
  expectCode(() => createRuntime(makeBundle(), { defaultActionId: 'missing' }), 'UNKNOWN_ACTION');
  assert.doesNotThrow(() => createRuntime(makeBundle(), { defaultActionId: 'idle' }));
  const owner: RuntimePlugin = { id: 'default_plugin', vocabulary: { actions: ['plugin_default'] } };
  assert.doesNotThrow(() => createRuntime(makeBundle(), { defaultActionId: 'plugin_default', plugins: [owner] }));
  expectCode(() => createRuntime(makeBundle(), { defaultActionId: 'plugin_default' }), 'UNKNOWN_ACTION');
});

test('equip routes through actionOverrides and unequip restores the fallback action', () => {
  const rt = createRuntime(makeBundle((b) => {
    b.parts.blade.actionOverrides = { base: 'attack' };
  }));
  start(rt, 'base');
  assert.equal(rt.snapshot().action?.actionId, 'base');

  rt.request({ kind: 'equip', slot: 'weapon', part: 'blade' });
  rt.step(DT);
  assert.deepEqual(rt.snapshot().equipment, { body: 'torso', weapon: 'blade' });
  rt.request({ kind: 'action', action: 'base' });
  const overridden = rt.step(DT);
  assert.equal(overridden.transitions.length, 1);
  assert.equal(overridden.transitions[0].to, 'attack');

  rt.request({ kind: 'unequip', slot: 'weapon' });
  rt.step(DT);
  assert.deepEqual(rt.snapshot().equipment, { body: 'torso' });
  rt.request({ kind: 'action', action: 'base' });
  const fallback = rt.step(DT);
  assert.equal(fallback.transitions.length, 1);
  assert.equal(fallback.transitions[0].to, 'base');
  assert.equal(rt.snapshot().action?.actionId, 'base');
});

test('plugin vocabulary values that are not arrays are rejected with PLUGIN_VOCAB', () => {
  const rt = createRuntime(makeBundle());
  expectCode(
    () => rt.plugins.register({ id: 'bad_slots', vocabulary: { slots: 'aura' as unknown as string[] } }),
    'PLUGIN_VOCAB',
  );
  expectCode(
    () => rt.plugins.register({ id: 'bad_actions', vocabulary: { actions: { dash: true } as unknown as string[] } }),
    'PLUGIN_VOCAB',
  );
  assert.equal(rt.plugins.has('bad_slots'), false);
  assert.equal(rt.plugins.has('bad_actions'), false);
  assert.doesNotThrow(() => rt.plugins.register({ id: 'good_plugin', vocabulary: { actions: ['dash'] } }));
  assert.equal(rt.plugins.has('good_plugin'), true);
});

test('timeline excludes NaN event timestamps and runtime start uses raw authored events', () => {
  const withNaN = makeBundle((b) => {
    b.actions.ev = {
      id: 'ev',
      priority: 5,
      loop: false,
      clipId: 'short',
      durationMs: 100,
      events: [
        { id: 'nan', atMs: Number.NaN, type: 'bad' },
        { id: 'neg', atMs: -10, type: 'early' },
        { id: 'ok', atMs: 5, type: 'ok' },
      ],
    };
  });
  const timeline = resolveActionTimeline(withNaN, 'ev');
  assert.deepEqual(timeline.events.map((event) => event.eventId), ['ok']);
  const bundle = makeBundle((b) => {
    b.actions.ev = {
      id: 'ev',
      priority: 5,
      loop: false,
      clipId: 'short',
      durationMs: 100,
      events: [
        { id: 'neg', atMs: -10, type: 'early' },
        { id: 'ok', atMs: 5, type: 'ok' },
      ],
    };
  });
  const rt = createRuntime(bundle);
  start(rt, 'ev');
  const events = rt.drainEvents();
  assert.deepEqual(types(events), ['action_start', 'early', 'ok']);
});

test('malformed action timing, priority, loop and event fields fail BUNDLE_INVALID at construction', () => {
  const cases: Array<{ name: string; mutate: (bundle: Json) => void }> = [
    { name: 'NaN durationMs', mutate: (b) => { b.actions.attack.durationMs = Number.NaN; } },
    { name: 'string durationMs', mutate: (b) => { b.actions.attack.durationMs = '100'; } },
    { name: 'negative durationMs', mutate: (b) => { b.actions.attack.durationMs = -1; } },
    { name: 'infinite maxDurationMs', mutate: (b) => { b.actions.base.maxDurationMs = Number.POSITIVE_INFINITY; } },
    { name: 'missing loop', mutate: (b) => { delete b.actions.attack.loop; } },
    { name: 'missing priority', mutate: (b) => { delete b.actions.attack.priority; } },
    { name: 'string priority', mutate: (b) => { b.actions.attack.priority = '10'; } },
    { name: 'string event atMs', mutate: (b) => { b.actions.attack.events = [{ id: 'hit', atMs: '80', type: 'hit' }]; } },
    { name: 'NaN event atMs', mutate: (b) => { b.actions.attack.events = [{ id: 'hit', atMs: Number.NaN, type: 'hit' }]; } },
    {
      name: 'string combo window',
      mutate: (b) => {
        b.actions.base.combo = { windowStartMs: '0', windowEndMs: 100, branches: [] };
      },
    },
    {
      name: 'negative combo window',
      mutate: (b) => {
        b.actions.base.combo = { windowStartMs: 0, windowEndMs: -1, branches: [] };
      },
    },
    {
      name: 'inverted combo window',
      mutate: (b) => {
        b.actions.base.combo = { windowStartMs: 150, windowEndMs: 50, branches: [] };
      },
    },
    {
      name: 'empty combo window',
      mutate: (b) => {
        b.actions.base.combo = { windowStartMs: 50, windowEndMs: 50, branches: [] };
      },
    },
    {
      name: 'non-string combo branch',
      mutate: (b) => {
        b.actions.base.combo = { windowStartMs: 0, windowEndMs: 100, branches: [{ inputTag: 1, nextActionId: 'attack' }] };
      },
    },
    { name: 'string interruptibleBy.afterMs', mutate: (b) => { b.actions.base.interruptibleBy = { afterMs: '50' }; } },
    { name: 'negative interruptibleBy.afterMs', mutate: (b) => { b.actions.base.interruptibleBy = { afterMs: -1 }; } },
    { name: 'string canInterrupt.targetTags', mutate: (b) => { b.actions.base.canInterrupt = { targetTags: 'fire' }; } },
    { name: 'non-string canInterrupt.targetTags entry', mutate: (b) => { b.actions.base.canInterrupt = { targetTags: ['fire', 1] }; } },
    { name: 'non-boolean canInterrupt.lowerPriorityOnly', mutate: (b) => { b.actions.base.canInterrupt = { lowerPriorityOnly: 'yes' }; } },
    { name: 'number canInterrupt', mutate: (b) => { b.actions.base.canInterrupt = 1; } },
    { name: 'null canInterrupt', mutate: (b) => { b.actions.base.canInterrupt = null; } },
    { name: 'string interruptibleBy.tags', mutate: (b) => { b.actions.base.interruptibleBy = { tags: 'fire' }; } },
    { name: 'non-string interruptibleBy.tags entry', mutate: (b) => { b.actions.base.interruptibleBy = { tags: [null] }; } },
    { name: 'non-boolean interruptibleBy.higherPriorityOnly', mutate: (b) => { b.actions.base.interruptibleBy = { higherPriorityOnly: 1 }; } },
    { name: 'number interruptibleBy', mutate: (b) => { b.actions.base.interruptibleBy = 5; } },
  ];
  for (const { mutate } of cases) {
    expectCode(() => createRuntime(makeBundle(mutate)), 'BUNDLE_INVALID');
  }
});
