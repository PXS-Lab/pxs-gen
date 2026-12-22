import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { ARCH_GRID, ARCH_GRID_2X4, extractNb3, removeMagentaAndDefringe, type RgbaImage } from '../src/extract.ts';
import {
  applyPaletteSwap,
  decodePaletteLut,
  encodeIndexedPng,
  encodePaletteLut,
  partJsonFromRgba,
  quantizeToIndexed,
  renderIndexedRgba,
  type Rgb,
} from '../src/indexed-palette.ts';
import { decodePng } from '../src/png.ts';
import { buildPrompt, composeActionCard, composePartCard, composeRef1Card, type RgbaGrid } from '../src/ref-card.ts';

const MAGENTA: Rgb = [255, 0, 255];

function cropCell(strip: RgbaImage, cell: number, index: number): RgbaImage {
  const rgba = new Uint8Array(cell * cell * 4);
  for (let y = 0; y < cell; y += 1) {
    const s = (y * strip.width + index * cell) * 4;
    rgba.set(strip.rgba.subarray(s, s + cell * 4), y * cell * 4);
  }
  return { width: cell, height: cell, rgba };
}

/** Renders an anti-aliased synthetic chibi_32 1x4 card with 1px dark outlines + fractional phase. */
function makeSyntheticCard(): RgbaImage {
  const cfg = ARCH_GRID.chibi_32;
  const [gw, gh] = cfg.grid;
  const s = 12;
  const phaseX = 0.8;
  const phaseY = 0.7;
  const width = gw * s;
  const height = gh * s;
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    rgba[i * 4] = MAGENTA[0];
    rgba[i * 4 + 1] = MAGENTA[1];
    rgba[i * 4 + 2] = MAGENTA[2];
    rgba[i * 4 + 3] = 255;
  }
  const frameColors: Rgb[] = [[200, 40, 40], [40, 180, 80], [40, 80, 220], [220, 190, 40]];
  const paintBlock = (vx: number, vy: number, color: Rgb, aa: boolean): void => {
    const x0 = Math.round(vx * s + phaseX);
    const x1 = Math.round((vx + 1) * s + phaseX) - 1;
    const y0 = Math.round(vy * s + phaseY);
    const y1 = Math.round((vy + 1) * s + phaseY) - 1;
    for (let y = Math.max(0, y0); y <= Math.min(height - 1, y1); y += 1) {
      for (let x = Math.max(0, x0); x <= Math.min(width - 1, x1); x += 1) {
        const edge = x === x0 || x === x1 || y === y0 || y === y1;
        const mix = aa && edge ? 0.5 : 0;
        const idx = (y * width + x) * 4;
        rgba[idx] = Math.round(color[0] * (1 - mix) + MAGENTA[0] * mix);
        rgba[idx + 1] = Math.round(color[1] * (1 - mix) + MAGENTA[1] * mix);
        rgba[idx + 2] = Math.round(color[2] * (1 - mix) + MAGENTA[2] * mix);
        rgba[idx + 3] = 255;
      }
    }
  };
  const ink: Rgb = [12, 12, 12];
  for (let f = 0; f < 4; f += 1) {
    const cx = cfg.centers[f];
    for (let vy = cfg.base_y - 22; vy <= cfg.base_y; vy += 1) {
      for (let vx = cx - 4; vx <= cx + 4; vx += 1) {
        const border = vx === cx - 4 || vx === cx + 4 || vy === cfg.base_y - 22 || vy === cfg.base_y;
        paintBlock(vx, vy, border ? ink : frameColors[f], true);
      }
    }
  }
  return { width, height, rgba };
}

/** Renders a crisp 2x4 cozy_48 card with 8 distinct 14x35 frames grounded at foot_y. */
function makeCozy2x4Card(xOffsets: readonly number[] = []): RgbaImage {
  const cfg = ARCH_GRID_2X4.cozy_48;
  const [gw, gh] = cfg.grid;
  const s = 8;
  const width = gw * s;
  const height = gh * s;
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set([...MAGENTA, 255], i * 4);
  const ink: Rgb = [12, 12, 12];
  const frameColors: Rgb[] = [[200, 40, 40], [40, 180, 80], [40, 80, 220], [220, 190, 40], [180, 60, 200], [40, 180, 190], [230, 120, 40], [110, 90, 220]];
  const paintCell = (vx0: number, vy0: number, cx: number, cy: number, color: Rgb): void => {
    const vx = vx0 + cx - 6;
    const vy = vy0 + cy + 8;
    const x0 = vx * s, x1 = (vx + 1) * s - 1;
    const y0 = vy * s, y1 = (vy + 1) * s - 1;
    for (let y = Math.max(0, y0); y <= Math.min(height - 1, y1); y += 1) {
      for (let x = Math.max(0, x0); x <= Math.min(width - 1, x1); x += 1) rgba.set([...color, 255], (y * width + x) * 4);
    }
  };
  for (let f = 0; f < 8; f += 1) {
    const r = Math.floor(f / 4), c = f % 4;
    const vx0 = cfg.x_bounds[c]!, vy0 = cfg.y_bounds[r]!;
    const shift = xOffsets[f] ?? 0;
    for (let cy = 6; cy <= cfg.foot_y; cy += 1) {
      for (let cx = 17 + shift; cx <= 30 + shift; cx += 1) {
        const border = cx === 17 + shift || cx === 30 + shift || cy === 6 || cy === cfg.foot_y;
        paintCell(vx0, vy0, cx, cy, border ? ink : frameColors[f]!);
      }
    }
  }
  return { width, height, rgba };
}

