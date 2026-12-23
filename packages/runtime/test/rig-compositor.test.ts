import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  applyUnifiedOutline,
  composeRigFrame,
  createRigPlayer,
  DEFAULT_Z_ORDER,
  encodeRigIndices,
  mirrorRgbaX,
  renderIndexedLayer,
  renderIndexedSprite,
  sliceCellFrame,
  transcodeRigBundle,
  type ComposeOptions,
  type GearSprite,
  type HairLayerSprites,
  type RigCharacterBundle,
  type RgbaSprite,
  type Rgb,
  type SerializedIndexedLayer,
  type SerializedIndexedSprite,
  type SocketId,
  type SocketPose,
  type VfxAsset,
  type VfxBank,
  type VfxRef,
} from '../src/index.ts';

type Color = readonly [number, number, number, number];
const RED: Color = [255, 0, 0, 255];
const GREEN: Color = [0, 255, 0, 255];
const BLUE: Color = [0, 0, 255, 255];
const YELLOW: Color = [255, 255, 0, 255];
const MAGENTA: Color = [255, 0, 255, 255];
const CYAN: Color = [0, 255, 255, 255];
const WHITE: Color = [255, 255, 255, 255];
const CLEAR: Color = [0, 0, 0, 0];

function solid(width: number, height: number, color: Color): RgbaSprite {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set(color, i * 4);
  return { width, height, rgba };
}

function withHole(sprite: RgbaSprite, x: number, y: number): RgbaSprite {
  const rgba = new Uint8Array(sprite.rgba);
  rgba[(y * sprite.width + x) * 4 + 3] = 0;
  return { width: sprite.width, height: sprite.height, rgba };
}

function pixel(sprite: RgbaSprite, x: number, y: number): number[] {
  const p = (y * sprite.width + x) * 4;
  return Array.from(sprite.rgba.subarray(p, p + 4));
}

function gear(sprite: RgbaSprite, mount: GearSprite['mount'], extra: Partial<GearSprite> = {}): GearSprite {
  return { ...sprite, anchor: { x: 0, y: 0 }, mount, ...extra };
}

