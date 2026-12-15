/**
 * MIT License
 *
 * Copyright (c) 2026 PXS Lab contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 *
 * Deterministic layered vector renderer for the POC B showcase concept: a
 * full-body six-pillar vanguard (cape, legs, torso, arms, head, sword/shield),
 * rasterised with analytic anti-aliased coverage in transparent RGBA.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import type { RGBA } from '@pxs-gen/protocol';

import { encodePng, lStarOf, makePocPalette, parseCliArgs, sha256, toneAtLStar, type PocPalette, type PocPaletteSlot, type RgbaImage } from '../lib.ts';

const CONCEPT_SIZE = 1024;

export const CONCEPT_SLOTS: readonly string[] = [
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

export const CONCEPT_PALETTE: PocPalette = makePocPalette('concept-six-pillar', 'Six-Pillar Vanguard Concept', {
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

type ColorFn = (x: number, y: number) => RGBA;

function ramp(slot: string): PocPaletteSlot['ramp'] {
  return CONCEPT_PALETTE.slots[slot].ramp;
}

function foldTone(slot: string): RGBA {
  const mid = CONCEPT_PALETTE.slots[slot].baseColor;
  return toneAtLStar(mid, lStarOf(mid) - 21);
}

function weave(a: RGBA, b: RGBA, period = 11, slope = 0.5): ColorFn {
  return (x, y) => ((Math.floor((x + y * slope) / period) & 1) === 0 ? a : b);
}

class IllustrationCanvas {
  readonly width = CONCEPT_SIZE;
  readonly height = CONCEPT_SIZE;
  readonly rgba = new Uint8Array(CONCEPT_SIZE * CONCEPT_SIZE * 4);
  readonly families = new Set<string>();

  private blend(x: number, y: number, color: RGBA, coverage: number, family: string): void {
    if (coverage <= 0 || x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    this.families.add(family);
    const offset = (y * this.width + x) * 4;
    const dstA = this.rgba[offset + 3] / 255;
    const srcA = Math.min(1, coverage) * (color[3] / 255);
    const outA = srcA + dstA * (1 - srcA);
    if (outA <= 0) return;
    for (let channel = 0; channel < 3; channel += 1) {
      const value = (color[channel] * srcA + this.rgba[offset + channel] * dstA * (1 - srcA)) / outA;
      this.rgba[offset + channel] = Math.max(0, Math.min(255, Math.round(value)));
    }
    this.rgba[offset + 3] = Math.max(0, Math.min(255, Math.round(outA * 255)));
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, color: RGBA | ColorFn, family: string): void {
    const x0 = Math.max(0, Math.floor(cx - rx - 1));
    const x1 = Math.min(this.width - 1, Math.ceil(cx + rx + 1));
    const y0 = Math.max(0, Math.floor(cy - ry - 1));
    const y1 = Math.min(this.height - 1, Math.ceil(cy + ry + 1));
    const minR = Math.min(rx, ry);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        const q = Math.sqrt(nx * nx + ny * ny);
        const coverage = Math.max(0, Math.min(1, 0.5 - (q - 1) * minR));
        if (coverage <= 0) continue;
        this.blend(x, y, typeof color === 'function' ? color(x, y) : color, coverage, family);
      }
    }
  }

  polygon(points: ReadonlyArray<readonly [number, number]>, color: RGBA | ColorFn, family: string): void {
    let minX = this.width;
    let minY = this.height;
    let maxX = 0;
    let maxY = 0;
    for (const [px, py] of points) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    const x0 = Math.max(0, Math.floor(minX) - 1);
    const x1 = Math.min(this.width - 1, Math.ceil(maxX) + 1);
    const y0 = Math.max(0, Math.floor(minY) - 1);
    const y1 = Math.min(this.height - 1, Math.ceil(maxY) + 1);
    const inside = (x: number, y: number): boolean => {
      let hit = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
        const [xi, yi] = points[i];
        const [xj, yj] = points[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
      }
      return hit;
    };
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        let hits = 0;
        for (let sy = 0; sy < 2; sy += 1) {
          for (let sx = 0; sx < 2; sx += 1) {
            if (inside(x + (sx + 0.5) / 2, y + (sy + 0.5) / 2)) hits += 1;
          }
        }
        if (hits === 0) continue;
        this.blend(x, y, typeof color === 'function' ? color(x, y) : color, hits / 4, family);
      }
    }
  }

  capsule(x0: number, y0: number, x1: number, y1: number, radius: number, color: RGBA | ColorFn, family: string): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const lengthSq = dx * dx + dy * dy;
    const minX = Math.max(0, Math.floor(Math.min(x0, x1) - radius - 1));
    const maxX = Math.min(this.width - 1, Math.ceil(Math.max(x0, x1) + radius + 1));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1) - radius - 1));
    const maxY = Math.min(this.height - 1, Math.ceil(Math.max(y0, y1) + radius + 1));
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const px = x + 0.5 - x0;
        const py = y + 0.5 - y0;
        const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / lengthSq));
        const dist = Math.hypot(px - dx * t, py - dy * t);
        const coverage = Math.max(0, Math.min(1, radius - dist + 0.5));
        if (coverage <= 0) continue;
        this.blend(x, y, typeof color === 'function' ? color(x, y) : color, coverage, family);
      }
    }
  }

  dashedPolyline(points: ReadonlyArray<readonly [number, number]>, radius: number, dash: number, gap: number, color: RGBA, family: string): void {
    const lengths: number[] = [];
    let total = 0;
    for (let i = 1; i < points.length; i += 1) {
      const length = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
      lengths.push(length);
      total += length;
    }
    const at = (distance: number): [number, number] => {
      let remaining = Math.max(0, Math.min(total, distance));
      for (let i = 1; i < points.length; i += 1) {
        const length = lengths[i - 1];
        if (remaining <= length || i === points.length - 1) {
          const t = length === 0 ? 0 : Math.min(1, remaining / length);
          return [points[i - 1][0] + (points[i][0] - points[i - 1][0]) * t, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * t];
        }
        remaining -= length;
      }
      return [points[points.length - 1][0], points[points.length - 1][1]];
    };
    for (let start = 0; start < total; start += dash + gap) {
      const end = Math.min(total, start + dash);
      const steps = Math.max(1, Math.ceil((end - start) / 24));
      let previous = at(start);
      for (let step = 1; step <= steps; step += 1) {
        const next = at(start + ((end - start) * step) / steps);
        this.capsule(previous[0], previous[1], next[0], next[1], radius, color, family);
        previous = next;
      }
    }
  }
}

function stud(
  canvas: IllustrationCanvas,
  cx: number,
  cy: number,
  radius: number,
  slot: string,
  light: boolean,
  family: string,
): void {
  const tones = ramp(slot);
  canvas.ellipse(cx, cy, radius, radius, light ? tones.light : tones.mid, family);
}

export function renderConceptIllustration(): { image: RgbaImage; families: string[] } {
  const canvas = new IllustrationCanvas();
  const torso = ramp('torso');
  const cape = ramp('cape');
  const legs = ramp('legs');
  const arms = ramp('arms');
  const skin = ramp('skin');
  const hair = ramp('hair');
  const eye = ramp('eye');
  const metal = ramp('metal');
  const gold = ramp('gold');
  const gem = ramp('gem');

  // Two-scale weave: a 22-px coarse band carries shade 1/3 at 128, while the
  // 9-px fine lattice breaks 2x2 uniform blocks at 256.
  const surface = (slot: string, slope = 0.35): ColorFn => {
    const tones = ramp(slot);
    const mid = CONCEPT_PALETTE.slots[slot].baseColor;
    const hi = toneAtLStar(mid, lStarOf(mid) + 19);
    const lo = tones.dark;
    return (x, y) => {
      const fine = Math.floor((x - y * 0.5) / 9) & 1;
      if (fine === 0) return tones.mid;
      const coarse = Math.floor((x + y * slope) / 22) & 1;
      return coarse === 0 ? hi : lo;
    };
  };

  // 1. Cape (cloth) behind the body, back-to-front slot order.
  canvas.polygon(
    [
      [340, 320], [684, 320], [744, 500], [792, 720], [770, 884], [704, 856], [652, 906],
      [584, 862], [512, 912], [440, 862], [372, 906], [320, 856], [254, 884], [232, 720], [280, 500],
    ],
    surface('cape'),
    'cloth',
  );
  // Raised collar wings behind the shoulders, outside the face region.
  for (const mirror of [false, true]) {
    const flip = (x: number): number => (mirror ? 1024 - x : x);
    canvas.polygon([[380, 330], [340, 240], [292, 156], [268, 210], [300, 300], [330, 360]].map(([x, y]) => [flip(x), y] as const), surface('cape', 0.3), 'cloth');
    canvas.polygon([[350, 320], [318, 250], [300, 270], [320, 350]].map(([x, y]) => [flip(x), y] as const), cape.light, 'cloth');
  }
  // Metal wing ornaments with gold trim.
  for (const mirror of [false, true]) {
    const flip = (x: number): number => (mirror ? 1024 - x : x);
    const wing: ReadonlyArray<readonly [number, number]> = [
      [372, 344], [330, 262], [258, 196], [196, 150], [246, 132], [318, 178], [366, 252],
    ];
    canvas.polygon(wing.map(([x, y]) => [flip(x), y] as const), surface('metal', 0.3), 'metal');
    canvas.capsule(flip(292), 150, flip(352), 318, 12, surface('gold', 0.25), 'hardware');
    canvas.ellipse(flip(236), 160, 16, 16, gem.mid, 'hardware');
  }
  for (const fold of [
    [[372, 360], [336, 530], [300, 720], [286, 842]],
    [[430, 370], [414, 560], [400, 760], [398, 846]],
    [[596, 370], [612, 560], [626, 760], [626, 846]],
    [[654, 360], [690, 530], [724, 720], [738, 842]],
  ] as ReadonlyArray<ReadonlyArray<readonly [number, number]>>) {
    canvas.dashedPolyline(fold, 8, 20, 10, foldTone('cape'), 'cloth');
  }
  // Solid light/dark cape panels keep three shades at 48.
  canvas.polygon([[300, 370], [332, 370], [312, 700], [272, 860], [248, 850], [280, 692]], cape.light, 'cloth');
  canvas.polygon([[700, 370], [732, 370], [754, 690], [770, 842], [742, 852], [724, 700]], cape.dark, 'cloth');

  // 2. Legs (cloth) and boots/legs gear.
  for (const [legX, side] of [[450, -1], [574, 1]] as const) {
    canvas.ellipse(legX, 712, 54, 152, surface('legs', side * 0.35), 'cloth');
    canvas.ellipse(legX + side * 6, 884, 66, 44, surface('arms', 0.3), 'leather');
    canvas.ellipse(legX + side * 6, 906, 46, 24, surface('metal', 0.4), 'metal');
    // Knee plates.
    canvas.ellipse(legX, 686, 40, 32, surface('metal', 0.3), 'metal');
    canvas.ellipse(legX, 686, 24, 18, surface('gold', 0.2), 'hardware');
    canvas.dashedPolyline([[legX, 728], [legX + side * 4, 790], [legX + side * 2, 836]], 7, 20, 10, foldTone('legs'), 'cloth');
    stud(canvas, legX, 770, 7, 'gold', true, 'hardware');
    stud(canvas, legX - 14, 806, 7, 'gold', false, 'hardware');
    stud(canvas, legX + 14, 806, 7, 'gold', false, 'hardware');
  }

  // 3. Torso tunic (cloth) with weave, belt and chest armour.
  canvas.polygon(
    [[382, 330], [642, 330], [664, 470], [654, 596], [372, 596], [358, 470]],
    surface('torso'),
    'cloth',
  );
  canvas.polygon([[398, 360], [424, 360], [440, 556], [410, 556]], torso.light, 'cloth');
  canvas.polygon([[602, 360], [628, 360], [628, 556], [596, 556]], torso.dark, 'cloth');
  canvas.polygon(
    [[360, 556], [664, 556], [670, 608], [354, 608]],
    surface('arms', 0.25),
    'leather',
  );
  // Belt studs and large buckle emblem.
  for (let index = 0; index < 7; index += 1) {
    const bx = 398 + index * 38;
    if (bx > 478 && bx < 548) continue;
    stud(canvas, bx, 582, 7, 'gold', index % 2 === 0, 'hardware');
  }
  canvas.ellipse(512, 582, 36, 28, surface('gold', 0.2), 'hardware');
  canvas.ellipse(512, 582, 17, 14, gem.mid, 'hardware');
  canvas.ellipse(508, 578, 6, 5, gem.highlight, 'hardware');
  // Chest armour: pauldrons and emblem.
  canvas.ellipse(384, 358, 60, 46, surface('metal', 0.35), 'metal');
  canvas.ellipse(640, 358, 60, 46, surface('metal', -0.35), 'metal');
  canvas.polygon([[352, 334], [392, 318], [420, 352], [396, 372], [364, 360]], metal.light, 'metal');
  canvas.polygon([[654, 334], [616, 318], [608, 380], [640, 388], [672, 372]], metal.dark, 'metal');
  canvas.ellipse(384, 358, 42, 30, surface('gold', 0.25), 'hardware');
  canvas.ellipse(640, 358, 42, 30, surface('gold', -0.25), 'hardware');
  canvas.polygon([[512, 420], [554, 470], [512, 522], [470, 470]], surface('metal', 0.5), 'metal');
  canvas.polygon([[512, 442], [536, 470], [512, 498], [488, 470]], surface('gem', 0.3), 'hardware');
  canvas.ellipse(506, 464, 7, 6, gem.highlight, 'hardware');
  for (let index = 0; index < 4; index += 1) {
    const sx = index < 2 ? 416 + index * 22 : 564 + (index - 2) * 22;
    stud(canvas, sx, 492, 7, 'gold', index % 2 === 0, 'hardware');
  }

  // 4. VFX: floating ember above the shield.
  canvas.ellipse(842, 138, 22, 22, surface('gem', 0.4), 'gem');
  canvas.ellipse(836, 132, 9, 8, gem.highlight, 'gem');

  // 5. Weapon: arming sword in the right hand.
  canvas.polygon([[794, 156], [830, 142], [846, 446], [806, 462]], surface('metal', 0.25), 'metal');
  canvas.polygon([[800, 166], [826, 156], [840, 440], [824, 446], [812, 300]], metal.light, 'metal');
  canvas.polygon([[830, 150], [838, 148], [848, 444], [840, 446]], metal.dark, 'metal');
  canvas.capsule(802, 462, 840, 452, 15, surface('gold', 0.3), 'hardware');
  canvas.capsule(804, 470, 780, 558, 12, surface('arms', 0.2), 'leather');
  canvas.ellipse(776, 570, 20, 18, surface('gold', 0.3), 'hardware');
  canvas.ellipse(772, 566, 8, 7, gold.highlight, 'hardware');

  // 6. Arms (cloth sleeves) and hands.
  canvas.capsule(398, 392, 326, 528, 32, surface('torso', 0.4), 'cloth');
  canvas.capsule(628, 392, 730, 512, 32, surface('torso', -0.4), 'cloth');
  canvas.ellipse(316, 562, 28, 26, surface('skin', 0.3), 'skin');
  canvas.ellipse(774, 556, 30, 28, surface('skin', -0.3), 'skin');
  // 7. Arms gear: bracers with gold studs.
  canvas.capsule(340, 500, 320, 540, 34, surface('metal', 0.35), 'metal');
  canvas.capsule(712, 492, 752, 522, 34, surface('metal', -0.35), 'metal');
  canvas.capsule(340, 518, 330, 538, 6, surface('gold', 0.2), 'hardware');
  canvas.capsule(716, 508, 734, 520, 6, surface('gold', 0.2), 'hardware');
  stud(canvas, 336, 502, 8, 'gold', true, 'hardware');
  stud(canvas, 722, 494, 8, 'gold', false, 'hardware');

  // 8. Head, neck, ears and readable face.
  canvas.ellipse(512, 344, 42, 38, surface('skin', 0.2), 'skin');
  canvas.ellipse(512, 228, 80, 94, surface('skin'), 'skin');
  // Solid cheek/jaw shading bands keep skin shades at every tier.
  canvas.ellipse(452, 242, 26, 58, skin.light, 'skin');
  canvas.ellipse(574, 246, 26, 56, skin.dark, 'skin');
  canvas.ellipse(434, 240, 16, 26, skin.dark, 'skin');
  canvas.ellipse(590, 240, 16, 26, skin.dark, 'skin');
  // Eyes, brows, nose, mouth and cheeks.
  canvas.ellipse(478, 222, 21, 14, eye.highlight, 'skin');
  canvas.ellipse(546, 222, 21, 14, eye.highlight, 'skin');
  canvas.ellipse(482, 225, 12, 12, eye.dark, 'skin');
  canvas.ellipse(542, 225, 12, 12, eye.dark, 'skin');
  canvas.ellipse(486, 221, 5, 5, eye.highlight, 'skin');
  canvas.ellipse(546, 221, 5, 5, eye.highlight, 'skin');
  canvas.capsule(456, 194, 498, 188, 7, hair.dark, 'hair');
  canvas.capsule(526, 188, 568, 194, 7, hair.dark, 'hair');
  canvas.ellipse(512, 252, 11, 18, skin.dark, 'skin');
  canvas.ellipse(508, 246, 5, 8, skin.light, 'skin');
  canvas.ellipse(512, 288, 28, 10, torso.dark, 'skin');
  canvas.ellipse(458, 264, 19, 11, skin.dark, 'skin');
  canvas.ellipse(566, 264, 19, 11, skin.dark, 'skin');

  // 9. Hair: swept crown, side locks and braids outside the face region.
  canvas.ellipse(512, 168, 94, 74, surface('hair', 0.4), 'hair');
  for (const mirror of [false, true]) {
    const flip = (x: number): number => (mirror ? 1024 - x : x);
    canvas.ellipse(flip(330), 208, 38, 54, surface('hair', mirror ? 0.3 : -0.3), 'hair');
    canvas.capsule(flip(352), 236, flip(318), 330, 18, surface('hair', 0.3), 'hair');
    canvas.capsule(flip(332), 170, flip(316), 250, 9, hair.light, 'hair');
  }
  canvas.polygon([[426, 170], [598, 170], [590, 206], [548, 186], [512, 200], [470, 186], [434, 208]], surface('hair', 0.3), 'hair');
  canvas.capsule(434, 186, 410, 310, 22, surface('hair', 0.4), 'hair');
  canvas.capsule(590, 186, 614, 310, 22, surface('hair', -0.4), 'hair');
  canvas.capsule(462, 132, 498, 174, 7, hair.highlight, 'hair');
  canvas.capsule(540, 128, 562, 176, 6, hair.light, 'hair');

  // 10. Helmet: circlet with gold trim, gem and wings.
  canvas.capsule(440, 158, 584, 158, 13, surface('metal', 0.2), 'metal');
  canvas.capsule(444, 146, 580, 146, 6, surface('gold', 0.2), 'hardware');
  canvas.polygon([[430, 156], [382, 118], [398, 164], [428, 172]], surface('metal', 0.3), 'metal');
  canvas.polygon([[594, 156], [642, 118], [626, 164], [596, 172]], surface('metal', -0.3), 'metal');
  canvas.ellipse(512, 154, 20, 20, surface('gem', 0.3), 'hardware');
  canvas.ellipse(507, 149, 8, 7, gem.highlight, 'hardware');
  stud(canvas, 470, 158, 8, 'gold', true, 'hardware');
  stud(canvas, 554, 158, 8, 'gold', false, 'hardware');

  // 11. Offhand shield: metal rim, cape-blue field, gold boss and rivets.
  canvas.polygon(
    [[300, 356], [398, 400], [408, 520], [344, 640], [300, 678], [256, 640], [192, 520], [202, 400]],
    surface('metal', 0.3),
    'metal',
  );
  canvas.polygon(
    [[300, 386], [374, 420], [382, 516], [332, 612], [300, 640], [268, 612], [218, 516], [226, 420]],
    surface('cape', 0.4),
    'cloth',
  );
  canvas.capsule(300, 420, 300, 606, 8, surface('gold', 0.2), 'hardware');
  canvas.ellipse(300, 520, 34, 34, surface('gold', 0.3), 'hardware');
  canvas.ellipse(300, 520, 17, 17, surface('gem', 0.3), 'hardware');
  canvas.ellipse(294, 514, 7, 6, gem.highlight, 'hardware');
  for (const [rx, ry] of [[246, 430], [354, 430], [242, 560], [358, 560], [300, 404], [300, 636]] as const) {
    stud(canvas, rx, ry, 8, 'gold', true, 'hardware');
  }

  return {
    image: { width: canvas.width, height: canvas.height, rgba: canvas.rgba },
    families: [...canvas.families].sort(),
  };
}

function assertConcept(image: RgbaImage, families: readonly string[]): void {
  if (image.width !== CONCEPT_SIZE || image.height !== CONCEPT_SIZE) {
    throw new Error(`concept must be ${CONCEPT_SIZE}x${CONCEPT_SIZE}, got ${image.width}x${image.height}`);
  }
  let transparent = 0;
  let partial = 0;
  for (let offset = 3; offset < image.rgba.length; offset += 4) {
    const alpha = image.rgba[offset];
    if (alpha === 0) transparent += 1;
    else if (alpha < 255) partial += 1;
  }
  if (transparent === 0) throw new Error('concept background must be alpha-transparent');
  if (partial === 0) throw new Error('concept must be anti-aliased (found no partial-alpha pixels)');
  if (families.length < 3) throw new Error(`concept must use at least 3 material families, got ${families.join(', ')}`);
}

function main(): void {
  const args = parseCliArgs(process.argv.slice(2));
  const out = args.out;
  if (!out) throw new Error('Usage: node scripts/aesthetic-poc/concept/author-concept.ts --out <png>');
  const { image, families } = renderConceptIllustration();
  assertConcept(image, families);
  const bytes = encodePng(image.width, image.height, image.rgba);
  const target = resolve(out);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, bytes);
  console.log(`sha256=${sha256(bytes)} families=${families.join(',')} side=${image.width}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 2;
  }
}