/** Renders a crisp 1152x864 2x4 cozy_48 card with 9 px native blocks (nominal pitch is 1152/140 ~= 8.23), per-frame ground lifts in native blocks, and optional per-frame horizontal offsets in nominal virtual cells. */
function makeOffPitchCozy2x4Card(groundOffsets: readonly number[] = [], xOffsets: readonly number[] = []): RgbaImage {
  const s = 9;
  const width = 1152;
  const height = 864;
  const cfg = ARCH_GRID_2X4.cozy_48;
  const sy = height / cfg.grid[1];
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set([...MAGENTA, 255], i * 4);
  const ink: Rgb = [12, 12, 12];
  const frameColors: Rgb[] = [[200, 40, 40], [40, 180, 80], [40, 80, 220], [220, 190, 40], [90, 200, 120], [40, 180, 190], [230, 120, 40], [110, 90, 220]];
  const colX0 = [81, 369, 657, 945];
  const phase = Math.ceil(cfg.row_base_y[0]! * sy) % s;
  for (let f = 0; f < 8; f += 1) {
    const x0 = xOffsets.length > 0
      ? Math.round((cfg.centers[f % 4]! + (xOffsets[f] ?? 0)) * (width / cfg.grid[0]) - (14 * s) / 2)
      : colX0[f % 4]!;
    const minY = Math.ceil(cfg.row_base_y[Math.floor(f / 4)]! * sy + (groundOffsets[f] ?? 0) * s);
    const y1 = minY + (((phase - minY) % s) + s) % s;
    const y0 = y1 - 35 * s + 1;
    for (let by = 0; by < 35; by += 1) for (let bx = 0; bx < 14; bx += 1) {
      const color = bx === 0 || bx === 13 || by === 0 || by === 34 ? ink : frameColors[f]!;
      for (let y = 0; y < s; y += 1) for (let x = 0; x < s; x += 1) rgba.set([...color, 255], ((y0 + by * s + y) * width + x0 + bx * s + x) * 4);
    }
  }
  return { width, height, rgba };
}

/** Renders a 1152x864 off-pitch card whose frames sit on 9 px native blocks but are trimmed to a 131 px (non-multiple) foreground width. */
function makeNonMultipleOffPitchCozy2x4Card(): RgbaImage {
  const s = 9;
  const width = 1152;
  const height = 864;
  const cfg = ARCH_GRID_2X4.cozy_48;
  const sy = height / cfg.grid[1];
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set([...MAGENTA, 255], i * 4);
  const ink: Rgb = [12, 12, 12];
  const frameColors: Rgb[] = [[200, 40, 40], [40, 180, 80], [40, 80, 220], [220, 190, 40], [90, 200, 120], [40, 180, 190], [230, 120, 40], [110, 90, 220]];
  const phase = Math.ceil(cfg.row_base_y[0]! * sy) % s;
  for (let f = 0; f < 8; f += 1) {
    const colBase = 81 + (f % 4) * 288;
    const xStart = colBase + 4;
    const xEnd = colBase + 15 * s - 1;
    const minY = Math.ceil(cfg.row_base_y[Math.floor(f / 4)]! * sy);
    const y1 = minY + (((phase - minY) % s) + s) % s;
    const y0 = y1 - 35 * s + 1;
    for (let by = 0; by < 35; by += 1) for (let bx = 0; bx < 15; bx += 1) {
      const base = frameColors[f]!;
      const shade: Rgb = bx % 2 === 0 ? base : [Math.max(0, base[0] - 35), Math.max(0, base[1] - 35), Math.max(0, base[2] - 35)];
      const color = bx === 0 || bx === 14 || by === 0 || by === 34 ? ink : shade;
      const bx0 = Math.max(xStart, colBase + bx * s);
      const bx1 = Math.min(xEnd, colBase + (bx + 1) * s - 1);
      for (let y = 0; y < s; y += 1) for (let x = bx0; x <= bx1; x += 1) rgba.set([...color, 255], ((y0 + by * s + y) * width + x) * 4);
    }
  }
  return { width, height, rgba };
}

function fnv1a(rgba: Uint8Array): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < rgba.length; i += 1) { h ^= rgba[i]!; h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Renders a crisp 1x4 side_chibi_64 auto-pitch card with frame 2 lifted 5 virtual pixels. */
function makeAirLiftCard(): RgbaImage {
  const cfg = ARCH_GRID.side_chibi_64;
  const [gw, gh] = cfg.grid;
  const s = 10;
  const phaseX = 0.5;
  const phaseY = 0.5;
  const width = gw * s;
  const height = gh * s;
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set([...MAGENTA, 255], i * 4);
  const paint = (vx: number, vy: number, color: Rgb): void => {
    const x0 = Math.round(vx * s + phaseX);
    const x1 = Math.round((vx + 1) * s + phaseX) - 1;
    const y0 = Math.round(vy * s + phaseY);
    const y1 = Math.round((vy + 1) * s + phaseY) - 1;
    for (let y = Math.max(0, y0); y <= Math.min(height - 1, y1); y += 1) {
      for (let x = Math.max(0, x0); x <= Math.min(width - 1, x1); x += 1) {
        rgba.set([...color, 255], (y * width + x) * 4);
      }
    }
  };
  const ink: Rgb = [12, 12, 12];
  const fill: Rgb = [190, 60, 50];
  const lifts = [0, 0, 5, 0];
  for (let f = 0; f < 4; f += 1) {
    const cx = cfg.centers[f];
    const bottom = cfg.base_y - lifts[f]!;
    for (let vy = bottom - 24; vy <= bottom; vy += 1) {
      for (let vx = cx - 5; vx <= cx + 5; vx += 1) {
        const border = vx === cx - 5 || vx === cx + 5 || vy === bottom - 24 || vy === bottom;
        paint(vx, vy, border ? ink : fill);
      }
    }
  }
  return { width, height, rgba };
}

/** Renders a synthetic 200x150 2x4 quad_pet_64 card at scale 4 with distinct per-frame mapping/cleanup probes. */
function makeQuadFixedSlotCard(): RgbaImage {
  const scale = 4;
  const gw = 200;
  const gh = 150;
  const width = gw * scale;
  const height = gh * scale;
  const rgba = new Uint8Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) rgba.set([255, 0, 255, 255], index * 4);
  const paintVirtual = (vx0: number, vy0: number, vx1: number, vy1: number, color: Rgb): void => {
    for (let vy = vy0; vy <= vy1; vy += 1) {
      for (let vx = vx0; vx <= vx1; vx += 1) {
        for (let y = vy * scale; y < (vy + 1) * scale; y += 1) {
          for (let x = vx * scale; x < (vx + 1) * scale; x += 1) {
            rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
          }
        }
      }
    }
  };
  const paintSlot = (frame: number, x0: number, y0: number, x1: number, y1: number, color: Rgb): void => {
    const sx = (frame % 4) * 50;
    const sy = Math.floor(frame / 4) * 75;
    paintVirtual(sx + x0, sy + y0, sx + x1, sy + y1, color);
  };

  paintSlot(0, 10, 20, 19, 29, [248, 175, 195]);
  paintSlot(0, 0, 40, 0, 40, [50, 120, 200]);
  paintSlot(1, 10, 20, 10, 20, [140, 40, 100]);
  paintSlot(1, 11, 20, 11, 21, [50, 120, 200]);
  paintSlot(1, 10, 21, 10, 21, [50, 120, 200]);
  paintSlot(2, 10, 20, 12, 22, [50, 120, 200]);
  paintSlot(2, 10, 20, 10, 20, [150, 70, 140]);
  paintSlot(3, 25, 40, 25, 40, [50, 120, 200]);
  paintSlot(3, 49, 40, 49, 40, [50, 120, 200]);
  paintSlot(4, 25, 0, 29, 5, [220, 140, 50]);
  paintSlot(5, 45, 70, 49, 74, [70, 160, 230]);
  paintSlot(6, 0, 30, 2, 32, [90, 200, 150]);
  return { width, height, rgba };
}

