import assert from 'node:assert/strict';
import test from 'node:test';

import type { Pxs2DSymbolDef, RGBA } from '@pxs-gen/protocol';

import {
  ImportError,
  SYMBOL_ALPHABET,
  detectPixelGrid,
  downscaleContrastAware,
  importConceptPng,
  normalizePixelCraft,
  quantizeCielab5Tier,
  snapToGrid,
  srgbToLab,
  type ImportColorMode,
  type ImportErrorCode,
  type RgbaImage,
} from '../src/index.ts';

function rgbaOf(...channels: [number, number, number, number]): RGBA {
  return channels;
}

function imageOf(width: number, height: number, fill: RGBA = [0, 0, 0, 0]): { width: number; height: number; rgba: Uint8Array } {
  const rgba = new Uint8Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) rgba.set(fill, index * 4);
  return { width, height, rgba };
}

function setPixel(image: { width: number; height: number; rgba: Uint8Array }, x: number, y: number, color: RGBA): void {
  image.rgba.set(color, (y * image.width + x) * 4);
}

function expectImportError(code: ImportErrorCode, fn: () => unknown): void {
  assert.throws(fn, (error: unknown) => error instanceof ImportError && error.code === code);
}

function blockImage(size: number, pitch: number, offset: readonly [number, number], antiAlias = false): { width: number; height: number; rgba: Uint8Array } {
  const background: RGBA = [240, 240, 240, 255];
  const image = imageOf(size, size, background);
  const palette: RGBA[] = [
    [220, 60, 60, 255],
    [60, 120, 220, 255],
    [70, 190, 110, 255],
    [230, 190, 70, 255],
    [150, 90, 200, 255],
  ];
  let block = 0;
  for (let by = offset[1]; by + pitch <= size; by += pitch) {
    for (let bx = offset[0]; bx + pitch <= size; bx += pitch) {
      const color = palette[block % palette.length];
      block += 1;
      for (let dy = 0; dy < pitch; dy += 1) {
        for (let dx = 0; dx < pitch; dx += 1) {
          const coverage = antiAlias && (dx === 0 || dy === 0) ? 0.85 : 1;
          setPixel(image, bx + dx, by + dy, [
            Math.round(color[0] * coverage + background[0] * (1 - coverage)),
            Math.round(color[1] * coverage + background[1] * (1 - coverage)),
            Math.round(color[2] * coverage + background[2] * (1 - coverage)),
            255,
          ]);
        }
      }
    }
  }
  return image;
}

function shadeForDeltaL(dL: number): number {
  return dL <= -25 ? 5 : dL <= -8 ? 1 : dL <= 8 ? 2 : dL <= 25 ? 3 : 4;
}

test('SYMBOL_ALPHABET has 190 single UTF-16-unit symbols without dot', () => {
  assert.equal(SYMBOL_ALPHABET.length, 190);
  assert.equal(new Set(SYMBOL_ALPHABET).size, 190);
  for (const symbol of SYMBOL_ALPHABET) {
    assert.equal(symbol.length, 1);
    assert.notEqual(symbol, '.');
  }
  assert.equal(SYMBOL_ALPHABET[0], 'a');
  assert.equal(SYMBOL_ALPHABET[61], '9');
  assert.equal(SYMBOL_ALPHABET[62], String.fromCharCode(0x100));
  assert.equal(SYMBOL_ALPHABET[189], String.fromCharCode(0x17f));
});

test('srgbToLab matches CIELAB reference values', () => {
  const black = srgbToLab([0, 0, 0, 255]);
  assert.ok(Math.abs(black[0]) < 1e-6 && Math.abs(black[1]) < 1e-6 && Math.abs(black[2]) < 1e-6);
  const white = srgbToLab([255, 255, 255, 255]);
  assert.ok(Math.abs(white[0] - 100) < 0.01 && Math.abs(white[1]) < 0.01 && Math.abs(white[2]) < 0.01);
  const red = srgbToLab([255, 0, 0, 255]);
  assert.ok(Math.abs(red[0] - 53.24) < 0.05);
  assert.ok(Math.abs(red[1] - 80.09) < 0.1);
  assert.ok(Math.abs(red[2] - 67.2) < 0.1);
});

