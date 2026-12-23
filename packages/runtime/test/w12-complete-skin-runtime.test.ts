import test from 'node:test';
import assert from 'node:assert/strict';

import {
  composeRigFrame,
  createRigPlayer,
  encodeRigIndices,
  mirrorRgbaX,
  transcodeRigBundle,
  type GearSprite,
  type HairLayerSprites,
  type PaletteLutSet,
  type Rgb,
  type RgbaSprite,
  type RigCharacterBundle,
  type SerializedGear,
  type SerializedIndexedLayer,
  type SerializedIndexedSprite,
  type SocketId,
  type SocketPose,
  type VfxAsset,
  type VfxBank,
} from '../src/index.ts';

type Rgba = readonly [number, number, number, number];

const RED: Rgba = [255, 0, 0, 255];
const GREEN: Rgba = [0, 255, 0, 255];
const BLUE: Rgba = [0, 0, 255, 255];
const YELLOW: Rgba = [255, 255, 0, 255];
const MAGENTA: Rgba = [255, 0, 255, 255];
const CYAN: Rgba = [0, 255, 255, 255];
const WHITE: Rgba = [255, 255, 255, 255];
const ORANGE: Rgba = [255, 128, 0, 255];
const CLEAR: Rgba = [0, 0, 0, 0];

const PALETTE: readonly Rgb[] = [
  [255, 0, 0],     // 0: red (base sentinel)
  [0, 255, 0],     // 1: green (outfit)
  [0, 0, 255],     // 2: blue (hair_back / back attachment)
  [255, 255, 0],   // 3: yellow (hair_bangs)
  [255, 0, 255],   // 4: magenta (hair_top)
  [0, 255, 255],   // 5: cyan (front attachment / weapon)
  [255, 255, 255], // 6: white (headgear)
  [255, 128, 0],   // 7: orange (vfx)
  [0, 0, 0],       // 8: transparent
];

function makeLuts(): PaletteLutSet {
  const copy = () => PALETTE.map((c) => [...c] as Rgb);
  return { original: copy(), ember: copy(), frost: copy(), forest: copy() };
}

function solid(width: number, height: number, color: Rgba): RgbaSprite {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set(color, i * 4);
  return { width, height, rgba };
}

function singlePixelSprite(width: number, height: number, x: number, y: number, color: Rgba): RgbaSprite {
  const sprite = solid(width, height, CLEAR);
  sprite.rgba.set(color, (y * width + x) * 4);
  return sprite;
}

function pixel(sprite: RgbaSprite, x: number, y: number): number[] {
  const p = (y * sprite.width + x) * 4;
  return Array.from(sprite.rgba.subarray(p, p + 4));
}

function encodeLayer(width: number, height: number, indices: number[]): SerializedIndexedLayer {
  const encoded = encodeRigIndices(Uint8Array.from(indices), 'raw-b64/1');
  return {
    width,
    height,
    transparentIndex: 8,
    codec: encoded.codec,
    indices: encoded.data,
  };
}

function encodeSprite(width: number, height: number, indices: number[]): SerializedIndexedSprite {
  const layer = encodeLayer(width, height, indices);
  return {
    ...layer,
    palette: PALETTE.map((c) => [...c] as Rgb),
    groups: ['skin', 'outfit', 'hair', 'hair', 'hair', 'accent', 'accent', 'accent', 'outline'],
    luts: makeLuts(),
  };
}

function makeGear(
  id: string,
  colorIndex: number,
  overrides: Partial<SerializedGear> = {},
): SerializedGear {
  return {
    id,
    label: id,
    kind: 'weapon',
    mount: 'weapon_grip',
    socket: 'hand_R',
    rotateWithSocket: false,
    defaultAxisDeg: -90,
    anchor: { x: 0.5, y: 0.5 },
    offset: { x: 0, y: 0 },
    nativeSize: [1, 1],
    targetSize: [1, 1],
    sprite: encodeSprite(1, 1, [colorIndex]),
    ...overrides,
  };
}

function makeVfxAsset(id: string, colorIndex: number): VfxAsset {
  return {
    schemaVersion: 'vfx-asset/1',
    id,
    label: id,
    frameDurationMs: 100,
    loop: false,
    cell: 1,
    strip: {
      width: 1,
      height: 1,
      transparentIndex: 8,
      codec: 'rle-b64/1',
      indices: encodeRigIndices(Uint8Array.from([colorIndex]), 'rle-b64/1').data,
      palette: PALETTE.map((c) => [...c] as Rgb),
      groups: ['glow', 'glow', 'glow', 'glow', 'glow', 'glow', 'glow', 'glow', 'outline'],
      luts: makeLuts(),
    },
  };
}

