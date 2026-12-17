import assert from 'node:assert/strict';
import test from 'node:test';

import { WorkspaceError, encodeGif } from '../src/index.ts';

// Copied snapshot of scripts/render-v2-showcase.ts legacy encodeGif output for
// the 4x4, 3-frame synthetic input below with delays [300, 180, 300] ms.
const LEGACY_SNAPSHOT_HEX =
  '47494638396104000400a20000ff000000ff000000ffffff00000000ff00ff00000000000021ff0b4e45545343415045322e30030100000021f904041e0000002c00000000040004000003080821a34c6ec090000021f90404120000002c00000000040004000003095801325420340294480021f904041e0000002c000000000400040000030908102132839052d64b003b';

const COLORS = {
  red: [255, 0, 0, 255],
  green: [0, 255, 0, 255],
  blue: [0, 0, 255, 255],
  yellow: [255, 255, 0, 255],
  black: [0, 0, 0, 255],
  magenta: [255, 0, 255, 255],
} as const;

const SNAPSHOT_PATTERNS = [
  ['red', 'green', 'blue', 'yellow', 'red', 'green', 'blue', 'yellow', 'black', 'red', 'green', 'blue', 'yellow', 'black', 'red', 'green'],
  ['magenta', 'green', 'red', 'blue', 'yellow', 'black', 'magenta', 'red', 'green', 'blue', 'yellow', 'black', 'red', 'magenta', 'green', 'blue'],
  ['red', 'red', 'green', 'green', 'blue', 'blue', 'yellow', 'yellow', 'black', 'black', 'magenta', 'magenta', 'red', 'green', 'blue', 'yellow'],
] as const;

type Pixel = readonly [number, number, number, number];

function rgbaFrame(width: number, height: number, pixels: readonly Pixel[]): Uint8ClampedArray {
  assert.equal(pixels.length, width * height);
  const rgba = new Uint8ClampedArray(width * height * 4);
  pixels.forEach((pixel, index) => rgba.set(pixel, index * 4));
  return rgba;
}

function lzwDecode(data: readonly number[], minCodeSize: number, pixelCount: number): number[] {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let bitPos = 0;
  const readCode = (): number => {
    let value = 0;
    for (let bit = 0; bit < codeSize; bit += 1) {
      const byte = data[bitPos >> 3] ?? 0;
      value |= ((byte >> (bitPos & 7)) & 1) << bit;
      bitPos += 1;
    }
    return value;
  };
  const resetDict = (): Array<Uint8Array | undefined> => {
    const dict: Array<Uint8Array | undefined> = [];
    for (let index = 0; index < clearCode; index += 1) dict[index] = Uint8Array.of(index);
    dict.length = clearCode + 2;
    return dict;
  };
  let dict = resetDict();
  let nextCode = clearCode + 2;
  let previous: Uint8Array | null = null;
  const indices: number[] = [];
  const concat = (left: Uint8Array, right: number): Uint8Array => {
    const merged = new Uint8Array(left.length + 1);
    merged.set(left);
    merged[left.length] = right;
    return merged;
  };
  while (true) {
    const code = readCode();
    if (code === clearCode) {
      dict = resetDict();
      nextCode = clearCode + 2;
      codeSize = minCodeSize + 1;
      previous = null;
      continue;
    }
    if (code === eoiCode) break;
    let entry: Uint8Array;
    if (code < nextCode) {
      const stored = dict[code];
      if (!stored) throw new Error(`missing LZW entry ${code}`);
      entry = stored;
    } else if (code === nextCode && previous) {
      entry = concat(previous, previous[0]!);
    } else {
      throw new Error(`invalid LZW code ${code}`);
    }
    for (const value of entry) indices.push(value);
    if (previous && nextCode < 4096) {
      dict[nextCode] = concat(previous, entry[0]!);
      nextCode += 1;
      if (nextCode === (1 << codeSize) && codeSize < 12) codeSize += 1;
    }
    previous = entry;
  }
  assert.equal(indices.length, pixelCount, 'decoded GIF frame covers the canvas');
  return indices;
}

interface ParsedGif {
  width: number;
  height: number;
  palette: number[];
  loopBlockCount: number;
  loopCount: number | null;
  frames: { packed: number; delayCs: number; indices: number[] }[];
}

