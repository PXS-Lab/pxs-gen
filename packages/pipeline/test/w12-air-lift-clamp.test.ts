import assert from 'node:assert/strict';
import test from 'node:test';

import { ARCH_GRID, extractNb3, type RgbaImage } from '../src/extract.ts';

type Rgb = readonly [number, number, number];

const MAGENTA: Rgb = [255, 0, 255];
const INK: Rgb = [12, 12, 12];
const CROWN: Rgb = [250, 220, 40];
const BODY: Rgb = [190, 60, 50];

/**
 * Renders a crisp 1x4 side_chibi_64 auto-pitch card (s = 10, 1920x1080) where:
 * - frame 0 is grounded at the bottom edge (vy 83..107, y=H-1), so edge clamping in
 *   extract4FramesAutoPitch yields y1s=61 (maxY1=61) and rawDy = foot_y - maxY1 = -2;
 * - frame 1 is airborne near the top of the sampled slot (vy 48..98, h=51, y0s=0)
 *   with a dark outline crown row (vy=48) and yellow marker row (vy=49), so rawDy < -y0s
 *   would clip 2px off the top without clamping;
 * - frames 2 (vy 78..102, lift=5) and 3 (vy 81..105, lift=2) are non-clamped airborne
 *   frames whose relative y1 difference must remain 3px.
 */
function makeTopEdgeAirLiftCard(): RgbaImage {
  const cfg = ARCH_GRID.side_chibi_64;
  const [gw, gh] = cfg.grid;
  const s = 10;
  const width = gw * s;
  const height = gh * s;
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    rgba[i * 4] = MAGENTA[0];
    rgba[i * 4 + 1] = MAGENTA[1];
    rgba[i * 4 + 2] = MAGENTA[2];
    rgba[i * 4 + 3] = 255;
  }

  const paintVirtual = (vx: number, vy: number, color: Rgb): void => {
    const x0 = vx * s;
    const x1 = (vx + 1) * s - 1;
    const y0 = vy * s;
    const y1 = (vy + 1) * s - 1;
    for (let y = Math.max(0, y0); y <= Math.min(height - 1, y1); y += 1) {
      for (let x = Math.max(0, x0); x <= Math.min(width - 1, x1); x += 1) {
        const idx = (y * width + x) * 4;
        rgba[idx] = color[0];
        rgba[idx + 1] = color[1];
        rgba[idx + 2] = color[2];
        rgba[idx + 3] = 255;
      }
    }
  };

  const specs: Array<{ top: number; bottom: number; crownMarker?: boolean }> = [
    { top: 83, bottom: 107 }, // grounded at H-1 -> drives maxY1=61, rawDy=-2
    { top: 48, bottom: 98, crownMarker: true }, // reaches slot y0s=0 (h=51)
    { top: 78, bottom: 102 }, // airborne mid, not top-clamped (lift=5)
    { top: 81, bottom: 105 }, // airborne low, not top-clamped (lift=2)
  ];

  for (let f = 0; f < 4; f += 1) {
    const cx = cfg.centers[f]!;
    const spec = specs[f]!;
    for (let vy = spec.top; vy <= spec.bottom; vy += 1) {
      for (let vx = cx - 5; vx <= cx + 5; vx += 1) {
        const border = vx === cx - 5 || vx === cx + 5 || vy === spec.top || vy === spec.bottom;
        const color = border ? INK : spec.crownMarker && vy === spec.top + 1 ? CROWN : BODY;
        paintVirtual(vx, vy, color);
      }
    }
  }

  return { width, height, rgba };
}