function makeBundle(opts: {
  includeHair?: boolean;
  composition?: 'complete' | 'layered';
  omitComposition?: boolean;
  suppressesHeadgear?: boolean;
  weaponSocket?: 'hand_R' | 'weapon_float';
  vfxBank?: VfxBank;
} = {}): RigCharacterBundle {
  const w = 6;
  const h = 6;
  const empty = Array<number>(w * h).fill(8);
  const basePixels = [...empty];
  // Base sentinel at (0, 0) and (2, 2)
  basePixels[0] = 0;
  basePixels[2 * w + 2] = 0;
  // Outfit pixel at (2, 2) and (3, 2)
  const outfitPixels = [...empty];
  outfitPixels[2 * w + 2] = 1;
  outfitPixels[2 * w + 3] = 1;

  const hairBack = [...empty];
  hairBack[0 * w + 1] = 2; // sentinel
  hairBack[2 * w + 2] = 2;
  const hairBangs = [...empty];
  hairBangs[0 * w + 2] = 3; // sentinel
  const hairTop = [...empty];
  hairTop[0 * w + 3] = 4; // sentinel

  const sockets: Partial<Record<SocketId, SocketPose>> = {
    back: { x: 0.5, y: 5.5, z: 0, angleDeg: 0, layer: 'back' },
    hand_R: { x: 5.5, y: 2.5, z: 1, angleDeg: 0, layer: 'front' },
    hand_L: { x: 5.5, y: 4.5, z: 1, angleDeg: 0, layer: 'front' },
    weapon_float: { x: 3.5, y: 5.5, z: 0, angleDeg: 0, layer: 'back' },
    head_top: { x: 5.5, y: 0.5, z: 2, angleDeg: 0, layer: 'front' },
  };

  const outfitInfo = {
    id: 'skin_a',
    label: 'Skin A',
    ...(opts.omitComposition ? {} : { composition: opts.composition ?? 'complete' }),
    ...(opts.suppressesHeadgear === undefined ? {} : { suppressesHeadgear: opts.suppressesHeadgear }),
  };

  return {
    schemaVersion: 'pxs-rig-character/1',
    id: 'w12_test_rig',
    profile: 'side_chibi_64',
    cell: w,
    viewport: { width: w, height: h, baseOffsetY: 0 },
    actions: {
      idle: {
        id: 'idle',
        frameDurationMs: 100,
        loop: true,
        weaponSocket: opts.weaponSocket ?? 'hand_R',
        ...(opts.vfxBank ? {
          taxonomy: {
            category: 'locomotion' as const,
            vfxRefs: [
              { vfxId: 'vfx_back', layer: 'back' as const, triggerFrame: 0, anchor: { x: 1, y: 4 } },
              { vfxId: 'vfx_front', layer: 'front' as const, triggerFrame: 0, anchor: { x: 2, y: 4 } },
            ],
          },
        } : {}),
        strip: encodeSprite(w, h, basePixels),
        ...(opts.includeHair === false ? {} : {
          hairLayers: {
            transparentIndex: 8,
            palette: PALETTE.map((c) => [...c] as Rgb),
            groups: ['skin', 'outfit', 'hair', 'hair', 'hair', 'accent', 'accent', 'accent', 'outline'],
            luts: makeLuts(),
            frames: [{
              frame: 1,
              hair_back: encodeLayer(w, h, hairBack),
              hair_bangs: encodeLayer(w, h, hairBangs),
              hair_top: encodeLayer(w, h, hairTop),
            }],
          },
        }),
        outfits: {
          skin_a: {
            transparentIndex: 8,
            palette: PALETTE.map((c) => [...c] as Rgb),
            groups: ['skin', 'outfit', 'hair', 'hair', 'hair', 'accent', 'accent', 'accent', 'outline'],
            luts: makeLuts(),
            frames: [encodeLayer(w, h, outfitPixels)],
          },
        },
        sockets: [{ frame: 0, sockets }],
      },
    },
    weapons: {
      sword_1h: makeGear('sword_1h', 5, {
        weaponClass: 'sword',
        grip: '1h',
        compatibleSlots: ['hand_R', 'hand_L', 'weapon_float'],
      }),
      whip_r: makeGear('whip_r', 5, {
        weaponClass: 'whip',
        grip: '1h',
        compatibleSlots: ['hand_R'],
      }),
      dagger_dual: makeGear('dagger_dual', 5, {
        weaponClass: 'dual',
        grip: '1h',
        compatibleSlots: ['hand_R', 'hand_L'],
      }),
      greatsword_2h: makeGear('greatsword_2h', 5, {
        weaponClass: 'heavy',
        grip: '2h',
        compatibleSlots: ['hand_R'],
      }),
      legacy_blade: makeGear('legacy_blade', 5, {
        weaponClass: 'sword',
        grip: '1h',
      }),
      cape_back: makeGear('cape_back', 2, {
        mount: 'back',
        socket: 'back',
        compatibleSlots: ['back'],
      }),
    },
    hats: {
      hat_ok: makeGear('hat_ok', 6, {
        kind: 'hat',
        mount: 'headwear',
        socket: 'head_top',
        hairMode: 'hat',
        compatibleSlots: ['headgear'],
      }),
      hat_wrong_slot: makeGear('hat_wrong_slot', 6, {
        kind: 'hat',
        mount: 'headwear',
        socket: 'head_top',
        compatibleSlots: ['back'],
      }),
    },
    outfits: { skin_a: outfitInfo },
    defaultOutfit: 'skin_a',
    telemetry: {},
    ...(opts.vfxBank ? { vfxBank: opts.vfxBank, showVfx: true } : {}),
  };
}

