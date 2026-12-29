import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ARCH_GRID,
  ARCH_GRID_1X2,
  ARCH_GRID_2X4,
  FLOATING_FOOT_TOLERANCE_PX,
  LOW_PITCH_THRESHOLD,
  extractNb3,
  hasTransparentBackground,
  sampleVirtualGridRgba,
  type ExtractTelemetry,
  type RgbaImage,
} from '../src/extract.ts';
import { encodePng } from '../src/png.ts';
import { buildPrompt, composeActionCard, FACE_BUDGET, HEROIC_128_2X4_SLOTS } from '../src/ref-card.ts';
import { buildRigPack } from '../src/rig-pack.ts';
import { extractGearSticker } from '../src/rig-pipeline.ts';

type Rgba4 = readonly [number, number, number, number];

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const CLI_BIN = join(REPO_ROOT, 'packages/cli/src/bin.ts');

const TRANSPARENT: Rgba4 = [0, 0, 0, 0];
const BLACK: Rgba4 = [0, 0, 0, 255];
const PURE_MAGENTA: Rgba4 = [255, 0, 255, 255];
const HOT_PINK: Rgba4 = [248, 175, 195, 255];
const PURPLE: Rgba4 = [150, 70, 180, 255];
const BLUE: Rgba4 = [40, 120, 220, 255];
const SKIN: Rgba4 = [244, 200, 164, 255];

function makeImage(width: number, height: number, fill: Rgba4): RgbaImage {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    rgba[i * 4] = fill[0];
    rgba[i * 4 + 1] = fill[1];
    rgba[i * 4 + 2] = fill[2];
    rgba[i * 4 + 3] = fill[3];
  }
  return { width, height, rgba };
}

function paintRect(img: RgbaImage, x0: number, y0: number, x1: number, y1: number, color: Rgba4): void {
  const lx0 = Math.max(0, x0);
  const ly0 = Math.max(0, y0);
  const lx1 = Math.min(img.width - 1, x1);
  const ly1 = Math.min(img.height - 1, y1);
  for (let y = ly0; y <= ly1; y += 1) {
    for (let x = lx0; x <= lx1; x += 1) {
      const i = (y * img.width + x) * 4;
      img.rgba[i] = color[0];
      img.rgba[i + 1] = color[1];
      img.rgba[i + 2] = color[2];
      img.rgba[i + 3] = color[3];
    }
  }
}

function countOpaque(img: RgbaImage): number {
  let n = 0;
  for (let i = 3; i < img.rgba.length; i += 4) if (img.rgba[i]! >= 128) n += 1;
  return n;
}

function countColor(img: RgbaImage, target: Rgba4, frame?: { cell: number; index: number }): number {
  const x0 = frame ? frame.index * frame.cell : 0;
  const x1 = frame ? x0 + frame.cell : img.width;
  let n = 0;
  for (let y = 0; y < img.height; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const i = (y * img.width + x) * 4;
      if (
        img.rgba[i] === target[0]
        && img.rgba[i + 1] === target[1]
        && img.rgba[i + 2] === target[2]
        && img.rgba[i + 3] === target[3]
      ) n += 1;
    }
  }
  return n;
}

function make1x4TransparentCard(
  archetype: 'studio_64' | 'heroic_128' | 'side_chibi_64',
  opts: {
    scale?: number;
    lifts?: readonly (number | null)[];
    fill?: Rgba4;
    outline?: Rgba4;
    phaseX?: number;
    phaseY?: number;
    halfW?: number;
    height?: number;
  } = {},
): RgbaImage {
  const cfg = ARCH_GRID[archetype];
  const [gw, gh] = cfg.grid;
  const scale = opts.scale ?? 8;
  const phaseX = opts.phaseX ?? 0;
  const phaseY = opts.phaseY ?? 0;
  const halfW = opts.halfW ?? (archetype === 'heroic_128' ? 8 : 6);
  const bodyH = opts.height ?? (archetype === 'heroic_128' ? 60 : 28);
  const fill = opts.fill ?? PURE_MAGENTA;
  const outline = opts.outline ?? BLACK;
  const img = makeImage(gw * scale, gh * scale, TRANSPARENT);
  const paintBlock = (vx: number, vy: number, color: Rgba4): void => {
    const x0 = Math.round(vx * scale + phaseX);
    const x1 = Math.round((vx + 1) * scale + phaseX) - 1;
    const y0 = Math.round(vy * scale + phaseY);
    const y1 = Math.round((vy + 1) * scale + phaseY) - 1;
    paintRect(img, x0, y0, x1, y1, color);
  };
  for (let f = 0; f < 4; f += 1) {
    const lift = opts.lifts ? opts.lifts[f] : 0;
    if (lift === null) continue;
    const cx = cfg.centers[f]!;
    const bottom = cfg.base_y - (lift ?? 0);
    const top = bottom - bodyH + 1;
    for (let vy = top; vy <= bottom; vy += 1) {
      for (let vx = cx - halfW; vx <= cx + halfW; vx += 1) {
        const isEdge = vx === cx - halfW || vx === cx + halfW || vy === top || vy === bottom;
        paintBlock(vx, vy, isEdge ? outline : fill);
      }
    }
  }
  return img;
}

