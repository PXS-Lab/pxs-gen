import test from 'node:test';
import assert from 'node:assert/strict';

import type { V2Frame } from '@pxs-gen/pixel';
import { drawFrameComposite } from '../src/index.ts';
import type { PixelDrawingContext } from '../src/index.ts';

const SIZE = 64;
const BYTE_LENGTH = SIZE * SIZE * 4;

function makeFrame(edit: (rgba: Uint8ClampedArray) => void = () => {}): V2Frame {
  const rgba = new Uint8ClampedArray(BYTE_LENGTH);
  edit(rgba);
  return {
    actionId: 'idle',
    frameIndex: 0,
    width: 64,
    height: 64,
    durationMs: 100,
    requestedPose: 'default',
    resolvedPose: 'default',
    rgba,
  };
}

function setPixel(
  rgba: Uint8ClampedArray,
  index: number,
  red: number,
  green: number,
  blue: number,
  alpha: number,
): void {
  const offset = index * 4;
  rgba[offset] = red;
  rgba[offset + 1] = green;
  rgba[offset + 2] = blue;
  rgba[offset + 3] = alpha;
}

function setPixelAt(
  rgba: Uint8ClampedArray,
  x: number,
  y: number,
  red: number,
  green: number,
  blue: number,
  alpha: number,
): void {
  setPixel(rgba, y * SIZE + x, red, green, blue, alpha);
}

interface DrawOperation {
  kind: 'createImageData' | 'putImageData' | 'clearRect';
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  data?: Uint8ClampedArray;
}

class OracleContext implements PixelDrawingContext {
  readonly operations: DrawOperation[] = [];
  surface = new Uint8ClampedArray(BYTE_LENGTH);
  putCount = 0;
  clearCount = 0;

  get globalAlpha(): number {
    throw new Error('globalAlpha must not be read');
  }

  set globalAlpha(_value: number) {
    throw new Error('globalAlpha must not be written');
  }

  get globalCompositeOperation(): string {
    throw new Error('globalCompositeOperation must not be read');
  }

  set globalCompositeOperation(_value: string) {
    throw new Error('globalCompositeOperation must not be written');
  }

  createImageData(width: number, height: number): { data: Uint8ClampedArray } {
    this.operations.push({ kind: 'createImageData', width, height });
    return { data: new Uint8ClampedArray(width * height * 4) };
  }

  putImageData(imageData: unknown, x: number, y: number): void {
    const image = imageData as { data: Uint8ClampedArray };
    const data = Uint8ClampedArray.from(image.data);
    this.operations.push({ kind: 'putImageData', x, y, data });
    this.putCount += 1;
    for (let row = 0; row < SIZE; row += 1) {
      for (let column = 0; column < SIZE; column += 1) {
        const dstX = column + x;
        const dstY = row + y;
        if (dstX < 0 || dstY < 0 || dstX >= SIZE || dstY >= SIZE) continue;
        const sourceOffset = (row * SIZE + column) * 4;
        const destinationOffset = (dstY * SIZE + dstX) * 4;
        this.surface[destinationOffset] = data[sourceOffset]!;
        this.surface[destinationOffset + 1] = data[sourceOffset + 1]!;
        this.surface[destinationOffset + 2] = data[sourceOffset + 2]!;
        this.surface[destinationOffset + 3] = data[sourceOffset + 3]!;
      }
    }
  }

  clearRect(x: number, y: number, width: number, height: number): void {
    this.operations.push({ kind: 'clearRect', x, y, width, height });
    this.clearCount += 1;
    for (let row = Math.max(0, y); row < Math.min(SIZE, y + height); row += 1) {
      for (let column = Math.max(0, x); column < Math.min(SIZE, x + width); column += 1) {
        const offset = (row * SIZE + column) * 4;
        this.surface[offset] = 0;
        this.surface[offset + 1] = 0;
        this.surface[offset + 2] = 0;
        this.surface[offset + 3] = 0;
      }
    }
  }
}

