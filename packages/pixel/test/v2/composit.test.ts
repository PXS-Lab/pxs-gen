import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ACTION_LIB_VERSION,
  BASE_ID,
  COMPOSITOR_PASSES,
  SLOT_ANCHORS,
  type ActionExtension,
  type OutlineStyle,
  type PoseRaster,
  type V2Bundle,
} from '@pxs-gen/protocol';
import { compileV2Character } from '../../src/index.ts';

interface MutablePalette {
  ramps: Record<string, string[]>;
  slotRamps: Record<string, string>;
  vfxRamps?: Record<string, string>;
  outline: OutlineStyle;
  ink: string;
}

interface MutablePart {
  id: string;
  slot: string;
  raster: { default: PoseRaster; poses?: Record<string, PoseRaster> };
  hidesSlots?: string[];
  attackOnly?: boolean;
  vfxId?: string;
}

interface MutableBundle {
  schemaVersion: string;
  id: string;
  base: string;
  actionLib: string;
  palette: MutablePalette;
  parts: Record<string, MutablePart>;
  vfxParts?: Record<string, MutablePart>;
  equipment: Record<string, string>;
  vfx?: Record<string, string>;
  actionExtensions?: ActionExtension[];
  [key: string]: unknown;
}

const INK = [0, 0, 0, 255];
const BODY_SKIN = [209, 160, 122, 255];
const BODY_PRIMARY = [107, 114, 128, 255];
const CLOTH = ['#112233', '#445566', '#778899'];
const CLOTH0 = [17, 34, 51, 255];
const STEEL = ['#aa0000', '#00aa00', '#0000aa'];
const STEEL0 = [170, 0, 0, 255];

function baseBundle(edit: (bundle: MutableBundle) => void = () => {}): V2Bundle {
  const bundle: MutableBundle = {
    schemaVersion: 'pxs-gen/2.0',
    id: 'hero',
    base: BASE_ID,
    actionLib: ACTION_LIB_VERSION,
    palette: {
      ramps: { cloth: [...CLOTH], steel: [...STEEL] },
      slotRamps: {},
      outline: 'classic_ink',
      ink: '#000000',
    },
    parts: {},
    equipment: {},
  };
  edit(bundle);
  return bundle as unknown as V2Bundle; // test builder constructs unvalidated JSON fixtures
}

function singleCellAt(slot: string, x: number, y: number, symbol = '1'): PoseRaster {
  const anchor = (SLOT_ANCHORS as Record<string, readonly [number, number]>)[slot];
  const ox = 32 + anchor[0];
  const oy = 50 + anchor[1];
  const colOffset = x - ox;
  const rowOffset = y - oy;
  const ax = Math.max(0, -colOffset);
  const ay = Math.max(0, -rowOffset);
  const col = colOffset + ax;
  const row = rowOffset + ay;
  const width = Math.max(col + 1, ax + 1);
  const height = Math.max(row + 1, ay + 1);
  const grid: string[] = [];
  for (let r = 0; r < height; r += 1) {
    const line = new Array<string>(width).fill('.');
    if (r === row) line[col] = symbol;
    grid.push(line.join(''));
  }
  return { grid, anchor: [ax, ay] };
}

function addPart(
  bundle: MutableBundle,
  slot: string,
  id: string,
  raster: PoseRaster,
  extra: Partial<Pick<MutablePart, 'hidesSlots' | 'attackOnly' | 'vfxId'>> = {},
  ramp = 'cloth',
): void {
  if (slot === 'vfx') {
    bundle.vfxParts ??= {};
    bundle.vfxParts[id] = { id, slot: 'vfx', raster: { default: raster }, ...extra };
    if (extra.vfxId) {
      bundle.palette.vfxRamps ??= {};
      bundle.palette.vfxRamps[extra.vfxId] = ramp;
      bundle.vfx ??= {};
      bundle.vfx[extra.vfxId] = id;
    }
    return;
  }
  bundle.parts[slot] = { id, slot, raster: { default: raster }, ...extra };
  bundle.palette.slotRamps[slot] = ramp;
}

function equip(bundle: MutableBundle, slot: string, id: string): void {
  bundle.equipment[slot] = id;
}

function pixel(rgba: Uint8ClampedArray, x: number, y: number): number[] {
  const index = (y * 64 + x) * 4;
  return [rgba[index], rgba[index + 1], rgba[index + 2], rgba[index + 3]];
}