function loadRig(name: string): RigCharacterBundle {
  const url = new URL(`../../workspace/rigs/${name}/rig.json`, import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8')) as RigCharacterBundle;
}

function multiView(bundle: RigCharacterBundle, actionId: string, direction: string) {
  const action = bundle.actions[actionId]!;
  if (action.directions === undefined) throw new Error(`action "${actionId}" is not multi-direction`);
  return action.directions[direction]!;
}

const SIDE = loadRig('side_chibi_64_mvp');
const COZY = loadRig('cozy_48_pilot');
const STUDIO = loadRig('studio_64_pilot');
const RIGS = [SIDE, COZY, STUDIO] as const;

function syntheticHair(back: RgbaSprite, bangs: RgbaSprite, top: RgbaSprite): HairLayerSprites {
  return { back, bangs, top };
}

const VFX_PALETTE: readonly Rgb[] = [
  [255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 255],
];

function makeVfxAsset(id: string, frames: readonly number[], overrides: Partial<VfxAsset> = {}): VfxAsset {
  const frameCount = frames.length / 4;
  const rowMajor = new Uint8Array(frames.length);
  for (let frame = 0; frame < frameCount; frame += 1) {
    for (let y = 0; y < 2; y += 1) {
      for (let x = 0; x < 2; x += 1) {
        rowMajor[y * frameCount * 2 + frame * 2 + x] = frames[frame * 4 + y * 2 + x]!;
      }
    }
  }
  const encoded = encodeRigIndices(rowMajor, 'rle-b64/1');
  return {
    schemaVersion: 'vfx-asset/1',
    id,
    label: id,
    frameDurationMs: 100,
    loop: false,
    cell: 2,
    strip: {
      width: 2 * (frames.length / 4),
      height: 2,
      transparentIndex: 3,
      codec: 'rle-b64/1',
      indices: encoded.data,
      palette: VFX_PALETTE.map((color) => [...color]),
      groups: ['glow', 'core', 'accent', 'outline'],
      luts: {
        original: VFX_PALETTE.map((color) => [...color]),
        ember: [[255, 0, 255], [255, 255, 0], [0, 255, 255], [0, 0, 0]],
        frost: [[100, 0, 200], [0, 100, 200], [0, 200, 100], [0, 0, 0]],
        forest: [[20, 180, 40], [180, 160, 20], [20, 80, 180], [0, 0, 0]],
      },
    },
    ...overrides,
  };
}

function makeVfxBank(...assets: VfxAsset[]): VfxBank {
  return { schemaVersion: 'vfx-bank/1', assets: Object.fromEntries(assets.map((asset) => [asset.id, asset])) };
}

function makeVfxRef(vfxId: string, overrides: Partial<VfxRef> = {}): VfxRef {
  return { vfxId, layer: 'front', triggerFrame: 0, ...overrides };
}

test('composeRigFrame draws Z0-Z8 layers in order and respects zOrder overrides', () => {
  const base = solid(8, 8, RED);
  const outfit = solid(8, 8, GREEN);
  const hair = syntheticHair(solid(8, 8, BLUE), solid(8, 8, YELLOW), solid(8, 8, MAGENTA));
  const sockets: Partial<Record<SocketId, SocketPose>> = {
    back: { x: 0, y: 0, z: -1, angleDeg: 0, layer: 'back' },
    hand_R: { x: 0, y: 0, z: 1, angleDeg: 0, layer: 'front' },
  };
  const attachments: NonNullable<ComposeOptions['attachments']> = [
    { gear: gear(solid(8, 8, WHITE), 'back', { rotateWithSocket: false }), socket: 'back', layer: 'back' },
    { gear: gear(solid(8, 8, CYAN), 'weapon_grip', { rotateWithSocket: false }), socket: 'hand_R', layer: 'front' },
  ];
  const compose = (zOrder?: readonly typeof DEFAULT_Z_ORDER[number][]): RgbaSprite => composeRigFrame({
    base,
    outfit,
    hair,
    sockets,
    attachments,
    ...(zOrder === undefined ? {} : { zOrder }),
  });

  assert.deepEqual(pixel(compose(), 3, 3), [...CYAN], 'front attachment (Z7) draws above hair_top (Z5)');
  assert.deepEqual(
    pixel(compose(['back', 'hair_back', 'base_body', 'outfit', 'hair_bangs', 'hair_top', 'outline']), 3, 3),
    [...MAGENTA],
    'hair_top (Z5) wins after dropping the front layer',
  );
  assert.deepEqual(
    pixel(compose(['back', 'hair_back', 'base_body', 'outfit', 'hair_bangs', 'outline']), 3, 3),
    [...YELLOW],
    'hair_bangs (Z4) wins after dropping hair_top and front',
  );
  assert.deepEqual(pixel(compose(['back', 'hair_back', 'base_body', 'outfit']), 3, 3), [...GREEN], 'outfit (Z3) above base');
  assert.deepEqual(pixel(compose(['back', 'hair_back', 'outfit', 'base_body']), 3, 3), [...RED], 'base (Z2) above outfit');
  assert.deepEqual(pixel(compose(['back', 'base_body']), 3, 3), [...RED], 'base (Z2) above back attachment (Z0)');
  assert.deepEqual(pixel(compose(['base_body', 'back']), 3, 3), [...WHITE], 'back attachment wins when reordered after base');
  assert.deepEqual(pixel(compose(['hair_back', 'base_body']), 3, 3), [...RED], 'hair_back (Z1) sits below base (Z2)');
  assert.deepEqual(pixel(compose(['base_body', 'hair_back']), 3, 3), [...BLUE], 'hair_back wins when reordered above base');
});

test('applyUnifiedOutline adds a 1px closed outer outline and leaves diagonal corners transparent', () => {
  const base = solid(4, 4, CLEAR);
  for (const [x, y] of [[1, 1], [2, 1], [1, 2], [2, 2]] as const) {
    base.rgba.set(RED, (y * 4 + x) * 4);
  }
  const outlined = applyUnifiedOutline(base, [10, 20, 30]);
  assert.deepEqual(pixel(outlined, 1, 1), [...RED]);
  assert.deepEqual(pixel(outlined, 1, 0), [10, 20, 30, 255]);
  assert.deepEqual(pixel(outlined, 2, 3), [10, 20, 30, 255]);
  assert.deepEqual(pixel(outlined, 0, 1), [10, 20, 30, 255]);
  assert.deepEqual(pixel(outlined, 0, 0), [...CLEAR], 'diagonal-only corner stays transparent');
  assert.deepEqual(pixel(outlined, 3, 3), [...CLEAR], 'diagonal-only corner stays transparent');
  let opaque = 0;
  for (let i = 3; i < outlined.rgba.length; i += 4) if (outlined.rgba[i]! >= 128) opaque += 1;
  assert.equal(opaque, 12);

  const composed = composeRigFrame({ base, unifiedOutline: true, outlineColor: [1, 2, 3] });
  assert.deepEqual(pixel(composed, 1, 0), [1, 2, 3, 255]);
  assert.deepEqual(pixel(composed, 0, 0), [...CLEAR]);
});

test('composeRigFrame keeps layers after outline visible and preserves outline-last pixels', () => {
  const base = withHole(solid(8, 8, RED), 5, 5);
  const hair = syntheticHair(solid(8, 8, CLEAR), solid(8, 8, CLEAR), solid(4, 4, MAGENTA));
  const sockets: Partial<Record<SocketId, SocketPose>> = {
    hand_R: { x: 0, y: 0, z: 1, angleDeg: 0, layer: 'front' },
  };
  const attachments: NonNullable<ComposeOptions['attachments']> = [
    { gear: gear(solid(2, 2, CYAN), 'weapon_grip', { rotateWithSocket: false }), socket: 'hand_R', layer: 'front' },
  ];
  const outlineFirst = composeRigFrame({
    base,
    hair,
    sockets,
    attachments,
    unifiedOutline: true,
    zOrder: ['base_body', 'outline', 'hair_top', 'front'],
  });
  assert.deepEqual(pixel(outlineFirst, 0, 0), [...CYAN], 'front attachment stays visible after outline');
  assert.deepEqual(pixel(outlineFirst, 3, 3), [...MAGENTA], 'hair_top stays visible after outline');
  assert.deepEqual(pixel(outlineFirst, 5, 5), [0, 0, 0, 255], 'outline still fills base hole');
  assert.deepEqual(pixel(outlineFirst, 4, 4), [...RED], 'base stays visible');

  const outlineLast = composeRigFrame({
    base,
    hair,
    sockets,
    attachments,
    unifiedOutline: true,
    zOrder: ['base_body', 'hair_top', 'front', 'outline'],
  });
  assert.deepEqual(outlineFirst.rgba, outlineLast.rgba, 'outline-before-later-layers matches outline-last pixels');
});

test('composeRigFrame applies helmet > hat > accessory occlusion and manual hair visibility', () => {
  const base = withHole(solid(8, 8, RED), 3, 3);
  const hair = syntheticHair(solid(8, 8, BLUE), solid(8, 8, YELLOW), solid(8, 8, MAGENTA));
  const sockets: Partial<Record<SocketId, SocketPose>> = {
    head_top: { x: 0, y: 0, z: 0.5, angleDeg: 0, layer: 'front' },
  };
  const hat = (mode: 'helmet' | 'hat' | 'accessory'): NonNullable<ComposeOptions['attachments']>[number] => ({
    gear: gear(solid(1, 1, CLEAR), 'headwear', { hairMode: mode }),
    socket: 'head_top',
  });

  const accessory = composeRigFrame({ base, hair, sockets, attachments: [hat('accessory')], hairVisibility: { bangs: false } });
  assert.deepEqual(pixel(accessory, 3, 3), [...MAGENTA], 'accessory keeps hair_top');

  const hatMode = composeRigFrame({ base, hair, sockets, attachments: [hat('hat')], hairVisibility: { bangs: false } });
  assert.deepEqual(pixel(hatMode, 3, 3), [...BLUE], 'hat hides hair_top but keeps hair_back');

  const helmet = composeRigFrame({ base, hair, sockets, attachments: [hat('helmet')], hairVisibility: { bangs: false } });
  assert.deepEqual(pixel(helmet, 3, 3), [...CLEAR], 'helmet hides hair_back and hair_top');

  const hatWithBangs = composeRigFrame({ base, hair, sockets, attachments: [hat('hat')] });
  assert.deepEqual(pixel(hatWithBangs, 3, 3), [...YELLOW], 'bangs stay visible under headgear');

  const strongest = composeRigFrame({ base, hair, sockets, attachments: [hat('accessory'), hat('helmet')], hairVisibility: { bangs: false } });
  assert.deepEqual(pixel(strongest, 3, 3), [...CLEAR], 'helmet wins over accessory');

  const manualTop = composeRigFrame({ base, hair, hairVisibility: { back: false, top: false } });
  assert.deepEqual(pixel(manualTop, 3, 3), [...YELLOW], 'manual hairVisibility hides back/top but keeps bangs');
});

test('composeRigFrame applies headOcclude top/full and suppressHeadgear while preserving non-headwear attachments', () => {
  const base = withHole(solid(8, 8, RED), 3, 3);
  const hair = syntheticHair(solid(8, 8, BLUE), solid(8, 8, YELLOW), solid(8, 8, MAGENTA));
  const sockets: Partial<Record<SocketId, SocketPose>> = {
    head_top: { x: 0, y: 0, z: 0.5, angleDeg: 0, layer: 'front' },
    hand_R: { x: 6, y: 6, z: 0.4, angleDeg: 0, layer: 'front' },
  };
  const headgear: NonNullable<ComposeOptions['attachments']>[number] = {
    gear: gear(solid(2, 2, WHITE), 'headwear', { hairMode: 'helmet' }),
    socket: 'head_top',
  };
  const weapon: NonNullable<ComposeOptions['attachments']>[number] = {
    gear: gear(solid(2, 2, CYAN), 'weapon_grip', { rotateWithSocket: false }),
    socket: 'hand_R',
  };

  const none = composeRigFrame({ base, hair, sockets });
  assert.deepEqual(pixel(none, 3, 3), [...MAGENTA], 'default occlusion keeps hair_top over the base hole');

  const top = composeRigFrame({ base, hair, sockets, headOcclude: 'top', hairVisibility: { top: true } });
  assert.deepEqual(pixel(top, 3, 3), [...YELLOW], 'headOcclude top hides hair_top despite manual hairVisibility');

  const full = composeRigFrame({
    base,
    hair,
    sockets,
    headOcclude: 'full',
    hairVisibility: { bangs: true, back: true, top: true },
  });
  assert.deepEqual(pixel(full, 3, 3), [...CLEAR], 'headOcclude full hides every hair layer despite manual hairVisibility');

  const suppressed = composeRigFrame({
    base,
    hair,
    sockets,
    attachments: [headgear, weapon],
    suppressHeadgear: true,
    hairVisibility: { bangs: false, top: false },
  });
  assert.deepEqual(pixel(suppressed, 3, 3), [...BLUE], 'suppressed helmet no longer hides hair_back');
  assert.deepEqual(pixel(suppressed, 0, 0), [...RED], 'headwear attachment is removed before rendering');
  assert.deepEqual(pixel(suppressed, 6, 6), [...CYAN], 'non-headwear attachment is preserved');

  const active = composeRigFrame({
    base,
    hair,
    sockets,
    attachments: [headgear, weapon],
    hairVisibility: { bangs: false, top: false },
  });
  assert.deepEqual(pixel(active, 3, 3), [...CLEAR], 'active helmet still hides hair_back');
  assert.deepEqual(pixel(active, 0, 0), [...WHITE], 'active headwear renders');
  assert.deepEqual(pixel(active, 6, 6), [...CYAN], 'weapon renders alongside headwear');
});

test('composeRigFrame applies hairTop dx/dy/scale/layer transforms', () => {
  const base = solid(8, 8, RED);
  const hair = syntheticHair(solid(8, 8, CLEAR), solid(8, 8, CLEAR), solid(4, 4, MAGENTA));

  const moved = composeRigFrame({ base, hair, hairTop: { dx: 2, dy: 1 } });
  assert.deepEqual(pixel(moved, 2, 1), [...MAGENTA]);
  assert.deepEqual(pixel(moved, 5, 4), [...MAGENTA]);
  assert.deepEqual(pixel(moved, 1, 1), [...RED]);
  assert.deepEqual(pixel(moved, 6, 5), [...RED]);

  const scaled = composeRigFrame({ base, hair, hairTop: { scale: 2 } });
  assert.deepEqual(pixel(scaled, 7, 7), [...MAGENTA]);
  assert.deepEqual(pixel(scaled, 0, 0), [...MAGENTA]);

  const backLayer = composeRigFrame({ base, hair, hairTop: { dx: 2, dy: 1, layer: 'back' } });
  assert.deepEqual(pixel(backLayer, 2, 1), [...RED], 'layer back draws hair_top before base');
});

test('renderIndexedSprite and renderIndexedLayer apply LUT presets and preserve transparency for raw and rle', () => {
  const rawEncoded = encodeRigIndices(Uint8Array.from([0, 1, 2]), 'raw-b64/1');
  const rleEncoded = encodeRigIndices(Uint8Array.from([0, 1, 2]), 'rle-b64/1');
  const baseSprite: SerializedIndexedSprite = {
    width: 3,
    height: 1,
    transparentIndex: 2,
    codec: rawEncoded.codec,
    indices: rawEncoded.data,
    palette: [[10, 20, 30], [40, 50, 60], [255, 255, 255]],
    groups: ['hair', 'outfit', 'outline'],
    luts: {
      original: [[10, 20, 30], [40, 50, 60], [255, 255, 255]],
      ember: [[200, 10, 10], [10, 200, 10], [0, 0, 0]],
      frost: [[1, 2, 3], [4, 5, 6], [0, 0, 0]],
      forest: [[7, 8, 9], [10, 11, 12], [0, 0, 0]],
    },
  };
  const rleSprite: SerializedIndexedSprite = { ...baseSprite, codec: rleEncoded.codec, indices: rleEncoded.data };

  const original = renderIndexedSprite(baseSprite);
  assert.deepEqual(pixel(original, 0, 0), [10, 20, 30, 255]);
  assert.deepEqual(pixel(original, 1, 0), [40, 50, 60, 255]);
  assert.deepEqual(pixel(original, 2, 0), [...CLEAR]);

  const ember = renderIndexedSprite(baseSprite, 'ember');
  assert.deepEqual(pixel(ember, 0, 0), [200, 10, 10, 255]);
  assert.deepEqual(pixel(ember, 1, 0), [10, 200, 10, 255]);
  assert.deepEqual(pixel(ember, 2, 0), [...CLEAR], 'transparent index stays transparent after LUT remap');
  assert.deepEqual(renderIndexedSprite(rleSprite, 'ember'), ember, 'raw and rle renders match');
  assert.deepEqual(renderIndexedSprite(baseSprite, 'missing-preset'), original, 'unknown preset falls back to base palette');

  const layerEncoded = encodeRigIndices(Uint8Array.from([0, 1]), 'raw-b64/1');
  const layer: SerializedIndexedLayer = { width: 2, height: 1, transparentIndex: 1, indices: layerEncoded.data, codec: layerEncoded.codec };
  const layerFrost = renderIndexedLayer(layer, {
    palette: [[5, 6, 7], [9, 9, 9]],
    luts: { original: [[5, 6, 7]], ember: [], frost: [[50, 60, 70]], forest: [] },
  }, 'frost');
  assert.deepEqual(pixel(layerFrost, 0, 0), [50, 60, 70, 255]);
  assert.deepEqual(pixel(layerFrost, 1, 0), [...CLEAR]);

  const cozyView = multiView(COZY, 'walk', 'S');
  const stripOriginal = renderIndexedSprite(cozyView.strip, 'original');
  const stripFrost = renderIndexedSprite(cozyView.strip, 'frost');
  assert.equal(stripOriginal.width, cozyView.strip.width);
  assert.equal(stripOriginal.height, cozyView.strip.height);
  for (let i = 3; i < stripOriginal.rgba.length; i += 4) {
    assert.equal(stripOriginal.rgba[i], stripFrost.rgba[i], 'real strip alpha mask preserved across LUT presets');
  }
  assert.notDeepEqual(Array.from(stripOriginal.rgba), Array.from(stripFrost.rgba), 'real strip colors change across LUT presets');
});

test('shipped rle strips and gear render pixel-identically to explicit raw fixtures on all three rigs', () => {
  for (const rig of RIGS) {
    const raw = transcodeRigBundle(rig, 'raw-b64/1');
    const views = Object.values(rig.actions).flatMap((action) => (
      action.directions === undefined ? [action] : Object.values(action.directions)
    ));
    const rawViews = Object.values(raw.actions).flatMap((action) => (
      action.directions === undefined ? [action] : Object.values(action.directions)
    ));
    assert.equal(views.length, rawViews.length, `${rig.id} view count`);
    for (let index = 0; index < views.length; index += 1) {
      assert.deepEqual(
        renderIndexedSprite(views[index]!.strip, 'original'),
        renderIndexedSprite(rawViews[index]!.strip, 'original'),
        `${rig.id} view ${index} raw vs rle`,
      );
    }
    for (const family of ['weapons', 'hats'] as const) {
      const gear = Object.values(rig[family]);
      const rawGear = Object.values(raw[family]);
      assert.equal(gear.length, rawGear.length, `${rig.id} ${family} count`);
      for (let index = 0; index < gear.length; index += 1) {
        assert.deepEqual(
          renderIndexedSprite(gear[index]!.sprite, 'original'),
          renderIndexedSprite(rawGear[index]!.sprite, 'original'),
          `${rig.id} ${family} ${index} raw vs rle`,
        );
      }
    }
  }
});

test('real cozy N zOrder draws hair_back/hair_top above base/outfit and omits hair_bangs', () => {
  const view = multiView(COZY, 'walk', 'N');
  const zOrder = view.zOrder;
  assert.ok(zOrder !== undefined, 'cozy N view carries an explicit zOrder');
  assert.ok(!zOrder.includes('hair_bangs'), 'N zOrder omits hair_bangs');
  assert.ok(zOrder.indexOf('hair_back') > zOrder.indexOf('base_body'));
  assert.ok(zOrder.indexOf('hair_back') > zOrder.indexOf('outfit'));
  assert.ok(zOrder.indexOf('hair_top') > zOrder.indexOf('base_body'));
  assert.equal(view.hairLayers, undefined, 'complete-skin cozy_48_pilot omits hairLayers');

  const player = createRigPlayer(COZY);
  player.setDirection('N');
  const frame = player.renderFrame();

  const base = sliceCellFrame(renderIndexedSprite(view.strip, 'original'), COZY.cell, 0);
  const outfitSet = view.outfits!.cozy_tunic!;
  const outfit = renderIndexedLayer(outfitSet.frames[0]!, outfitSet, 'original');
  const composedWithZOrder = composeRigFrame({ base, outfit, completeSkin: true, zOrder });
  assert.deepEqual(composedWithZOrder.rgba, frame.rgba, 'player composes the complete-skin N zOrder path');

  // Verify synthetic hair_back/hair_top draw above base/outfit and hair_bangs is omitted under N zOrder.
  const markerBase = solid(COZY.cell, COZY.cell, RED);
  const markerOutfit = solid(COZY.cell, COZY.cell, GREEN);
  const clearHair = solid(COZY.cell, COZY.cell, CLEAR);
  const backMarker = solid(COZY.cell, COZY.cell, CLEAR);
  backMarker.rgba.set(BLUE, (18 * COZY.cell + 18) * 4);
  const topMarker = solid(COZY.cell, COZY.cell, CLEAR);
  topMarker.rgba.set(BLUE, (20 * COZY.cell + 20) * 4);
  topMarker.rgba.set(MAGENTA, (22 * COZY.cell + 22) * 4);
  const bangsMarker = solid(COZY.cell, COZY.cell, CLEAR);
  bangsMarker.rgba.set(MAGENTA, (24 * COZY.cell + 24) * 4);
  const omittedMarker = composeRigFrame({
    base: markerBase,
    outfit: markerOutfit,
    hair: { bangs: bangsMarker, back: backMarker, top: topMarker },
    zOrder,
  });
  assert.deepEqual(pixel(omittedMarker, 18, 18), [...BLUE], 'synthetic hair_back draws independently above base/outfit in N zOrder');
  assert.deepEqual(pixel(omittedMarker, 20, 20), [...BLUE], 'synthetic hair_top draws above base/outfit in N zOrder');
  assert.deepEqual(pixel(omittedMarker, 22, 22), [...MAGENTA], 'synthetic hair_top draws above base/outfit in N zOrder');
  assert.deepEqual(pixel(omittedMarker, 24, 24), [...GREEN], 'synthetic hair_bangs marker suppressed by N zOrder');
  const defaultMarker = composeRigFrame({
    base: markerBase,
    hair: { bangs: bangsMarker, back: clearHair, top: clearHair },
  });
  assert.deepEqual(pixel(defaultMarker, 24, 24), [...MAGENTA], 'default zOrder draws the same synthetic marker');
});

test('cozy W equals horizontally mirrored E and side L equals mirrored R', () => {
  const cozyPlayer = createRigPlayer(COZY);
  cozyPlayer.setDirection('E');
  const east = cozyPlayer.renderFrame();
  cozyPlayer.setDirection('W');
  const west = cozyPlayer.renderFrame();
  assert.notDeepEqual(Array.from(east.rgba), Array.from(west.rgba));
  assert.deepEqual(west.rgba, mirrorRgbaX(east).rgba);

  const sidePlayer = createRigPlayer(SIDE);
  sidePlayer.setDirection('R');
  const right = sidePlayer.renderFrame();
  sidePlayer.setDirection('L');
  const left = sidePlayer.renderFrame();
  assert.notDeepEqual(Array.from(right.rgba), Array.from(left.rgba));
  assert.deepEqual(left.rgba, mirrorRgbaX(right).rgba);
});

test('slot override offsets shift weapon and hair_top attachments', () => {
  const makeLayeredSide = (): RigCharacterBundle => {
    const next = structuredClone(SIDE);
    delete next.slotSchema;
    delete next.outfits.adventurer_tunic!.composition;
    const grimoire = next.weapons.spirit_grimoire!;
    next.weapons = {
      ...next.weapons,
      iron_sword: {
        ...structuredClone(grimoire),
        id: 'iron_sword',
        label: 'Iron Sword',
        socket: 'hand_R',
        weaponClass: 'sword',
        grip: '1h',
        compatibleSlots: ['hand_R', 'hand_L', 'weapon_float', 'back'],
      },
    };
    const makeHairFrames = (frameCount: number) => {
      const encoded = encodeRigIndices(new Uint8Array(64 * 64).fill(24), 'raw-b64/1');
      const topBytes = new Uint8Array(64 * 64).fill(24);
      for (let y = 8; y < 14; y += 1) {
        for (let x = 28; x < 36; x += 1) topBytes[y * 64 + x] = 4;
      }
      const topEncoded = encodeRigIndices(topBytes, 'raw-b64/1');
      const empty = { width: 64, height: 64, transparentIndex: 24, codec: 'raw-b64/1' as const, indices: encoded.data };
      const top = { width: 64, height: 64, transparentIndex: 24, codec: 'raw-b64/1' as const, indices: topEncoded.data };
      return Array.from({ length: frameCount }, (_, index) => ({ frame: index + 1, hair_bangs: empty, hair_back: empty, hair_top: top }));
    };
    for (const action of Object.values(next.actions)) {
      if (action.strip) {
        action.hairLayers = {
          transparentIndex: action.strip.transparentIndex,
          palette: structuredClone(action.strip.palette),
          groups: [...action.strip.groups],
          luts: structuredClone(action.strip.luts),
          frames: makeHairFrames(action.sockets?.length ?? 4),
        };
      }
    }
    const attack = structuredClone(next.actions.attack_unarmed!);
    attack.id = 'attack';
    delete attack.taxonomy;
    attack.weaponSocket = 'hand_R';
    next.actions.attack = attack;
    return next;
  };

  const baseBundle = makeLayeredSide();
  const overrideBundle = structuredClone(baseBundle);
  overrideBundle.slotOverrides = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: { weapon_float: { all: { offset: { x: 5, y: -2 } } } },
  };

  const baseline = createRigPlayer(baseBundle);
  baseline.setOutfit(null);
  baseline.setWeapon('iron_sword');
  const baselineFrame = baseline.renderFrame();

  const overridden = createRigPlayer(overrideBundle);
  overridden.setOutfit(null);
  overridden.setWeapon('iron_sword');
  const overriddenFrame = overridden.renderFrame();
  assert.notDeepEqual(Array.from(overriddenFrame.rgba), Array.from(baselineFrame.rgba));

  const shiftedBundle = structuredClone(baseBundle);
  const originalOffset = shiftedBundle.weapons.iron_sword!.offset;
  shiftedBundle.weapons.iron_sword!.offset = { x: originalOffset.x + 5, y: originalOffset.y - 2 };
  const reference = createRigPlayer(shiftedBundle);
  reference.setOutfit(null);
  reference.setWeapon('iron_sword');
  assert.deepEqual(overriddenFrame.rgba, reference.renderFrame().rgba);

  const handBundle = structuredClone(baseBundle);
  handBundle.slotOverrides = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: { weapon: { frames: { attack: { '1': { dx: 3, dy: 1 } } } } },
  };
  const handPlayer = createRigPlayer(handBundle);
  handPlayer.setOutfit(null);
  handPlayer.setWeapon('iron_sword');
  handPlayer.play('attack');
  handPlayer.step(110);
  const handFrame = handPlayer.renderFrame();
  const handBase = createRigPlayer(baseBundle);
  handBase.setOutfit(null);
  handBase.setWeapon('iron_sword');
  handBase.play('attack');
  handBase.step(110);
  assert.notDeepEqual(Array.from(handFrame.rgba), Array.from(handBase.renderFrame().rgba));

  const hairBase = createRigPlayer(baseBundle);
  const hairBaseline = hairBase.renderFrame();
  const hairOverrideBundle = structuredClone(baseBundle);
  hairOverrideBundle.slotOverrides = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: { hair_top: { all: { offset: { x: 2, y: 0 } } } },
  };
  const hairOverridden = createRigPlayer(hairOverrideBundle);
  assert.notDeepEqual(Array.from(hairOverridden.renderFrame().rgba), Array.from(hairBaseline.rgba));
});

