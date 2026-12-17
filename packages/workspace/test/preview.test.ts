import assert from 'node:assert/strict';
import test from 'node:test';

import type { V2Bundle } from '@pxs-gen/protocol';
import { compileV2Character } from '@pxs-gen/pixel';
import { CharacterWorkspace, WorkspaceError, decodePng } from '../src/index.ts';
import { fixtureBundle, makeWorkspace } from './fixtures.ts';

function visibilityBundle(): V2Bundle {
  const base = fixtureBundle();
  return {
    ...base,
    palette: {
      ...base.palette,
      slotRamps: { ...base.palette.slotRamps, weapon: 'armor' },
      vfxRamps: { vfx_slash_arc: 'armor' },
    },
    parts: {
      ...base.parts,
      helmet: { ...base.parts.helmet!, hidesHair: true },
      weapon: {
        id: 'weapon',
        slot: 'weapon',
        attackOnly: true,
        raster: { default: { grid: ['1'], anchor: [0, 0] } },
      },
    },
    equipment: { ...base.equipment, hair: 'hair', weapon: 'weapon' },
    vfxParts: {
      vfx_slash_arc: {
        id: 'vfx_slash_arc',
        slot: 'vfx',
        vfxId: 'vfx_slash_arc',
        noOutline: true,
        raster: { default: { grid: ['1'], anchor: [0, 0] } },
      },
    },
    vfx: { vfx_slash_arc: 'vfx_slash_arc' },
    actionExtensions: [{
      schemaVersion: 'pxs-action-ext/2.0',
      id: 'wave',
      name: 'Wave',
      loop: false,
      frames: [{
        durationMs: 100,
        layers: {
          weapon: { variant: 'strike' },
          vfx: { partOverride: 'vfx_slash_arc' },
        },
      }],
    }],
  };
}

function nonFirstActionVisibilityBundle(): V2Bundle {
  const base = fixtureBundle();
  return {
    ...base,
    palette: {
      ...base.palette,
      slotRamps: { ...base.palette.slotRamps, weapon: 'armor' },
      vfxRamps: { vfx_sprint_wind: 'armor' },
    },
    parts: {
      ...base.parts,
      weapon: {
        id: 'weapon',
        slot: 'weapon',
        attackOnly: true,
        raster: { default: { grid: ['1'], anchor: [0, 0] } },
      },
    },
    equipment: { ...base.equipment, weapon: 'weapon' },
    vfxParts: {
      vfx_sprint_wind: {
        id: 'vfx_sprint_wind',
        slot: 'vfx',
        vfxId: 'vfx_sprint_wind',
        noOutline: true,
        raster: { default: { grid: ['1'], anchor: [0, 0] } },
      },
    },
    vfx: { vfx_sprint_wind: 'vfx_sprint_wind' },
  };
}

function inspectSheetBundle(): V2Bundle {
  const base = fixtureBundle();
  return {
    ...base,
    equipment: { ...base.equipment, hair: 'hair' },
    actionExtensions: [{
      schemaVersion: 'pxs-action-ext/2.0',
      id: 'a_ext',
      name: 'A ext',
      loop: false,
      frames: [
        {
          durationMs: 100,
          layers: {
            torso: { dx: 2, dy: 1 },
            bust: { dx: 2, dy: 1 },
            legs: { dx: 2, dy: 1 },
            arms: { dx: 2, dy: 1 },
            head: { dx: 2, dy: 1, variant: 'windup' },
            cape: { dx: 2, dy: 1 },
            weapon: { dx: 2, dy: 1 },
            offhand: { dx: 2, dy: 1 },
            vfx: { dx: 2, dy: 1 },
          },
        },
        {
          durationMs: 100,
          layers: {
            torso: { dx: -1, dy: 0 },
            bust: { dx: -1, dy: 0 },
            legs: { dx: -1, dy: 0 },
            arms: { dx: -1, dy: 0 },
            head: { dx: -1, dy: 0 },
            cape: { dx: -1, dy: 0 },
            weapon: { dx: -1, dy: 0 },
            offhand: { dx: -1, dy: 0 },
            vfx: { dx: -1, dy: 0 },
          },
        },
      ],
    }],
  };
}

function opaqueBounds(width: number, height: number, rgba: Uint8Array | Uint8ClampedArray): {
  x0: number; y0: number; x1: number; y1: number;
} | null {
  let x0 = width;
  let y0 = height;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (rgba[(y * width + x) * 4 + 3] === 0) continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x + 1);
      y1 = Math.max(y1, y + 1);
    }
  }
  return x1 > x0 && y1 > y0 ? { x0, y0, x1, y1 } : null;
}

