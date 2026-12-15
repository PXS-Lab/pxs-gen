import type { RGBA } from '@pxs-gen/protocol';

import { encodePng, makePocPalette } from '../lib.ts';
import type { PocPalette } from '../lib.ts';

export const SYNTHETIC_SLOTS: readonly string[] = [
  'torso',
  'cape',
  'legs',
  'arms',
  'skin',
  'hair',
  'eye',
  'metal',
  'gold',
  'gem',
];

export const SYNTHETIC_PALETTE: PocPalette = makePocPalette('synthetic', 'Synthetic Concept Fixture', {
  torso: [200, 54, 58, 255],
  cape: [56, 104, 206, 255],
  legs: [122, 84, 176, 255],
  arms: [160, 74, 150, 255],
  skin: [232, 174, 130, 255],
  hair: [150, 84, 42, 255],
  eye: [56, 158, 196, 255],
  metal: [132, 146, 170, 255],
  gold: [224, 188, 66, 255],
  gem: [76, 190, 104, 255],
});

export interface SyntheticConceptOptions {
  readonly pitch?: number;
  readonly offset?: readonly [number, number];
  readonly antiAlias?: boolean;
}

const DESIGN = 120;

function paletteTone(slot: string, tone: 'deep' | 'dark' | 'mid' | 'light' | 'highlight'): RGBA {
  return SYNTHETIC_PALETTE.slots[slot].ramp[tone];
}

function blendPixel(rgba: Uint8Array, width: number, x: number, y: number, color: RGBA, coverage: number): void {
  if (coverage <= 0) return;
  const offset = (y * width + x) * 4;
  const dstA = rgba[offset + 3] / 255;
  const srcA = Math.max(0, Math.min(1, coverage)) * (color[3] / 255);
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) return;
  for (let channel = 0; channel < 3; channel += 1) {
    const value = (color[channel] * srcA + rgba[offset + channel] * dstA * (1 - srcA)) / outA;
    rgba[offset + channel] = Math.max(0, Math.min(255, Math.round(value)));
  }
  rgba[offset + 3] = Math.max(0, Math.min(255, Math.round(outA * 255)));
}

interface PaintContext {
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
}

function drawEllipse(
  rgba: Uint8Array,
  size: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: RGBA | ((context: PaintContext) => RGBA),
  antiAlias: boolean,
): void {
  const scale = size / DESIGN;
  const minPixel = Math.min(rx, ry) * scale;
  const x0 = Math.max(0, Math.floor((cx - rx) * scale));
  const x1 = Math.min(size - 1, Math.ceil((cx + rx) * scale));
  const y0 = Math.max(0, Math.floor((cy - ry) * scale));
  const y1 = Math.min(size - 1, Math.ceil((cy + ry) * scale));
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const dx = (x + 0.5) / scale;
      const dy = (y + 0.5) / scale;
      const nx = (dx - cx) / rx;
      const ny = (dy - cy) / ry;
      const q = Math.sqrt(nx * nx + ny * ny);
      const sdfPixels = (q - 1) * minPixel;
      const coverage = antiAlias ? Math.max(0, Math.min(1, 0.5 - sdfPixels)) : q <= 1 ? 1 : 0;
      if (coverage <= 0) continue;
      const paint = typeof color === 'function' ? color({ x, y, dx, dy }) : color;
      blendPixel(rgba, size, x, y, paint, coverage);
    }
  }
}

function rectEllipse(rgba: Uint8Array, size: number, cx: number, cy: number, rx: number, ry: number, color: RGBA | ((context: PaintContext) => RGBA)): void {
  drawEllipse(rgba, size, cx, cy, rx, ry, color, false);
}

