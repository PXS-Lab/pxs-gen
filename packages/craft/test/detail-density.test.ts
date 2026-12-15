import assert from 'node:assert/strict';
import test from 'node:test';

import type { RGBA } from '@pxs-gen/protocol';

import {
  FACE_DETAIL,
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

function syntheticDetailFrame(size: 48 | 128): CraftFrame {
  const rgba = new Uint8Array(size * size * 4);
  const material = new Array<string | null>(size * size).fill(null);
  const shade = new Array<number | null>(size * size).fill(null);
  const center = (size - 1) / 2;
  const radius = size === 48 ? 20 : 56;
  const headBottom = Math.floor(size / 4);

  const set = (x: number, y: number, valueMaterial: string, valueShade: number): void => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const dx = x - center;
    const dy = y - center;
    if (dx * dx + dy * dy > radius * radius) return;
    const index = y * size + x;
    const color = colorFor(valueMaterial, valueShade);
    rgba[index * 4] = color[0];
    rgba[index * 4 + 1] = color[1];
    rgba[index * 4 + 2] = color[2];
    rgba[index * 4 + 3] = color[3];
    material[index] = valueMaterial;
    shade[index] = valueShade;
  };

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (y < headBottom) {
        const pair = HEAD_PAIRS[(x * 7 + y * 3) % HEAD_PAIRS.length];
        set(x, y, pair[0], pair[1]);
      } else {
        set(x, y, (x + y) % 2 === 0 ? 'tunic' : 'cloth', 2 + ((x * 3 + y * 5) % 3));
      }
    }
  }

  if (size === 128) {
    for (const [x, y] of [[40, 70], [50, 80], [60, 90]] as const) {
      for (let offset = 0; offset < 7; offset += 1) set(x + offset, y, 'tunic', 1);
    }
    for (const [x, y] of [[30, 70], [90, 70], [60, 110]] as const) {
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) set(x + dx, y + dy, 'metal', 3);
    }
  } else {
    for (let offset = 0; offset < 7; offset += 1) set(18 + offset, 28, 'tunic', 1);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) set(30 + dx, 32 + dy, 'metal', 3);
  }

  return { width: size, height: size, rgba, material, shade };
}

function upscale(frame: CraftFrame, k: number): CraftFrame {
  const width = frame.width * k;
  const height = frame.height * k;
  const rgba = new Uint8Array(width * height * 4);
  const material = new Array<string | null>(width * height).fill(null);
  const shade = new Array<number | null>(width * height).fill(null);
  for (let y = 0; y < frame.height; y += 1) {
    for (let x = 0; x < frame.width; x += 1) {
      const source = y * frame.width + x;
      for (let dy = 0; dy < k; dy += 1) {
        for (let dx = 0; dx < k; dx += 1) {
          const target = (y * k + dy) * width + (x * k + dx);
          rgba.set(frame.rgba.subarray(source * 4, source * 4 + 4), target * 4);
          material[target] = frame.material[source];
          shade[target] = frame.shade[source];
        }
      }
    }
  }
  return { width, height, rgba, material, shade };
}

test('TIER_DETAIL rows match the normative minimums', () => {
  assert.deepEqual(TIER_DETAIL, {
    48: { boundaryTurns: 24, headShadePairs: 4, foldSegments: 1, hardwareBlobs: 1, stairRunLengths: 1, maxUniformBlockRatioVs48: null },
    72: { boundaryTurns: 36, headShadePairs: 6, foldSegments: 2, hardwareBlobs: 2, stairRunLengths: 2, maxUniformBlockRatioVs48: 0.85 },
    128: { boundaryTurns: 60, headShadePairs: 10, foldSegments: 3, hardwareBlobs: 3, stairRunLengths: 2, maxUniformBlockRatioVs48: 0.6 },
    256: { boundaryTurns: 120, headShadePairs: 16, foldSegments: 5, hardwareBlobs: 5, stairRunLengths: 2, maxUniformBlockRatioVs48: 0.4 },
  });
});

test('FACE_DETAIL rows match the normative facial minimums', () => {
  assert.deepEqual(FACE_DETAIL, {
    48: { eyeWidth: 2, eyeHeight: 1, brow: 0, nose: 0, mouth: 1, cheekShades: 0, irisHighlight: 0 },
    72: { eyeWidth: 3, eyeHeight: 2, brow: 1, nose: 0, mouth: 1, cheekShades: 0, irisHighlight: 0 },
    128: { eyeWidth: 4, eyeHeight: 3, brow: 1, nose: 1, mouth: 1, cheekShades: 1, irisHighlight: 0 },
    256: { eyeWidth: 6, eyeHeight: 4, brow: 1, nose: 1, mouth: 1, cheekShades: 2, irisHighlight: 1 },
  });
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
  assert.ok(report.uniformBlockRatioVs48 <= TIER_DETAIL[128].maxUniformBlockRatioVs48!);
  assert.ok(report.boundaryTurns >= TIER_DETAIL[128].boundaryTurns);
  assert.ok(report.headShadePairs >= TIER_DETAIL[128].headShadePairs);
  assert.ok(report.foldSegments >= TIER_DETAIL[128].foldSegments);
  assert.ok(report.hardwareBlobs >= TIER_DETAIL[128].hardwareBlobs);
  assert.ok(report.stairRunLengths >= TIER_DETAIL[128].stairRunLengths);
});

test('a 2x integer upscale is detected exactly', () => {
  const frame48 = syntheticDetailFrame(48);
  const up48 = upscale(frame48, 2);
  assert.equal(detectNaiveUpscale(up48, frame48, 2), true);
  assert.equal(detectNaiveUpscale(frame48, up48, 2), false);

  const frame128 = syntheticDetailFrame(128);
  const up128 = upscale(frame128, 2);
  assert.equal(detectNaiveUpscale(up128, frame128, 2), true);
  assert.equal(detectNaiveUpscale(frame128, frame48, 2), false);

  const changed = upscale(frame128, 2);
  changed.rgba[0] = (changed.rgba[0] + 1) & 255;
  assert.equal(detectNaiveUpscale(changed, frame128, 2), false);
});

test('a 2x upscale presented as tier 256 fails native density', () => {
  const frame128 = syntheticDetailFrame(128);
  const up128 = upscale(frame128, 2);
  const report = measureDetailDensity(up128, 256);
  assert.equal(detectNaiveUpscale(up128, frame128, 2), true);
  assert.equal(report.meetsTierDetail, false);
  assert.ok(report.uniformBlockRatioVs48 > TIER_DETAIL[256].maxUniformBlockRatioVs48!);
  assert.ok(report.headShadePairs < TIER_DETAIL[256].headShadePairs);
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