test('virtual-grid extraction aligns fractional phase, samples 3x3 core medians, and grounds foot_y', () => {
  const card = makeSyntheticCard();
  const res = extractNb3(card, { archetype: 'chibi_32', layout: '1x4' });
  assert.equal(res.layout, '1x4');
  assert.equal(res.strip.width, 32 * 4);
  assert.equal(res.strip.height, 32);
  assert.ok(res.leak_pct < 1.5, `leak_pct=${res.leak_pct}`);
  assert.ok(res.var_score < 5, `var_score=${res.var_score}`);
  assert.equal(res.floatingFootAlert, false);
  const frameColors: Rgb[] = [[200, 40, 40], [40, 180, 80], [40, 80, 220], [220, 190, 40]];
  for (let f = 0; f < 4; f += 1) {
    const stat = res.frames[f];
    assert.equal(stat.h, 23);
    assert.equal(stat.w, 9);
    assert.equal(stat.footY, 27, 'foot anchored at foot_y');
    const idx = ((16) * res.strip.width + f * 32 + 16) * 4;
    assert.deepEqual([...res.strip.rgba.slice(idx, idx + 3)], [...frameColors[f]]);
    assert.equal(res.strip.rgba[idx + 3], 255);
  }
  // Background between cells must stay transparent.
  const gapIdx = (0 * res.strip.width + 2) * 4;
  assert.equal(res.strip.rgba[gapIdx + 3], 0);
});

test('cozy_48 2x4 extraction yields 8 frames in a 384x48 strip with leak_pct < 0.5%', () => {
  const res = extractNb3(makeCozy2x4Card(), { archetype: 'cozy_48', layout: '2x4' });
  assert.equal(res.layout, '2x4');
  assert.deepEqual(res.grid, [140, 105]);
  assert.equal(res.cell, 48);
  assert.equal(res.strip.width, 48 * 8);
  assert.equal(res.strip.height, 48);
  assert.ok(res.leak_pct < 0.5, `leak_pct=${res.leak_pct}`);
  assert.ok(res.var_score < 5, `var_score=${res.var_score}`);
  assert.equal(res.floatingFootAlert, false);
  assert.equal(res.frames.length, 8);
  for (const stat of res.frames) {
    assert.equal(stat.h, 35);
    assert.equal(stat.w, 14);
    assert.equal(stat.footY, 40, 'row_base_y grounds each 2x4 frame at foot_y');
  }
  const auto = extractNb3(makeCozy2x4Card(), { archetype: 'cozy_48' });
  assert.equal(auto.layout, '2x4', '4:3 sheets auto-detect as 2x4');
});

