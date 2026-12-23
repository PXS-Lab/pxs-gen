import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { emitAction, type ActionSpec } from '../src/ik-emitter.ts';
import { decodePng, encodePng } from '../src/png.ts';
import { composeRigFrame } from '../src/rig-compositor.ts';
import { SIDE_CHIBI_64_PROFILE } from '../src/rig-profile.ts';
import {
  compileRigCharacter,
  gearToSprite,
  renderHairLayer,
  renderOutfitLayer,
  renderSerialized,
  type RigCharacterBundle,
  type SerializedActionSingle,
} from '../src/rig-pipeline.ts';
import { resolveGearSlot } from '../src/rig-slots.ts';

const REPO_ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const RIG_PATH = join(REPO_ROOT, 'packages/workspace/rigs/side_chibi_64_mvp/rig.json');
const ACTIONS_DIR = join(REPO_ROOT, 'packages/workspace/actions/side_chibi_64');
type LegacyRigBundle = Omit<RigCharacterBundle, 'actions'> & { actions: Record<string, SerializedActionSingle> };

const loadAction = async (id: string): Promise<ActionSpec> => JSON.parse(
  await readFile(join(ACTIONS_DIR, `${id}.json`), 'utf8'),
) as ActionSpec;

const loadBundle = async (): Promise<LegacyRigBundle> => JSON.parse(
  await readFile(RIG_PATH, 'utf8'),
) as LegacyRigBundle;

test('cast preset and compiled bundle use weapon_float while attack preset keeps hand_R', async () => {
  const cast = await loadAction('cast');
  const attack = await loadAction('attack');
  assert.equal(cast.frameDurationMs, 170);
  assert.equal(cast.loop, false);
  assert.equal(cast.weaponSocket, 'weapon_float');
  assert.equal(cast.preserveAirLift, true);
  assert.equal(attack.weaponSocket, 'hand_R');
  const bundle = await loadBundle();
  assert.equal(bundle.actions.cast!.weaponSocket, 'weapon_float');
  assert.equal(Object.hasOwn(bundle.actions, 'attack'), false, 'attack retired from MVP rig');
});

test('cast weapon_float hovers ahead of head_top on the front layer in all 4 frames', async () => {
  const bundle = await loadBundle();
  const action = bundle.actions.cast!;
  assert.equal(action.sockets.length, 4);
  for (let f = 0; f < 4; f += 1) {
    const sockets = action.sockets[f]!.sockets;
    assert.ok(
      sockets.weapon_float!.x > sockets.head_top!.x,
      `cast frame ${f} weapon_float.x=${sockets.weapon_float!.x} must be ahead of head_top.x=${sockets.head_top!.x}`,
    );
    assert.equal(sockets.weapon_float!.layer, 'front', `cast frame ${f} weapon_float.layer must be front`);
  }
});

test('non-cast weapon_float carry positions stay behind head_top on the back layer', async () => {
  const bundle = await loadBundle();
  for (const id of ['walk', 'idle', 'run', 'jump', 'hit'] as const) {
    const action = bundle.actions[id]!;
    assert.ok(action.sockets.length > 0, `${id} must have socket frames`);
    for (let f = 0; f < action.sockets.length; f += 1) {
      const sockets = action.sockets[f]!.sockets;
      assert.ok(
        sockets.weapon_float!.x < sockets.head_top!.x,
        `${id} frame ${f} weapon_float.x=${sockets.weapon_float!.x} must stay behind head_top.x=${sockets.head_top!.x}`,
      );
      assert.equal(sockets.weapon_float!.layer, 'back', `${id} frame ${f} weapon_float.layer must be back`);
    }
  }
});

