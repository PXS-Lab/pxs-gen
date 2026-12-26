import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bytesToBase64,
  encodeTransparentGif,
  gifBytesToDataUrl,
  renderAnimatedGifBytes,
} from '../src/ui/gif-export.ts';
import type { CanvasLike } from '../src/ui/player.ts';

interface DecodedGifFrame {
  delayCs: number;
  packed: number;
  transparentIndex: number;
  width: number;
  height: number;
  indices: Uint8Array;
}

interface DecodedGif {
  header: string;
  width: number;
  height: number;
  gct: Array<[number, number, number]>;
  loopCount: number | null;
  frames: DecodedGifFrame[];
  trailer: number;
}

function lzwDecode(data: Uint8Array, minCodeSize: number, pixelCount: number): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  const dict: number[][] = [];
  const reset = () => {
    dict.length = 0;
    for (let i = 0; i < clearCode; i++) dict[i] = [i];
    dict[clearCode] = [];
    dict[eoiCode] = [];
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
  };
  reset();

  let bitPos = 0;
  const readCode = (): number => {
    let val = 0;
    for (let i = 0; i < codeSize; i++) {
      const byteIdx = bitPos >> 3;
      const bitIdx = bitPos & 7;
      if (byteIdx < data.length) {
        val |= ((data[byteIdx]! >> bitIdx) & 1) << i;
      }
      bitPos++;
    }
    return val;
  };

  const out: number[] = [];
  let prev: number[] | null = null;
  while (out.length < pixelCount) {
    const code = readCode();
    if (code === clearCode) {
      reset();
      prev = null;
      continue;
    }
    if (code === eoiCode) break;
    let entry: number[];
    if (code < dict.length && dict[code] !== undefined) {
      entry = dict[code]!;
    } else if (code === nextCode && prev) {
      entry = [...prev, prev[0]!];
    } else {
      throw new Error(`Invalid LZW code ${code} (nextCode=${nextCode}, codeSize=${codeSize}, out=${out.length})`);
    }
    for (const v of entry) out.push(v);
    if (prev && nextCode < 4096) {
      dict[nextCode++] = [...prev, entry[0]!];
      if (nextCode === (1 << codeSize) && codeSize < 12) codeSize++;
    }
    prev = entry;
  }
  return new Uint8Array(out.slice(0, pixelCount));
}

function parseGif(bytes: Uint8Array): DecodedGif {
  const header = String.fromCharCode(...bytes.subarray(0, 6));
  const width = bytes[6]! | (bytes[7]! << 8);
  const height = bytes[8]! | (bytes[9]! << 8);
  const packed = bytes[10]!;
  const hasGct = (packed & 0x80) !== 0;
  const gctCount = hasGct ? 1 << ((packed & 0x07) + 1) : 0;
  let pos = 13;
  const gct: Array<[number, number, number]> = [];
  for (let i = 0; i < gctCount; i++) {
    gct.push([bytes[pos++]!, bytes[pos++]!, bytes[pos++]!]);
  }
  let loopCount: number | null = null;
  const frames: DecodedGifFrame[] = [];
  let lastGce = { packed: 0, delayCs: 0, transparentIndex: 0 };

  while (pos < bytes.length) {
    const intro = bytes[pos++]!;
    if (intro === 0x3b) {
      return { header, width, height, gct, loopCount, frames, trailer: 0x3b };
    }
    if (intro === 0x21) {
      const label = bytes[pos++]!;
      if (label === 0xf9) {
        const size = bytes[pos++]!;
        assert.equal(size, 4);
        const gcePacked = bytes[pos++]!;
        const delayCs = bytes[pos++]! | (bytes[pos++]! << 8);
        const transparentIndex = bytes[pos++]!;
        assert.equal(bytes[pos++]!, 0);
        lastGce = { packed: gcePacked, delayCs, transparentIndex };
      } else if (label === 0xff) {
        const size = bytes[pos++]!;
        const id = String.fromCharCode(...bytes.subarray(pos, pos + size));
        pos += size;
        const subLen = bytes[pos++]!;
        if (id === 'NETSCAPE2.0' && subLen === 3 && bytes[pos] === 0x01) {
          loopCount = bytes[pos + 1]! | (bytes[pos + 2]! << 8);
        }
        pos += subLen;
        while (bytes[pos] !== 0) pos += 1 + bytes[pos]!;
        pos++;
      } else {
        while (bytes[pos] !== 0) pos += 1 + bytes[pos]!;
        pos++;
      }
    } else if (intro === 0x2c) {
      pos += 4; // left, top
      const fw = bytes[pos++]! | (bytes[pos++]! << 8);
      const fh = bytes[pos++]! | (bytes[pos++]! << 8);
      pos++; // local packed
      const minCodeSize = bytes[pos++]!;
      const chunks: number[] = [];
      while (bytes[pos] !== 0) {
        const len = bytes[pos++]!;
        for (let i = 0; i < len; i++) chunks.push(bytes[pos++]!);
      }
      pos++;
      const indices = lzwDecode(new Uint8Array(chunks), minCodeSize, fw * fh);
      frames.push({
        delayCs: lastGce.delayCs,
        packed: lastGce.packed,
        transparentIndex: lastGce.transparentIndex,
        width: fw,
        height: fh,
        indices,
      });
    } else {
      throw new Error(`Unexpected GIF block introducer 0x${intro.toString(16)} at ${pos - 1}`);
    }
  }
  throw new Error('GIF missing trailer');
}

