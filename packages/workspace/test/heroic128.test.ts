import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { composeRigFrame, mirrorRgbaX, type RgbaSprite } from '../src/rig-compositor.ts';
import { HEROIC_128_PROFILE, type RigProfile } from '../src/rig-profile.ts';
import {
  decodeSpriteIndices,
  renderBaseActionStrip,
  renderHairLayer,
  renderOutfitLayer,
  renderSerialized,
  resolveActionDirection,
  type RigCharacterBundle,
  type SerializedActionMulti,
  type SerializedIndexedSprite,
} from '../src/rig-pipeline.ts';

const REPO_ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const LUTS = ['original', 'ember', 'frost', 'forest'];

/** Compile-local calibrated clone of HEROIC_128_PROFILE (shared profile source untouched). */
function compiledHeroicProfile(): RigProfile {
  const profile = structuredClone(HEROIC_128_PROFILE);
  profile.headHairSplit = {
    headBox: { x0: 0.34, y0: 0.2421875, x1: 0.66, y1: 0.405 },
    crownBox: { x0: 0.34, y0: 0.2421875, x1: 0.66, y1: 0.32 },
    bangsBox: { x0: 0.41, y0: 0.32, x1: 0.59, y1: 0.405 },
    backBox: { x0: 0.32, y0: 0.2421875, x1: 0.68, y1: 0.405 },
  };
  profile.neckY = 0.405;
  profile.body = { ...profile.body, headY: 68 };
  return profile;
}
const COMPILED_PROFILE = compiledHeroicProfile();

function sliceCellFrame(strip: RgbaSprite, cell: number, frame: number): RgbaSprite {
  const rgba = new Uint8Array(cell * cell * 4);
  for (let y = 0; y < cell; y += 1) {
    const start = (y * strip.width + frame * cell) * 4;
    rgba.set(strip.rgba.subarray(start, start + cell * 4), y * cell * 4);
  }
  return { width: cell, height: cell, rgba };
}

function headBounds(profile: RigProfile): { x0: number; y0: number; x1: number; y1: number } {
  const cell = profile.cell;
  const box = profile.headHairSplit.headBox;
  return {
    x0: Math.max(0, Math.floor(box.x0 * cell)),
    y0: Math.max(0, Math.floor(box.y0 * cell)),
    x1: Math.min(cell - 1, Math.ceil(box.x1 * cell) - 1),
    y1: Math.min(cell - 1, Math.ceil(box.y1 * cell) - 1),
  };
}

function referenceHeadTopY(profile: RigProfile): number {
  const sideIdentity = Math.round(profile.footY - profile.body.headY - profile.body.headRy);
  if (sideIdentity >= 0 && sideIdentity < profile.cell) return sideIdentity;
  const pitchCos = Math.sqrt(Math.max(0, 1 - profile.perspective.pitchSin * profile.perspective.pitchSin));
  return Math.round(profile.footY - profile.body.headY * pitchCos - profile.body.headRy);
}

function basePaletteColorSets(base: Pick<SerializedIndexedSprite, 'palette' | 'groups'>): {
  skin: Set<number>;
  outline: Set<number>;
} {
  const skin = new Set<number>();
  const outline = new Set<number>();
  for (let i = 0; i < base.palette.length; i += 1) {
    const [r, g, b] = base.palette[i]!;
    const key = (r << 16) | (g << 8) | b;
    if (base.groups[i] === 'skin') skin.add(key);
    else if (base.groups[i] === 'outline') outline.add(key);
  }
  return { skin, outline };
}

