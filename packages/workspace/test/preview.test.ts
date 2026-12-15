import assert from 'node:assert/strict';
import test from 'node:test';

import { CharacterWorkspace, WorkspaceError, decodePng } from '../src/index.ts';
import { fixtureBundle, makeWorkspace } from './fixtures.ts';

function pixelAt(png: Uint8Array, width: number, x: number, y: number): number[] {
  const offset = (y * width + x) * 4;
  return [...png.slice(offset, offset + 4)];
}

test('single preview scales pixels and keeps manifest rectangles and points in PNG coordinates', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  for (const scale of [1, 4, 8]) {
    const preview = workspace.renderPreview({ mode: 'single', scale, frameIndex: 1, overlays: { volumes: true } });
    const decoded = decodePng(preview.png);
    assert.equal(preview.width, 8 * scale);
    assert.equal(preview.height, 8 * scale);
    assert.equal(decoded.width, preview.width);
    assert.equal(decoded.height, preview.height);
    assert.equal(decoded.rgba.length, preview.width * preview.height * 4);
    assert.deepEqual(preview.manifest.occupiedBBoxPx.frame, { x0: 4 * scale, y0: 2 * scale, x1: 6 * scale, y1: 7 * scale });
    assert.deepEqual(pixelAt(decoded.rgba, decoded.width, 4 * scale, 6 * scale), [128, 128, 128, 255]);
    assert.deepEqual(preview.manifest.cellMap.origin, { x: 4, y: 6 });
    assert.deepEqual(preview.manifest.socketsScreenPx.root, { x: 4 * scale, y: 6 * scale });
    assert.deepEqual(preview.manifest.partAnchorPx.torso, { x: 4 * scale, y: 6 * scale, cell: [4, 6] });
    assert.deepEqual(preview.manifest.volumesScreenRects[0].rect, { x0: 2 * scale, y0: 0, x1: 6 * scale, y1: 4 * scale });
    assert.deepEqual(pixelAt(decoded.rgba, decoded.width, 2 * scale, 0), [0, 128, 255, 255]);
  }
});

test('cellMap origin stays in canvas cells and the center overlay scales it once', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  for (const facing of ['e', 'w'] as const) {
    const preview = workspace.renderPreview({ mode: 'single', facing, scale: 4, overlays: { center: true } });
    const decoded = decodePng(preview.png);
    const originX = facing === 'w' ? 3 : 4;
    assert.deepEqual(preview.manifest.cellMap.origin, { x: originX, y: 6 });
    assert.deepEqual(pixelAt(decoded.rgba, decoded.width, originX * 4, 0), [0, 255, 255, 255]);
  }
});

test('mirrored facing mirrors compiled pixels, anchors, sockets and rectangles together', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const preview = workspace.renderPreview({ mode: 'single', facing: 'w', scale: 4 });
  const decoded = decodePng(preview.png);
  assert.equal(preview.manifest.cellMap.mirrored, true);
  assert.deepEqual(preview.manifest.cellMap.origin, { x: 3, y: 6 });
  assert.deepEqual(preview.manifest.occupiedBBoxPx.frame, { x0: 8, y0: 8, x1: 16, y1: 28 });
  assert.deepEqual(preview.manifest.partAnchorPx.torso, { x: 12, y: 24, cell: [3, 6] });
  assert.deepEqual(preview.manifest.socketsScreenPx.root, { x: 12, y: 24 });
  assert.deepEqual(pixelAt(decoded.rgba, decoded.width, 12, 24), [128, 128, 128, 255]);
});

test('part_aligned composites a 30% ghost, ruler and target anchor cross', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const preview = workspace.renderPreview({ mode: 'part_aligned', partId: 'torso', scale: 4 });
  const decoded = decodePng(preview.png);
  assert.deepEqual(Object.keys(preview.manifest.partAnchorPx), ['torso']);
  assert.deepEqual(Object.keys(preview.manifest.occupiedBBoxPx.parts), ['torso']);
  assert.deepEqual(pixelAt(decoded.rgba, decoded.width, 16, 8), [200, 150, 130, 77]);
  assert.deepEqual(pixelAt(decoded.rgba, decoded.width, 0, 0), [255, 0, 255, 255]);
  assert.deepEqual(pixelAt(decoded.rgba, decoded.width, 18, 26), [255, 0, 0, 255]);
});

test('inspect lays out sorted actions and frame columns and reports their cell origins', async (t) => {
  const bundle = fixtureBundle();
  bundle.actions.wave = { id: 'wave', priority: 1, loop: false, clipId: 'wave' };
  bundle.clips.wave = {
    id: 'wave',
    loop: false,
    frames: [{ durationMs: 10, sockets: {} }, { durationMs: 10, sockets: {} }, { durationMs: 10, sockets: {} }],
  };
  const { root } = await makeWorkspace(t, bundle);
  const workspace = await CharacterWorkspace.open(root);
  const preview = workspace.renderPreview({ mode: 'inspect' });
  assert.equal(preview.width, 24);
  assert.equal(preview.height, 16);
  assert.deepEqual(preview.manifest.cellMap.frames, {
    idle: [{ x: 0, y: 0 }, { x: 8, y: 0 }],
    wave: [{ x: 0, y: 8 }, { x: 8, y: 8 }, { x: 16, y: 8 }],
  });
  assert.equal(preview.manifest.cellMap.actionId, 'idle');
});

test('preview refuses bad scale, unknown targets and part_aligned without partId', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  for (const options of [
    { mode: 'single', scale: 0 },
    { mode: 'single', scale: 1.5 },
    { mode: 'single', actionId: 'missing' },
    { mode: 'single', partId: 'missing' },
    { mode: 'single', frameIndex: 99 },
    { mode: 'part_aligned' },
  ] as const) {
    assert.throws(
      () => workspace.renderPreview(options),
      (error: unknown) => error instanceof WorkspaceError && error.code === 'PREVIEW_INVALID',
    );
  }
});
