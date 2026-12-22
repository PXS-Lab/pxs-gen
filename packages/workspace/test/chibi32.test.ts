import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { createRigPlayer, mirrorRgbaX, type RgbaSprite } from '@pxs-gen/runtime';

import { ARCH_GRID_2X4 } from '../src/extract.ts';
import { FACE_BUDGET } from '../src/ref-card.ts';
import { CHIBI_32_ISO8_PROFILE } from '../src/rig-profile.ts';
import {
  decodeSpriteIndices,
  type RigCharacterBundle,
  type SerializedAction,
  type SerializedActionDirection,
  type SerializedIndexedLayer,
  type SerializedIndexedSprite,
} from '../src/rig-pipeline.ts';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const RIG_PATH = 'packages/workspace/rigs/chibi_32_iso8/rig.json';
const VIEWER_PATH = 'packages/viewer/assets/chibi32-iso8-data.json';
const CANONICAL = ['S', 'SE', 'E', 'NE', 'N'] as const;
const MIRRORS = { SW: 'SE', W: 'E', NW: 'NE' } as const;

type IndexedRef = { path: string; sprite: SerializedIndexedSprite | SerializedIndexedLayer };

function collectIndexed(value: unknown, path: string, out: IndexedRef[]): void {
  if (value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectIndexed(item, `${path}.${index}`, out));
    return;
  }
  const object = value as Record<string, unknown>;
  if (typeof object.indices === 'string') {
    out.push({ path, sprite: object as unknown as IndexedRef['sprite'] });
    return;
  }
  for (const [key, child] of Object.entries(object)) {
    collectIndexed(child, path === '' ? key : `${path}.${key}`, out);
  }
}

/** Counts isolated 1x2 dark eyes ringed on all four sides by chibi skin pixels. */
function countEyes(frame: RgbaSprite): number {
  const cell = frame.width;
  const at = (x: number, y: number): readonly [number, number, number, number] => {
    if (x < 0 || x >= cell || y < 0 || y >= frame.height) return [0, 0, 0, 0];
    const p = (y * cell + x) * 4;
    return [frame.rgba[p]!, frame.rgba[p + 1]!, frame.rgba[p + 2]!, frame.rgba[p + 3]!];
  };
  const lum = (r: number, g: number, b: number): number => 0.299 * r + 0.587 * g + 0.114 * b;
  const isSkin = (r: number, g: number, b: number): boolean =>
    r >= 190 && g >= 120 && g <= 225 && b >= 80 && b <= 185 && r > g + 15 && g > b;
  let eyes = 0;
  for (let y = 1; y < frame.height - 2; y += 1) {
    for (let x = 1; x < cell - 1; x += 1) {
      const [r, g, b, a] = at(x, y);
      if (a < 128 || lum(r, g, b) >= 60) continue;
      const [, , , a2] = at(x, y + 1);
      const [r2, g2, b2] = at(x, y + 1);
      if (a2 < 128 || lum(r2, g2, b2) >= 60) continue;
      const [r3, g3, b3, a3] = at(x, y - 1);
      if (a3 >= 128 && lum(r3, g3, b3) < 60) continue;
      const [r4, g4, b4, a4] = at(x, y + 2);
      if (a4 >= 128 && lum(r4, g4, b4) < 60) continue;
      let skin = 0;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x - 1, y + 1], [x + 1, y + 1]] as const) {
        const [sr, sg, sb, sa] = at(nx, ny);
        if (sa >= 128 && isSkin(sr, sg, sb)) skin += 1;
      }
      if (skin === 4) eyes += 1;
    }
  }
  return eyes;
}