test('drawFrameComposite applies the full 64x64 four-case RGBA oracle after clearing with one putImageData', () => {
  const base = makeFrame((rgba) => {
    for (let index = 0; index < SIZE * SIZE; index += 1) {
      const kind = index % 4;
      if (kind === 0) setPixel(rgba, index, 10, 20, 30, 255);
      if (kind === 2) setPixel(rgba, index, 70, 80, 90, 255);
    }
  });
  const current = makeFrame((rgba) => {
    for (let index = 0; index < SIZE * SIZE; index += 1) {
      const kind = index % 4;
      if (kind === 1) setPixel(rgba, index, 40, 50, 60, 255);
      if (kind === 2) setPixel(rgba, index, 100, 110, 120, 255);
    }
  });
  const expected = new Uint8ClampedArray(BYTE_LENGTH);
  for (let index = 0; index < SIZE * SIZE; index += 1) {
    const kind = index % 4;
    if (kind === 0) setPixel(expected, index, 10, 20, 30, 128);
    if (kind === 1) setPixel(expected, index, 40, 50, 60, 255);
    if (kind === 2) setPixel(expected, index, 100, 110, 120, 255);
  }

  const baseBefore = Uint8ClampedArray.from(base.rgba);
  const currentBefore = Uint8ClampedArray.from(current.rgba);
  const ctx = new OracleContext();

  drawFrameComposite(ctx, { baseFrame: base, currentFrame: current });

  assert.deepEqual(ctx.surface, expected);
  assert.equal(ctx.putCount, 1);
  assert.equal(ctx.clearCount, 1);
  assert.equal(ctx.operations.length, 3);
  assert.deepEqual(ctx.operations[0], { kind: 'clearRect', x: 0, y: 0, width: 64, height: 64 });
  assert.deepEqual(ctx.operations[1], { kind: 'createImageData', width: 64, height: 64 });
  assert.equal(ctx.operations[2]!.kind, 'putImageData');
  assert.equal(ctx.operations[2]!.x, 0);
  assert.equal(ctx.operations[2]!.y, 0);
  assert.deepEqual(ctx.operations[2]!.data, expected);
  assert.deepEqual(base.rgba, baseBefore);
  assert.deepEqual(current.rgba, currentBefore);

  const alphas = new Set<number>();
  for (let offset = 3; offset < BYTE_LENGTH; offset += 4) alphas.add(ctx.surface[offset]!);
  assert.deepEqual([...alphas].sort((left, right) => left - right), [0, 128, 255]);
});

test('drawFrameComposite repeated calls equal a fresh composite with no previous-frame ghost pixels', () => {
  const firstBase = makeFrame((rgba) => {
    setPixel(rgba, 3, 9, 18, 27, 255);
  });
  const firstCurrent = makeFrame((rgba) => {
    setPixel(rgba, 10, 200, 210, 220, 255);
  });
  const secondBase = makeFrame((rgba) => {
    setPixel(rgba, 20, 5, 15, 25, 255);
  });
  const secondCurrent = makeFrame((rgba) => {
    setPixel(rgba, 30, 120, 130, 140, 255);
  });

  const ctx = new OracleContext();
  drawFrameComposite(ctx, { baseFrame: firstBase, currentFrame: firstCurrent });
  assert.deepEqual(
    Array.from(ctx.surface.slice(10 * 4, 10 * 4 + 4)),
    [200, 210, 220, 255],
  );
  assert.deepEqual(
    Array.from(ctx.surface.slice(3 * 4, 3 * 4 + 4)),
    [9, 18, 27, 128],
  );

  drawFrameComposite(ctx, { baseFrame: secondBase, currentFrame: secondCurrent });

  const fresh = new OracleContext();
  drawFrameComposite(fresh, { baseFrame: secondBase, currentFrame: secondCurrent });
  assert.deepEqual(ctx.surface, fresh.surface);
  assert.deepEqual(ctx.surface, (() => {
    const expected = new Uint8ClampedArray(BYTE_LENGTH);
    setPixel(expected, 20, 5, 15, 25, 128);
    setPixel(expected, 30, 120, 130, 140, 255);
    return expected;
  })());
  assert.deepEqual(Array.from(ctx.surface.slice(10 * 4, 10 * 4 + 4)), [0, 0, 0, 0]);
  assert.deepEqual(Array.from(ctx.surface.slice(3 * 4, 3 * 4 + 4)), [0, 0, 0, 0]);
  assert.equal(ctx.putCount, 2);
  assert.equal(ctx.clearCount, 2);
  assert.equal(ctx.operations.length, 6);
  for (let call = 0; call < 2; call += 1) {
    const offset = call * 3;
    assert.equal(ctx.operations[offset]!.kind, 'clearRect');
    assert.equal(ctx.operations[offset + 1]!.kind, 'createImageData');
    assert.equal(ctx.operations[offset + 2]!.kind, 'putImageData');
    assert.equal(ctx.operations[offset + 2]!.x, 0);
    assert.equal(ctx.operations[offset + 2]!.y, 0);
  }
});

test('drawFrameComposite leaves transparent pixels transparent black and covers opaque base with opaque current', () => {
  const base = makeFrame((rgba) => {
    setPixelAt(rgba, 0, 0, 11, 22, 33, 255);
    setPixelAt(rgba, 1, 0, 44, 55, 66, 255);
  });
  const current = makeFrame((rgba) => {
    setPixelAt(rgba, 2, 0, 77, 88, 99, 255);
  });
  const ctx = new OracleContext();

  drawFrameComposite(ctx, { baseFrame: base, currentFrame: current });

  assert.deepEqual(Array.from(ctx.surface.slice(0, 4)), [11, 22, 33, 128]);
  assert.deepEqual(Array.from(ctx.surface.slice(4, 8)), [44, 55, 66, 128]);
  assert.deepEqual(Array.from(ctx.surface.slice(8, 12)), [77, 88, 99, 255]);
  assert.deepEqual(Array.from(ctx.surface.slice(12, 16)), [0, 0, 0, 0]);
});
