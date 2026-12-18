import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { compileV2Character } from '@pxs-gen/pixel';
import {
  GROUND_Y,
  PRESET_ACTION_IDS,
  validateActionExtension,
  type V2Bundle,
} from '@pxs-gen/protocol';

import { WorkspaceError, encodePng, sliceActionSheet } from '../src/index.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const STARTER = JSON.parse(
  readFileSync(join(HERE, '../../../fixtures/starter-humanoid/character.json'), 'utf8'),
) as V2Bundle;


function normalize(rgba: Uint8ClampedArray | Uint8Array): Uint8Array {
  let x0 = 64;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      if (rgba[(y * 64 + x) * 4 + 3] === 0) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  const center = Math.floor((x0 + x1 + 1) / 2);
  const dx = 32 - center;
  const dy = GROUND_Y - 1 - y1;
  const out = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      const sx = x - dx;
      const sy = y - dy;
      if (sx < 0 || sx >= 64 || sy < 0 || sy >= 64) continue;
      const from = (sy * 64 + sx) * 4;
      const to = (y * 64 + x) * 4;
      for (let channel = 0; channel < 4; channel += 1) out[to + channel] = rgba[from + channel]!;
    }
  }
  return out;
}

function sheetFromFrames(frames: readonly Uint8Array[], columns: number, scale = 2): Uint8Array {
  const rows = Math.ceil(frames.length / columns);
  const width = columns * 64 * scale;
  const height = rows * 64 * scale;
  const rgba = new Uint8Array(width * height * 4);
  frames.forEach((frame, index) => {
    const cellX = (index % columns) * 64 * scale;
    const cellY = Math.floor(index / columns) * 64 * scale;
    for (let y = 0; y < 64; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        const from = (y * 64 + x) * 4;
        for (let oy = 0; oy < scale; oy += 1) {
          for (let ox = 0; ox < scale; ox += 1) {
            const to = ((cellY + y * scale + oy) * width + (cellX + x * scale + ox)) * 4;
            for (let channel = 0; channel < 4; channel += 1) rgba[to + channel] = frame[from + channel]!;
          }
        }
      }
    }
  });
  return encodePng(width, height, rgba);
}

function walkFrames(): Uint8Array[] {
  const character = compileV2Character(STARTER);
  return character.frames.walk!.frames.map((frame) => normalize(frame.rgba));
}

function openArmsFrame(): Uint8Array {
  // An open-arms shape (wide outstretched arms plus torso block) that matches
  // no closed arm silhouette closely enough.
  const rgba = new Uint8Array(64 * 64 * 4);
  for (const [y, x0, x1] of [[36, 8, 55], [37, 8, 55], [38, 24, 39], [39, 24, 39], [40, 24, 39], [41, 24, 39]] as const) {
    for (let x = x0; x <= x1; x += 1) {
      const at = (y * 64 + x) * 4;
      rgba[at] = 232;
      rgba[at + 1] = 176;
      rgba[at + 2] = 136;
      rgba[at + 3] = 255;
    }
  }
  return normalize(rgba);
}

test('sliceActionSheet recovers a preset walk strip pixel-for-pixel on the body layers', () => {
  const source = walkFrames();
  const sheet = sheetFromFrames(source, source.length, 2);
  const result = sliceActionSheet(STARTER, sheet, {
    id: 'walk_recovered',
    name: 'Walk',
    frames: 4,
    layout: 'strip',
    loop: true,
    durationMs: 120,
  });
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.equal(result.proposal, null);
  assert.equal(result.extension?.loop, true);
  assert.ok(result.extension, 'extension is emitted');
  assert.equal(result.extension.frames.length, 4);
  for (const frame of result.extension.frames) assert.equal(frame.durationMs, 120);
  const validation = validateActionExtension(result.extension, { presetIds: PRESET_ACTION_IDS });
  assert.equal(validation.ok, true, JSON.stringify(validation.issues));
  assert.ok(result.manualRedrawShare < 0.2, `share ${result.manualRedrawShare}`);

  const recompiled = compileV2Character({ ...STARTER, actionExtensions: [result.extension] });
  const emitted = recompiled.frames.walk_recovered!.frames;
  assert.equal(emitted.length, source.length);
  for (let index = 0; index < source.length; index += 1) {
    assert.deepEqual(Uint8Array.from(emitted[index]!.rgba), source[index]);
  }
});