function renderSmoothFigure(size: number, antiAlias: boolean): Uint8Array {
  const rgba = new Uint8Array(size * size * 4);
  const torso = SYNTHETIC_PALETTE.slots.torso.ramp;
  const cape = SYNTHETIC_PALETTE.slots.cape.ramp;
  const legs = SYNTHETIC_PALETTE.slots.legs.ramp;
  const arms = SYNTHETIC_PALETTE.slots.arms.ramp;
  const skin = SYNTHETIC_PALETTE.slots.skin.ramp;
  const hair = SYNTHETIC_PALETTE.slots.hair.ramp;
  const eye = SYNTHETIC_PALETTE.slots.eye.ramp;

  // Cape behind the body.
  drawEllipse(rgba, size, 60, 76, 38, 38, ({ x, y, dx }) => {
    if ((x + y) % 2 === 0) return cape.mid;
    return dx < 52 ? cape.light : cape.dark;
  }, antiAlias);

  // Legs and boots.
  drawEllipse(rgba, size, 48, 95, 9, 14, ({ x, y, dx }) => ((x + y) % 2 === 0 ? legs.mid : dx < 48 ? legs.light : legs.dark), antiAlias);
  drawEllipse(rgba, size, 72, 95, 9, 14, ({ x, y, dx }) => ((x + y) % 2 === 0 ? legs.mid : dx < 72 ? legs.light : legs.dark), antiAlias);
  drawEllipse(rgba, size, 47, 106, 10, 5, ({ x, y }) => ((x + y) % 2 === 0 ? arms.mid : arms.dark), antiAlias);
  drawEllipse(rgba, size, 73, 106, 10, 5, ({ x, y }) => ((x + y) % 2 === 0 ? arms.mid : arms.dark), antiAlias);

  // Torso tunic with hatched shades.
  drawEllipse(rgba, size, 60, 58, 26, 23, ({ x, y, dx, dy }) => {
    if (dy > 70) return (x + y) % 2 === 0 ? torso.dark : torso.mid;
    if (dx < 49) return (x + y) % 2 === 0 ? torso.light : torso.mid;
    if (dx > 70) return (x + y) % 2 === 0 ? torso.dark : torso.mid;
    return (x + y) % 2 === 0 ? torso.mid : torso.dark;
  }, antiAlias);

  // Sleeves.
  drawEllipse(rgba, size, 29, 66, 8, 17, ({ x, y }) => ((x + y) % 2 === 0 ? arms.mid : arms.dark), antiAlias);
  drawEllipse(rgba, size, 91, 66, 8, 17, ({ x, y }) => ((x + y) % 2 === 0 ? arms.dark : arms.mid), antiAlias);

  // Fold dashes in garment materials, kept away from the silhouette.
  for (const [fx, fy, frx, fry] of [
    [52, 49, 5.5, 1.6],
    [68, 53, 5.5, 1.6],
    [56, 62, 3.2, 1.3],
    [66, 67, 3.2, 1.3],
    [47, 88, 3.0, 1.3],
    [73, 90, 3.0, 1.3],
    [44, 99, 3.0, 1.2],
    [76, 98, 3.0, 1.2],
    [60, 44, 4.5, 1.4],
    [59, 57, 2.6, 1.2],
    [64, 49, 2.6, 1.2],
    [50, 72, 2.8, 1.2],
    [70, 73, 2.8, 1.2],
  ] as const) {
    drawEllipse(rgba, size, fx, fy, frx, fry, torso.dark, antiAlias);
  }
  for (const [fx, fy, frx, fry] of [
    [52, 30, 2.8, 1.1],
    [68, 33, 2.8, 1.1],
  ] as const) {
    drawEllipse(rgba, size, fx, fy, frx, fry, skin.dark, antiAlias);
  }

  // Hardware clusters across several dot sizes so every tier counts interior blobs.
  const clusters: Array<[number, number, string]> = [
    [46, 57, 'gold'],
    [73, 58, 'metal'],
    [59, 72, 'gem'],
  ];
  const pairs = [['light', 'mid'], ['mid', 'dark'], ['mid', 'light']] as const;
  for (const [cx, cy, slot] of clusters) {
    const ramp = SYNTHETIC_PALETTE.slots[slot].ramp;
    for (let gy = -1; gy <= 1; gy += 1) {
      for (let gx = -1; gx <= 1; gx += 1) {
        const variant = (gx + gy + 2) % 3;
        const radius = variant === 0 ? 0.95 : variant === 1 ? 1.45 : 1.75;
        const pair = pairs[(gx - gy + 2) % 3];
        rectEllipse(rgba, size, cx + gx * 4.2, cy + gy * 4.2, radius, radius, ({ x, y }) => ((x + y) % 2 === 0 ? ramp[pair[0]] : ramp[pair[1]]));
      }
    }
  }
  const goldRamp = SYNTHETIC_PALETTE.slots.gold.ramp;
  rectEllipse(rgba, size, 60, 66, 4.2, 4.2, ({ x, y }) => ((x + y) % 2 === 0 ? goldRamp.mid : goldRamp.light));
  rectEllipse(rgba, size, 60, 66, 2.2, 2.2, goldRamp.light);

  // Head with face, then crown ring and multicoloured jewels.
  drawEllipse(rgba, size, 60, 31, 18, 16, ({ x, y, dx }) => {
    if (dx < 54) return (x + y) % 2 === 0 ? skin.light : skin.mid;
    if (dx > 67) return (x + y) % 2 === 0 ? skin.dark : skin.mid;
    return (x + y) % 2 === 0 ? skin.mid : skin.light;
  }, antiAlias);
  drawEllipse(rgba, size, 32, 32, 3.5, 5, skin.dark, antiAlias);

  // Crown ring joining every jewel to the main silhouette.
  drawEllipse(rgba, size, 60, 19, 38, 6.5, ({ x, y }) => ((x + y) % 2 === 0 ? paletteTone('metal', 'mid') : paletteTone('metal', 'dark')), antiAlias);
  SYNTHETIC_SLOTS.forEach((slot, index) => {
    const ramp = SYNTHETIC_PALETTE.slots[slot].ramp;
    const cx = 26 + index * 7.55;
    drawEllipse(rgba, size, cx, 18, 3.0, 3.0, ({ x, y }) => ((x + y) % 2 === 0 ? ramp.mid : ramp.light), antiAlias);
    drawEllipse(rgba, size, cx - 0.6, 17.2, 1.7, 1.7, index % 2 === 0 ? ramp.highlight : ramp.light, antiAlias);
    if (index % 3 === 0) drawEllipse(rgba, size, cx + 1.2, 19.2, 1.1, 1.1, ramp.dark, antiAlias);
  });

  // Face details: dark eyes with light iris, brows and mouth.
  const dither = (a: RGBA, b: RGBA) => ({ x, y }: PaintContext): RGBA => ((x + y) % 2 === 0 ? a : b);
  drawEllipse(rgba, size, 53, 29, 2.8, 2.0, dither(eye.dark, eye.mid), antiAlias);
  drawEllipse(rgba, size, 67, 29, 2.8, 2.0, dither(eye.dark, eye.mid), antiAlias);
  drawEllipse(rgba, size, 53.7, 28.6, 1.1, 1.0, eye.light, antiAlias);
  drawEllipse(rgba, size, 66.3, 28.6, 1.1, 1.0, eye.light, antiAlias);
  drawEllipse(rgba, size, 53, 25.4, 3.2, 0.8, dither(hair.dark, hair.mid), antiAlias);
  drawEllipse(rgba, size, 67, 25.4, 3.2, 0.8, dither(hair.dark, hair.mid), antiAlias);
  drawEllipse(rgba, size, 60, 38, 3.0, 1.2, dither(eye.dark, eye.mid), antiAlias);
  drawEllipse(rgba, size, 60, 34.5, 1.6, 1.0, dither(skin.dark, skin.mid), antiAlias);
  drawEllipse(rgba, size, 49.5, 34, 3.0, 2.0, dither(skin.dark, skin.mid), antiAlias);
  drawEllipse(rgba, size, 70.5, 34, 3.0, 2.0, dither(skin.dark, skin.mid), antiAlias);

  return rgba;
}