function makeStudio2x4TransparentCard(scale = 8): RgbaImage {
  const cfg = ARCH_GRID_2X4.studio_64;
  const [gw, gh] = cfg.grid;
  const img = makeImage(gw * scale, gh * scale, TRANSPARENT);
  const paintBlock = (vx: number, vy: number, color: Rgba4): void => {
    paintRect(img, vx * scale, vy * scale, (vx + 1) * scale - 1, (vy + 1) * scale - 1, color);
  };
  for (let f = 0; f < 8; f += 1) {
    const r = Math.floor(f / 4);
    const c = f % 4;
    const cx = cfg.centers[c]!;
    const bottom = cfg.row_base_y[r]!;
    const top = bottom - 34;
    for (let vy = top; vy <= bottom; vy += 1) {
      for (let vx = cx - 7; vx <= cx + 7; vx += 1) {
        const isEdge = vx === cx - 7 || vx === cx + 7 || vy === top || vy === bottom;
        paintBlock(vx, vy, isEdge ? BLACK : (vy < top + 12 ? PURE_MAGENTA : BLUE));
      }
    }
  }
  return img;
}

/** Off-nominal 2x4 studio_64 card: 180x135 nominal grid rendered on 9px blocks inside 1440x1080 (nominal pitch 8px). */
function makeStudio2x4NativeTransparentCard(): RgbaImage {
  const cfg = ARCH_GRID_2X4.studio_64;
  const width = 1440;
  const height = 1080;
  const s = 9;
  const sy = height / cfg.grid[1];
  const img = makeImage(width, height, TRANSPARENT);
  const colX0 = [117, 477, 837, 1197];
  const phase = Math.ceil(cfg.row_base_y[0]! * sy) % s;
  for (let f = 0; f < 8; f += 1) {
    const r = Math.floor(f / 4);
    const x0 = colX0[f % 4]!;
    const minY = Math.ceil(cfg.row_base_y[r]! * sy);
    const y1 = minY + (((phase - minY) % s) + s) % s;
    const y0 = y1 - 36 * s + 1;
    for (let by = 0; by < 36; by += 1) {
      for (let bx = 0; bx < 14; bx += 1) {
        const edge = bx === 0 || bx === 13 || by === 0 || by === 35;
        const color = edge ? BLACK : (by < 12 ? PURE_MAGENTA : SKIN);
        paintRect(img, x0 + bx * s, y0 + by * s, x0 + (bx + 1) * s - 1, y0 + (by + 1) * s - 1, color);
      }
    }
  }
  return img;
}

function makeQuadTransparentCard(scale = 4): RgbaImage {
  const gw = 200;
  const gh = 150;
  const img = makeImage(gw * scale, gh * scale, TRANSPARENT);
  const paintVirtual = (vx0: number, vy0: number, vx1: number, vy1: number, color: Rgba4): void => {
    paintRect(img, vx0 * scale, vy0 * scale, (vx1 + 1) * scale - 1, (vy1 + 1) * scale - 1, color);
  };
  for (let f = 0; f < 8; f += 1) {
    const sx = (f % 4) * 50;
    const sy = Math.floor(f / 4) * 75;
    paintVirtual(sx + 10, sy + 20, sx + 30, sy + 40, BLACK);
    paintVirtual(sx + 11, sy + 21, sx + 29, sy + 39, f % 2 === 0 ? PURE_MAGENTA : HOT_PINK);
  }
  return img;
}

function makeGearStickerTransparent(scale = 8): { img: RgbaImage; magentaCount: number; purpleCount: number; expectedW: number; expectedH: number } {
  const gw = 32;
  const gh = 32;
  const img = makeImage(gw * scale, gh * scale, TRANSPARENT);
  let magentaCount = 0;
  let purpleCount = 0;
  const x0 = 10;
  const y0 = 6;
  const x1 = 21;
  const y1 = 25;
  for (let vy = y0; vy <= y1; vy += 1) {
    for (let vx = x0; vx <= x1; vx += 1) {
      let color: Rgba4;
      if (vx === x0 || vx === x1 || vy === y0 || vy === y1) color = BLACK;
      else if (vy < 16) { color = PURE_MAGENTA; magentaCount += 1; }
      else { color = PURPLE; purpleCount += 1; }
      paintRect(img, vx * scale, vy * scale, (vx + 1) * scale - 1, (vy + 1) * scale - 1, color);
    }
  }
  return { img, magentaCount, purpleCount, expectedW: x1 - x0 + 1, expectedH: y1 - y0 + 1 };
}

test('constants match NB3 Step 1 thresholds', () => {
  assert.equal(LOW_PITCH_THRESHOLD, 6.5);
  assert.equal(FLOATING_FOOT_TOLERANCE_PX, 1);
});

test('hasTransparentBackground detects transparent vs opaque, tiny, and partial borders', () => {
  assert.equal(hasTransparentBackground(makeImage(16, 16, PURE_MAGENTA)), false);
  assert.equal(hasTransparentBackground(makeImage(16, 16, TRANSPARENT)), true);
  assert.equal(hasTransparentBackground(makeImage(1, 1, TRANSPARENT)), false);

  // 10x10 border has 36 pixels; 17 transparent is < 50%, 18 transparent is >= 50%.
  const partial = makeImage(10, 10, PURE_MAGENTA);
  for (let i = 0; i < 10; i += 1) partial.rgba.set(TRANSPARENT, i * 4); // top row: 10
  for (let i = 0; i < 7; i += 1) partial.rgba.set(TRANSPARENT, (9 * 10 + i) * 4); // bottom row: 7 -> total 17
  assert.equal(hasTransparentBackground(partial), false);
  partial.rgba.set(TRANSPARENT, (9 * 10 + 7) * 4); // total 18 = 50%
  assert.equal(hasTransparentBackground(partial), true);
});