test('cozy_48 2x4 native auto-pitch normalizes a 9 px off-pitch sheet and leaves the fixed-pitch fixture unchanged', () => {
  const offPitch = extractNb3(makeOffPitchCozy2x4Card(), { archetype: 'cozy_48', layout: '2x4' });
  assert.equal(offPitch.layout, '2x4');
  assert.equal(offPitch.cell, 48);
  assert.equal(offPitch.strip.width, 384);
  assert.equal(offPitch.strip.height, 48);
  assert.ok(offPitch.leak_pct < 0.5, `off-pitch leak_pct=${offPitch.leak_pct}`);
  assert.ok(offPitch.var_score < 5, `off-pitch var_score=${offPitch.var_score}`);
  assert.ok(offPitch.nativePitch, 'off-pitch extraction records detected native pitch');
  assert.ok(Math.abs(offPitch.nativePitch[0] - 9) < 0.1, `nativePitchX=${offPitch.nativePitch[0]}`);
  assert.ok(Math.abs(offPitch.nativePitch[1] - 9) < 0.1, `nativePitchY=${offPitch.nativePitch[1]}`);
  assert.equal(offPitch.floatingFootAlert, false);
  assert.equal(offPitch.frames.length, 8);
  const frameColors: Rgb[] = [[200, 40, 40], [40, 180, 80], [40, 80, 220], [220, 190, 40], [90, 200, 120], [40, 180, 190], [230, 120, 40], [110, 90, 220]];
  for (let f = 0; f < 8; f += 1) {
    assert.deepEqual(offPitch.frames[f], { frame: f + 1, h: 38, w: 15, tx: 17, ty: 3, y0: 3, y1: 40, footY: 40 });
    const fillIdx = (23 * 384 + f * 48 + 24) * 4;
    assert.deepEqual([...offPitch.strip.rgba.slice(fillIdx, fillIdx + 3)], [...frameColors[f]!], `frame ${f + 1} interior fill preserved`);
    const borderIdx = (3 * 384 + f * 48 + 17) * 4;
    assert.deepEqual([...offPitch.strip.rgba.slice(borderIdx, borderIdx + 3)], [12, 12, 12], `frame ${f + 1} outline preserved`);
  }
  const fixed = extractNb3(makeCozy2x4Card(), { archetype: 'cozy_48', layout: '2x4' });
  assert.equal(fixed.nativePitch, undefined, 'nominal-pitch fixture stays on the fixed-pitch path');
  assert.equal(fixed.leak_pct, 0);
  assert.equal(fixed.var_score, 0);
  assert.equal(fixed.floatingFootAlert, false);
  assert.deepEqual(fixed.frames, Array.from({ length: 8 }, (_, i) => ({ frame: i + 1, h: 35, w: 14, tx: 17, ty: 6, y0: 6, y1: 40, footY: 40 })));
  assert.equal(fnv1a(fixed.strip.rgba), 'cc008f0d', 'fixed-pitch 2x4 strip bytes unchanged');
});

test('cozy_48 2x4 native auto-pitch maps non-multiple foreground width from the sampler phase origin', () => {
  const res = extractNb3(makeNonMultipleOffPitchCozy2x4Card(), { archetype: 'cozy_48', layout: '2x4' });
  const cfg = ARCH_GRID_2X4.cozy_48;
  const sx = 1152 / cfg.grid[0];
  assert.equal(res.layout, '2x4');
  assert.equal(res.cell, 48);
  assert.equal(res.strip.width, 384);
  assert.equal(res.strip.height, 48);
  assert.ok(res.nativePitch, 'non-multiple fixture uses native auto-pitch');
  assert.ok(Math.abs(res.nativePitch[0] - 9) < 0.1, `nativePitchX=${res.nativePitch[0]}`);
  assert.ok(Math.abs(res.nativePitch[1] - 9) < 0.1, `nativePitchY=${res.nativePitch[1]}`);
  assert.ok(res.leak_pct < 0.5, `non-multiple leak_pct=${res.leak_pct}`);
  assert.ok(res.var_score < 5, `non-multiple var_score=${res.var_score}`);
  assert.equal(res.floatingFootAlert, false);
  assert.equal(res.frames.length, 8);
  for (let f = 0; f < 8; f += 1) {
    const colBase = 81 + (f % 4) * 288;
    const trueCenter = (colBase + 4 + 131 / 2) / sx;
    const centerOffset = Math.round(trueCenter - cfg.centers[f % 4]!);
    const expectedTx = Math.round((48 - 16) / 2) + centerOffset;
    assert.equal(centerOffset, 0, `frame ${f + 1} centered on its slot`);
    assert.equal(expectedTx, 16);
    assert.deepEqual(res.frames[f], { frame: f + 1, h: 38, w: 16, tx: expectedTx, ty: 3, y0: 3, y1: 40, footY: 40 });
  }
});

test('cozy_48 2x4 native auto-pitch preserves slot-relative x for asymmetric frames like the fixed-pitch path', () => {
  const xOffsets = [-3, 2, -1, 0, 3, -2, 1, 0];
  const native = extractNb3(makeOffPitchCozy2x4Card([], xOffsets), { archetype: 'cozy_48', layout: '2x4' });
  const fixed = extractNb3(makeCozy2x4Card(xOffsets), { archetype: 'cozy_48', layout: '2x4' });
  assert.ok(native.nativePitch, 'asymmetric fixture uses native auto-pitch');
  assert.equal(native.layout, '2x4');
  assert.equal(fixed.layout, '2x4');
  assert.equal(native.floatingFootAlert, false);
  assert.ok(native.leak_pct < 0.5, `asymmetric leak_pct=${native.leak_pct}`);
  assert.deepEqual(native.frames.map((frame) => frame.tx), fixed.frames.map((frame) => frame.tx), 'native tx matches fixed-pitch tx per frame');
  assert.deepEqual(native.frames.map((frame) => frame.tx), xOffsets.map((offset) => 17 + offset), 'asymmetric slot-relative offsets are preserved');
});

test('cozy_48 2x4 native auto-pitch preserves each frame ground offset relative to its row baseline', () => {
  const groundOffsets = [2, 0, 1, 1, 2, 0, 1, 1];
  const frameColors: Rgb[] = [[200, 40, 40], [40, 180, 80], [40, 80, 220], [220, 190, 40], [90, 200, 120], [40, 180, 190], [230, 120, 40], [110, 90, 220]];
  const varied = extractNb3(makeOffPitchCozy2x4Card(groundOffsets), { archetype: 'cozy_48', layout: '2x4' });
  assert.equal(varied.layout, '2x4');
  assert.equal(varied.cell, 48);
  assert.equal(varied.strip.width, 384);
  assert.equal(varied.strip.height, 48);
  assert.ok(varied.leak_pct < 0.5, `varied-grounding leak_pct=${varied.leak_pct}`);
  assert.ok(varied.var_score < 5, `varied-grounding var_score=${varied.var_score}`);
  assert.ok(varied.nativePitch, 'varied-grounding fixture uses native auto-pitch');
  assert.equal(varied.floatingFootAlert, false);
  assert.equal(varied.frames.length, 8);
  for (let f = 0; f < 8; f += 1) {
    const footY = 40 + groundOffsets[f]!;
    const ty = footY - 37;
    assert.deepEqual(varied.frames[f], { frame: f + 1, h: 38, w: 15, tx: 17, ty, y0: ty, y1: footY, footY });
    const fillIdx = ((ty + 15) * 384 + f * 48 + 24) * 4;
    assert.deepEqual([...varied.strip.rgba.slice(fillIdx, fillIdx + 3)], [...frameColors[f]!], `frame ${f + 1} interior fill preserved at grounded row`);
  }
  const uniform = extractNb3(makeOffPitchCozy2x4Card(), { archetype: 'cozy_48', layout: '2x4' });
  assert.deepEqual(uniform.frames.map((frame) => frame.footY), Array.from({ length: 8 }, () => 40));
});

