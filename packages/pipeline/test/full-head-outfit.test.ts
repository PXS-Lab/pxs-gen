import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { encodePng } from '../src/png.ts';
import { ARCH_GRID } from '../src/extract.ts';
import { closeFullHeadSeam, occludeFullHeadBase } from '../src/full-head-outfit.ts';
import type { ActionSpec } from '../src/ik-emitter.ts';
import { composeRigFrame, type GearSprite, type HairLayerSprites, type RgbaSprite } from '../src/rig-compositor.ts';
import { SIDE_CHIBI_64_PROFILE } from '../src/rig-profile.ts';
import { compileRigCharacter, renderOutfitLayer, type SerializedActionSingle } from '../src/rig-pipeline.ts';

const RED = [255, 0, 0, 255] as const;
const GREEN = [0, 255, 0, 255] as const;
const BLUE = [0, 0, 255, 255] as const;
const YELLOW = [255, 255, 0, 255] as const;
const MAGENTA = [255, 0, 255, 255] as const;
const CYAN = [0, 255, 255, 255] as const;
const WHITE = [255, 255, 255, 255] as const;
const CLEAR = [0, 0, 0, 0] as const;

function blank(cell: number): RgbaSprite {
  return { width: cell, height: cell, rgba: new Uint8Array(cell * cell * 4) };
}

function paint(img: RgbaSprite, x: number, y: number, color: readonly [number, number, number, number]): void {
  img.rgba.set(color, (y * img.width + x) * 4);
}

function pixel(img: RgbaSprite, x: number, y: number): number[] {
  const p = (y * img.width + x) * 4;
  return [...img.rgba.slice(p, p + 4)];
}

function solid(cell: number, color: readonly [number, number, number, number]): RgbaSprite {
  const img = blank(cell);
  for (let y = 0; y < cell; y += 1) for (let x = 0; x < cell; x += 1) paint(img, x, y, color);
  return img;
}

test('closeFullHeadSeam fills only the supported collar envelope and is a no-op outside valid neck cuts', () => {
  const cell = 16;
  const out = blank(cell);
  const baseFrame = blank(cell);
  // Collar cut row at neckCut=8 spans x=7..8; a top-row hole at (7,7) and a support pixel at (6,8).
  paint(out, 7, 8, RED);
  paint(out, 8, 8, RED);
  paint(out, 8, 7, GREEN);
  paint(baseFrame, 6, 8, GREEN);
  // Opaque base outside the connected envelope must not be pulled in.
  paint(baseFrame, 4, 8, GREEN);
  const before = new Uint8Array(out.rgba);

  closeFullHeadSeam(out, baseFrame, 8, cell);

  assert.deepEqual(pixel(out, 8, 7), [...GREEN], 'existing seam pixels stay intact');
  assert.deepEqual(pixel(out, 7, 7), [...GREEN], 'interior collar hole fills from the nearest seam pixel');
  assert.deepEqual(pixel(out, 6, 8), [...RED], 'base-supported adjacent collar column fills from the nearest seam pixel');
  assert.deepEqual(pixel(out, 4, 8), [...CLEAR], 'base pixels beyond the supported collar envelope are not pulled in');

  // Invalid neck cuts are pure no-ops.
  for (const neckCut of [0, cell, -1, cell + 2]) {
    const copy = { width: cell, height: cell, rgba: new Uint8Array(before) };
    closeFullHeadSeam(copy, baseFrame, neckCut, cell);
    assert.deepEqual(copy.rgba, before, `neckCut=${neckCut} leaves the sprite untouched`);
  }
});

test('occludeFullHeadBase flood-fills connected base head pixels above the neck cut only', () => {
  const cell = 8;
  const neckCut = 4;
  const out = blank(cell);
  const baseFrame = blank(cell);
  paint(out, 3, 1, RED);
  // Connected base head region above neckCut.
  paint(baseFrame, 3, 1, GREEN);
  paint(baseFrame, 3, 2, GREEN);
  paint(baseFrame, 2, 2, GREEN);
  paint(baseFrame, 2, 3, GREEN);
  // Body row at neckCut and below must never be touched.
  paint(baseFrame, 3, 4, GREEN);
  paint(baseFrame, 3, 5, GREEN);
  // Opaque base pixel separated by a transparent base gap stays untouched.
  paint(baseFrame, 6, 1, GREEN);

  occludeFullHeadBase(out, baseFrame, neckCut, cell);

  for (const [x, y] of [[3, 1], [3, 2], [2, 2], [2, 3]] as const) {
    assert.deepEqual(pixel(out, x, y), [...RED], `connected head pixel (${x},${y}) is occluded by the outfit`);
  }
  assert.deepEqual(pixel(out, 4, 1), [...CLEAR], 'transparent base pixels are never filled');
  assert.deepEqual(pixel(out, 6, 1), [...CLEAR], 'disconnected base head pixels are not flood-filled');
  assert.deepEqual(pixel(out, 3, 4), [...CLEAR], 'body row at neckCut is untouched');
  assert.deepEqual(pixel(out, 3, 5), [...CLEAR], 'body rows below neckCut are untouched');

  const noOp = blank(cell);
  paint(noOp, 3, 1, RED);
  const before = new Uint8Array(noOp.rgba);
  occludeFullHeadBase(noOp, baseFrame, 0, cell);
  assert.deepEqual(noOp.rgba, before, 'neckCut=0 is a no-op');
});

