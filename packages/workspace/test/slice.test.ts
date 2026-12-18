import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { composeV2Frame, compileV2Character, type V2LayerTransform, type V2ScenePart } from '@pxs-gen/pixel';
import {
  ACTION_LIBRARY,
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  GROUND_Y,
  HUMANOID_64_BASE,
  LAYER_GROUPS,
  PRESET_ACTION_IDS,
  resolvePose,
  validateActionExtension,
  type CharacterSlot,
  type LayerGroup,
  type PoseRaster,
  type PoseVariant,
  type V2Bundle,
  type V2Part,
} from '@pxs-gen/protocol';

import { WorkspaceError, decodePng, encodePng, sliceActionSheet } from '../src/index.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const STARTER = JSON.parse(
  readFileSync(join(HERE, '../../../fixtures/starter-humanoid/character.json'), 'utf8'),
) as V2Bundle;


function normalize(rgba: Uint8ClampedArray | Uint8Array): Uint8Array {
  let x0 = 64;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      if (rgba[(y * 64 + x) * 4 + 3] === 0) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  const center = Math.floor((x0 + x1 + 1) / 2);
  const dx = 32 - center;
  const dy = GROUND_Y - 1 - y1;
  const out = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      const sx = x - dx;
      const sy = y - dy;
      if (sx < 0 || sx >= 64 || sy < 0 || sy >= 64) continue;
      const from = (sy * 64 + sx) * 4;
      const to = (y * 64 + x) * 4;
      for (let channel = 0; channel < 4; channel += 1) out[to + channel] = rgba[from + channel]!;
    }
  }
  return out;
}

function sheetFromFrames(frames: readonly Uint8Array[], columns: number, scale = 2): Uint8Array {
  const rows = Math.ceil(frames.length / columns);
  const width = columns * 64 * scale;
  const height = rows * 64 * scale;
  const rgba = new Uint8Array(width * height * 4);
  frames.forEach((frame, index) => {
    const cellX = (index % columns) * 64 * scale;
    const cellY = Math.floor(index / columns) * 64 * scale;
    for (let y = 0; y < 64; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        const from = (y * 64 + x) * 4;
        for (let oy = 0; oy < scale; oy += 1) {
          for (let ox = 0; ox < scale; ox += 1) {
            const to = ((cellY + y * scale + oy) * width + (cellX + x * scale + ox)) * 4;
            for (let channel = 0; channel < 4; channel += 1) rgba[to + channel] = frame[from + channel]!;
          }
        }
      }
    }
  });
  return encodePng(width, height, rgba);
}

function walkFrames(): Uint8Array[] {
  const character = compileV2Character(STARTER);
  return character.frames.walk!.frames.map((frame) => normalize(frame.rgba));
}

function openArmsFrame(): Uint8Array {
  // An open-arms shape (wide outstretched arms plus torso block) that matches
  // no closed arm silhouette closely enough.
  const rgba = new Uint8Array(64 * 64 * 4);
  for (const [y, x0, x1] of [[36, 8, 55], [37, 8, 55], [38, 24, 39], [39, 24, 39], [40, 24, 39], [41, 24, 39]] as const) {
    for (let x = x0; x <= x1; x += 1) {
      const at = (y * 64 + x) * 4;
      rgba[at] = 232;
      rgba[at + 1] = 176;
      rgba[at + 2] = 136;
      rgba[at + 3] = 255;
    }
  }
  return normalize(rgba);
}