test('auto-pitch gradient autocorrelation + lock-head work on a real virtual-pitch card', () => {
  const card = makeSyntheticCard();
  const auto = extractNb3(card, { archetype: 'chibi_32', autoPitch: true });
  assert.equal(auto.layout, '1x4-auto-pitch');
  assert.ok(auto.nativePitch);
  assert.ok(Math.abs(auto.nativePitch[0] - 12) < 0.8, `pitchX=${auto.nativePitch[0]}`);
  assert.ok(auto.leak_pct < 3, `leak_pct=${auto.leak_pct}`);
  assert.equal(auto.frames.filter((f) => f.h > 0).length, 4);
  const locked = extractNb3(card, { archetype: 'chibi_32', layout: '1x4', lockHead: true, headRatio: 0.5 });
  assert.ok(locked.lockHead);
  assert.ok(locked.lockHead.neckY >= 0 && locked.lockHead.neckY < 32);
  assert.equal(locked.strip.width, 128);
});

test('auto-pitch preserveAirLift uses one strip-level dy and keeps airborne frame 2 lifted', () => {
  const card = makeAirLiftCard();
  const footY = ARCH_GRID.side_chibi_64.foot_y;
  const ground = extractNb3(card, { archetype: 'side_chibi_64', layout: '1x4', autoPitch: true });
  assert.equal(ground.layout, '1x4-auto-pitch');
  assert.deepEqual(ground.frames.map((f) => f.footY), [footY, footY, footY, footY], 'default extraction grounds every frame');
  const lifted = extractNb3(card, { archetype: 'side_chibi_64', layout: '1x4', autoPitch: true, preserveAirLift: true });
  assert.equal(lifted.layout, '1x4-auto-pitch');
  const ys = lifted.frames.map((f) => f.footY ?? Infinity);
  assert.equal(ys[0], footY, 'lowest frame stays grounded at foot_y');
  assert.equal(ys[3], footY, 'grounded settle frame stays at foot_y');
  assert.ok(ys[2]! < ys[0]!, `frame 2 footY=${ys[2]} must stay above frame 0 footY=${ys[0]}`);
  assert.equal(ys[0]! - ys[2]!, 5, 'airborne lift is preserved exactly across the strip');
  assert.deepEqual(ys, [footY, footY, footY - 5, footY], 'one shared dy keeps every frame at its strip-relative height');
});

test('magenta chroma-key: flood fill, fringe despill, enclosed strong hole, soft interior preserved, dust removed', () => {
  const w = 12;
  const h = 12;
  const rgb = new Uint8Array(w * h * 3);
  for (let i = 0; i < w * h; i += 1) rgb.set(MAGENTA, i * 3);
  const set = (x: number, y: number, c: Rgb): void => rgb.set(c, (y * w + x) * 3);
  for (let y = 3; y <= 8; y += 1) for (let x = 3; x <= 8; x += 1) set(x, y, [50, 100, 200]);
  set(3, 4, [190, 80, 170]); // pink fringe touching bg -> removed
  set(5, 5, [255, 0, 255]); // enclosed strong magenta hole -> removed
  set(6, 6, [200, 60, 130]); // soft pink cloth inside -> preserved
  set(10, 10, [50, 100, 200]); // isolated dust -> removed
  const rgba = removeMagentaAndDefringe({ width: w, height: h, rgb });
  const alpha = (x: number, y: number): number => rgba[(y * w + x) * 4 + 3];
  assert.equal(alpha(0, 0), 0);
  assert.equal(alpha(3, 4), 0);
  assert.equal(alpha(5, 5), 0);
  assert.equal(alpha(10, 10), 0);
  assert.equal(alpha(4, 4), 255);
  assert.deepEqual([...rgba.slice((4 * w + 4) * 4, (4 * w + 4) * 4 + 3)], [50, 100, 200]);
  assert.equal(alpha(6, 6), 255);
  assert.deepEqual([...rgba.slice((6 * w + 6) * 4, (6 * w + 6) * 4 + 3)], [200, 60, 130]);
});

test('nb3 sample card extraction telemetry stays below leak ceiling', () => {
  const fixture = fileURLToPath(new URL('./fixtures/nb3_ref2_walk_E_h0.png', import.meta.url));
  const png = decodePng(readFileSync(fixture), { maxDimension: 4096 });
  const res = extractNb3(png, { archetype: 'studio_64', layout: '1x4' });
  assert.equal(res.layout, '1x4');
  assert.equal(res.strip.width, 256);
  assert.equal(res.strip.height, 64);
  assert.ok(res.leak_pct < 1.5, `nb3 mannequin card leak_pct=${res.leak_pct}`);
  assert.ok(res.var_score < 3, `var_score=${res.var_score}`);
  assert.equal(res.floatingFootAlert, false);
  assert.equal(res.frames.filter((f) => f.h > 0).length, 4);
});