test('detectPixelGrid restores pitch/offset, snaps medians, and rejects smooth/borderline images', () => {
  const blocky = blockImage(64, 4, [2, 1]);
  const detected = detectPixelGrid(blocky);
  assert.equal(detected.pitch, 4);
  assert.deepEqual(detected.offset, [2, 1]);
  assert.ok(detected.score >= 0.6, `score ${detected.score}`);
  assert.ok(detected.snapDeviation <= 24, `snapDeviation ${detected.snapDeviation}`);

  const antiAliased = blockImage(64, 4, [2, 1], true);
  const snapped = snapToGrid(antiAliased, 4, [2, 1]);
  assert.equal(snapped.width, 60);
  assert.equal(snapped.height, 60);
  for (let by = 0; by < snapped.height; by += 4) {
    for (let bx = 0; bx < snapped.width; bx += 4) {
      const first: number = (by * snapped.width + bx) * 4;
      for (let dy = 0; dy < 4; dy += 1) {
        for (let dx = 0; dx < 4; dx += 1) {
          const offset: number = ((by + dy) * snapped.width + bx + dx) * 4;
          for (let channel = 0; channel < 4; channel += 1) {
            assert.equal(snapped.rgba[offset + channel], snapped.rgba[first + channel]);
          }
        }
      }
    }
  }

  // Smooth diagonal gradient: edge energy is uniform so S(p) ~= 1/p < 0.60 -> pitch 1.
  const gradient = imageOf(64, 64, [255, 255, 255, 255]);
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      const value = Math.round((x + y) * 2);
      setPixel(gradient, x, y, [value, value, value, 255]);
    }
  }
  const smooth = detectPixelGrid(gradient);
  assert.equal(smooth.pitch, 1);
  assert.deepEqual(smooth.offset, [0, 0]);

  // Periodic pitch-2 blocks are accepted at pitch 2.
  const periodic = imageOf(64, 64);
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      const dark = (Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 0;
      setPixel(periodic, x, y, dark ? [20, 30, 40, 255] : [220, 210, 200, 255]);
    }
  }
  const periodicDetected = detectPixelGrid(periodic);
  assert.equal(periodicDetected.pitch, 2);
  assert.ok(periodicDetected.score >= 0.6);
});

test('downscaleContrastAware is identity at native size and deterministic', () => {
  const native = imageOf(48, 48);
  for (let i = 0; i < 48 * 48; i += 1) setPixel(native, i % 48, Math.floor(i / 48), [(i * 7) & 255, (i * 13) & 255, (i * 17) & 255, 255]);
  const identity = downscaleContrastAware(native, 48);
  assert.deepEqual([...identity.rgba], [...native.rgba]);
  identity.rgba[0] = (identity.rgba[0] + 1) & 255;
  assert.notEqual(identity.rgba[0], native.rgba[0]);

  const source = imageOf(96, 96);
  for (let y = 0; y < 96; y += 1) {
    for (let x = 0; x < 96; x += 1) {
      const opaque = (x - 48) ** 2 + (y - 48) ** 2 <= 40 ** 2;
      setPixel(source, x, y, opaque ? [x * 2, y * 2, 120, 255] : [0, 0, 0, 0]);
    }
  }
  const first = downscaleContrastAware(source, 48);
  const second = downscaleContrastAware(source, 48);
  assert.equal(first.width, 48);
  assert.equal(first.height, 48);
  assert.deepEqual([...first.rgba], [...second.rgba]);
  assert.equal(first.rgba[3], 0);
});

