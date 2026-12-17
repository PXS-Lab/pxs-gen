import test from 'node:test';
import assert from 'node:assert/strict';

import {
  COMPOSITOR_PASSES,
  LAYER_GROUPS,
  SLOT_ANCHORS,
  type LayerGroup,
  type PoseRaster,
  type V2Palette,
  type V2Part,
} from '@pxs-gen/protocol';
import {
  composeV2Frame,
  resolveColorRamp,
  type V2LayerTransform,
  type V2LayerTransforms,
  type V2ScenePart,
} from '../../src/index.ts';
import { applySelOutAo } from '../../src/outline.ts';
import { createBuffer, type Cell } from '../../src/raster.ts';

const SLOT_LAYER: Readonly<Record<string, LayerGroup>> = {
  head: 'head',
  torso: 'torso',
  bust: 'bust',
  arms: 'arms',
  legs: 'legs',
  hair: 'head',
  helmet: 'head',
  chest: 'torso',
  arms_gear: 'arms',
  legs_gear: 'legs',
  cape: 'cape',
  weapon: 'weapon',
  offhand: 'offhand',
  vfx: 'vfx',
};

const CLOTH = ['#112233', '#445566', '#778899'] as const;
const SKIN = ['#7d503b', '#b98362', '#dcb08f'] as const;
const METAL = ['#333333', '#777777', '#bbbbbb'] as const;

const PALETTE: V2Palette = {
  ramps: {
    cloth: CLOTH,
    skin: SKIN,
    metal: METAL,
  },
  materials: {
    skin: 'skin',
    metal: 'metal',
  },
  slotRamps: {
    head: 'skin',
    torso: 'cloth',
    bust: 'cloth',
    arms: 'skin',
    legs: 'cloth',
    hair: 'skin',
    helmet: 'metal',
    chest: 'metal',
    arms_gear: 'metal',
    legs_gear: 'metal',
    cape: 'cloth',
    weapon: 'metal',
    offhand: 'metal',
  },
  outline: 'classic_ink',
  ink: '#000000',
};