function makeStubCanvas(width: number, height: number, pixels?: Uint8ClampedArray): CanvasLike {
  let buf = pixels ? new Uint8ClampedArray(pixels) : new Uint8ClampedArray(width * height * 4);
  const canvas: CanvasLike = {
    width,
    height,
    getContext(type: '2d') {
      if (type !== '2d') return null;
      return {
        imageSmoothingEnabled: true,
        clearRect() { buf.fill(0); },
        drawImage() {},
        createImageData(w: number, h: number) {
          return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } as ImageData;
        },
        getImageData(sx: number, sy: number, sw: number, sh: number) {
          const out = new Uint8ClampedArray(sw * sh * 4);
          for (let y = 0; y < sh; y++) {
            for (let x = 0; x < sw; x++) {
              const s = ((sy + y) * canvas.width + (sx + x)) * 4;
              const d = (y * sw + x) * 4;
              out[d] = buf[s] ?? 0;
              out[d + 1] = buf[s + 1] ?? 0;
              out[d + 2] = buf[s + 2] ?? 0;
              out[d + 3] = buf[s + 3] ?? 0;
            }
          }
          return { width: sw, height: sh, data: out } as ImageData;
        },
        putImageData(img: ImageData) {
          buf = new Uint8ClampedArray(img.data);
        },
      };
    },
  };
  return canvas;
}

test('encodeTransparentGif emits valid GIF89a with NETSCAPE2.0 loop, GCE 0x09 transparency, delay clamp, and exact LZW round-trip', () => {
  const f1 = new Uint8ClampedArray([
    0, 0, 0, 0,       255, 0, 0, 255,
    10, 20, 30, 127,  0, 255, 0, 128,
  ]);
  const f2 = new Uint8ClampedArray([
    0, 0, 255, 255,   0, 0, 0, 64,
    255, 0, 0, 255,   0, 0, 0, 0,
  ]);

  const infBytes = encodeTransparentGif(
    [{ rgba: f1, delayMs: 5 }, { rgba: f2, delayMs: 120 }],
    2,
    2,
    { loop: 'infinite' },
  );
  const inf = parseGif(infBytes);
  assert.equal(inf.header, 'GIF89a');
  assert.equal(inf.trailer, 0x3b);
  assert.equal(inf.width, 2);
  assert.equal(inf.height, 2);
  assert.equal(inf.loopCount, 0);
  assert.equal(inf.frames.length, 2);
  assert.equal(inf.frames[0]!.packed, 0x09);
  assert.equal(inf.frames[0]!.transparentIndex, 0);
  assert.equal(inf.frames[0]!.delayCs, 2, 'delayMs 5 clamped to >= 2 cs');
  assert.equal(inf.frames[1]!.delayCs, 12);

  // Verify exact pixel round-trip including alpha < 128 -> index 0.
  assert.equal(inf.frames[0]!.indices[0], 0);
  assert.deepEqual(inf.gct[inf.frames[0]!.indices[1]!], [255, 0, 0]);
  assert.equal(inf.frames[0]!.indices[2], 0, 'alpha 127 maps to transparent');
  assert.deepEqual(inf.gct[inf.frames[0]!.indices[3]!], [0, 255, 0], 'alpha 128 maps to opaque');
  assert.deepEqual(inf.gct[inf.frames[1]!.indices[0]!], [0, 0, 255]);
  assert.equal(inf.frames[1]!.indices[1], 0);
  assert.deepEqual(inf.gct[inf.frames[1]!.indices[2]!], [255, 0, 0]);
  assert.equal(inf.frames[1]!.indices[3], 0);

  const onceBytes = encodeTransparentGif([{ rgba: f1, delayMs: 80 }, { rgba: f2, delayMs: 9999999 }], 2, 2, { loop: 'once' });
  const once = parseGif(onceBytes);
  assert.equal(once.loopCount, null, 'single-play omits NETSCAPE2.0 extension');
  assert.equal(once.frames[0]!.delayCs, 8);
  assert.equal(once.frames[1]!.delayCs, 65535, 'delayCs clamped to uint16 max 65535');
});