function pixelAt(rgba: Uint8Array, width: number, x: number, y: number): number[] {
  const offset = (y * width + x) * 4;
  return [...rgba.slice(offset, offset + 4)];
}

test('single preview renders the fixed 64x64 compiled frame deterministically at each scale', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const bundle = workspace.readBundle();
  const compiled = compileV2Character(bundle, { facing: 'e' }).frames.idle.frames[0];
  for (const scale of [1, 4, 8]) {
    const preview = workspace.renderPreview({ mode: 'single', scale });
    const decoded = decodePng(preview.png, { maxDimension: 4096 });
    assert.equal(preview.width, 64 * scale);
    assert.equal(preview.height, 64 * scale);
    assert.equal(decoded.width, preview.width);
    assert.equal(decoded.height, preview.height);
    assert.equal(decoded.rgba.length, preview.width * preview.height * 4);
    for (let y = 0; y < 64; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        const expected = [...compiled.rgba.slice((y * 64 + x) * 4, (y * 64 + x) * 4 + 4)];
        assert.deepEqual(pixelAt(decoded.rgba, decoded.width, x * scale, y * scale), expected);
      }
    }
    assert.equal(preview.manifest.schema, 'pxs-gen/spatial-manifest/2.0');
    assert.equal(preview.manifest.canvas, 64);
    assert.equal(preview.manifest.groundY, 50);
    assert.equal(preview.manifest.actionId, 'idle');
    assert.equal(preview.manifest.frameIndex, 0);
    assert.equal(preview.manifest.facing, 'e');
    assert.equal(preview.manifest.mirrored, false);
    assert.deepEqual(preview.manifest.partAnchorPx.helmet, {
      x: 32 * scale,
      y: 35 * scale,
      cell: [32, 35],
    });
    assert.deepEqual(preview.manifest.occupiedBBoxPx.parts.helmet, {
      x0: 32 * scale,
      y0: 35 * scale,
      x1: 34 * scale,
      y1: 36 * scale,
    });
  }
  const first = workspace.renderPreview({ mode: 'single', scale: 4 });
  const second = workspace.renderPreview({ mode: 'single', scale: 4 });
  assert.deepEqual(first.manifest, second.manifest);
  assert.deepEqual(first.png, second.png);
});

test('single preview honors facing, frameIndex, actionId, partId and hideEquipment', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const bundle = workspace.readBundle();
  const facingW = workspace.renderPreview({ mode: 'single', scale: 1, facing: 'w', actionId: 'walk', frameIndex: 2, hideEquipment: true });
  const expected = compileV2Character(bundle, { facing: 'w', hideEquipment: true }).frames.walk.frames[2];
  assert.equal(facingW.manifest.mirrored, true);
  assert.equal(facingW.manifest.actionId, 'walk');
  assert.equal(facingW.manifest.frameIndex, 2);
  assert.equal(
    facingW.manifest.elapsedMs,
    compileV2Character(bundle, { facing: 'w', hideEquipment: true }).frames.walk.frames
      .slice(0, 2).reduce((sum, entry) => sum + entry.durationMs, 0),
  );
  const decoded = decodePng(facingW.png);
  assert.deepEqual([...decoded.rgba], [...expected.rgba]);
  assert.equal(facingW.manifest.partAnchorPx.helmet, undefined);

  const filtered = workspace.renderPreview({ mode: 'single', scale: 1, partId: 'helmet' });
  assert.deepEqual(Object.keys(filtered.manifest.partAnchorPx), ['helmet']);

  const mirrored = workspace.renderPreview({ mode: 'single', scale: 1, facing: 'w' });
  const plain = workspace.renderPreview({ mode: 'single', scale: 1 });
  const mirroredRgba = decodePng(mirrored.png).rgba;
  const plainRgba = decodePng(plain.png).rgba;
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      assert.deepEqual(
        pixelAt(mirroredRgba, 64, x, y),
        pixelAt(plainRgba, 64, 63 - x, y),
      );
    }
  }
  assert.deepEqual(mirrored.manifest.partAnchorPx.helmet, { x: 31, y: 35, cell: [31, 35] });
});

test('single preview draws ground and center overlays in scaled PNG coordinates', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const preview = workspace.renderPreview({
    mode: 'single',
    scale: 4,
    overlays: { ground: true, center: true },
  });
  const decoded = decodePng(preview.png);
  assert.deepEqual(pixelAt(decoded.rgba, decoded.width, 0, 50 * 4), [255, 0, 255, 255]);
  assert.deepEqual(pixelAt(decoded.rgba, decoded.width, 32 * 4, 0), [0, 255, 255, 255]);
});

