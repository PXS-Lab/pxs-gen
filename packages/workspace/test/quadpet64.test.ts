import assert from 'node:assert/strict';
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

const RIG_URL = new URL('../rigs/quad_pet_64_shiba/rig.json', import.meta.url);
const VIEWER_URL = new URL('../../viewer/assets/quadpet64-shiba-data.json', import.meta.url);

const CANONICAL = ['S', 'SE', 'E', 'NE', 'N'] as const;
const ALL_DIRECTIONS = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'] as const;
const MIRRORS = [['SW', 'SE'], ['W', 'E'], ['NW', 'NE']] as const;
const LUT_KEYS = ['ember', 'forest', 'frost', 'original'];
const QUAD_HEAD_BOX = { x0: 0.25, y0: 0.08, x1: 0.75, y1: 0.45 } as const;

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

test('shipped quad_pet_64_shiba rig and Viewer data are compact, byte-identical, and carry the required identity', async () => {
  const [rigText, viewerBytes] = await Promise.all([
    readFile(RIG_URL, 'utf8'),
    readFile(VIEWER_URL),
  ]);
  assert.equal(rigText, JSON.stringify(JSON.parse(rigText)), 'rig JSON must be compact');
  assert.equal(Buffer.compare(Buffer.from(rigText), viewerBytes), 0, 'Viewer data must be byte-identical to rig.json');
  const bundle = JSON.parse(rigText) as RigCharacterBundle;
  assert.equal(bundle.schemaVersion, 'pxs-rig-character/1');
  assert.equal(bundle.id, 'quad_pet_64_shiba');
  assert.equal(bundle.profile, 'quad_pet_64');
  assert.equal(bundle.cell, 64);
  assert.deepEqual(bundle.viewport, { width: 64, height: 72, baseOffsetY: 6 });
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
      const headTop = frame.sockets.head_top;
      const back = frame.sockets.back;
      assert.ok(headTop, `${direction} frame ${frame.frame} head_top socket`);
      assert.ok(back, `${direction} frame ${frame.frame} back socket`);
      assert.ok(Number.isFinite(headTop.x) && Number.isFinite(headTop.y), `${direction} frame ${frame.frame} head_top finite`);
      assert.ok(Number.isFinite(back.x) && Number.isFinite(back.y), `${direction} frame ${frame.frame} back finite`);
    }
  }
});

test('quad_pet_64_shiba sockets tiny_crown on head_top and back-carries mini_pack', async () => {
  const bundle = await loadBundle();
  const crown: SerializedGear | undefined = bundle.hats?.tiny_crown;
  assert.ok(crown, 'hats.tiny_crown must exist');
  assert.equal(crown.kind, 'hat');
  assert.equal(crown.socket, 'head_top');
  assert.equal(crown.sprite.codec, 'rle-b64/1');
  assertFourLuts(crown.sprite.luts);

  const pack: SerializedGear | undefined = bundle.weapons?.mini_pack;
  assert.ok(pack, 'weapons.mini_pack must exist');
  assert.equal(pack.kind, 'weapon');
  assert.equal(pack.mount, 'back');
  assert.equal(pack.socket, 'back');
  assert.equal(pack.sprite.codec, 'rle-b64/1');
  assertFourLuts(pack.sprite.luts);

  const overrides = bundle.slotOverrides;
  assert.ok(overrides, 'slotOverrides must exist');
  assert.equal(overrides.schemaVersion, 'pxs-slot-overrides/1');
  assert.equal(overrides.items?.mini_pack?.all?.carryMode, 'back');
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

  for (const direction of ['NE', 'N'] as const) {
    const baseFrames = renderDirection(direction, null);
    for (let frame = 0; frame < baseFrames.length; frame += 1) {
      assert.equal(
        pairedEyeComponents(baseFrames[frame]!, cell),
        0,
        `${direction} base frame ${frame} must have zero paired-eye components`,
      );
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
