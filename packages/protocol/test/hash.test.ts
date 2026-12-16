import test from 'node:test';
import assert from 'node:assert/strict';

import { canonicalHash, canonicalStringify } from '../src/hash.ts';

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