test('inspect lays out sorted actions and frame columns and reports cell origins', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const preview = workspace.renderPreview({ mode: 'inspect' });
  const compiled = compileV2Character(fixtureBundle(), { facing: 'e' });
  const actionIds = Object.keys(compiled.frames).sort();
  const maxFrames = Math.max(...actionIds.map((id) => compiled.frames[id].frames.length));
  assert.equal(preview.width, maxFrames * 64);
  assert.equal(preview.height, actionIds.length * 64);
  assert.deepEqual(Object.keys(preview.manifest.frames), actionIds);
  const idleRow = actionIds.indexOf('idle');
  assert.deepEqual(
    preview.manifest.frames.idle,
    compiled.frames.idle.frames.map((_, frameIndex) => ({ x: frameIndex * 64, y: idleRow * 64 })),
  );
  assert.equal(preview.manifest.cellWidth, 64);
  assert.equal(preview.manifest.cellHeight, 64);
  const decoded = decodePng(preview.png, { maxDimension: 4096 });
  assert.equal(decoded.width, preview.width);
  assert.equal(decoded.height, preview.height);
});

test('inspect manifest describes the full sheet and matches rendered occupied bounds', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const preview = workspace.renderPreview({ mode: 'inspect', scale: 1, facing: 'e' });
  const compiled = compileV2Character(fixtureBundle(), { facing: 'e' });
  const actionIds = Object.keys(compiled.frames).sort();

  assert.equal(preview.manifest.actionId, null);
  assert.equal(preview.manifest.frameIndex, null);
  assert.equal(preview.manifest.elapsedMs, null);
  assert.equal(preview.manifest.mirrored, false);
  assert.deepEqual(Object.keys(preview.manifest.frames), actionIds);
  for (let row = 0; row < actionIds.length; row += 1) {
    const actionId = actionIds[row];
    assert.deepEqual(
      preview.manifest.frames[actionId],
      compiled.frames[actionId].frames.map((_, frameIndex) => ({ x: frameIndex * 64, y: row * 64 })),
    );
  }

  const decoded = decodePng(preview.png, { maxDimension: 4096 });
  assert.deepEqual(preview.manifest.occupiedBBoxPx.frame, opaqueBounds(decoded.width, decoded.height, decoded.rgba));
  assert.ok(preview.manifest.occupiedBBoxPx.frame);
  assert.ok(preview.manifest.occupiedBBoxPx.frame.y1 > 64, 'sheet bbox spans multiple action rows');
  assert.ok(preview.manifest.occupiedBBoxPx.parts.helmet);
  assert.ok(preview.manifest.occupiedBBoxPx.parts.helmet.y1 > 64, 'part bbox spans rendered sheet rows');
});