test('sliceActionSheet recovers a preset walk strip pixel-for-pixel on the body layers', () => {
  const source = walkFrames();
  const sheet = sheetFromFrames(source, source.length, 2);
  const result = sliceActionSheet(STARTER, sheet, {
    id: 'walk_recovered',
    name: 'Walk',
    frames: 4,
    layout: 'strip',
    loop: true,
    durationMs: 120,
  });
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.equal(result.proposal, null);
  assert.equal(result.extension?.loop, true);
  assert.ok(result.extension, 'extension is emitted');
  assert.equal(result.extension.frames.length, 4);
  for (const frame of result.extension.frames) assert.equal(frame.durationMs, 120);
  const validation = validateActionExtension(result.extension, { presetIds: PRESET_ACTION_IDS });
  assert.equal(validation.ok, true, JSON.stringify(validation.issues));
  assert.ok(result.manualRedrawShare < 0.2, `share ${result.manualRedrawShare}`);

  const recompiled = compileV2Character({ ...STARTER, actionExtensions: [result.extension] });
  const emitted = recompiled.frames.walk_recovered!.frames;
  assert.equal(emitted.length, source.length);
  for (let index = 0; index < source.length; index += 1) {
    assert.deepEqual(Uint8Array.from(emitted[index]!.rgba), source[index]);
  }
});

test('sliceActionSheet treats a grid sheet identically to its strip', () => {
  const source = walkFrames();
  const strip = sheetFromFrames(source, source.length, 2);
  const grid = sheetFromFrames(source, 2, 2);
  const base = { id: 'walk_grid', name: 'Walk', frames: 4 } as const;
  const stripResult = sliceActionSheet(STARTER, strip, { ...base, layout: 'strip' });
  const gridResult = sliceActionSheet(STARTER, grid, { ...base, layout: 'grid', columns: 2 });
  assert.deepEqual(gridResult, stripResult);
});

test('sliceActionSheet rejects a grid columns geometry mismatch with SHEET_INVALID', () => {
  const source = walkFrames();
  const strip = sheetFromFrames(source, source.length, 2);
  assert.throws(
    () => sliceActionSheet(STARTER, strip, {
      id: 'walk_bad_grid',
      name: 'Walk',
      frames: 4,
      layout: 'grid',
      columns: 2,
    }),
    (error: unknown) => {
      if (!(error instanceof WorkspaceError)) return false;
      const code: string = error.code;
      return code === 'SHEET_INVALID';
    },
  );
});

test('sliceActionSheet reports SLICE_EMPTY for an all-background sheet', () => {
  const frames = Array.from({ length: 4 }, () => new Uint8Array(64 * 64 * 4));
  const sheet = sheetFromFrames(frames, 4, 2);
  const result = sliceActionSheet(STARTER, sheet, {
    id: 'empty_action',
    name: 'Empty',
    frames: 4,
  });
  assert.equal(result.ok, false);
  assert.equal(result.extension, null);
  assert.equal(result.proposal, null);
  assert.deepEqual(
    result.diagnostics.filter((entry) => entry.code === 'SLICE_EMPTY').map((entry) => entry.frame),
    [0, 1, 2, 3],
  );
});