test('composeRigFrame places back VFX before hair/base and front VFX before outline', () => {
  const base = withHole(solid(4, 4, RED), 1, 1);
  const hair = syntheticHair(withHole(solid(4, 4, BLUE), 2, 2), solid(4, 4, CLEAR), solid(4, 4, CLEAR));
  const sockets: Partial<Record<SocketId, SocketPose>> = {
    hand_R: { x: 2, y: 2, z: 1, angleDeg: 0, layer: 'front' },
  };
  const attachments: NonNullable<ComposeOptions['attachments']> = [
    { gear: gear(solid(4, 4, CYAN), 'weapon_grip', { rotateWithSocket: false }), socket: 'hand_R', layer: 'front' },
  ];
  const vfxBank = makeVfxBank(
    makeVfxAsset('back_arc', [0, 0, 0, 0]),
    makeVfxAsset('front_arc', [1, 1, 1, 1]),
  );
  const common = { base, hair, sockets, attachments, vfxBank, actionId: 'attack', frameIndex: 0, direction: 'R' };

  const backOnly = composeRigFrame({
    ...common,
    attachments: [],
    vfxRefs: [makeVfxRef('back_arc', { layer: 'back', anchor: 'hand_R' })],
  });
  assert.deepEqual(pixel(backOnly, 1, 1), [...BLUE], 'hair_back covers back VFX');
  assert.deepEqual(pixel(backOnly, 2, 2), [...RED], 'base_body covers back VFX');

  const frontOnly = composeRigFrame({
    ...common,
    vfxRefs: [makeVfxRef('front_arc', { anchor: 'hand_R' })],
  });
  assert.deepEqual(pixel(frontOnly, 1, 1), [...GREEN], 'front VFX covers hair and front attachments');

  const both = composeRigFrame({
    ...common,
    vfxRefs: [
      makeVfxRef('front_arc', { anchor: 'hand_R' }),
      makeVfxRef('back_arc', { layer: 'back', anchor: 'hand_R' }),
    ],
  });
  assert.deepEqual(pixel(both, 1, 1), [...GREEN], 'front VFX wins regardless of ref order');

  const outlined = composeRigFrame({
    base: solid(4, 4, CLEAR),
    vfxBank,
    vfxRefs: [makeVfxRef('front_arc', { anchor: 'hand_R' })],
    sockets,
    actionId: 'attack',
    frameIndex: 0,
    direction: 'R',
    unifiedOutline: true,
    outlineColor: [1, 2, 3],
  });
  assert.deepEqual(pixel(outlined, 1, 1), [...GREEN], 'front VFX remains visible inside the outline');
  assert.deepEqual(pixel(outlined, 0, 1), [1, 2, 3, 255], 'outline is added around front VFX');
});

