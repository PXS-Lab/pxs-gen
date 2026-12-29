import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  createRigPlayer,
  encodeRigIndices,
  mirrorRgbaX,
  transcodeRigBundle,
  type RigCharacterBundle,
  type RgbaSprite,
  type Rgb,
  type VfxAsset,
  type VfxBank,
} from '../src/index.ts';
import { resolveSlotSchema } from '../src/rig-player.ts';

function loadRig(name: string): RigCharacterBundle {
  const url = new URL(`../../pipeline/rigs/${name}/rig.json`, import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8')) as RigCharacterBundle;
}

const SIDE = loadRig('side_chibi_64_mvp');
const COZY = loadRig('cozy_48_pilot');
const SIDE_WITH_HAT = (() => {
  const next = structuredClone(SIDE);
  delete next.slotSchema;
  const grimoire = next.weapons.spirit_grimoire!;
  const makeSpriteVariant = (shiftIndex: number) => {
    const raw = new Uint8Array(12 * 12).fill(grimoire.sprite.transparentIndex);
    for (let y = 2; y < 10; y += 1) {
      for (let x = 2; x < 10; x += 1) raw[y * 12 + x] = ((x + y + shiftIndex) % 3) + 1;
    }
    const encoded = encodeRigIndices(raw, 'rle-b64/1');
    return {
      ...structuredClone(grimoire.sprite),
      width: 12,
      height: 12,
      codec: 'rle-b64/1' as const,
      indices: encoded.data,
    };
  };
  next.weapons = {
    spirit_grimoire: structuredClone(grimoire),
    iron_sword: {
      ...structuredClone(grimoire),
      id: 'iron_sword',
      label: 'Iron Sword',
      socket: 'hand_R',
      weaponClass: 'sword',
      grip: '1h',
      compatibleSlots: ['hand_R', 'hand_L', 'weapon_float', 'back'],
      sprite: makeSpriteVariant(0),
      targetSize: [12, 12],
      anchor: { x: 6, y: 6 },
      offset: { x: 0, y: 0 },
    },
    crystal_staff: {
      ...structuredClone(grimoire),
      id: 'crystal_staff',
      label: 'Crystal Staff',
      socket: 'hand_R',
      weaponClass: 'staff',
      grip: '1h',
      compatibleSlots: ['hand_R', 'hand_L', 'weapon_float', 'back'],
      sprite: makeSpriteVariant(2),
      targetSize: [12, 12],
      anchor: { x: 6, y: 6 },
      offset: { x: 0, y: 0 },
    },
  };
  next.outfits = {
    adventurer_tunic: { id: 'adventurer_tunic', label: 'Adventurer Tunic' },
    mage_robe: { id: 'mage_robe', label: 'Mage Robe' },
  };
  const topHairBytes = new Uint8Array(64 * 64).fill(24);
  for (let y = 2; y < 10; y += 1) {
    for (let x = 22; x < 42; x += 1) topHairBytes[y * 64 + x] = 4;
  }
  const topHairEncoded = encodeRigIndices(topHairBytes, 'raw-b64/1');
  const bangsHairBytes = new Uint8Array(64 * 64).fill(24);
  for (let y = 18; y < 26; y += 1) {
    for (let x = 18; x < 46; x += 1) bangsHairBytes[y * 64 + x] = 5;
  }
  const bangsHairEncoded = encodeRigIndices(bangsHairBytes, 'raw-b64/1');
  const backHairBytes = new Uint8Array(64 * 64).fill(24);
  for (let y = 20; y < 32; y += 1) {
    for (let x = 14; x < 50; x += 1) backHairBytes[y * 64 + x] = 6;
  }
  const backHairEncoded = encodeRigIndices(backHairBytes, 'raw-b64/1');
  const backHair = { width: 64, height: 64, transparentIndex: 24, codec: 'raw-b64/1' as const, indices: backHairEncoded.data };
  const topHair = { width: 64, height: 64, transparentIndex: 24, codec: 'raw-b64/1' as const, indices: topHairEncoded.data };
  const bangsHair = { width: 64, height: 64, transparentIndex: 24, codec: 'raw-b64/1' as const, indices: bangsHairEncoded.data };
  const mageFrameBytes = new Uint8Array(64 * 64).fill(24);
  for (let y = 24; y < 56; y += 1) {
    for (let x = 22; x < 42; x += 1) mageFrameBytes[y * 64 + x] = 7;
  }
  const mageFrameEncoded = encodeRigIndices(mageFrameBytes, 'raw-b64/1');
  const mageFrame = { width: 64, height: 64, transparentIndex: 24, codec: 'raw-b64/1' as const, indices: mageFrameEncoded.data };
  for (const action of Object.values(next.actions)) {
    const frameCount = action.sockets?.length ?? 4;
    if (action.strip) {
      action.hairLayers = {
        transparentIndex: action.strip.transparentIndex,
        palette: structuredClone(action.strip.palette),
        groups: [...action.strip.groups],
        luts: structuredClone(action.strip.luts),
        frames: Array.from({ length: frameCount }, (_, index) => ({
          frame: index + 1,
          hair_bangs: bangsHair,
          hair_back: backHair,
          hair_top: topHair,
        })),
      };
    }
    if (action.outfits?.adventurer_tunic) {
      action.outfits.mage_robe = {
        ...structuredClone(action.outfits.adventurer_tunic),
        frames: Array.from({ length: frameCount }, () => mageFrame),
      };
    }
  }
  const attack = structuredClone(next.actions.attack_unarmed!);
  attack.id = 'attack';
  delete attack.taxonomy;
  attack.weaponSocket = 'hand_R';
  next.actions.attack = attack;
  next.hats.cozy_hat = structuredClone(COZY.hats.cozy_hat!);
  return next;
})();
const COZY_ISO8 = loadRig('cozy_48_iso8');
const STUDIO = loadRig('studio_64_pilot');
const STUDIO_ISO8 = loadRig('studio_64_iso8');

const RED = [255, 0, 0, 255] as const;
const GREEN = [0, 255, 0, 255] as const;
const BLUE = [0, 0, 255, 255] as const;
const CLEAR = [0, 0, 0, 0] as const;
const EMBER_GLOW = [255, 0, 255, 255] as const;
const VFX_PALETTE: readonly Rgb[] = [
  [255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 255],
];

function makeVfxAsset(id: string, frames: readonly number[]): VfxAsset {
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
  };
}

function makeVfxBank(...assets: VfxAsset[]): VfxBank {
  return { schemaVersion: 'vfx-bank/1', assets: Object.fromEntries(assets.map((asset) => [asset.id, asset])) };
}

function makeBundle(vfxBank?: VfxBank, showVfx?: boolean, transparentBase = false): RigCharacterBundle {
  const baseFrames = transparentBase ? [3, 3, 3, 3, 3, 3, 3, 3] : [0, 3, 3, 0, 3, 0, 0, 3];
  const encoded = encodeRigIndices(Uint8Array.from(baseFrames), 'raw-b64/1');
  const socket = { x: 1, y: 1, z: 0, angleDeg: 0, layer: 'front' as const };
  const sockets = { hand_R: socket, hand_L: socket, head_top: socket, back: socket, weapon_float: socket } as Record<string, typeof socket>;
  return {
    schemaVersion: 'pxs-rig-character/1',
    id: 'vfx_test_rig',
    profile: 'side_chibi_64',
    cell: 2,
    viewport: { width: 2, height: 2, baseOffsetY: 0 },
    actions: {
      idle: {
        id: 'idle',
        frameDurationMs: 100,
        loop: false,
        weaponSocket: 'weapon_float',
        taxonomy: {
          category: 'locomotion',
          vfxRefs: [{ vfxId: 'test_arc', layer: 'front', triggerFrame: 0 }],
        },
        strip: {
          width: 4,
          height: 2,
          transparentIndex: 3,
          codec: 'raw-b64/1',
          indices: encoded.data,
          palette: VFX_PALETTE.map((color) => [...color]),
          groups: ['skin', 'outfit', 'accent', 'outline'],
          luts: {
            original: VFX_PALETTE.map((color) => [...color]),
            ember: [[255, 0, 255], [255, 255, 0], [0, 255, 255], [0, 0, 0]],
            frost: [[100, 0, 200], [0, 100, 200], [0, 200, 100], [0, 0, 0]],
            forest: [[20, 180, 40], [180, 160, 20], [20, 80, 180], [0, 0, 0]],
          },
        },
        sockets: [{ frame: 0, sockets }, { frame: 1, sockets }],
      },
    },
    weapons: {},
    hats: {},
    outfits: {},
    telemetry: {},
    ...(vfxBank === undefined ? {} : { vfxBank }),
    ...(showVfx === undefined ? {} : { showVfx }),
  };
}

function opaqueCount(sprite: RgbaSprite): number {
  let count = 0;
  for (let i = 3; i < sprite.rgba.length; i += 4) if (sprite.rgba[i]! >= 128) count += 1;
  return count;
}

