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
  type SerializedIndexedLayer,
  type SerializedIndexedSprite,
  type SocketId,
  type SocketPose,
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

  const player = createRigPlayer(COZY);
  player.setDirection('N');
  const frame = player.renderFrame();

  const hairSet = view.hairLayers!;
  const hairFrame = hairSet.frames[0]!;
  const base = sliceCellFrame(renderIndexedSprite(view.strip, 'original'), COZY.cell, 0);
  const outfitSet = view.outfits!.cozy_tunic!;
  const outfit = renderIndexedLayer(outfitSet.frames[0]!, outfitSet, 'original');
  const back = renderIndexedLayer(hairFrame.hair_back, hairSet, 'original');
  const top = renderIndexedLayer(hairFrame.hair_top, hairSet, 'original');

  let topVerified = 0;
  let backVerified = 0;
  for (let y = 0; y < COZY.cell; y += 1) {
    for (let x = 0; x < COZY.cell; x += 1) {
      const t = pixel(top, x, y);
      const b = pixel(base, x, y);
      const bk = pixel(back, x, y);
      if (t[3]! >= 128 && b[3]! >= 128 && pixel(frame, x, y).join() === t.join()) topVerified += 1;
      if (bk[3]! >= 128 && t[3]! < 128 && b[3]! >= 128 && pixel(frame, x, y).join() === bk.join()) backVerified += 1;
    }
  }
  assert.ok(topVerified > 0, 'hair_top overwrites base pixels in N view');
  assert.ok(backVerified > 0, 'hair_back overwrites base pixels in N view');

  const sHairSet = multiView(COZY, 'walk', 'S').hairLayers!;
  const bangsSource = renderIndexedLayer(sHairSet.frames[0]!.hair_bangs, sHairSet, 'original');
  const composedWithZOrder = composeRigFrame({
    base,
    outfit,
    hair: { bangs: bangsSource, back, top },
    zOrder,
  });
  assert.deepEqual(composedWithZOrder.rgba, frame.rgba, 'player composes the N zOrder path');

  let omittedBangs = 0;
  for (let y = 0; y < COZY.cell; y += 1) {
    for (let x = 0; x < COZY.cell; x += 1) {
      const bg = pixel(bangsSource, x, y);
      const b = pixel(base, x, y);
      if (bg[3]! >= 128 && b[3]! >= 128 && bg.join() !== b.join() && pixel(top, x, y)[3]! < 128 && pixel(back, x, y)[3]! < 128 && pixel(outfit, x, y)[3]! < 128) {
        assert.deepEqual(pixel(composedWithZOrder, x, y), b, 'hair_bangs suppressed by N zOrder');
        omittedBangs += 1;
      }
    }
  }
  assert.ok(omittedBangs > 0, 'found overlapping bangs pixels to verify omission');

  const defaultOrdered = composeRigFrame({ base, outfit, hair: { bangs: bangsSource, back, top } });
  let bangsDrawn = 0;
  for (let y = 0; y < COZY.cell; y += 1) {
    for (let x = 0; x < COZY.cell; x += 1) {
      const bg = pixel(bangsSource, x, y);
      const b = pixel(base, x, y);
      if (bg[3]! >= 128 && b[3]! >= 128 && pixel(top, x, y)[3]! < 128 && pixel(back, x, y)[3]! < 128 && pixel(outfit, x, y)[3]! < 128 && pixel(defaultOrdered, x, y).join() === bg.join()) bangsDrawn += 1;
    }
  }
  assert.ok(bangsDrawn > 0, 'default zOrder would draw the same bangs layer');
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
  const baseBundle = structuredClone(SIDE);
  const overrideBundle = structuredClone(SIDE);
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

  const shiftedBundle = structuredClone(SIDE);
  const originalOffset = shiftedBundle.weapons.iron_sword!.offset;
  shiftedBundle.weapons.iron_sword!.offset = { x: originalOffset.x + 5, y: originalOffset.y - 2 };
  const reference = createRigPlayer(shiftedBundle);
  reference.setOutfit(null);
  reference.setWeapon('iron_sword');
  assert.deepEqual(overriddenFrame.rgba, reference.renderFrame().rgba);

  const handBundle = structuredClone(SIDE);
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
  const handBase = createRigPlayer(SIDE);
  handBase.setOutfit(null);
  handBase.setWeapon('iron_sword');
  handBase.play('attack');
  handBase.step(110);
  assert.notDeepEqual(Array.from(handFrame.rgba), Array.from(handBase.renderFrame().rgba));

  const hairBase = createRigPlayer(baseBundle);
  const hairBaseline = hairBase.renderFrame();
  const hairOverrideBundle = structuredClone(SIDE);
  hairOverrideBundle.slotOverrides = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: { hair_top: { all: { offset: { x: 2, y: 0 } } } },
  };
  const hairOverridden = createRigPlayer(hairOverrideBundle);
  assert.notDeepEqual(Array.from(hairOverridden.renderFrame().rgba), Array.from(hairBaseline.rgba));
});