test('shipped chibi_32_iso8 rig matches the iso8 contract, codecs, layers, gear, and Viewer bytes', async () => {
  const [rigText, viewerBytes] = await Promise.all([
    readFile(`${REPO_ROOT}${RIG_PATH}`, 'utf8'),
    readFile(`${REPO_ROOT}${VIEWER_PATH}`),
  ]);
  assert.equal(rigText, JSON.stringify(JSON.parse(rigText)), 'compact rig JSON');
  assert.equal(Buffer.compare(Buffer.from(rigText), viewerBytes), 0, 'Viewer data is byte-identical');

  const bundle = JSON.parse(rigText) as RigCharacterBundle;
  assert.equal(bundle.schemaVersion, 'pxs-rig-character/1');
  assert.equal(bundle.id, 'chibi_32_iso8');
  assert.equal(bundle.profile, 'chibi_32_iso8');
  assert.equal(bundle.cell, 32);
  assert.deepEqual(bundle.viewport, { width: 32, height: 40, baseOffsetY: 6 });
  assert.deepEqual(bundle.outfits, { urban_jacket: { id: 'urban_jacket', label: 'Urban Jacket' } });
  assert.equal(bundle.defaultOutfit, 'urban_jacket');

  const profile = CHIBI_32_ISO8_PROFILE;
  assert.equal(profile.directions.canonical.join(','), CANONICAL.join(','));
  assert.deepEqual(profile.virtualGrid, {
    layout: '2x4', width: 104, height: 78, centers: [14, 39, 64, 89], rowBaseY: [35, 73], scale: 12,
  });
  assert.deepEqual(profile.faceBudget, FACE_BUDGET.chibi_32);
  const grid = ARCH_GRID_2X4.chibi_32;
  assert.equal(grid.cell, 32);
  assert.deepEqual(grid.grid, [104, 78]);

  const sprites: IndexedRef[] = [];
  collectIndexed(bundle, '', sprites);
  assert.equal(sprites.length, 167);
  for (const { path, sprite } of sprites) {
    assert.equal(sprite.codec, 'rle-b64/1', `${path} codec`);
    assert.equal(decodeSpriteIndices(sprite).byteLength, sprite.width * sprite.height, `${path} decoded size`);
  }

  const action = bundle.actions.walk as Extract<SerializedAction, { directions: Record<string, SerializedActionDirection> }>;
  assert.deepEqual(Object.keys(bundle.actions), ['walk']);
  assert.deepEqual(Object.keys(action.directions), [...CANONICAL], 'only canonical views are stored');
  assert.equal(action.frameDurationMs, 140);
  assert.equal(action.loop, true);
  assert.equal(action.weaponSocket, 'weapon_float');
  for (const direction of CANONICAL) {
    const view = action.directions[direction]!;
    assert.deepEqual([view.strip.width, view.strip.height], [32 * 8, 32], `${direction} base strip size`);
    const hair = view.hairLayers!;
    assert.deepEqual(Object.keys(hair.luts).sort(), ['ember', 'forest', 'frost', 'original']);
    assert.deepEqual(Object.keys(view.strip.luts).sort(), ['ember', 'forest', 'frost', 'original']);
    assert.equal(hair.frames.length, 8, `${direction} hair frames`);
    for (const frame of hair.frames) {
      for (const layer of [frame.hair_back, frame.hair_bangs, frame.hair_top]) {
        assert.deepEqual([layer.width, layer.height], [32, 32]);
        assert.equal(layer.codec, 'rle-b64/1');
      }
    }
    assert.ok(hair.frames.every((frame) => decodeSpriteIndices(frame.hair_top).some((index) => index !== frame.hair_top.transparentIndex)), `${direction} hair_top non-empty`);
    assert.ok(hair.frames.every((frame) => decodeSpriteIndices(frame.hair_back).some((index) => index !== frame.hair_back.transparentIndex)), `${direction} hair_back non-empty`);
    for (const frame of hair.frames) {
      for (const layer of [frame.hair_back, frame.hair_bangs, frame.hair_top]) {
        for (const index of decodeSpriteIndices(layer)) {
          if (index === layer.transparentIndex) continue;
          const [r, g, b] = hair.palette[index]!;
          assert.ok(!(r > 75 && r > g + 35 && r > b + 12 && r < 210 && g < 100), `${direction} hair layer carries no burgundy scarf color`);
        }
      }
    }
    if (direction === 'NE' || direction === 'N') {
      assert.ok(hair.frames.every((frame) => decodeSpriteIndices(frame.hair_bangs).every((index) => index === frame.hair_bangs.transparentIndex)), `${direction} routes back-of-head hair away from bangs`);
    } else {
      assert.ok(hair.frames.every((frame) => decodeSpriteIndices(frame.hair_bangs).some((index) => index !== frame.hair_bangs.transparentIndex)), `${direction} hair_bangs non-empty`);
    }
    const outfit = view.outfits!.urban_jacket!;
    assert.deepEqual(Object.keys(outfit.luts).sort(), ['ember', 'forest', 'frost', 'original']);
    assert.equal(outfit.frames.length, 8, `${direction} outfit frames`);
    for (const frame of outfit.frames) {
      assert.deepEqual([frame.width, frame.height], [32, 32]);
      assert.equal(frame.codec, 'rle-b64/1');
    }
    assert.equal(view.sockets.length, 8);
  }

  assert.deepEqual(Object.keys(bundle.weapons), ['chibi_wand']);
  assert.equal(bundle.weapons.chibi_wand!.kind, 'weapon');
  assert.equal(bundle.weapons.chibi_wand!.socket, 'weapon_float');
  assert.deepEqual(Object.keys(bundle.hats), ['chibi_beret']);
  assert.equal(bundle.hats.chibi_beret!.kind, 'hat');
  assert.equal(bundle.hats.chibi_beret!.socket, 'head_top');
  for (const gear of [bundle.weapons.chibi_wand!, bundle.hats.chibi_beret!]) {
    assert.equal(gear.sprite.codec, 'rle-b64/1');
    assert.deepEqual(Object.keys(gear.sprite.luts).sort(), ['ember', 'forest', 'frost', 'original']);
  }

  for (const target of Object.keys(MIRRORS)) {
    const mirror = profile.directions.mirror.find((entry) => entry.to === target);
    assert.deepEqual(mirror, { from: MIRRORS[target as keyof typeof MIRRORS], to: target, flipX: true });
  }
  assert.deepEqual(profile.directions.mirror.map((entry) => `${entry.to}<-${entry.from}`), ['SW<-SE', 'W<-E', 'NW<-NE']);
});