function customExtension(overrides: Partial<ActionExtension> = {}): ActionExtension {
  return {
    schemaVersion: 'pxs-action-ext/2.0',
    id: 'probe',
    name: 'Probe',
    loop: false,
    frames: [{ pose: 'default', durationMs: 100 }],
    ...overrides,
  };
}

test('pass order is frozen data and all ten passes are observed in the composite', () => {
  assert.deepEqual([...COMPOSITOR_PASSES], [
    'cape', 'body_merged', 'legs_gear', 'chest', 'vfx',
    'weapon', 'arms_merged', 'head_hair_merged', 'helmet', 'offhand',
  ]);
  const character = compileV2Character(baseBundle());
  const rgba = character.frames.idle.frames[0].rgba;
  let minX = 64;
  let maxX = -1;
  let minY = 64;
  let maxY = -1;
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      if (pixel(rgba, x, y)[3] === 0) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  assert.deepEqual([minX, maxX, minY, maxY], [25, 38, 25, 50]);
});

test('pass 1 cape is drawn behind the merged body pass', () => {
  const input = baseBundle((bundle) => {
    addPart(bundle, 'cape', 'cape_a', {
      grid: [
        '........1',
        '1.......1',
      ],
      anchor: [0, 0],
    });
    equip(bundle, 'cape', 'cape_a');
  });
  const character = compileV2Character(input);
  const rgba = character.frames.idle.frames[0].rgba;
  assert.deepEqual(pixel(rgba, 32, 39), BODY_SKIN, 'arms pass 7 overwrites cape pass 1');
  assert.deepEqual(pixel(rgba, 40, 38), CLOTH0, 'cape visible outside body silhouette');
});

test('pass 2 merges torso/bust/legs, clips torso/bust at the pelvis line and squares bottom corners', () => {
  const input = baseBundle((bundle) => {
    const torsoGrid = new Array<string>(11);
    for (let row = 0; row < torsoGrid.length; row += 1) {
      torsoGrid[row] = row === 9 || row === 10 ? '......1' : '.......';
    }
    bundle.palette.slotRamps.torso = 'cloth';
    bundle.parts.torso = {
      id: 'long-torso',
      slot: 'torso',
      raster: { default: { grid: torsoGrid, anchor: [6, 7] } },
    };
  });
  const rgba = compileV2Character(input).frames.idle.frames[0].rgba;
  // canvas y = 40 + row - 7 = 33 + row; rows 9/10 land at y=42 and y=43; x=32.
  assert.deepEqual(pixel(rgba, 32, 42), CLOTH0, 'cell at the pelvis line survives');
  assert.deepEqual(pixel(rgba, 32, 43), BODY_PRIMARY, 'clipped torso cell reveals legs instead of cloth');

  const base = compileV2Character(baseBundle()).frames.idle.frames[0].rgba;
  // Base legs bottom row occupies x=28,29 and x=32,33 at y=49.
  assert.deepEqual(pixel(base, 28, 50), INK, 'bottom outline under the foot');
  assert.deepEqual(pixel(base, 27, 50), INK, 'square bottom-left corner ink');
  assert.deepEqual(pixel(base, 34, 50), INK, 'square bottom-right corner ink');
});

test('pass 3 legs_gear merges into the leg silhouette outline without an internal seam', () => {
  const input = baseBundle((bundle) => {
    // legs_gear origin (32,45); anchor [7,4], grid 8x5: cells at (30,41) and (25,45).
    addPart(bundle, 'legs_gear', 'greaves', {
      grid: [
        '.....1..',
        '........',
        '........',
        '........',
        '1.......',
      ],
      anchor: [7, 4],
    });
    equip(bundle, 'legs_gear', 'greaves');
  });
  const rgba = compileV2Character(input).frames.idle.frames[0].rgba;
  assert.deepEqual(pixel(rgba, 30, 41), CLOTH0, 'gear removes the body outline seam between the legs');
  assert.deepEqual(pixel(rgba, 31, 41), BODY_PRIMARY, 'torso ownership is preserved where the gear outline merges');
  assert.deepEqual(pixel(rgba, 25, 45), CLOTH0, 'gear cell outside the leg silhouette visible');
  assert.deepEqual(pixel(rgba, 26, 45), BODY_PRIMARY, 'leg cell remains material, no separate gear outline seam');
  assert.deepEqual(pixel(rgba, 24, 45), INK, 'merged leg+gear outline around the gear cell');
});