test('sampleVirtualGridRgba keeps #000000 outlines crisp (0% leak) and flags semi-transparent fringe', () => {
  const gw = 16;
  const gh = 16;
  const scale = 8;
  const crisp = makeImage(gw * scale, gh * scale, TRANSPARENT);
  for (let vy = 4; vy <= 11; vy += 1) {
    for (let vx = 4; vx <= 11; vx += 1) {
      const edge = vx === 4 || vx === 11 || vy === 4 || vy === 11;
      paintRect(crisp, vx * scale, vy * scale, (vx + 1) * scale - 1, (vy + 1) * scale - 1, edge ? BLACK : PURE_MAGENTA);
    }
  }
  const crispRes = sampleVirtualGridRgba(crisp, gw, gh);
  assert.equal(crispRes.leak_pct, 0);
  assert.equal(crispRes.var_score, 0);
  assert.equal(countColor(crispRes.image, BLACK), 28);
  assert.equal(countColor(crispRes.image, PURE_MAGENTA), 36);

  // Inject semi-transparent pixel into inner core of one foreground block.
  const fringe = { width: crisp.width, height: crisp.height, rgba: crisp.rgba.slice() };
  paintRect(fringe, 6 * scale + 3, 6 * scale + 3, 6 * scale + 4, 6 * scale + 4, [255, 0, 255, 180]);
  const fringeRes = sampleVirtualGridRgba(fringe, gw, gh);
  assert.ok(fringeRes.leak_pct > 0, `expected semi-alpha leak_pct > 0, got ${fringeRes.leak_pct}`);
});

test('transparent 1x4 extraction works for studio_64 and heroic_128 preserving magenta pixels', () => {
  for (const archetype of ['studio_64', 'heroic_128'] as const) {
    const scale = archetype === 'heroic_128' ? 10 : 8;
    const card = make1x4TransparentCard(archetype, { scale, fill: PURE_MAGENTA, outline: BLACK });
    const res = extractNb3(card, { archetype, layout: '1x4' });
    assert.equal(res.layout, '1x4');
    assert.equal(res.backgroundMode, 'alpha');
    assert.equal(res.lowPitchAlert, false);
    assert.equal(res.leak_pct, 0);
    assert.equal(res.floatingFootAlert, false);
    assert.equal(res.frames.length, 4);
    const cell = ARCH_GRID[archetype].cell;
    for (let f = 0; f < 4; f += 1) {
      assert.ok(res.frames[f]!.h > 0, `${archetype} frame ${f + 1} has height`);
      assert.ok(countColor(res.strip, PURE_MAGENTA, { cell, index: f }) > 0, `${archetype} magenta preserved in frame ${f + 1}`);
      assert.ok(countColor(res.strip, BLACK, { cell, index: f }) > 0, `${archetype} black outline preserved in frame ${f + 1}`);
    }
  }
});

test('transparent 1x4-auto-pitch (side_chibi_64) preserves #000000 outline and bright #FF00FF hair/outfit', () => {
  const card = make1x4TransparentCard('side_chibi_64', {
    scale: 10,
    phaseX: 0.4,
    phaseY: 0.6,
    fill: PURE_MAGENTA,
    outline: BLACK,
    halfW: 7,
    height: 36,
  });
  const res = extractNb3(card, { archetype: 'side_chibi_64', layout: '1x4', autoPitch: true });
  assert.equal(res.layout, '1x4-auto-pitch');
  assert.equal(res.backgroundMode, 'alpha');
  assert.equal(res.lowPitchAlert, false);
  assert.equal(res.leak_pct, 0);
  assert.equal(res.floatingFootAlert, false);
  assert.ok(res.nativePitch);
  assert.ok(Math.abs(res.nativePitch[0] - 10) < 0.8, `nativePitchX=${res.nativePitch[0]}`);
  assert.ok(Math.abs(res.nativePitch[1] - 10) < 0.8, `nativePitchY=${res.nativePitch[1]}`);
  for (let f = 0; f < 4; f += 1) {
    assert.equal(res.frames[f]!.h, 36, `frame ${f + 1} full height`);
    assert.equal(res.frames[f]!.w, 15, `frame ${f + 1} full width`);
    const magentaPx = countColor(res.strip, PURE_MAGENTA, { cell: 64, index: f });
    const blackPx = countColor(res.strip, BLACK, { cell: 64, index: f });
    assert.equal(magentaPx, 13 * 34, `frame ${f + 1} lost magenta pixels: ${magentaPx}`);
    assert.equal(blackPx, 15 * 36 - 13 * 34, `frame ${f + 1} lost black outline pixels: ${blackPx}`);
  }
});