test('composeRigFrame keeps back VFX below base/hair for custom N zOrder without changing legacy pixels', () => {
  const zOrder = ['base_body', 'outfit', 'hair_back', 'hair_top', 'back', 'front', 'outline'] as const;
  const base = withHole(solid(4, 4, RED), 3, 3);
  const hairBack = withHole(withHole(solid(4, 4, CYAN), 1, 1), 3, 3);
  const hairTop = solid(4, 4, CLEAR);
  hairTop.rgba.set(MAGENTA, 0);
  hairTop.rgba.set(MAGENTA, (2 * 4 + 2) * 4);
  const hair = syntheticHair(hairBack, solid(4, 4, CLEAR), hairTop);
  const outfit = withHole(solid(4, 4, GREEN), 1, 1);
  const vfxBank = makeVfxBank(
    makeVfxAsset('back_arc', [2, 2, 2, 2]),
    makeVfxAsset('front_arc', [1, 1, 1, 1]),
  );
  const common = { base, outfit, hair, zOrder, vfxBank, actionId: 'walk', frameIndex: 0, direction: 'N' };
  const vfxRefs = [
    makeVfxRef('back_arc', { layer: 'back', anchor: { x: 1, y: 1 } }),
    makeVfxRef('front_arc', { anchor: { x: 3, y: 3 } }),
  ];

  const legacy = composeRigFrame({ ...common, vfxRefs: [] });
  assert.deepEqual(pixel(legacy, 0, 0), [...MAGENTA], 'custom N order keeps hair_top above hair_back');
  assert.deepEqual(pixel(legacy, 0, 1), [...CYAN], 'custom N order keeps hair_back above outfit');
  assert.deepEqual(pixel(legacy, 1, 1), [...RED], 'custom N order keeps base_body visible through layer holes');
  assert.deepEqual(pixel(legacy, 2, 2), [...MAGENTA], 'legacy hair_top pixel is unchanged');

  const disabled = composeRigFrame({ ...common, vfxRefs, showVfx: false });
  assert.deepEqual(disabled.rgba, legacy.rgba, 'disabled VFX leaves custom-zOrder legacy bytes untouched');

  const composed = composeRigFrame({ ...common, vfxRefs });
  assert.deepEqual(pixel(composed, 0, 0), [...MAGENTA], 'hair_top covers back VFX despite custom zOrder');
  assert.deepEqual(pixel(composed, 0, 1), [...CYAN], 'hair_back covers back VFX despite custom zOrder');
  assert.deepEqual(pixel(composed, 1, 1), [...RED], 'base_body covers back VFX despite custom zOrder');
  assert.deepEqual(pixel(composed, 2, 2), [...GREEN], 'front VFX covers hair with custom zOrder');
});