function parseGif(bytes: Uint8Array): ParsedGif {
  assert.equal(String.fromCharCode(...bytes.subarray(0, 6)), 'GIF89a');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint16(6, true);
  const height = view.getUint16(8, true);
  const packed = bytes[10]!;
  assert.equal(packed & 0x80, 0x80, 'GIF has a global color table');
  const tableCount = 1 << ((packed & 0x07) + 1);
  let offset = 13;
  const palette: number[] = [];
  for (let index = 0; index < tableCount; index += 1) {
    const at = offset + index * 3;
    palette.push((bytes[at]! << 16) | (bytes[at + 1]! << 8) | bytes[at + 2]!);
  }
  offset += tableCount * 3;
  const skipSubBlocks = (): void => {
    while (bytes[offset] !== 0) offset += bytes[offset]! + 1;
    offset += 1;
  };
  let loopBlockCount = 0;
  let loopCount: number | null = null;
  let pendingPacked: number | null = null;
  let pendingDelay = 0;
  const frames: ParsedGif['frames'] = [];
  while (offset < bytes.length) {
    const marker = bytes[offset++]!;
    if (marker === 0x3b) break;
    if (marker === 0x21) {
      const label = bytes[offset++]!;
      if (label === 0xf9) {
        assert.equal(bytes[offset], 4);
        pendingPacked = bytes[offset + 1]!;
        pendingDelay = view.getUint16(offset + 2, true);
        offset += 6;
      } else if (label === 0xff) {
        const blockSize = bytes[offset++]!;
        const name = String.fromCharCode(...bytes.subarray(offset, offset + blockSize));
        offset += blockSize;
        if (name === 'NETSCAPE2.0') {
          loopBlockCount += 1;
          assert.equal(bytes[offset], 3);
          assert.equal(bytes[offset + 1], 1);
          loopCount = view.getUint16(offset + 2, true);
          skipSubBlocks();
        } else {
          skipSubBlocks();
        }
      } else {
        skipSubBlocks();
      }
      continue;
    }
    assert.equal(marker, 0x2c, `unexpected GIF block 0x${marker.toString(16)}`);
    offset += 4;
    const frameWidth = view.getUint16(offset, true);
    const frameHeight = view.getUint16(offset + 2, true);
    offset += 4;
    assert.equal(frameWidth, width);
    assert.equal(frameHeight, height);
    const imagePacked = bytes[offset++]!;
    assert.equal(imagePacked & 0x80, 0, 'frame uses the global color table');
    const minCodeSize = bytes[offset++]!;
    const data: number[] = [];
    while (bytes[offset] !== 0) {
      const length = bytes[offset++]!;
      for (let index = 0; index < length; index += 1) data.push(bytes[offset + index]!);
      offset += length;
    }
    offset += 1;
    assert.notEqual(pendingPacked, null, 'every frame has a graphic control extension');
    frames.push({
      packed: pendingPacked!,
      delayCs: pendingDelay,
      indices: lzwDecode(data, minCodeSize, width * height),
    });
    pendingPacked = null;
    pendingDelay = 0;
  }
  return { width, height, palette, loopBlockCount, loopCount, frames };
}

test('default options reproduce the legacy encoder snapshot byte for byte', () => {
  const frames = SNAPSHOT_PATTERNS.map((pattern) =>
    rgbaFrame(4, 4, pattern.map((name) => COLORS[name])));
  const delays = [300, 180, 300] as const;
  const bytes = encodeGif(
    frames.map((rgba, index) => ({ rgba, delayMs: delays[index]! })),
    4,
    4,
  );
  assert.deepEqual(bytes, Uint8Array.from(Buffer.from(LEGACY_SNAPSHOT_HEX, 'hex')));
  const parsed = parseGif(bytes);
  assert.equal(parsed.width, 4);
  assert.equal(parsed.height, 4);
  assert.equal(parsed.loopBlockCount, 1);
  assert.equal(parsed.loopCount, 0);
  assert.deepEqual(parsed.frames.map((frame) => frame.delayCs), [30, 18, 30]);
  assert.deepEqual(parsed.frames.map((frame) => frame.packed), [0x04, 0x04, 0x04]);
});

test("loop: 'once' writes loop count 1", () => {
  const bytes = encodeGif([{ rgba: rgbaFrame(1, 1, [COLORS.red]), delayMs: 100 }], 1, 1, { loop: 'once' });
  const parsed = parseGif(bytes);
  assert.equal(parsed.loopBlockCount, 1);
  assert.equal(parsed.loopCount, 1);
  assert.equal(parsed.frames[0]!.packed, 0x04);
});

