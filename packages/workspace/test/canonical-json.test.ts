import assert from 'node:assert/strict';
import test from 'node:test';

import * as workspace from '@pxs-gen/workspace';

function canonicalStringify(value: unknown): string {
  const fn: unknown = Reflect.get(workspace, 'canonicalStringify');
  assert.equal(typeof fn, 'function', 'missing @pxs-gen/workspace export: canonicalStringify');
  return (fn as (value: unknown) => string)(value);
}

test('canonicalStringify sorts object keys recursively and preserves array order', () => {
  const value = { z: 1, a: { d: 4, b: [3, { y: 2, x: 1 }] }, m: null };
  assert.equal(
    canonicalStringify(value),
    '{"a":{"b":[3,{"x":1,"y":2}],"d":4},"m":null,"z":1}',
  );
});

test('canonicalStringify omits undefined object entries and encodes undefined array items as null', () => {
  assert.equal(canonicalStringify({ b: undefined, a: 1, c: [undefined, 2] }), '{"a":1,"c":[null,2]}');
  assert.equal(canonicalStringify(undefined), 'null');
});

test('canonicalStringify encodes bigint values with an n suffix', () => {
  assert.equal(
    canonicalStringify({ big: 123456789012345678901234567890n, negative: -5n }),
    '{"big":123456789012345678901234567890n,"negative":-5n}',
  );
});

test('canonicalStringify is deterministic regardless of key insertion order', () => {
  const first = { z: [1, 2], a: { y: true, b: 'text' }, n: 3 };
  const second = { n: 3, a: { b: 'text', y: true }, z: [1, 2] };
  assert.equal(canonicalStringify(first), canonicalStringify(second));
  assert.equal(canonicalStringify(first), '{"a":{"b":"text","y":true},"n":3,"z":[1,2]}');
});
