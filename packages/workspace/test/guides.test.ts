import assert from 'node:assert/strict';
import test from 'node:test';

import {
  EQUIPMENT_SLOTS,
  GROUND_Y,
  LAYER_GROUPS,
  REQUIRED_LAYER_POSES,
  type EquipmentSlot,
} from '@pxs-gen/protocol';

import {
  SLOT_REGIONS,
  buildCharacterGuide,
  decodePng,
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
    assert.equal(image.width, 128);
    assert.equal(image.height, 128);
    assert.equal(image.rgba.length, 128 * 128 * 4);
    const decoded = decodePng(image.png);
    assert.equal(decoded.width, 128);
    assert.equal(decoded.height, 128);
    assert.deepEqual(decoded.rgba, image.rgba);
  }

  const again = buildCharacterGuide({ background: 'transparent', scale: 2 });
  assert.deepEqual(again, guide);
  assert.deepEqual(again.prompt, guide.prompt);

  const scaleOne = buildCharacterGuide({ background: 'transparent', scale: 1 });
  for (const image of scaleOne.images) {
    assert.equal(image.width, 64);
    assert.equal(image.height, 64);
  }
  const defaultScale = buildCharacterGuide({ background: 'transparent' });
  for (const image of defaultScale.images) {
    assert.equal(image.width, 256);
    assert.equal(image.height, 256);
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
  }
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

  const lowered = text.toLowerCase();
  for (const word of PROVIDER_WORDS) {
    const pattern = new RegExp(`(?:^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`);
    assert.equal(pattern.test(lowered), false, `prompt must not name provider "${word}"`);
  }
});