test('quantizeCielab5Tier respects allowedSlots, tie-breaking, transparency and shade bands', () => {
  const centers = { torso: rgbaOf(128, 128, 128, 255), cape: rgbaOf(90, 120, 150, 255) };
  const tied = quantizeCielab5Tier(imageOf(1, 1, [90, 120, 150, 255]), {
    allowedSlots: ['zeta', 'alpha'],
    slotCenters: { zeta: [90, 120, 150, 255], alpha: [90, 120, 150, 255] },
    colorMode: 'palette',
  });
  assert.deepEqual(Object.keys(tied.slotPixelCounts), ['alpha']);

  const restricted = quantizeCielab5Tier(imageOf(2, 1, [90, 120, 150, 255]), {
    allowedSlots: ['torso'],
    slotCenters: centers,
    colorMode: 'palette',
  });
  assert.deepEqual(Object.keys(restricted.slotPixelCounts), ['torso']);
  assert.equal(restricted.grid[0], 'aa');

  const transparent = imageOf(2, 1);
  setPixel(transparent, 0, 0, [128, 128, 128, 127]);
  setPixel(transparent, 1, 0, [128, 128, 128, 128]);
  const transparency = quantizeCielab5Tier(transparent, { allowedSlots: ['torso'], slotCenters: centers, colorMode: 'palette' });
  assert.equal(transparency.grid[0][0], '.');
  assert.notEqual(transparency.grid[0][1], '.');

  const centerL = srgbToLab([128, 128, 128, 255])[0];
  const seen = new Set<number>();
  for (let gray = 0; gray <= 255; gray += 1) {
    const pixel = imageOf(1, 1, [gray, gray, gray, 255]);
    const result = quantizeCielab5Tier(pixel, { allowedSlots: ['torso'], slotCenters: centers, colorMode: 'palette' });
    const symbol = result.symbols[result.grid[0][0]];
    const expected = shadeForDeltaL(srgbToLab([gray, gray, gray, 255])[0] - centerL);
    assert.equal(symbol.shade, expected, `gray ${gray}`);
    assert.equal(symbol.slot, 'torso');
    seen.add(symbol.shade);
  }
  assert.deepEqual([...seen].sort(), [1, 2, 3, 4, 5]);
});

test('palette collapses tones in one bucket while adaptive keeps deterministic CIELAB clusters', () => {
  const centers = { torso: rgbaOf(128, 128, 128, 255) };
  const toneA = rgbaOf(0, 153, 0, 255);
  const toneB = rgbaOf(0, 153, 51, 255);
  const image = imageOf(48, 48);
  for (let y = 0; y < 48; y += 1) {
    for (let x = 0; x < 48; x += 1) setPixel(image, x, y, y < 24 ? toneA : toneB);
  }
  const palette = quantizeCielab5Tier(image, { allowedSlots: ['torso'], slotCenters: centers, colorMode: 'palette' });
  assert.equal(palette.clusters, 1);
  assert.equal(Object.keys(palette.symbols).length, 1);
  const paletteSymbol = Object.values(palette.symbols)[0];
  assert.equal(paletteSymbol.kind, 'color');
  assert.equal(paletteSymbol.rgba, undefined);
  assert.equal(paletteSymbol.slot, 'torso');
  assert.equal(paletteSymbol.shade, 2);

  const adaptive = quantizeCielab5Tier(image, { allowedSlots: ['torso'], slotCenters: centers, colorMode: 'adaptive' });
  assert.equal(adaptive.clusters, 2);
  assert.equal(Object.keys(adaptive.symbols).length, 2);
  const colors = Object.values(adaptive.symbols).map((symbol) => symbol.rgba);
  assert.equal(colors.every((color) => Array.isArray(color) && color.length === 4 && color[3] === 255), true);
  assert.notDeepEqual(colors[0], colors[1]);
  for (const symbol of Object.values(adaptive.symbols)) {
    assert.equal(symbol.slot, 'torso');
    assert.equal(symbol.shade, 2);
  }
  const repeat = quantizeCielab5Tier(image, { allowedSlots: ['torso'], slotCenters: centers, colorMode: 'adaptive' });
  assert.deepEqual(adaptive, repeat);

  // Default colorMode is adaptive when omitted.
  const defaulted = quantizeCielab5Tier(image, { allowedSlots: ['torso'], slotCenters: centers });
  assert.deepEqual(defaulted, adaptive);

  // k = clamp(ceil(diameter / 12), 1, 4): wide bucket clamps to 4 clusters.
  const wide = imageOf(48, 48);
  const wideColors = [
    rgbaOf(0, 102, 255, 255),
    rgbaOf(0, 153, 0, 255),
    rgbaOf(255, 0, 0, 255),
    rgbaOf(255, 0, 255, 255),
  ];
  for (let y = 0; y < 48; y += 1) {
    for (let x = 0; x < 48; x += 1) {
      const quadrant = (y < 24 ? 0 : 2) + (x < 24 ? 0 : 1);
      setPixel(wide, x, y, wideColors[quadrant]);
    }
  }
  const centerL = srgbToLab([128, 128, 128, 255])[0];
  let diameter = 0;
  for (const color of wideColors) {
    const dL = srgbToLab(color)[0] - centerL;
    assert.equal(shadeForDeltaL(dL), 2);
    for (const other of wideColors) diameter = Math.max(diameter, Math.hypot(...srgbToLab(color).map((value, index) => value - srgbToLab(other)[index])));
  }
  assert.ok(diameter > 36, `diameter ${diameter}`);
  const clamped = quantizeCielab5Tier(wide, { allowedSlots: ['torso'], slotCenters: centers, colorMode: 'adaptive' });
  assert.equal(clamped.clusters, 4);
});