function assertSameFrame(actual: RgbaSprite, expected: RgbaSprite, message?: string): void {
  assert.equal(actual.width, expected.width, message);
  assert.equal(actual.height, expected.height, message);
  assert.deepEqual(actual.rgba, expected.rgba, message);
}

test('createRigPlayer applies documented defaults', () => {
  const player = createRigPlayer(SIDE);
  assert.deepEqual(player.step(0), {
    actionId: 'idle',
    direction: 'R',
    frameIndex: 0,
    frameCount: 4,
    elapsedMs: 0,
    finished: false,
  });

  const cozyPlayer = createRigPlayer(COZY);
  assert.deepEqual(cozyPlayer.step(0), {
    actionId: 'walk',
    direction: 'S',
    frameIndex: 0,
    frameCount: 8,
    elapsedMs: 0,
    finished: false,
  });

  const defaultFrame = player.renderFrame();
  assert.equal(defaultFrame.width, SIDE.cell);
  assert.equal(defaultFrame.height, SIDE.cell);
  player.setOutfit(SIDE.defaultOutfit!);
  assertSameFrame(player.renderFrame(), defaultFrame, 'default outfit matches bundle.defaultOutfit');
  player.setOutfit(null);
  assert.notDeepEqual(player.renderFrame().rgba, defaultFrame.rgba, 'null outfit renders base body only');

  player.setOutfit(null);
  const baseFrame = player.renderFrame();
  player.setPalette('original');
  assertSameFrame(player.renderFrame(), baseFrame, 'default palette is original');
  player.setPalette('ember');
  assert.notDeepEqual(player.renderFrame().rgba, baseFrame.rgba);
});

test('step boundaries loop-wrap and scale with speed deterministically', () => {
  const player = createRigPlayer(SIDE);
  player.play('idle');
  assert.deepEqual(player.step(0), {
    actionId: 'idle',
    direction: 'R',
    frameIndex: 0,
    frameCount: 4,
    elapsedMs: 0,
    finished: false,
  });
  assert.deepEqual(player.step(219), {
    actionId: 'idle',
    direction: 'R',
    frameIndex: 0,
    frameCount: 4,
    elapsedMs: 219,
    finished: false,
  });
  assert.deepEqual(player.step(1), {
    actionId: 'idle',
    direction: 'R',
    frameIndex: 1,
    frameCount: 4,
    elapsedMs: 220,
    finished: false,
  });
  assert.deepEqual(player.step(220 * 3), {
    actionId: 'idle',
    direction: 'R',
    frameIndex: 0,
    frameCount: 4,
    elapsedMs: 880,
    finished: false,
  });

  player.setSpeed(2);
  assert.deepEqual(player.step(110), {
    actionId: 'idle',
    direction: 'R',
    frameIndex: 1,
    frameCount: 4,
    elapsedMs: 1100,
    finished: false,
  });

  player.play('walk');
  assert.deepEqual(player.step(0), {
    actionId: 'walk',
    direction: 'R',
    frameIndex: 0,
    frameCount: 4,
    elapsedMs: 0,
    finished: false,
  });

  for (const badSpeed of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    assert.throws(() => player.setSpeed(badSpeed), RangeError);
  }

  player.setSpeed(1);
  player.play('idle');
  player.step(100);
  const before = player.step(0);
  assert.equal(before.elapsedMs, 100);
  assert.equal(player.step(-50).elapsedMs, 100);
  assert.equal(player.step(Number.NaN).elapsedMs, 100);
  assert.equal(player.step(Number.POSITIVE_INFINITY).elapsedMs, 100);
  assert.equal(player.step(0).frameIndex, 0);
});

test('step clamps non-looping actions on the last frame and reports finished', () => {
  const player = createRigPlayer(SIDE);
  player.play('jump');
  assert.deepEqual(player.step(139), {
    actionId: 'jump',
    direction: 'R',
    frameIndex: 0,
    frameCount: 4,
    elapsedMs: 139,
    finished: false,
  });
  assert.deepEqual(player.step(1), {
    actionId: 'jump',
    direction: 'R',
    frameIndex: 1,
    frameCount: 4,
    elapsedMs: 140,
    finished: false,
  });
  assert.equal(player.step(140).frameIndex, 2);
  const last = player.step(140);
  assert.deepEqual(last, {
    actionId: 'jump',
    direction: 'R',
    frameIndex: 3,
    frameCount: 4,
    elapsedMs: 420,
    finished: false,
  });
  const finished = player.step(140);
  assert.deepEqual(finished, {
    actionId: 'jump',
    direction: 'R',
    frameIndex: 3,
    frameCount: 4,
    elapsedMs: 560,
    finished: true,
  });
  assert.deepEqual(player.step(1000), {
    actionId: 'jump',
    direction: 'R',
    frameIndex: 3,
    frameCount: 4,
    elapsedMs: 1560,
    finished: true,
  });
  player.play('jump');
  assert.deepEqual(player.step(0), {
    actionId: 'jump',
    direction: 'R',
    frameIndex: 0,
    frameCount: 4,
    elapsedMs: 0,
    finished: false,
  });
});

test('setters update outfit, weapon, hat, palette, hairMode, carryMode, outline and direction', () => {
  const player = createRigPlayer(SIDE_WITH_HAT);
  player.setOutfit(null);
  const baseline = player.renderFrame();
  assertSameFrame(player.renderFrame(), baseline, 'repeated renders are deterministic');

  assert.throws(() => player.play('missing'), /Unknown action/);
  assert.throws(() => player.setDirection('X'), /unknown direction/);
  player.setDirection('L');
  assert.equal(player.step(0).direction, 'L');
  player.setDirection('R');
  assertSameFrame(player.renderFrame(), baseline);

  player.setOutfit('adventurer_tunic');
  const tunic = player.renderFrame();
  assert.notDeepEqual(tunic.rgba, baseline.rgba);
  player.setOutfit('mage_robe');
  const robe = player.renderFrame();
  assert.notDeepEqual(robe.rgba, tunic.rgba);
  player.setOutfit(null);
  assertSameFrame(player.renderFrame(), baseline);

  player.setWeapon('iron_sword');
  const sword = player.renderFrame();
  assert.notDeepEqual(sword.rgba, baseline.rgba);
  player.setWeapon('crystal_staff');
  const staff = player.renderFrame();
  assert.notDeepEqual(staff.rgba, sword.rgba);
  player.setWeapon(null);
  assertSameFrame(player.renderFrame(), baseline);

  player.setHat('cozy_hat');
  const singleHat = player.renderFrame();
  assert.notDeepEqual(singleHat.rgba, baseline.rgba);
  player.setHat(null);
  assertSameFrame(player.renderFrame(), baseline);

  player.setPalette('ember');
  const ember = player.renderFrame();
  assert.notDeepEqual(ember.rgba, baseline.rgba);
  assert.equal(opaqueCount(ember), opaqueCount(baseline), 'palette remap preserves silhouette alpha');
  for (let i = 3; i < ember.rgba.length; i += 4) {
    assert.equal(ember.rgba[i], baseline.rgba[i]);
  }
  player.setPalette('frost');
  assert.notDeepEqual(player.renderFrame().rgba, ember.rgba);
  player.setPalette('original');
  assertSameFrame(player.renderFrame(), baseline);

  player.setHat('cozy_hat');
  const hatFrame = player.renderFrame();
  player.setHairMode('helmet');
  const helmetOverride = player.renderFrame();
  assert.notDeepEqual(helmetOverride.rgba, hatFrame.rgba);
  player.setHairMode('hat');
  const hatOverride = player.renderFrame();
  assert.notDeepEqual(hatOverride.rgba, helmetOverride.rgba);
  assert.notDeepEqual(hatOverride.rgba, hatFrame.rgba);
  player.setHairMode(null);
  assertSameFrame(player.renderFrame(), hatFrame);
  player.setHat(null);
  const noHat = player.renderFrame();
  player.setHairMode('helmet');
  assert.notDeepEqual(player.renderFrame().rgba, noHat.rgba);
  player.setHairMode(null);
  assertSameFrame(player.renderFrame(), noHat);

  player.setWeapon('iron_sword');
  const carriedFloat = player.renderFrame();
  player.setCarryMode('hand');
  const carriedHand = player.renderFrame();
  assert.notDeepEqual(carriedHand.rgba, carriedFloat.rgba);
  player.setCarryMode('back');
  const carriedBack = player.renderFrame();
  assert.notDeepEqual(carriedBack.rgba, carriedHand.rgba);
  assert.notDeepEqual(carriedBack.rgba, carriedFloat.rgba);
  player.setCarryMode('float');
  assertSameFrame(player.renderFrame(), carriedFloat);
  player.setCarryMode(null);
  assertSameFrame(player.renderFrame(), carriedFloat);

  player.play('attack');
  const attackDefault = player.renderFrame();
  player.setCarryMode('hand');
  assertSameFrame(player.renderFrame(), attackDefault, 'attack weaponSocket hand_R defaults to hand carry');
  player.setCarryMode('float');
  assert.notDeepEqual(player.renderFrame().rgba, attackDefault.rgba);
  player.setCarryMode(null);

  player.play('idle');
  const plain = player.renderFrame();
  player.setUnifiedOutline(true);
  const outlined = player.renderFrame();
  assert.notDeepEqual(outlined.rgba, plain.rgba);
  player.setUnifiedOutline(false);
  assertSameFrame(player.renderFrame(), plain);
});