test('legs_gear merged outline replaces an earlier cape pixel at the outline cell', () => {
  const input = baseBundle((bundle) => {
    addPart(bundle, 'cape', 'cape_a', singleCellAt('cape', 24, 45));
    equip(bundle, 'cape', 'cape_a');
    addPart(bundle, 'legs_gear', 'greaves', singleCellAt('legs_gear', 25, 45));
    equip(bundle, 'legs_gear', 'greaves');
  });
  const rgba = compileV2Character(input).frames.idle.frames[0].rgba;
  assert.deepEqual(pixel(rgba, 25, 45), CLOTH0, 'legs_gear solid cell visible');
  assert.deepEqual(pixel(rgba, 24, 45), INK, 'merged generated outline replaces pass-1 cape ownership');
});

test('pass 4 chest draws over the body and pass 5 vfx sits behind later combat passes', () => {
  const input = baseBundle((bundle) => {
    addPart(bundle, 'chest', 'plate', singleCellAt('chest', 32, 42));
    equip(bundle, 'chest', 'plate');
    // VFX origin (38,39); target (33,37): col - ax = -5 -> ax 5, row - ay = -2 -> ay 2.
    addPart(bundle, 'vfx', 'slash', {
      grid: ['1.....', '......', '......'],
      anchor: [5, 2],
    }, { vfxId: 'vfx_slash_arc' });
  });
  const rgba = compileV2Character(input).frames.attack.frames[0].rgba;
  assert.deepEqual(pixel(rgba, 34, 42), CLOTH0, 'chest overwrites body at (34,42) after action dx=2');
  const base = compileV2Character(baseBundle()).frames.attack.frames[0].rgba;
  assert.deepEqual(pixel(rgba, 35, 37), pixel(base, 35, 37), 'arms pass 7 covers VFX at overlapping cell');
});

test('pass 6 weapon is behind the right fist and pass 10 offhand is in front of the fist', () => {
  const overlap = baseBundle((bundle) => {
    addPart(bundle, 'weapon', 'blade', {
      // weapon origin (38,41); cells at (33,37) via row0 col0 and at the origin via row4 col5.
      grid: ['1.....', '......', '......', '......', '.....1'],
      anchor: [5, 4],
    });
    equip(bundle, 'weapon', 'blade');
  });
  const weaponFrame = compileV2Character(overlap).frames.idle.frames[0].rgba;
  assert.deepEqual(pixel(weaponFrame, 33, 37), BODY_SKIN, 'arms pass 7 fist covers weapon pass 6');
  assert.deepEqual(pixel(weaponFrame, 38, 41), CLOTH0, 'weapon cell outside body stays visible');

  const offhand = baseBundle((bundle) => {
    addPart(bundle, 'offhand', 'shield', {
      // offhand origin (26,41); target (30,37): col - ax = 4 -> ax 0; row - ay = -4 -> ay 4.
      grid: ['....1', '.....', '.....', '.....', '.....'],
      anchor: [0, 4],
    });
    equip(bundle, 'offhand', 'shield');
  });
  const offhandFrame = compileV2Character(offhand).frames.idle.frames[0].rgba;
  assert.deepEqual(pixel(offhandFrame, 30, 37), CLOTH0, 'offhand pass 10 covers arm fist');
});

test('pass 7 merges arms + arms_gear outline without a seam at the body boundary', () => {
  const input = baseBundle((bundle) => {
    addPart(bundle, 'arms_gear', 'bracers', singleCellAt('arms_gear', 32, 40));
    equip(bundle, 'arms_gear', 'bracers');
  });
  const rgba = compileV2Character(input).frames.idle.frames[0].rgba;
  assert.deepEqual(pixel(rgba, 32, 39), BODY_SKIN, 'arm cell stays material, no separate gear outline seam');
  assert.deepEqual(pixel(rgba, 32, 40), CLOTH0, 'gear cell visible');
  assert.deepEqual(pixel(rgba, 32, 41), INK, 'merged outline below gear');
});