test('inspect manifest part union covers later-action VFX with sheet-wide anchor and bbox', async (t) => {
  const { root } = await makeWorkspace(t, nonFirstActionVisibilityBundle());
  const workspace = await CharacterWorkspace.open(root);
  const compiled = compileV2Character(nonFirstActionVisibilityBundle(), { facing: 'e' });
  const inspectAll = workspace.renderPreview({ mode: 'inspect', scale: 1, facing: 'e' });
  const actionIds = Object.keys(compiled.frames).sort();

  assert.deepEqual(Object.keys(inspectAll.manifest.partAnchorPx).sort(), ['helmet', 'vfx_sprint_wind', 'weapon']);
  assert.deepEqual(Object.keys(inspectAll.manifest.occupiedBBoxPx.parts).sort(), ['helmet', 'vfx_sprint_wind', 'weapon']);

  const inspectSprint = workspace.renderPreview({ mode: 'inspect', scale: 1, facing: 'e', partId: 'vfx_sprint_wind' });
  assert.deepEqual(Object.keys(inspectSprint.manifest.partAnchorPx), ['vfx_sprint_wind']);
  assert.deepEqual(Object.keys(inspectSprint.manifest.occupiedBBoxPx.parts), ['vfx_sprint_wind']);

  let expectedAnchor: { x: number; y: number; cell: [number, number] } | null = null;
  let expectedBBox: { x0: number; y0: number; x1: number; y1: number } | null = null;
  for (const actionId of ['run'] as const) {
    const row = actionIds.indexOf(actionId);
    assert.ok(row >= 0, `${actionId} row exists`);
    const frameCount = compiled.frames[actionId].frames.length;
    for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
      const single = workspace.renderPreview({
        mode: 'single', actionId, frameIndex, scale: 1, facing: 'e', partId: 'vfx_sprint_wind',
      });
      const anchor = single.manifest.partAnchorPx.vfx_sprint_wind;
      if (anchor === undefined) continue;
      const cellX = frameIndex * 64;
      const cellY = row * 64;
      if (expectedAnchor === null) {
        expectedAnchor = {
          x: anchor.x + cellX,
          y: anchor.y + cellY,
          cell: [anchor.cell[0] + cellX, anchor.cell[1] + cellY],
        };
      }
      const rect = single.manifest.occupiedBBoxPx.parts.vfx_sprint_wind;
      const shifted = {
        x0: rect.x0 + cellX,
        y0: rect.y0 + cellY,
        x1: rect.x1 + cellX,
        y1: rect.y1 + cellY,
      };
      expectedBBox = expectedBBox === null
        ? shifted
        : {
          x0: Math.min(expectedBBox.x0, shifted.x0),
          y0: Math.min(expectedBBox.y0, shifted.y0),
          x1: Math.max(expectedBBox.x1, shifted.x1),
          y1: Math.max(expectedBBox.y1, shifted.y1),
        };
    }
  }
  assert.ok(expectedAnchor);
  assert.ok(expectedBBox);
  assert.deepEqual(inspectSprint.manifest.partAnchorPx.vfx_sprint_wind, expectedAnchor);
  assert.deepEqual(inspectSprint.manifest.occupiedBBoxPx.parts.vfx_sprint_wind, expectedBBox);
  assert.ok(inspectSprint.manifest.partAnchorPx.vfx_sprint_wind.cell[1] > 0, 'later-action anchor uses its sheet row');
});

test('inspect manifest cell pose, mirroring and anchor match per-frame single placement', async (t) => {
  const { root } = await makeWorkspace(t, inspectSheetBundle());
  const workspace = await CharacterWorkspace.open(root);
  const inspect = workspace.renderPreview({ mode: 'inspect', scale: 1, facing: 'e' });
  const actionIds = Object.keys(inspect.manifest.frames);
  assert.equal(actionIds[0], 'a_ext');
  assert.equal(inspect.manifest.mirrored, false);
  assert.equal(inspect.manifest.actionId, null);
  assert.equal(inspect.manifest.frameIndex, null);
  assert.equal(inspect.manifest.elapsedMs, null);
  assert.deepEqual(inspect.manifest.frames.a_ext, [{ x: 0, y: 0 }, { x: 64, y: 0 }]);

  const singleExt0 = workspace.renderPreview({ mode: 'single', actionId: 'a_ext', frameIndex: 0, scale: 1, facing: 'e' });
  assert.deepEqual(inspect.manifest.partAnchorPx.hair, singleExt0.manifest.partAnchorPx.hair);

  const singleExt1 = workspace.renderPreview({ mode: 'single', actionId: 'a_ext', frameIndex: 1, scale: 1, facing: 'e' });
  const shiftedHair = singleExt1.manifest.occupiedBBoxPx.parts.hair;
  const hairBBox = inspect.manifest.occupiedBBoxPx.parts.hair;
  assert.ok(hairBBox.x0 <= shiftedHair.x0 + 64 && hairBBox.y0 <= shiftedHair.y0);
  assert.ok(hairBBox.x1 >= shiftedHair.x1 + 64 && hairBBox.y1 >= shiftedHair.y1);

  const westInspect = workspace.renderPreview({ mode: 'inspect', scale: 1, facing: 'w' });
  const singleWestExt0 = workspace.renderPreview({ mode: 'single', actionId: 'a_ext', frameIndex: 0, scale: 1, facing: 'w' });
  assert.deepEqual(westInspect.manifest.partAnchorPx.hair, singleWestExt0.manifest.partAnchorPx.hair);
  assert.equal(westInspect.manifest.mirrored, true);
});

