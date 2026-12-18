import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { decodePng } from '../src/png.ts';
import { extractNb3 } from '../src/extract.ts';
import { emitAction, renderSide2Frame, type ActionSpec } from '../src/ik-emitter.ts';
import { buildPaletteLuts, PALETTE_PRESET_NAMES, quantizeToIndexed } from '../src/indexed-palette.ts';
import { SIDE_CHIBI_64_PROFILE } from '../src/rig-profile.ts';
import { composeRigFrame, type GearSprite } from '../src/rig-compositor.ts';
import { exportRigCharacter, type RigExportManifest } from '../src/rig-export.ts';
import type { RigCharacterBundle } from '../src/rig-pipeline.ts';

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
});
