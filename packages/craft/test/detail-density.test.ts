import assert from 'node:assert/strict';
import test from 'node:test';

import type { RGBA } from '@pxs-gen/protocol';

import {
  OUTLINE_MATERIAL,
  TIER_DETAIL,
  detectNaiveUpscale,
  measureDetailDensity,
  type CraftFrame,
  type CraftTier,
} from '../src/index.ts';

const HEAD_PAIRS: ReadonlyArray<readonly [string, number]> = [
  ['skin', 2],
  ['skin', 3],
  ['hair', 1],
  ['hair', 4],
  ['eye', 5],
  ['eye', 2],
  ['tunic', 3],
  ['tunic', 4],
  ['metal', 3],
  ['metal', 4],
  ['trim', 1],
  ['trim', 5],
];

function colorFor(material: string, shade: number): RGBA {
  let hash = 7;
  for (const char of material) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return [(hash + shade * 17) & 255, (hash >>> 8) & 255, (hash >>> 16) & 255, 255];
}

interface MutableFrame {
  width: number;
  height: number;
  rgba: Uint8Array;
  material: Array<string | null>;
  shade: Array<number | null>;
}

function emptyFrame(size: number): MutableFrame {
  return {
    width: size,
    height: size,
    rgba: new Uint8Array(size * size * 4),
    material: new Array<string | null>(size * size).fill(null),
    shade: new Array<number | null>(size * size).fill(null),
  };
}

function paint(frame: MutableFrame, x: number, y: number, material: string, shade: number, rgba = colorFor(material, shade)): void {
  if (x < 0 || y < 0 || x >= frame.width || y >= frame.height) return;
  const index = y * frame.width + x;
  frame.rgba.set(rgba, index * 4);
  frame.material[index] = material;
  frame.shade[index] = shade;
}

function syntheticDetailFrame(size: 48 | 128): MutableFrame {
  const frame = emptyFrame(size);
  const center = (size - 1) / 2;
  const radius = size === 48 ? 20 : 56;
  const headBottom = Math.floor(size / 4);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x - center;
      const dy = y - center;
      if (dx * dx + dy * dy > radius * radius) continue;
      if (y < headBottom) {
        const pair = HEAD_PAIRS[(x * 7 + y * 3) % HEAD_PAIRS.length];
        paint(frame, x, y, pair[0], pair[1]);
      } else {
        paint(frame, x, y, (x + y) % 2 === 0 ? 'tunic' : 'cloth', 2 + ((x * 3 + y * 5) % 3));
      }
    }
  }

  if (size === 128) {
    for (const [x, y] of [[40, 70], [50, 80], [60, 90]] as const) {
      for (let offset = 0; offset < 7; offset += 1) paint(frame, x + offset, y, 'tunic', 1);
    }
    for (const [x, y] of [[30, 70], [90, 70], [60, 110]] as const) {
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) paint(frame, x + dx, y + dy, 'metal', 3);
    }
  } else {
    for (let offset = 0; offset < 7; offset += 1) paint(frame, 18 + offset, 28, 'tunic', 1);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) paint(frame, 30 + dx, 32 + dy, 'metal', 3);
  }
  return frame;
}

function flatCelFrame256(): MutableFrame {
  const size = 256;
  const frame = emptyFrame(size);
  const center = 127.5;
  const radius = 110;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x - center;
      const dy = y - center;
      if (dx * dx + dy * dy <= radius * radius) paint(frame, x, y, 'cloth', 2);
    }
  }
  // 4x4 grid of distinct head shade pairs in the top quarter.
  const headPairs: ReadonlyArray<readonly [string, number]> = [
    ['skin', 2], ['skin', 3], ['skin', 4], ['skin', 5],
    ['hair', 1], ['hair', 2], ['hair', 3], ['hair', 4],
    ['eye', 2], ['eye', 3], ['eye', 4], ['eye', 5],
    ['metal', 2], ['metal', 3], ['metal', 4], ['gem', 3],
  ];
  headPairs.forEach(([material, shade], index) => {
    const bx = 100 + (index % 4) * 8;
    const by = 22 + Math.floor(index / 4) * 8;
    for (let dy = 0; dy < 2; dy += 1) {
      for (let dx = 0; dx < 2; dx += 1) paint(frame, bx + dx, by + dy, material, shade);
    }
  });
  // Five interior garment fold runs (length 6, shade 1) separated by base cloth.
  for (const [x, y] of [[78, 86], [78, 96], [78, 106], [78, 116], [78, 126]] as const) {
    for (let offset = 0; offset < 6; offset += 1) paint(frame, x + offset, y, 'torso', 1);
  }
  // Five interior hardware blobs (2x2).
  for (const [x, y] of [[150, 90], [160, 90], [170, 90], [150, 110], [160, 110]] as const) {
    for (let dy = 0; dy < 2; dy += 1) {
      for (let dx = 0; dx < 2; dx += 1) paint(frame, x + dx, y + dy, 'metal', 3);
    }
  }
  return frame;
}