test('sliceActionSheet reports POSE_OUTSIDE_CLOSED_SET with a closed-pose PR proposal', () => {
  const sheet = sheetFromFrames([openArmsFrame()], 1, 2);
  const result = sliceActionSheet(STARTER, sheet, {
    id: 'open_arms',
    name: 'Open arms',
    frames: 1,
  });
  assert.equal(result.ok, false);
  assert.equal(result.extension, null);
  const open = result.diagnostics.filter((entry) => entry.code === 'POSE_OUTSIDE_CLOSED_SET');
  assert.ok(open.length > 0, JSON.stringify(result.diagnostics));
  assert.equal(open[0]!.layer, 'arms');
  const proposal = result.proposal;
  assert.ok(proposal, 'proposal is emitted');
  assert.equal(proposal.schema, 'pxs-action-ext-proposal/1');
  assert.equal(proposal.actionId, 'open_arms');
  assert.equal(proposal.name, 'Open arms');
  assert.equal(proposal.frameCount, 1);
  assert.equal(proposal.loop, true);
  assert.equal(proposal.durationMs, 140);
  assert.equal(proposal.basedOnBundle, 'starter-humanoid');
  assert.deepEqual(proposal.openPoses, [{ layer: 'arms', frames: [0], samplePrefix: 'open-poses/arms' }]);
  assert.equal(proposal.frames.length, 1);
  const arms = proposal.frames[0]!.layers.arms;
  assert.ok(arms && typeof arms.variant === 'string');
  assert.equal(arms.variant, 'arms_open_1');
  assert.equal(typeof arms.dx, 'number');
  assert.equal(typeof arms.dy, 'number');
  assert.deepEqual(proposal.requiredChanges, [
    'packages/protocol/src/v2/constants.ts POSE_VARIANTS',
    'packages/protocol/src/v2/poses.ts REQUIRED_LAYER_POSES',
    'packages/protocol/src/v2/validate.ts LAYER_VARIANT_WHITELIST',
    'packages/protocol/src/v2/base.ts part poses',
    'packages/protocol/src/v2/actions.ts',
    'docs/protocol-v2.md',
    'scripts/verify-v2-docs.ts POSE_VARIANTS',
  ]);
  assert.deepEqual(
    proposal.samples.map((sample) => [sample.layer, sample.frame, sample.path]),
    [['arms', 0, 'open-poses/arms-0.png']],
  );
  const sample = decodePng(proposal.samples[0]!.png, { maxDimension: 64 });
  assert.equal(sample.width, 64);
  assert.equal(sample.height, 64);
  assert.equal(sample.rgba.length, 64 * 64 * 4);

  // Attaching the proposal frames as an extension fails only on placeholder variant ids.
  const extensionShaped = {
    schemaVersion: 'pxs-action-ext/2.0',
    id: proposal.actionId,
    name: proposal.name,
    loop: proposal.loop,
    frames: proposal.frames,
    layers: LAYER_GROUPS.filter((layer) => proposal.frames.some((frame) => layer in frame.layers)),
  };
  const validation = validateActionExtension(extensionShaped, { presetIds: PRESET_ACTION_IDS });
  assert.equal(validation.ok, false);
  const errors = validation.issues.filter((issue) => issue.severity === 'error');
  assert.ok(errors.length > 0);
  for (const issue of errors) {
    assert.equal(issue.code, 'V2_POSE_UNKNOWN', JSON.stringify(issue));
    assert.match(issue.message, /variant must be one of the 14 closed PoseVariant values/);
  }
});

test('sliceActionSheet numbers open-pose placeholders in occurrence order across frames', () => {
  const sheet = sheetFromFrames([openArmsFrame(), openArmsFrame()], 2, 2);
  const result = sliceActionSheet(STARTER, sheet, {
    id: 'open_arms_twice',
    name: 'Open arms twice',
    frames: 2,
    loop: false,
  });
  assert.equal(result.ok, false);
  assert.equal(result.extension, null);
  const proposal = result.proposal;
  assert.ok(proposal, 'proposal is emitted');
  assert.equal(proposal.loop, false);
  assert.deepEqual(proposal.openPoses, [{ layer: 'arms', frames: [0, 1], samplePrefix: 'open-poses/arms' }]);
  assert.equal(proposal.frames[0]!.layers.arms?.variant, 'arms_open_1');
  assert.equal(proposal.frames[1]!.layers.arms?.variant, 'arms_open_2');
  assert.deepEqual(proposal.samples.map((sample) => sample.path), ['open-poses/arms-0.png', 'open-poses/arms-1.png']);
});

test('sliceActionSheet pass 3 reports a share no greater than pass 1', () => {
  const source = walkFrames();
  const sheet = sheetFromFrames(source, source.length, 2);
  const options = { id: 'walk_pass', name: 'Walk', frames: 4 } as const;
  const pass1 = sliceActionSheet(STARTER, sheet, { ...options, pass: 1 });
  const pass3 = sliceActionSheet(STARTER, sheet, { ...options, pass: 3 });
  assert.ok(
    pass3.manualRedrawShare <= pass1.manualRedrawShare,
    `pass3 ${pass3.manualRedrawShare} <= pass1 ${pass1.manualRedrawShare}`,
  );
});

