import assert from 'node:assert/strict';
import test from 'node:test';

import { decodeGridFromPng, decodePng, encodePng, WorkspaceError } from '../src/index.ts';

test('PNG encode and decode round-trip RGBA pixels', () => {
  const rgba = new Uint8Array([
    255, 0, 0, 255, 0, 255, 0, 255,
    0, 0, 255, 255, 0, 0, 0, 0,
  ]);
  const bytes = encodePng(2, 2, rgba);
  const decoded = decodePng(bytes);
  assert.equal(decoded.width, 2);
  assert.equal(decoded.height, 2);
  assert.deepEqual([...decoded.rgba], [...rgba]);

  const grid = decodeGridFromPng(bytes, {
    symbols: { A: [255, 0, 0, 255], B: [0, 255, 0, 255], C: [0, 0, 255, 255] },
  });
  assert.deepEqual(grid.grid, ['AB', 'C.']);
});

test('decodePng rejects invalid bytes with PNG_INVALID', () => {
  assert.throws(
    () => decodePng(new Uint8Array([1, 2, 3])),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PNG_INVALID',
  );
});