test('transparent 2x4 studio_64 fixed-pitch and off-nominal 2x4-native preserve outlines and magenta', () => {
  const fixedCard = makeStudio2x4TransparentCard(8);
  const fixed = extractNb3(fixedCard, { archetype: 'studio_64', layout: '2x4' });
  assert.equal(fixed.layout, '2x4');
  assert.equal(fixed.backgroundMode, 'alpha');
  assert.equal(fixed.lowPitchAlert, false);
  assert.equal(fixed.leak_pct, 0);
  assert.equal(fixed.floatingFootAlert, false);
  assert.equal(fixed.nativePitch, undefined);
  for (let f = 0; f < 8; f += 1) {
    assert.equal(countColor(fixed.strip, PURE_MAGENTA, { cell: 64, index: f }), 13 * 11);
    assert.equal(countColor(fixed.strip, BLUE, { cell: 64, index: f }), 13 * 22);
    assert.equal(countColor(fixed.strip, BLACK, { cell: 64, index: f }), 15 * 35 - 13 * 33);
  }

  const nativeCard = makeStudio2x4NativeTransparentCard();
  const native = extractNb3(nativeCard, { archetype: 'studio_64', layout: '2x4' });
  assert.equal(native.layout, '2x4');
  assert.equal(native.backgroundMode, 'alpha');
  assert.ok(native.nativePitch, 'off-nominal 2x4 transparent sheet uses native auto-pitch');
  assert.ok(Math.abs(native.nativePitch[0] - 9) < 0.2, `nativePitchX=${native.nativePitch[0]}`);
  assert.ok(Math.abs(native.nativePitch[1] - 9) < 0.2, `nativePitchY=${native.nativePitch[1]}`);
  assert.equal(native.leak_pct, 0);
  assert.equal(native.floatingFootAlert, false);
  assert.equal(native.lowPitchAlert, false);
  for (let f = 0; f < 8; f += 1) {
    assert.ok(countColor(native.strip, PURE_MAGENTA, { cell: 64, index: f }) > 0, `native frame ${f + 1} preserves magenta`);
    assert.ok(countColor(native.strip, BLACK, { cell: 64, index: f }) > 0, `native frame ${f + 1} preserves black outline`);
    assert.ok(countColor(native.strip, SKIN, { cell: 64, index: f }) > 0, `native frame ${f + 1} preserves skin`);
  }
});

test('transparent quad_pet_64 fixed-slot preserves pink/magenta body with 0% loss and 0% leak', () => {
  const card = makeQuadTransparentCard(4);
  const res = extractNb3(card, { archetype: 'quad_pet_64', layout: '2x4' });
  assert.equal(res.layout, '2x4-quad-fixed-slot');
  assert.equal(res.backgroundMode, 'alpha');
  assert.equal(res.leak_pct, 0);
  assert.equal(res.var_score, 0);
  assert.equal(res.floatingFootAlert, false);
  assert.equal(res.lowPitchAlert, true, '800x600 on 200x150 has pitch 4.0 < 6.5');
  assert.equal(res.frames.length, 8);
  for (let f = 0; f < 8; f += 1) {
    const interior = f % 2 === 0 ? PURE_MAGENTA : HOT_PINK;
    assert.equal(countColor(res.strip, interior, { cell: 64, index: f }), 19 * 19, `quad frame ${f + 1} interior preserved`);
    assert.equal(countColor(res.strip, BLACK, { cell: 64, index: f }), 21 * 21 - 19 * 19, `quad frame ${f + 1} outline preserved`);
  }
});

test('extractGearSticker keeps magenta/purple weapon intact on transparent background', () => {
  const { img, magentaCount, purpleCount, expectedW, expectedH } = makeGearStickerTransparent(8);
  const res = extractGearSticker(img, { width: expectedW, height: expectedH });
  assert.deepEqual([res.native.width, res.native.height], [expectedW, expectedH]);
  assert.deepEqual([res.resized.width, res.resized.height], [expectedW, expectedH]);
  assert.equal(res.leak_pct, 0);
  assert.equal(countColor(res.native, PURE_MAGENTA), magentaCount);
  assert.equal(countColor(res.native, PURPLE), purpleCount);
  assert.equal(countOpaque(res.native), expectedW * expectedH);
});

test('floatingFootAlert allows 1px idle bounce and flags >= 2px drift or missing frames', () => {
  const bounce1px = make1x4TransparentCard('heroic_128', { scale: 8, lifts: [1, 1, 0, 0] });
  const bounceRes = extractNb3(bounce1px, { archetype: 'heroic_128', layout: '1x4', autoPitch: true, preserveAirLift: true });
  assert.deepEqual(bounceRes.frames.map((f) => f.footY), [109, 109, 110, 110]);
  assert.equal(bounceRes.floatingFootAlert, false);

  const drift2px = make1x4TransparentCard('heroic_128', { scale: 8, lifts: [2, 0, 0, 0] });
  const driftRes = extractNb3(drift2px, { archetype: 'heroic_128', layout: '1x4', autoPitch: true, preserveAirLift: true });
  assert.deepEqual(driftRes.frames.map((f) => f.footY), [108, 110, 110, 110]);
  assert.equal(driftRes.floatingFootAlert, true);

  const missing = make1x4TransparentCard('heroic_128', { scale: 8, lifts: [0, null, 0, 0] });
  const missingRes = extractNb3(missing, { archetype: 'heroic_128', layout: '1x4', autoPitch: true, preserveAirLift: true });
  assert.equal(missingRes.frames[1]!.footY, null);
  assert.equal(missingRes.floatingFootAlert, true);
});

test('lowPitchAlert flags under-sampled heroic_128 sheets and passes >= 6.5x sheets', () => {
  const heroicLow = extractNb3(makeImage(1344, 756, TRANSPARENT), { archetype: 'heroic_128', layout: '1x4' });
  assert.equal(heroicLow.lowPitchAlert, true);
  assert.equal(heroicLow.backgroundMode, 'alpha');

  const sideOk = extractNb3(make1x4TransparentCard('side_chibi_64', { scale: 7 }), { archetype: 'side_chibi_64', layout: '1x4', autoPitch: true });
  assert.equal(sideOk.lowPitchAlert, false);

  const heroicHigh = extractNb3(makeImage(2560, 1440, TRANSPARENT), { archetype: 'heroic_128', layout: '1x4' });
  assert.equal(heroicHigh.lowPitchAlert, false);

  const opaqueLow = extractNb3(makeImage(1344, 756, PURE_MAGENTA), { archetype: 'heroic_128', layout: '1x4' });
  assert.equal(opaqueLow.backgroundMode, 'magenta');
  assert.equal(opaqueLow.lowPitchAlert, true);
});