test('sliceActionSheet is deterministic across repeated runs', () => {
  const source = walkFrames();
  const sheet = sheetFromFrames(source, source.length, 2);
  const options = { id: 'walk_det', name: 'Walk', frames: 4 } as const;
  assert.deepEqual(
    sliceActionSheet(STARTER, sheet, options),
    sliceActionSheet(STARTER, sheet, options),
  );
});

const MASK_KEYS: Readonly<Record<LayerGroup, readonly [number, number, number]>> = {
  cape: [0xaa, 0x00, 0xff],
  legs: [0xff, 0xff, 0x00],
  torso: [0x00, 0xff, 0xff],
  bust: [0xff, 0x00, 0xff],
  head: [0xff, 0x88, 0x00],
  arms: [0x00, 0xff, 0x00],
  offhand: [0x00, 0x00, 0xff],
  weapon: [0xff, 0x00, 0x00],
  vfx: [0xff, 0xff, 0xff],
};

const SLOT_LAYER: Readonly<Record<CharacterSlot | 'vfx', LayerGroup>> = {
  head: 'head',
  torso: 'torso',
  bust: 'bust',
  arms: 'arms',
  legs: 'legs',
  hair: 'head',
  helmet: 'head',
  chest: 'torso',
  arms_gear: 'arms',
  legs_gear: 'legs',
  cape: 'cape',
  weapon: 'weapon',
  offhand: 'offhand',
  vfx: 'vfx',
};

function frameShift(rgba: Uint8ClampedArray | Uint8Array): { dx: number; dy: number } {
  let x0 = 64;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      if (rgba[(y * 64 + x) * 4 + 3] === 0) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  return { dx: 32 - Math.floor((x0 + x1 + 1) / 2), dy: GROUND_Y - 1 - y1 };
}

function effectiveLayerParts(bundle: V2Bundle, layer: LayerGroup): { slot: CharacterSlot; part: V2Part; isBase: boolean }[] {
  const entries: { slot: CharacterSlot; part: V2Part; isBase: boolean }[] = [];
  for (const slot of BODY_SLOTS) {
    if (SLOT_LAYER[slot] !== layer) continue;
    const supplied = bundle.parts[slot];
    entries.push(supplied
      ? { slot, part: supplied, isBase: false }
      : { slot, part: HUMANOID_64_BASE.bodyParts[slot], isBase: true });
  }
  for (const slot of EQUIPMENT_SLOTS) {
    if (SLOT_LAYER[slot] !== layer) continue;
    const supplied = bundle.parts[slot];
    if (supplied && bundle.equipment[slot] === supplied.id) entries.push({ slot, part: supplied, isBase: false });
  }
  return entries;
}

function renderLayerSilhouette(bundle: V2Bundle, layer: LayerGroup, variant: PoseVariant): Uint8Array {
  const scene: V2ScenePart[] = [];
  for (const entry of effectiveLayerParts(bundle, layer)) {
    const available: Record<string, PoseRaster> = { default: entry.part.raster.default };
    if (entry.part.raster.poses) Object.assign(available, entry.part.raster.poses);
    const resolution = resolvePose(variant, available);
    if (!resolution) continue;
    const used = resolution.used;
    const raster = used === 'default'
      ? entry.part.raster.default
      : entry.part.raster.poses?.[used] ?? entry.part.raster.default;
    scene.push({
      slot: entry.slot,
      part: entry.part,
      layer,
      isBase: entry.isBase,
      raster,
      dx: 0,
      dy: 0,
      requestedPose: variant,
      resolvedPose: used,
      fallbackSource: used === variant ? 'exact' : entry.isBase ? 'base' : 'part',
      sourcePath: entry.isBase ? `/base/bodyParts/${entry.slot}` : `/parts/${entry.slot}`,
      noOutline: entry.part.noOutline === true,
    });
  }
  const silhouette = new Uint8Array(64 * 64);
  if (scene.length === 0) return silhouette;
  const transforms = {} as Record<LayerGroup, V2LayerTransform>;
  for (const group of LAYER_GROUPS) {
    transforms[group] = { dx: 0, dy: 0, variant: group === layer ? variant : 'default', hidden: group !== layer, partOverride: null };
  }
  const composed = composeV2Frame(scene, transforms, bundle.palette);
  for (let index = 0; index < silhouette.length; index += 1) {
    if (composed.rgba[index * 4 + 3]! > 0) silhouette[index] = 1;
  }
  return silhouette;
}