test('renders all 14 shipped side_chibi_64_mvp actions with complete adventurer_tunic and float spirit_grimoire', () => {
  assert.deepEqual(Object.keys(SIDE.outfits), ['adventurer_tunic']);
  assert.equal(SIDE.defaultOutfit, 'adventurer_tunic');
  assert.equal(SIDE.outfits.adventurer_tunic!.composition, 'complete');
  assert.equal(Object.hasOwn(SIDE.outfits.adventurer_tunic!, 'palette'), false);
  assert.equal(Object.keys(SIDE.weapons).length, 1);
  assert.equal(SIDE.weapons.spirit_grimoire!.grip, 'float');
  assert.deepEqual(SIDE.weapons.spirit_grimoire!.compatibleSlots, ['weapon_float']);
  assert.equal(Object.keys(SIDE.hats).length, 0);
  assert.deepEqual(SIDE.slotSchema?.sockets, ['weapon_float']);
  assert.equal(SIDE.slotSchema?.primaryWeaponSlot, 'weapon_float');
  assert.equal(SIDE.slotSchema?.supportsSwappableHead, false);

  const player = createRigPlayer(SIDE);
  player.setOutfit('adventurer_tunic');
  player.setFloatWeapon('spirit_grimoire');
  player.setPalette('ember');
  const actionIds = Object.keys(SIDE.actions).sort();
  assert.deepEqual(actionIds, [
    'attack_unarmed', 'cast', 'death', 'fall', 'guard', 'hit', 'idle',
    'jump', 'parry_recoil', 'roll', 'run', 'skid', 'walk', 'walk_exhausted',
  ]);
  for (const actionId of actionIds) {
    assert.equal(SIDE.actions[actionId]!.hairLayers, undefined, `${actionId} omits hairLayers`);
    assert.equal(SIDE.actions[actionId]!.weaponSocket, 'weapon_float', `${actionId} uses weapon_float`);
    assert.equal(SIDE.actions[actionId]!.strip?.palette.length, 24, `${actionId} strip has 24-color palette`);
    assert.equal(SIDE.actions[actionId]!.outfits?.adventurer_tunic?.palette?.length, 24, `${actionId} outfit has 24-color palette`);
    player.play(actionId);
    const state = player.step(0);
    assert.equal(state.actionId, actionId);
    assert.equal(state.direction, 'R');
    assert.equal(state.frameCount, 4);
    const frame = player.renderFrame();
    assert.equal(frame.width, 64);
    assert.equal(frame.height, 64);
    assert.ok(opaqueCount(frame) > 0, `${actionId} produces visible pixels`);
    assertSameFrame(player.renderFrame(), frame, `${actionId} render is deterministic`);
  }
});

test('renders all 4 cozy directions and mirrors W from E', () => {
  const player = createRigPlayer(COZY);
  player.setOutfit('cozy_tunic');
  player.setHat('cozy_hat');
  player.setPalette('frost');
  const frames = new Map<string, RgbaSprite>();
  for (const direction of ['S', 'E', 'N', 'W']) {
    player.setDirection(direction);
    const state = player.step(0);
    assert.equal(state.actionId, 'walk');
    assert.equal(state.direction, direction);
    assert.equal(state.frameCount, 8);
    const frame = player.renderFrame();
    assert.equal(frame.width, 48);
    assert.equal(frame.height, 48);
    assert.ok(opaqueCount(frame) > 0, `cozy direction ${direction} has visible pixels`);
    assertSameFrame(player.renderFrame(), frame, `cozy direction ${direction} renders deterministically`);
    frames.set(direction, frame);
  }
  const east = frames.get('E')!;
  const west = frames.get('W')!;
  assert.deepEqual(west.rgba, mirrorRgbaX(east).rgba, 'W mirrors E');
  assert.notDeepEqual(west.rgba, east.rgba);
  assert.notDeepEqual(frames.get('S')!.rgba, east.rgba);
  assert.notDeepEqual(frames.get('S')!.rgba, frames.get('N')!.rgba);
  assert.notDeepEqual(east.rgba, frames.get('N')!.rgba);
});

test('plays the shipped cozy_48_iso8 bundle across all 8 directions with exact mirror parity', () => {
  const player = createRigPlayer(COZY_ISO8);
  assert.deepEqual(player.step(0), {
    actionId: 'walk',
    direction: 'S',
    frameIndex: 0,
    frameCount: 8,
    elapsedMs: 0,
    finished: false,
  });
  player.setOutfit('cozy_tunic');
  player.setHat('cozy_hat');
  player.setPalette('frost');
  const frames = new Map<string, RgbaSprite>();
  for (const direction of ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW']) {
    player.setDirection(direction);
    const state = player.step(0);
    assert.equal(state.actionId, 'walk');
    assert.equal(state.direction, direction);
    assert.equal(state.frameCount, 8);
    const frame = player.renderFrame();
    assert.equal(frame.width, 48);
    assert.equal(frame.height, 48);
    assert.ok(opaqueCount(frame) > 0, `cozy_48_iso8 direction ${direction} has visible pixels`);
    assertSameFrame(player.renderFrame(), frame, `cozy_48_iso8 direction ${direction} renders deterministically`);
    frames.set(direction, frame);
  }
  for (const [target, source] of [['SW', 'SE'], ['W', 'E'], ['NW', 'NE']] as const) {
    const mirrored = frames.get(target)!;
    const canonical = frames.get(source)!;
    assert.deepEqual(mirrored.rgba, mirrorRgbaX(canonical).rgba, `${target} mirrors ${source}`);
    assert.notDeepEqual(mirrored.rgba, canonical.rgba, `${target} differs from ${source}`);
  }
  assert.notDeepEqual(frames.get('S')!.rgba, frames.get('SE')!.rgba);
  assert.notDeepEqual(frames.get('SE')!.rgba, frames.get('E')!.rgba);
  assert.notDeepEqual(frames.get('E')!.rgba, frames.get('NE')!.rgba);
  assert.notDeepEqual(frames.get('NE')!.rgba, frames.get('N')!.rgba);
});

test('plays the shipped studio_64_iso8 bundle across all 8 directions with exact mirror parity', () => {
  const player = createRigPlayer(STUDIO_ISO8);
  assert.deepEqual(player.step(0), {
    actionId: 'walk',
    direction: 'S',
    frameIndex: 0,
    frameCount: 8,
    elapsedMs: 0,
    finished: false,
  });
  player.setOutfit('xianxia_robe');
  player.setWeapon('jade_sword');
  player.setHat('jade_crown');
  player.setPalette('frost');
  const frames = new Map<string, RgbaSprite>();
  for (const direction of ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW']) {
    player.setDirection(direction);
    const state = player.step(0);
    assert.equal(state.actionId, 'walk');
    assert.equal(state.direction, direction);
    assert.equal(state.frameCount, 8);
    const frame = player.renderFrame();
    assert.equal(frame.width, 64);
    assert.equal(frame.height, 64);
    assert.ok(opaqueCount(frame) > 0, `studio_64_iso8 direction ${direction} has visible pixels`);
    assertSameFrame(player.renderFrame(), frame, `studio_64_iso8 direction ${direction} renders deterministically`);
    frames.set(direction, frame);
  }
  for (const [target, source] of [['SW', 'SE'], ['W', 'E'], ['NW', 'NE']] as const) {
    const mirrored = frames.get(target)!;
    const canonical = frames.get(source)!;
    assert.deepEqual(mirrored.rgba, mirrorRgbaX(canonical).rgba, `${target} mirrors ${source}`);
    assert.notDeepEqual(mirrored.rgba, canonical.rgba, `${target} differs from ${source}`);
  }
  assert.notDeepEqual(frames.get('S')!.rgba, frames.get('SE')!.rgba);
  assert.notDeepEqual(frames.get('SE')!.rgba, frames.get('E')!.rgba);
  assert.notDeepEqual(frames.get('E')!.rgba, frames.get('NE')!.rgba);
  assert.notDeepEqual(frames.get('NE')!.rgba, frames.get('N')!.rgba);
});

