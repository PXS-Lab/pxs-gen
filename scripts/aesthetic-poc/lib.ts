import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { canonicalStringify, type RGBA } from '@pxs-gen/protocol';
import { encodePng } from '@pxs-gen/workspace';

export { encodePng };

export interface RgbaImage {
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8Array | Uint8ClampedArray;
}

export interface PocPaletteSlot {
  readonly baseColor: RGBA;
  readonly ramp: {
    readonly deep: RGBA;
    readonly dark: RGBA;
    readonly mid: RGBA;
    readonly light: RGBA;
    readonly highlight: RGBA;
  };
}

export interface PocPalette {
  readonly id: string;
  readonly name: string;
  readonly ink?: RGBA;
  readonly slots: Readonly<Record<string, PocPaletteSlot>>;
}

function toLinear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function fromLinear(value: number): number {
  const clamped = Math.max(0, Math.min(1, value));
  const srgb = clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * clamped ** (1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(srgb * 255)));
}

export function lStarOf(rgba: RGBA): number {
  const y = 0.2126729 * toLinear(rgba[0]) + 0.7151522 * toLinear(rgba[1]) + 0.072175 * toLinear(rgba[2]);
  const epsilon = 216 / 24389;
  const kappa = 24389 / 27;
  return y > epsilon ? 116 * Math.cbrt(y) - 16 : kappa * y;
}

export function toneAtLStar(mid: RGBA, targetL: number): RGBA {
  const clampedL = Math.max(4, Math.min(97, targetL));
  const epsilon = 216 / 24389;
  const kappa = 24389 / 27;
  const yTarget = clampedL > kappa * epsilon ? ((clampedL + 16) / 116) ** 3 : clampedL / kappa;
  const linear = [toLinear(mid[0]), toLinear(mid[1]), toLinear(mid[2])] as const;
  const yMid = 0.2126729 * linear[0] + 0.7151522 * linear[1] + 0.072175 * linear[2];
  const factor = yMid > 0 ? yTarget / yMid : 0;
  return [fromLinear(linear[0] * factor), fromLinear(linear[1] * factor), fromLinear(linear[2] * factor), mid[3]];
}

/** Builds a five-tone ramp around a mid-tone slot centre with fixed CIELAB lightness steps. */
export function makeRampSlot(mid: RGBA): PocPaletteSlot {
  const l = lStarOf(mid);
  const deep = toneAtLStar(mid, l - 26);
  const dark = toneAtLStar(mid, l - 13);
  const light = toneAtLStar(mid, l + 11);
  const highlight = toneAtLStar(mid, l + 21);
  return { baseColor: mid, ramp: { deep, dark, mid, light, highlight } };
}

export function makePocPalette(id: string, name: string, mids: Readonly<Record<string, RGBA>>, ink: RGBA = [18, 20, 30, 255]): PocPalette {
  return {
    id,
    name,
    ink,
    slots: Object.fromEntries(Object.entries(mids).map(([slot, mid]) => [slot, makeRampSlot(mid)])),
  };
}

export function parseCliArgs(argv: readonly string[]): Record<string, string> {
  const args: Record<string, string> = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith('--')) throw new Error(`unexpected argument: ${token}`);
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) throw new Error(`missing value for ${token}`);
    args[token.slice(2)] = value;
    index += 1;
  }
  return args;
}

export function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

export function writeCanonicalJson(file: string, value: unknown): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, canonicalStringify(value));
}

const GUTTER: readonly [number, number, number, number] = [128, 128, 128, 255];

/** Composes equal-sized cells into a labelled-free sheet with 1-px neutral-grey gutters. */
export function composeSheet(rows: readonly (readonly RgbaImage[])[]): RgbaImage {
  const columns = rows[0]?.length ?? 0;
  if (rows.length === 0 || columns === 0) throw new Error('composeSheet requires at least one cell');
  const cellWidth = rows[0][0].width;
  const cellHeight = rows[0][0].height;
  for (const row of rows) {
    if (row.length !== columns) throw new Error('composeSheet requires rectangular rows');
    for (const cell of row) {
      if (cell.width !== cellWidth || cell.height !== cellHeight) throw new Error('composeSheet cells must share dimensions');
    }
  }
  const width = columns * cellWidth + (columns - 1);
  const height = rows.length * cellHeight + (rows.length - 1);
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const rowIndex = Math.floor(y / (cellHeight + 1));
      const columnIndex = Math.floor(x / (cellWidth + 1));
      const localY = y - rowIndex * (cellHeight + 1);
      const localX = x - columnIndex * (cellWidth + 1);
      const isGutter = localY === cellHeight || localX === cellWidth;
      if (isGutter) {
        rgba.set(GUTTER, offset);
        continue;
      }
      const cell = rows[rowIndex][columnIndex];
      const source = (localY * cellWidth + localX) * 4;
      rgba[offset] = cell.rgba[source];
      rgba[offset + 1] = cell.rgba[source + 1];
      rgba[offset + 2] = cell.rgba[source + 2];
      rgba[offset + 3] = cell.rgba[source + 3];
    }
  }
  return { width, height, rgba };
}