test('quad_pet_64 fixed-slot 200x150 extraction preserves pastel pink, keys magenta to 0.00% leak, maps 50x75->64x64, cleans edges, and preserves transparent RGB', () => {
  assert.ok((ARCH_GRID as Record<string, unknown>).quad_pet_64, 'ARCH_GRID.quad_pet_64 must be registered');
  assert.ok((ARCH_GRID_2X4 as Record<string, unknown>).quad_pet_64, 'ARCH_GRID_2X4.quad_pet_64 must be registered');
  const res = extractNb3(makeQuadFixedSlotCard(), { archetype: 'quad_pet_64' });
  assert.equal(res.layout, '2x4-quad-fixed-slot');
  assert.deepEqual([...res.grid], [200, 150]);
  assert.equal(res.cell, 64);
  assert.equal(res.leak_pct, 0);
  assert.equal(res.var_score, 0);
  assert.equal(res.floatingFootAlert, true);
  assert.deepEqual([res.strip.width, res.strip.height], [512, 64]);
  assert.equal(fnv1a(res.strip.rgba), '0d736a73');
  assert.equal(res.frames.length, 8);
  assert.deepEqual(res.frames.map((frame) => frame.frame), [1, 2, 3, 4, 5, 6, 7, 8]);

  const expectedStats = [
    { frame: 1, w: 20, h: 21, clip: false, footY: 29 },
    { frame: 2, w: 2, h: 2, clip: false, footY: 10 },
    { frame: 3, w: 3, h: 3, clip: false, footY: 11 },
    { frame: 4, w: 1, h: 1, clip: false, footY: 29 },
    { frame: 5, w: 0, h: 0, clip: false, footY: null },
    { frame: 6, w: 5, h: 5, clip: true, footY: 63 },
    { frame: 7, w: 3, h: 3, clip: false, footY: 21 },
    { frame: 8, w: 0, h: 0, clip: false, footY: null },
  ];
  for (const expected of expectedStats) {
    const frame = res.frames[expected.frame - 1] as { frame?: number; w?: number; h?: number; clip?: boolean; footY?: number | null } | undefined;
    assert.ok(frame, `frame ${expected.frame}`);
    assert.equal(frame.frame, expected.frame);
    assert.equal(frame.w, expected.w, `frame ${expected.frame} w`);
    assert.equal(frame.h, expected.h, `frame ${expected.frame} h`);
    assert.equal(frame.clip, expected.clip, `frame ${expected.frame} clip`);
    assert.equal(frame.footY, expected.footY, `frame ${expected.frame} footY`);
  }

  const pixel = (frame: number, x: number, y: number): number[] => {
    const index = ((y * res.strip.width) + frame * 64 + x) * 4;
    return [...res.strip.rgba.slice(index, index + 4)];
  };
  // Pastel pink survives the pink-safe magenta key; magenta background is transparent and leak is 0.00%.
  assert.deepEqual(pixel(0, 21, 13), [248, 175, 195, 255]);
  // RGB stays intact on transparent keyed pixels; fixed-slot copied source (local 40,60) to tile (47,49).
  assert.deepEqual(pixel(0, 47, 49), [255, 0, 255, 0]);
  // Fixed-slot mapping: local (x,y) -> tile (x + 7, y - 11); local y 0..10 is discarded.
  assert.deepEqual(pixel(0, 7, 29), [50, 120, 200, 255]);
  assert.deepEqual(pixel(6, 7, 20), [90, 200, 150, 255]);
  assert.deepEqual(pixel(5, 54, 61), [70, 160, 230, 255]);
  // Soft-magenta fringe adjacent to background is stripped (local 10,20 -> tile 17,9).
  assert.equal(pixel(2, 17, 9)[3], 0);
  assert.equal(pixel(2, 17, 9)[0], 150);
  assert.deepEqual(pixel(2, 18, 9), [50, 120, 200, 255]);
  // Purple/hot outline despill clamps b to g+6 and r to 92 (local 10,20 -> tile 17,9).
  assert.deepEqual(pixel(1, 17, 9), [92, 40, 46, 255]);
  assert.deepEqual(pixel(1, 18, 9), [50, 120, 200, 255]);
  // Isolated interior speckle is removed; wrapped grid-edge neighbors both survive (roll semantics).
  assert.equal(pixel(3, 32, 29)[3], 0);
  assert.deepEqual(pixel(3, 56, 29), [50, 120, 200, 255]);

  const auto = extractNb3(makeQuadFixedSlotCard(), { archetype: 'quad_pet_64', layout: 'auto' });
  const explicit = extractNb3(makeQuadFixedSlotCard(), { archetype: 'quad_pet_64', layout: '2x4' });
  assert.equal(auto.layout, '2x4-quad-fixed-slot');
  assert.equal(explicit.layout, '2x4-quad-fixed-slot');
  assert.equal(fnv1a(auto.strip.rgba), fnv1a(explicit.strip.rgba));
  assert.throws(() => extractNb3(makeQuadFixedSlotCard(), { archetype: 'quad_pet_64', layout: '1x4' }), /1x4 layout unsupported/);
});

test('quad_pet_64 var_score reflects real sampled deviation on a noisy fixture', () => {
  const card = makeQuadFixedSlotCard();
  for (let y = 80; y < 120; y += 1) {
    for (let x = 40; x < 80; x += 1) {
      const v = (x + y) % 2 === 0 ? 255 : 0;
      card.rgba.set([v, v, v, 255], (y * card.width + x) * 4);
    }
  }
  const res = extractNb3(card, { archetype: 'quad_pet_64', layout: '2x4' });
  assert.ok(res.var_score > 0, `var_score=${res.var_score}`);
});

