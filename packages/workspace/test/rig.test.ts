import assert from 'node:assert/strict';
import { access, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { createViewerServer } from '../../viewer/src/static-server.ts';
import { decodePng } from '../src/png.ts';
import { exportCharacter } from '../src/export.ts';
import { extractNb3 } from '../src/extract.ts';
import { emitAction, renderSide2Frame, type ActionSpec } from '../src/ik-emitter.ts';
import { buildPaletteLuts, PALETTE_PRESET_NAMES, quantizeToIndexed } from '../src/indexed-palette.ts';
import { SIDE_CHIBI_64_PROFILE } from '../src/rig-profile.ts';
import { composeRigFrame, type GearSprite } from '../src/rig-compositor.ts';
import { exportRigCharacter, type RigExportManifest } from '../src/rig-export.ts';
import { gearToSprite, renderHairLayer, renderSerialized, splitHairLayers, type RigCharacterBundle, type SerializedIndexedSprite } from '../src/rig-pipeline.ts';
import {
  applySlotOverrides,
  resolveGearSlot,
  resolveHairTopSlot,
  validateSlotOverrides,
} from '../src/rig-slots.ts';

const REPO_ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const RIG_PATH = join(REPO_ROOT, 'packages/workspace/rigs/side_chibi_64_mvp/rig.json');

test('NB3-Rig emitter emits exact ref2 card, semantic part mask, sockets, and extracts cleanly', async () => {
  const walk = JSON.parse(await readFile(join(REPO_ROOT, 'packages/workspace/actions/side_chibi_64/walk.json'), 'utf8')) as ActionSpec;
  const emitted = emitAction({ action: walk, profile: SIDE_CHIBI_64_PROFILE });
  assert.equal(emitted.card.image.width, 2304);
  assert.equal(emitted.card.image.height, 1296);
  assert.equal(emitted.sockets.frames.length, 4);
  assert.equal(Object.hasOwn(emitted.sockets.frames[0]!.sockets, 'hand_R'), true);
  assert.equal(Object.hasOwn(emitted.partMask.legend, 'outline'), true);
  const extracted = extractNb3(decodePng(emitted.card.png, { maxDimension: 4096 }), {
    archetype: 'side_chibi_64', layout: '1x4', autoPitch: true,
  });
  assert.equal(extracted.frames.length, 4);
  assert.equal(extracted.leak_pct < 1.5, true);
  assert.equal(extracted.floatingFootAlert, false);
  assert.equal(extracted.strip.width, 256);
  assert.equal(extracted.strip.height, 64);
});

test('part-mask priors guide semantic palette groups; all 4 LUT presets preserve white highlights', () => {
  const width = 8, height = 1;
  const rgba = new Uint8Array(width * height * 4);
  const colors = [
    [10, 10, 12], [120, 60, 34], [246, 188, 150], [45, 64, 120],
    [210, 156, 40], [252, 252, 248], [70, 110, 60], [190, 60, 70],
  ];
  colors.forEach((rgb, i) => rgba.set([rgb[0]!, rgb[1]!, rgb[2]!, 255], i * 4));
  const indexed = quantizeToIndexed(rgba, width, height, {
    colors: 8,
    partIdMask: { ids: Uint8Array.from([8, 1, 1, 2, 4, 1, 2, 4]), width, height },
  });
  assert.equal(indexed.palette.length, 8);
  assert.ok(indexed.groups.hair.length >= 1);
  assert.ok(indexed.groups.skin.length >= 1);
  assert.ok(indexed.groups.outfit.length >= 1);
  assert.ok(indexed.groups.accent.length >= 1);
  assert.ok(indexed.groups.outline.length >= 1);
  const luts = buildPaletteLuts(indexed);
  assert.deepEqual(PALETTE_PRESET_NAMES, ['original', 'ember', 'frost', 'forest']);
  for (const preset of PALETTE_PRESET_NAMES) assert.equal(luts[preset].length, 8);
  const whiteIndex = indexed.palette.findIndex((p) => p.rgb[0] === 252 && p.rgb[1] === 252);
  assert.ok(whiteIndex >= 0);
  assert.deepEqual(luts.ember[whiteIndex], [255, 244, 226]);
});

test('socket compositor rotates gear at forearm angle, mirrors, and outlines; rig exporter writes indexed PNG + LUT + engines', async (t) => {
  const profile = SIDE_CHIBI_64_PROFILE;
  const emitter = renderSide2Frame(
    JSON.parse(await readFile(join(REPO_ROOT, 'packages/workspace/actions/side_chibi_64/attack.json'), 'utf8')).frames[0],
    profile,
  );
  const base = { width: 64, height: 64, rgba: emitter.rgba };
  const gear: GearSprite = {
    width: 3, height: 9, mount: 'weapon_grip', rotateWithSocket: true, defaultAxisDeg: -90,
    anchor: { x: 1.5, y: 7 },
    rgba: (() => { const a = new Uint8Array(3 * 9 * 4); for (let y = 0; y < 9; y += 1) for (let x = 0; x < 3; x += 1) a.set([220, 80, 60, 255], (y * 3 + x) * 4); return a; })(),
  };
  const off = composeRigFrame({ base, sockets: emitter.sockets, attachments: [{ gear, socket: 'hand_R' }], unifiedOutline: false });
  const on = composeRigFrame({ base, sockets: emitter.sockets, attachments: [{ gear, socket: 'hand_R' }], unifiedOutline: true });
  assert.notDeepEqual(on.rgba, off.rgba);
  assert.equal(on.width, 64);
  const mirrored = composeRigFrame({ base, sockets: emitter.sockets, attachments: [{ gear, socket: 'hand_R' }], unifiedOutline: true, flipX: true });
  const expectedMirror = new Uint8Array(on.rgba.length);
  for (let y = 0; y < 64; y += 1) for (let x = 0; x < 64; x += 1) {
    expectedMirror.set(on.rgba.subarray((y * 64 + 63 - x) * 4, (y * 64 + 64 - x) * 4), (y * 64 + x) * 4);
  }
  assert.deepEqual(mirrored.rgba, expectedMirror);

  const root = await mkdtemp(join(tmpdir(), 'pxs-rig-export-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const out = join(root, 'out');
  const result = await exportRigCharacter(RIG_PATH, {
    out, formats: ['png', 'gif', 'frames', 'indexed', 'lut', 'aseprite', 'texturepacker', 'godot', 'manifest'],
    scale: 1, padding: 0, facing: 'e', hideEquipment: false, background: 'transparent', extensions: [],
  });
  assert.equal(result.manifest.schema, 'pxs-gen/rig-export-manifest/1');
  assert.equal(result.manifest.actions.length, 2);
  for (const action of result.manifest.actions) {
    assert.notEqual(action.strip, null);
    await access(join(out, action.strip!));
    for (const frame of action.frames) {
      assert.notEqual(frame.file, null);
      await access(join(out, frame.file!));
    }
  }
  const walkPng = decodePng(await readFile(join(out, 'side_chibi_64_mvp-walk.png')), { maxDimension: 512 });
  assert.deepEqual([walkPng.width, walkPng.height], [256, 80]);
  const indexedBytes = await readFile(join(out, 'side_chibi_64_mvp-walk-original-indexed.png'));
  assert.equal(indexedBytes[25], 3);
  const lut = decodePng(await readFile(join(out, 'side_chibi_64_mvp-palette-frost.png')), { maxDimension: 64 });
  assert.equal(lut.height, 1);
  assert.ok(lut.width >= 8 && lut.width <= 24);
  const aseprite = JSON.parse(await readFile(join(out, 'side_chibi_64_mvp.aseprite.json'), 'utf8')) as { frames: Record<string, unknown> };
  assert.ok(Object.keys(aseprite.frames).length >= 8);
  const bundle = JSON.parse(await readFile(RIG_PATH, 'utf8')) as RigCharacterBundle;
  assert.equal(bundle.viewport.height, 80);
  assert.deepEqual(bundle.weapons.crystal_staff!.nativeSize, [16, 53]);
  assert.notDeepEqual(bundle.weapons.crystal_staff!.sprite.palette, bundle.weapons.iron_sword!.sprite.palette);
  assert.ok(bundle.telemetry.extraction.walk!.leak_pct < 1.0);
  // Viewer's built-in copy must stay byte-identical to the compiled rig bundle.
  const viewerCopy = await readFile(join(REPO_ROOT, 'packages/viewer/assets/mvp-data.json'), 'utf8');
  assert.deepEqual(JSON.parse(viewerCopy), bundle);

  const manifestOnlyOut = join(root, 'manifest-only');
  const manifestOnly = await exportRigCharacter(RIG_PATH, {
    out: manifestOnlyOut, formats: ['indexed', 'manifest'],
    scale: 1, padding: 0, facing: 'e', hideEquipment: false, background: 'transparent', extensions: [],
  });
  assert.equal(manifestOnly.manifest.sheet, null);
  for (const action of manifestOnly.manifest.actions) {
    assert.equal(action.strip, null);
    assert.equal(action.gif, null);
    for (const frame of action.frames) assert.equal(frame.file, null);
  }
  const indexedManifest = JSON.parse(await readFile(join(manifestOnlyOut, 'side_chibi_64_mvp.export.json'), 'utf8')) as RigExportManifest;
  for (const palette of Object.values(indexedManifest.palettes)) {
    assert.equal(palette.lut, null);
    for (const file of Object.values(palette.indexed)) {
      assert.equal(typeof file, 'string');
      await access(join(manifestOnlyOut, file!));
    }
  }
  for (const action of Object.values(indexedManifest.hairLayers)) {
    assert.deepEqual(Object.keys(action).sort(), ['hair_back', 'hair_bangs', 'hair_top']);
    await access(join(manifestOnlyOut, action.hair_bangs!));
    await access(join(manifestOnlyOut, action.hair_back!));
    await access(join(manifestOnlyOut, action.hair_top!));
  }
  const eastOut = join(root, 'hair-east');
  const westOut = join(root, 'hair-west');
  const baseOptions = { formats: ['indexed'] as const, scale: 1 as const, padding: 0, hideEquipment: false, background: 'transparent' as const, extensions: [] };
  await exportRigCharacter(RIG_PATH, { ...baseOptions, out: eastOut, facing: 'e' });
  await exportRigCharacter(RIG_PATH, { ...baseOptions, out: westOut, facing: 'w' });
  const eastHair = await readFile(join(eastOut, 'side_chibi_64_mvp-walk-hair_bangs-indexed.png'));
  const westHair = await readFile(join(westOut, 'side_chibi_64_mvp-walk-hair_bangs-indexed.png'));
  assert.notEqual(Buffer.compare(eastHair, westHair), 0);
});

function sliceFrameFromStrip(strip: { width: number; height: number; rgba: Uint8Array }, cell: number, index: number) {
  const rgba = new Uint8Array(cell * cell * 4);
  for (let y = 0; y < cell; y += 1) {
    const start = (y * strip.width + index * cell) * 4;
    rgba.set(strip.rgba.subarray(start, start + cell * 4), y * cell * 4);
  }
  return { width: cell, height: cell, rgba };
}

test('three-layer hair: bare head is 100% original; helmet/hat/accessory occlusion modes hide exact layers', async () => {
  const bundle = JSON.parse(await readFile(RIG_PATH, 'utf8')) as RigCharacterBundle;
  const action = bundle.actions.walk!;
  assert.equal(action.hairLayers?.frames.length, 4);
  assert.equal(bundle.hats.knight_helm!.hairMode, 'helmet');
  assert.equal(bundle.hats.wizard_hat!.hairMode, 'hat');
  assert.equal(bundle.hats.knight_helm!.offset.x, -1);
  assert.equal(bundle.hats.knight_helm!.offset.y, 6);
  assert.equal(bundle.hats.wizard_hat!.offset.x, 0);
  assert.equal(bundle.hats.wizard_hat!.offset.y, 3);
  assert.equal(bundle.weapons.iron_sword!.hairMode, 'accessory');

  const frame = action.hairLayers!.frames[0]!;
  const base = sliceFrameFromStrip(renderSerialized(action.strip, 'original'), bundle.cell, 0);
  const bangs = renderHairLayer(frame.hair_bangs, action.strip, 'original');
  const back = renderHairLayer(frame.hair_back, action.strip, 'original');
  const top = renderHairLayer(frame.hair_top, action.strip, 'original');
  const frostBangs = renderHairLayer(frame.hair_bangs, action.strip, 'frost');
  const frostOutline = action.strip.groups.flatMap((group, index) => group === 'outline' ? [action.strip.luts.frost[index]!] : []);
  assert.ok(frostBangs.outlineColor !== undefined);
  assert.ok(frostOutline.some((rgb) => rgb[0] === frostBangs.outlineColor![0] && rgb[1] === frostBangs.outlineColor![1] && rgb[2] === frostBangs.outlineColor![2]));
  const hair = { bangs, back, top };
  const sockets = action.sockets[0]!.sockets as Parameters<typeof composeRigFrame>[0]['sockets'];
  const full = composeRigFrame({ base, sockets, hair });
  assert.deepEqual(full.rgba, base.rgba);
  const marker = (mode: 'helmet' | 'hat' | 'accessory'): GearSprite => ({
    width: 1, height: 1, mount: 'headwear', anchor: { x: 0, y: 0 }, hairMode: mode, rgba: new Uint8Array(4),
  });
  const helmet = composeRigFrame({ base, sockets, hair, attachments: [{ gear: marker('helmet'), socket: 'head_top' }] });
  const hat = composeRigFrame({ base, sockets, hair, attachments: [{ gear: marker('hat'), socket: 'head_top' }] });
  const accessory = composeRigFrame({ base, sockets, hair, attachments: [{ gear: marker('accessory'), socket: 'head_top' }] });
  assert.deepEqual(accessory.rgba, full.rgba);
  assert.notDeepEqual(helmet.rgba, hat.rgba);
  assert.notDeepEqual(hat.rgba, full.rgba);
  assert.deepEqual(composeRigFrame({ base, sockets, hair, attachments: [{ gear: { ...marker('accessory'), hairMode: undefined, hidesHairTop: true }, socket: 'head_top' }] }).rgba, hat.rgba);
  assert.deepEqual(composeRigFrame({ base, sockets, hair, attachments: [{ gear: { ...marker('accessory'), hairMode: undefined, hidesHairTop: false }, socket: 'head_top' }] }).rgba, full.rgba);
  const countLayerPixels = (layer: { rgba: Uint8Array }, out: Uint8Array): number => {
    let kept = 0;
    for (let p = 0; p < bundle.cell * bundle.cell; p += 1) {
      if (layer.rgba[p * 4 + 3]! >= 128 && out[p * 4 + 3]! >= 128 && out[p * 4] === layer.rgba[p * 4] && out[p * 4 + 1] === layer.rgba[p * 4 + 1]) kept += 1;
    }
    return kept;
  };
  assert.equal(countLayerPixels(bangs, helmet.rgba), countLayerPixels(bangs, full.rgba));
  assert.ok(countLayerPixels(back, helmet.rgba) < countLayerPixels(back, full.rgba));
  assert.ok(countLayerPixels(top, helmet.rgba) < countLayerPixels(top, full.rgba));
  assert.equal(countLayerPixels(back, hat.rgba), countLayerPixels(back, full.rgba));
  assert.ok(countLayerPixels(top, hat.rgba) < countLayerPixels(top, full.rgba));
  assert.equal(countLayerPixels(top, accessory.rgba), countLayerPixels(top, full.rgba));
  let hiddenTopChanged = 0;
  for (let p = 0; p < bundle.cell * bundle.cell; p += 1) {
    if (helmet.rgba[p * 4 + 3] !== full.rgba[p * 4 + 3] || helmet.rgba[p * 4] !== full.rgba[p * 4]) hiddenTopChanged += 1;
  }
  assert.ok(hiddenTopChanged > 50);
});

test('head_top sockets stay locked to the extracted head across actions and frames', async () => {
  const bundle = JSON.parse(await readFile(RIG_PATH, 'utf8')) as RigCharacterBundle;
  const cell = bundle.cell;
  for (const [actionId, action] of Object.entries(bundle.actions)) {
    const strip = renderSerialized(action.strip, 'original');
    const xs = action.sockets.map((frame) => frame.sockets.head_top.x);
    assert.equal(xs.every((x) => x === xs[0]), true, `${actionId} head_top.x must not slide`);
    for (let f = 0; f < action.sockets.length; f += 1) {
      let minY = cell, minX = cell, maxX = -1;
      for (let y = 0; y < Math.ceil(cell * SIDE_CHIBI_64_PROFILE.headHairSplit.headBox.y1); y += 1) {
        for (let x = 0; x < cell; x += 1) {
          if (strip.rgba[(y * strip.width + f * cell + x) * 4 + 3]! < 128) continue;
          if (y < minY) minY = y;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
        }
      }
      assert.equal(action.sockets[f]!.sockets.head_top.y, minY, `${actionId} frame ${f} head_top.y`);
      if (f === 0) assert.equal(action.sockets[f]!.sockets.head_top.x, Math.round((minX + maxX) / 2));
    }
  }
  const walk0 = bundle.actions.walk!.sockets[0]!.sockets.head_top;
  const attack0 = bundle.actions.attack!.sockets[0]!.sockets.head_top;
  assert.equal(walk0.x, attack0.x);
  assert.equal(walk0.y + 2, attack0.y);
});

test('slot overrides validate strictly, resolve gear/hair placement, and round-trip through rig export', async (t) => {
  const valid = validateSlotOverrides({
    schemaVersion: 'pxs-slot-overrides/1',
    slots: {
      weapon: {
        all: { offset: { x: 2, y: -1 }, anchor: { x: 5, y: 18 }, rotationDeg: 10, layer: 'back', scale: 1.5 },
        frames: { walk: { '0': { dx: 1, dy: 2, angleDeg: -20, layer: 'front' } } },
      },
      headgear: { all: { offset: { y: 3 } } },
      hair_top: {
        all: { offset: { x: 1, y: 2 }, rotationDeg: 5 },
        frames: { attack: { '2': { dx: -2, dy: 3, angleDeg: 9 } } },
      },
    },
    items: {
      knight_helm: {
        all: { offset: { x: -2, y: -2 }, anchor: { x: 16, y: 14 }, rotationDeg: 6, layer: 'back', scale: 1.25, hairMode: 'accessory' },
        frames: { walk: { '0': { dx: 4, dy: -3, angleDeg: 15, layer: 'front' } } },
      },
      wizard_hat: { all: { offset: { x: 7, y: 1 } } },
    },
  }, { actionIds: ['walk', 'attack'] });
  assert.throws(() => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', slots: { weapon: { all: { hidesHairTop: false } } } }), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', slots: { weapon: { all: { hairMode: 'helmet' } } } }), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', items: { knight_helm: { all: { hairMode: 'crown' } } } }), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides(JSON.parse('{"schemaVersion":"pxs-slot-overrides/1","items":{"__proto__":{"all":{"rotationDeg":1}}}}')), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides(JSON.parse('{"schemaVersion":"pxs-slot-overrides/1","items":{"constructor":{"all":{"rotationDeg":1}}}}')), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', items: { unknown_item: { all: { offset: { x: 1 } } } } }, { itemIds: ['knight_helm'] }), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', slots: { bad: {} } }), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', slots: { weapon: { all: { offset: { x: 999 } } } } }), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', slots: { weapon: { all: { rotationDeg: 361 } } } }), { code: 'SLOTS_INVALID' });
  assert.throws(() => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', slots: { weapon: { frames: { attack: { '0': { dx: 1 } } } } } }, { actionIds: ['walk'] }), { code: 'SLOTS_INVALID' });

  const bundle = JSON.parse(await readFile(RIG_PATH, 'utf8')) as RigCharacterBundle;
  const sword = bundle.weapons.iron_sword!;
  const walkSocket = bundle.actions.walk!.sockets[0]!.sockets.hand_R!;
  const resolved = resolveGearSlot(valid, 'weapon', sword, walkSocket, 'walk', 0);
  assert.equal(resolved.offsetX, sword.offset.x + 3);
  assert.equal(resolved.offsetY, sword.offset.y + 1);
  assert.equal(resolved.anchorX, 5);
  assert.equal(resolved.anchorY, 18);
  assert.equal(resolved.layer, 'front');
  assert.equal(resolved.rotationDeg, walkSocket.angleDeg - sword.defaultAxisDeg + 10 - 20);
  assert.equal(resolved.scale, 1.5);
  const helm = bundle.hats.knight_helm!;
  const headSocket = bundle.actions.walk!.sockets[0]!.sockets.head_top!;
  const itemResolved = resolveGearSlot(valid, 'headgear', helm, headSocket, 'walk', 0, 'knight_helm');
  assert.equal(itemResolved.offsetX, helm.offset.x - 2 + 4);
  assert.equal(itemResolved.offsetY, helm.offset.y - 2 + 3 - 3);
  assert.equal(itemResolved.anchorX, 16);
  assert.equal(itemResolved.anchorY, 14);
  assert.equal(itemResolved.rotationDeg, 6 + 15);
  assert.equal(itemResolved.layer, 'front');
  assert.equal(itemResolved.scale, 1.25);
  assert.equal(itemResolved.hairMode, 'accessory');
  const wizard = bundle.hats.wizard_hat!;
  const wizardResolved = resolveGearSlot(valid, 'headgear', wizard, headSocket, 'walk', 0, 'wizard_hat');
  assert.equal(wizardResolved.offsetX, wizard.offset.x + 7);
  assert.equal(wizardResolved.offsetY, wizard.offset.y + 1 + 3);
  assert.equal(wizardResolved.hairMode, 'hat');
  const legacyOverride = validateSlotOverrides({
    schemaVersion: 'pxs-slot-overrides/1',
    items: { knight_helm: { all: { hidesHairTop: false } } },
  });
  assert.equal(resolveGearSlot(legacyOverride, 'headgear', helm, headSocket, 'walk', 0, 'knight_helm').hairMode, 'accessory');
  assert.equal(resolveGearSlot(undefined, 'headgear', helm, headSocket, 'walk', 0, 'knight_helm').hairMode, 'helmet');
  const hairFixed = resolveHairTopSlot(valid, 'attack', 2);
  assert.equal(hairFixed.dx, -1);
  assert.equal(hairFixed.dy, 5);
  assert.equal(hairFixed.rotationDeg, 14);
  assert.equal(hairFixed.active, true);
  const applied = applySlotOverrides(bundle, valid);
  assert.deepEqual(applied.slotOverrides, valid);
  assert.equal(bundle.slotOverrides, undefined);

  const root = await mkdtemp(join(tmpdir(), 'pxs-rig-slots-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const slotsFile = join(root, 'slot-overrides.json');
  await writeFile(slotsFile, JSON.stringify(valid), 'utf8');
  const out = join(root, 'out');
  const result = await exportRigCharacter(RIG_PATH, {
    out, formats: ['manifest'], scale: 1, padding: 0, facing: 'e', hideEquipment: false,
    background: 'transparent', extensions: [], slotsFile,
  });
  assert.equal(result.manifest.slotOverrides?.schemaVersion, 'pxs-slot-overrides/1');
  assert.deepEqual(result.manifest.hairLayers.walk, { hair_bangs: null, hair_back: null, hair_top: null });
  assert.deepEqual(result.manifest.slotOverrides?.slots.weapon?.all?.anchor, { x: 5, y: 18 });
  assert.deepEqual(result.manifest.slotOverrides?.items?.knight_helm?.all?.anchor, { x: 16, y: 14 });
  const exportedOverrides = JSON.parse(await readFile(join(out, 'slot-overrides.json'), 'utf8')) as unknown;
  assert.deepEqual(exportedOverrides, valid);
  await assert.rejects(
    () => exportCharacter({ kind: 'bundle', path: join(root, 'not-a-rig.json') }, {
      out: join(root, 'non-rig-out'), formats: ['manifest'], scale: 1, padding: 0, facing: 'e',
      hideEquipment: false, background: 'transparent', extensions: [], slotsFile,
    }),
    { code: 'WORKSPACE_INVALID', message: '--slots-file is only supported for rig character exports' },
  );
});

test('preview is read-only by default; --slots-file enables strict validated loopback saves', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-viewer-slots-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const distDir = join(root, 'dist');
  await mkdir(join(distDir, 'runtime', 'src'), { recursive: true });
  await writeFile(join(distDir, 'runtime', 'src', 'index.js'), 'export {};\n', 'utf8');

  const readOnly = await createViewerServer({ port: 0, distDir });
  try {
    const get = await fetch(`${readOnly.url}api/slots`);
    assert.equal(get.status, 403);
    assert.equal((await get.json() as { code?: string }).code, 'VIEWER_SLOTS_READ_ONLY');
    const post = await fetch(`${readOnly.url}api/slots`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ schemaVersion: 'pxs-slot-overrides/1', slots: {} }),
    });
    assert.equal(post.status, 403);
  } finally {
    await readOnly.close();
  }

  const slotsFile = join(root, 'slot-overrides.json');
  const live = await createViewerServer({ port: 0, distDir, slotsFile });
  try {
    const initial = await fetch(`${live.url}api/slots`);
    assert.equal(initial.status, 200);
    assert.deepEqual(await initial.json(), { schemaVersion: 'pxs-slot-overrides/1', slots: {} });
    const invalid = await fetch(`${live.url}api/slots`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ schemaVersion: 'pxs-slot-overrides/1', slots: { weapon: { all: { offset: { x: 999 } } } } }),
    });
    assert.equal(invalid.status, 400);
    assert.equal((await invalid.json() as { code?: string }).code, 'VIEWER_SLOTS_INVALID');
  const payload = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: { weapon: { all: { offset: { x: 2, y: -1 } } } },
    items: { knight_helm: { all: { offset: { x: -2, y: -2 }, hairMode: 'helmet' } } },
  };
  const saved = await fetch(`${live.url}api/slots`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  assert.equal(saved.status, 200);
  assert.deepEqual(await saved.json(), payload);
  assert.deepEqual(JSON.parse(await readFile(slotsFile, 'utf8')), payload);
  const badHairMode = await fetch(`${live.url}api/slots`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ schemaVersion: 'pxs-slot-overrides/1', items: { knight_helm: { all: { hairMode: 'crown' } } } }),
  });
  assert.equal(badHairMode.status, 400);
  assert.equal((await badHairMode.json() as { code?: string }).code, 'VIEWER_SLOTS_INVALID');
  const proto = await fetch(`${live.url}api/slots`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: '{"schemaVersion":"pxs-slot-overrides/1","items":{"__proto__":{"all":{"rotationDeg":1}}}}',
  });
  assert.equal(proto.status, 400);
  assert.equal((await proto.json() as { code?: string }).code, 'VIEWER_SLOTS_INVALID');
  } finally {
    await live.close();
  }

  const realFile = join(root, 'real.json');
  await writeFile(realFile, '{}', 'utf8');
  const linkFile = join(root, 'link.json');
  await symlink(realFile, linkFile);
  await assert.rejects(() => createViewerServer({ port: 0, distDir, slotsFile: linkFile }), { code: 'VIEWER_SLOTS_PATH_INVALID' });
});