function makeGearSprite(color: Rgba, mount: GearSprite['mount'], extra: Partial<GearSprite> = {}): GearSprite {
  return { ...solid(1, 1, color), anchor: { x: 0.5, y: 0.5 }, mount, rotateWithSocket: false, ...extra };
}

test('composeRigFrame completeSkin skips base_body and hair layers while preserving outfit, attachments, vfx, outline, and flipX', () => {
  const base = singlePixelSprite(6, 6, 0, 0, RED);
  const outfit = singlePixelSprite(6, 6, 2, 2, GREEN);
  const hair: HairLayerSprites = {
    back: singlePixelSprite(6, 6, 1, 0, BLUE),
    bangs: singlePixelSprite(6, 6, 2, 0, YELLOW),
    top: singlePixelSprite(6, 6, 3, 0, MAGENTA),
  };
  const sockets: Partial<Record<SocketId, SocketPose>> = {
    back: { x: 0.5, y: 5.5, z: 0, angleDeg: 0, layer: 'back' },
    hand_R: { x: 5.5, y: 2.5, z: 1, angleDeg: 0, layer: 'front' },
    head_top: { x: 5.5, y: 0.5, z: 2, angleDeg: 0, layer: 'front' },
  };
  const attachments = [
    { gear: makeGearSprite(BLUE, 'back'), socket: 'back' as const, layer: 'back' as const },
    { gear: makeGearSprite(CYAN, 'weapon_grip'), socket: 'hand_R' as const, layer: 'front' as const },
    { gear: makeGearSprite(WHITE, 'headwear'), socket: 'head_top' as const, layer: 'front' as const },
  ];
  const vfxBank: VfxBank = {
    schemaVersion: 'vfx-bank/1',
    assets: {
      vfx_back: makeVfxAsset('vfx_back', 7),
      vfx_front: makeVfxAsset('vfx_front', 7),
    },
  };
  const vfxRefs = [
    { vfxId: 'vfx_back', layer: 'back' as const, triggerFrame: 0, anchor: { x: 1, y: 4 } },
    { vfxId: 'vfx_front', layer: 'front' as const, triggerFrame: 0, anchor: { x: 2, y: 4 } },
  ];

  const complete = composeRigFrame({
    base,
    outfit,
    hair,
    completeSkin: true,
    sockets,
    attachments,
    vfxBank,
    vfxRefs,
    actionId: 'idle',
    frameIndex: 0,
    direction: 'R',
    unifiedOutline: true,
    outlineColor: [10, 20, 30],
    hairTop: { dx: 1, dy: 1, layer: 'back' },
  });

  // Base and hair sentinel pixels are skipped
  assert.deepEqual(pixel(complete, 0, 0), [...CLEAR], 'base_body sentinel skipped');
  assert.deepEqual(pixel(complete, 1, 0), [...CLEAR], 'hair_back sentinel skipped');
  assert.deepEqual(pixel(complete, 2, 0), [...CLEAR], 'hair_bangs sentinel skipped');
  assert.deepEqual(pixel(complete, 3, 0), [...CLEAR], 'hair_top sentinel skipped');
  // Transformed hairTop (back layer) also skipped
  assert.deepEqual(pixel(complete, 1, 1), [...CLEAR], 'transformed hairTop skipped');

  // Outfit, attachments, vfx, and unified outline are preserved
  assert.deepEqual(pixel(complete, 2, 2), [...GREEN], 'outfit pixel rendered');
  assert.deepEqual(pixel(complete, 2, 1), [10, 20, 30, 255], 'unifiedOutline applied around outfit');
  assert.deepEqual(pixel(complete, 0, 5), [...BLUE], 'back attachment preserved');
  assert.deepEqual(pixel(complete, 5, 2), [...CYAN], 'front attachment preserved');
  assert.deepEqual(pixel(complete, 5, 0), [...WHITE], 'headgear preserved');
  assert.deepEqual(pixel(complete, 1, 4), [...ORANGE], 'back VFX preserved');
  assert.deepEqual(pixel(complete, 2, 4), [...ORANGE], 'front VFX preserved');

  // suppressHeadgear drops headgear while keeping other layers
  const suppressed = composeRigFrame({
    base,
    outfit,
    hair,
    completeSkin: true,
    suppressHeadgear: true,
    sockets,
    attachments,
  });
  assert.deepEqual(pixel(suppressed, 5, 0), [...CLEAR], 'headgear suppressed');
  assert.deepEqual(pixel(suppressed, 0, 5), [...BLUE], 'back attachment kept');
  assert.deepEqual(pixel(suppressed, 5, 2), [...CYAN], 'front attachment kept');
  assert.deepEqual(pixel(suppressed, 2, 2), [...GREEN], 'outfit kept');

  // flipX mirrors complete frame pixel-perfectly
  const right = composeRigFrame({ base, outfit, hair, completeSkin: true, sockets, attachments });
  const left = composeRigFrame({ base, outfit, hair, completeSkin: true, sockets, attachments, flipX: true });
  assert.deepEqual(left.rgba, mirrorRgbaX(right).rgba, 'flipX mirrors completeSkin frame');

  // completeSkin: true with outfit undefined still renders base_body + hair
  const baseOnly = composeRigFrame({ base, hair, completeSkin: true });
  assert.deepEqual(pixel(baseOnly, 0, 0), [...RED], 'base_body renders when outfit is undefined');
  assert.deepEqual(pixel(baseOnly, 1, 0), [...BLUE], 'hair_back renders when outfit is undefined');
  assert.deepEqual(pixel(baseOnly, 2, 0), [...YELLOW], 'hair_bangs renders when outfit is undefined');
  assert.deepEqual(pixel(baseOnly, 3, 0), [...MAGENTA], 'hair_top renders when outfit is undefined');
});