function layerShiftedSilhouette(layer: LayerGroup, frameIndex: number, shift: { dx: number; dy: number }): Uint8Array {
  const transform = ACTION_LIBRARY.walk.frames[frameIndex]!.layers[layer];
  const variant = transform?.variant ?? 'default';
  const silhouette = renderLayerSilhouette(STARTER, layer, variant);
  if (transform?.hidden === true) return new Uint8Array(64 * 64);
  const dx = (transform?.dx ?? 0) + shift.dx;
  const dy = (transform?.dy ?? 0) + shift.dy;
  const out = new Uint8Array(64 * 64);
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      if (silhouette[y * 64 + x] !== 1) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= 64 || ny < 0 || ny >= 64) continue;
      out[ny * 64 + nx] = 1;
    }
  }
  return out;
}

function walkFrameShifts(): { dx: number; dy: number }[] {
  const character = compileV2Character(STARTER);
  return character.frames.walk!.frames.map((frame) => frameShift(frame.rgba));
}

const MASK_PAINT_ORDER: readonly LayerGroup[] = [
  'cape', 'torso', 'bust', 'legs', 'vfx', 'weapon', 'arms', 'head', 'offhand',
];

function walkMaskSheet(): Uint8Array {
  const scale = 2;
  const frames = walkFrames();
  const shifts = walkFrameShifts();
  const width = frames.length * 64 * scale;
  const height = 64 * scale;
  const rgba = new Uint8Array(width * height * 4);
  frames.forEach((_, frameIndex) => {
    const cellX = frameIndex * 64 * scale;
    for (const layer of MASK_PAINT_ORDER) {
      const silhouette = layerShiftedSilhouette(layer, frameIndex, shifts[frameIndex]!);
      const [r, g, b] = MASK_KEYS[layer];
      for (let y = 0; y < 64; y += 1) {
        for (let x = 0; x < 64; x += 1) {
          if (silhouette[y * 64 + x] !== 1) continue;
          for (let oy = 0; oy < scale; oy += 1) {
            for (let ox = 0; ox < scale; ox += 1) {
              const at = ((y * scale + oy) * width + cellX + x * scale + ox) * 4;
              rgba[at] = r;
              rgba[at + 1] = g;
              rgba[at + 2] = b;
              rgba[at + 3] = 255;
            }
          }
        }
      }
    }
  });
  return encodePng(width, height, rgba);
}

function walkLayerSheet(layer: LayerGroup): Uint8Array {
  const scale = 2;
  const frames = walkFrames();
  const shifts = walkFrameShifts();
  const width = frames.length * 64 * scale;
  const height = 64 * scale;
  const rgba = new Uint8Array(width * height * 4);
  frames.forEach((_, frameIndex) => {
    const cellX = frameIndex * 64 * scale;
    const silhouette = layerShiftedSilhouette(layer, frameIndex, shifts[frameIndex]!);
    for (let y = 0; y < 64; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        if (silhouette[y * 64 + x] !== 1) continue;
        for (let oy = 0; oy < scale; oy += 1) {
          for (let ox = 0; ox < scale; ox += 1) {
            const at = ((y * scale + oy) * width + cellX + x * scale + ox) * 4;
            rgba[at] = 255;
            rgba[at + 1] = 255;
            rgba[at + 2] = 255;
            rgba[at + 3] = 255;
          }
        }
      }
    }
  });
  return encodePng(width, height, rgba);
}