test('transparent: true writes packed byte 0x09 and decodes transparent pixels to index 0', () => {
  const rgba = rgbaFrame(2, 2, [
    COLORS.red,
    [9, 8, 7, 0],
    COLORS.green,
    [1, 2, 3, 0],
  ]);
  const bytes = encodeGif([{ rgba, delayMs: 100 }], 2, 2, { transparent: true });
  const parsed = parseGif(bytes);
  assert.equal(parsed.frames[0]!.packed, 0x09);
  assert.equal(parsed.frames[0]!.packed & 0x01, 0x01, 'transparent flag is set');
  assert.equal((parsed.frames[0]!.packed >> 2) & 0x07, 2, 'disposal is restore to background');
  assert.deepEqual(parsed.frames[0]!.indices, [1, 0, 2, 0]);
  assert.equal(parsed.palette[0], 0x000000);
  assert.equal(parsed.palette[1], 0xff0000);
  assert.equal(parsed.palette[2], 0x00ff00);
  assert.equal(parsed.palette.includes(0x090807), false);
  assert.equal(parsed.palette.includes(0x010203), false);
});

test('more than 256 opaque colors throws GIF_PALETTE_EXCEEDED', () => {
  const pixels: Pixel[] = [];
  for (let index = 0; index < 17 * 17; index += 1) {
    const color = Math.min(index, 256);
    pixels.push([color & 0xff, (color >> 8) & 0xff, 0xff, 255]);
  }
  const frame = rgbaFrame(17, 17, pixels);
  assert.throws(
    () => encodeGif([{ rgba: frame, delayMs: 100 }], 17, 17),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'GIF_PALETTE_EXCEEDED',
  );

  const boundary: Pixel[] = [];
  for (let index = 0; index < 256; index += 1) {
    boundary.push([index, (index * 7) % 256, 255 - index, 255]);
  }
  const boundaryFrame = rgbaFrame(16, 16, boundary);
  assert.ok(encodeGif([{ rgba: boundaryFrame, delayMs: 100 }], 16, 16).length > 0);
  assert.throws(
    () => encodeGif([{ rgba: boundaryFrame, delayMs: 100 }], 16, 16, { transparent: true }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'GIF_PALETTE_EXCEEDED',
  );
});

test('delayMs 4 yields the 1 cs minimum delay', () => {
  const bytes = encodeGif([{ rgba: rgbaFrame(1, 1, [COLORS.red]), delayMs: 4 }], 1, 1);
  const parsed = parseGif(bytes);
  assert.equal(parsed.frames[0]!.delayCs, 1);
});

test('transparent frames use disposal 2 so old-position pixels clear between frames', () => {
  const first = rgbaFrame(2, 1, [COLORS.red, [9, 8, 7, 0]]);
  const second = rgbaFrame(2, 1, [[1, 2, 3, 0], COLORS.red]);
  const parsed = parseGif(encodeGif(
    [{ rgba: first, delayMs: 100 }, { rgba: second, delayMs: 100 }],
    2,
    1,
    { transparent: true },
  ));
  assert.deepEqual(parsed.frames.map((frame) => frame.packed), [0x09, 0x09]);
  assert.deepEqual(parsed.frames[0]!.indices, [1, 0]);
  assert.deepEqual(parsed.frames[1]!.indices, [0, 1]);
  let canvas: Array<number | null> = [null, null];
  const snapshots: Array<Array<number | null>> = [];
  for (const frame of parsed.frames) {
    frame.indices.forEach((index, pixel) => {
      canvas[pixel] = index === 0 ? null : parsed.palette[index]!;
    });
    snapshots.push([...canvas]);
    if (((frame.packed >> 2) & 0x07) === 2) canvas = canvas.map(() => null);
  }
  assert.deepEqual(snapshots, [[0xff0000, null], [null, 0xff0000]]);
});

test('default options ignore alpha-0 pixels in the palette and map them to index 0', () => {
  const pixels: Pixel[] = [];
  for (let index = 0; index < 256; index += 1) {
    pixels.push([index, (index * 7) % 256, 255 - index, 255]);
  }
  for (let index = 0; index < 16; index += 1) pixels.push([12, 34, 56, 0]);
  const frame = rgbaFrame(17, 16, pixels);
  const parsed = parseGif(encodeGif([{ rgba: frame, delayMs: 100 }], 17, 16));
  assert.equal(parsed.palette.length, 256);
  assert.equal(parsed.palette.includes(0x0c2238), false);
  assert.equal(parsed.palette[0], 0x0000ff);
  assert.deepEqual(parsed.frames[0]!.indices.slice(256), new Array(16).fill(0));
});