test('composeRigFrame selects VFX frames and applies the active palette LUT', () => {
  const vfxBank = makeVfxBank(makeVfxAsset('lut_arc', [0, 3, 1, 2, 2, 0, 0, 0]));
  const common = {
    base: solid(4, 4, CLEAR),
    vfxBank,
    vfxRefs: [makeVfxRef('lut_arc')],
    actionId: 'attack',
    direction: 'R',
  };

  const first = composeRigFrame({ ...common, frameIndex: 0, palette: 'original' });
  assert.deepEqual(pixel(first, 1, 1), [...RED]);
  assert.deepEqual(pixel(first, 2, 1), [...CLEAR], 'transparent VFX index stays transparent');
  assert.deepEqual(pixel(first, 1, 2), [...GREEN]);
  assert.deepEqual(pixel(first, 2, 2), [...BLUE]);

  const second = composeRigFrame({ ...common, frameIndex: 1, palette: 'ember' });
  assert.deepEqual(pixel(second, 1, 1), [0, 255, 255, 255], 'accent uses the Ember LUT');
  assert.deepEqual(pixel(second, 2, 1), [255, 0, 255, 255], 'glow uses the Ember LUT');
});

test('composeRigFrame anchors VFX to sockets or points, applies offsets and clips to the cell', () => {
  const vfxBank = makeVfxBank(makeVfxAsset('anchor_arc', [0, 0, 1, 1]));
  const common = { base: solid(4, 4, CLEAR), vfxBank, actionId: 'attack', frameIndex: 0, direction: 'R' };

  const centered = composeRigFrame({ ...common, vfxRefs: [makeVfxRef('anchor_arc')] });
  assert.deepEqual(pixel(centered, 1, 1), [...RED], 'default anchor centers the VFX in the cell');
  assert.deepEqual(pixel(centered, 2, 2), [...GREEN]);

  const sockets: Partial<Record<SocketId, SocketPose>> = {
    hand_R: { x: 1, y: 1, z: 1, angleDeg: 0, layer: 'front' },
  };
  const shifted = composeRigFrame({
    ...common,
    sockets,
    vfxRefs: [makeVfxRef('anchor_arc', { anchor: 'hand_R', offset: { x: 2, y: 1 } })],
  });
  assert.deepEqual(pixel(shifted, 2, 1), [...RED], 'offset is applied after socket placement');
  assert.deepEqual(pixel(shifted, 3, 2), [...GREEN]);
  assert.deepEqual(pixel(shifted, 0, 0), [...CLEAR]);

  const pointAnchored = composeRigFrame({
    ...common,
    vfxRefs: [makeVfxRef('anchor_arc', { anchor: { x: 3, y: 3 } })],
  });
  assert.deepEqual(pixel(pointAnchored, 2, 2), [...RED], 'point anchor places the VFX center');
  assert.deepEqual(pixel(pointAnchored, 3, 3), [...GREEN]);

  const clipped = composeRigFrame({
    ...common,
    vfxRefs: [makeVfxRef('anchor_arc', { anchor: { x: 0, y: 0 } })],
  });
  assert.deepEqual(pixel(clipped, 0, 0), [...GREEN], 'only the in-bounds source pixel survives');
  let opaque = 0;
  for (let i = 3; i < clipped.rgba.length; i += 4) if (clipped.rgba[i]! >= 128) opaque += 1;
  assert.equal(opaque, 1, 'out-of-bounds VFX pixels are clipped');
});