test('explicit raw fixtures and shipped rle bundles render pixel-identical frames on all three rigs', () => {
  const sideRaw = transcodeRigBundle(SIDE_WITH_HAT, 'raw-b64/1');
  const sideRawPlayer = createRigPlayer(sideRaw);
  const sideRlePlayer = createRigPlayer(SIDE_WITH_HAT);
  for (const actionId of ['attack', 'cast', 'hit', 'idle', 'jump', 'run', 'walk']) {
    for (const player of [sideRawPlayer, sideRlePlayer]) {
      player.play(actionId);
      player.setDirection('L');
      player.setOutfit('mage_robe');
      player.setWeapon('crystal_staff');
      player.setHat('cozy_hat');
      player.setPalette('forest');
      player.setSpeed(1);
      player.step(0);
    }
    sideRawPlayer.step(150);
    sideRlePlayer.step(150);
    assertSameFrame(sideRlePlayer.renderFrame(), sideRawPlayer.renderFrame(), `side ${actionId} raw vs rle`);
  }

  const cozyRaw = transcodeRigBundle(COZY, 'raw-b64/1');
  const cozyRawPlayer = createRigPlayer(cozyRaw);
  const cozyRlePlayer = createRigPlayer(COZY);
  for (const direction of ['S', 'E', 'N', 'W']) {
    for (const player of [cozyRawPlayer, cozyRlePlayer]) {
      player.play('walk');
      player.setDirection(direction);
      player.setOutfit('cozy_tunic');
      player.setHat('cozy_hat');
      player.setPalette('frost');
      player.setHairMode('accessory');
      player.setUnifiedOutline(true);
      player.step(0);
    }
    cozyRawPlayer.step(560);
    cozyRlePlayer.step(560);
    assertSameFrame(cozyRlePlayer.renderFrame(), cozyRawPlayer.renderFrame(), `cozy ${direction} raw vs rle`);
  }

  const studioRaw = transcodeRigBundle(STUDIO, 'raw-b64/1');
  const studioRawPlayer = createRigPlayer(studioRaw);
  const studioRlePlayer = createRigPlayer(STUDIO);
  for (const direction of ['S', 'E', 'N', 'W']) {
    for (const player of [studioRawPlayer, studioRlePlayer]) {
      player.play('walk');
      player.setDirection(direction);
      player.setOutfit('xianxia_robe');
      player.setWeapon('jade_sword');
      player.setHat('jade_crown');
      player.setPalette('ember');
      player.setHairMode('accessory');
      player.setUnifiedOutline(true);
      player.step(0);
    }
    studioRawPlayer.step(560);
    studioRlePlayer.step(560);
    assertSameFrame(studioRlePlayer.renderFrame(), studioRawPlayer.renderFrame(), `studio ${direction} raw vs rle`);
  }

  const studioIsoRaw = transcodeRigBundle(STUDIO_ISO8, 'raw-b64/1');
  const studioIsoRawPlayer = createRigPlayer(studioIsoRaw);
  const studioIsoRlePlayer = createRigPlayer(STUDIO_ISO8);
  for (const direction of ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW']) {
    for (const player of [studioIsoRawPlayer, studioIsoRlePlayer]) {
      player.play('walk');
      player.setDirection(direction);
      player.setOutfit('xianxia_robe');
      player.setWeapon('jade_sword');
      player.setHat('jade_crown');
      player.setPalette('ember');
      player.setHairMode('accessory');
      player.setUnifiedOutline(true);
      player.step(0);
    }
    studioIsoRawPlayer.step(560);
    studioIsoRlePlayer.step(560);
    assertSameFrame(studioIsoRlePlayer.renderFrame(), studioIsoRawPlayer.renderFrame(), `studio_iso8 ${direction} raw vs rle`);
  }
});

test('validates slot overrides and resolves item carryMode/hairMode and frame overrides', () => {
  const invalid = structuredClone(SIDE);
  invalid.slotOverrides = { schemaVersion: 'pxs-slot-overrides/0', slots: {} } as unknown as NonNullable<RigCharacterBundle['slotOverrides']>;
  assert.throws(() => createRigPlayer(invalid), (error: unknown) => {
    const candidate = error as { code?: string; issues?: unknown[] };
    return candidate.code === 'SLOTS_INVALID' && Array.isArray(candidate.issues) && candidate.issues.length > 0;
  });

  const carryBundle = structuredClone(SIDE_WITH_HAT);
  carryBundle.slotOverrides = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: {},
    items: { iron_sword: { all: { carryMode: 'hand' } } },
  };
  const carryPlayer = createRigPlayer(carryBundle);
  carryPlayer.setOutfit(null);
  carryPlayer.setWeapon('iron_sword');
  const carryFrame = carryPlayer.renderFrame();
  const carryReference = createRigPlayer(SIDE_WITH_HAT);
  carryReference.setOutfit(null);
  carryReference.setWeapon('iron_sword');
  carryReference.setCarryMode('hand');
  assertSameFrame(carryFrame, carryReference.renderFrame(), 'item carryMode override');

  const hairBundle = structuredClone(SIDE_WITH_HAT);
  hairBundle.slotOverrides = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: {},
    items: { cozy_hat: { all: { hairMode: 'accessory' } } },
  };
  const hairPlayer = createRigPlayer(hairBundle);
  hairPlayer.setOutfit(null);
  hairPlayer.setHat('cozy_hat');
  const hairFrame = hairPlayer.renderFrame();
  const hairReference = createRigPlayer(SIDE_WITH_HAT);
  hairReference.setOutfit(null);
  hairReference.setHat('cozy_hat');
  hairReference.setHairMode('accessory');
  assertSameFrame(hairFrame, hairReference.renderFrame(), 'item hairMode override');

  const frameBundle = structuredClone(SIDE_WITH_HAT);
  frameBundle.slotOverrides = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: { weapon_float: { frames: { idle: { '1': { dx: 4, dy: -1 } } } } },
  };
  const framePlayer = createRigPlayer(frameBundle);
  framePlayer.setOutfit(null);
  framePlayer.setWeapon('iron_sword');
  framePlayer.step(220);
  const frameOverride = framePlayer.renderFrame();
  const frameShiftBundle = structuredClone(SIDE_WITH_HAT);
  const weaponOffset = frameShiftBundle.weapons.iron_sword!.offset;
  frameShiftBundle.weapons.iron_sword!.offset = { x: weaponOffset.x + 4, y: weaponOffset.y - 1 };
  const frameReference = createRigPlayer(frameShiftBundle);
  frameReference.setOutfit(null);
  frameReference.setWeapon('iron_sword');
  frameReference.step(220);
  assertSameFrame(frameOverride, frameReference.renderFrame(), 'per-frame slot override offset');
});

test('slot override frames reject forbidden action ids', () => {
  for (const actionId of ['__proto__', 'constructor', 'prototype']) {
    const bundle = structuredClone(SIDE);
    const frames = JSON.parse(`{"${actionId}":{"1":{"dx":1}}}`) as Record<string, unknown>;
    bundle.slotOverrides = {
      schemaVersion: 'pxs-slot-overrides/1',
      slots: { weapon_float: { frames } },
    } as unknown as NonNullable<RigCharacterBundle['slotOverrides']>;
    assert.throws(() => createRigPlayer(bundle), (error: unknown) => {
      const candidate = error as { code?: string; issues?: { path?: string; message?: string }[] };
      return candidate.code === 'SLOTS_INVALID'
        && Array.isArray(candidate.issues)
        && candidate.issues.some((issue) => issue.path === `$.slots.weapon_float.frames.${actionId}` && issue.message === 'invalid action id');
    });
  }
});

test('single-direction custom zOrder is honored by renderFrame', () => {
  const customOrder: RigCharacterBundle['actions'][string]['zOrder'] = [
    'back', 'hair_back', 'outfit', 'base_body', 'hair_bangs', 'hair_top', 'front', 'outline',
  ];
  const bundle = structuredClone(SIDE_WITH_HAT);
  const idle = bundle.actions.idle!;
  assert.equal(idle.directions, undefined, 'fixture idle action is single-direction');
  idle.zOrder = customOrder;
  for (const candidate of [bundle, transcodeRigBundle(bundle, 'rle-b64/1')]) {
    const custom = createRigPlayer(candidate);
    custom.setOutfit('mage_robe');
    const ordered = createRigPlayer(SIDE_WITH_HAT);
    ordered.setOutfit('mage_robe');
    assert.notDeepEqual(custom.renderFrame().rgba, ordered.renderFrame().rgba, 'custom zOrder changes pixels');
  }
});