test('manifest and partId apply compiler visibility for hidesHair, attackOnly and VFX overrides', async (t) => {
  const { root } = await makeWorkspace(t, visibilityBundle());
  const workspace = await CharacterWorkspace.open(root);

  const idle = workspace.renderPreview({ mode: 'single', actionId: 'idle', scale: 1 });
  assert.deepEqual(Object.keys(idle.manifest.partAnchorPx), ['helmet']);
  assert.deepEqual(Object.keys(idle.manifest.occupiedBBoxPx.parts), ['helmet']);
  for (const hidden of ['hair', 'weapon', 'slash']) {
    assert.throws(
      () => workspace.renderPreview({ mode: 'single', actionId: 'idle', partId: hidden }),
      (error: unknown) => error instanceof WorkspaceError && error.code === 'PREVIEW_INVALID',
      hidden,
    );
  }
  const helmetOnly = workspace.renderPreview({ mode: 'single', actionId: 'idle', partId: 'helmet', scale: 1 });
  assert.deepEqual(Object.keys(helmetOnly.manifest.partAnchorPx), ['helmet']);

  const attack = workspace.renderPreview({ mode: 'single', actionId: 'attack', frameIndex: 1, scale: 1 });
  assert.deepEqual(Object.keys(attack.manifest.partAnchorPx).sort(), ['helmet', 'vfx_slash_arc', 'weapon']);
  assert.deepEqual(Object.keys(attack.manifest.occupiedBBoxPx.parts).sort(), ['helmet', 'vfx_slash_arc', 'weapon']);
  for (const shown of ['weapon', 'vfx_slash_arc']) {
    const filtered = workspace.renderPreview({ mode: 'single', actionId: 'attack', frameIndex: 1, partId: shown, scale: 1 });
    assert.deepEqual(Object.keys(filtered.manifest.partAnchorPx), [shown]);
  }
  assert.throws(
    () => workspace.renderPreview({ mode: 'single', actionId: 'attack', partId: 'hair' }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PREVIEW_INVALID',
  );

  const extension = workspace.renderPreview({ mode: 'single', actionId: 'wave', scale: 1 });
  assert.deepEqual(Object.keys(extension.manifest.partAnchorPx).sort(), ['helmet', 'vfx_slash_arc', 'weapon']);

  const hiddenEquipment = workspace.renderPreview({ mode: 'single', actionId: 'attack', frameIndex: 1, hideEquipment: true, scale: 1 });
  assert.deepEqual(hiddenEquipment.manifest.partAnchorPx, {});
  assert.deepEqual(hiddenEquipment.manifest.occupiedBBoxPx.parts, {});
  assert.throws(
    () => workspace.renderPreview({ mode: 'single', actionId: 'attack', partId: 'weapon', hideEquipment: true }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PREVIEW_INVALID',
  );
});

test('inspect partId accepts parts visible in any rendered action while single stays action-specific', async (t) => {
  const { root } = await makeWorkspace(t, nonFirstActionVisibilityBundle());
  const workspace = await CharacterWorkspace.open(root);

  assert.throws(
    () => workspace.renderPreview({ mode: 'single', actionId: 'idle', partId: 'vfx_sprint_wind', scale: 1 }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PREVIEW_INVALID',
    'sprint VFX is ineligible for idle single preview',
  );
  assert.throws(
    () => workspace.renderPreview({ mode: 'single', actionId: 'walk', partId: 'vfx_sprint_wind', scale: 1 }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PREVIEW_INVALID',
    'sprint VFX is not overridden by walk frames',
  );
  const runSprint = workspace.renderPreview({ mode: 'single', actionId: 'run', frameIndex: 1, partId: 'vfx_sprint_wind', scale: 1 });
  assert.deepEqual(Object.keys(runSprint.manifest.partAnchorPx), ['vfx_sprint_wind']);

  const inspectSprint = workspace.renderPreview({ mode: 'inspect', partId: 'vfx_sprint_wind', scale: 1 });
  assert.equal(inspectSprint.manifest.mode, 'inspect');
  assert.throws(
    () => workspace.renderPreview({ mode: 'inspect', partId: 'missing', scale: 1 }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PREVIEW_INVALID',
  );
  assert.throws(
    () => workspace.renderPreview({ mode: 'inspect', partId: 'weapon', hideEquipment: true, scale: 1 }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PREVIEW_INVALID',
    'hidden equipment is not part of the inspect visibility union',
  );
});

test('preview refuses bad scale, removed modes, unknown targets and out-of-range frames', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  for (const options of [
    { mode: 'single', scale: 0 },
    { mode: 'single', scale: 1.5 },
    { mode: 'single', actionId: 'missing' },
    { mode: 'single', partId: 'missing' },
    { mode: 'single', frameIndex: 99 },
    { mode: 'single', facing: 'n' },
    { mode: 'part_aligned' },
  ] as const) {
    assert.throws(
      () => workspace.renderPreview(options as never),
      (error: unknown) => error instanceof WorkspaceError && error.code === 'PREVIEW_INVALID',
      JSON.stringify(options),
    );
  }
});