test('composeRigFrame mirrors VFX with the rig for L and W', () => {
  const base = solid(4, 4, CLEAR);
  base.rgba.set(BLUE, 0);
  const vfxBank = makeVfxBank(makeVfxAsset('mirror_arc', [0, 0, 1, 1]));
  const common = {
    base,
    vfxBank,
    vfxRefs: [makeVfxRef('mirror_arc', { anchor: { x: 2, y: 2 } })],
    actionId: 'attack',
    frameIndex: 0,
  };

  for (const [canonical, mirrored] of [['R', 'L'], ['E', 'W']] as const) {
    const right = composeRigFrame({ ...common, direction: canonical });
    const left = composeRigFrame({ ...common, direction: mirrored });
    assert.notDeepEqual(left.rgba, right.rgba, `${mirrored} differs from ${canonical}`);
    assert.deepEqual(left.rgba, mirrorRgbaX(right).rgba, `${mirrored} mirrors the complete ${canonical} frame`);
  }
});

test('composeRigFrame consumes cached VFX indices on repeated composition without revalidating or redecoding', () => {
  const asset = makeVfxAsset('cached_arc', [0, 0, 1, 1]);
  const encoded = asset.strip.indices;
  let indexReads = 0;
  let labelReads = 0;
  Object.defineProperty(asset.strip, 'indices', {
    configurable: true,
    get() {
      indexReads += 1;
      return encoded;
    },
  });
  Object.defineProperty(asset, 'label', {
    configurable: true,
    get() {
      labelReads += 1;
      return asset.id;
    },
  });
  const vfxBank = makeVfxBank(asset);
  const options = {
    base: solid(4, 4, CLEAR),
    vfxBank,
    vfxRefs: [makeVfxRef('cached_arc')],
    actionId: 'attack',
    frameIndex: 0,
    direction: 'R',
  } as const;

  const first = composeRigFrame(options);
  const firstIndexReads = indexReads;
  const firstLabelReads = labelReads;
  const second = composeRigFrame(options);
  assert.deepEqual(second.rgba, first.rgba, 'cached composition is pixel-identical');
  assert.equal(indexReads, firstIndexReads, 'repeat composition reuses decoded VFX indices');
  assert.equal(labelReads, firstLabelReads, 'repeat composition reuses validated VFX assets');
});