test('adaptive quantize bounds clustering to distinct colours on a large flat image', () => {
  const width = 256;
  const height = 256;
  const centers = { torso: rgbaOf(128, 128, 128, 255) };
  const image = imageOf(width, height, [0, 153, 0, 255]);
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) setPixel(image, x, y, [0, 153, 51, 255]);
  }
  const started = performance.now();
  const result = quantizeCielab5Tier(image, { allowedSlots: ['torso'], slotCenters: centers, colorMode: 'adaptive' });
  const elapsed = performance.now() - started;
  assert.ok(elapsed < 1500, `flat 256x256 adaptive took ${elapsed}ms`);
  assert.equal(result.grid.length, height);
  assert.equal(result.slotPixelCounts.torso, width * height);
  assert.equal(Object.values(result.symbols).every((symbol) => symbol.slot === 'torso'), true);
  const repeat = quantizeCielab5Tier(image, { allowedSlots: ['torso'], slotCenters: centers, colorMode: 'adaptive' });
  assert.deepEqual(result, repeat);
});

test('normalizePixelCraft removes spurs, fills L-corners and refuses unstable grids', () => {
  const symbols: Record<string, Pxs2DSymbolDef> = {
    a: { kind: 'color', slot: 'torso', shade: 1 },
    b: { kind: 'color', slot: 'torso', shade: 3 },
    c: { kind: 'color', slot: 'torso', shade: 4 },
  };
  const spurGrid = ['.....', '.aaa.', '.aaa.', '.aaa.', '..a..'];
  const removed = normalizePixelCraft(spurGrid, symbols, { spurPolicy: 'remove', smoothOrphanColorPixels: false });
  assert.equal(removed.spurRemoved, 1);
  assert.equal(removed.grid[4][2], '.');
  assert.equal(removed.grid[3][2], 'a');
  const kept = normalizePixelCraft(spurGrid, symbols, { spurPolicy: 'keep', smoothOrphanColorPixels: false });
  assert.equal(kept.spurRemoved, 0);
  assert.equal(kept.grid[4][2], 'a');

  const cornerGrid = ['.....', '.a...', '..b..', '.....'];
  const filled = normalizePixelCraft(cornerGrid, symbols, { spurPolicy: 'keep', smoothOrphanColorPixels: false });
  assert.ok(filled.lCornerFilled >= 1);
  assert.ok(filled.grid[1][2] === 'a' || filled.grid[2][1] === 'a');

  const diagonal = Array.from({ length: 12 }, (_, row) => `${'.'.repeat(row)}a${'.'.repeat(11 - row)}`);
  const resolved = normalizePixelCraft(diagonal, symbols, { spurPolicy: 'keep', smoothOrphanColorPixels: false });
  assert.ok(resolved.lCornerFilled > 0);
});

test('spur removal skips a protected 1-px catchlight with one opaque neighbour', () => {
  const symbols: Record<string, Pxs2DSymbolDef> = {
    a: { kind: 'color', slot: 'torso', shade: 2, rgba: [100, 100, 100, 255] },
    b: { kind: 'color', slot: 'eye', shade: 4, rgba: [240, 240, 240, 255] },
  };
  const grid = [
    '.....',
    '.aaa.',
    '.aaa.',
    '.aaa.',
    '..b..',
  ];
  const result = normalizePixelCraft(grid, symbols, { spurPolicy: 'remove', smoothOrphanColorPixels: true });
  assert.equal(result.spurRemoved, 0);
  assert.equal(result.grid[4][2], 'b');
  assert.equal(result.orphanProtected, 1);
});