test('sliceActionSheet mask input recovers the walk extension with no greater share than the raw strip', () => {
  const source = walkFrames();
  const sheet = sheetFromFrames(source, source.length, 2);
  const mask = walkMaskSheet();
  const base = { id: 'walk_mask', name: 'Walk', frames: 4, loop: true, durationMs: 120 } as const;
  const raw = sliceActionSheet(STARTER, sheet, base);
  assert.ok(raw.extension, 'raw extension is emitted');
  const masked = sliceActionSheet(STARTER, sheet, { ...base, mask });
  assert.equal(masked.ok, true, JSON.stringify(masked.diagnostics));
  assert.equal(masked.proposal, null);
  assert.ok(masked.extension, 'masked extension is emitted');
  const validation = validateActionExtension(masked.extension, { presetIds: PRESET_ACTION_IDS });
  assert.equal(validation.ok, true, JSON.stringify(validation.issues));
  assert.ok(
    masked.manualRedrawShare <= raw.manualRedrawShare,
    `masked ${masked.manualRedrawShare} <= raw ${raw.manualRedrawShare}`,
  );
  assert.deepEqual(masked.extension.layers, raw.extension.layers);
  assert.equal(masked.extension.frames.length, raw.extension.frames.length);
  assert.equal(masked.diagnostics.some((entry) => entry.code === 'MASK_AMBIGUOUS'), false);
});

test('sliceActionSheet mask input reports MASK_AMBIGUOUS with a pixel count', () => {
  const source = walkFrames();
  const sheet = sheetFromFrames(source, source.length, 2);
  const mask = decodePng(walkMaskSheet(), { maxDimension: 4096 });
  const rgba = new Uint8Array(mask.rgba);
  rgba[0] = 90;
  rgba[1] = 90;
  rgba[2] = 90;
  rgba[3] = 255;
  const ambiguousMask = encodePng(mask.width, mask.height, rgba);
  const result = sliceActionSheet(STARTER, sheet, {
    id: 'walk_mask_ambiguous',
    name: 'Walk',
    frames: 4,
    mask: ambiguousMask,
  });
  const ambiguous = result.diagnostics.filter((entry) => entry.code === 'MASK_AMBIGUOUS');
  assert.equal(ambiguous.length, 1);
  assert.equal(ambiguous[0]!.frame, 0);
  assert.deepEqual(ambiguous[0]!.details, { count: 1 });
});

test('sliceActionSheet layered input for legs and arms plus a raw sheet validates', () => {
  const source = walkFrames();
  const sheet = sheetFromFrames(source, source.length, 2);
  const base = { id: 'walk_layers', name: 'Walk', frames: 4 } as const;
  const raw = sliceActionSheet(STARTER, sheet, base);
  const layered = sliceActionSheet(STARTER, sheet, {
    ...base,
    layers: { legs: walkLayerSheet('legs'), arms: walkLayerSheet('arms') },
  });
  assert.equal(layered.ok, true, JSON.stringify(layered.diagnostics));
  assert.ok(layered.extension, 'layered extension is emitted');
  const validation = validateActionExtension(layered.extension, { presetIds: PRESET_ACTION_IDS });
  assert.equal(validation.ok, true, JSON.stringify(validation.issues));
  assert.ok(
    layered.manualRedrawShare <= raw.manualRedrawShare,
    `layered ${layered.manualRedrawShare} <= raw ${raw.manualRedrawShare}`,
  );
});

test('sliceActionSheet rejects mask and layered dimension mismatches with SHEET_INVALID', () => {
  const source = walkFrames();
  const sheet = sheetFromFrames(source, source.length, 2);
  const wrong = encodePng(128, 128, new Uint8Array(128 * 128 * 4));
  const isSheetInvalid = (error: unknown): boolean => (
    error instanceof WorkspaceError && (error.code as string) === 'SHEET_INVALID'
  );
  assert.throws(
    () => sliceActionSheet(STARTER, sheet, { id: 'mask_wrong', name: 'Walk', frames: 4, mask: wrong }),
    isSheetInvalid,
  );
  assert.throws(
    () => sliceActionSheet(STARTER, sheet, {
      id: 'layer_wrong',
      name: 'Walk',
      frames: 4,
      layers: { legs: wrong },
    }),
    isSheetInvalid,
  );
});