test('encodeTransparentGif handles >255 opaque colors safely and survives LZW 4096 clear-code reset', () => {
  // 20x15 = 300 distinct opaque colors (>255 slots)
  const w = 20;
  const h = 15;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = (i * 7) & 255;
    rgba[i * 4 + 1] = (i * 13) & 255;
    rgba[i * 4 + 2] = (i * 29) & 255;
    rgba[i * 4 + 3] = 255;
  }
  const bytes = encodeTransparentGif([{ rgba, delayMs: 40 }], w, h);
  const decoded = parseGif(bytes);
  assert.equal(decoded.gct.length, 256);
  assert.equal(decoded.frames[0]!.indices.length, w * h);
  assert.ok(decoded.frames[0]!.indices.every((idx) => idx >= 1 && idx < 256), 'opaque pixels never map to transparent index 0');

  // Force >4096 LZW codes with a deterministic high-entropy 96x96 frame.
  const lw = 96;
  const lh = 96;
  const noisy = new Uint8ClampedArray(lw * lh * 4);
  const palette: Array<[number, number, number]> = [
    [255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0],
    [255, 0, 255], [0, 255, 255], [240, 240, 240], [32, 32, 32],
  ];
  let seed = 1234567;
  const expected: Array<[number, number, number]> = [];
  for (let i = 0; i < lw * lh; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const rgb = palette[seed & 7]!;
    noisy[i * 4] = rgb[0];
    noisy[i * 4 + 1] = rgb[1];
    noisy[i * 4 + 2] = rgb[2];
    noisy[i * 4 + 3] = 255;
    expected.push(rgb);
  }
  const big = parseGif(encodeTransparentGif([{ rgba: noisy, delayMs: 50 }], lw, lh));
  assert.equal(big.frames[0]!.indices.length, lw * lh);
  for (let i = 0; i < lw * lh; i++) {
    assert.deepEqual(big.gct[big.frames[0]!.indices[i]!], expected[i], `LZW round-trip mismatch at pixel ${i}`);
  }
});