test('workspace composeRigFrame honors headOcclude and headgear suppression', () => {
  const cell = 4;
  const base = solid(cell, RED);
  const hair: HairLayerSprites = {
    bangs: solid(cell, YELLOW),
    back: solid(cell, BLUE),
    top: solid(cell, MAGENTA),
  };
  const sockets = {
    head_top: { x: 0, y: 0, z: 0.5, angleDeg: 0, layer: 'front' as const },
    hand_R: { x: 2, y: 2, z: 0.4, angleDeg: 0, layer: 'front' as const },
  };
  const headgear: GearSprite = {
    ...solid(1, WHITE),
    anchor: { x: 0, y: 0 },
    mount: 'headwear',
    hairMode: 'helmet',
  };
  const weapon: GearSprite = {
    ...solid(1, CYAN),
    anchor: { x: 0, y: 0 },
    mount: 'weapon_grip',
    rotateWithSocket: false,
  };

  const top = composeRigFrame({ base, hair, headOcclude: 'top', hairVisibility: { top: true } });
  assert.deepEqual(pixel(top, 0, 0), [...YELLOW], 'headOcclude top hides hair_top even when hairVisibility requests it');
  const full = composeRigFrame({
    base, hair, headOcclude: 'full', hairVisibility: { bangs: true, back: true, top: true },
  });
  assert.deepEqual(pixel(full, 0, 0), [...RED], 'headOcclude full hides every hair layer regardless of manual visibility');

  const suppressed = composeRigFrame({
    base,
    hair,
    sockets,
    attachments: [{ gear: headgear, socket: 'head_top' }, { gear: weapon, socket: 'hand_R' }],
    suppressHeadgear: true,
    hairVisibility: { bangs: false },
  });
  assert.deepEqual(pixel(suppressed, 0, 0), [...MAGENTA], 'suppressed headwear is dropped before hair-mode resolution');
  assert.deepEqual(pixel(suppressed, 1, 1), [...MAGENTA], 'helmet occlusion no longer hides hair_top after suppression');
  assert.deepEqual(pixel(suppressed, 2, 2), [...CYAN], 'non-headwear attachment is preserved');

  const active = composeRigFrame({
    base,
    hair,
    sockets,
    attachments: [{ gear: headgear, socket: 'head_top' }, { gear: weapon, socket: 'hand_R' }],
    hairVisibility: { bangs: false },
  });
  assert.deepEqual(pixel(active, 0, 0), [...WHITE], 'unsuppressed headwear renders');
  assert.deepEqual(pixel(active, 1, 1), [...RED], 'unsuppressed helmet still hides hair_top');
  assert.deepEqual(pixel(active, 2, 2), [...CYAN], 'weapon remains visible');
});