function layers(
  overrides: Partial<Record<LayerGroup, Partial<V2LayerTransform>>> = {},
): V2LayerTransforms {
  const result = {} as Record<LayerGroup, V2LayerTransform>;
  for (const layer of LAYER_GROUPS) {
    result[layer] = {
      dx: 0,
      dy: 0,
      variant: 'default',
      hidden: false,
      partOverride: null,
      ...overrides[layer],
    };
  }
  return result;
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

function makePart(
  slot: string,
  id: string,
  raster: PoseRaster,
  extra: Partial<V2Part> = {},
): V2Part {
  return { id, slot: slot as V2Part['slot'], raster: { default: raster }, ...extra };
}

function scenePart(
  slot: string,
  part: V2Part,
  dx = 0,
  dy = 0,
  extra: Partial<V2ScenePart> = {},
): V2ScenePart {
  return {
    slot: slot as V2ScenePart['slot'],
    part,
    layer: SLOT_LAYER[slot],
    isBase: false,
    raster: part.raster.default,
    dx,
    dy,
    requestedPose: 'default',
    resolvedPose: 'default',
    fallbackSource: 'exact',
    sourcePath: `/parts/${slot}`,
    noOutline: part.noOutline === true,
    ...extra,
  };
}

function pixel(rgba: Uint8ClampedArray, x: number, y: number): number[] {
  const index = (y * 64 + x) * 4;
  return [rgba[index], rgba[index + 1], rgba[index + 2], rgba[index + 3]];
}

function hex(hexValue: string): number[] {
  return [
    Number.parseInt(hexValue.slice(1, 3), 16),
    Number.parseInt(hexValue.slice(3, 5), 16),
    Number.parseInt(hexValue.slice(5, 7), 16),
    255,
  ];
}

test('the frozen ten passes all write their slot cells in order', () => {
  assert.deepEqual([...COMPOSITOR_PASSES], [
    'cape', 'body_merged', 'legs_gear', 'chest', 'vfx',
    'weapon', 'arms_merged', 'head_hair_merged', 'helmet', 'offhand',
  ]);

  const targets: Array<[string, number, number, string]> = [
    ['cape', 20, 20, 'cloth'],
    ['torso', 32, 40, 'cloth'],
    ['legs', 32, 45, 'cloth'],
    ['chest', 34, 42, 'metal'],
    ['vfx', 40, 36, 'vfx'],
    ['weapon', 38, 41, 'metal'],
    ['arms', 30, 38, 'skin'],
    ['head', 32, 30, 'skin'],
    ['helmet', 32, 28, 'metal'],
    ['offhand', 26, 38, 'metal'],
  ];
  const scene = targets.map(([slot, x, y]) =>
    scenePart(slot, makePart(slot, `${slot}_part`, singleCellAt(slot, x, y))));
  const vfxPart = scene.find((part) => part.slot === 'vfx')!.part;
  vfxPart.noOutline = true;

  const frame = composeV2Frame(scene, layers({ vfx: { partOverride: 'vfx_slash_arc' } }), PALETTE);
  for (const [slot, x, y] of targets) {
    const ramp = PALETTE.slotRamps[slot as keyof typeof PALETTE.slotRamps] ?? 'vfx';
    const colors = PALETTE.ramps[ramp] ?? ['#5b21b6', '#a855f7', '#f0abfc'];
    assert.deepEqual(
      pixel(frame.rgba, x, y),
      hex(colors[0]),
      `${slot} pass writes ${x},${y}`,
    );
  }
});

test('body_merged clips torso and bust at legsTopY and writes legs last', () => {
  const torsoGrid: string[] = [];
  for (let row = 0; row < 13; row += 1) {
    torsoGrid.push(row === 11 || row === 12 ? '1' : '.');
  }
  const torso = makePart('torso', 'torso', { grid: torsoGrid, anchor: [0, 7] });
  const legs = makePart('legs', 'legs', {
    grid: ['1', '.', '.', '.', '.', '.'],
    anchor: [0, 1],
  });
  const frame = composeV2Frame(
    [scenePart('torso', torso), scenePart('legs', legs)],
    layers(),
    PALETTE,
  );
  assert.deepEqual(pixel(frame.rgba, 32, 44), hex(CLOTH[0]), 'legs overwrite the kept torso hem');
  assert.deepEqual(pixel(frame.rgba, 32, 45), [0, 0, 0, 255], 'torso below legsTopY is dropped');
});

test('legs and legs_gear square their bottom corners', () => {
  const legs = makePart('legs', 'legs', {
    grid: ['11', '11'],
    anchor: [0, 0],
  });
  const frame = composeV2Frame(
    [scenePart('legs', legs, 0, 3)],
    layers({ legs: { dy: 3 } }),
    PALETTE,
  );
  assert.deepEqual(pixel(frame.rgba, 32, 50), [0, 0, 0, 255], 'bottom outline');
  assert.deepEqual(pixel(frame.rgba, 33, 50), [0, 0, 0, 255], 'bottom outline');
  assert.deepEqual(pixel(frame.rgba, 31, 50), [0, 0, 0, 255], 'squared bottom-left corner');
  assert.deepEqual(pixel(frame.rgba, 34, 50), [0, 0, 0, 255], 'squared bottom-right corner');
});

test('VFX and other noOutline cells never seed an outline or receive AO', () => {
  const vfx = makePart('vfx', 'spark', singleCellAt('vfx', 40, 36), {
    noOutline: true,
    vfxId: 'vfx_slash_arc',
  });
  const vfxFrame = composeV2Frame(
    [scenePart('vfx', vfx)],
    layers({ vfx: { partOverride: 'vfx_slash_arc' } }),
    PALETTE,
  );
  assert.deepEqual(pixel(vfxFrame.rgba, 40, 36), hex('#5b21b6'));
  assert.deepEqual(pixel(vfxFrame.rgba, 39, 36), [0, 0, 0, 0], 'no outline left of VFX');
  assert.deepEqual(pixel(vfxFrame.rgba, 40, 35), [0, 0, 0, 0], 'no outline above VFX');

  const plain = makePart('cape', 'cape', singleCellAt('cape', 40, 36));
  const plainFrame = composeV2Frame([scenePart('cape', plain)], layers(), PALETTE);
  assert.deepEqual(pixel(plainFrame.rgba, 39, 36), [0, 0, 0, 255], 'normal cell grows outline');
});

test('hidesHair removes hair from the head pass while keeping the helmet', () => {
  const head = makePart('head', 'head', singleCellAt('head', 32, 30));
  const hair = makePart('hair', 'hair', singleCellAt('hair', 40, 36));
  const helmet = makePart('helmet', 'helm', singleCellAt('helmet', 32, 28), { hidesHair: true });
  const frame = composeV2Frame(
    [scenePart('head', head), scenePart('hair', hair), scenePart('helmet', helmet)],
    layers(),
    PALETTE,
  );
  assert.deepEqual(pixel(frame.rgba, 40, 36), [0, 0, 0, 0], 'hair omitted');
  assert.deepEqual(pixel(frame.rgba, 32, 30), hex(SKIN[0]), 'head remains');
  assert.deepEqual(pixel(frame.rgba, 32, 28), hex(METAL[0]), 'helmet remains');
});

test('attackOnly weapon is gated by the weapon layer variant', () => {
  const weapon = makePart('weapon', 'blade', singleCellAt('weapon', 38, 41), { attackOnly: true });
  const hidden = composeV2Frame(
    [scenePart('weapon', weapon)],
    layers({ weapon: { variant: 'default' } }),
    PALETTE,
  );
  assert.deepEqual(pixel(hidden.rgba, 38, 41), [0, 0, 0, 0]);

  const shown = composeV2Frame(
    [scenePart('weapon', weapon)],
    layers({ weapon: { variant: 'strike' } }),
    PALETTE,
  );
  assert.deepEqual(pixel(shown.rgba, 38, 41), hex(METAL[0]));
});

test('semantic symbols resolve primary tiers, material letters and digit rebinding', () => {
  const torso = makePart('torso', 'semantic', {
    grid: [
      '123456',
      'sSmM',
      '#.....',
    ],
    anchor: [0, 0],
  }, { symbols: { '2': 'skin' } });
  const frame = composeV2Frame([scenePart('torso', torso)], layers(), PALETTE);
  const cloth = resolveColorRamp(CLOTH, [0, 0, 0, 255]);
  assert.deepEqual(pixel(frame.rgba, 32, 40), hex(CLOTH[0]), 'digit 1 = dark');
  assert.deepEqual(pixel(frame.rgba, 33, 40), hex(SKIN[1]), 'digit 2 rebound to skin mid');
  assert.deepEqual(pixel(frame.rgba, 34, 40), hex(CLOTH[2]), 'digit 3 = light');
  assert.deepEqual(pixel(frame.rgba, 35, 40), [...cloth.highlight], 'digit 4 = highlight');
  assert.deepEqual(pixel(frame.rgba, 36, 40), [...cloth.deep], 'digit 5 = deep');
  assert.deepEqual(pixel(frame.rgba, 37, 40), [...cloth.outline], 'digit 6 = outline');
  assert.deepEqual(pixel(frame.rgba, 32, 41), hex(SKIN[0]), 'lowercase s = skin dark');
  assert.deepEqual(pixel(frame.rgba, 33, 41), hex(SKIN[2]), 'uppercase S = skin light');
  assert.deepEqual(pixel(frame.rgba, 34, 41), hex(METAL[0]), 'lowercase m = metal dark');
  assert.deepEqual(pixel(frame.rgba, 35, 41), hex(METAL[2]), 'uppercase M = metal light');
  assert.deepEqual(pixel(frame.rgba, 32, 42), [0, 0, 0, 255], '# = palette ink');
});

test('applySelOutAo darkens dark-tier cells to deep and mid/light/highlight to dark', () => {
  const cloth = resolveColorRamp(CLOTH, [0, 0, 0, 255]);
  const skin = resolveColorRamp(SKIN, [0, 0, 0, 255]);
  const buffer = createBuffer(64, 64);
  const lower = (tier: Cell['tier'], y: number): Cell => ({
    rgba: cloth[tier],
    material: 'cloth',
    tier,
    layerOrder: 1,
    outlineable: true,
    noOutline: false,
    vfx: false,
    squareBottomCorners: false,
    deep: cloth.deep,
    dark: cloth.dark,
    outline: cloth.outline,
    generated: false,
  });
  const skinCell: Cell = {
    rgba: skin.dark,
    material: 'skin',
    tier: 'dark',
    layerOrder: 6,
    outlineable: true,
    noOutline: false,
    vfx: false,
    squareBottomCorners: false,
    deep: skin.deep,
    dark: skin.dark,
    outline: skin.outline,
    generated: false,
  };
  buffer.cells[39 * 64 + 32] = { ...skinCell };
  buffer.cells[40 * 64 + 32] = lower('dark', 40);
  buffer.cells[39 * 64 + 33] = { ...skinCell };
  buffer.cells[40 * 64 + 33] = lower('mid', 40);
  buffer.cells[39 * 64 + 34] = { ...skinCell };
  buffer.cells[40 * 64 + 34] = lower('light', 40);
  buffer.cells[39 * 64 + 35] = { ...skinCell };
  buffer.cells[40 * 64 + 35] = lower('highlight', 40);
  applySelOutAo(buffer);
  assert.deepEqual([...buffer.cells[40 * 64 + 32]!.rgba], [...cloth.deep]);
  assert.deepEqual([...buffer.cells[40 * 64 + 33]!.rgba], [...cloth.dark]);
  assert.deepEqual([...buffer.cells[40 * 64 + 34]!.rgba], [...cloth.dark]);
  assert.deepEqual([...buffer.cells[40 * 64 + 35]!.rgba], [...cloth.dark]);
});

test('resolveColorRamp takes 6-tuples verbatim and derives missing 3-tuple tiers', () => {
  const six = resolveColorRamp(
    ['#010203', '#040506', '#070809', '#0a0b0c', '#0d0e0f', '#101112'] as const,
    [0, 0, 0, 255],
  );
  assert.deepEqual(six.outline, [1, 2, 3, 255]);
  assert.deepEqual(six.deep, [4, 5, 6, 255]);
  assert.deepEqual(six.dark, [7, 8, 9, 255]);
  assert.deepEqual(six.mid, [10, 11, 12, 255]);
  assert.deepEqual(six.light, [13, 14, 15, 255]);
  assert.deepEqual(six.highlight, [16, 17, 18, 255]);

  const three = resolveColorRamp(CLOTH, [0, 0, 0, 255]);
  assert.deepEqual(three.dark, hex(CLOTH[0]));
  assert.deepEqual(three.mid, hex(CLOTH[1]));
  assert.deepEqual(three.light, hex(CLOTH[2]));
  assert.equal(three.outline[3], 255);
  assert.equal(three.deep[3], 255);
  assert.equal(three.highlight[3], 255);
});

test('per-layer dx/dy, hidden layers and partOverride gate scene parts', () => {
  const torso = makePart('torso', 'torso', singleCellAt('torso', 32, 40));
  const shifted = composeV2Frame(
    [scenePart('torso', torso, 2, 1)],
    layers(),
    PALETTE,
  );
  assert.deepEqual(pixel(shifted.rgba, 34, 41), hex(CLOTH[0]));

  const hidden = composeV2Frame(
    [scenePart('torso', torso)],
    layers({ torso: { hidden: true } }),
    PALETTE,
  );
  assert.deepEqual(pixel(hidden.rgba, 32, 40), [0, 0, 0, 0]);

  const vfx = makePart('vfx', 'spark', singleCellAt('vfx', 40, 36), {
    noOutline: true,
    vfxId: 'vfx_slash_arc',
  });
  const noOverride = composeV2Frame(
    [scenePart('vfx', vfx)],
    layers({ vfx: { partOverride: null } }),
    PALETTE,
  );
  assert.deepEqual(pixel(noOverride.rgba, 40, 36), [0, 0, 0, 0]);
  const withOverride = composeV2Frame(
    [scenePart('vfx', vfx)],
    layers({ vfx: { partOverride: 'vfx_slash_arc' } }),
    PALETTE,
  );
  assert.deepEqual(pixel(withOverride.rgba, 40, 36), hex('#5b21b6'));
});

test('ink # cells never seed outlines or receive AO in either style', () => {
  const inkPart = makePart('cape', 'ink', singleCellAt('cape', 40, 36, '#'));
  for (const outline of ['classic_ink', 'sel_out_unified'] as const) {
    const frame = composeV2Frame(
      [scenePart('cape', inkPart)],
      layers(),
      { ...PALETTE, outline },
    );
    assert.deepEqual(pixel(frame.rgba, 40, 36), hex('#000000'), `${outline} ink center`);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      assert.deepEqual(
        pixel(frame.rgba, 40 + dx, 36 + dy),
        [0, 0, 0, 0],
        `${outline} neighbour ${dx},${dy} stays transparent`,
      );
    }
  }

  const cloth = resolveColorRamp(CLOTH, [0, 0, 0, 255]);
  const skin = resolveColorRamp(SKIN, [0, 0, 0, 255]);
  const inkCell: Cell = {
    rgba: [0, 0, 0, 255],
    material: null,
    tier: 'outline',
    layerOrder: 7,
    outlineable: false,
    noOutline: false,
    vfx: false,
    squareBottomCorners: false,
    deep: null,
    dark: null,
    outline: null,
    generated: false,
  };
  const upper: Cell = {
    rgba: skin.dark,
    material: 'skin',
    tier: 'dark',
    layerOrder: 10,
    outlineable: true,
    noOutline: false,
    vfx: false,
    squareBottomCorners: false,
    deep: skin.deep,
    dark: skin.dark,
    outline: skin.outline,
    generated: false,
  };
  const lowerCloth: Cell = {
    rgba: cloth.dark,
    material: 'cloth',
    tier: 'dark',
    layerOrder: 1,
    outlineable: true,
    noOutline: false,
    vfx: false,
    squareBottomCorners: false,
    deep: cloth.deep,
    dark: cloth.dark,
    outline: cloth.outline,
    generated: false,
  };
  const buffer = createBuffer(64, 64);
  buffer.cells[39 * 64 + 32] = { ...upper };
  buffer.cells[40 * 64 + 32] = { ...inkCell };
  buffer.cells[29 * 64 + 32] = { ...inkCell, layerOrder: 10 };
  buffer.cells[30 * 64 + 32] = { ...lowerCloth };
  applySelOutAo(buffer);
  assert.deepEqual([...buffer.cells[40 * 64 + 32]!.rgba], [0, 0, 0, 255], 'ink cell does not receive AO');
  assert.deepEqual([...buffer.cells[30 * 64 + 32]!.rgba], [...cloth.dark], 'ink cell does not cast AO');
});

