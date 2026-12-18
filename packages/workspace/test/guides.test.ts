import assert from 'node:assert/strict';
import test from 'node:test';

import {
  EQUIPMENT_SLOTS,
  GROUND_Y,
  LAYER_GROUPS,
  POSE_VARIANTS,
  REQUIRED_LAYER_POSES,
  type EquipmentSlot,
} from '@pxs-gen/protocol';

import {
  SLOT_REGIONS,
  WorkspaceError,
  buildActionGuide,
  buildCharacterGuide,
  decodePng,
  type ActionGuide,
  type CharacterGuide,
  type GuideImage,
} from '../src/index.ts';

const SECTION_HEADINGS = [
  'Goal',
  'Canvas and background',
  'Proportions',
  'Slot regions',
  'Palette rules',
  'Pose-variant matrix',
  'Negative constraints',
  'Output checklist',
] as const;

const PROVIDER_WORDS = [
  'openai', 'gpt', 'chatgpt', 'dall-e', 'midjourney', 'stability', 'stable diffusion',
  'adobe', 'firefly', 'leonardo', 'replicate', 'ideogram', 'runway', 'gemini', 'imagen',
  'claude', 'anthropic', 'google', 'deepseek', 'qwen', 'minimax', 'seedream', 'jimeng',
  'doubao', 'zhipu', 'flux', 'bedrock', 'copilot', 'microsoft',
] as const;

function pixel(image: GuideImage, x: number, y: number): number[] {
  const at = (y * image.width + x) * 4;
  return [...image.rgba.slice(at, at + 4)];
}

function imageByName(guide: CharacterGuide, name: string): GuideImage {
  const image = guide.images.find((entry) => entry.name === name);
  assert.ok(image, `missing guide image ${name}`);
  return image;
}

test('character guide emits three deterministic 64*scale PNGs with matching RGBA and defaults scale 4', () => {
  const guide = buildCharacterGuide({ background: 'transparent', scale: 2 });
  assert.deepEqual(
    guide.images.map((image) => image.name),
    ['character-whitebox.png', 'character-slot-regions.png', 'character-anchor-grid.png'],
  );
  for (const image of guide.images) {
    if (image.name === 'character-slot-regions.png') {
      assert.ok(image.width > 128, 'slot-regions sheet extends beside the map for the legend');
      assert.equal(image.height, 128);
    } else {
      assert.equal(image.width, 128);
      assert.equal(image.height, 128);
    }
    assert.equal(image.rgba.length, image.width * image.height * 4);
    const decoded = decodePng(image.png);
    assert.equal(decoded.width, image.width);
    assert.equal(decoded.height, image.height);
    assert.deepEqual(decoded.rgba, image.rgba);
  }

  const again = buildCharacterGuide({ background: 'transparent', scale: 2 });
  assert.deepEqual(again, guide);
  assert.deepEqual(again.prompt, guide.prompt);

  const scaleOne = buildCharacterGuide({ background: 'transparent', scale: 1 });
  for (const image of scaleOne.images) {
    assert.equal(image.height, 64);
    if (image.name === 'character-slot-regions.png') assert.ok(image.width > 64);
    else assert.equal(image.width, 64);
  }
  const defaultScale = buildCharacterGuide({ background: 'transparent' });
  for (const image of defaultScale.images) {
    assert.equal(image.height, 256);
    if (image.name === 'character-slot-regions.png') assert.ok(image.width > 256);
    else assert.equal(image.width, 256);
  }
});

test('slot-regions image outlines every SLOT_REGIONS rectangle in a distinct color at its border', () => {
  const scale = 4;
  const guide = buildCharacterGuide({ background: 'transparent', scale });
  const regions = imageByName(guide, 'character-slot-regions.png');
  const colors = new Map<EquipmentSlot, string>();
  for (const slot of EQUIPMENT_SLOTS) {
    const region = SLOT_REGIONS[slot];
    assert.ok(region, `SLOT_REGIONS includes ${slot}`);
    const left = region.x0 * scale;
    const top = region.y0 * scale;
    const right = region.x1 * scale + scale - 1;
    const width = region.x1 - region.x0 + 1;
    const height = region.y1 - region.y0 + 1;
    // Top-left corner and the middle of the top edge are never overlapped by another slot's border.
    const topMidX = left + Math.floor((width * scale) / 2);
    const corner = pixel(regions, left, top);
    assert.deepEqual(pixel(regions, topMidX, top), corner, `${slot} top border uses one color`);
    assert.ok(corner[3]! > 0, `${slot} outline is visible`);
    assert.ok(
      pixel(regions, right, top + Math.floor((height * scale) / 2))[3]! > 0,
      `${slot} right border is visible`,
    );
    const key = corner.join(',');
    assert.equal(colors.has(slot), false, `${slot} color is unique`);
    for (const [other, otherColor] of colors) {
      assert.notEqual(key, otherColor, `${slot} outline differs from ${other}`);
    }
    colors.set(slot, key);
  }
  assert.deepEqual(Object.keys(SLOT_REGIONS).sort(), [...EQUIPMENT_SLOTS].sort());
});