test('cast frames 1-2 stay airborne above grounded frames 0 and 3', async () => {
  const bundle = await loadBundle();
  const cell = bundle.cell;
  const action = bundle.actions.cast!;
  const frames = bundle.telemetry.extraction.cast!.frames;
  assert.equal(frames.length, 4);
  const footYs = frames.map((frame) => frame.footY ?? Infinity);
  assert.equal(footYs[0], 59, 'cast frame 0 stays grounded');
  assert.equal(footYs[3], 59, 'cast frame 3 stays grounded');
  for (const airborne of [1, 2]) {
    for (const grounded of [0, 3]) {
      assert.ok(
        footYs[grounded]! - footYs[airborne]! >= 1,
        `cast frame ${airborne} footY=${footYs[airborne]} must be lifted above grounded frame ${grounded} footY=${footYs[grounded]}`,
      );
    }
  }
  const strip = renderSerialized(action.strip, 'original');
  const lowestOpaqueY = (frameIndex: number): number => {
    let lowest = -1;
    for (let y = 0; y < strip.height; y += 1) {
      for (let x = 0; x < cell; x += 1) {
        if (strip.rgba[(y * strip.width + frameIndex * cell + x) * 4 + 3]! < 128) continue;
        if (y > lowest) lowest = y;
      }
    }
    assert.ok(lowest >= 0, `cast frame ${frameIndex} has opaque pixels`);
    return lowest;
  };
  const renderedLowest = [0, 1, 2, 3].map(lowestOpaqueY);
  for (const airborne of [1, 2]) {
    for (const grounded of [0, 3]) {
      assert.ok(
        renderedLowest[airborne]! < renderedLowest[grounded]!,
        `cast frame ${airborne} lowest opaque y=${renderedLowest[airborne]} must be above grounded frame ${grounded} lowest opaque y=${renderedLowest[grounded]}`,
      );
    }
  }
});

test('cast head_top sockets stay locked to the extracted head across all 4 frames', async () => {
  const bundle = await loadBundle();
  const cell = bundle.cell;
  const headBox = SIDE_CHIBI_64_PROFILE.headHairSplit.headBox;
  const x0 = Math.floor(headBox.x0 * cell), x1 = Math.ceil(headBox.x1 * cell) - 1;
  const y0 = Math.floor(headBox.y0 * cell), y1 = Math.ceil(headBox.y1 * cell) - 1;
  const action = bundle.actions.cast!;
  const strip = renderSerialized(action.strip, 'original');
  for (let f = 0; f < 4; f += 1) {
    let minX = cell, maxX = -1, minY = cell;
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (strip.rgba[(y * strip.width + f * cell + x) * 4 + 3]! < 128) continue;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
      }
    }
    const socket = action.sockets[f]!.sockets.head_top!;
    assert.ok(Math.abs(socket.x - Math.round((minX + maxX) / 2)) <= 1, `cast frame ${f} head_top.x drift`);
    assert.ok(Math.abs(socket.y - minY) <= 1, `cast frame ${f} head_top.y drift`);
  }
});

test('shipped cast uses complete 24-color adventurer_tunic with zero hairLayers and retires mage_robe', async () => {
  const bundle = await loadBundle();
  assert.deepEqual(Object.keys(bundle.outfits), ['adventurer_tunic']);
  assert.equal(bundle.outfits.adventurer_tunic!.composition, 'complete');
  const action = bundle.actions.cast!;
  assert.equal(action.hairLayers, undefined, 'MVP cast omits hairLayers');
  assert.deepEqual(Object.keys(action.outfits ?? {}), ['adventurer_tunic']);
  const set = action.outfits!.adventurer_tunic!;
  assert.equal(set.palette.length, 24);
  assert.equal(set.frames.length, 4);
  for (let f = 0; f < 4; f += 1) {
    const layer = renderOutfitLayer(set.frames[f]!, set, 'original');
    let opaquePixels = 0;
    for (let p = 0; p < bundle.cell * bundle.cell; p += 1) {
      if (layer.rgba[p * 4 + 3]! >= 128) opaquePixels += 1;
    }
    assert.ok(opaquePixels > 0, `cast complete adventurer_tunic frame ${f} must contain pixels`);
  }
});