test('protected orphan rules protect eyes/vfx/highlights and smooth low-contrast orphans', () => {
  const symbols: Record<string, Pxs2DSymbolDef> = {
    a: { kind: 'color', slot: 'torso', shade: 2, rgba: [100, 100, 100, 255] },
    b: { kind: 'color', slot: 'eye', shade: 2, rgba: [220, 40, 40, 255] },
    c: { kind: 'color', slot: 'cloth', shade: 2, rgba: [105, 100, 100, 255] },
    d: { kind: 'color', slot: 'vfx', shade: 2, rgba: [101, 100, 100, 255] },
  };
  const grid = [
    'aaaaa',
    'abaaa',
    'aaaaa',
    'aaada',
    'aaaac',
  ];
  const result = normalizePixelCraft(grid, symbols, {
    spurPolicy: 'keep',
    smoothOrphanColorPixels: true,
  });
  assert.equal(result.grid[1][1], 'b', 'high-contrast eye orphan survives');
  assert.equal(result.grid[3][3], 'd', 'vfx orphan survives');
  assert.equal(result.grid[4][4], 'a', 'low-contrast orphan is rewritten to neighbour symbol');
  assert.ok(result.orphanCandidates >= 3);
  assert.equal(result.orphanProtected, 2);
  assert.ok(result.orphanSmoothed >= 1);

  const disabled = normalizePixelCraft(grid, symbols, {
    spurPolicy: 'keep',
    smoothOrphanColorPixels: false,
  });
  assert.equal(disabled.grid[4][4], 'c');
  assert.equal(disabled.orphanSmoothed, 0);
});

test('normalizePixelCraft protects highlight/deep orphans in the head bounding box and rejects unstable corners', () => {
  const symbols: Record<string, Pxs2DSymbolDef> = {
    a: { kind: 'color', slot: 'torso', shade: 2, rgba: [100, 100, 100, 255] },
    e: { kind: 'color', slot: 'hair', shade: 4, rgba: [104, 100, 100, 255] },
  };
  const rows = Array.from({ length: 8 }, () => 'a'.repeat(8).split(''));
  rows[1][3] = 'e';
  rows[5][3] = 'e';
  const result = normalizePixelCraft(rows.map((row) => row.join('')), symbols, {
    spurPolicy: 'keep',
    smoothOrphanColorPixels: true,
  });
  assert.equal(result.grid[1][3], 'e');
  assert.equal(result.grid[5][3], 'a');

  // A diagonal keeps L-corners when the round budget is exhausted.
  const unstable = Array.from({ length: 12 }, (_, row) => `${'.'.repeat(row)}a${'.'.repeat(11 - row)}`);
  expectImportError('IMPORT_NORMALIZE_UNSTABLE', () =>
    normalizePixelCraft(unstable, symbols, { spurPolicy: 'keep', smoothOrphanColorPixels: false, maxRounds: 0 }),
  );
});