test('sliceActionSheet treats a grid sheet identically to its strip', () => {
  const source = walkFrames();
  const strip = sheetFromFrames(source, source.length, 2);
  const grid = sheetFromFrames(source, 2, 2);
  const base = { id: 'walk_grid', name: 'Walk', frames: 4 } as const;
  const stripResult = sliceActionSheet(STARTER, strip, { ...base, layout: 'strip' });
  const gridResult = sliceActionSheet(STARTER, grid, { ...base, layout: 'grid', columns: 2 });
  assert.deepEqual(gridResult, stripResult);
});

test('sliceActionSheet rejects a grid columns geometry mismatch with SHEET_INVALID', () => {
  const source = walkFrames();
  const strip = sheetFromFrames(source, source.length, 2);
  assert.throws(
    () => sliceActionSheet(STARTER, strip, {
      id: 'walk_bad_grid',
      name: 'Walk',
      frames: 4,
      layout: 'grid',
      columns: 2,
    }),
    (error: unknown) => {
      if (!(error instanceof WorkspaceError)) return false;
      const code: string = error.code;
      return code === 'SHEET_INVALID';
    },
  );
});

test('sliceActionSheet reports SLICE_EMPTY for an all-background sheet', () => {
  const frames = Array.from({ length: 4 }, () => new Uint8Array(64 * 64 * 4));
  const sheet = sheetFromFrames(frames, 4, 2);
  const result = sliceActionSheet(STARTER, sheet, {
    id: 'empty_action',
    name: 'Empty',
    frames: 4,
  });
  assert.equal(result.ok, false);
  assert.equal(result.extension, null);
  assert.equal(result.proposal, null);
  assert.deepEqual(
    result.diagnostics.filter((entry) => entry.code === 'SLICE_EMPTY').map((entry) => entry.frame),
    [0, 1, 2, 3],
  );
});

test('sliceActionSheet reports POSE_OUTSIDE_CLOSED_SET for open arms with no extension', () => {
  const sheet = sheetFromFrames([openArmsFrame()], 1, 2);
  const result = sliceActionSheet(STARTER, sheet, {
    id: 'open_arms',
    name: 'Open arms',
    frames: 1,
  });
  assert.equal(result.ok, false);
  assert.equal(result.extension, null);
  assert.equal(result.proposal, null);
  const open = result.diagnostics.filter((entry) => entry.code === 'POSE_OUTSIDE_CLOSED_SET');
  assert.ok(open.length > 0, JSON.stringify(result.diagnostics));
  assert.equal(open[0]!.layer, 'arms');
});

test('sliceActionSheet pass 3 reports a share no greater than pass 1', () => {
  const source = walkFrames();
  const sheet = sheetFromFrames(source, source.length, 2);
  const options = { id: 'walk_pass', name: 'Walk', frames: 4 } as const;
  const pass1 = sliceActionSheet(STARTER, sheet, { ...options, pass: 1 });
  const pass3 = sliceActionSheet(STARTER, sheet, { ...options, pass: 3 });
  assert.ok(
    pass3.manualRedrawShare <= pass1.manualRedrawShare,
    `pass3 ${pass3.manualRedrawShare} <= pass1 ${pass1.manualRedrawShare}`,
  );
});

test('sliceActionSheet is deterministic across repeated runs', () => {
  const source = walkFrames();
  const sheet = sheetFromFrames(source, source.length, 2);
  const options = { id: 'walk_det', name: 'Walk', frames: 4 } as const;
  assert.deepEqual(
    sliceActionSheet(STARTER, sheet, options),
    sliceActionSheet(STARTER, sheet, options),
  );
});