test('splitHairLayers leaves hair-group pixels outside headBox untouched in the base layer', () => {
  const cell = 8;
  const palette: Array<readonly [number, number, number]> = [[120, 60, 34], [45, 64, 120], [0, 0, 0]];
  const groups = ['hair', 'outfit', 'outline'] as const;
  const indices = new Uint8Array(cell * cell).fill(2);
  indices[2] = 0; // head crown pixel inside headBox
  indices[7 * cell + 7] = 0; // body pixel quantized to the hair palette index outside headBox
  const strip: SerializedIndexedSprite = {
    width: cell, height: cell, transparentIndex: 2,
    indices: Buffer.from(indices).toString('base64'),
    palette: palette.map((rgb) => [...rgb] as [number, number, number]),
    groups: [...groups],
    luts: { original: [...palette], ember: [...palette], frost: [...palette], forest: [...palette] },
  };
  const split = splitHairLayers(strip, cell, {
    headBox: { x0: 0.25, y0: 0, x1: 0.75, y1: 0.5 },
    crownBox: { x0: 0.25, y0: 0, x1: 0.75, y1: 0.25 },
    bangsBox: { x0: 0.5, y0: 0.25, x1: 0.75, y1: 0.5 },
    backBox: { x0: 0.25, y0: 0.25, x1: 0.5, y1: 0.5 },
  });
  const layers = split.frames[0]!;
  const bangs = new Uint8Array(Buffer.from(layers.hair_bangs.indices, 'base64'));
  const back = new Uint8Array(Buffer.from(layers.hair_back.indices, 'base64'));
  const top = new Uint8Array(Buffer.from(layers.hair_top.indices, 'base64'));
  assert.equal(top[2], 0);
  assert.equal(bangs[7 * cell + 7], 2);
  assert.equal(back[7 * cell + 7], 2);
  assert.equal(top[7 * cell + 7], 2);
});