test('RigPlayer honors composition complete vs layered default and outfit null fallback', () => {
  const vfxBank: VfxBank = {
    schemaVersion: 'vfx-bank/1',
    assets: {
      vfx_back: makeVfxAsset('vfx_back', 7),
      vfx_front: makeVfxAsset('vfx_front', 7),
    },
  };
  const completePlayer = createRigPlayer(makeBundle({ composition: 'complete', vfxBank }));
  completePlayer.setBack('cape_back');
  completePlayer.setMainHand('sword_1h');
  completePlayer.setHat('hat_ok');
  const frame = completePlayer.renderFrame();

  assert.deepEqual(pixel(frame, 0, 0), [...CLEAR], 'complete outfit skips base_body');
  assert.deepEqual(pixel(frame, 1, 0), [...CLEAR], 'complete outfit skips hair_back');
  assert.deepEqual(pixel(frame, 2, 0), [...CLEAR], 'complete outfit skips hair_bangs');
  assert.deepEqual(pixel(frame, 3, 0), [...CLEAR], 'complete outfit skips hair_top');
  assert.deepEqual(pixel(frame, 2, 2), [...GREEN], 'complete outfit renders');
  assert.deepEqual(pixel(frame, 0, 5), [...BLUE], 'back attachment preserved');
  assert.deepEqual(pixel(frame, 5, 2), [...CYAN], 'front attachment preserved');
  assert.deepEqual(pixel(frame, 5, 0), [...WHITE], 'headgear preserved when not suppressed');
  assert.deepEqual(pixel(frame, 1, 4), [...ORANGE], 'back VFX preserved');
  assert.deepEqual(pixel(frame, 2, 4), [...ORANGE], 'front VFX preserved');

  // suppressesHeadgear: true hides headgear on complete outfit
  const suppressedPlayer = createRigPlayer(makeBundle({ composition: 'complete', suppressesHeadgear: true }));
  suppressedPlayer.setHat('hat_ok');
  assert.deepEqual(pixel(suppressedPlayer.renderFrame(), 5, 0), [...CLEAR], 'suppressesHeadgear drops headgear');

  // outfit: null falls back to base_body + hair even if outfit info has composition: 'complete'
  // (hat_ok has hairMode: 'hat', so hair_top is hidden until the hat is cleared)
  completePlayer.setOutfit(null);
  const baseWithHat = completePlayer.renderFrame();
  assert.deepEqual(pixel(baseWithHat, 0, 0), [...RED], 'base_body renders when outfit is null');
  assert.deepEqual(pixel(baseWithHat, 1, 0), [...BLUE], 'hair_back renders when outfit is null');
  assert.deepEqual(pixel(baseWithHat, 2, 0), [...YELLOW], 'hair_bangs renders when outfit is null');
  assert.deepEqual(pixel(baseWithHat, 3, 0), [...CLEAR], 'hat_ok still hides hair_top when outfit is null');
  completePlayer.setHat(null);
  assert.deepEqual(pixel(completePlayer.renderFrame(), 3, 0), [...MAGENTA], 'hair_top renders when outfit and hat are null');

  // omitted composition defaults to 'layered'
  const layeredPlayer = createRigPlayer(makeBundle({ omitComposition: true }));
  const layeredFrame = layeredPlayer.renderFrame();
  assert.deepEqual(pixel(layeredFrame, 0, 0), [...RED], 'omitted composition keeps base_body');
  assert.deepEqual(pixel(layeredFrame, 1, 0), [...BLUE], 'omitted composition keeps hair_back');
  assert.deepEqual(pixel(layeredFrame, 2, 0), [...YELLOW], 'omitted composition keeps hair_bangs');
  assert.deepEqual(pixel(layeredFrame, 3, 0), [...MAGENTA], 'omitted composition keeps hair_top');
  assert.deepEqual(pixel(layeredFrame, 2, 2), [...GREEN], 'omitted composition composites outfit over base');
});