test('legacy hidesHairTop headgear hides hair_top unless hairMode overrides', () => {
  const legacy = structuredClone(SIDE_WITH_HAT);
  const legacyHat = legacy.hats.cozy_hat!;
  delete legacyHat.hairMode;
  legacyHat.hidesHairTop = true;
  assert.equal(legacy.hats.cozy_hat!.hairMode, undefined);

  const renderHat = (mutate: (hat: RigCharacterBundle['hats'][string]) => void): RgbaSprite => {
    const bundle = structuredClone(SIDE_WITH_HAT);
    mutate(bundle.hats.cozy_hat!);
    const player = createRigPlayer(bundle);
    player.setOutfit(null);
    player.setHat('cozy_hat');
    return player.renderFrame();
  };
  const hatReference = renderHat((hat) => { hat.hairMode = 'hat'; });
  const accessoryReference = renderHat((hat) => { hat.hairMode = 'accessory'; });
  assert.notDeepEqual(hatReference.rgba, accessoryReference.rgba, 'hat and accessory occlusion differ');

  const legacyPlayer = createRigPlayer(legacy);
  legacyPlayer.setOutfit(null);
  legacyPlayer.setHat('cozy_hat');
  assertSameFrame(legacyPlayer.renderFrame(), hatReference, 'hidesHairTop true matches hat occlusion');

  const accessoryLegacy = structuredClone(SIDE_WITH_HAT);
  const accessoryHat = accessoryLegacy.hats.cozy_hat!;
  accessoryHat.hairMode = 'accessory';
  accessoryHat.hidesHairTop = true;
  const accessoryPlayer = createRigPlayer(accessoryLegacy);
  accessoryPlayer.setOutfit(null);
  accessoryPlayer.setHat('cozy_hat');
  assertSameFrame(accessoryPlayer.renderFrame(), accessoryReference, 'hairMode wins over hidesHairTop');
});

test('full_head outfits suppress selected headgear and restore it on body outfits', () => {
  const bundle = structuredClone(SIDE_WITH_HAT);
  bundle.outfits = {
    ...bundle.outfits,
    full_helm: { id: 'full_helm', label: 'Full Helm', coverage: 'full_head' },
  };

  const player = createRigPlayer(bundle);
  player.setOutfit('adventurer_tunic');
  player.setHat('cozy_hat');
  const bodyWithHat = player.renderFrame();

  const bodyNoHat = createRigPlayer(bundle);
  bodyNoHat.setOutfit('adventurer_tunic');
  bodyNoHat.setHat(null);
  assert.notDeepEqual(bodyWithHat.rgba, bodyNoHat.renderFrame().rgba, 'body outfit renders the selected headgear');

  player.setOutfit('full_helm');
  assert.equal(player.getSlots().headgear, 'cozy_hat', 'full_head keeps the selected headgear');
  const fullHead = player.renderFrame();
  const fullHeadNoHat = createRigPlayer(bundle);
  fullHeadNoHat.setOutfit('full_helm');
  fullHeadNoHat.setHat(null);
  assertSameFrame(fullHead, fullHeadNoHat.renderFrame(), 'full_head suppresses headgear rendering');

  const noOccludeBundle = structuredClone(bundle);
  noOccludeBundle.outfits = {
    ...noOccludeBundle.outfits,
    full_helm: { id: 'full_helm', label: 'Full Helm', coverage: 'full_head', headOcclude: 'none' },
  };
  const noOcclude = createRigPlayer(noOccludeBundle);
  noOcclude.setOutfit('full_helm');
  noOcclude.setHat(null);
  assert.notDeepEqual(fullHeadNoHat.renderFrame().rgba, noOcclude.renderFrame().rgba, 'full_head defaults to full head occlusion');

  player.setOutfit('adventurer_tunic');
  assert.equal(player.getSlots().headgear, 'cozy_hat', 'headgear selection survives the outfit round trip');
  assertSameFrame(player.renderFrame(), bodyWithHat, 'switching back to a body outfit restores the headgear');

  const explicitBundle = structuredClone(SIDE_WITH_HAT);
  explicitBundle.outfits = {
    ...explicitBundle.outfits,
    full_visible: {
      id: 'full_visible',
      label: 'Full Visible',
      coverage: 'full_head',
      headOcclude: 'top',
      suppressesHeadgear: false,
    },
  };
  const explicit = createRigPlayer(explicitBundle);
  explicit.setOutfit('full_visible');
  explicit.setHat('cozy_hat');
  const explicitNoHat = createRigPlayer(explicitBundle);
  explicitNoHat.setOutfit('full_visible');
  explicitNoHat.setHat(null);
  assert.notDeepEqual(explicit.renderFrame().rgba, explicitNoHat.renderFrame().rgba, 'suppressesHeadgear false keeps headgear visible');
});

test('RigPlayer defaults VFX on, follows action frames and palettes, and toggles without touching legacy pixels', () => {
  const vfxBank = makeVfxBank(makeVfxAsset('test_arc', [0, 0, 0, 0, 1, 1, 1, 1]));
  const player = createRigPlayer(makeBundle(vfxBank));
  const redFrame = Uint8Array.from([...RED, ...RED, ...RED, ...RED]);
  const greenFrame = Uint8Array.from([...GREEN, ...GREEN, ...GREEN, ...GREEN]);

  assert.deepEqual(player.renderFrame().rgba, redFrame, 'VFX is visible by default when a bank is present');
  player.setPalette('ember');
  assert.deepEqual(player.renderFrame().rgba, Uint8Array.from([...EMBER_GLOW, ...EMBER_GLOW, ...EMBER_GLOW, ...EMBER_GLOW]));
  player.setPalette('original');

  assert.equal(player.step(100).frameIndex, 1);
  assert.deepEqual(player.renderFrame().rgba, greenFrame, 'VFX follows the rig action frame');
  player.setShowVfx(false);
  assert.deepEqual(player.renderFrame().rgba, Uint8Array.from([...CLEAR, ...RED, ...RED, ...CLEAR]), 'disabled VFX restores the legacy frame');
  player.setShowVfx(true);
  assert.deepEqual(player.renderFrame().rgba, greenFrame, 'VFX can be re-enabled while paused');
});

test('RigPlayer attaches a separate bank and honors bundle showVfx defaults', () => {
  const vfxBank = makeVfxBank(makeVfxAsset('test_arc', [0, 0, 0, 0]));
  const legacyFrame = Uint8Array.from([...RED, ...CLEAR, ...CLEAR, ...RED]);
  const vfxFrame = Uint8Array.from([...RED, ...RED, ...RED, ...RED]);

  const detached = createRigPlayer(makeBundle());
  assert.deepEqual(detached.renderFrame().rgba, legacyFrame, 'refs without a bank are a no-op');
  detached.setVfxBank(vfxBank);
  assert.deepEqual(detached.renderFrame().rgba, vfxFrame, 'setVfxBank attaches a separately loaded bank');

  const hidden = createRigPlayer(makeBundle(vfxBank, false));
  assert.deepEqual(hidden.renderFrame().rgba, legacyFrame, 'bundle showVfx false wins by default');
  hidden.setShowVfx(true);
  assert.deepEqual(hidden.renderFrame().rgba, vfxFrame, 'setShowVfx overrides the bundle default');
});

test('RigPlayer resolves taxonomy VFX refs by back/front layer', () => {
  const bundle = makeBundle(undefined, true, true);
  bundle.vfxBank = makeVfxBank(
    makeVfxAsset('back_arc', [0, 0, 0, 0]),
    makeVfxAsset('front_arc', [1, 1, 1, 1]),
  );
  const action = bundle.actions.idle!;
  assert.equal(action.directions, undefined);
  assert.ok(action.taxonomy);
  action.taxonomy.vfxRefs = [
    { vfxId: 'front_arc', layer: 'front', triggerFrame: 0 },
    { vfxId: 'back_arc', layer: 'back', triggerFrame: 0 },
  ];

  const frame = createRigPlayer(bundle).renderFrame();
  assert.deepEqual(frame.rgba, Uint8Array.from([...GREEN, ...GREEN, ...GREEN, ...GREEN]), 'front VFX wins over back VFX');
});

test('RigPlayer mirrors asymmetric VFX for L', () => {
  const vfxBank = makeVfxBank(makeVfxAsset('test_arc', [0, 3, 1, 1]));
  const player = createRigPlayer(makeBundle(vfxBank, true, true));
  player.setDirection('R');
  const right = player.renderFrame();
  player.setDirection('L');
  const left = player.renderFrame();

  assert.deepEqual(right.rgba, Uint8Array.from([...RED, ...CLEAR, ...GREEN, ...GREEN]));
  assert.deepEqual(left.rgba, mirrorRgbaX(right).rgba, 'L mirrors both the base and VFX');
  assert.notDeepEqual(left.rgba, right.rgba);
});

test('RigPlayer preserves pre-VFX RGBA bytes for legacy bundles and disabled VFX', () => {
  const first = Uint8Array.from([...RED, ...CLEAR, ...CLEAR, ...RED]);
  const second = Uint8Array.from([...CLEAR, ...RED, ...RED, ...CLEAR]);
  const legacy = createRigPlayer(makeBundle());
  assert.deepEqual(legacy.renderFrame().rgba, first, 'legacy first frame is byte-identical');
  legacy.step(100);
  assert.deepEqual(legacy.renderFrame().rgba, second, 'legacy second frame is byte-identical');

  const vfxBank = makeVfxBank(makeVfxAsset('test_arc', [0, 0, 0, 0, 1, 1, 1, 1]));
  const disabled = createRigPlayer(makeBundle(vfxBank, false));
  assert.deepEqual(disabled.renderFrame().rgba, first, 'disabled VFX preserves the first legacy frame');
  disabled.step(100);
  assert.deepEqual(disabled.renderFrame().rgba, second, 'disabled VFX preserves the second legacy frame');
});