test('compiled rig hair layers contain zero opaque pixels below headBox.y1 (boots/body region)', async () => {
  const bundle = JSON.parse(await readFile(RIG_PATH, 'utf8')) as RigCharacterBundle;
  const cutoffY = Math.ceil(SIDE_CHIBI_64_PROFILE.headHairSplit.headBox.y1 * bundle.cell);
  assert.equal(cutoffY, 36);
  for (const [actionId, action] of Object.entries(bundle.actions)) {
    assert.ok(action.hairLayers, `${actionId} must have hair layers`);
    for (const frame of action.hairLayers.frames) {
      for (const layerKey of ['hair_bangs', 'hair_back', 'hair_top'] as const) {
        const layer = frame[layerKey];
        const indices: Uint8Array = new Uint8Array(Buffer.from(layer.indices, 'base64'));
        assert.equal(indices.length, bundle.cell * bundle.cell);
        for (let y: number = cutoffY; y < bundle.cell; y += 1) {
          for (let x: number = 0; x < bundle.cell; x += 1) {
            const idx: number = indices[y * bundle.cell + x]!;
            assert.equal(idx, layer.transparentIndex, `${actionId} f${frame.frame} ${layerKey} leaked opaque pixel at (${x},${y})`);
          }
        }
      }
    }
  }
});