function renderBlockGrid(size: number, pitch: number, offset: readonly [number, number], antiAlias: boolean): Uint8Array {
  const rgba = new Uint8Array(size * size * 4);
  const columns = Math.floor((size - offset[0]) / pitch);
  const rows = Math.floor((size - offset[1]) / pitch);
  if (columns < 1 || rows < 1) throw new Error('syntheticConcept pitch leaves no full blocks');
  for (let cy = 0; cy < rows; cy += 1) {
    for (let cx = 0; cx < columns; cx += 1) {
      if ((cx * 2 + cy * 3) % 5 === 0) continue;
      const slot = SYNTHETIC_SLOTS[(cx * 3 + cy * 7 + ((cx * cy) % 3)) % SYNTHETIC_SLOTS.length];
      const ramp = SYNTHETIC_PALETTE.slots[slot].ramp;
      const color = (cx + cy) % 3 === 0 ? ramp.light : (cx + cy) % 3 === 1 ? ramp.mid : ramp.dark;
      for (let y = 0; y < pitch; y += 1) {
        for (let x = 0; x < pitch; x += 1) {
          const px = offset[0] + cx * pitch + x;
          const py = offset[1] + cy * pitch + y;
          const target = (py * size + px) * 4;
          const coverage = antiAlias && (x === 0 || y === 0) ? 0.85 : 1;
          rgba[target] = Math.round(color[0] * coverage + 255 * (1 - coverage));
          rgba[target + 1] = Math.round(color[1] * coverage + 255 * (1 - coverage));
          rgba[target + 2] = Math.round(color[2] * coverage + 255 * (1 - coverage));
          rgba[target + 3] = Math.round(255 * coverage);
        }
      }
    }
  }
  return rgba;
}

export function syntheticConcept(size = DESIGN, options: SyntheticConceptOptions = {}): Uint8Array {
  if (!Number.isInteger(size) || size < 16 || size > 128) throw new Error('syntheticConcept size must be an integer in 16..128');
  const pitch = options.pitch ?? 1;
  const offset: readonly [number, number] = options.offset ?? [0, 0];
  const antiAlias = options.antiAlias ?? true;
  if (!Number.isInteger(pitch) || pitch < 1) throw new Error('syntheticConcept pitch must be a positive integer');
  const rgba = pitch > 1 ? renderBlockGrid(size, pitch, offset, antiAlias) : renderSmoothFigure(size, antiAlias);
  return encodePng(size, size, rgba);
}