function upscale(frame: CraftFrame, k: number): MutableFrame {
  const width = frame.width * k;
  const height = frame.height * k;
  const result: MutableFrame = {
    width,
    height,
    rgba: new Uint8Array(width * height * 4),
    material: new Array<string | null>(width * height).fill(null),
    shade: new Array<number | null>(width * height).fill(null),
  };
  for (let y = 0; y < frame.height; y += 1) {
    for (let x = 0; x < frame.width; x += 1) {
      const source = y * frame.width + x;
      const rgba = frame.rgba.subarray(source * 4, source * 4 + 4);
      for (let dy = 0; dy < k; dy += 1) {
        for (let dx = 0; dx < k; dx += 1) {
          const target = (y * k + dy) * width + (x * k + dx);
          result.rgba.set(rgba, target * 4);
          result.material[target] = frame.material[source];
          result.shade[target] = frame.shade[source];
        }
      }
    }
  }
  return result;
}

test('TIER_DETAIL rows null the uniform-block ceiling for every tier', () => {
  assert.deepEqual(TIER_DETAIL, {
    48: { boundaryTurns: 24, headShadePairs: 4, foldSegments: 1, hardwareBlobs: 1, stairRunLengths: 1, maxUniformBlockRatioVs48: null },
    72: { boundaryTurns: 36, headShadePairs: 6, foldSegments: 2, hardwareBlobs: 2, stairRunLengths: 2, maxUniformBlockRatioVs48: null },
    128: { boundaryTurns: 60, headShadePairs: 10, foldSegments: 3, hardwareBlobs: 3, stairRunLengths: 2, maxUniformBlockRatioVs48: null },
    256: { boundaryTurns: 120, headShadePairs: 16, foldSegments: 5, hardwareBlobs: 5, stairRunLengths: 2, maxUniformBlockRatioVs48: null },
  });
  for (const tier of [48, 72, 128, 256] as const) assert.equal(TIER_DETAIL[tier].maxUniformBlockRatioVs48, null);
});

test('a synthetic 48 frame satisfies every TIER_DETAIL row', () => {
  const report = measureDetailDensity(syntheticDetailFrame(48), 48);
  assert.equal(report.tier, 48);
  assert.equal(report.uniformBlockRatioVs48, 1);
  assert.equal(report.meetsTierDetail, true);
  assert.ok(report.boundaryTurns >= TIER_DETAIL[48].boundaryTurns);
  assert.ok(report.headShadePairs >= TIER_DETAIL[48].headShadePairs);
  assert.ok(report.foldSegments >= TIER_DETAIL[48].foldSegments);
  assert.ok(report.hardwareBlobs >= TIER_DETAIL[48].hardwareBlobs);
  assert.ok(report.stairRunLengths >= TIER_DETAIL[48].stairRunLengths);
});

test('a synthetic 128 frame satisfies every TIER_DETAIL row', () => {
  const report = measureDetailDensity(syntheticDetailFrame(128), 128);
  assert.equal(report.tier, 128);
  assert.equal(report.meetsTierDetail, true);
  assert.ok(report.boundaryTurns >= TIER_DETAIL[128].boundaryTurns);
  assert.ok(report.headShadePairs >= TIER_DETAIL[128].headShadePairs);
  assert.ok(report.foldSegments >= TIER_DETAIL[128].foldSegments);
  assert.ok(report.hardwareBlobs >= TIER_DETAIL[128].hardwareBlobs);
  assert.ok(report.stairRunLengths >= TIER_DETAIL[128].stairRunLengths);
});

test('a flat-cel 256 frame with uniformBlockRatioVs48 > 0.40 passes meetsTierDetail', () => {
  const frame = flatCelFrame256();
  const report = measureDetailDensity(frame, 256);
  assert.ok(report.uniformBlockRatioVs48 > 0.4, `uniform ratio ${report.uniformBlockRatioVs48}`);
  assert.equal(report.meetsTierDetail, true, JSON.stringify(report));
  for (const k of [2, 3, 4]) assert.equal(detectNaiveUpscale(frame, null, k), false, `k=${k}`);
});