/** Semantic crown exposure (alignedHair omitted): base-palette skin/outline not preserved from base. */
function measureCrownExposure(
  composed: RgbaSprite,
  base: Pick<SerializedIndexedSprite, 'palette' | 'groups'>,
  baseFrame: RgbaSprite,
  profile: RigProfile,
  direction: string,
  headTopY: number,
): { skin: number; outline: number } {
  const cell = profile.cell;
  const head = headBounds(profile);
  const headDy = Math.round(headTopY - referenceHeadTopY(profile));
  const backFacing = direction === 'N';
  const box = backFacing ? profile.headHairSplit.headBox : profile.headHairSplit.crownBox;
  const x0 = Math.max(0, Math.floor(box.x0 * cell));
  const x1 = Math.min(cell - 1, Math.ceil(box.x1 * cell) - 1);
  const y0 = Math.max(0, Math.min(cell, Math.floor(box.y0 * cell) + headDy));
  const neckCut = Math.min(cell, Math.ceil(profile.neckY * cell) + headDy);
  const boxY1 = backFacing ? head.y1 + 1 + headDy : Math.ceil(box.y1 * cell) + headDy;
  const crownEnd = Math.max(y0, Math.min(boxY1, neckCut));
  const { skin: skinColors, outline: outlineColors } = basePaletteColorSets(base);
  let skin = 0;
  let outline = 0;
  for (let y = y0; y < crownEnd; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const p = (y * cell + x) * 4;
      if (composed.rgba[p + 3]! < 128) continue;
      const key = (composed.rgba[p]! << 16) | (composed.rgba[p + 1]! << 8) | composed.rgba[p + 2]!;
      const isSkin = skinColors.has(key);
      if (!isSkin && !outlineColors.has(key)) continue;
      if (!backFacing) {
        const preserved = baseFrame.rgba[p + 3]! >= 128
          && baseFrame.rgba[p] === composed.rgba[p]
          && baseFrame.rgba[p + 1] === composed.rgba[p + 1]
          && baseFrame.rgba[p + 2] === composed.rgba[p + 2];
        if (preserved) continue;
      }
      if (isSkin) skin += 1;
      else outline += 1;
    }
  }
  return { skin, outline };
}

function countDarkEyePixels(frame: RgbaSprite, profile: RigProfile, coverLayers: readonly RgbaSprite[]): number[] {
  const cell = profile.cell;
  const head = headBounds(profile);
  const faceY0 = Math.max(head.y0, Math.floor((head.y0 + head.y1) / 2));
  const faceY1 = Math.min(head.y1, cell - 1);
  const lum = (x: number, y: number): number => {
    const p = (y * cell + x) * 4;
    return frame.rgba[p]! * 0.299 + frame.rgba[p + 1]! * 0.587 + frame.rgba[p + 2]! * 0.114;
  };
  const opaque = (x: number, y: number): boolean => {
    if (x < 0 || x >= cell || y < 0 || y >= cell) return false;
    const p = (y * cell + x) * 4;
    if (frame.rgba[p + 3]! < 128) return false;
    for (const layer of coverLayers) if (layer.rgba[p + 3]! >= 128) return false;
    return true;
  };
  const lums: number[] = [];
  for (let y = faceY0; y <= faceY1; y += 1) {
    for (let x = head.x0; x <= head.x1; x += 1) if (opaque(x, y)) lums.push(lum(x, y));
  }
  if (lums.length === 0) return [];
  lums.sort((a, b) => a - b);
  const median = lums[lums.length >> 1]!;
  const dark = new Set<number>();
  for (let y = faceY0; y <= faceY1; y += 1) {
    for (let x = head.x0; x <= head.x1; x += 1) {
      if (!opaque(x, y) || !opaque(x - 1, y) || !opaque(x + 1, y) || !opaque(x, y - 1) || !opaque(x, y + 1)) continue;
      const p = (y * cell + x) * 4;
      const r = frame.rgba[p]!, g = frame.rgba[p + 1]!, b = frame.rgba[p + 2]!;
      if (lum(x, y) >= median - 45 || lum(x, y) > 90) continue;
      if (r > g + 25 && r > b + 25) continue;
      if (r > g + 20 && b > g + 20) continue;
      dark.add(y * cell + x);
    }
  }
  const maxWidth = Math.max(4, Math.floor(cell * 0.15));
  const maxHeight = Math.max(5, Math.floor(cell * 0.15));
  const visited = new Set<number>();
  const comps: Array<{ minX: number; maxX: number; minY: number; maxY: number; area: number }> = [];
  for (const start of dark) {
    if (visited.has(start)) continue;
    const stack = [start];
    visited.add(start);
    let minX = cell, maxX = -1, minY = cell, maxY = -1, area = 0;
    while (stack.length > 0) {
      const id = stack.pop()!;
      const x = id % cell, y = (id - x) / cell;
      area += 1;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
        const nid = ny * cell + nx;
        if (!dark.has(nid) || visited.has(nid)) continue;
        visited.add(nid);
        stack.push(nid);
      }
    }
    const width = maxX - minX + 1;
    const height = maxY - minY + 1;
    if (area >= 2 && area <= 16 && height >= 2 && height >= width && width <= maxWidth && height <= maxHeight) {
      comps.push({ minX, maxX, minY, maxY, area });
    }
  }
  const headCenter = (head.x0 + head.x1) / 2;
  const maxMidOffset = Math.max(4, Math.floor((head.x1 - head.x0 + 1) * 0.25));
  const maxCenterDy = Math.max(2, Math.floor(cell * 0.05));
  const paired = new Set<number>();
  for (let i = 0; i < comps.length; i += 1) {
    for (let j = i + 1; j < comps.length; j += 1) {
      const a = comps[i]!, b = comps[j]!;
      const ax = (a.minX + a.maxX) / 2, ay = (a.minY + a.maxY) / 2;
      const bx = (b.minX + b.maxX) / 2, by = (b.minY + b.maxY) / 2;
      if (Math.abs(ay - by) > maxCenterDy) continue;
      if (Math.abs(ax - bx) < 2) continue;
      if (Math.abs((ax + bx) / 2 - headCenter) > maxMidOffset) continue;
      paired.add(i);
      paired.add(j);
    }
  }
  const pixels: number[] = [];
  for (const i of paired) pixels.push(comps[i]!.area);
  return pixels;
}