test('synthetic layered cast keeps outfit below tracked neckY and hair inside shifted headBox', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-cast-layered-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const profile = SIDE_CHIBI_64_PROFILE;
  const cast = await loadAction('cast');
  const baseRawPath = join(root, 'cast-base.png');
  const hairRawPath = join(root, 'cast-hair.png');
  const cardPng = emitAction({ action: cast, profile }).card.png;
  await writeFile(baseRawPath, cardPng);
  // Paint distinct brown hair pixels around the crown/bangs on each card slot so hair diffing is non-empty.
  const card = decodePng(cardPng, { maxDimension: 8192 });
  const slotW = Math.floor(card.width / 4);
  for (let i = 0; i < 4; i += 1) {
    let minX = slotW, maxX = -1, minY = card.height;
    for (let y = 0; y < card.height; y += 1) {
      for (let x = 0; x < slotW; x += 1) {
        const k = (y * card.width + i * slotW + x) * 4;
        if (card.rgba[k]! > 200 && card.rgba[k + 2]! > 200 && card.rgba[k + 1]! < 60) continue;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
      }
    }
    if (maxX < minX) continue;
    const cx = Math.floor((minX + maxX) / 2);
    for (let y = Math.max(0, minY - 6); y < Math.min(card.height, minY + 14); y += 1) {
      for (let x = Math.max(0, cx - 28); x < Math.min(slotW, cx + 28); x += 1) {
        const k = (y * card.width + i * slotW + x) * 4;
        card.rgba[k] = 150;
        card.rgba[k + 1] = 88;
        card.rgba[k + 2] = 48;
        card.rgba[k + 3] = 255;
      }
    }
  }
  await writeFile(hairRawPath, encodePng(card.width, card.height, card.rgba));
  const compiled = await compileRigCharacter({
    id: 'synthetic_cast_layered',
    profile,
    actions: [{ id: 'cast', rawPath: hairRawPath, baseRawPath, keyframes: cast, preserveAirLift: true }],
    outfits: [{ id: 'layered_tunic', label: 'Layered Tunic', rawPaths: { cast: baseRawPath } }],
    gear: [],
  }) as LegacyRigBundle;

  const cell = compiled.cell;
  const headBox = profile.headHairSplit.headBox;
  const minX = Math.floor(headBox.x0 * cell);
  const maxX = Math.ceil(headBox.x1 * cell) - 1;
  const refHeadTopY = Math.round(profile.footY - profile.body.headY - profile.body.headRy);
  const action = compiled.actions.cast!;
  const set = action.outfits!.layered_tunic!;
  const hair = action.hairLayers!;
  assert.equal(set.frames.length, 4);
  assert.equal(hair.frames.length, 4);

  for (let f = 0; f < 4; f += 1) {
    const frameHeadDy = Math.round(action.sockets[f]!.sockets.head_top!.y - refHeadTopY);
    const frameNeckCut = Math.min(cell, Math.max(0, Math.ceil(profile.neckY * cell) + frameHeadDy));
    const layer = renderOutfitLayer(set.frames[f]!, set, 'original');
    let outfitOpaque = 0;
    for (let y = 0; y < cell; y += 1) {
      for (let x = 0; x < cell; x += 1) {
        if (layer.rgba[(y * cell + x) * 4 + 3]! < 128) continue;
        outfitOpaque += 1;
        assert.ok(y >= frameNeckCut, `cast layered_tunic f${f} leaks above frameNeckCut=${frameNeckCut} at (${x},${y})`);
      }
    }
    assert.ok(outfitOpaque > 0, `cast layered_tunic f${f} must contain opaque outfit pixels`);
    const minY = Math.floor(headBox.y0 * cell) + frameHeadDy;
    const maxYExclusive = Math.min(
      Math.ceil(headBox.y1 * cell) + frameHeadDy,
      Math.ceil(profile.neckY * cell) + frameHeadDy,
    );
    const frame = hair.frames[f]!;
    let frameHairOpaque = 0;
    for (const layerKey of ['hair_bangs', 'hair_back', 'hair_top'] as const) {
      const hairLayer = renderHairLayer(frame[layerKey], hair, 'original');
      let layerOpaque = 0;
      for (let y = 0; y < cell; y += 1) {
        for (let x = 0; x < cell; x += 1) {
          if (hairLayer.rgba[(y * cell + x) * 4 + 3]! < 128) continue;
          layerOpaque += 1;
          assert.ok(x >= minX && x <= maxX, `cast ${layerKey} f${f} x=${x} outside headBox [${minX},${maxX}]`);
          assert.ok(y >= minY && y < maxYExclusive, `cast ${layerKey} f${f} y=${y} outside [${minY},${maxYExclusive})`);
        }
      }
      frameHairOpaque += layerOpaque;
    }
    assert.ok(frameHairOpaque > 0, `cast hairLayers f${f} must contain opaque hair pixels`);
  }
});