test('omitted hairLayers works cleanly through transcodeRigBundle, composeRigFrame, and createRigPlayer', () => {
  const bundle = makeBundle({ includeHair: false, composition: 'layered' });
  const rle = transcodeRigBundle(bundle, 'rle-b64/1');
  const raw = transcodeRigBundle(rle, 'raw-b64/1');
  assert.equal(rle.actions.idle!.hairLayers, undefined);
  assert.equal(raw.actions.idle!.hairLayers, undefined);

  const rleFrame = createRigPlayer(rle).renderFrame();
  const rawFrame = createRigPlayer(raw).renderFrame();
  assert.deepEqual(rleFrame.rgba, rawFrame.rgba, 'rle and raw render identically without hairLayers');
  assert.deepEqual(pixel(rawFrame, 0, 0), [...RED], 'base_body renders');
  assert.deepEqual(pixel(rawFrame, 2, 2), [...GREEN], 'outfit renders');

  const direct = composeRigFrame({ base: singlePixelSprite(4, 4, 0, 0, RED) });
  assert.deepEqual(pixel(direct, 0, 0), [...RED]);
});

test('compatibleSlots rejects incompatible slots atomically across setSlot, setLoadout, setWeapon, and setHat', () => {
  const bundle = makeBundle({ includeHair: false, weaponSocket: 'weapon_float' });
  const player = createRigPlayer(bundle);

  // Establish valid initial state (including legacyCarryItemId via setWeapon)
  player.setWeapon('sword_1h');
  player.setHat('hat_ok');
  const beforeSlots = player.getSlots();
  const beforeFrame = player.renderFrame();
  // With weaponSocket='weapon_float', legacyCarryItemId moves the weapon to weapon_float (3,5) instead of hand_R (5,2).
  assert.deepEqual(pixel(beforeFrame, 3, 5), [...CYAN], 'legacyCarryItemId renders weapon at weapon_float');
  assert.deepEqual(pixel(beforeFrame, 5, 2), [...CLEAR], 'weapon is not rendered at hand_R while legacyCarryItemId is active');

  // Rejected setSlot / setOffHand / setBack must not mutate slots or legacyCarryItemId
  assert.throws(() => player.setOffHand('whip_r'), /not compatible with slot "hand_L"/);
  assert.deepEqual(player.getSlots(), beforeSlots);
  assert.deepEqual(player.renderFrame().rgba, beforeFrame.rgba);

  assert.throws(() => player.setBack('sword_1h'), /not compatible with slot "back"/);
  assert.deepEqual(player.getSlots(), beforeSlots);
  assert.deepEqual(player.renderFrame().rgba, beforeFrame.rgba);

  // Rejected setWeapon must not clear legacyCarryItemId or overwrite hand_R
  assert.throws(() => player.setWeapon('cape_back'), /not compatible with slot "hand_R"/);
  assert.deepEqual(player.getSlots(), beforeSlots);
  assert.deepEqual(player.renderFrame().rgba, beforeFrame.rgba);

  // Rejected setHat must not overwrite headgear
  assert.throws(() => player.setHat('hat_wrong_slot'), /not compatible with slot "headgear"/);
  assert.deepEqual(player.getSlots(), beforeSlots);

  // Rejected setLoadout must be atomic (valid entry in same call must not stick)
  assert.throws(
    () => player.setLoadout({ back: 'cape_back', hand_L: 'whip_r' }),
    /not compatible with slot "hand_L"/,
  );
  assert.deepEqual(player.getSlots(), beforeSlots);
  assert.deepEqual(player.renderFrame().rgba, beforeFrame.rgba);

  // Compatible assignment succeeds
  player.setLoadout({ back: 'cape_back', hand_L: 'dagger_dual' });
  assert.equal(player.getSlots().back, 'cape_back');
  assert.equal(player.getSlots().hand_L, 'dagger_dual');
});

