import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { createRigPlayer } from '@pxs-gen/runtime';
import { composeRigFrame, mirrorRgbaX, type RgbaSprite } from '../src/rig-compositor.ts';
import { HEROIC_128_PROFILE } from '../src/rig-profile.ts';
import {
  decodeSpriteIndices,
  renderHairLayer,
  renderOutfitLayer,
  renderSerialized,
  resolveActionDirection,
  type RigCharacterBundle,
  type SerializedActionMulti,
  type SerializedGear,
  type SerializedIndexedSprite,
} from '../src/rig-pipeline.ts';

const REPO_ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const LUTS = ['original', 'ember', 'frost', 'forest'];


function sliceCellFrame(strip: RgbaSprite, cell: number, frame: number): RgbaSprite {
  const rgba = new Uint8Array(cell * cell * 4);
  for (let y = 0; y < cell; y += 1) {
    const start = (y * strip.width + frame * cell) * 4;
    rgba.set(strip.rgba.subarray(start, start + cell * 4), y * cell * 4);
  }
  return { width: cell, height: cell, rgba };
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

/** Semantic crown exposure measured from the shipped head socket, not a profile clone. */
function measureCrownExposure(
  composed: RgbaSprite,
  base: Pick<SerializedIndexedSprite, 'palette' | 'groups'>,
  cell: number,
  headTopY: number,
): { skin: number; outline: number } {
  const x0 = Math.floor(cell * 0.34);
  const x1 = Math.ceil(cell * 0.66) - 1;
  const y0 = headTopY;
  const crownEnd = Math.min(cell, headTopY + 30);
  const { skin: skinColors, outline: outlineColors } = basePaletteColorSets(base);
  let skin = 0;
  let outline = 0;
  for (let y = y0; y < crownEnd; y += 1) for (let x = x0; x <= x1; x += 1) {
    const p = (y * cell + x) * 4;
    if (composed.rgba[p + 3]! < 128) continue;
    const key = (composed.rgba[p]! << 16) | (composed.rgba[p + 1]! << 8) | composed.rgba[p + 2]!;
    if (skinColors.has(key)) skin += 1;
    else if (outlineColors.has(key)) outline += 1;
  }
  return { skin, outline };
}

function countDarkEyePixels(frame: RgbaSprite, cell: number, headTopY: number, coverLayers: readonly RgbaSprite[]): number[] {
  const head = { x0: Math.floor(cell * 0.34), x1: Math.ceil(cell * 0.66) - 1, y0: headTopY + 8, y1: Math.min(cell - 1, headTopY + 30) };
  const faceY0 = head.y0;
  const faceY1 = head.y1;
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
  assert.deepEqual(Object.keys(bundle.outfits), ['paladin_armor', 'paladin_helm_armor']);
  assert.deepEqual(bundle.outfits.paladin_armor, { id: 'paladin_armor', label: 'Paladin Armor' });
  assert.deepEqual(bundle.outfits.paladin_helm_armor, {
    id: 'paladin_helm_armor',
    label: 'Paladin Helm Armor',
    coverage: 'full_head',
    headOcclude: 'full',
    suppressesHeadgear: true,
  });
  assert.equal(bundle.defaultOutfit, 'paladin_armor');
  assert.deepEqual(bundle.slotSchema?.sockets, ['hand_R', 'hand_L', 'weapon_float', 'back', 'head_top']);
  assert.deepEqual(
    bundle.slotSchema?.equipmentSlots.map((slot) => slot.id),
    ['hand_R', 'hand_L', 'weapon_float', 'headgear', 'back'],
  );
  assert.equal(bundle.slotSchema?.primaryWeaponSlot, 'hand_R');

  const action = bundle.actions.walk as SerializedActionMulti;
  assert.ok(bundle.telemetry.extraction !== undefined, 'extraction telemetry is defined');
  assert.deepEqual(Object.keys(bundle.telemetry.extraction), ['walk:S', 'walk:E', 'walk:N']);
  for (const [key, entry] of Object.entries(bundle.telemetry.extraction)) {
    assert.equal(entry.frames.length, 8, `${key} frames`);
    assert.equal(entry.floatingFootAlert, false, `${key} floatingFootAlert`);
  }
  assert.equal(action.id, 'walk');
  assert.equal(action.frameDurationMs, 140);
  assert.equal(action.loop, true);
  assert.equal(action.weaponSocket, 'weapon_float');
  assert.deepEqual(Object.keys(action.directions), ['S', 'E', 'N']);
  assert.equal(Object.hasOwn(action.directions, 'W'), false, 'W is derived, never stored');
  const viewport = bundle.viewport;

  const sprites = collectIndexedSprites(bundle);
  assert.ok(sprites.length > 0, 'expected shipped indexed sprites');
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
    for (const outfitId of ['paladin_armor', 'paladin_helm_armor'] as const) {
      const outfitSet = view.outfits![outfitId]!;
      assert.deepEqual(Object.keys(outfitSet.luts), LUTS, `${direction} ${outfitId} outfit LUTs`);
      assert.equal(outfitSet.frames.length, 8, `${direction} ${outfitId} outfit frames`);
    }
    const outfitSet = view.outfits!.paladin_armor!;
    const helmOutfitSet = view.outfits!.paladin_helm_armor!;
    assert.equal(view.sockets.length, 8, `${direction} sockets`);
    for (let frame = 0; frame < 8; frame += 1) {
      assert.equal(view.sockets[frame]!.frame, frame + 1);
      const hairFrame = hairLayers.frames[frame]!;
      assert.equal(hairFrame.frame, frame + 1);
      for (const layer of [
        hairFrame.hair_bangs,
        hairFrame.hair_back,
        hairFrame.hair_top,
        outfitSet.frames[frame]!,
        helmOutfitSet.frames[frame]!,
      ]) {
        assert.deepEqual([layer.width, layer.height], [128, 128]);
        assert.equal(layer.codec, 'rle-b64/1');
        assert.equal(decodeSpriteIndices(layer).byteLength, 128 * 128);
      }
    }
    if (direction === 'N') {
      assert.equal(view.zOrder === undefined, false, 'N uses back-view z-order');
      assert.ok(view.zOrder!.indexOf('hair_back') > view.zOrder!.indexOf('base_body'));
      assert.ok(view.zOrder!.indexOf('hair_back') > view.zOrder!.indexOf('outfit'));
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
  assert.equal(sword.grip, '2h');
  assert.equal((sword as SerializedGear & { weaponClass?: string }).weaponClass, 'heavy');
  assert.deepEqual(sword.compatibleSlots, ['hand_R', 'weapon_float']);
  assert.equal(sword.socket, 'weapon_float');
  assert.equal(sword.hairMode, 'accessory');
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
  assert.deepEqual(circlet.offset, { x: 0, y: 6 });
  assert.equal(circlet.hairMode, 'accessory');
  assert.deepEqual(Object.keys(circlet.sprite.luts), LUTS);
  assert.equal(circlet.sprite.codec, 'rle-b64/1');

  const mirrored = resolveActionDirection(action, HEROIC_128_PROFILE, 'W');
  assert.equal(mirrored.key, 'E');
  assert.equal(mirrored.mirrored, true);
  assert.equal(mirrored.view, action.directions.E);
  const player = createRigPlayer(bundle);
  player.setDirection('E');
  for (let frame = 0; frame < 8; frame += 1) {
    const eastFrame = player.renderFrame();
    player.setDirection('W');
    const westFrame = player.renderFrame();
    const expectedWest = mirrorRgbaX(eastFrame);
    assert.deepEqual(
      [...westFrame.rgba],
      [...expectedWest.rgba],
      `runtime W frame ${frame + 1} exactly mirrors E frame ${frame + 1}`,
    );
    player.setDirection('E');
    player.step(action.frameDurationMs);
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
      assert.ok(backOpaque + topOpaque > 100, 'N carries back-of-head and crown hair');
    } else {
      assert.ok(bangsOpaque + backOpaque + topOpaque > 100, `${direction} carries visible hair`);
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
      128,
      nView.sockets[frame]!.sockets.head_top!.y,
    );
    assert.equal(exposure.skin, 0, `N frame ${frame + 1} exposes zero crown skin`);
    assert.equal(exposure.outline, 0, `N frame ${frame + 1} exposes zero crown outline`);
    assert.deepEqual(
      countDarkEyePixels(composed, 128, nView.sockets[frame]!.sockets.head_top!.y, [hair.top, hair.bangs, hair.back, outfit]),
      [],
      `N frame ${frame + 1} has zero dark eye pixels`,
    );
  }

  // Compile-local calibration keeps red collar / silver pauldrons out of BASE (hair + base only)
  // while ARMOR retains them; crown seal stays closed on every frame.
  const isRed = (r: number, g: number, b: number): boolean => r > 150 && g < 80 && b < 90 && r > g + 80 && r > b + 80;
  const isSilver = (r: number, g: number, b: number): boolean => Math.max(r, g, b) - Math.min(r, g, b) < 35 && Math.min(r, g, b) > 150;
  const crownGapPx = (frame: RgbaSprite, headBaseline: number): number => {
    const x0 = Math.floor(0.34 * 128);
    const x1 = Math.ceil(0.66 * 128);
    const y0 = headBaseline;
    const y1 = headBaseline + 16;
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
    const baseStrip = renderSerialized(view.strip, 'original');
    const headBaseline = Math.min(...view.sockets.map((frame) => frame.sockets.head_top!.y));
    for (let frame = 0; frame < 8; frame += 1) {
      const base = sliceCellFrame(baseStrip, 128, frame);
      const hairFrame = view.hairLayers!.frames[frame]!;
      const hair = {
        bangs: renderHairLayer(hairFrame.hair_bangs, view.hairLayers!, 'original'),
        back: renderHairLayer(hairFrame.hair_back, view.hairLayers!, 'original'),
        top: renderHairLayer(hairFrame.hair_top, view.hairLayers!, 'original'),
      };
      const headDy = view.sockets[frame]!.sockets.head_top!.y - headBaseline;
      assert.ok(headDy <= 1, `${direction} frame ${frame + 1} keeps head drift <= 1`);
      const neckCut = Math.ceil(HEROIC_128_PROFILE.neckY * 128) + headDy;
      for (const layer of [hair.bangs, hair.back, hair.top]) {
        for (let y = neckCut; y < 128; y += 1) for (let x = 0; x < 128; x += 1) {
          assert.equal(layer.rgba[(y * 128 + x) * 4 + 3]! >= 128, false, `${direction} frame ${frame + 1} hair stays above neck cut ${neckCut}`);
        }
      }
      const outfit = renderOutfitLayer(outfitSet.frames[frame]!, outfitSet, 'original');
      const baseOnly = composeRigFrame({ base, hair, ...(view.zOrder === undefined ? {} : { zOrder: view.zOrder }) });
      const armorOnly = composeRigFrame({ base, outfit, hair, ...(view.zOrder === undefined ? {} : { zOrder: view.zOrder }) });
      let baseCollar = 0, basePauldron = 0, armorCollar = 0, armorPauldron = 0;
      for (let y = neckCut; y < neckCut + 24; y += 1) for (let x = 0; x < 128; x += 1) {
        const p = (y * 128 + x) * 4;
        if (baseOnly.rgba[p + 3]! >= 128) {
          const r = baseOnly.rgba[p]!, g = baseOnly.rgba[p + 1]!, b = baseOnly.rgba[p + 2]!;
          if (y < neckCut + 16 && isRed(r, g, b)) baseCollar += 1;
          if (isSilver(r, g, b)) basePauldron += 1;
        }
        if (armorOnly.rgba[p + 3]! >= 128) {
          const r = armorOnly.rgba[p]!, g = armorOnly.rgba[p + 1]!, b = armorOnly.rgba[p + 2]!;
          if (y < neckCut + 16 && isRed(r, g, b)) armorCollar += 1;
          if (isSilver(r, g, b)) armorPauldron += 1;
        }
      }
      assert.equal(baseCollar, 0, `${direction} BASE frame ${frame + 1} has zero red collar pixels`);
      assert.equal(basePauldron, 0, `${direction} BASE frame ${frame + 1} has zero silver pauldron pixels`);
      assert.ok(armorCollar > 0, `${direction} ARMOR frame ${frame + 1} retains red collar pixels`);
      assert.ok(armorPauldron > 0, `${direction} ARMOR frame ${frame + 1} retains silver pauldron pixels`);
      assert.equal(crownGapPx(armorOnly, headBaseline), 0, `${direction} frame ${frame + 1} crown gap stays closed`);
    }
  }
});