test('slot-regions legend renders every slot id unclipped and legible at scale 1 and 2', () => {
  const countsByScale: Array<Map<EquipmentSlot, number>> = [];
  for (const scale of [1, 2]) {
    const guide = buildCharacterGuide({ background: 'transparent', scale });
    const regions = imageByName(guide, 'character-slot-regions.png');
    const mapSize = 64 * scale;
    assert.equal(regions.height, mapSize);
    assert.ok(regions.width > mapSize, `legend sits beside the map at scale ${scale}`);
    const counts = new Map<EquipmentSlot, number>();
    for (const slot of EQUIPMENT_SLOTS) {
      const region = SLOT_REGIONS[slot];
      const outlineColor = pixel(regions, region.x0 * scale, region.y0 * scale).join(',');
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      let count = 0;
      for (let y = 0; y < regions.height; y += 1) {
        for (let x = mapSize; x < regions.width; x += 1) {
          if (pixel(regions, x, y).join(',') !== outlineColor) continue;
          count += 1;
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
      assert.ok(count > 0, `${slot} legend swatch and label are drawn at scale ${scale}`);
      assert.ok(minX >= mapSize && maxX < regions.width - 1, `${slot} legend label is not clipped at the right edge at scale ${scale}`);
      assert.ok(minY >= 0 && maxY < regions.height - 1, `${slot} legend label is not clipped at the bottom edge at scale ${scale}`);
      assert.ok(
        maxX - minX + 1 >= (slot.length * 6 - 6) * scale,
        `${slot} legend label keeps its full width at scale ${scale}`,
      );
      assert.ok(maxY - minY + 1 >= 6 * scale, `${slot} legend label keeps its full glyph height at scale ${scale}`);
      counts.set(slot, count);
    }
    countsByScale.push(counts);
  }
  for (const slot of EQUIPMENT_SLOTS) {
    assert.equal(
      countsByScale[1]!.get(slot),
      countsByScale[0]!.get(slot)! * 4,
      `${slot} legend pixels scale uniformly from scale 1 to 2 without clipping`,
    );
  }
});

test('anchor-grid image draws the groundY line at row 50*scale and the regions/grid images carry overlays', () => {
  const scale = 4;
  const guide = buildCharacterGuide({ background: 'transparent', scale });
  const whitebox = imageByName(guide, 'character-whitebox.png');
  const regions = imageByName(guide, 'character-slot-regions.png');
  const grid = imageByName(guide, 'character-anchor-grid.png');
  const groundRow = GROUND_Y * scale;
  const groundColor = pixel(grid, 0, groundRow);
  assert.ok(groundColor[3]! > 0, 'ground line is opaque');
  for (let x = 0; x < grid.width; x += 1) {
    assert.deepEqual(pixel(grid, x, groundRow), groundColor, `ground line covers row ${groundRow} at x=${x}`);
  }
  assert.notDeepEqual(groundColor, pixel(whitebox, 0, groundRow));
  assert.notDeepEqual(grid.rgba, whitebox.rgba);
  assert.notDeepEqual(regions.rgba, whitebox.rgba);
});

test('--bg #ff00ff fills the background of every guide image', () => {
  const guide = buildCharacterGuide({ background: '#ff00ff', scale: 2 });
  for (const name of [
    'character-whitebox.png',
    'character-slot-regions.png',
    'character-anchor-grid.png',
  ]) {
    const image = imageByName(guide, name);
    assert.deepEqual(pixel(image, 0, 0), [255, 0, 255, 255], `${name} background is solid #ff00ff`);
  }
  const transparent = buildCharacterGuide({ background: 'transparent', scale: 2 });
  assert.deepEqual(pixel(imageByName(transparent, 'character-whitebox.png'), 0, 0), [0, 0, 0, 0]);
});

test('character guide prompt has the fixed section order, slot table, pose matrix and no provider names', () => {
  const guide = buildCharacterGuide({ background: 'transparent', scale: 4 });
  assert.deepEqual(guide.prompt.schema, 'pxs-gen/prompt-template/1');
  assert.deepEqual(guide.prompt.subject, 'character');
  const text = guide.prompt.text;

  let previous = -1;
  for (const heading of SECTION_HEADINGS) {
    const index = text.indexOf(`## ${heading}`);
    assert.ok(index > previous, `section ${heading} appears in order`);
    previous = index;
  }

  for (const slot of EQUIPMENT_SLOTS) {
    assert.ok(text.includes(`\`${slot}\``), `prompt names slot ${slot}`);
    const region = SLOT_REGIONS[slot];
    assert.ok(
      text.includes(`| \`${slot}\` | ${region.x0} | ${region.y0} | ${region.x1} | ${region.y1} |`),
      `prompt table matches SLOT_REGIONS for ${slot}`,
    );
  }
  assert.ok(text.includes('| `helmet` | 20 | 12 | 44 | 39 |'));
  assert.ok(text.includes('| `hair` | 21 | 14 | 43 | 39 |'));
  assert.ok(text.includes('torso band (y >= 34, x 26..37)'));
  assert.ok(text.includes('face/eyes window (x 29..36, y 30..34)'));
  assert.ok(text.includes('--fit'));
  for (const layer of LAYER_GROUPS) {
    assert.ok(text.includes(`\`${layer}\``), `prompt names layer ${layer}`);
    for (const pose of REQUIRED_LAYER_POSES[layer]) {
      assert.ok(text.includes(pose), `prompt includes required pose ${layer}:${pose}`);
    }
  }
  for (const token of [
    'humanoid-64',
    'pxs-gen/2.0',
    '64x64',
    'groundY 50',
    '32x32',
    '[16, 18]',
    '24',
    'pxs-gen import',
    '3-tone',
    '6-tone',
  ]) {
    assert.ok(text.includes(token), `prompt includes ${token}`);
  }
  assert.match(text, /`?default`? only/i);
  const checklist = text.slice(text.indexOf('## Output checklist'));
  const importIndex = checklist.indexOf('pxs-gen import ./my-hero --parts hair=./hair.png --out ./trial/character.json');
  const validateIndex = checklist.indexOf('pxs-gen validate ./trial --strict');
  assert.ok(importIndex >= 0, 'checklist writes the converted bundle to ./trial/character.json');
  assert.ok(validateIndex > importIndex, 'checklist validates ./trial --strict after import');
  assert.equal(checklist.includes('pxs-gen validate ./my-hero --strict'), false, 'checklist must validate converted output, not the source workspace');

  const lowered = text.toLowerCase();
  for (const word of PROVIDER_WORDS) {
    const pattern = new RegExp(`(?:^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`);
    assert.equal(pattern.test(lowered), false, `prompt must not name provider "${word}"`);
  }
});

const ACTION_SECTIONS = [
  'Goal',
  'Canvas and grid',
  'Motion brief',
  'Layer color key',
  'Pose rules',
  'Negative constraints',
  'Output checklist',
] as const;

const LAYER_KEY_COLORS = {
  cape: '#aa00ff',
  legs: '#ffff00',
  torso: '#00ffff',
  bust: '#ff00ff',
  head: '#ff8800',
  arms: '#00ff00',
  offhand: '#0000ff',
  weapon: '#ff0000',
  vfx: '#ffffff',
} as const;

function actionImageByName(guide: ActionGuide, name: string): GuideImage {
  const image = guide.images.find((entry) => entry.name === name);
  assert.ok(image, `missing action guide image ${name}`);
  return image;
}

test('action guide emits a deterministic frames*256 x 256 grid strip with one idle whitebox cell per frame', () => {
  const guide = buildActionGuide({ actionId: 'wave', name: 'Wave', frames: 3, background: 'transparent', masks: false });
  assert.deepEqual(guide.images.map((image) => image.name), ['action-wave-grid.png']);
  const grid = guide.images[0]!;
  assert.equal(grid.width, 3 * 256);
  assert.equal(grid.height, 256);
  assert.equal(grid.rgba.length, grid.width * grid.height * 4);
  const decoded = decodePng(grid.png, { maxDimension: 4096 });
  assert.equal(decoded.width, grid.width);
  assert.equal(decoded.height, grid.height);
  assert.deepEqual(decoded.rgba, grid.rgba);

  const again = buildActionGuide({ actionId: 'wave', name: 'Wave', frames: 3, background: 'transparent', masks: false });
  assert.deepEqual(again, guide);
  assert.deepEqual(again.prompt, guide.prompt);

  // Cell 0 and cell 1 share identical interior pixels; cell 0 carries a whitebox silhouette.
  for (const [x, y] of [[10, 10], [130, 142], [130, 100], [20, 180]] as const) {
    assert.deepEqual(pixel(grid, x, y), pixel(grid, x + 256, y), `cell 1 matches cell 0 at ${x},${y}`);
  }
  const background = pixel(grid, 10, 10);
  let opaque = 0;
  for (let y = 0; y < 256; y += 1) {
    for (let x = 0; x < 256; x += 1) {
      if (pixel(grid, x, y).join(',') !== background.join(',')) opaque += 1;
    }
  }
  assert.ok(opaque > 100, 'whitebox idle frame is rendered in the cell');

  // Cell borders use the grid color on the outer edge between cells.
  const border = pixel(grid, 255, 100);
  assert.equal(border[3], 255);
  assert.deepEqual(pixel(grid, 511, 100), border);
  assert.deepEqual(pixel(grid, 0, 0), border);

  // Ground line sits at y = 50 * 4 = 200 across the full strip.
  for (let x = 0; x < grid.width; x += 1) {
    assert.deepEqual(pixel(grid, x, 200), [255, 45, 85, 255], `ground line at x=${x}`);
  }

  // SLOT_ANCHORS crosses: head anchor [0, -15] lands at (32*4+2, (50-15)*4+2) in every cell.
  for (let cell = 0; cell < 3; cell += 1) {
    assert.deepEqual(pixel(grid, cell * 256 + 130, 142), [255, 230, 0, 255], `head anchor cross in cell ${cell}`);
  }
});

test('action guide rejects invalid frames, action ids and empty names', () => {
  const base = { name: 'Wave', background: 'transparent', masks: false } as const;
  for (const frames of [0, 17, 1.5, -1]) {
    assert.throws(
      () => buildActionGuide({ ...base, actionId: 'wave', frames }),
      (error: unknown) => error instanceof WorkspaceError && error.code === 'WORKSPACE_INVALID',
      `frames ${frames} is rejected`,
    );
  }
  for (const actionId of ['Walk', 'idle', '', '1wave', 'bad-id', 'a'.repeat(33)]) {
    assert.throws(
      () => buildActionGuide({ ...base, actionId, frames: 4 }),
      (error: unknown) => error instanceof WorkspaceError && error.code === 'WORKSPACE_INVALID',
      `action id "${actionId}" is rejected`,
    );
  }
  assert.throws(
    () => buildActionGuide({ ...base, actionId: 'wave', name: '   ', frames: 4 }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'WORKSPACE_INVALID',
  );
});

test('action guide mask image carries all nine layer key colors and a legend row', () => {
  const guide = buildActionGuide({ actionId: 'wave', name: 'Wave', frames: 2, background: '#101010', masks: true });
  assert.deepEqual(guide.images.map((image) => image.name), ['action-wave-grid.png', 'action-wave-masks.png']);
  assert.equal(guide.images[0]!.width, 2 * 256);
  assert.equal(guide.images[0]!.height, 256);
  const masks = actionImageByName(guide, 'action-wave-masks.png');
  assert.equal(masks.rgba.length, masks.width * masks.height * 4);
  assert.ok(masks.height > 256, 'legend row sits below the frame strip');
  const decoded = decodePng(masks.png, { maxDimension: 4096 });
  assert.equal(decoded.width, masks.width);
  assert.equal(decoded.height, masks.height);
  assert.deepEqual(decoded.rgba, masks.rgba);

  const keyRgb = new Map<string, string>();
  for (const [layer, hex] of Object.entries(LAYER_KEY_COLORS)) {
    const rgb = [
      Number.parseInt(hex.slice(1, 3), 16),
      Number.parseInt(hex.slice(3, 5), 16),
      Number.parseInt(hex.slice(5, 7), 16),
      255,
    ].join(',');
    keyRgb.set(layer, rgb);
    let found = 0;
    for (let y = 0; y < masks.height; y += 1) {
      for (let x = 0; x < masks.width; x += 1) {
        if (pixel(masks, x, y).join(',') === rgb) found += 1;
      }
    }
    assert.ok(found > 0, `mask image contains legend/key color ${hex} for ${layer}`);
  }

  // Every base body layer silhouette uses its key color inside the first cell.
  const stripColors = new Set<string>();
  for (let y = 0; y < 256; y += 1) {
    for (let x = 0; x < 256; x += 1) stripColors.add(pixel(masks, x, y).join(','));
  }
  for (const layer of ['legs', 'torso', 'bust', 'head', 'arms']) {
    assert.ok(stripColors.has(keyRgb.get(layer)!), `base ${layer} silhouette is filled with its key color`);
  }

  const again = buildActionGuide({ actionId: 'wave', name: 'Wave', frames: 2, background: '#101010', masks: true });
  assert.deepEqual(again, guide);
});

test('action guide mask image keeps a transparent background independent of the sprite --bg key', () => {
  for (const background of ['#ff00ff', '#101010'] as const) {
    const guide = buildActionGuide({ actionId: 'wave', name: 'Wave', frames: 1, background, masks: true });
    const masks = actionImageByName(guide, 'action-wave-masks.png');
    assert.deepEqual(pixel(masks, 0, 0), [0, 0, 0, 0], `mask exterior is transparent for --bg ${background}`);
    assert.deepEqual(pixel(masks, 10, 10), [0, 0, 0, 0], `mask exterior pixel stays background for --bg ${background}`);
    const pixels = new Set<string>();
    for (let y = 0; y < masks.height; y += 1) {
      for (let x = 0; x < masks.width; x += 1) pixels.add(pixel(masks, x, y).join(','));
    }
    for (const hex of Object.values(LAYER_KEY_COLORS)) {
      const rgb = [Number.parseInt(hex.slice(1, 3), 16), Number.parseInt(hex.slice(3, 5), 16), Number.parseInt(hex.slice(5, 7), 16), 255].join(',');
      assert.ok(pixels.has(rgb), `mask keeps layer key ${hex} for --bg ${background}`);
    }
  }
});

test('action guide prompt has the fixed section order, all PoseVariant ids and always requests the color-coded mask sheet', () => {
  const plain = buildActionGuide({
    actionId: 'wave', name: 'Wave', frames: 4, background: 'transparent', masks: false, loop: true,
  });
  assert.equal(plain.prompt.schema, 'pxs-gen/prompt-template/1');
  assert.equal(plain.prompt.subject, 'action');
  let previous = -1;
  for (const heading of ACTION_SECTIONS) {
    const index = plain.prompt.text.indexOf(`## ${heading}`);
    assert.ok(index > previous, `section ${heading} appears in order`);
    previous = index;
  }
  assert.equal(plain.prompt.text.includes('## Layer color key'), true);
  for (const feature of ['4-frame 4 x 1 spritesheet', '64x64', 'Wave', 'loop: true', 'dx/dy', '[-8, 8]', 'color-coded layer-mask sheet', '--mask']) {
    assert.ok(plain.prompt.text.includes(feature), `plain prompt includes ${feature}`);
  }
  for (const pose of POSE_VARIANTS) {
    assert.ok(plain.prompt.text.includes(pose), `plain prompt names pose ${pose}`);
  }
  for (const layer of LAYER_GROUPS) {
    assert.ok(plain.prompt.text.includes(layer), `plain prompt names layer ${layer}`);
  }
  const plainLowered = plain.prompt.text.toLowerCase();
  for (const color of Object.values(LAYER_KEY_COLORS)) {
    assert.equal(plainLowered.includes(color), true, `plain prompt includes layer key color ${color}`);
  }
  for (const word of PROVIDER_WORDS) {
    const pattern = new RegExp(`(?:^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`);
    assert.equal(pattern.test(plainLowered), false, `action prompt must not name provider "${word}"`);
  }

  const maskedSameLoop = buildActionGuide({
    actionId: 'wave', name: 'Wave', frames: 4, background: 'transparent', masks: true, loop: true,
  });
  assert.deepEqual(maskedSameLoop.prompt, plain.prompt, 'prompt text is independent of mask image emission');

  const masked = buildActionGuide({
    actionId: 'wave', name: 'Wave', frames: 4, background: 'transparent', masks: true,
  });
  const maskedText = masked.prompt.text;
  const motionIndex = maskedText.indexOf('## Motion brief');
  const keyIndex = maskedText.indexOf('## Layer color key');
  const poseIndex = maskedText.indexOf('## Pose rules');
  assert.ok(motionIndex >= 0 && keyIndex > motionIndex && poseIndex > keyIndex, 'layer color key sits between Motion brief and Pose rules');
  assert.ok(maskedText.includes('loop: false'), 'loop defaults to false');
  for (const [layer, color] of Object.entries(LAYER_KEY_COLORS)) {
    assert.ok(maskedText.includes(color), `masked prompt includes ${layer} key color ${color}`);
    assert.ok(new RegExp(`(?:^|[^a-z0-9_])${layer}(?:$|[^a-z0-9_])`).test(maskedText), `masked prompt names ${layer}`);
  }
  for (const pose of POSE_VARIANTS) {
    assert.ok(maskedText.includes(pose), `masked prompt names pose ${pose}`);
  }
});