test('chibi_32_iso8 decoded pixels keep the face budget, zero back-view eyes, and exact mirrored frames', async () => {
  const bundle = JSON.parse(await readFile(`${REPO_ROOT}${RIG_PATH}`, 'utf8')) as RigCharacterBundle;
  const player = createRigPlayer(bundle);
  player.play('walk');
  player.setOutfit('urban_jacket');
  player.setWeapon('chibi_wand');
  player.setHat('chibi_beret');
  const framesFor = (direction: string): RgbaSprite[] => {
    player.setDirection(direction);
    const frames: RgbaSprite[] = [];
    for (let frame = 0; frame < 8; frame += 1) {
      frames.push(player.renderFrame());
      player.step(140);
    }
    return frames;
  };

  const fronts = ['S', 'SE', 'E', 'W', 'SW'] as const;
  const backs = ['NE', 'N', 'NW'] as const;
  for (const direction of fronts) {
    for (const [index, frame] of framesFor(direction).entries()) {
      assert.equal(countEyes(frame), 2, `${direction} frame ${index} keeps exactly two 1x2 dark eyes`);
    }
  }
  for (const direction of backs) {
    for (const [index, frame] of framesFor(direction).entries()) {
      assert.equal(countEyes(frame), 0, `${direction} frame ${index} is back-facing with zero eyes`);
    }
  }
  for (const [target, source] of Object.entries(MIRRORS)) {
    const mirrored = framesFor(target);
    const stored = framesFor(source);
    assert.equal(mirrored.length, 8);
    for (let frame = 0; frame < 8; frame += 1) {
      const expected = mirrorRgbaX(stored[frame]!);
      assert.deepEqual(
        [...mirrored[frame]!.rgba],
        [...expected.rgba],
        `${target} frame ${frame} is the exact horizontal mirror of ${source}`,
      );
    }
  }
});