test('heroic_128_pilot full_head outfit hides hair, skin, and circlet and restores paladin_armor exactly', async () => {
  const rigPath = join(REPO_ROOT, 'packages/workspace/rigs/heroic_128_pilot/rig.json');
  const bundle = JSON.parse(await readFile(rigPath, 'utf8')) as RigCharacterBundle;
  const action = bundle.actions.walk as SerializedActionMulti;
  const key = (r: number, g: number, b: number): number => (r << 16) | (g << 8) | b;
  const hairColors = new Set<number>();
  for (const direction of ['S', 'E', 'N'] as const) {
    const hairLayers = action.directions[direction]!.hairLayers!;
    hairLayers.palette.forEach((rgb, index) => {
      if (hairLayers.groups[index] === 'hair') hairColors.add(key(...rgb));
    });
  }
  const skinColors = new Set<number>();
  const basePalette = action.directions.S!.strip;
  basePalette.palette.forEach((rgb, index) => {
    if (basePalette.groups[index] === 'skin') skinColors.add(key(...rgb));
  });
  const neckCut = Math.ceil(HEROIC_128_PROFILE.neckY * bundle.cell);
  const player = createRigPlayer(bundle);
  const renderFrames = (outfit: string, hat: string | null, direction: 'S' | 'E' | 'N' | 'W'): RgbaSprite[] => {
    player.setOutfit(outfit);
    player.setHat(hat);
    player.setDirection(direction);
    player.play('walk');
    const frames: RgbaSprite[] = [];
    for (let frame = 0; frame < 8; frame += 1) {
      frames.push(player.renderFrame());
      player.step(action.frameDurationMs);
    }
    return frames;
  };
  const differs = (a: RgbaSprite, b: RgbaSprite): boolean => a.rgba.some((value, index) => value !== b.rgba[index]);

  for (const direction of ['S', 'E', 'N', 'W'] as const) {
    const pre = renderFrames('paladin_armor', 'paladin_circlet', direction);
    const preNoHat = renderFrames('paladin_armor', null, direction);
    const helm = renderFrames('paladin_helm_armor', 'paladin_circlet', direction);
    const helmNoHat = renderFrames('paladin_helm_armor', null, direction);
    const restored = renderFrames('paladin_armor', 'paladin_circlet', direction);

    assert.ok(
      pre.some((frame, index) => differs(frame, preNoHat[index]!)),
      `${direction} circlet renders under paladin_armor before switching`,
    );
    for (let frame = 0; frame < 8; frame += 1) {
      const rendered = helm[frame]!;
      let blondeLeak = 0;
      let skinLeak = 0;
      for (let y = 0; y < bundle.cell; y += 1) {
        for (let x = 0; x < bundle.cell; x += 1) {
          const p = (y * bundle.cell + x) * 4;
          if (rendered.rgba[p + 3]! < 128) continue;
          const color = key(rendered.rgba[p]!, rendered.rgba[p + 1]!, rendered.rgba[p + 2]!);
          if (hairColors.has(color)) blondeLeak += 1;
          if (y < neckCut && skinColors.has(color)) skinLeak += 1;
        }
      }
      assert.equal(blondeLeak, 0, `${direction} frame ${frame + 1} zero blonde hair leak`);
      assert.equal(skinLeak, 0, `${direction} frame ${frame + 1} zero base skin leak`);
      assert.deepEqual([...helm[frame]!.rgba], [...helmNoHat[frame]!.rgba], `${direction} frame ${frame + 1} zero circlet pixels`);
      assert.deepEqual([...restored[frame]!.rgba], [...pre[frame]!.rgba], `${direction} frame ${frame + 1} restore exact`);
    }
  }
});
