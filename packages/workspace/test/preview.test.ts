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
      helmet: { ...base.parts.helmet!, hidesSlots: ['hair'] },
      weapon: {
        id: 'weapon',
        slot: 'weapon',
        attackOnly: true,
        raster: { default: { grid: ['1'], anchor: [0, 0] } },
      },
    },
    equipment: { ...base.equipment, hair: 'hair', weapon: 'weapon' },
    vfxParts: {
      slash: {
        id: 'slash',
        slot: 'vfx',
        vfxId: 'vfx_slash_arc',
        raster: { default: { grid: ['1'], anchor: [0, 0] } },
      },
    },
    vfx: { vfx_slash_arc: 'slash' },
    actionExtensions: [{
      schemaVersion: 'pxs-action-ext/2.0',
      id: 'wave',
      name: 'Wave',
      loop: false,
      frames: [{ pose: 'default', durationMs: 100 }],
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
      sprint: {
        id: 'sprint',
        slot: 'vfx',
        vfxId: 'vfx_sprint_wind',
        raster: { default: { grid: ['1'], anchor: [0, 0] } },
      },
    },
    vfx: { vfx_sprint_wind: 'sprint' },
  };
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
  assert.equal(facingW.manifest.elapsedMs, 120 + 120);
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
  assert.deepEqual(preview.manifest.frames.idle, [
    { x: 0, y: idleRow * 64 },
    { x: 64, y: idleRow * 64 },
  ]);
  assert.equal(preview.manifest.cellWidth, 64);
  assert.equal(preview.manifest.cellHeight, 64);
  const decoded = decodePng(preview.png, { maxDimension: 4096 });
  assert.equal(decoded.width, preview.width);
  assert.equal(decoded.height, preview.height);
});

test('manifest and partId apply compiler visibility for hidesSlots, attackOnly and VFX eligibility', async (t) => {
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

  const attack = workspace.renderPreview({ mode: 'single', actionId: 'attack', scale: 1 });
  assert.deepEqual(Object.keys(attack.manifest.partAnchorPx).sort(), ['helmet', 'slash', 'weapon']);
  assert.deepEqual(Object.keys(attack.manifest.occupiedBBoxPx.parts).sort(), ['helmet', 'slash', 'weapon']);
  for (const shown of ['weapon', 'slash']) {
    const filtered = workspace.renderPreview({ mode: 'single', actionId: 'attack', partId: shown, scale: 1 });
    assert.deepEqual(Object.keys(filtered.manifest.partAnchorPx), [shown]);
  }
  assert.throws(
    () => workspace.renderPreview({ mode: 'single', actionId: 'attack', partId: 'hair' }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PREVIEW_INVALID',
  );

  const extension = workspace.renderPreview({ mode: 'single', actionId: 'wave', scale: 1 });
  assert.deepEqual(Object.keys(extension.manifest.partAnchorPx).sort(), ['helmet', 'slash', 'weapon']);

  const hiddenEquipment = workspace.renderPreview({ mode: 'single', actionId: 'attack', hideEquipment: true, scale: 1 });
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
    () => workspace.renderPreview({ mode: 'single', actionId: 'idle', partId: 'sprint', scale: 1 }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PREVIEW_INVALID',
    'sprint VFX is ineligible for idle single preview',
  );
  assert.throws(
    () => workspace.renderPreview({ mode: 'single', actionId: 'attack', partId: 'sprint', scale: 1 }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PREVIEW_INVALID',
    'sprint VFX is ineligible for attack single preview',
  );
  const walkSprint = workspace.renderPreview({ mode: 'single', actionId: 'walk', partId: 'sprint', scale: 1 });
  assert.deepEqual(Object.keys(walkSprint.manifest.partAnchorPx), ['sprint']);

  const inspectSprint = workspace.renderPreview({ mode: 'inspect', partId: 'sprint', scale: 1 });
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