test('RigPlayer registers all 12 profile direction tables', () => {
  const expected: Record<string, { codes: readonly string[]; canonical: readonly string[] }> = {
    side_chibi_64: { codes: ['R', 'L'], canonical: ['R'] },
    cozy_48: { codes: ['S', 'E', 'N', 'W'], canonical: ['S', 'E', 'N'] },
    studio_64: { codes: ['S', 'E', 'N', 'W'], canonical: ['S', 'E', 'N'] },
    chibi_32: { codes: ['S', 'E', 'N', 'W'], canonical: ['S', 'E', 'N'] },
    heroic_128: { codes: ['S', 'E', 'N', 'W'], canonical: ['S', 'E', 'N'] },
    heroic_256: { codes: ['S', 'E', 'N', 'W'], canonical: ['S', 'E', 'N'] },
    cozy_48_iso8: { codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'], canonical: ['S', 'SE', 'E', 'NE', 'N'] },
    studio_64_iso8: { codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'], canonical: ['S', 'SE', 'E', 'NE', 'N'] },
    chibi_32_iso8: { codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'], canonical: ['S', 'SE', 'E', 'NE', 'N'] },
    heroic_128_iso8: { codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'], canonical: ['S', 'SE', 'E', 'NE', 'N'] },
    heroic_256_iso8: { codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'], canonical: ['S', 'SE', 'E', 'NE', 'N'] },
    quad_pet_64: { codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'], canonical: ['S', 'SE', 'E', 'NE', 'N'] },
  };
  assert.equal(Object.keys(expected).length, 12);
  for (const [profile, table] of Object.entries(expected)) {
    const bundle = makeBundle();
    bundle.profile = profile as unknown as RigCharacterBundle['profile'];
    if (profile !== 'side_chibi_64') {
      const baseView = { strip: bundle.actions.idle!.strip!, sockets: bundle.actions.idle!.sockets! };
      bundle.actions.idle = {
        id: 'idle',
        frameDurationMs: 100,
        loop: false,
        weaponSocket: 'weapon_float',
        directions: Object.fromEntries(table.canonical.map((code) => [code, baseView])),
      } as unknown as RigCharacterBundle['actions'][string];
    }
    const player = createRigPlayer(bundle);
    assert.equal(player.step(0).direction, table.canonical[0], `${profile} default direction`);
    for (const code of table.codes) {
      player.setDirection(code);
      assert.equal(player.step(0).direction, code, `${profile} accepts ${code}`);
    }
    assert.throws(() => player.setDirection('Q'), /unknown direction "Q"/, `${profile} rejects Q`);
  }
});

test('RigPlayer slot overrides accept coordinate 128 and reject 129', () => {
  const withOverrides = (payload: Record<string, unknown>): RigCharacterBundle => {
    const bundle = makeBundle();
    bundle.slotOverrides = {
      schemaVersion: 'pxs-slot-overrides/1',
      slots: {},
      ...payload,
    } as unknown as NonNullable<RigCharacterBundle['slotOverrides']>;
    return bundle;
  };
  const valid = withOverrides({
    slots: {
      weapon_float: {
        all: { offset: { x: 128, y: -128 }, anchor: { x: -128, y: 128 } },
        frames: { idle: { '0': { dx: 128, dy: -128 } } },
      },
    },
  });
  assert.doesNotThrow(() => createRigPlayer(valid));

  const invalid: Array<[string, Record<string, unknown>]> = [
    ['offset.x', { slots: { weapon_float: { all: { offset: { x: 129 } } } } }],
    ['offset.y', { slots: { weapon_float: { all: { offset: { y: -129 } } } } }],
    ['anchor.x', { slots: { weapon_float: { all: { anchor: { x: 129 } } } } }],
    ['anchor.y', { slots: { weapon_float: { all: { anchor: { y: -129 } } } } }],
    ['frames.dx', { slots: { weapon_float: { frames: { idle: { '0': { dx: 129 } } } } } }],
    ['frames.dy', { slots: { weapon_float: { frames: { idle: { '0': { dy: -129 } } } } } }],
  ];
  for (const [label, payload] of invalid) {
    assert.throws(
      () => createRigPlayer(withOverrides(payload)),
      (error: unknown) => (error as { code?: string }).code === 'SLOTS_INVALID',
      label,
    );
  }
});

test('RigPlayer uses own VFX overrides only for prototype-named action ids like toString', () => {
  const vfxBank = makeVfxBank(
    makeVfxAsset('taxonomy_arc', [0, 0, 0, 0]),
    makeVfxAsset('override_arc', [1, 1, 1, 1]),
  );
  const baseBundle = makeBundle(vfxBank, true, true);
  baseBundle.actions.idle!.taxonomy = {
    category: 'locomotion',
    vfxRefs: [{ vfxId: 'taxonomy_arc', layer: 'front', triggerFrame: 0 }],
  };
  const toStringAction = structuredClone(baseBundle.actions.idle!);
  toStringAction.id = 'toString';
  baseBundle.actions['toString'] = toStringAction;

  const referencePlayer = createRigPlayer(structuredClone(baseBundle));
  referencePlayer.play('toString');
  const expectedTaxonomyFrame = referencePlayer.renderFrame().rgba;
  assert.deepEqual(expectedTaxonomyFrame, Uint8Array.from([...RED, ...RED, ...RED, ...RED]));

  const withOtherOverride = structuredClone(baseBundle);
  withOtherOverride.slotOverrides = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: {},
    vfx: { idle: [] },
  };
  const inheritedPlayer = createRigPlayer(withOtherOverride);
  inheritedPlayer.play('toString');
  assert.deepEqual(
    inheritedPlayer.renderFrame().rgba,
    expectedTaxonomyFrame,
    'absent own override for toString must fall back to taxonomy VFX, not Object.prototype.toString',
  );

  const withOwnOverride = structuredClone(baseBundle);
  withOwnOverride.slotOverrides = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: {},
    vfx: { toString: [{ vfxId: 'override_arc', layer: 'front' as const, triggerFrame: 0 }] },
  };
  const ownOverridePlayer = createRigPlayer(withOwnOverride);
  ownOverridePlayer.play('toString');
  assert.deepEqual(
    ownOverridePlayer.renderFrame().rgba,
    Uint8Array.from([...GREEN, ...GREEN, ...GREEN, ...GREEN]),
    'own toString override still takes precedence',
  );
});

test('RigPlayer validates strict per-action VFX overrides and applies override precedence', () => {
  const vfxBank = makeVfxBank(
    makeVfxAsset('base_arc', [0, 0, 0, 0]),
    makeVfxAsset('override_arc', [1, 1, 1, 1]),
    makeVfxAsset('other_arc', [2, 2, 2, 2]),
  );
  const legacyFrame = Uint8Array.from([...RED, ...CLEAR, ...CLEAR, ...RED]);
  const cases: { path: string; payload: Record<string, unknown> }[] = [
    { path: '$.vfx.idle.0.extra', payload: { vfx: { idle: [{ vfxId: 'override_arc', layer: 'front', triggerFrame: 0, extra: 1 }] } } },
    { path: '$.vfx.idle.0.vfxId', payload: { vfx: { idle: [{ vfxId: '', layer: 'front', triggerFrame: 0 }] } } },
    { path: '$.vfx.idle.0.layer', payload: { vfx: { idle: [{ vfxId: 'override_arc', layer: 'middle', triggerFrame: 0 }] } } },
    { path: '$.vfx.idle.0.triggerFrame', payload: { vfx: { idle: [{ vfxId: 'override_arc', layer: 'front', triggerFrame: -1 }] } } },
    { path: '$.vfx.idle.0.triggerFrame', payload: { vfx: { idle: [{ vfxId: 'override_arc', layer: 'front', triggerFrame: 1.5 }] } } },
    { path: '$.vfx.idle.0.endFrame', payload: { vfx: { idle: [{ vfxId: 'override_arc', layer: 'front', triggerFrame: 1, endFrame: 0 }] } } },
    { path: '$.vfx.idle.0.offset.x', payload: { vfx: { idle: [{ vfxId: 'override_arc', layer: 'front', triggerFrame: 0, offset: { x: Number.POSITIVE_INFINITY, y: 0 } }] } } },
    { path: '$.vfx.idle.0.anchor', payload: { vfx: { idle: [{ vfxId: 'override_arc', layer: 'front', triggerFrame: 0, anchor: 7 }] } } },
    { path: '$.vfx.idle.0.anchor', payload: { vfx: { idle: [{ vfxId: 'override_arc', layer: 'front', triggerFrame: 0, anchor: '' }] } } },
    { path: '$.vfx.idle', payload: { vfx: { idle: 'override_arc' } } },
    { path: '$.vfx.bad action', payload: { vfx: { 'bad action': [] } } },
    { path: '$.vfx.unknown_action', payload: { vfx: { unknown_action: [] } } },
  ];
  for (const actionId of ['__proto__', 'constructor', 'prototype'] as const) {
    const vfx = actionId === '__proto__'
      ? (JSON.parse('{"__proto__":[]}') as Record<string, unknown>)
      : { [actionId]: [] };
    cases.push({ path: `$.vfx.${actionId}`, payload: { vfx } });
  }
  for (const { path, payload } of cases) {
    const bundle = makeBundle(vfxBank);
    bundle.slotOverrides = { schemaVersion: 'pxs-slot-overrides/1', slots: {}, ...payload } as unknown as NonNullable<RigCharacterBundle['slotOverrides']>;
    assert.throws(() => createRigPlayer(bundle), (error: unknown) => {
      const candidate = error as { code?: string; issues?: { path?: string; message?: string }[] };
      return candidate.code === 'SLOTS_INVALID' && Array.isArray(candidate.issues) && candidate.issues.some((issue) => issue.path === path);
    }, path);
  }

  const unknownActionBundle = makeBundle(vfxBank);
  unknownActionBundle.slotOverrides = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: {},
    vfx: { unknown_action: [] },
  };
  assert.throws(() => createRigPlayer(unknownActionBundle), { code: 'SLOTS_INVALID' });

  const overrideBundle = makeBundle(vfxBank);
  overrideBundle.slotOverrides = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: {},
    vfx: { idle: [{ vfxId: 'override_arc', layer: 'front', triggerFrame: 0 }] },
  };
  assert.deepEqual(createRigPlayer(overrideBundle).renderFrame().rgba, Uint8Array.from([...GREEN, ...GREEN, ...GREEN, ...GREEN]), 'override refs replace taxonomy baseline');

  const suppressedBundle = makeBundle(vfxBank);
  suppressedBundle.slotOverrides = { schemaVersion: 'pxs-slot-overrides/1', slots: {}, vfx: { idle: [] } };
  assert.deepEqual(createRigPlayer(suppressedBundle).renderFrame().rgba, legacyFrame, 'explicit empty override suppresses baseline VFX');

  const otherActionBundle = makeBundle(vfxBank);
  otherActionBundle.actions.walk = {
    ...structuredClone(otherActionBundle.actions.idle!),
    id: 'walk',
    taxonomy: { category: 'locomotion', vfxRefs: [{ vfxId: 'other_arc', layer: 'front', triggerFrame: 0 }] },
  };
  otherActionBundle.slotOverrides = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: {},
    vfx: { idle: [{ vfxId: 'override_arc', layer: 'front', triggerFrame: 0 }], walk: [] },
  };
  const scoped = createRigPlayer(otherActionBundle);
  assert.deepEqual(scoped.renderFrame().rgba, Uint8Array.from([...GREEN, ...GREEN, ...GREEN, ...GREEN]));
  scoped.play('walk');
  assert.deepEqual(scoped.renderFrame().rgba, legacyFrame, 'per-action VFX override is scoped by action id');

  const disabledBundle = makeBundle(vfxBank, false);
  disabledBundle.slotOverrides = overrideBundle.slotOverrides;
  assert.deepEqual(createRigPlayer(disabledBundle).renderFrame().rgba, legacyFrame, 'disabled VFX keeps legacy bytes with overrides present');
});

test('legacy bundles without slotSchema resolve the historical humanoid schema', () => {
  const legacy = makeBundle();
  assert.equal(Object.hasOwn(legacy, 'slotSchema'), false);
  const schema = resolveSlotSchema(legacy);
  assert.deepEqual(schema.sockets, ['hand_R', 'hand_L', 'weapon_float', 'back', 'head_top']);
  assert.deepEqual(schema.equipmentSlots.map((slot) => slot.id), ['hand_R', 'hand_L', 'weapon_float', 'headgear', 'back']);
  assert.equal(schema.primaryWeaponSlot, 'hand_R');
  assert.equal(schema.supportsSwappableHead, false);
  assert.deepEqual(resolveSlotSchema(legacy), resolveSlotSchema({}), 'fallback schema is deterministic');

  const explicit = makeBundle();
  explicit.slotSchema = {
    sockets: ['weapon_float', 'back', 'head_top'],
    equipmentSlots: [
      { id: 'weapon_float', label: 'Float Weapon', socket: 'weapon_float', kind: 'weapon', acceptsGrip: ['float'], defaultLayer: 'back' },
      { id: 'back', label: 'Back', socket: 'back', kind: 'back', defaultLayer: 'back' },
      { id: 'headgear', label: 'Headgear', socket: 'head_top', kind: 'hat', defaultLayer: 'front' },
    ],
    primaryWeaponSlot: 'weapon_float',
    supportsSwappableHead: false,
  };
  assert.equal(resolveSlotSchema(explicit), explicit.slotSchema);
});

test('RigPlayer renders hand_R, hand_L, and weapon_float simultaneously and reports all slots', () => {
  const bundle = structuredClone(SIDE_WITH_HAT);
  bundle.weapons = {
    main_blade: {
      ...SIDE_WITH_HAT.weapons.iron_sword!, id: 'main_blade', label: 'Main Blade', weaponClass: 'sword', grip: '1h',
      targetSize: [11, 12], anchor: { x: 5.5, y: 6 }, offset: { x: -18, y: 0 },
    },
    off_dagger: {
      ...SIDE_WITH_HAT.weapons.iron_sword!, id: 'off_dagger', label: 'Off Dagger', weaponClass: 'dual', grip: '1h',
      targetSize: [11, 12], anchor: { x: 5.5, y: 6 }, offset: { x: 0, y: 0 },
    },
    float_grimoire: {
      ...SIDE_WITH_HAT.weapons.crystal_staff!, id: 'float_grimoire', label: 'Float Grimoire', weaponClass: 'any', grip: 'float',
      targetSize: [9, 12], anchor: { x: 4.5, y: 6 }, offset: { x: 18, y: 0 },
    },
  };
  const baselinePlayer = createRigPlayer(bundle);
  const baseline = baselinePlayer.renderFrame();
  const deltaPixels = (frame: RgbaSprite): number => {
    let count = 0;
    for (let i = 0; i < frame.rgba.length; i += 4) {
      if (frame.rgba[i] !== baseline.rgba[i] || frame.rgba[i + 1] !== baseline.rgba[i + 1]
        || frame.rgba[i + 2] !== baseline.rgba[i + 2] || frame.rgba[i + 3] !== baseline.rgba[i + 3]) count += 1;
    }
    return count;
  };
  const renderOnly = (slotId: 'hand_R' | 'hand_L' | 'weapon_float', itemId: string): RgbaSprite => {
    const player = createRigPlayer(structuredClone(bundle));
    player.setSlot(slotId, itemId);
    return player.renderFrame();
  };
  const single = [
    renderOnly('hand_R', 'main_blade'),
    renderOnly('hand_L', 'off_dagger'),
    renderOnly('weapon_float', 'float_grimoire'),
  ];
  const singleDeltas = single.map(deltaPixels);
  for (const [index, delta] of singleDeltas.entries()) {
    assert.ok(delta > 0, `single slot ${index} renders visible pixels`);
  }
  assert.notDeepEqual(single[0]!.rgba, single[1]!.rgba);
  assert.notDeepEqual(single[1]!.rgba, single[2]!.rgba);
  assert.notDeepEqual(single[0]!.rgba, single[2]!.rgba);

  const player = createRigPlayer(bundle);
  player.setMainHand('main_blade');
  player.setOffHand('off_dagger');
  player.setFloatWeapon('float_grimoire');
  assert.deepEqual(player.getSlots(), {
    hand_R: 'main_blade',
    hand_L: 'off_dagger',
    weapon_float: 'float_grimoire',
    headgear: null,
    back: null,
  });
  const combined = player.renderFrame();
  assert.equal(
    deltaPixels(combined),
    singleDeltas.reduce((total, delta) => total + delta, 0),
    'all three weapons render simultaneously at disjoint positions',
  );
});

test('2h reservation vacates the opposite hand without touching weapon_float', () => {
  const bundle = makeBundle(undefined, true, true);
  const sword = SIDE_WITH_HAT.weapons.iron_sword!;
  bundle.weapons = {
    great_blade: { ...sword, id: 'great_blade', label: 'Great Blade', weaponClass: 'heavy', grip: '2h' },
    dagger: { ...sword, id: 'dagger', label: 'Dagger', weaponClass: 'dual', grip: '1h' },
    float_grimoire: { ...sword, id: 'float_grimoire', label: 'Float Grimoire', weaponClass: 'any', grip: 'float' },
  };
  const player = createRigPlayer(bundle);
  player.setOffHand('dagger');
  player.setFloatWeapon('float_grimoire');
  player.setMainHand('great_blade');
  assert.deepEqual(player.getSlots(), {
    hand_R: 'great_blade',
    hand_L: null,
    weapon_float: 'float_grimoire',
    headgear: null,
    back: null,
  });

  player.setMainHand('dagger');
  player.setOffHand('great_blade');
  assert.deepEqual(player.getSlots(), {
    hand_R: null,
    hand_L: 'great_blade',
    weapon_float: 'float_grimoire',
    headgear: null,
    back: null,
  });

  player.setMainHand('great_blade');
  player.setOffHand('dagger');
  assert.equal(player.getSlots().hand_R, null);
  assert.equal(player.getSlots().hand_L, 'dagger');
  assert.equal(player.getSlots().weapon_float, 'float_grimoire');
});

test('two-handed hand_R vacancy follows reservedByTwoHand slot specs and keeps the hand_L reverse rule', () => {
  const bundle = makeBundle(undefined, true, true);
  const sword = SIDE_WITH_HAT.weapons.iron_sword!;
  bundle.weapons = {
    great_blade: { ...sword, id: 'great_blade', label: 'Great Blade', weaponClass: 'heavy', grip: '2h' },
    dagger: { ...sword, id: 'dagger', label: 'Dagger', weaponClass: 'dual', grip: '1h' },
    buckler: { ...sword, id: 'buckler', label: 'Buckler', socket: 'back', grip: 'offhand', compatibleSlots: ['back'] },
  };
  bundle.slotSchema = {
    sockets: ['hand_R', 'hand_L', 'weapon_float', 'back', 'head_top'],
    equipmentSlots: [
      { id: 'hand_R', label: 'Main Hand', socket: 'hand_R', kind: 'weapon', defaultLayer: 'front' },
      { id: 'hand_L', label: 'Off Hand', socket: 'hand_L', kind: 'weapon', reservedByTwoHand: true, defaultLayer: 'back' },
      { id: 'weapon_float', label: 'Float Weapon', socket: 'weapon_float', kind: 'weapon', defaultLayer: 'back' },
      { id: 'headgear', label: 'Headgear', socket: 'head_top', kind: 'hat', defaultLayer: 'front' },
      { id: 'back', label: 'Back', socket: 'back', kind: 'back', reservedByTwoHand: true, defaultLayer: 'back' },
    ],
    primaryWeaponSlot: 'hand_R',
    supportsSwappableHead: false,
  };
  const player = createRigPlayer(bundle);
  player.setOffHand('dagger');
  player.setBack('buckler');
  player.setMainHand('great_blade');
  assert.equal(player.getSlots().hand_R, 'great_blade');
  assert.equal(player.getSlots().hand_L, null);
  assert.equal(player.getSlots().back, null);

  player.setMainHand('dagger');
  player.setOffHand('great_blade');
  assert.equal(player.getSlots().hand_R, null);
  assert.equal(player.getSlots().hand_L, 'great_blade');
});

test('slot APIs route legacy setWeapon/setHat by schema and reject undeclared slots', () => {
  const humanoid = createRigPlayer(SIDE_WITH_HAT);
  humanoid.setWeapon('iron_sword');
  humanoid.setHat('cozy_hat');
  assert.equal(humanoid.getSlots().hand_R, 'iron_sword');
  assert.equal(humanoid.getSlots().headgear, 'cozy_hat');

  const quad = makeBundle(undefined, true, true);
  quad.profile = 'quad_pet_64';
  quad.weapons = {
    spirit_bell: { ...SIDE_WITH_HAT.weapons.iron_sword!, id: 'spirit_bell', label: 'Spirit Bell', socket: 'weapon_float' },
  };
  quad.hats = { ribbon: { ...COZY.hats.cozy_hat!, id: 'ribbon', label: 'Ribbon', socket: 'head_top' } };
  quad.slotSchema = {
    sockets: ['weapon_float', 'back', 'head_top'],
    equipmentSlots: [
      { id: 'weapon_float', label: 'Float Weapon', socket: 'weapon_float', kind: 'weapon', acceptsGrip: ['float'], defaultLayer: 'back' },
      { id: 'back', label: 'Back', socket: 'back', kind: 'back', defaultLayer: 'back' },
      { id: 'headgear', label: 'Headgear', socket: 'head_top', kind: 'hat', defaultLayer: 'front' },
    ],
    primaryWeaponSlot: 'weapon_float',
    supportsSwappableHead: false,
  };
  const quadruped = createRigPlayer(quad);
  assert.deepEqual(quadruped.getSlots(), { weapon_float: null, back: null, headgear: null });
  quadruped.setWeapon('spirit_bell');
  quadruped.setHat('ribbon');
  assert.equal(quadruped.getSlots().weapon_float, 'spirit_bell');
  assert.equal(quadruped.getSlots().headgear, 'ribbon');
  assert.throws(() => quadruped.setMainHand('spirit_bell'), /unsupported equipment slot "hand_R"/);
  assert.throws(() => quadruped.setOffHand('spirit_bell'), /unsupported equipment slot "hand_L"/);
});

test('legacy setWeapon carry fallback is disabled once weapon_float is occupied', () => {
  const legacy = createRigPlayer(SIDE_WITH_HAT);
  legacy.setOutfit(null);
  legacy.play('idle');
  legacy.setFloatWeapon('crystal_staff');
  legacy.setWeapon('iron_sword');
  const mixed = legacy.renderFrame();

  const explicit = createRigPlayer(SIDE_WITH_HAT);
  explicit.setOutfit(null);
  explicit.play('idle');
  explicit.setMainHand('iron_sword');
  explicit.setFloatWeapon('crystal_staff');
  assertSameFrame(mixed, explicit.renderFrame(), 'occupied float keeps legacy weapon in hand_R');

  const legacyOnly = createRigPlayer(SIDE_WITH_HAT);
  legacyOnly.setOutfit(null);
  legacyOnly.play('idle');
  legacyOnly.setWeapon('iron_sword');
  assert.notDeepEqual(mixed.rgba, legacyOnly.renderFrame().rgba, 'legacy float carry differs from the hand_R render');
});

test('explicit setMainHand clears legacy carry even when the item id equals the legacy weapon', () => {
  const explicit = createRigPlayer(SIDE_WITH_HAT);
  explicit.setOutfit(null);
  explicit.play('idle');
  explicit.setMainHand('iron_sword');

  const sameItem = createRigPlayer(SIDE_WITH_HAT);
  sameItem.setOutfit(null);
  sameItem.play('idle');
  sameItem.setWeapon('iron_sword');
  sameItem.setMainHand('iron_sword');
  assertSameFrame(sameItem.renderFrame(), explicit.renderFrame(), 'setMainHand after setWeapon clears legacy carry on the same item id');

  const legacy = createRigPlayer(SIDE_WITH_HAT);
  legacy.setOutfit(null);
  legacy.play('idle');
  legacy.setWeapon('iron_sword');
  assert.notDeepEqual(legacy.renderFrame().rgba, explicit.renderFrame().rgba, 'setWeapon alone retains legacy float carry');
});

test('legacy setWeapon carry renders the same frame regardless of setOffHand order', () => {
  const bundle = structuredClone(SIDE_WITH_HAT);
  bundle.weapons.shield = {
    ...SIDE_WITH_HAT.weapons.iron_sword!, id: 'shield', label: 'Shield', socket: 'hand_L', grip: 'offhand',
    targetSize: [9, 10], anchor: { x: 4.5, y: 5 }, offset: { x: 0, y: 0 },
  };
  const weaponFirst = createRigPlayer(bundle);
  weaponFirst.setOutfit(null);
  weaponFirst.play('idle');
  weaponFirst.setWeapon('iron_sword');
  weaponFirst.setOffHand('shield');

  const offHandFirst = createRigPlayer(bundle);
  offHandFirst.setOutfit(null);
  offHandFirst.play('idle');
  offHandFirst.setOffHand('shield');
  offHandFirst.setWeapon('iron_sword');

  assert.deepEqual(weaponFirst.getSlots(), offHandFirst.getSlots());
  assertSameFrame(weaponFirst.renderFrame(), offHandFirst.renderFrame());
});

test('runtime slot override validation accepts hand_R, hand_L, and back and rejects unknown keys', () => {
  const valid = structuredClone(SIDE);
  valid.slotOverrides = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: {
      hand_R: { all: { rotationDeg: 4 } },
      hand_L: { all: { offset: { x: 1 } } },
      back: { all: { scale: 1.2 } },
    },
  };
  const player = createRigPlayer(valid);
  player.setOutfit(null);
  assert.equal(player.renderFrame().width, SIDE.cell);

  const invalid = structuredClone(SIDE);
  invalid.slotOverrides = JSON.parse('{"schemaVersion":"pxs-slot-overrides/1","slots":{"tail":{"all":{"offset":{"x":1}}}}}') as RigCharacterBundle['slotOverrides'];
  assert.throws(() => createRigPlayer(invalid), (error: unknown) => {
    return error instanceof Error && 'code' in error && error.code === 'SLOTS_INVALID';
  });
});