test('renderAnimatedGifBytes applies scale 1|2|4, flip, padding, unified outline, and validates inputs', () => {
  assert.throws(() => renderAnimatedGifBytes([], { frameDurationMs: 100 }), /No frames/);
  assert.throws(() => renderAnimatedGifBytes([makeStubCanvas(0, 0)], { frameDurationMs: 100 }), /positive/);
  const noGetImageData: CanvasLike = {
    width: 1,
    height: 1,
    getContext: () => ({ imageSmoothingEnabled: false, clearRect() {}, drawImage() {}, createImageData: () => ({} as ImageData), putImageData() {} }),
  };
  assert.throws(() => renderAnimatedGifBytes([noGetImageData], { frameDurationMs: 100 }), /getImageData/);

  // 2x2 red pixel on left, transparent on right; second frame 1x2 green to test padding; third 0x0 frame skipped
  const f1 = makeStubCanvas(2, 2, new Uint8ClampedArray([
    255, 0, 0, 255,  0, 0, 0, 0,
    0, 0, 0, 0,      0, 0, 0, 0,
  ]));
  const f2 = makeStubCanvas(1, 2, new Uint8ClampedArray([
    0, 255, 0, 255,
    0, 0, 0, 0,
  ]));
  const fZero = makeStubCanvas(0, 0);

  const r1 = renderAnimatedGifBytes([f1, f2, fZero], { scale: 1, frameDurationMs: 5, createCanvas: (w, h) => makeStubCanvas(w, h) });
  assert.equal(r1.width, 2);
  assert.equal(r1.height, 2);
  assert.equal(r1.delayMs, 20);
  assert.equal(r1.frameCount, 3);
  const d1 = parseGif(r1.bytes);
  assert.deepEqual(d1.gct[d1.frames[1]!.indices[0]!], [0, 255, 0], 'padded frame keeps top-left green');
  assert.equal(d1.frames[1]!.indices[1], 0, 'padded column is transparent index 0');
  assert.equal(d1.frames[1]!.indices[3], 0, 'padded bottom-right is transparent index 0');
  assert.ok(d1.frames[2]!.indices.every((idx) => idx === 0), '0x0 frame stays fully transparent');

  const r2 = renderAnimatedGifBytes([f1], { scale: 2, frameDurationMs: 100, createCanvas: (w, h) => makeStubCanvas(w, h) });
  const d2 = parseGif(r2.bytes);
  assert.equal(d2.width, 4);
  assert.equal(d2.height, 4);
  // Top-left 2x2 block is red; rest is transparent.
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const idx = d2.frames[0]!.indices[y * 4 + x]!;
      if (x < 2 && y < 2) assert.deepEqual(d2.gct[idx], [255, 0, 0]);
      else assert.equal(idx, 0);
    }
  }

  const r4flip = renderAnimatedGifBytes([f1], { scale: 4, flipped: true, frameDurationMs: 100, createCanvas: (w, h) => makeStubCanvas(w, h) });
  const d4 = parseGif(r4flip.bytes);
  assert.equal(d4.width, 8);
  assert.equal(d4.height, 8);
  assert.deepEqual(d4.gct[d4.frames[0]!.indices[7]!], [255, 0, 0], 'flipped moves red pixel to top-right');
  assert.equal(d4.frames[0]!.indices[0], 0, 'top-left is transparent after flip');

  // Outline test on a 3x3 canvas with a single center white pixel.
  const center = makeStubCanvas(3, 3, new Uint8ClampedArray([
    0, 0, 0, 0,  0, 0, 0, 0,      0, 0, 0, 0,
    0, 0, 0, 0,  255, 255, 255, 255, 0, 0, 0, 0,
    0, 0, 0, 0,  0, 0, 0, 0,      0, 0, 0, 0,
  ]));
  const outlined = parseGif(renderAnimatedGifBytes([center], {
    scale: 1,
    frameDurationMs: 100,
    outlineHex: '#102030',
    createCanvas: (w, h) => makeStubCanvas(w, h),
  }).bytes);
  const oi = outlined.frames[0]!.indices;
  assert.deepEqual(outlined.gct[oi[4]!], [255, 255, 255], 'center pixel stays white');
  for (const n of [1, 3, 5, 7]) assert.deepEqual(outlined.gct[oi[n]!], [0x10, 0x20, 0x30], `4-neighbor ${n} gets outline`);
  for (const c of [0, 2, 6, 8]) assert.equal(oi[c], 0, `corner ${c} stays transparent`);
});

test('bytesToBase64 and gifBytesToDataUrl match with and without btoa', () => {
  const sample = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x00, 0xff]);
  const withBtoa = bytesToBase64(sample);
  assert.equal(withBtoa, Buffer.from(sample).toString('base64'));
  assert.equal(gifBytesToDataUrl(sample), `data:image/gif;base64,${withBtoa}`);

  const origBtoa = globalThis.btoa;
  try {
    (globalThis as { btoa?: typeof btoa }).btoa = undefined;
    assert.equal(bytesToBase64(sample), withBtoa);
    assert.equal(bytesToBase64(sample.subarray(0, 5)), Buffer.from(sample.subarray(0, 5)).toString('base64'));
    assert.equal(bytesToBase64(sample.subarray(0, 4)), Buffer.from(sample.subarray(0, 4)).toString('base64'));
  } finally {
    globalThis.btoa = origBtoa;
  }
});
