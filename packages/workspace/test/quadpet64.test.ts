import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  createRigPlayer,
  decodeRigIndices,
  mirrorRgbaX,
  type RigCharacterBundle,
  type SerializedAction,
  type SerializedActionDirection,
  type SerializedGear,
  type SerializedIndexedLayer,
} from '../../runtime/src/index.ts';
import { extractNb3 } from '../src/extract.ts';
import { QUAD_PET_64_PROFILE } from '../src/rig-profile.ts';

const RIG_URL = new URL('../rigs/quad_pet_64_shiba/rig.json', import.meta.url);
const VIEWER_URL = new URL('../../viewer/assets/quadpet64-shiba-data.json', import.meta.url);

const CANONICAL = ['S', 'SE', 'E', 'NE', 'N'] as const;
const ALL_DIRECTIONS = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'] as const;
const MIRRORS = [['SW', 'SE'], ['W', 'E'], ['NW', 'NE']] as const;
const LUT_KEYS = ['ember', 'forest', 'frost', 'original'];
const QUAD_HEAD_BOX = { x0: 0.25, y0: 0.08, x1: 0.75, y1: 0.45 } as const;
const QUAD_SOCKETS = ['head_top', 'back', 'weapon_float'] as const;
const QUAD_EQUIPMENT_SLOTS = ['weapon_float', 'back', 'headgear'] as const;
const SE_E_Z_ORDER = ['base_body', 'back', 'outfit', 'hair_back', 'hair_top', 'front', 'outline'] as const;
const NE_N_Z_ORDER = ['base_body', 'outfit', 'hair_back', 'hair_top', 'back', 'front', 'outline'] as const;
const SNOUT_PALETTE_INDEX = 9;
const SPIRIT_BELL_BASE: Readonly<Record<'S' | 'SE' | 'E' | 'NE' | 'N', { x: number; y: number }>> = {
  S: { x: 14, y: 18 },
  SE: { x: 9, y: 14 },
  E: { x: 11, y: 10 },
  NE: { x: 10, y: 14 },
  N: { x: 14, y: 16 },
};
const SPIRIT_BELL_BOB = [1, -1, 1, -1, 1, -1, 1, -1] as const;

type WalkAction = Extract<SerializedAction, { directions: Record<string, SerializedActionDirection> }>;
interface TelemetryFrame {
  frame: number;
  w: number;
  h: number;
  clip?: boolean;
}

async function loadBundle(): Promise<RigCharacterBundle> {
  return JSON.parse(await readFile(RIG_URL, 'utf8')) as RigCharacterBundle;
}

function walkAction(bundle: RigCharacterBundle): WalkAction {
  const action = bundle.actions.walk as WalkAction | undefined;
  assert.ok(action, 'actions.walk must exist');
  assert.ok(action.directions, 'walk must expose canonical directions');
  return action;
}

function assertFourLuts(luts: object): void {
  assert.deepEqual(Object.keys(luts).sort(), LUT_KEYS);
}

function renderGearFrames(
  bundle: RigCharacterBundle,
  direction: string,
  state: { hat: string | null; back: string | null; bell: string | null },
): Uint8Array[] {
  const player = createRigPlayer(bundle);
  player.setOutfit('adventure_bandana');
  player.setHat(state.hat);
  player.setBack(state.back);
  player.setWeapon(state.bell);
  player.setDirection(direction);
  const frames: Uint8Array[] = [];
  for (let frame = 0; frame < 8; frame += 1) {
    frames.push(player.renderFrame().rgba);
    player.step(115);
  }
  return frames;
}

function assertEmptyHairLayer(layer: SerializedIndexedLayer, message: string): void {
  assert.equal(layer.width, 64, `${message} width`);
  assert.equal(layer.height, 64, `${message} height`);
  assert.equal(layer.codec, 'rle-b64/1', `${message} codec`);
  const indices = decodeRigIndices(layer, layer.width * layer.height);
  assert.equal(indices.findIndex((value) => value !== layer.transparentIndex), -1, message);
}