test('cast Frame 3 spirit_grimoire stays opaque-clear of hand sockets and inside the cell', async (t) => {
  const bundle = await loadBundle();
  const action = bundle.actions.cast!;
  const frameIndex = 2;
  const cell = bundle.cell;
  const sockets = action.sockets[frameIndex]!.sockets;
  const grimoire = bundle.weapons.spirit_grimoire!;
  assert.ok(grimoire, 'spirit_grimoire must be shipped');
  assert.equal(Object.hasOwn(bundle.weapons, 'iron_sword'), false, 'iron_sword retired from MVP rig');

  const strip = renderSerialized(action.strip, 'original');
  const base = new Uint8Array(cell * cell * 4);
  for (let y = 0; y < cell; y += 1) {
    const start = (y * strip.width + frameIndex * cell) * 4;
    base.set(strip.rgba.subarray(start, start + cell * 4), y * cell * 4);
  }

  const handMask = new Uint8Array(cell * cell);
  let handMaskPixels = 0;
  for (const hand of ['hand_R', 'hand_L'] as const) {
    const socket = sockets[hand]!;
    const centerX = Math.round(socket.x);
    const centerY = Math.round(socket.y);
    for (let y = centerY - 4; y <= centerY + 4; y += 1) {
      for (let x = centerX - 4; x <= centerX + 4; x += 1) {
        if (x < 0 || x >= cell || y < 0 || y >= cell) continue;
        const pixel = y * cell + x;
        if (base[pixel * 4 + 3]! < 128 || handMask[pixel]) continue;
        handMask[pixel] = 1;
        handMaskPixels += 1;
      }
    }
  }

  const resolved = resolveGearSlot(
    bundle.slotOverrides,
    'weapon_float',
    grimoire,
    sockets.weapon_float!,
    action.id,
    frameIndex,
    grimoire.id,
  );
  const padding = 32;
  const size = cell + padding * 2;
  const weaponOnly = composeRigFrame({
    base: { width: size, height: size, rgba: new Uint8Array(size * size * 4) },
    sockets: {
      weapon_float: { ...sockets.weapon_float!, x: sockets.weapon_float!.x + padding, y: sockets.weapon_float!.y + padding },
    },
    attachments: [{
      gear: { ...gearToSprite(grimoire, 'original'), anchor: { x: resolved.anchorX, y: resolved.anchorY } },
      socket: 'weapon_float',
      layer: resolved.layer,
      offset: { x: resolved.offsetX, y: resolved.offsetY },
      rotationDeg: resolved.rotationDeg,
      scale: resolved.scale,
    }],
  });

  let weaponOpaquePixels = 0;
  let intersectionPixels = 0;
  let outsideCellPixels = 0;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (weaponOnly.rgba[(y * size + x) * 4 + 3]! < 128) continue;
      weaponOpaquePixels += 1;
      const cellX = x - padding;
      const cellY = y - padding;
      if (cellX < 0 || cellX >= cell || cellY < 0 || cellY >= cell) {
        outsideCellPixels += 1;
      } else if (handMask[cellY * cell + cellX]) {
        intersectionPixels += 1;
      }
    }
  }

  t.diagnostic(`weapon opaque pixels: ${weaponOpaquePixels}; hand mask opaque pixels: ${handMaskPixels}; intersection pixels: ${intersectionPixels}; outside-cell pixels: ${outsideCellPixels}`);
  assert.ok(weaponOpaquePixels > 0, 'Frame 3 spirit_grimoire render must contain opaque pixels');
  assert.ok(handMaskPixels > 0, 'Frame 3 hand mask must contain opaque base pixels');
  assert.equal(intersectionPixels, 0, 'Frame 3 spirit_grimoire must not overlap actual opaque hand pixels');
  assert.equal(outsideCellPixels, 0, 'Frame 3 spirit_grimoire must stay inside the 64x64 cell');
});
