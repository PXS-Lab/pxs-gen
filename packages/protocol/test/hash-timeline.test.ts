import test from 'node:test';
import assert from 'node:assert/strict';

import { SCHEMA_VERSION } from '../src/schema-version.ts';
import type { CharacterBundle } from '../src/types.ts';
import { canonicalHash, canonicalStringify } from '../src/hash.ts';
import { resolveActionTimeline, sampleActionElapsed } from '../src/timeline.ts';

type Json = Record<string, any>;

function bundle(): CharacterBundle {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: 'timeline.hero',
    rig: {
      id: 'humanoid.standard',
      referenceHeight: 1,
      facing: { mode: '4dir', canonicalDirection: 'e' },
      sockets: { root: { pivot: [0, 0, 0] }, hand: { parent: 'root', pivot: [0.2, 0.4, 0] } },
      slots: { body: { socket: 'root', group: 'body', required: true } },
    },
    palette: { id: 'hero', name: 'Hero', slots: { armor: { baseColor: [80, 120, 200, 255] } } },
    parts: {
      torso: { id: 'torso', name: 'Torso', slot: 'body', representations: {} },
    },
    actions: {
      attack: {
        id: 'attack',
        priority: 10,
        loop: false,
        clipId: 'attack',
        events: [
          { id: 'late', atMs: 250, type: 'hit' },
          { id: 'zero', atMs: 0, type: 'start' },
          { id: 'edge', atMs: 200, type: 'end' },
          { id: 'after', atMs: 201, type: 'skip' },
        ],
      },
      looped: {
        id: 'looped',
        priority: 0,
        loop: true,
        maxDurationMs: 300,
        clipId: 'cycle',
        events: [{ id: 'mid', atMs: 100, type: 'tick' }],
      },
    },
    clips: {
      attack: {
        id: 'attack',
        loop: false,
        frames: [{ durationMs: 80, sockets: {} }, { durationMs: 120, sockets: {} }],
        facingClips: {
          w: [{ durationMs: 60, sockets: {} }, { durationMs: 90, sockets: {} }],
        },
      },
      cycle: { id: 'cycle', loop: true, frames: [{ durationMs: 120, sockets: {} }] },
    },
    equipment: { body: 'torso' },
  };
}

test('canonicalStringify sorts keys at every record level and normalizes values', () => {
  assert.equal(
    canonicalStringify({ b: 1, a: [2, undefined, () => 1, NaN], c: { d: -0, e: undefined } }),
    '{"a":[2,null,null,null],"b":1,"c":{"d":0}}',
  );
  assert.equal(canonicalStringify({ 'é': 1, z: 2, a: 3 }), '{"a":3,"z":2,"é":1}');
  assert.equal(canonicalStringify({ z: [{ b: 2, a: 1 }], a: { y: true, x: null } }), '{"a":{"x":null,"y":true},"z":[{"a":1,"b":2}]}');
});

test('canonicalStringify encodes BigInt values as unquoted n-suffixed decimals without collisions', () => {
  assert.equal(canonicalStringify(5n), '5n');
  assert.equal(canonicalStringify({ amount: 5n }), '{"amount":5n}');
  assert.equal(canonicalStringify([5n, -2n]), '[5n,-2n]');
  assert.notEqual(canonicalStringify(5n), canonicalStringify('5'));
  assert.notEqual(canonicalStringify(5n), canonicalStringify(5));
  assert.notEqual(canonicalStringify(5n), canonicalStringify({ $bigint: '5' }));
  assert.notEqual(canonicalHash(5n), canonicalHash('5'));
  assert.notEqual(canonicalHash(5n), canonicalHash(5));
  assert.notEqual(canonicalHash(5n), canonicalHash({ $bigint: '5' }));
  assert.equal(canonicalStringify(5n), canonicalStringify(5n));
  assert.equal(canonicalHash(5n), canonicalHash(5n));
  // Existing JSON-shaped string/number/object behavior is unchanged.
  assert.equal(canonicalStringify('5'), '"5"');
  assert.equal(canonicalStringify(5), '5');
  assert.equal(canonicalStringify({ $bigint: '5' }), '{"$bigint":"5"}');
});

test('canonicalHash matches pinned known vectors', () => {
  assert.equal(canonicalHash('hello'), 'df47ee8bcc9094f0');
  assert.equal(canonicalHash({ b: 1, a: [2, undefined, () => 1, NaN], c: { d: -0, e: undefined } }), '6c2021952e03f9c8');
  assert.equal(canonicalHash({ z: [{ b: 2, a: 1 }], a: { y: true, x: null } }), '83f7ebcca58bacf6');
  assert.equal(canonicalHash({ 'é': 1, z: 2, a: 3 }), '1c03b231a3e044f6');
  assert.equal(canonicalHash(5n), '61e10b1ab755a081');
});