test('VFX letters render from palette.materials.vfx while digits use vfxRamps fallback', () => {
  const letterPart = makePart('vfx', 'letter', singleCellAt('vfx', 40, 36, 'v'), {
    noOutline: true,
    vfxId: 'vfx_slash_arc',
  });
  const withMaterial: V2Palette = {
    ...PALETTE,
    materials: { ...PALETTE.materials, vfx: 'metal' },
  };
  const letterFrame = composeV2Frame(
    [scenePart('vfx', letterPart)],
    layers({ vfx: { partOverride: 'vfx_slash_arc' } }),
    withMaterial,
  );
  assert.deepEqual(pixel(letterFrame.rgba, 40, 36), hex(METAL[0]), 'letter v uses declared vfx material');

  const digitPart = makePart('vfx', 'digit', singleCellAt('vfx', 40, 36, '1'), {
    noOutline: true,
    vfxId: 'vfx_slash_arc',
  });
  const withVfxRamp: V2Palette = { ...PALETTE, vfxRamps: { vfx_slash_arc: 'metal' } };
  const digitFrame = composeV2Frame(
    [scenePart('vfx', digitPart)],
    layers({ vfx: { partOverride: 'vfx_slash_arc' } }),
    withVfxRamp,
  );
  assert.deepEqual(pixel(digitFrame.rgba, 40, 36), hex(METAL[0]), 'digit uses vfxRamps without materials.vfx');
});
