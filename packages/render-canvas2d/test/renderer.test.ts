import test from 'node:test';
import assert from 'node:assert/strict';

import type { PixelFrame } from '@pxs-gen/pixel';
import { drawFrame } from '../src/renderer.ts';
import type { PixelDrawingContext } from '../src/renderer.ts';

interface Operation {
  kind: 'createImageData' | 'putImageData' | 'clearRect';
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  data?: number[];
}

class RecordingContext implements PixelDrawingContext {
  readonly operations: Operation[] = [];
  scribble = false;

  createImageData(width: number, height: number): { data: Uint8ClampedArray } {
    this.operations.push({ kind: 'createImageData', width, height });
    return { data: new Uint8ClampedArray(width * height * 4) };
  }

  putImageData(imageData: unknown, x: number, y: number): void {
    const image = imageData as { data: Uint8ClampedArray };
    this.operations.push({ kind: 'putImageData', x, y, data: Array.from(image.data) });
    if (this.scribble) image.data.fill(255);
  }

  clearRect(x: number, y: number, width: number, height: number): void {
    this.operations.push({ kind: 'clearRect', x, y, width, height });
  }
}

function makeFrame(overrides: Partial<PixelFrame> = {}): PixelFrame {
  const width = overrides.width ?? 2;
  const height = overrides.height ?? 2;
  const rgba = new Uint8ClampedArray([
    1, 2, 3, 4,
    5, 6, 7, 8,
    9, 10, 11, 12,
    13, 14, 15, 16,
  ]);
  return {
    actionId: 'idle',
    frameIndex: 0,
    width,
    height,
    durationMs: 100,
    rgba,
    state: { actionId: 'idle', frameIndex: 0, elapsedMsInFrame: 0, sockets: {} },
    ...overrides,
  };
}

test('F12 drawFrame issues one createImageData and one putImageData with the frame bytes', () => {
  const ctx = new RecordingContext();
  const frame = makeFrame();

  drawFrame(ctx, frame);

  assert.equal(ctx.operations.length, 2);
  assert.deepEqual(ctx.operations[0], { kind: 'createImageData', width: 2, height: 2 });
  assert.deepEqual(ctx.operations[1], {
    kind: 'putImageData',
    x: 0,
    y: 0,
    data: Array.from(frame.rgba),
  });
});

test('F12 equal frames produce equal draw operations', () => {
  const first = new RecordingContext();
  const second = new RecordingContext();
  const frame = makeFrame();

  drawFrame(first, frame);
  drawFrame(second, makeFrame());

  assert.deepEqual(second.operations, first.operations);
});

test('F12 a scribbling context leaves the source frame bytes unchanged', () => {
  const ctx = new RecordingContext();
  ctx.scribble = true;
  const frame = makeFrame();
  const before = Uint8ClampedArray.from(frame.rgba);

  drawFrame(ctx, frame);

  assert.deepEqual(Array.from(frame.rgba), Array.from(before));
  assert.deepEqual(ctx.operations[1].data, Array.from(before));
});

test('drawFrame retains no state between draws at different positions', () => {
  const ctx = new RecordingContext();
  const first = makeFrame();
  const second = makeFrame({ width: 1, height: 1, rgba: new Uint8ClampedArray([99, 98, 97, 96]) });

  drawFrame(ctx, first);
  drawFrame(ctx, second, { x: 5, y: 7 });

  assert.deepEqual(ctx.operations, [
    { kind: 'createImageData', width: 2, height: 2 },
    { kind: 'putImageData', x: 0, y: 0, data: Array.from(first.rgba) },
    { kind: 'createImageData', width: 1, height: 1 },
    { kind: 'putImageData', x: 5, y: 7, data: [99, 98, 97, 96] },
  ]);
  assert.equal(ctx.operations.some((operation) => operation.kind === 'clearRect'), false);
});