test('canonicalHash is equal under key reordering at every record level', () => {
  const left = { id: 'x', rig: { facing: { mode: '4dir' }, slots: { body: { group: 'body' } } }, clips: { a: { frames: [{ durationMs: 1, sockets: { hand: { pose: 'a' } } }] } } };
  const right = { clips: { a: { frames: [{ sockets: { hand: { pose: 'a' } }, durationMs: 1 }] } }, rig: { slots: { body: { group: 'body' } }, facing: { mode: '4dir' } }, id: 'x' };
  assert.equal(canonicalHash(left), canonicalHash(right));
  assert.notEqual(canonicalHash(left), canonicalHash({ ...left, id: 'y' }));
});

test('resolveActionTimeline defaults durationMs to the facing-aware clip duration', () => {
  const front = resolveActionTimeline(bundle(), 'attack');
  assert.equal(front.clipDurationMs, 200);
  assert.equal(front.durationMs, 200);
  assert.equal(front.endMs, 200);
  assert.equal(front.facing, null);

  const west = resolveActionTimeline(bundle(), 'attack', 'w');
  assert.equal(west.clipDurationMs, 150);
  assert.equal(west.durationMs, 150);
  assert.equal(west.endMs, 150);
  assert.equal(west.facing, 'w');
});

test('resolveActionTimeline uses action.durationMs when present', () => {
  const input = bundle() as Json;
  input.actions.attack.durationMs = 500;
  const timeline = resolveActionTimeline(input as CharacterBundle, 'attack');
  assert.equal(timeline.clipDurationMs, 200);
  assert.equal(timeline.durationMs, 500);
  assert.equal(timeline.endMs, 500);
});

test('resolveActionTimeline sets endMs for loop with maxDurationMs and Infinity without', () => {
  const looped = resolveActionTimeline(bundle(), 'looped');
  assert.equal(looped.loop, true);
  assert.equal(looped.endMs, 300);

  const input = bundle() as Json;
  delete input.actions.looped.maxDurationMs;
  const unlimited = resolveActionTimeline(input as CharacterBundle, 'looped');
  assert.equal(unlimited.endMs, Infinity);
});

test('resolveActionTimeline excludes events beyond a bounded loop endMs', () => {
  const input = bundle() as Json;
  input.actions.bounded = {
    id: 'bounded',
    priority: 5,
    loop: true,
    clipId: 'cycle',
    durationMs: 1000,
    maxDurationMs: 150,
    events: [
      { id: 'inside', atMs: 100, type: 'inside' },
      { id: 'edge', atMs: 150, type: 'edge' },
      { id: 'beyond', atMs: 200, type: 'beyond' },
    ],
  };
  const timeline = resolveActionTimeline(input as CharacterBundle, 'bounded');
  assert.equal(timeline.durationMs, 1000);
  assert.equal(timeline.endMs, 150);
  assert.deepEqual(timeline.events.map((event) => event.eventId), ['inside', 'edge']);
});

test('resolveActionTimeline filters events to 0 <= atMs <= durationMs and orders by (atMs, index)', () => {
  const timeline = resolveActionTimeline(bundle(), 'attack');
  assert.deepEqual(
    timeline.events.map((event) => [event.eventId, event.atMs, event.index]),
    [['zero', 0, 1], ['edge', 200, 2]],
  );
  // Facing-aware shorter duration excludes the atMs=200 event too.
  const west = resolveActionTimeline(bundle(), 'attack', 'w');
  assert.deepEqual(west.events.map((event) => event.eventId), ['zero']);

  const input = bundle() as Json;
  input.actions.attack.events = [
    { id: 'second_b', atMs: 50, type: 'x' },
    { id: 'first', atMs: 50, type: 'x' },
    { id: 'early', atMs: -1, type: 'x' },
  ];
  const ordered = resolveActionTimeline(input as CharacterBundle, 'attack');
  assert.deepEqual(ordered.events.map((event) => [event.eventId, event.index]), [['second_b', 0], ['first', 1]]);
});

test('sampleActionElapsed wraps for loop and clamps otherwise', () => {
  const oneShot = resolveActionTimeline(bundle(), 'attack');
  assert.equal(sampleActionElapsed(oneShot, 50), 50);
  assert.equal(sampleActionElapsed(oneShot, 200), 200);
  assert.equal(sampleActionElapsed(oneShot, 999), 200);

  const looped = resolveActionTimeline(bundle(), 'looped');
  assert.equal(sampleActionElapsed(looped, 250), 10);
  assert.equal(sampleActionElapsed(looped, 360), 0);
});