test('indexed palette 8-24 colors, semantic groups, 3-palette swap, indexed PNG, and LUT round-trip', () => {
  const w = 16;
  const h = 16;
  const rgba = new Uint8Array(w * h * 4);
  const colors: Rgb[] = [
    [20, 18, 24], [32, 28, 36], // outline
    [104, 64, 36], [132, 86, 48], [72, 44, 26], // hair
    [242, 198, 160], [220, 164, 126], [198, 140, 104], // skin
    [54, 86, 138], [36, 58, 100], [84, 126, 184], // outfit
    [224, 176, 74], [168, 122, 36], [248, 210, 110], // accent
  ];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      if (x < 1 || y < 1 || x > 14 || y > 14) continue;
      const region = Math.min(colors.length - 1, Math.floor(((x - 1) / 14) * colors.length + Math.floor(((y - 1) / 14) * 2)));
      const c = colors[region];
      rgba[i] = c[0];
      rgba[i + 1] = c[1];
      rgba[i + 2] = c[2];
      rgba[i + 3] = 255;
    }
  }
  const indexed = quantizeToIndexed(rgba, w, h, { colors: 12 });
  assert.ok(indexed.palette.length >= 8 && indexed.palette.length <= 24, `palette=${indexed.palette.length}`);
  assert.deepEqual(Object.keys(indexed.groups).sort(), ['accent', 'hair', 'outfit', 'outline', 'skin']);
  assert.ok(indexed.groups.outline.length >= 1);
  assert.ok(indexed.palette.some((p) => p.group === 'hair'));
  assert.ok(indexed.palette.some((p) => p.group === 'skin'));
  assert.ok(indexed.palette.some((p) => p.group === 'outfit'));

  // Three runtime swaps from the same indexed image.
  const baseColors = indexed.palette.map((p) => p.rgb);
  const themed: Rgb[][] = [0, 1, 2].map((theme) => baseColors.map(([r, g, b], i) => {
    const group = indexed.palette[i].group;
    if (theme === 0) return [r, g, b] as Rgb;
    if (theme === 1) return group === 'outfit' ? [Math.min(255, r + 120), Math.max(0, g - 20), Math.max(0, b - 40)] as Rgb : [r, g, b] as Rgb;
    return group === 'accent' || group === 'hair' ? [Math.round(Math.max(0, 90 - r / 3)), Math.round(Math.min(255, 170 + g / 2)), 230] as Rgb : [r, g, b] as Rgb;
  }));
  const rendered = themed.map((palette) => applyPaletteSwap(indexed, palette));
  for (let theme = 0; theme < 3; theme += 1) {
    const out = rendered[theme];
    for (let p2 = 0; p2 < w * h; p2 += 1) {
      const idx = indexed.indices[p2];
      if (idx === indexed.transparentIndex) assert.equal(out.rgba[p2 * 4 + 3], 0);
      else {
        const expected = themed[theme][idx];
        assert.deepEqual([...out.rgba.slice(p2 * 4, p2 * 4 + 3)], [...expected]);
        assert.equal(out.rgba[p2 * 4 + 3], 255);
      }
    }
  }
  assert.notDeepEqual(rendered[1].rgba, rendered[2].rgba);
  assert.deepEqual(renderIndexedRgba(indexed).rgba.length, w * h * 4);

  const indexedPng = encodeIndexedPng(indexed);
  assert.deepEqual([...indexedPng.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(Buffer.from(indexedPng).includes(Buffer.from('PLTE')));
  assert.ok(Buffer.from(indexedPng).includes(Buffer.from('tRNS')));

  const lutBytes = encodePaletteLut(themed[1]);
  const decodedLut = decodePaletteLut(lutBytes);
  assert.deepEqual(decodedLut, themed[1]);
  const pngLut = decodePng(lutBytes, { maxDimension: 512 });
  assert.equal(pngLut.width, themed[1].length);
  assert.equal(pngLut.height, 1);
  const swappedViaLut = applyPaletteSwap(indexed, decodedLut);
  assert.deepEqual(swappedViaLut.rgba, rendered[1].rgba);
});

function emptyGrid(width: number, height: number): RgbaGrid {
  return { width, height, rgba: new Uint8Array(width * height * 4) };
}
function fillRect(grid: RgbaGrid, x0: number, y0: number, w: number, h: number, rgb: readonly [number, number, number]): void {
  for (let y = Math.max(0, y0); y < Math.min(grid.height, y0 + h); y += 1) {
    for (let x = Math.max(0, x0); x < Math.min(grid.width, x0 + w); x += 1) grid.rgba.set([rgb[0], rgb[1], rgb[2], 255], (y * grid.width + x) * 4);
  }
}
function drawSticker(grid: RgbaGrid, x0: number, y0: number, w: number, h: number): void {
  fillRect(grid, x0, y0, w, h, [0, 0, 0]);
  fillRect(grid, x0 + 1, y0 + 1, w - 2, h - 2, [150, 150, 156]);
  const third = Math.max(1, Math.floor((w - 2) / 3));
  fillRect(grid, x0 + 1, y0 + 1, third, h - 2, [70, 78, 92]);
  fillRect(grid, x0 + 1 + (w - 2 - third), y0 + 1, third, h - 2, [232, 232, 236]);
}