test('duplicate non-dual item rejection is atomic; dual items and idempotent re-equip are allowed', () => {
  const bundle = makeBundle({ includeHair: false });
  const player = createRigPlayer(bundle);

  player.setMainHand('sword_1h');
  const afterMain = player.getSlots();

  // Duplicate non-dual in hand_L and weapon_float rejected atomically
  assert.throws(
    () => player.setOffHand('sword_1h'),
    /cannot be equipped simultaneously in multiple slots/,
  );
  assert.deepEqual(player.getSlots(), afterMain);

  assert.throws(
    () => player.setFloatWeapon('sword_1h'),
    /cannot be equipped simultaneously in multiple slots/,
  );
  assert.deepEqual(player.getSlots(), afterMain);

  // Duplicate non-dual in single setLoadout rejected atomically
  assert.throws(
    () => player.setLoadout({ hand_R: 'sword_1h', weapon_float: 'sword_1h', back: 'cape_back' }),
    /cannot be equipped simultaneously in multiple slots/,
  );
  assert.deepEqual(player.getSlots(), afterMain);

  // Idempotent re-equip into same slot is allowed
  assert.doesNotThrow(() => player.setMainHand('sword_1h'));
  assert.equal(player.getSlots().hand_R, 'sword_1h');

  // Dual weapon allowed in multiple slots simultaneously
  assert.doesNotThrow(() => player.setLoadout({ hand_R: 'dagger_dual', hand_L: 'dagger_dual' }));
  assert.equal(player.getSlots().hand_R, 'dagger_dual');
  assert.equal(player.getSlots().hand_L, 'dagger_dual');

  // Legacy weapon without compatibleSlots still works in any slot (but still cannot be duplicated)
  assert.doesNotThrow(() => player.setLoadout({ hand_R: 'legacy_blade', hand_L: null, back: null }));
  assert.throws(
    () => player.setOffHand('legacy_blade'),
    /cannot be equipped simultaneously in multiple slots/,
  );
  assert.equal(player.getSlots().hand_R, 'legacy_blade');
  assert.equal(player.getSlots().hand_L, null);

  // 2H vacating rule preserved
  assert.doesNotThrow(() => player.setLoadout({ hand_R: 'legacy_blade', hand_L: 'dagger_dual' }));
  assert.doesNotThrow(() => player.setMainHand('greatsword_2h'));
  assert.equal(player.getSlots().hand_R, 'greatsword_2h');
  assert.equal(player.getSlots().hand_L, null);
});