function pairedEyeComponents(frame: Uint8Array, cell: number): number {
  const head = {
    x0: Math.max(0, Math.floor(QUAD_HEAD_BOX.x0 * cell)),
    y0: Math.max(0, Math.floor(QUAD_HEAD_BOX.y0 * cell)),
    x1: Math.min(cell - 1, Math.ceil(QUAD_HEAD_BOX.x1 * cell) - 1),
    y1: Math.min(cell - 1, Math.ceil(QUAD_HEAD_BOX.y1 * cell) - 1),
  };
  const faceY0 = Math.max(head.y0, Math.floor((head.y0 + head.y1) / 2));
  const faceY1 = Math.min(head.y1, cell - 1);
  const lum = (x: number, y: number): number => {
    const p = (y * cell + x) * 4;
    return frame[p]! * 0.299 + frame[p + 1]! * 0.587 + frame[p + 2]! * 0.114;
  };
  const opaque = (x: number, y: number): boolean => {
    if (x < 0 || x >= cell || y < 0 || y >= cell) return false;
    return frame[(y * cell + x) * 4 + 3]! >= 128;
  };
  const lums: number[] = [];
  for (let y = faceY0; y <= faceY1; y += 1) {
    for (let x = head.x0; x <= head.x1; x += 1) if (opaque(x, y)) lums.push(lum(x, y));
  }
  if (lums.length === 0) return 0;
  lums.sort((a, b) => a - b);
  const median = lums[lums.length >> 1]!;
  const dark = new Set<number>();
  for (let y = faceY0; y <= faceY1; y += 1) {
    for (let x = head.x0; x <= head.x1; x += 1) {
      if (!opaque(x, y) || !opaque(x - 1, y) || !opaque(x + 1, y) || !opaque(x, y - 1) || !opaque(x, y + 1)) continue;
      const p = (y * cell + x) * 4;
      const r = frame[p]!, g = frame[p + 1]!, b = frame[p + 2]!;
      const l = lum(x, y);
      if (l >= median - 45 || l > 90) continue;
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
      const x = id % cell;
      const y = (id - x) / cell;
      area += 1;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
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
  return paired.size;
}

test('shipped quad_pet_64_shiba rig is compact and carries the required identity', async () => {
  const rigText = await readFile(RIG_URL, 'utf8');
  assert.equal(rigText, JSON.stringify(JSON.parse(rigText)), 'rig JSON must be compact');
  assert.equal(Buffer.compare(Buffer.from(rigText), await readFile(VIEWER_URL)), 0, 'Viewer quad_pet_64_shiba data is byte-identical to rig.json');
  const bundle = JSON.parse(rigText) as RigCharacterBundle;
  assert.equal(bundle.schemaVersion, 'pxs-rig-character/1');
  assert.equal(bundle.id, 'quad_pet_64_shiba');
  assert.equal(bundle.profile, 'quad_pet_64');
  assert.equal(bundle.cell, 64);
  assert.deepEqual(bundle.viewport, { width: 64, height: 72, baseOffsetY: 6 });
  assert.deepEqual(bundle.slotSchema, {
    sockets: [...QUAD_SOCKETS],
    equipmentSlots: [
      { id: 'weapon_float', label: 'Float Weapon', socket: 'weapon_float', kind: 'weapon', acceptsGrip: ['float'], defaultLayer: 'back' },
      { id: 'back', label: 'Back', socket: 'back', kind: 'back', defaultLayer: 'back' },
      { id: 'headgear', label: 'Headgear', socket: 'head_top', kind: 'hat', defaultLayer: 'front' },
    ],
    primaryWeaponSlot: 'weapon_float',
    supportsSwappableHead: false,
  });
  assert.deepEqual(bundle.slotSchema?.equipmentSlots.map((slot) => slot.id), [...QUAD_EQUIPMENT_SLOTS]);
  assert.equal(Object.hasOwn(bundle, 'slotOverrides'), false, 'no legacy mini_pack carryMode workaround');
});

test('quad_pet_64_shiba walk uses 115ms frames, five canonical directions, rle-b64/1 strips, and four LUTs', async () => {
  const bundle = await loadBundle();
  const action = walkAction(bundle);
  assert.equal(action.frameDurationMs, 115);
  assert.equal(action.loop, true);
  assert.deepEqual(Object.keys(action.directions).sort(), ['E', 'N', 'NE', 'S', 'SE']);
  for (const direction of CANONICAL) {
    const view = action.directions[direction]!;
    assert.deepEqual([view.strip.width, view.strip.height], [512, 64], `${direction} strip dimensions`);
    assert.equal(view.strip.codec, 'rle-b64/1', `${direction} strip codec`);
    assertFourLuts(view.strip.luts);
  }
});

test('quad_pet_64_shiba emits empty hair, opt-in adventure_bandana, and eight socket frames per direction', async () => {
  const bundle = await loadBundle();
  const action = walkAction(bundle);
  assert.ok(bundle.outfits?.adventure_bandana, 'adventure_bandana outfit catalog entry');
  assert.equal(Object.hasOwn(bundle, 'defaultOutfit'), false, 'adventure_bandana is opt-in; defaultOutfit must be absent');
  for (const direction of CANONICAL) {
    const view = action.directions[direction]!;
    const hair = view.hairLayers;
    assert.ok(hair, `${direction} hair layers`);
    assert.equal(hair.frames.length, 8, `${direction} hair frames`);
    for (const frame of hair.frames) {
      assertEmptyHairLayer(frame.hair_bangs, `${direction} frame ${frame.frame} hair_bangs transparent`);
      assertEmptyHairLayer(frame.hair_back, `${direction} frame ${frame.frame} hair_back transparent`);
      assertEmptyHairLayer(frame.hair_top, `${direction} frame ${frame.frame} hair_top transparent`);
    }

    const bandana = view.outfits?.adventure_bandana;
    assert.ok(bandana, `${direction} adventure_bandana layer set`);
    assertFourLuts(bandana.luts);
    assert.equal(bandana.frames.length, 8, `${direction} bandana frames`);
    for (let frameIndex = 0; frameIndex < bandana.frames.length; frameIndex += 1) {
      const frame: SerializedIndexedLayer = bandana.frames[frameIndex]!;
      assert.equal(frame.codec, 'rle-b64/1', `${direction} bandana frame ${frameIndex} codec`);
      const indices = decodeRigIndices(frame, frame.width * frame.height);
      let opaque = 0;
      let topRowsOpaque = 0;
      for (let y = 0; y < frame.height; y += 1) {
        for (let x = 0; x < frame.width; x += 1) {
          if (indices[y * frame.width + x] === frame.transparentIndex) continue;
          opaque += 1;
          if (y < 8) topRowsOpaque += 1;
        }
      }
      assert.ok(opaque > 0, `${direction} bandana frame ${frameIndex} must not be empty`);
      assert.equal(topRowsOpaque, 0, `${direction} bandana frame ${frameIndex} top rows must be transparent`);
    }

    assert.equal(view.sockets.length, 8, `${direction} socket frames`);
    for (const frame of view.sockets) {
      assert.deepEqual(Object.keys(frame.sockets).sort(), [...QUAD_SOCKETS].sort(), `${direction} frame ${frame.frame} sockets`);
      assert.equal(Object.hasOwn(frame.sockets, 'hand_R'), false, `${direction} frame ${frame.frame} zero hand_R`);
      assert.equal(Object.hasOwn(frame.sockets, 'hand_L'), false, `${direction} frame ${frame.frame} zero hand_L`);
      const headTop = frame.sockets.head_top;
      const back = frame.sockets.back;
      const float = frame.sockets.weapon_float;
      assert.ok(headTop, `${direction} frame ${frame.frame} head_top socket`);
      assert.ok(back, `${direction} frame ${frame.frame} back socket`);
      assert.ok(float, `${direction} frame ${frame.frame} weapon_float socket`);
      assert.ok(Number.isFinite(headTop.x) && Number.isFinite(headTop.y), `${direction} frame ${frame.frame} head_top finite`);
      assert.ok(Number.isFinite(back.x) && Number.isFinite(back.y), `${direction} frame ${frame.frame} back finite`);
      assert.ok(Number.isFinite(float.x) && Number.isFinite(float.y), `${direction} frame ${frame.frame} weapon_float finite`);
    }
    if (direction === 'SE' || direction === 'E') {
      assert.deepEqual(view.zOrder, [...SE_E_Z_ORDER], `${direction} z-order`);
    } else if (direction === 'NE' || direction === 'N') {
      assert.deepEqual(view.zOrder, [...NE_N_Z_ORDER], `${direction} z-order`);
    }
  }
});

test('quad_pet_64_shiba preserves tiny_crown and mini_pack gear and adds float-only spirit_bell', async () => {
  const bundle = await loadBundle();
  const crown: SerializedGear | undefined = bundle.hats?.tiny_crown;
  assert.ok(crown, 'hats.tiny_crown must exist');
  assert.equal(crown.kind, 'hat');
  assert.equal(crown.mount, 'headwear');
  assert.equal(crown.socket, 'head_top');
  assert.equal(crown.rotateWithSocket, false);
  assert.deepEqual(crown.targetSize, [11, 7]);
  assert.deepEqual(crown.nativeSize, [11, 7]);
  assert.equal(crown.sprite.codec, 'rle-b64/1');
  assertFourLuts(crown.sprite.luts);

  const pack: SerializedGear | undefined = bundle.weapons?.mini_pack;
  assert.ok(pack, 'weapons.mini_pack must exist');
  assert.equal(pack.kind, 'weapon');
  assert.equal(pack.mount, 'back');
  assert.equal(pack.socket, 'back');
  assert.deepEqual(pack.compatibleSlots, ['back']);
  assert.deepEqual(pack.targetSize, [8, 8]);
  assert.deepEqual(pack.nativeSize, [8, 8]);
  assert.equal(pack.sprite.codec, 'rle-b64/1');
  assertFourLuts(pack.sprite.luts);
  assert.equal(Object.hasOwn(bundle, 'slotOverrides'), false, 'direct back-socket rendering removes the carryMode override');

  const bell: SerializedGear | undefined = bundle.weapons?.spirit_bell;
  assert.ok(bell, 'weapons.spirit_bell must exist');
  assert.equal(bell.label, 'Spirit Bell');
  assert.equal(bell.kind, 'weapon');
  assert.equal(bell.grip, 'float');
  assert.deepEqual(bell.compatibleSlots, ['weapon_float']);
  assert.equal((bell as SerializedGear & { weaponClass?: string }).weaponClass, 'any');
  assert.equal(bell.mount, 'weapon_float');
  assert.equal(bell.socket, 'weapon_float');
  assert.equal(bell.rotateWithSocket, false);
  assert.deepEqual(bell.targetSize, [12, 14]);
  assert.equal(bell.sprite.codec, 'rle-b64/1');
  assertFourLuts(bell.sprite.luts);

  const hashSprite = (sprite: SerializedGear['sprite']): string => {
    const indices = decodeRigIndices(sprite, sprite.width * sprite.height);
    return createHash('sha256')
      .update(JSON.stringify({
        width: sprite.width,
        height: sprite.height,
        transparentIndex: sprite.transparentIndex,
        indices: [...indices],
        palette: sprite.palette,
        groups: sprite.groups,
        luts: sprite.luts,
      }))
      .digest('hex');
  };
  assert.equal(hashSprite(crown.sprite), '36c055bfe3dc34114e244ba24422b91c7394f19ab4f405f8cbe05d58639c0da3', 'tiny_crown Wave 9 sprite bytes');
  assert.equal(hashSprite(pack.sprite), '99a60490b1a3f0d0286ac96a5b2df43f0b6aff8cecccbad9d5fb0c3fde8ae086', 'mini_pack Wave 9 sprite bytes');
});

test('quad_pet_64_shiba legacy setWeapon routes spirit_bell to weapon_float, setBack keeps mini_pack on back, and rejects incompatible mini_pack', async () => {
  const bundle = await loadBundle();
  const cell = bundle.cell;
  const legacy = createRigPlayer(bundle);
  legacy.setOutfit('adventure_bandana');
  legacy.setDirection('N');
  assert.throws(() => legacy.setWeapon('mini_pack'), /not compatible with slot "weapon_float"/);
  assert.throws(() => legacy.setFloatWeapon('mini_pack'), /not compatible with slot "weapon_float"/);
  assert.deepEqual(legacy.getSlots(), { weapon_float: null, back: null, headgear: null });
  legacy.setWeapon('spirit_bell');
  assert.deepEqual(legacy.getSlots(), { weapon_float: 'spirit_bell', back: null, headgear: null });

  const floatRoute = createRigPlayer(bundle);
  floatRoute.setOutfit('adventure_bandana');
  floatRoute.setDirection('N');
  floatRoute.setFloatWeapon('spirit_bell');

  const backRoute = createRigPlayer(bundle);
  backRoute.setOutfit('adventure_bandana');
  backRoute.setDirection('N');
  backRoute.setBack('mini_pack');
  assert.deepEqual(backRoute.getSlots(), { weapon_float: null, back: 'mini_pack', headgear: null });

  for (let frame = 0; frame < 8; frame += 1) {
    const legacyFrame = legacy.renderFrame();
    const floatFrame = floatRoute.renderFrame();
    const backFrame = backRoute.renderFrame();
    assert.equal(legacyFrame.width, cell);
    assert.deepEqual([...legacyFrame.rgba], [...floatFrame.rgba], `frame ${frame} setWeapon matches setFloatWeapon`);
    assert.notDeepEqual([...legacyFrame.rgba], [...backFrame.rgba], `frame ${frame} setWeapon differs from setBack`);
    legacy.step(115);
    floatRoute.step(115);
    backRoute.step(115);
  }
});

test('quad_pet_64_shiba preserves Wave 9 crown/pack socket calibration in every direction', async () => {
  const bundle = await loadBundle();
  const action = walkAction(bundle);
  const expected = {
    S: '937ec5833962187b7d521c5f60667e82fb4c8b20eb8365a9e5ffb108176cfeff',
    SE: '6cd597f903bfa45d024fb0b31277744152ba8b29693153f7d148422036009868',
    E: '44440af1349d12a75c1add84aa4c06807cc98e32cba2ce76aaeda2cd78ea1573',
    NE: '2825c3c154ac0282d38278134ef28c4ef089d03418df856135db6a0d7ab019a3',
    N: '729dc4911847ef9967de725acc280b1fa3625da78754b6de61bc8da1c7cd4e9a',
  } as const;
  for (const direction of CANONICAL) {
    const view = action.directions[direction]!;
    const digest = createHash('sha256')
      .update(JSON.stringify(view.sockets.map((frame) => ({
        frame: frame.frame,
        head_top: frame.sockets.head_top,
        back: frame.sockets.back,
      }))))
      .digest('hex');
    assert.equal(digest, expected[direction], `${direction} calibrated head_top/back sockets`);
  }
});

test('quad_pet_64_shiba weapon_float hovers with per-frame bob and clears body, crown, pack, and canvas edges', async () => {
  const bundle = await loadBundle();
  const action = walkAction(bundle);
  const cell = bundle.cell;
  const bell = bundle.weapons.spirit_bell;
  assert.ok(bell, 'weapons.spirit_bell must exist');
  assert.deepEqual(bell.targetSize, [12, 14]);
  assert.deepEqual(bell.anchor, { x: 6, y: 7 });

  for (const direction of CANONICAL) {
    const expectedBase = SPIRIT_BELL_BASE[direction];
    const view = action.directions[direction]!;
    for (let frame = 0; frame < 8; frame += 1) {
      const pose = view.sockets[frame]!.sockets.weapon_float!;
      assert.equal(pose.x, expectedBase.x, `${direction} frame ${frame} weapon_float.x`);
      assert.equal(pose.y, expectedBase.y + SPIRIT_BELL_BOB[frame]!, `${direction} frame ${frame} weapon_float.y`);
      assert.equal(pose.layer, 'back', `${direction} frame ${frame} weapon_float layer`);
      const bellBottom = pose.y - bell.anchor.y + bell.targetSize[1] - 1;
      assert.ok(bellBottom <= QUAD_PET_64_PROFILE.footY, `${direction} frame ${frame} bell bottom ${bellBottom} <= footY ${QUAD_PET_64_PROFILE.footY}`);
    }
  }

  for (const direction of ALL_DIRECTIONS) {
    const render = (weapon: string | null, outfit: string | null): Uint8Array[] => {
      const player = createRigPlayer(bundle);
      player.setOutfit(outfit);
      player.setHat(null);
      player.setBack(null);
      player.setWeapon(weapon);
      player.setDirection(direction);
      const frames: Uint8Array[] = [];
      for (let frame = 0; frame < 8; frame += 1) {
        frames.push(player.renderFrame().rgba);
        player.step(115);
      }
      return frames;
    };
    const bodyFrames = render(null, 'adventure_bandana');
    const bellFrames = render('spirit_bell', 'adventure_bandana');
    const crownFrames = renderGearFrames(bundle, direction, { hat: 'tiny_crown', back: null, bell: null });
    const packFrames = renderGearFrames(bundle, direction, { hat: null, back: 'mini_pack', bell: null });
    for (let frame = 0; frame < 8; frame += 1) {
      const body = bodyFrames[frame]!;
      const withBell = bellFrames[frame]!;
      const crown = crownFrames[frame]!;
      const pack = packFrames[frame]!;
      let bodyPixels = 0;
      let bellPixels = 0;
      for (let y = 0; y < cell; y += 1) {
        for (let x = 0; x < cell; x += 1) {
          const p = (y * cell + x) * 4;
          const bodyOpaque = body[p + 3]! >= 128;
          if (bodyOpaque) bodyPixels += 1;
          const changed = (a: Uint8Array): boolean =>
            a[p] !== body[p] || a[p + 1] !== body[p + 1] || a[p + 2] !== body[p + 2] || a[p + 3] !== body[p + 3];
          if (!changed(withBell)) continue;
          bellPixels += 1;
          assert.equal(bodyOpaque, false, `${direction} frame ${frame} bell overlaps body at ${x},${y}`);
          assert.equal(changed(crown), false, `${direction} frame ${frame} bell overlaps tiny_crown at ${x},${y}`);
          assert.equal(changed(pack), false, `${direction} frame ${frame} bell overlaps mini_pack at ${x},${y}`);
          assert.ok(x > 0 && x < cell - 1 && y > 0 && y < cell - 1, `${direction} frame ${frame} bell touches canvas edge at ${x},${y}`);
        }
      }
      assert.ok(bodyPixels > 0, `${direction} frame ${frame} body non-empty`);
      assert.ok(bellPixels > 0, `${direction} frame ${frame} bell renders`);
    }
  }
});

test('quad_pet_64_shiba compiled extraction telemetry reports low leak, zero clips, and no empty frames', async () => {
  const bundle = await loadBundle();
  for (const direction of CANONICAL) {
    const telemetry = bundle.telemetry?.extraction?.[`walk:${direction}`];
    assert.ok(telemetry, `walk:${direction} extraction telemetry`);
    assert.ok(telemetry.leak_pct < 0.5, `walk:${direction} leak_pct=${telemetry.leak_pct}`);
    const frames = telemetry.frames as readonly TelemetryFrame[];
    assert.equal(frames.length, 8, `walk:${direction} telemetry frames`);
    for (const frame of frames) {
      assert.notEqual(frame.clip, true, `walk:${direction} frame ${frame.frame} must not clip`);
      assert.ok(frame.w > 0 && frame.h > 0, `walk:${direction} frame ${frame.frame} must not be empty`);
    }
  }
  const bellTelemetry = bundle.telemetry?.gear?.spirit_bell;
  assert.ok(bellTelemetry, 'spirit_bell gear telemetry');
  assert.deepEqual(bellTelemetry.targetSize, [12, 14]);
  assert.ok(bellTelemetry.leak_pct < 0.5, `spirit_bell leak_pct=${bellTelemetry.leak_pct}`);
});

test('quad_pet_64_shiba renders exact SW/W/NW mirrors in adventure_bandana and zero paired eyes on NE/N base frames', async () => {
  const bundle = await loadBundle();
  const cell = bundle.cell;
  const renderDirection = (direction: string, outfitId: string | null): Uint8Array[] => {
    const player = createRigPlayer(bundle);
    player.setOutfit(outfitId);
    player.setDirection(direction);
    const frames: Uint8Array[] = [];
    for (let frame = 0; frame < 8; frame += 1) {
      frames.push(player.renderFrame().rgba);
      player.step(115);
    }
    return frames;
  };

  const rendered = new Map<string, Uint8Array[]>();
  for (const direction of ALL_DIRECTIONS) rendered.set(direction, renderDirection(direction, 'adventure_bandana'));
  for (const [target, source] of MIRRORS) {
    const sourceFrames = rendered.get(source)!;
    const targetFrames = rendered.get(target)!;
    for (let frame = 0; frame < 8; frame += 1) {
      const mirrored = mirrorRgbaX({ width: cell, height: cell, rgba: sourceFrames[frame]! }).rgba;
      assert.deepEqual(
        [...targetFrames[frame]!],
        [...mirrored],
        `${target} must exactly mirror ${source} frame ${frame}`,
      );
    }
  }

  const gearAll = { hat: 'tiny_crown', back: 'mini_pack', bell: 'spirit_bell' };
  const gearRendered = new Map<string, Uint8Array[]>();
  for (const direction of ALL_DIRECTIONS) gearRendered.set(direction, renderGearFrames(bundle, direction, gearAll));
  for (const [target, source] of MIRRORS) {
    const sourceFrames = gearRendered.get(source)!;
    const targetFrames = gearRendered.get(target)!;
    for (let frame = 0; frame < 8; frame += 1) {
      const mirrored = mirrorRgbaX({ width: cell, height: cell, rgba: sourceFrames[frame]! }).rgba;
      assert.deepEqual(
        [...targetFrames[frame]!],
        [...mirrored],
        `${target} must exactly mirror ${source} frame ${frame} with all three slots`,
      );
    }
  }

  const baseBandana = new Map<string, Uint8Array[]>();
  for (const direction of ALL_DIRECTIONS) {
    const player = createRigPlayer(bundle);
    player.setOutfit('adventure_bandana');
    player.setDirection(direction);
    const frames: Uint8Array[] = [];
    for (let frame = 0; frame < 8; frame += 1) {
      frames.push(player.renderFrame().rgba);
      player.step(115);
    }
    baseBandana.set(direction, frames);
  }
  const diffCount = (a: Uint8Array, b: Uint8Array): number => {
    let count = 0;
    for (let index = 0; index < a.length; index += 4) {
      if (a[index] !== b[index] || a[index + 1] !== b[index + 1] || a[index + 2] !== b[index + 2] || a[index + 3] !== b[index + 3]) count += 1;
    }
    return count;
  };
  for (const direction of ALL_DIRECTIONS) {
    for (let frame = 0; frame < 8; frame += 1) {
      assert.ok(
        diffCount(baseBandana.get(direction)![frame]!, gearRendered.get(direction)![frame]!) > 0,
        `${direction} frame ${frame} renders three-slot gear`,
      );
    }
    const crownOnly = renderGearFrames(bundle, direction, { hat: 'tiny_crown', back: null, bell: null });
    const packOnly = renderGearFrames(bundle, direction, { hat: null, back: 'mini_pack', bell: null });
    const bellOnly = renderGearFrames(bundle, direction, { hat: null, back: null, bell: 'spirit_bell' });
    for (let frame = 0; frame < 8; frame += 1) {
      const base = baseBandana.get(direction)![frame]!;
      const packDiff = diffCount(base, packOnly[frame]!);
      const crownDiff = diffCount(base, crownOnly[frame]!);
      const bellDiff = diffCount(base, bellOnly[frame]!);
      assert.ok(crownDiff > 0, `${direction} frame ${frame} tiny_crown contributes pixels`);
      assert.ok(bellDiff > 0, `${direction} frame ${frame} spirit_bell contributes pixels`);
      if (direction === 'S') {
        assert.equal(packDiff, 0, `${direction} frame ${frame} front view occludes mini_pack behind the body`);
      } else {
        assert.ok(packDiff > 0, `${direction} frame ${frame} mini_pack contributes pixels`);
      }
      const both = renderGearFrames(bundle, direction, { hat: 'tiny_crown', back: 'mini_pack', bell: null })[frame]!;
      const bothBell = gearRendered.get(direction)![frame]!;
      assert.equal(
        diffCount(both, bothBell),
        bellDiff,
        `${direction} frame ${frame} spirit_bell renders without clipping crown or pack`,
      );
    }
  }

  const frontStrip = walkAction(bundle).directions.S!.strip;
  assert.notEqual(frontStrip.groups[SNOUT_PALETTE_INDEX], 'outline', 'snout palette index must exclude the shared outline group');
  const faceRgb = frontStrip.palette[SNOUT_PALETTE_INDEX]!;
  assert.deepEqual(faceRgb, [223, 132, 122], 'front-view snout/nose palette color');

  for (const direction of ['NE', 'N'] as const) {
    const baseFrames = renderDirection(direction, null);
    for (let frame = 0; frame < baseFrames.length; frame += 1) {
      assert.equal(
        pairedEyeComponents(baseFrames[frame]!, cell),
        0,
        `${direction} base frame ${frame} must have zero paired-eye components`,
      );
      const rgba = baseFrames[frame]!;
      const head = {
        x0: Math.max(0, Math.floor(QUAD_HEAD_BOX.x0 * cell)),
        y0: Math.max(0, Math.floor(QUAD_HEAD_BOX.y0 * cell)),
        x1: Math.min(cell - 1, Math.ceil(QUAD_HEAD_BOX.x1 * cell) - 1),
        y1: Math.min(cell - 1, Math.ceil(QUAD_HEAD_BOX.y1 * cell) - 1),
      };
      let facePixels = 0;
      for (let y = head.y0; y <= head.y1; y += 1) {
        for (let x = head.x0; x <= head.x1; x += 1) {
          const p = (y * cell + x) * 4;
          if (rgba[p + 3]! < 128) continue;
          if (rgba[p] === faceRgb[0] && rgba[p + 1] === faceRgb[1] && rgba[p + 2] === faceRgb[2]) facePixels += 1;
        }
      }
      assert.equal(facePixels, 0, `${direction} base frame ${frame} must have zero snout/nose pixels`);
    }
  }
});

test('synthetic 200x150 quad card preserves exact pastel-pink RGBA with transparent #FF00FF background', () => {
  const width = 200;
  const height = 150;
  const magenta = [255, 0, 255, 255] as const;
  const pastelPink = [248, 175, 195, 255] as const;
  const rgba = new Uint8Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) rgba.set(magenta, index * 4);
  for (let frame = 0; frame < 8; frame += 1) {
    const slotX = (frame % 4) * 50;
    const slotY = Math.floor(frame / 4) * 75;
    for (let y = slotY + 30; y < slotY + 34; y += 1) {
      for (let x = slotX + 20; x < slotX + 24; x += 1) {
        rgba.set(pastelPink, (y * width + x) * 4);
      }
    }
  }

  const extracted = extractNb3({ width, height, rgba }, { archetype: 'quad_pet_64', layout: '2x4' });
  const strip = extracted.strip;
  const cell = 64;
  assert.equal(extracted.layout, '2x4-quad-fixed-slot');
  assert.equal(extracted.leak_pct, 0);
  assert.deepEqual([strip.width, strip.height], [512, 64]);

  for (let frame = 0; frame < 8; frame += 1) {
    const pixelAt = (x: number, y: number): readonly number[] => {
      const p = (y * strip.width + frame * cell + x) * 4;
      return [strip.rgba[p]!, strip.rgba[p + 1]!, strip.rgba[p + 2]!, strip.rgba[p + 3]!];
    };
    // Slot-local pink rect (20..23, 30..33) maps to cell (27..30, 19..22); (28, 20) is its flat interior.
    assert.deepEqual(pixelAt(28, 20), pastelPink, `frame ${frame} preserves exact pastel-pink RGBA`);
    // Known #FF00FF background corners of the slot must land transparent.
    assert.equal(pixelAt(7, 0)[3], 0, `frame ${frame} top-left background is transparent`);
    assert.equal(pixelAt(56, 63)[3], 0, `frame ${frame} bottom-right background is transparent`);
    let exactPink = 0;
    for (let y = 0; y < cell; y += 1) {
      for (let x = 0; x < cell; x += 1) {
        const p = (y * strip.width + frame * cell + x) * 4;
        if (strip.rgba[p] === 248 && strip.rgba[p + 1] === 175 && strip.rgba[p + 2] === 195 && strip.rgba[p + 3] === 255) {
          exactPink += 1;
        }
      }
    }
    assert.ok(exactPink > 0, `frame ${frame} keeps exact pastel-pink pixels`);
  }
});