test('compileRigCharacter compiles full_head outfits without neck clipping and serializes coverage metadata', async (t) => {
  const profile = SIDE_CHIBI_64_PROFILE;
  const cell = profile.cell;
  const [gw, gh] = ARCH_GRID.side_chibi_64.grid;
  const scale = 10;
  const width = gw * scale;
  const height = gh * scale;
  const SKIN = [245, 200, 170] as const;
  const BASE = [100, 80, 60] as const;
  const TUNIC = [120, 150, 190] as const;
  const HELMET = [70, 90, 120] as const;
  const INK = [12, 12, 12] as const;

  const makeSheet = (mode: 'base' | 'body' | 'full'): Uint8Array => {
    const rgba = new Uint8Array(width * height * 4);
    for (let i = 0; i < width * height; i += 1) rgba.set([...MAGENTA.slice(0, 3), 255], i * 4);
    const paintCell = (vx: number, vy: number, color: readonly [number, number, number]): void => {
      const x0 = Math.round(vx * scale + 0.5);
      const x1 = Math.round((vx + 1) * scale + 0.5) - 1;
      const y0 = Math.round(vy * scale + 0.5);
      const y1 = Math.round((vy + 1) * scale + 0.5) - 1;
      for (let y = Math.max(0, y0); y <= Math.min(height - 1, y1); y += 1) {
        for (let x = Math.max(0, x0); x <= Math.min(width - 1, x1); x += 1) {
          rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
        }
      }
    };
    for (let f = 0; f < 4; f += 1) {
      const cx = ARCH_GRID.side_chibi_64.centers[f]!;
      const cellPaint = (x: number, y: number, color: readonly [number, number, number]): void => {
        paintCell(cx + x - 32, y + 34, color);
      };
      const box = (x0: number, y0: number, x1: number, y1: number, fill: readonly [number, number, number]): void => {
        for (let y = y0; y <= y1; y += 1) {
          for (let x = x0; x <= x1; x += 1) {
            cellPaint(x, y, x === x0 || x === x1 || y === y0 || y === y1 ? INK : fill);
          }
        }
      };
      if (mode === 'base') {
        box(25, 9, 39, 34, SKIN);
        box(23, 35, 41, 59, BASE);
      } else if (mode === 'full') {
        box(24, 6, 40, 34, HELMET);
        box(23, 35, 41, 59, TUNIC);
      } else {
        box(23, 35, 41, 59, TUNIC);
      }
    }
    return encodePng(width, height, rgba);
  };

  const root = await mkdtemp(join(tmpdir(), 'pxs-full-head-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const basePath = join(root, 'base.png');
  const bodyPath = join(root, 'body.png');
  const fullPath = join(root, 'full.png');
  await writeFile(basePath, makeSheet('base'));
  await writeFile(bodyPath, makeSheet('body'));
  await writeFile(fullPath, makeSheet('full'));

  const idle = JSON.parse(
    await readFile(new URL('../actions/side_chibi_64/idle.json', import.meta.url), 'utf8'),
  ) as ActionSpec;
  const bundle = await compileRigCharacter({
    id: 'full_head_fixture',
    profile,
    actions: [{ id: 'idle', rawPath: basePath, baseRawPath: basePath, keyframes: idle }],
    outfits: [
      { id: 'helm_full', label: 'Helm Full', rawPaths: { idle: fullPath }, coverage: 'full_head' },
      {
        id: 'helm_none',
        label: 'Helm None',
        rawPaths: { idle: fullPath },
        coverage: 'full_head',
        headOcclude: 'none',
        suppressesHeadgear: true,
      },
      { id: 'body_default', label: 'Body Default', rawPaths: { idle: bodyPath } },
      {
        id: 'body_top',
        label: 'Body Top',
        rawPaths: { idle: bodyPath },
        headOcclude: 'top',
        suppressesHeadgear: true,
      },
    ],
    gear: [],
  });

  assert.deepEqual(bundle.outfits.helm_full, {
    id: 'helm_full',
    label: 'Helm Full',
    coverage: 'full_head',
  }, 'full_head defaults omit headOcclude/suppressesHeadgear');
  assert.deepEqual(bundle.outfits.helm_none, {
    id: 'helm_none',
    label: 'Helm None',
    coverage: 'full_head',
    headOcclude: 'none',
  }, 'non-default headOcclude is serialized while default suppression stays omitted');
  assert.deepEqual(bundle.outfits.body_default, {
    id: 'body_default',
    label: 'Body Default',
  }, 'body outfit defaults serialize only id/label');
  assert.deepEqual(bundle.outfits.body_top, {
    id: 'body_top',
    label: 'Body Top',
    headOcclude: 'top',
    suppressesHeadgear: true,
  }, 'body overrides serialize without coverage');

  const view = bundle.actions.idle as SerializedActionSingle;
  const fullSet = view.outfits!.helm_full!;
  const bodySet = view.outfits!.body_default!;
  const fullFrame = renderOutfitLayer(fullSet.frames[0]!, fullSet, 'original');
  const bodyFrame = renderOutfitLayer(bodySet.frames[0]!, bodySet, 'original');
  const opaqueAbove = (sprite: RgbaSprite, maxExclusiveY: number): number => {
    let count = 0;
    for (let y = 0; y < maxExclusiveY; y += 1) {
      for (let x = 0; x < cell; x += 1) {
        if (sprite.rgba[(y * cell + x) * 4 + 3]! >= 128) count += 1;
      }
    }
    return count;
  };
  assert.ok(opaqueAbove(fullFrame, 20) > 0, 'full_head outfit keeps head pixels above the neck cut');
  assert.equal(opaqueAbove(bodyFrame, 20), 0, 'body outfit remains clipped above the neck cut');
});