test('importConceptPng covers adaptive default, palette mode, report fields, determinism and refusals', () => {
  const centers = {
    torso: rgbaOf(128, 128, 128, 255),
    cape: rgbaOf(60, 90, 180, 255),
  };
  const source = imageOf(96, 96);
  for (let y = 0; y < 96; y += 1) {
    for (let x = 0; x < 96; x += 1) {
      const inside = (x - 48) ** 2 + (y - 48) ** 2 <= 36 ** 2;
      if (!inside) continue;
      const color: RGBA = x < 48 ? [0, 153, 0, 255] : [0, 153, 51, 255];
      setPixel(source, x, y, color);
    }
  }
  const adaptive = importConceptPng(source, { targetSize: 48, allowedSlots: ['torso'], slotCenters: centers });
  assert.equal(adaptive.width, 48);
  assert.equal(adaptive.height, 48);
  assert.equal(adaptive.grid.length, 48);
  assert.equal(adaptive.report.colorMode, 'adaptive');
  assert.equal(adaptive.report.clusters, 2);
  assert.equal(adaptive.report.sourceWidth, 96);
  assert.equal(adaptive.report.sourceHeight, 96);
  assert.equal(adaptive.report.snapped, false);
  assert.equal(adaptive.report.detectedPitch, 1);
  assert.equal(typeof adaptive.report.orphanCandidates, 'number');
  assert.equal(typeof adaptive.report.orphanProtected, 'number');
  assert.equal(typeof adaptive.report.orphanSmoothed, 'number');
  assert.equal(typeof adaptive.report.postCleanLCornerFilled, 'number');
  assert.ok(adaptive.report.opaqueCount > 0);
  assert.equal(adaptive.report.touchesBorder, false);
  assert.equal(Object.values(adaptive.symbols).every((symbol) => Array.isArray(symbol.rgba)), true);

  const repeat = importConceptPng(source, { targetSize: 48, allowedSlots: ['torso'], slotCenters: centers });
  assert.deepEqual(adaptive, repeat);

  const palette = importConceptPng(source, {
    targetSize: 48,
    allowedSlots: ['torso'],
    slotCenters: centers,
    colorMode: 'palette',
  });
  assert.equal(palette.report.colorMode, 'palette');
  assert.equal(palette.report.clusters, 1);
  assert.equal(Object.keys(palette.symbols).length, 1);
  assert.equal(Object.values(palette.symbols)[0].rgba, undefined);

  const spurless = importConceptPng(source, {
    targetSize: 128,
    allowedSlots: ['torso'],
    slotCenters: centers,
    colorMode: 'palette',
  });
  assert.equal(spurless.width, 128);

  expectImportError('IMPORT_INPUT_INVALID', () =>
    importConceptPng({ width: 2, height: 2, rgba: new Uint8Array(4) }, { targetSize: 48, allowedSlots: ['torso'], slotCenters: centers }),
  );
  expectImportError('IMPORT_INPUT_INVALID', () =>
    importConceptPng(source, { targetSize: 64 as unknown as 48, allowedSlots: ['torso'], slotCenters: centers }),
  );
  expectImportError('IMPORT_INPUT_INVALID', () =>
    importConceptPng(source, { targetSize: 48, allowedSlots: [], slotCenters: centers }),
  );
  expectImportError('IMPORT_INPUT_INVALID', () =>
    importConceptPng(source, { targetSize: 48, allowedSlots: ['torso', 'torso'], slotCenters: centers }),
  );
  expectImportError('IMPORT_INPUT_INVALID', () =>
    importConceptPng(source, {
      targetSize: 48,
      allowedSlots: ['torso'],
      slotCenters: centers,
      colorMode: 'posterize' as unknown as ImportColorMode,
    }),
  );
  expectImportError('IMPORT_SLOT_UNDEFINED', () =>
    importConceptPng(source, { targetSize: 48, allowedSlots: ['torso', 'missing'], slotCenters: centers }),
  );
  expectImportError('IMPORT_EMPTY', () =>
    importConceptPng(imageOf(16, 16), { targetSize: 48, allowedSlots: ['torso'], slotCenters: centers }),
  );

  // 191 distinct slots/buckets exhaust the 190-symbol alphabet.
  const slots = Array.from({ length: 191 }, (_, index) => `slot${index}`);
  const slotCenters = Object.fromEntries(
    slots.map((slot, index) => [slot, [(index * 7 + 13) % 256, (index * 29 + 41) % 256, (index * 53 + 89) % 256, 255] as RGBA]),
  );
  const many = imageOf(191, 1);
  slots.forEach((slot, index) => setPixel(many, index, 0, slotCenters[slot]));
  expectImportError('IMPORT_SYMBOL_EXHAUSTED', () =>
    quantizeCielab5Tier(many, { allowedSlots: slots, slotCenters, colorMode: 'palette' }),
  );
});

test('post-clean L-corner pass closes remaining diagonal contacts after smoothing', () => {
  const symbols: Record<string, Pxs2DSymbolDef> = {
    a: { kind: 'color', slot: 'torso', shade: 2, rgba: [100, 100, 100, 255] },
    b: { kind: 'color', slot: 'cloth', shade: 2, rgba: [104, 100, 100, 255] },
  };
  // This grid still has an L-corner after one fill round; the b orphan is smoothed in between.
  const grid = [
    'a..a..a',
    'a.a....',
    '.aa.a..',
    'a.....a',
    '...ba..',
    'aaa...a',
    '.a.a.a.',
  ];
  const result = normalizePixelCraft(grid, symbols, {
    spurPolicy: 'keep',
    smoothOrphanColorPixels: true,
    maxRounds: 1,
  });
  assert.ok(result.orphanSmoothed >= 1);
  assert.ok(result.postCleanLCornerFilled > 0);
});