function collectIndexedSprites(value: unknown): SerializedIndexedSprite[] {
  const out: SerializedIndexedSprite[] = [];
  const visit = (node: unknown): void => {
    if (node === null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    const object = node as Record<string, unknown>;
    if (typeof object.indices === 'string') out.push(object as unknown as SerializedIndexedSprite);
    else Object.values(object).forEach(visit);
  };
  visit(value);
  return out;
}

test('shipped heroic_128_pilot bundle identity, viewport, walk strip, and Viewer parity', async () => {
  const rigPath = join(REPO_ROOT, 'packages/workspace/rigs/heroic_128_pilot/rig.json');
  const viewerPath = join(REPO_ROOT, 'packages/viewer/assets/heroic128-pilot-data.json');
  const [rigBytes, viewerBytes] = await Promise.all([readFile(rigPath), readFile(viewerPath)]);
  assert.equal(Buffer.compare(rigBytes, viewerBytes), 0, 'Viewer data is byte-identical to rig.json');
  const bundle = JSON.parse(rigBytes.toString('utf8')) as RigCharacterBundle;
  assert.equal(bundle.schemaVersion, 'pxs-rig-character/1');
  assert.equal(bundle.id, 'heroic_128_pilot');
  assert.equal(bundle.profile, 'heroic_128');
  assert.equal(bundle.cell, 128);
  assert.deepEqual(bundle.viewport, { width: 128, height: 148, baseOffsetY: 16 });
  assert.deepEqual(Object.keys(bundle.actions), ['walk']);
  assert.deepEqual(Object.keys(bundle.outfits), ['paladin_armor']);
  assert.deepEqual(bundle.outfits.paladin_armor, { id: 'paladin_armor', label: 'Paladin Armor' });
  assert.equal(bundle.defaultOutfit, 'paladin_armor');

  const action = bundle.actions.walk as SerializedActionMulti;
  assert.equal(action.id, 'walk');
  assert.equal(action.frameDurationMs, 140);
  assert.equal(action.loop, true);
  assert.equal(action.weaponSocket, 'weapon_float');
  assert.deepEqual(Object.keys(action.directions), ['S', 'E', 'N']);
  assert.equal(Object.hasOwn(action.directions, 'W'), false, 'W is derived, never stored');
  const viewport = bundle.viewport;

  const sprites = collectIndexedSprites(bundle);
  assert.equal(sprites.length, 101, 'expected shipped indexed sprite count');
  for (const sprite of sprites) {
    assert.equal(sprite.codec, 'rle-b64/1');
    assert.equal(decodeSpriteIndices(sprite).byteLength, sprite.width * sprite.height);
  }

  for (const direction of ['S', 'E', 'N'] as const) {
    const view = action.directions[direction]!;
    assert.deepEqual([view.strip.width, view.strip.height], [1024, 128], `${direction} eight-frame strip`);
    assert.equal(view.strip.codec, 'rle-b64/1');
    assert.deepEqual(Object.keys(view.strip.luts), LUTS, `${direction} base LUTs`);
    const hairLayers = view.hairLayers!;
    assert.deepEqual(Object.keys(hairLayers.luts), LUTS, `${direction} hair LUTs`);
    assert.equal(hairLayers.frames.length, 8, `${direction} hair frames`);
    const outfitSet = view.outfits!.paladin_armor!;
    assert.deepEqual(Object.keys(outfitSet.luts), LUTS, `${direction} outfit LUTs`);
    assert.equal(outfitSet.frames.length, 8, `${direction} outfit frames`);
    assert.equal(view.sockets.length, 8, `${direction} sockets`);
    for (let frame = 0; frame < 8; frame += 1) {
      assert.equal(view.sockets[frame]!.frame, frame + 1);
      const hairFrame = hairLayers.frames[frame]!;
      assert.equal(hairFrame.frame, frame + 1);
      for (const layer of [hairFrame.hair_bangs, hairFrame.hair_back, hairFrame.hair_top, outfitSet.frames[frame]!]) {
        assert.deepEqual([layer.width, layer.height], [128, 128]);
        assert.equal(layer.codec, 'rle-b64/1');
        assert.equal(decodeSpriteIndices(layer).byteLength, 128 * 128);
      }
    }
    if (direction === 'N') {
      assert.equal(view.zOrder === undefined, false, 'N uses back-view z-order');
      assert.ok(view.zOrder!.indexOf('hair_back') > view.zOrder!.indexOf('base_body'));
      assert.ok(view.zOrder!.indexOf('hair_back') > view.zOrder!.indexOf('outfit'));
    } else {
      assert.equal(view.zOrder, undefined);
    }
  }

  assert.deepEqual(Object.keys(bundle.weapons), ['paladin_greatsword']);
  const sword = bundle.weapons.paladin_greatsword!;
  assert.equal(sword.label, 'Paladin Greatsword');
  assert.equal(sword.kind, 'weapon');
  assert.equal(sword.mount, 'weapon_grip');
  assert.equal(sword.socket, 'weapon_float');
  assert.equal(sword.rotateWithSocket, false);
  assert.equal(sword.defaultAxisDeg, 0);
  assert.equal(sword.hairMode, 'accessory');
  assert.deepEqual(sword.offset, { x: 0, y: 0 });
  assert.equal(sword.anchor.x, sword.targetSize[0] * 0.5);
  assert.equal(sword.anchor.y, sword.targetSize[1] * 0.85);
  assert.deepEqual(Object.keys(sword.sprite.luts), LUTS);
  assert.equal(sword.sprite.codec, 'rle-b64/1');

  assert.deepEqual(Object.keys(bundle.hats), ['paladin_circlet']);
  const circlet = bundle.hats.paladin_circlet!;
  assert.equal(circlet.label, 'Paladin Circlet');
  assert.equal(circlet.kind, 'hat');
  assert.equal(circlet.mount, 'headwear');
  assert.equal(circlet.socket, 'head_top');
  assert.equal(circlet.rotateWithSocket, false);
  assert.equal(circlet.defaultAxisDeg, -90);
  assert.equal(circlet.hairMode, 'accessory');
  assert.deepEqual(circlet.targetSize, [20, 13]);
  assert.deepEqual(circlet.offset, { x: 0, y: 10 });
  assert.equal(circlet.anchor.x, circlet.targetSize[0] * 0.5);
  assert.equal(circlet.anchor.y, circlet.targetSize[1] * 0.5);
  assert.deepEqual(Object.keys(circlet.sprite.luts), LUTS);
  assert.equal(circlet.sprite.codec, 'rle-b64/1');

  const mirrored = resolveActionDirection(action, COMPILED_PROFILE, 'W');
  assert.equal(mirrored.key, 'E');
  assert.equal(mirrored.mirrored, true);
  assert.equal(mirrored.view, action.directions.E);
  const eastStrip = renderSerialized(mirrored.view.strip, 'original');
  assert.equal(eastStrip.width, viewport.width * 8);
  assert.equal(eastStrip.height, 128);
  for (let frame = 0; frame < 8; frame += 1) {
    const eastFrame = sliceCellFrame(eastStrip, 128, frame);
    const westFrame = mirrorRgbaX(eastFrame);
    assert.equal(westFrame.width, 128);
    assert.equal(westFrame.height, 128);
    for (let y = 0; y < 128; y += 1) {
      for (let x = 0; x < 128; x += 1) {
        const e = (y * 128 + (127 - x)) * 4;
        const w = (y * 128 + x) * 4;
        assert.deepEqual(
          [...westFrame.rgba.subarray(w, w + 4)],
          [...eastFrame.rgba.subarray(e, e + 4)],
          `W frame ${frame + 1} mirrors E frame ${frame + 1} at (${x},${y})`,
        );
      }
    }
  }

  for (const direction of ['S', 'E', 'N'] as const) {
    const view = action.directions[direction]!;
    let bangsOpaque = 0, backOpaque = 0, topOpaque = 0;
    for (let frame = 0; frame < 8; frame += 1) {
      const hairFrame = view.hairLayers!.frames[frame]!;
      const bangs = renderHairLayer(hairFrame.hair_bangs, view.hairLayers!, 'original');
      const back = renderHairLayer(hairFrame.hair_back, view.hairLayers!, 'original');
      const top = renderHairLayer(hairFrame.hair_top, view.hairLayers!, 'original');
      for (let p = 0; p < 128 * 128; p += 1) {
        if (bangs.rgba[p * 4 + 3]! >= 128) bangsOpaque += 1;
        if (back.rgba[p * 4 + 3]! >= 128) backOpaque += 1;
        if (top.rgba[p * 4 + 3]! >= 128) topOpaque += 1;
      }
    }
    if (direction === 'N') {
      assert.equal(bangsOpaque, 0, 'N keeps hair_bangs empty');
      assert.ok(backOpaque > 0, 'N hair_back carries back-of-head hair');
      assert.ok(topOpaque > 0, 'N hair_top carries crown hair');
    } else {
      assert.ok(bangsOpaque > 0, `${direction} keeps hair_bangs`);
      assert.ok(backOpaque > 0, `${direction} keeps hair_back`);
      assert.ok(topOpaque > 0, `${direction} keeps hair_top`);
    }
  }

  const nView = action.directions.N!;
  for (let frame = 0; frame < 8; frame += 1) {
    const base = sliceCellFrame(renderSerialized(nView.strip, 'original'), 128, frame);
    const hairFrame = nView.hairLayers!.frames[frame]!;
    const hair = {
      bangs: renderHairLayer(hairFrame.hair_bangs, nView.hairLayers!, 'original'),
      back: renderHairLayer(hairFrame.hair_back, nView.hairLayers!, 'original'),
      top: renderHairLayer(hairFrame.hair_top, nView.hairLayers!, 'original'),
    };
    const outfitSet = nView.outfits!.paladin_armor!;
    const outfit = renderOutfitLayer(outfitSet.frames[frame]!, outfitSet, 'original');
    const composed = composeRigFrame({
      base,
      outfit,
      hair,
      ...(nView.zOrder === undefined ? {} : { zOrder: nView.zOrder }),
    });
    const exposure = measureCrownExposure(
      composed,
      nView.strip,
      base,
      COMPILED_PROFILE,
      'N',
      nView.sockets[frame]!.sockets.head_top!.y,
    );
    assert.equal(exposure.skin, 0, `N frame ${frame + 1} exposes zero crown skin`);
    assert.equal(exposure.outline, 0, `N frame ${frame + 1} exposes zero crown outline`);
    assert.deepEqual(
      countDarkEyePixels(composed, COMPILED_PROFILE, [hair.top, hair.bangs, hair.back, outfit]),
      [],
      `N frame ${frame + 1} has zero dark eye pixels`,
    );
  }

  // Compile-local calibration keeps red collar / silver pauldrons out of BASE (hair + base only)
  // while ARMOR retains them; crown seal stays closed on every frame.
  const isRed = (r: number, g: number, b: number): boolean => r > 150 && r > g + 60 && r > b + 40 && g < 110;
  const isSilver = (r: number, g: number, b: number): boolean => Math.max(r, g, b) - Math.min(r, g, b) < 35 && Math.min(r, g, b) > 150;
  const pixelKey = (rgba: Uint8Array, p: number): string => `${rgba[p]},${rgba[p + 1]},${rgba[p + 2]}`;
  const crownGapPx = (frame: RgbaSprite): number => {
    const crown = COMPILED_PROFILE.headHairSplit.crownBox;
    const x0 = Math.floor(crown.x0 * 128);
    const x1 = Math.ceil(crown.x1 * 128);
    const y0 = Math.floor(crown.y0 * 128);
    const y1 = Math.ceil(crown.y1 * 128);
    const w = x1 - x0;
    const h = y1 - y0;
    const visited = new Uint8Array(w * h);
    const queue: number[] = [];
    const enqueue = (x: number, y: number): void => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const p = y * w + x;
      if (visited[p] === 1 || frame.rgba[((y0 + y) * 128 + x0 + x) * 4 + 3] !== 0) return;
      visited[p] = 1;
      queue.push(p);
    };
    for (let x = 0; x < w; x += 1) { enqueue(x, 0); enqueue(x, h - 1); }
    for (let y = 0; y < h; y += 1) { enqueue(0, y); enqueue(w - 1, y); }
    for (let head = 0; head < queue.length; head += 1) {
      const p = queue[head]!;
      const x = p % w;
      const y = Math.floor(p / w);
      enqueue(x - 1, y); enqueue(x + 1, y); enqueue(x, y - 1); enqueue(x, y + 1);
    }
    let gaps = 0;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (visited[y * w + x] === 0 && frame.rgba[((y0 + y) * 128 + x0 + x) * 4 + 3] === 0) gaps += 1;
      }
    }
    return gaps;
  };
  for (const direction of ['S', 'E', 'N'] as const) {
    const view = action.directions[direction]!;
    const outfitSet = view.outfits!.paladin_armor!;
    const collarKeys = outfitSet.palette.map((rgb) => rgb.join(',')).filter((key) => {
      const [r, g, b] = key.split(',').map(Number);
      return isRed(r!, g!, b!);
    });
    const pauldronKeys = outfitSet.palette.map((rgb) => rgb.join(',')).filter((key) => {
      const [r, g, b] = key.split(',').map(Number);
      return isSilver(r!, g!, b!);
    });
    assert.ok(collarKeys.length > 0, `${direction} armor palette has red collar tones`);
    assert.ok(pauldronKeys.length > 0, `${direction} armor palette has silver pauldron tones`);
    const baseStrip = renderSerialized(view.strip, 'original');
    for (let frame = 0; frame < 8; frame += 1) {
      const base = sliceCellFrame(baseStrip, 128, frame);
      const hairFrame = view.hairLayers!.frames[frame]!;
      const hair = {
        bangs: renderHairLayer(hairFrame.hair_bangs, view.hairLayers!, 'original'),
        back: renderHairLayer(hairFrame.hair_back, view.hairLayers!, 'original'),
        top: renderHairLayer(hairFrame.hair_top, view.hairLayers!, 'original'),
      };
      const outfit = renderOutfitLayer(outfitSet.frames[frame]!, outfitSet, 'original');
      const baseOnly = composeRigFrame({ base, hair, ...(view.zOrder === undefined ? {} : { zOrder: view.zOrder }) });
      const armorOnly = composeRigFrame({ base, outfit, hair, ...(view.zOrder === undefined ? {} : { zOrder: view.zOrder }) });
      let baseCollar = 0, basePauldron = 0, armorCollar = 0, armorPauldron = 0;
      for (let p = 0; p < 128 * 128 * 4; p += 4) {
        if (baseOnly.rgba[p + 3]! >= 128) {
          const key = pixelKey(baseOnly.rgba, p);
          if (collarKeys.includes(key)) baseCollar += 1;
          if (pauldronKeys.includes(key)) basePauldron += 1;
        }
        if (armorOnly.rgba[p + 3]! >= 128) {
          const key = pixelKey(armorOnly.rgba, p);
          if (collarKeys.includes(key)) armorCollar += 1;
          if (pauldronKeys.includes(key)) armorPauldron += 1;
        }
      }
      assert.equal(baseCollar, 0, `${direction} BASE frame ${frame + 1} has zero red collar pixels`);
      assert.equal(basePauldron, 0, `${direction} BASE frame ${frame + 1} has zero silver pauldron pixels`);
      assert.ok(armorCollar > 0, `${direction} ARMOR frame ${frame + 1} retains red collar pixels`);
      assert.ok(armorPauldron > 0, `${direction} ARMOR frame ${frame + 1} retains silver pauldron pixels`);
      assert.equal(crownGapPx(armorOnly), 0, `${direction} frame ${frame + 1} crown gap stays closed`);
    }
  }
});