test('pass 8 merges head + hair outline and pass 9 helmet hides hair before outline merge', () => {
  const hair = singleCellAt('hair', 32, 36);
  const visible = baseBundle((bundle) => {
    addPart(bundle, 'hair', 'locks', hair);
    equip(bundle, 'hair', 'locks');
  });
  const hairFrame = compileV2Character(visible).frames.idle.frames[0].rgba;
  assert.deepEqual(pixel(hairFrame, 32, 35), BODY_SKIN, 'merged head+hair keeps head cell material');
  assert.deepEqual(pixel(hairFrame, 32, 36), CLOTH0, 'hair cell visible below head');
  assert.deepEqual(pixel(hairFrame, 32, 37), INK, 'merged outline below hair');

  const hidden = baseBundle((bundle) => {
    addPart(bundle, 'hair', 'locks', singleCellAt('hair', 40, 36));
    equip(bundle, 'hair', 'locks');
    addPart(bundle, 'helmet', 'helm', singleCellAt('helmet', 32, 33), { hidesSlots: ['hair'] });
    equip(bundle, 'helmet', 'helm');
  });
  const hiddenFrame = compileV2Character(hidden).frames.idle.frames[0].rgba;
  assert.deepEqual(pixel(hiddenFrame, 40, 36), [0, 0, 0, 0], 'helmet.hidesSlots removes hair before outline merge');
  assert.deepEqual(pixel(hiddenFrame, 40, 37), [0, 0, 0, 0], 'no hair outline remains');
  assert.deepEqual(pixel(hiddenFrame, 32, 33), CLOTH0);
  assert.deepEqual(pixel(hiddenFrame, 31, 33), INK, 'helmet own outline');
});

test('helmet without hidesSlots retains hair and occludes it where helmet pixels overlap', () => {
  const input = baseBundle((bundle) => {
    addPart(bundle, 'hair', 'locks', singleCellAt('hair', 32, 34));
    equip(bundle, 'hair', 'locks');
    addPart(bundle, 'helmet', 'helm', singleCellAt('helmet', 32, 34), {}, 'steel');
    equip(bundle, 'helmet', 'helm');
  });
  const rgba = compileV2Character(input).frames.idle.frames[0].rgba;
  assert.deepEqual(pixel(rgba, 32, 34), STEEL0, 'helmet drawn in pass 9 covers hair pixel');
});

test('classic_ink uses palette ink and sel_out_unified tints outlines from the adjacent ramp', () => {
  const inkBundle = (outline: OutlineStyle) => baseBundle((bundle) => {
    bundle.palette.outline = outline;
    bundle.palette.ink = '#0a0b0c';
  });
  const classic = compileV2Character(inkBundle('classic_ink')).frames.idle.frames[0].rgba;
  assert.deepEqual(pixel(classic, 27, 29), [10, 11, 12, 255], 'head outline uses palette ink');

  const selOut = compileV2Character(inkBundle('sel_out_unified')).frames.idle.frames[0].rgba;
  assert.notDeepEqual(pixel(selOut, 27, 29), [10, 11, 12, 255], 'sel-out outline is ramp-derived, not flat ink');
  assert.notEqual(pixel(selOut, 27, 29)[3], 0, 'outline still drawn');
});

test('pass 5 VFX draws only library-eligible ids for presets and all wired VFX for extensions', () => {
  const input = baseBundle((bundle) => {
    addPart(bundle, 'vfx', 'spark', singleCellAt('vfx', 40, 36), { vfxId: 'vfx_slash_arc' });
    bundle.actionExtensions = [customExtension({ id: 'probe' })];
  });
  const character = compileV2Character(input);
  assert.deepEqual(pixel(character.frames.idle.frames[0].rgba, 40, 36), [0, 0, 0, 0], 'idle has no slash_arc eligibility');
  assert.deepEqual(pixel(character.frames.probe.frames[0].rgba, 40, 36), CLOTH0, 'extension draws wired vfx');
  assert.deepEqual(pixel(character.frames.attack.frames[0].rgba, 42, 36), CLOTH0, 'attack draws slash_arc shifted by dx=2');
});

test('placement uses fixed origin [32,50] plus slot anchor plus local anchor with action dx/dy', () => {
  // head slot anchor [0,-15], origin (32,35). Part anchor [1,1], grid 3x2 symbol at col0,row0.
  // x = 32 + 0 - 1 = 31, y = 35 + 0 - 1 = 34.
  const input = baseBundle((bundle) => {
    addPart(bundle, 'hair', 'locks', { grid: ['1..', '...'], anchor: [1, 1] });
    equip(bundle, 'hair', 'locks');
    bundle.actionExtensions = [
      customExtension({ id: 'shift', frames: [{ pose: 'default', durationMs: 100, dx: -2, dy: 3 }] }),
    ];
  });
  const character = compileV2Character(input);
  const idle = character.frames.idle.frames[0].rgba;
  assert.deepEqual(pixel(idle, 31, 34), CLOTH0, 'hair anchored at (31,34)');
  const shifted = character.frames.shift.frames[0].rgba;
  assert.deepEqual(pixel(shifted, 29, 37), CLOTH0, 'action dx/dy shifts completed part');
});