function opaqueRowsOfFrame(strip: RgbaImage, cell: number, index: number): { y0: number; y1: number; h: number } {
  let y0 = cell;
  let y1 = -1;
  for (let y = 0; y < cell; y += 1) {
    for (let x = 0; x < cell; x += 1) {
      const a = strip.rgba[(y * strip.width + index * cell + x) * 4 + 3]!;
      if (a > 0) {
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return { y0, y1, h: y1 >= y0 ? y1 - y0 + 1 : 0 };
}

function centerPixelOfRow(strip: RgbaImage, cell: number, index: number, y: number): [number, number, number, number] {
  let sumX = 0;
  let count = 0;
  for (let x = 0; x < cell; x += 1) {
    if (strip.rgba[(y * strip.width + index * cell + x) * 4 + 3]! > 0) {
      sumX += x;
      count += 1;
    }
  }
  assert.ok(count > 0, `frame ${index + 1} row y=${y} must have opaque pixels`);
  const cx = Math.round(sumX / count);
  const idx = (y * strip.width + index * cell + cx) * 4;
  return [strip.rgba[idx]!, strip.rgba[idx + 1]!, strip.rgba[idx + 2]!, strip.rgba[idx + 3]!];
}

test('preserveAirLift clamps dy so top-edge airborne crown pixels are never clipped', () => {
  const card = makeTopEdgeAirLiftCard();
  const footY = ARCH_GRID.side_chibi_64.foot_y;
  const res = extractNb3(card, {
    archetype: 'side_chibi_64',
    layout: '1x4',
    autoPitch: true,
    preserveAirLift: true,
  });

  assert.equal(res.layout, '1x4-auto-pitch');
  assert.equal(res.frames.length, 4);

  const bounds = [0, 1, 2, 3].map((i) => opaqueRowsOfFrame(res.strip, res.cell, i));
  for (let i = 0; i < 4; i += 1) {
    assert.ok(bounds[i]!.y0 >= 0, `frame ${i + 1} y0=${bounds[i]!.y0} must be >= 0`);
    assert.equal(res.frames[i]!.y0, bounds[i]!.y0, `frame ${i + 1} reported y0 matches pixels`);
    assert.equal(res.frames[i]!.y1, bounds[i]!.y1, `frame ${i + 1} reported y1 matches pixels`);
  }

  // Frame 0 stays grounded at foot_y.
  assert.equal(bounds[0]!.y1, footY, 'grounded frame remains at foot_y');

  // Frame 1 hits the top edge (y0=0) and preserves its full 51px height + crown rows.
  assert.equal(bounds[1]!.y0, 0, 'airborne frame 1 is clamped cleanly to y0=0');
  assert.equal(bounds[1]!.h, 51, 'airborne frame 1 keeps full 51px height without top clipping');
  assert.deepEqual(centerPixelOfRow(res.strip, res.cell, 1, 0), [...INK, 255], 'top outline crown row preserved');
  assert.deepEqual(centerPixelOfRow(res.strip, res.cell, 1, 1), [...CROWN, 255], 'crown marker row preserved');

  // Non-clamped frames 2 and 3 keep their exact relative air-lift (input lift delta = 3px).
  assert.ok(bounds[2]!.y0 > 0 && bounds[3]!.y0 > 0, 'frames 2 and 3 are not top-clamped');
  assert.equal(bounds[3]!.y1 - bounds[2]!.y1, 3, 'non-clamped frames preserve exact relative air-lift');
  assert.ok(bounds[2]!.y1 < bounds[0]!.y1, 'frame 2 stays lifted above grounded frame 0');
});

test('preserveAirLift samples tall airborne frames inside their own bbox without pre-cropping', () => {
  const cfg = ARCH_GRID.side_chibi_64;
  const [gw, gh] = cfg.grid;
  const s = 10;
  const width = gw * s;
  const height = gh * s;
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    rgba[i * 4] = MAGENTA[0];
    rgba[i * 4 + 1] = MAGENTA[1];
    rgba[i * 4 + 2] = MAGENTA[2];
    rgba[i * 4 + 3] = 255;
  }

  const paintVirtual = (vx: number, vy: number, color: Rgb): void => {
    const x0 = vx * s;
    const x1 = (vx + 1) * s - 1;
    const y0 = vy * s;
    const y1 = (vy + 1) * s - 1;
    for (let y = Math.max(0, y0); y <= Math.min(height - 1, y1); y += 1) {
      for (let x = Math.max(0, x0); x <= Math.min(width - 1, x1); x += 1) {
        const idx = (y * width + x) * 4;
        rgba[idx] = color[0];
        rgba[idx + 1] = color[1];
        rgba[idx + 2] = color[2];
        rgba[idx + 3] = 255;
      }
    }
  };

  // Frame 1 spans vy 32..87 (56vpx tall) lifted 20vpx above stripMaxY=107 -> total span 76vpx (> 62vpx).
  const specs: Array<{ top: number; bottom: number; crownMarker?: boolean }> = [
    { top: 83, bottom: 107 }, // grounded low at H-1
    { top: 32, bottom: 87, crownMarker: true }, // tall 56vpx lifted by 20vpx (span 76vpx)
    { top: 78, bottom: 102 }, // airborne mid, not top-clamped (lift=5)
    { top: 81, bottom: 105 }, // airborne low, not top-clamped (lift=2)
  ];

  for (let f = 0; f < 4; f += 1) {
    const cx = cfg.centers[f]!;
    const spec = specs[f]!;
    for (let vy = spec.top; vy <= spec.bottom; vy += 1) {
      for (let vx = cx - 5; vx <= cx + 5; vx += 1) {
        const border = vx === cx - 5 || vx === cx + 5 || vy === spec.top || vy === spec.bottom;
        const color = border ? INK : spec.crownMarker && vy === spec.top + 1 ? CROWN : BODY;
        paintVirtual(vx, vy, color);
      }
    }
  }

  const res = extractNb3({ width, height, rgba }, {
    archetype: 'side_chibi_64',
    layout: '1x4',
    autoPitch: true,
    preserveAirLift: true,
  });

  const bounds = [0, 1, 2, 3].map((i) => opaqueRowsOfFrame(res.strip, res.cell, i));
  for (let i = 0; i < 4; i += 1) {
    assert.ok(bounds[i]!.y0 >= 0, `frame ${i + 1} y0=${bounds[i]!.y0} must be >= 0`);
    assert.equal(res.frames[i]!.y0, bounds[i]!.y0);
    assert.equal(res.frames[i]!.y1, bounds[i]!.y1);
  }

  assert.equal(bounds[0]!.y1, cfg.foot_y, 'grounded frame remains at foot_y');
  assert.equal(bounds[1]!.y0, 0, 'tall airborne frame clamps cleanly to y0=0');
  assert.equal(bounds[1]!.h, 56, 'tall airborne frame keeps full 56px height without pre-cropping');
  assert.deepEqual(centerPixelOfRow(res.strip, res.cell, 1, 0), [...INK, 255], 'top outline crown row preserved');
  assert.deepEqual(centerPixelOfRow(res.strip, res.cell, 1, 1), [...CROWN, 255], 'crown marker row preserved');
  assert.ok(bounds[2]!.y0 > 0 && bounds[3]!.y0 > 0, 'frames 2 and 3 are not top-clamped');
  assert.equal(bounds[0]!.y1 - bounds[2]!.y1, 5, 'frame 2 preserves exact 5px air lift');
  assert.equal(bounds[0]!.y1 - bounds[3]!.y1, 2, 'frame 3 preserves exact 2px air lift');
  assert.equal(bounds[3]!.y1 - bounds[2]!.y1, 3, 'non-clamped frames preserve exact relative air lift');
});