test('Track A hue-clustering maps an extracted part to 1/2/3 + # JSON; card composer and prompts render cleanly', () => {
  const partGrid = emptyGrid(160, 90);
  for (const cx of [20, 60, 100, 140]) drawSticker(partGrid, cx - 8, 35, 16, 26);
  const partCard = composePartCard({
    archetype: 'studio_64', grid: partGrid,
    parts: ['front', 'three_quarter_left', 'three_quarter_right', 'side'].map((view) => ({ id: 'helm_test', kind: 'helm' as const, view })),
  });
  assert.equal(partCard.meta.kind, 'ref2-part');
  assert.equal(partCard.meta.layout, 'part-1x4');
  assert.equal(partCard.meta.parts?.length, 4);
  const decodedPart = decodePng(partCard.png, { maxDimension: 4096 });
  const extracted = extractNb3(decodedPart, { archetype: 'studio_64', layout: '1x4' });
  assert.ok(extracted.leak_pct < 1.5);
  assert.equal(extracted.frames.filter((f) => f.h > 0).length, 4);
  const cell0 = cropCell(extracted.strip, 64, 0);
  const partJson = partJsonFromRgba(cell0, { id: 'helm_test', slot: 'helm' });
  assert.equal(partJson.id, 'helm_test');
  assert.equal(partJson.slot, 'helm');
  assert.ok(partJson.grid.length > 4);
  assert.ok(partJson.grid.every((row) => /^[.#123]+$/.test(row)));
  const joined = partJson.grid.join('');
  assert.ok(joined.includes('#') && joined.includes('1') && joined.includes('2') && joined.includes('3'));

  const ref1 = composeRef1Card({ archetype: 'studio_64', grid: emptyGrid(64, 64) });
  assert.deepEqual([ref1.image.width, ref1.image.height], [1024, 1024]);
  assert.deepEqual([...ref1.image.rgba.slice(0, 4)], [255, 0, 255, 255]);
  assert.equal(ref1.meta.kind, 'ref1');

  const actionGrid = emptyGrid(160, 90);
  for (const cx of [20, 60, 100, 140]) drawSticker(actionGrid, cx - 6, 40, 12, 30);
  const action1 = composeActionCard({ archetype: 'studio_64', actionId: 'attack_sword_1', layout: '1x4', grid: actionGrid });
  assert.equal(action1.meta.frames, 4);
  assert.deepEqual(action1.meta.grid, { width: 160, height: 90 });
  assert.ok(action1.meta.scale >= 10);
  assert.equal(action1.image.width, 160 * action1.meta.scale);
  const decodedAction = decodePng(action1.png, { maxDimension: 4096 });
  const seen = new Set<string>();
  for (let i = 0; i < decodedAction.rgba.length; i += 4) seen.add(`${decodedAction.rgba[i]},${decodedAction.rgba[i + 1]},${decodedAction.rgba[i + 2]}`);
  assert.ok(seen.has('232,232,236') && seen.has('70,78,92') && seen.has('150,150,156') && seen.has('0,0,0') && seen.has('255,0,255'));

  const action2 = composeActionCard({ archetype: 'studio_64', actionId: 'attack_sword_1', layout: '2x4', grid: emptyGrid(180, 135) });
  assert.equal(action2.meta.frames, 8);
  assert.deepEqual(action2.meta.grid, { width: 180, height: 135 });
  assert.ok(Math.abs(action2.image.width / action2.image.height - 4 / 3) < 0.01);
  assert.throws(() => composeActionCard({ archetype: 'studio_64', layout: '1x4', grid: emptyGrid(10, 10) }));
  assert.throws(() => composeActionCard({ archetype: 'heroic_128', layout: '2x4', grid: emptyGrid(256, 144) }));
  assert.throws(() => composeRef1Card({ grid: emptyGrid(64, 32) }));
  assert.throws(() => composeActionCard({ archetype: 'quad_pet_64', layout: '1x4', grid: emptyGrid(200, 150) }), /1x4/);
  const quadAction = composeActionCard({ archetype: 'quad_pet_64', actionId: 'walk_1', layout: '2x4', grid: emptyGrid(200, 150) });
  assert.equal(quadAction.meta.frames, 8);
  assert.equal(quadAction.meta.limbColors, undefined);

  const promptA = buildPrompt({ channel: 'A', kind: 'action', archetype: 'studio_64', actionId: 'attack_sword_1', layout: '1x4' });
  assert.equal(promptA.settings.aspectRatio, '16:9');
  assert.equal(promptA.settings.resolution, '2K');
  assert.ok(promptA.prompt.includes('#FF00FF'));
  assert.ok(promptA.prompt.includes('160x90'));
  assert.ok(promptA.prompt.includes('Bright Silver'));
  assert.ok(promptA.prompt.includes('Expressive jewel 2x3'));
  assert.ok(promptA.prompt.includes('Mode A'));
  const promptB = buildPrompt({ channel: 'B', kind: 'action', archetype: 'studio_64', actionId: 'attack_sword_1', layout: '1x4' });
  assert.ok(promptB.prompt.includes('MODE B MANUAL DROP'));
  assert.ok(promptB.prompt.includes('Image 1 = ref1.png'));
  const prompt2x4 = buildPrompt({ channel: 'A', kind: 'action', archetype: 'studio_64', actionId: 'attack_sword_1', layout: '2x4' });
  assert.equal(prompt2x4.settings.aspectRatio, '4:3');
  assert.ok(prompt2x4.prompt.includes('ALL 8'));
  assert.throws(() => buildPrompt({ channel: 'A', kind: 'action', archetype: 'quad_pet_64', actionId: 'walk_1', layout: '1x4' }), /1x4/);
  assert.throws(() => buildPrompt({ channel: 'A', kind: 'action', archetype: 'quad_pet_64', actionId: 'walk_1' }), /1x4/);
  const quadPrompt = buildPrompt({ channel: 'A', kind: 'action', archetype: 'quad_pet_64', actionId: 'walk_1', layout: '2x4' });
  assert.equal(quadPrompt.settings.aspectRatio, '4:3');
  assert.ok(quadPrompt.prompt.includes('quadruped'));
  assert.ok(!quadPrompt.prompt.includes('mannequin'));
  assert.ok(!quadPrompt.prompt.includes('RIGHT arm'));
  assert.ok(!quadPrompt.prompt.includes('LEFT arm'));
  assert.ok(!quadPrompt.prompt.includes('head & waist'));
  const partPrompt = buildPrompt({ channel: 'A', kind: 'part', archetype: 'studio_64', part: 'helm' });
  assert.ok(partPrompt.prompt.includes('isolated greyscale helm'));
  assert.equal(partPrompt.settings.aspectRatio, '16:9');
  const ref1Prompt = buildPrompt({ channel: 'B', kind: 'ref1', archetype: 'cozy_48' });
  assert.ok(ref1Prompt.prompt.includes('13x2 vertical') || ref1Prompt.prompt.includes('1x2 vertical'));
  assert.ok(ref1Prompt.prompt.includes('#FF00FF'));
});