test('composeRigFrame still throws on malformed first-use VFX banks', () => {
  const asset = makeVfxAsset('bad_arc', [0, 0, 0, 0]);
  asset.strip.indices = 'AA==';
  assert.throws(() => composeRigFrame({
    base: solid(4, 4, CLEAR),
    vfxBank: makeVfxBank(asset),
    vfxRefs: [makeVfxRef('bad_arc')],
    actionId: 'attack',
    frameIndex: 0,
    direction: 'R',
  }), /invalid VFX|rle-b64/);
});

test('composeRigFrame preserves legacy RGBA bytes when VFX is absent or disabled', () => {
  const base: RgbaSprite = {
    width: 2,
    height: 2,
    rgba: Uint8Array.from([...RED, ...CLEAR, ...BLUE, ...GREEN]),
  };
  const expected = Uint8Array.from([...RED, ...CLEAR, ...BLUE, ...GREEN]);
  const legacy = composeRigFrame({ base });
  assert.deepEqual(legacy.rgba, expected, 'legacy compositor output stays byte-identical');

  const vfxBank = makeVfxBank(makeVfxAsset('legacy_arc', [0, 0, 0, 0]));
  const disabled = composeRigFrame({
    base,
    vfxBank,
    vfxRefs: [makeVfxRef('legacy_arc')],
    actionId: 'attack',
    frameIndex: 0,
    direction: 'R',
    showVfx: false,
  });
  assert.deepEqual(disabled.rgba, expected, 'disabled VFX leaves legacy bytes untouched');
});

test('RigPlayer vfx overrides keep legacy RGBA bytes when the bundle has no VFX or overrides', () => {
  const baseBundle = structuredClone(SIDE);
  const legacyPlayer = createRigPlayer(baseBundle);
  const legacyFrame = legacyPlayer.renderFrame();
  legacyPlayer.step(220);
  const legacySecond = legacyPlayer.renderFrame();

  const emptyOverrides = structuredClone(SIDE);
  emptyOverrides.slotOverrides = { schemaVersion: 'pxs-slot-overrides/1', slots: {} };
  const emptyPlayer = createRigPlayer(emptyOverrides);
  assert.deepEqual(emptyPlayer.renderFrame().rgba, legacyFrame.rgba, 'empty slot overrides keep first legacy frame byte-identical');
  emptyPlayer.step(220);
  assert.deepEqual(emptyPlayer.renderFrame().rgba, legacySecond.rgba, 'empty slot overrides keep second legacy frame byte-identical');
});
