import test from 'node:test';
import assert from 'node:assert/strict';

import { SCHEMA_VERSION } from '../../protocol/src/schema-version.ts';
import type { CharacterBundle, DirectionId } from '../../protocol/src/types.ts';
import { RuntimeError } from '../src/index.ts';
import { createRng } from '../src/rng.ts';
import { createFixedStepClock } from '../src/clock.ts';
import { assertEquip, assertFacing, assertRouteAcyclic, assertUnequip, buildRouteDag } from '../src/slots.ts';
import { createPluginRegistry } from '../src/plugins.ts';

type Json = Record<string, any>;

function bundle(): CharacterBundle {
  return {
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
      blade: { id: 'blade', name: 'Blade', slot: 'weapon', representations: {}, actionOverrides: { attack: 'slash' } },
    },
    actions: {
      idle: { id: 'idle', priority: 0, loop: true, clipId: 'idle' },
      attack: { id: 'attack', priority: 10, loop: false, clipId: 'idle' },
      slash: { id: 'slash', priority: 10, loop: false, clipId: 'idle' },
    },
    clips: { idle: { id: 'idle', loop: true, frames: [{ durationMs: 100, sockets: {} }] } },
    equipment: { body: 'torso' },
  };
}

function expectCode(fn: () => void, code: string): void {
  assert.throws(fn, (error: unknown) => error instanceof RuntimeError && error.code === code);
}

test('RNG replays from the same seed and diverges from another', () => {
  const a = createRng(123);
  const b = createRng(123);
  const c = createRng(124);
  const sequenceA = Array.from({ length: 5 }, () => a.random());
  const sequenceB = Array.from({ length: 5 }, () => b.random());
  const sequenceC = Array.from({ length: 5 }, () => c.random());
  assert.deepEqual(sequenceA, sequenceB);
  assert.notDeepEqual(sequenceA, sequenceC);
  assert.ok(sequenceA.every((value) => value >= 0 && value < 1));

  const stringA = createRng('seed-a');
  const stringB = createRng('seed-a');
  assert.deepEqual(
    Array.from({ length: 4 }, () => stringA.random()),
    Array.from({ length: 4 }, () => stringB.random()),
  );
  assert.notEqual(createRng('seed-a').state, createRng('seed-b').state);
  assert.equal(createRng(7).state, 7);
});

test('clock advance runs the tick callback exactly N times for split and stall deltas', () => {
  const clock = createFixedStepClock(10, 8);
  const ticks: number[] = [];
  assert.deepEqual(clock.advance(25, () => ticks.push(1)), { ticks: 2, pendingMs: 5 });
  assert.equal(ticks.length, 2);
  assert.deepEqual(clock.advance(5, () => ticks.push(1)), { ticks: 1, pendingMs: 0 });
  assert.equal(ticks.length, 3);
  assert.deepEqual(clock.advance(0, () => ticks.push(1)), { ticks: 0, pendingMs: 0 });

  const stall = createFixedStepClock(16, 8);
  let count = 0;
  const result = stall.advance(1000, () => { count += 1; });
  assert.equal(count, 8);
  assert.equal(result.ticks, 8);
  assert.equal(result.pendingMs, 872);
  assert.equal(stall.pendingMs, 872);
});

test('clock caps ticks at maxSubsteps and keeps leftover pendingMs', () => {
  const clock = createFixedStepClock(10, 2);
  let count = 0;
  assert.deepEqual(clock.advance(35, () => { count += 1; }), { ticks: 2, pendingMs: 15 });
  assert.equal(count, 2);
  assert.deepEqual(clock.advance(0, () => { count += 1; }), { ticks: 1, pendingMs: 5 });
  assert.equal(count, 3);
});

test('clock rejects negative and non-finite deltas with DELTA_INVALID', () => {
  const clock = createFixedStepClock(10, 4);
  expectCode(() => clock.advance(-1, () => {}), 'DELTA_INVALID');
  expectCode(() => clock.advance(Number.NaN, () => {}), 'DELTA_INVALID');
  expectCode(() => clock.advance(Number.POSITIVE_INFINITY, () => {}), 'DELTA_INVALID');
  assert.equal(clock.pendingMs, 0);
});

test('equip and unequip validate slot, part slot and required slots', () => {
  const input = bundle() as Json;
  assert.doesNotThrow(() => assertEquip(input as CharacterBundle, 'weapon', 'blade'));
  expectCode(() => assertEquip(input as CharacterBundle, 'weapon', 'torso'), 'PART_SLOT_MISMATCH');
  expectCode(() => assertEquip(input as CharacterBundle, 'missing', 'blade'), 'UNKNOWN_SLOT');
  expectCode(() => assertEquip(input as CharacterBundle, 'weapon', 'missing'), 'PART_SLOT_MISMATCH');
  expectCode(() => assertUnequip(input as CharacterBundle, 'body'), 'SLOT_REQUIRED');
  expectCode(() => assertUnequip(input as CharacterBundle, 'missing'), 'UNKNOWN_SLOT');
  assert.doesNotThrow(() => assertUnequip(input as CharacterBundle, 'weapon'));
});