test('buildPrompt populates settings.nb3 metadata and supports explicit transparent mode', () => {
  const assertTransparentCliPrompt = (cliCommand: string, label: string): void => {
    assert.match(cliCommand, /--background transparent/, `${label} includes --background transparent`);
    assert.doesNotMatch(cliCommand, /#ff00ff/i, `${label} cliCommand omits #FF00FF`);
    assert.doesNotMatch(cliCommand, /magenta/i, `${label} cliCommand omits magenta`);
    assert.doesNotMatch(cliCommand, /white background/i, `${label} cliCommand omits white background`);
    assert.doesNotMatch(cliCommand, /checkerboard/i, `${label} cliCommand omits checkerboard`);
  };

  const ref1 = buildPrompt({ channel: 'A', kind: 'ref1', archetype: 'studio_64' });
  assert.equal(ref1.settings.nb3.model, 'gemini-nano-banana-3');
  assert.equal(ref1.settings.nb3.apiVersion, 'v1beta');
  assert.equal(ref1.settings.nb3.mimeType, 'image/png');
  assert.equal(ref1.settings.nb3.background, 'transparent');
  assert.equal(ref1.settings.nb3.thinkingLevel, 'medium');
  assert.equal(ref1.settings.nb3.inputResolution, 'ultra_high');
  assert.equal(ref1.settings.nb3.imageSize, '1K');
  assert.match(ref1.settings.nb3.cliCommand, /^gemini-api image '/);
  assert.match(ref1.settings.nb3.cliCommand, /-m gemini-nano-banana-3/);
  assert.doesNotMatch(ref1.settings.nb3.cliCommand, /--model /);
  assert.match(ref1.settings.nb3.cliCommand, /--aspect-ratio 1:1/);
  assert.match(ref1.settings.nb3.cliCommand, /--image-size 1K/);
  assert.match(ref1.settings.nb3.cliCommand, /--output-mime-type image\/png/);
  assert.match(ref1.settings.nb3.cliCommand, /--thinking-level medium/);
  assert.match(ref1.settings.nb3.cliCommand, /--input-resolution ultra_high/);
  assertTransparentCliPrompt(ref1.settings.nb3.cliCommand, 'default ref1');
  assert.ok(ref1.prompt.includes('#FF00FF'), 'default ref1 prompt text keeps #FF00FF for backward compat');

  const partDefault = buildPrompt({ channel: 'A', kind: 'part', archetype: 'studio_64', part: 'helm' });
  assert.equal(partDefault.settings.nb3.background, 'transparent');
  assertTransparentCliPrompt(partDefault.settings.nb3.cliCommand, 'default part');
  assert.ok(partDefault.prompt.includes('#FF00FF'), 'default part prompt text keeps #FF00FF for backward compat');

  const partMagenta = buildPrompt({ channel: 'A', kind: 'part', archetype: 'studio_64', part: 'weapon', background: 'magenta' });
  assert.equal(partMagenta.settings.nb3.background, 'opaque');
  assert.equal(partMagenta.settings.nb3.thinkingLevel, 'high');
  assert.equal(partMagenta.settings.nb3.imageSize, '2K');
  assert.ok(!partMagenta.settings.nb3.cliCommand.includes('--background transparent'));
  assert.ok(partMagenta.prompt.includes('#FF00FF'));

  const actionDefault = buildPrompt({ channel: 'A', kind: 'action', archetype: 'studio_64', actionId: 'walk', layout: '1x4' });
  assert.equal(actionDefault.settings.nb3.background, 'transparent');
  assert.equal(actionDefault.settings.nb3.thinkingLevel, 'high');
  assert.equal(actionDefault.settings.nb3.imageSize, '2K');
  assertTransparentCliPrompt(actionDefault.settings.nb3.cliCommand, 'default action');
  assert.match(actionDefault.settings.nb3.cliCommand, /-i ref1\.png -i ref2_walk_studio_64_1x4\.png/);
  assert.ok(actionDefault.prompt.includes('#FF00FF'));

  const actionMagenta = buildPrompt({ channel: 'A', kind: 'action', archetype: 'studio_64', actionId: 'walk', layout: '1x4', background: 'magenta' });
  assert.equal(actionMagenta.settings.nb3.background, 'opaque');
  assert.equal(actionMagenta.settings.nb3.thinkingLevel, 'high');
  assert.equal(actionMagenta.settings.nb3.imageSize, '2K');
  assert.ok(!actionMagenta.settings.nb3.cliCommand.includes('--background transparent'));
  assert.ok(actionMagenta.prompt.includes('#FF00FF'));

  for (const req of [
    { channel: 'B' as const, kind: 'ref1' as const, archetype: 'studio_64' as const, background: 'transparent' as const },
    { channel: 'A' as const, kind: 'part' as const, archetype: 'studio_64' as const, part: 'helm' as const, background: 'transparent' as const },
    { channel: 'A' as const, kind: 'action' as const, archetype: 'studio_64' as const, actionId: 'walk', layout: '1x4' as const, background: 'transparent' as const },
    { channel: 'A' as const, kind: 'action' as const, archetype: 'studio_64' as const, actionId: 'walk', layout: '2x4' as const, background: 'transparent' as const },
    { channel: 'A' as const, kind: 'action' as const, archetype: 'quad_pet_64' as const, actionId: 'walk', layout: '2x4' as const, background: 'transparent' as const },
  ]) {
    const built = buildPrompt(req);
    assert.equal(built.settings.nb3.background, 'transparent', `${req.kind} ${req.archetype} nb3.background`);
    assertTransparentCliPrompt(built.settings.nb3.cliCommand, `${req.kind} ${req.archetype} transparent`);
    assert.doesNotMatch(built.prompt, /#ff00ff/i, `${req.kind} transparent prompt omits #FF00FF`);
    assert.doesNotMatch(built.prompt, /magenta/i, `${req.kind} transparent prompt omits magenta`);
    assert.doesNotMatch(built.prompt, /white background/i, `${req.kind} transparent prompt omits white background`);
    assert.doesNotMatch(built.prompt, /checkerboard/i, `${req.kind} transparent prompt omits checkerboard`);
  }
});

test('HEROIC_128_2X4_SLOTS stays in lockstep across ref-card, composeActionCard, and ARCH_GRID_2X4', () => {
  const cfg = ARCH_GRID_2X4.heroic_128;
  assert.deepEqual(FACE_BUDGET.heroic_128.grid2x4, HEROIC_128_2X4_SLOTS.grid);
  assert.deepEqual(cfg.grid, HEROIC_128_2X4_SLOTS.grid);
  assert.deepEqual(cfg.centers, HEROIC_128_2X4_SLOTS.centers);
  assert.deepEqual(cfg.row_base_y, HEROIC_128_2X4_SLOTS.rowBaseY);
  assert.deepEqual(cfg.x_bounds, HEROIC_128_2X4_SLOTS.xBounds);
  assert.deepEqual(cfg.y_bounds, HEROIC_128_2X4_SLOTS.yBounds);

  const [gw, gh] = HEROIC_128_2X4_SLOTS.grid;
  const composed = composeActionCard({
    archetype: 'heroic_128',
    actionId: 'walk',
    layout: '2x4',
    grid: makeImage(gw, gh, TRANSPARENT),
    scale: 1,
  });
  assert.deepEqual([composed.meta.grid.width, composed.meta.grid.height], HEROIC_128_2X4_SLOTS.grid);
  assert.deepEqual(composed.meta.centers, HEROIC_128_2X4_SLOTS.centers);
  assert.deepEqual(composed.meta.rowBaseY, HEROIC_128_2X4_SLOTS.rowBaseY);
});

test('heroic_128 2x4 (320x240, 4K) supports composeActionCard, buildPrompt, and alpha/magenta extraction', () => {
  const cfg = ARCH_GRID_2X4.heroic_128;
  assert.deepEqual(cfg.grid, [320, 240]);
  const [gw, gh] = cfg.grid;

  const makeHeroic2x4 = (background: Rgba4, scale: number, bodyFill: Rgba4): RgbaImage => {
    const img = makeImage(gw * scale, gh * scale, background);
    const paintBlock = (vx: number, vy: number, color: Rgba4): void => {
      paintRect(img, vx * scale, vy * scale, (vx + 1) * scale - 1, (vy + 1) * scale - 1, color);
    };
    for (let f = 0; f < 8; f += 1) {
      const r = Math.floor(f / 4);
      const c = f % 4;
      const cx = cfg.centers[c]!;
      const bottom = cfg.row_base_y[r]!;
      const top = bottom - 59;
      for (let vy = top; vy <= bottom; vy += 1) {
        for (let vx = cx - 8; vx <= cx + 8; vx += 1) {
          const edge = vx === cx - 8 || vx === cx + 8 || vy === top || vy === bottom;
          const color = edge
            ? BLACK
            : (vy < top + 20 ? bodyFill : (vx < cx ? BLUE : SKIN));
          paintBlock(vx, vy, color);
        }
      }
    }
    return img;
  };

  const grid = makeHeroic2x4(TRANSPARENT, 1, BLUE);
  const composed = composeActionCard({ archetype: 'heroic_128', actionId: 'walk', layout: '2x4', grid, scale: 10 });
  assert.equal(composed.meta.width, 3200);
  assert.equal(composed.meta.height, 2400);
  assert.equal(composed.meta.frames, 8);
  assert.deepEqual(composed.meta.centers, [40, 120, 200, 280]);
  assert.deepEqual(composed.meta.rowBaseY, [108, 228]);

  const prompt = buildPrompt({ channel: 'A', kind: 'action', archetype: 'heroic_128', actionId: 'walk', layout: '2x4', background: 'transparent' });
  assert.equal(prompt.settings.aspectRatio, '4:3');
  assert.equal(prompt.settings.resolution, '4K');
  assert.equal(prompt.settings.nb3.imageSize, '4K');
  assert.equal(prompt.settings.nb3.background, 'transparent');
  assert.match(prompt.settings.nb3.cliCommand, /--aspect-ratio 4:3/);
  assert.match(prompt.settings.nb3.cliCommand, /--image-size 4K/);
  assert.match(prompt.settings.nb3.cliCommand, /--background transparent/);
  assert.doesNotMatch(prompt.prompt, /#ff00ff/i);

  const alphaCard = makeHeroic2x4(TRANSPARENT, 8, PURE_MAGENTA);
  for (const layout of ['auto', '2x4'] as const) {
    const res = extractNb3(alphaCard, { archetype: 'heroic_128', layout });
    assert.equal(res.layout, '2x4');
    assert.equal(res.backgroundMode, 'alpha');
    assert.equal(res.lowPitchAlert, false);
    assert.equal(res.leak_pct, 0);
    assert.equal(res.floatingFootAlert, false);
    assert.deepEqual([res.strip.width, res.strip.height], [1024, 128]);
    assert.equal(res.frames.length, 8);
    for (let f = 0; f < 8; f += 1) {
      assert.equal(countColor(res.strip, PURE_MAGENTA, { cell: 128, index: f }), 15 * 19);
      assert.equal(countColor(res.strip, BLUE, { cell: 128, index: f }), 7 * 39);
      assert.equal(countColor(res.strip, SKIN, { cell: 128, index: f }), 8 * 39);
      assert.equal(countColor(res.strip, BLACK, { cell: 128, index: f }), 17 * 60 - 15 * 58);
    }
  }

  const magentaCard = makeHeroic2x4(PURE_MAGENTA, 8, BLUE);
  for (const layout of ['auto', '2x4'] as const) {
    const res = extractNb3(magentaCard, { archetype: 'heroic_128', layout });
    assert.equal(res.layout, '2x4');
    assert.equal(res.backgroundMode, 'magenta');
    assert.equal(res.lowPitchAlert, false);
    assert.deepEqual([res.strip.width, res.strip.height], [1024, 128]);
    assert.equal(res.frames.length, 8);
    for (let f = 0; f < 8; f += 1) {
      assert.ok(countColor(res.strip, BLUE, { cell: 128, index: f }) > 0);
    }
  }

  // 16:9 heroic_128 still resolves to 1x4 under auto layout in both alpha and magenta modes.
  assert.equal(extractNb3(make1x4TransparentCard('heroic_128', { scale: 8, fill: BLUE }), { archetype: 'heroic_128', layout: 'auto' }).layout, '1x4');
  const mag1x4 = makeImage(ARCH_GRID.heroic_128.grid[0] * 8, ARCH_GRID.heroic_128.grid[1] * 8, PURE_MAGENTA);
  assert.equal(extractNb3(mag1x4, { archetype: 'heroic_128', layout: 'auto' }).layout, '1x4');
});

test('buildRigPack reports magenta backgroundMode when dual-card h0 is alpha and h1 is magenta', async () => {
  const root = mkdtempSync(join(tmpdir(), 'pxs-nb3-f3-mixed-'));
  try {
    const alphaCard = make1x4TransparentCard('heroic_128', { scale: 4, fill: BLUE, outline: BLACK });
    const cfg = ARCH_GRID.heroic_128;
    const scale = 4;
    const magentaCard = makeImage(cfg.grid[0] * scale, cfg.grid[1] * scale, PURE_MAGENTA);
    for (let f = 0; f < 4; f += 1) {
      const cx = cfg.centers[f]!;
      const bottom = cfg.base_y;
      const top = bottom - 59;
      for (let vy = top; vy <= bottom; vy += 1) {
        for (let vx = cx - 8; vx <= cx + 8; vx += 1) {
          const color = vx === cx - 8 || vx === cx + 8 || vy === top || vy === bottom ? BLACK : BLUE;
          paintRect(magentaCard, vx * scale, vy * scale, (vx + 1) * scale - 1, (vy + 1) * scale - 1, color);
        }
      }
    }
    const h0Path = join(root, 'h0_alpha.png');
    const h1Path = join(root, 'h1_magenta.png');
    const outPath = join(root, 'mixed.json');
    writeFileSync(h0Path, encodePng(alphaCard.width, alphaCard.height, alphaCard.rgba));
    writeFileSync(h1Path, encodePng(magentaCard.width, magentaCard.height, magentaCard.rgba));

    await buildRigPack({
      id: 'mixed_hero',
      profile: 'heroic_128',
      actions: [{
        id: 'walk',
        directions: {
          S: { baseRawPaths: [h0Path, h1Path] },
          E: { baseRawPaths: [h0Path, h1Path] },
          N: { baseRawPaths: [h0Path, h1Path] },
        },
      }],
      out: outPath,
    });
    const bundle = JSON.parse(readFileSync(outPath, 'utf8')) as {
      telemetry: { extraction: Record<string, { backgroundMode?: string }> };
    };
    assert.equal(bundle.telemetry.extraction['walk:S']?.backgroundMode, 'magenta');
    assert.equal(bundle.telemetry.extraction['walk:E']?.backgroundMode, 'magenta');
    assert.equal(bundle.telemetry.extraction['walk:N']?.backgroundMode, 'magenta');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('CLI pxs-gen extract supports 4608x2592 (>4096) transparent PNG and records backgroundMode alpha', () => {
  const root = mkdtempSync(join(tmpdir(), 'pxs-nb3-4k-extract-'));
  try {
    // 4608x2592 is exact 18x scale of heroic_128's 256x144 grid (> 4096px CLI old cap).
    const card = make1x4TransparentCard('heroic_128', { scale: 18, fill: PURE_MAGENTA, outline: BLACK });
    assert.deepEqual([card.width, card.height], [4608, 2592]);
    const input = join(root, 'heroic_4k_alpha.png');
    const out = join(root, 'out');
    writeFileSync(input, encodePng(card.width, card.height, card.rgba));

    const child = spawnSync(process.execPath, [
      CLI_BIN, 'extract',
      '--input', input,
      '--profile', 'heroic_128',
      '--layout', '1x4',
      '--out', out,
    ], { cwd: REPO_ROOT, encoding: 'utf8' });
    assert.ifError(child.error);
    assert.equal(child.status, 0, child.stderr || child.stdout);

    const telemetry = JSON.parse(readFileSync(join(out, 'telemetry.json'), 'utf8')) as ExtractTelemetry & { direction: string };
    assert.equal(telemetry.backgroundMode, 'alpha');
    assert.equal(telemetry.lowPitchAlert, false);
    assert.equal(telemetry.leak_pct, 0);
    assert.equal(telemetry.floatingFootAlert, false);
    assert.equal(telemetry.frames.length, 4);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('heroic_256 1x2 (288x216, 4:3) and 1x4 (512x288, 16:9) support composeActionCard, buildPrompt, and alpha/magenta extraction', () => {
  const cfg1x2 = ARCH_GRID_1X2.heroic_256;
  assert.deepEqual(cfg1x2.grid, [288, 216]);
  const makeHeroic256_1x2 = (background: Rgba4, scale: number, fill: Rgba4): RgbaImage => {
    const [gw, gh] = cfg1x2.grid;
    const img = makeImage(gw * scale, gh * scale, background);
    for (let f = 0; f < 2; f += 1) {
      const cx = cfg1x2.centers[f]!;
      const bottom = cfg1x2.base_y;
      const top = bottom - 159;
      for (let vy = top; vy <= bottom; vy += 1) {
        for (let vx = cx - 20; vx <= cx + 20; vx += 1) {
          const color = vx === cx - 20 || vx === cx + 20 || vy === top || vy === bottom ? BLACK : fill;
          paintRect(img, vx * scale, vy * scale, (vx + 1) * scale - 1, (vy + 1) * scale - 1, color);
        }
      }
    }
    return img;
  };

  const composed1x2 = composeActionCard({ archetype: 'heroic_256', actionId: 'walk', layout: '1x2', grid: makeHeroic256_1x2(TRANSPARENT, 1, BLUE) });
  assert.deepEqual([composed1x2.meta.width, composed1x2.meta.height], [2880, 2160]);
  assert.equal(composed1x2.meta.frames, 2);

  const p1x2 = buildPrompt({ channel: 'A', kind: 'action', archetype: 'heroic_256', actionId: 'walk', layout: '1x2', background: 'transparent' });
  assert.equal(p1x2.settings.aspectRatio, '4:3');
  assert.equal(p1x2.settings.nb3.imageSize, '2K');

  const p1x4 = buildPrompt({ channel: 'A', kind: 'action', archetype: 'heroic_256', actionId: 'walk', layout: '1x4', background: 'transparent' });
  assert.equal(p1x4.settings.aspectRatio, '16:9');
  assert.equal(p1x4.settings.nb3.imageSize, '4K');

  // 1K 4:3 exact 4x pitch flags lowPitchAlert: true
  const lowAlpha = extractNb3(makeHeroic256_1x2(TRANSPARENT, 4, BLUE), { archetype: 'heroic_256', layout: 'auto' });
  assert.equal(lowAlpha.layout, '1x2');
  assert.equal(lowAlpha.backgroundMode, 'alpha');
  assert.equal(lowAlpha.lowPitchAlert, true);
  assert.deepEqual(lowAlpha.nativePitch, [4, 4]);
  assert.deepEqual([lowAlpha.strip.width, lowAlpha.strip.height], [512, 256]);
  assert.equal(lowAlpha.floatingFootAlert, false);
  assert.equal(lowAlpha.leak_pct, 0);

  // 2K+ 4:3 8x pitch clears lowPitchAlert
  const hiMag = extractNb3(makeHeroic256_1x2(PURE_MAGENTA, 8, BLUE), { archetype: 'heroic_256', layout: 'auto' });
  assert.equal(hiMag.layout, '1x2');
  assert.equal(hiMag.backgroundMode, 'magenta');
  assert.equal(hiMag.lowPitchAlert, false);
  assert.deepEqual([hiMag.strip.width, hiMag.strip.height], [512, 256]);

  // 1x4 4K 8x pitch (4096x2304)
  const cfg1x4 = ARCH_GRID.heroic_256;
  const img1x4 = makeImage(cfg1x4.grid[0] * 8, cfg1x4.grid[1] * 8, TRANSPARENT);
  for (let f = 0; f < 4; f += 1) {
    const cx = cfg1x4.centers[f]!;
    const bottom = cfg1x4.base_y;
    const top = bottom - 159;
    for (let vy = top; vy <= bottom; vy += 1) {
      for (let vx = cx - 20; vx <= cx + 20; vx += 1) {
        const color = vx === cx - 20 || vx === cx + 20 || vy === top || vy === bottom ? BLACK : BLUE;
        paintRect(img1x4, vx * 8, vy * 8, (vx + 1) * 8 - 1, (vy + 1) * 8 - 1, color);
      }
    }
  }
  const res1x4 = extractNb3(img1x4, { archetype: 'heroic_256', layout: 'auto' });
  assert.equal(res1x4.layout, '1x4');
  assert.equal(res1x4.backgroundMode, 'alpha');
  assert.equal(res1x4.lowPitchAlert, false);
  assert.deepEqual([res1x4.strip.width, res1x4.strip.height], [1024, 256]);

  // 2-frame floatingFootAlert triggers when either frame drifts vertically >1px
  const lifted1x2 = makeImage(cfg1x2.grid[0] * 4, cfg1x2.grid[1] * 4, TRANSPARENT);
  for (let f = 0; f < 2; f += 1) {
    const cx = cfg1x2.centers[f]!;
    const bottom = cfg1x2.base_y - (f === 1 ? 3 : 0);
    const top = bottom - 159;
    for (let vy = top; vy <= bottom; vy += 1) {
      for (let vx = cx - 20; vx <= cx + 20; vx += 1) {
        paintRect(lifted1x2, vx * 4, vy * 4, (vx + 1) * 4 - 1, (vy + 1) * 4 - 1, BLUE);
      }
    }
  }
  assert.equal(extractNb3(lifted1x2, { archetype: 'heroic_256', layout: '1x2' }).floatingFootAlert, true);
});