const FONT: Readonly<Record<string, readonly string[]>> = {
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '/': ['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  a: ['.###.', '....#', '.####', '#...#', '.####', '.....', '.....'],
  c: ['.....', '.....', '.###.', '#....', '#....', '.###.', '.....'],
  d: ['....#', '....#', '.####', '#...#', '#...#', '.####', '.....'],
  e: ['.....', '.....', '.###.', '#####', '#....', '.###.', '.....'],
  f: ['..##.', '.#...', '####.', '.#...', '.#...', '.#...', '.....'],
  i: ['..#..', '.....', '.##..', '..#..', '..#..', '.###.', '.....'],
  k: ['#....', '#....', '#..#.', '#.#..', '##...', '#.#..', '.....'],
  l: ['.##..', '..#..', '..#..', '..#..', '..#..', '.###.', '.....'],
  t: ['.#...', '.#...', '####.', '.#...', '.#...', '..##.', '.....'],
};

function drawLabel(rgba: Uint8Array, width: number, top: number, stripHeight: number, text: string): void {
  const background: readonly [number, number, number, number] = [24, 26, 34, 255];
  const foreground: readonly [number, number, number, number] = [236, 236, 226, 255];
  for (let y = 0; y < stripHeight; y += 1) {
    for (let x = 0; x < width; x += 1) rgba.set(background, ((top + y) * width + x) * 4);
  }
  const scale = 2;
  const glyphHeight = 7 * scale;
  const textY = top + Math.max(0, Math.floor((stripHeight - glyphHeight) / 2));
  let cursorX = 8;
  for (const char of text) {
    const glyph = FONT[char];
    if (!glyph) throw new Error(`contact-sheet font has no glyph for "${char}"`);
    for (let row = 0; row < 7; row += 1) {
      for (let column = 0; column < 5; column += 1) {
        if (glyph[row][column] !== '#') continue;
        for (let dy = 0; dy < scale; dy += 1) {
          for (let dx = 0; dx < scale; dx += 1) {
            const x = cursorX + column * scale + dx;
            const y = textY + row * scale + dy;
            if (x < 0 || y < top || x >= width || y >= top + stripHeight) continue;
            rgba.set(foreground, (y * width + x) * 4);
          }
        }
      }
    }
    cursorX += 6 * scale;
  }
}

/** 4x enlargement of a sheet with a 16-px label strip above every cell row. */
export function composeContact(sheet: RgbaImage, cellHeight: number, labels: readonly string[]): RgbaImage {
  const rowCount = labels.length;
  const scale = 4;
  const stripHeight = 16;
  const gutter = 1;
  const width = sheet.width * scale;
  const height = sheet.height * scale + rowCount * stripHeight;
  const rgba = new Uint8Array(width * height * 4);
  let targetY = 0;
  for (let row = 0; row < rowCount; row += 1) {
    drawLabel(rgba, width, targetY, stripHeight, labels[row]);
    targetY += stripHeight;
    const sourceTop = row * (cellHeight + gutter);
    const blockHeight = cellHeight * scale;
    for (let y = 0; y < blockHeight; y += 1) {
      const sourceY = sourceTop + Math.floor(y / scale);
      for (let x = 0; x < width; x += 1) {
        const sourceX = Math.floor(x / scale);
        const source = (sourceY * sheet.width + sourceX) * 4;
        const target = ((targetY + y) * width + x) * 4;
        rgba[target] = sheet.rgba[source];
        rgba[target + 1] = sheet.rgba[source + 1];
        rgba[target + 2] = sheet.rgba[source + 2];
        rgba[target + 3] = sheet.rgba[source + 3];
      }
    }
    targetY += blockHeight;
    if (row < rowCount - 1) {
      // Copy the sheet's 1-px gutter row, enlarged 4x.
      const sourceY = sourceTop + cellHeight;
      for (let y = 0; y < gutter * scale; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const sourceX = Math.floor(x / scale);
          const source = (sourceY * sheet.width + sourceX) * 4;
          const target = ((targetY + y) * width + x) * 4;
          rgba[target] = sheet.rgba[source];
          rgba[target + 1] = sheet.rgba[source + 1];
          rgba[target + 2] = sheet.rgba[source + 2];
          rgba[target + 3] = sheet.rgba[source + 3];
        }
      }
      targetY += gutter * scale;
    }
  }
  return { width, height, rgba };
}