test('detectNaiveUpscale detects 2x/3x/4x integer upscales with the null overload', () => {
  const native = syntheticDetailFrame(48);
  for (const k of [2, 3, 4]) {
    assert.equal(detectNaiveUpscale(upscale(native, k), null, k), true, `upscale k=${k}`);
    assert.equal(detectNaiveUpscale(native, null, k), false, `native k=${k}`);
  }
  const frame128 = syntheticDetailFrame(128);
  const up128 = upscale(frame128, 2);
  assert.equal(detectNaiveUpscale(up128, frame128, 2), true);
  assert.equal(detectNaiveUpscale(frame128, up128, 2), false);
  assert.equal(detectNaiveUpscale(up128, frame128, 3), false);
  const changed = upscale(frame128, 2);
  changed.rgba[0] = (changed.rgba[0] + 1) & 255;
  assert.equal(detectNaiveUpscale(changed, frame128, 2), false);
  // Partial edge blocks are ignored in the null overload.
  const odd = emptyFrame(5);
  for (let y = 0; y < 5; y += 1) for (let x = 0; x < 5; x += 1) paint(odd, x, y, 'cloth', 2);
  assert.equal(detectNaiveUpscale(odd, null, 2), true);
});

test('headShadePairs ignores OUTLINE_MATERIAL pixels', () => {
  const frame = emptyFrame(48);
  for (let y = 0; y < 24; y += 1) {
    for (let x = 0; x < 48; x += 1) paint(frame, x, y, 'skin', 2);
  }
  const baseline = measureDetailDensity(frame, 48).headShadePairs;
  assert.equal(baseline, 1);
  paint(frame, 24, 4, OUTLINE_MATERIAL, 0, [12, 12, 16, 255]);
  const withOutline = measureDetailDensity(frame, 48).headShadePairs;
  assert.equal(withOutline, baseline);
});

test('charcoal and crimson garment fold runs count in foldSegments', () => {
  for (const [material, rgba] of [
    ['torso', [28, 28, 30, 255]],
    ['cape', [138, 22, 30, 255]],
  ] as const) {
    const frame = emptyFrame(48);
    for (let y = 8; y < 40; y += 1) {
      for (let x = 8; x < 40; x += 1) paint(frame, x, y, 'cloth', 2, [200, 200, 200, 255]);
    }
    for (let offset = 0; offset < 6; offset += 1) {
      paint(frame, 20 + offset, 24, material, 1, rgba as unknown as RGBA);
    }
    const report = measureDetailDensity(frame, 48);
    assert.ok(report.foldSegments >= 1, `${material} foldSegments ${report.foldSegments}`);
  }
});

test('a 2x upscale presented as tier 256 fails native density', () => {
  const frame128 = syntheticDetailFrame(128);
  const up128 = upscale(frame128, 2);
  const report = measureDetailDensity(up128, 256);
  assert.equal(detectNaiveUpscale(up128, frame128, 2), true);
  assert.equal(report.meetsTierDetail, false);
  assert.ok(report.headShadePairs < TIER_DETAIL[256].headShadePairs);
});

test('hardwareBlobs counts only HARDWARE_MATERIAL clusters and keeps garment-slot override', () => {
  const frame = emptyFrame(48);
  for (let y = 8; y < 40; y += 1) {
    for (let x = 8; x < 40; x += 1) paint(frame, x, y, 'cloth', 2);
  }
  for (const [material, x, y, size] of [
    ['skin', 12, 12, 2],
    ['hair', 20, 12, 3],
    ['eye', 30, 12, 2],
    ['chest', 12, 24, 2],
  ] as const) {
    for (let dy = 0; dy < size; dy += 1) {
      for (let dx = 0; dx < size; dx += 1) paint(frame, x + dx, y + dy, material, 2);
    }
  }
  assert.equal(measureDetailDensity(frame, 48).hardwareBlobs, 0);
  for (let dy = 0; dy < 2; dy += 1) {
    for (let dx = 0; dx < 2; dx += 1) paint(frame, 22 + dx, 26 + dy, 'metal', 3);
  }
  assert.equal(measureDetailDensity(frame, 48).hardwareBlobs, 1);
});

test('invalid tiers and empty frames are refused', () => {
  const frame = syntheticDetailFrame(48);
  assert.throws(
    () => measureDetailDensity(frame, 96 as CraftTier),
    (error: unknown) => error instanceof Error && error.name === 'CraftError',
  );
  assert.throws(
    () => measureDetailDensity({ ...frame, rgba: new Uint8Array(4), material: [], shade: [] }, 48),
    (error: unknown) => error instanceof Error && error.name === 'CraftError',
  );
});