test('facing admission follows rig.facing.mode', () => {
  const two = bundle() as Json;
  two.rig.facing.mode = '2dir';
  assert.doesNotThrow(() => assertFacing(two as CharacterBundle, 'e'));
  assert.doesNotThrow(() => assertFacing(two as CharacterBundle, 'w'));
  expectCode(() => assertFacing(two as CharacterBundle, 'n'), 'FACING_NOT_ADMITTED');

  const four = bundle() as Json;
  assert.doesNotThrow(() => assertFacing(four as CharacterBundle, 'n'));
  expectCode(() => assertFacing(four as CharacterBundle, 'ne'), 'FACING_NOT_ADMITTED');

  const eight = bundle() as Json;
  eight.rig.facing.mode = '8dir';
  for (const direction of ['e', 'w', 'n', 's', 'ne', 'nw', 'se', 'sw']) {
    assert.doesNotThrow(() => assertFacing(eight as CharacterBundle, direction as DirectionId));
  }

  const three = bundle() as Json;
  three.rig.facing.mode = '3d';
  assert.doesNotThrow(() => assertFacing(three as CharacterBundle, 'sw'));
  expectCode(() => assertFacing(three as CharacterBundle, 'up' as DirectionId), 'FACING_NOT_ADMITTED');
});

test('route DAG accepts acyclic actionMap and overrides', () => {
  const input = bundle() as Json;
  input.actionMap = { attack: 'slash' };
  const dag = buildRouteDag(input as CharacterBundle);
  assert.deepEqual([...new Set(dag.get('attack') ?? [])], ['slash']);
  assert.deepEqual([...(dag.get('idle') ?? [])].sort(), []);
  assert.doesNotThrow(() => assertRouteAcyclic(input as CharacterBundle));
});

test('route DAG rejects actionMap cycle and override cycle with ROUTE_CYCLE (F8)', () => {
  const mapCycle = bundle() as Json;
  mapCycle.actionMap = { attack: 'slash', slash: 'attack' };
  expectCode(() => assertRouteAcyclic(mapCycle as CharacterBundle), 'ROUTE_CYCLE');

  const overrideCycle = bundle() as Json;
  overrideCycle.parts.blade.actionOverrides = { attack: 'slash' };
  overrideCycle.parts.torso.actionOverrides = { slash: 'attack' };
  expectCode(() => assertRouteAcyclic(overrideCycle as CharacterBundle), 'ROUTE_CYCLE');
});

test('plugin registry validates vocabulary names, plugin ids and bundle clashes', () => {
  const registry = createPluginRegistry(bundle());
  assert.doesNotThrow(() => registry.register({ id: 'combo.plugin', vocabulary: { slots: ['aura'], actions: ['dash'], styles: ['custom_style'] } }));
  assert.equal(registry.has('combo.plugin'), true);
  assert.equal(registry.list().length, 1);

  expectCode(() => registry.register({ id: 'combo.plugin' }), 'PLUGIN_DUPLICATE');
  expectCode(() => registry.register({ id: 'Bad Id' }), 'PLUGIN_VOCAB');
  expectCode(() => registry.register({ id: 'bad.vocab', vocabulary: { actions: ['Not Valid'] } }), 'PLUGIN_VOCAB');
  expectCode(() => registry.register({ id: 'clash.slot', vocabulary: { slots: ['weapon'] } }), 'PLUGIN_VOCAB');
  expectCode(() => registry.register({ id: 'clash.action', vocabulary: { actions: ['idle'] } }), 'PLUGIN_VOCAB');
  expectCode(() => registry.register({ id: 'clash.style', vocabulary: { styles: ['pbr'] } }), 'PLUGIN_VOCAB');
  expectCode(() => registry.register({ id: 'dup.vocab', vocabulary: { actions: ['dash'] } }), 'PLUGIN_VOCAB');

  const mapped = bundle() as Json;
  mapped.actionMap = { mapped: 'idle' };
  const mappedRegistry = createPluginRegistry(mapped as CharacterBundle);
  expectCode(() => mappedRegistry.register({ id: 'clash.map', vocabulary: { actions: ['mapped'] } }), 'PLUGIN_VOCAB');

  const overridden = bundle() as Json;
  overridden.parts.blade.actionOverrides = { special: 'attack' };
  const overrideRegistry = createPluginRegistry(overridden as CharacterBundle);
  expectCode(
    () => overrideRegistry.register({ id: 'clash.override', vocabulary: { actions: ['special'] } }),
    'PLUGIN_VOCAB',
  );
});
