import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { compileV2Bundle } from '@pxs-gen/pixel';
import type { V2Part } from '@pxs-gen/protocol';
import { CharacterWorkspace, WorkspaceError, encodePng } from '../src/index.ts';
import { fixtureBundle, makeWorkspace, part } from './fixtures.ts';

function partOf(workspace: CharacterWorkspace, id = 'helmet'): V2Part {
  const bundle = workspace.readBundle();
  const found = Object.values(bundle.parts).find((entry) => entry?.id === id)
    ?? Object.values(bundle.vfxParts ?? {}).find((entry) => entry?.id === id);
  assert.ok(found, `part ${id}`);
  return found;
}

test('region patch preserves spaces, erases with bang and applies anchorDelta atomically', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const result = await workspace.patchPartRegion(
    'helmet',
    { row: 0, col: 0, rows: [' !'], boundsMode: 'strict', anchorDelta: { x: 1, y: 0 } },
    { expectedRevision: 1 },
  );
  assert.equal(result.revision, 2);
  assert.equal('warnings' in result, false);
  assert.deepEqual(partOf(workspace).raster.default.grid, ['1.']);
  assert.deepEqual(partOf(workspace).raster.default.anchor, [1, 0]);
});

test('strict bounds refuse overflow while truncate discards outside cells without growing', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  await assert.rejects(
    () => workspace.patchPartRegion('helmet', { row: 0, col: 1, rows: ['11'], boundsMode: 'strict' }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PATCH_BOUNDS',
  );
  await workspace.patchPartRegion('helmet', { row: 0, col: 1, rows: [' 1'], boundsMode: 'truncate' });
  assert.deepEqual(partOf(workspace).raster.default.grid, ['11']);
  await assert.rejects(
    () => workspace.patchPartRegion('helmet', { row: 0, col: 0, rows: [], boundsMode: 'strict' }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PATCH_SHAPE',
  );
});

test('pose variant region patch changes only the selected pose raster and anchor', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  await workspace.patchPartRegion('hair', {
    row: 1,
    col: 1,
    rows: ['!'],
    boundsMode: 'strict',
    variant: 'windup',
    anchorDelta: { x: 1, y: 0 },
  });
  const hair = partOf(workspace, 'hair');
  assert.deepEqual(hair.raster.default.grid, ['1', '1']);
  assert.deepEqual(hair.raster.poses?.windup?.grid, ['111', '1.1', '111']);
  assert.deepEqual(hair.raster.poses?.windup?.anchor, [2, 1]);
});

test('anchor patch moves a default or pose variant anchor by one pixel', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  await workspace.patchPartAnchor('hair', { x: 1, y: 0 }, { variant: 'windup' });
  assert.deepEqual(partOf(workspace, 'hair').raster.poses?.windup?.anchor, [2, 1]);
  await workspace.patchPartAnchor('hair', { x: 0, y: 1 });
  assert.deepEqual(partOf(workspace, 'hair').raster.default.anchor, [0, 1]);
});

test('upsert creates and replaces a part through the validation gate', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  await workspace.upsertPart(part('chest', 'chest', ['1']));
  assert.equal(workspace.readBundle().parts.chest?.id, 'chest');
  assert.equal(workspace.readBundle().equipment.chest, 'chest');
  await workspace.upsertPart(part('chest', 'chest', ['11']));
  assert.deepEqual(workspace.readBundle().parts.chest?.raster.default.grid, ['11']);
  const before = await readFile(`${root}/character.json`, 'utf8');
  await assert.rejects(
    () => workspace.upsertPart(part('chest', 'chest', ['0'])),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'VALIDATION_FAILED',
  );
  assert.equal(await readFile(`${root}/character.json`, 'utf8'), before);
});

test('patch rejects unknown parts, variants and legacy options without mutation', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const before = workspace.readBundle();
  await assert.rejects(
    () => workspace.patchPartRegion('missing', { row: 0, col: 0, rows: ['!'], boundsMode: 'strict' }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PART_MISSING',
  );
  await assert.rejects(
    () => workspace.patchPartRegion('hair', { row: 0, col: 0, rows: ['!'], boundsMode: 'strict', variant: 'nope' as never }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PATCH_SHAPE',
  );
  await assert.rejects(
    () => workspace.patchPartRegion('helmet', { row: 0, col: 0, rows: ['1'], boundsMode: 'strict', anchorDelta: { x: 0.5, y: 0 } }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PATCH_SHAPE',
  );
  assert.equal(workspace.revision, 1);
  assert.deepEqual(workspace.readBundle(), before);
});

test('upserting a VFX part maps the generic VFX id to the part and keeps the delta valid', async (t) => {
  const bundle = fixtureBundle();
  bundle.palette.ramps = { ...bundle.palette.ramps, effect: ['#ffaa00', '#ffcc66', '#ffeeaa'] };
  bundle.palette.vfxRamps = { vfx_slash_after: 'effect' };
  const { root } = await makeWorkspace(t, bundle);
  const workspace = await CharacterWorkspace.open(root);
  await workspace.upsertPart({
    id: 'slash-arc',
    slot: 'vfx',
    vfxId: 'vfx_slash_after',
    noOutline: true,
    raster: { default: { grid: ['1'], anchor: [0, 0] } },
  });
  const next = workspace.readBundle();
  assert.equal(next.vfx?.vfx_slash_after, 'slash-arc');
  assert.equal(next.vfxParts?.['slash-arc']?.id, 'slash-arc');
  assert.equal(workspace.validate().ok, true);
});

test('rebinding a VFX part to another generic VFX id drops the stale mapping', async (t) => {
  const bundle = fixtureBundle();
  bundle.palette.ramps = { ...bundle.palette.ramps, effect: ['#ffaa00', '#ffcc66', '#ffeeaa'] };
  bundle.palette.vfxRamps = { vfx_slash_after: 'effect', vfx_slash_arc: 'effect' };
  const { root } = await makeWorkspace(t, bundle);
  const workspace = await CharacterWorkspace.open(root);
  await workspace.upsertPart({
    id: 'slash-arc',
    slot: 'vfx',
    vfxId: 'vfx_slash_after',
    noOutline: true,
    raster: { default: { grid: ['1'], anchor: [0, 0] } },
  });
  await workspace.upsertPart({
    id: 'slash-arc',
    slot: 'vfx',
    vfxId: 'vfx_slash_arc',
    noOutline: true,
    raster: { default: { grid: ['1'], anchor: [0, 0] } },
  });
  const next = workspace.readBundle();
  assert.deepEqual(next.vfx, { vfx_slash_arc: 'slash-arc' });
  assert.equal(Object.hasOwn(next.vfx ?? {}, 'vfx_slash_after'), false);
  assert.equal(next.vfxParts?.['slash-arc']?.vfxId, 'vfx_slash_arc');
  assert.equal(workspace.validate().ok, true);
});

test('import_png resolves a VFX part through the base vfx ramp fallback when no VFX-specific binding exists', async (t) => {
  const bundle = fixtureBundle();
  bundle.vfxParts = {
    probe: {
      id: 'probe',
      slot: 'vfx',
      vfxId: 'vfx_slash_arc',
      noOutline: true,
      raster: { default: { grid: ['1'], anchor: [0, 0] } },
    },
  };
  bundle.vfx = { vfx_slash_arc: 'probe' };
  const { root } = await makeWorkspace(t, bundle);
  const workspace = await CharacterWorkspace.open(root);
  const result = await workspace.importPng('probe', encodePng(1, 1, Uint8Array.from([0xbf, 0xe7, 0xf5, 255])));
  assert.deepEqual(result.result, { width: 1, height: 1, grid: ['2'] });
});

test('import_png falls back to palette.materials.vfx when a VFX part has no vfxRamps entry', async (t) => {
  const bundle = fixtureBundle();
  bundle.palette.ramps = { ...bundle.palette.ramps, effect: ['#ffaa00', '#ffcc66', '#ffeeaa'] };
  bundle.palette.materials = { vfx: 'effect' };
  bundle.vfxParts = {
    probe: {
      id: 'probe',
      slot: 'vfx',
      vfxId: 'vfx_slash_arc',
      noOutline: true,
      raster: { default: { grid: ['1'], anchor: [0, 0] } },
    },
  };
  bundle.vfx = { vfx_slash_arc: 'probe' };
  const { root } = await makeWorkspace(t, bundle);
  const workspace = await CharacterWorkspace.open(root);
  const result = await workspace.importPng('probe', encodePng(1, 1, Uint8Array.from([0xff, 0xcc, 0x66, 255])));
  assert.deepEqual(result.result, { width: 1, height: 1, grid: ['2'] });
});

test('import_png maps rebound digits to their bound material and agrees with rendering', async (t) => {
  const bundle = fixtureBundle();
  bundle.palette.materials = { skin: 'skin' };
  bundle.parts = { ...bundle.parts, helmet: { ...bundle.parts.helmet!, symbols: { '2': 'skin' } } };
  const { root } = await makeWorkspace(t, bundle);
  const workspace = await CharacterWorkspace.open(root);
  const imported = await workspace.importPng('helmet', encodePng(1, 1, Uint8Array.from([0xc8, 0x96, 0x82, 255])));
  assert.deepEqual(imported.result, { width: 1, height: 1, grid: ['2'] });
  const { character } = compileV2Bundle(workspace.readBundle());
  const rgba = character.frames.idle!.frames[0]!.rgba;
  let rendered = false;
  for (let index = 0; index < rgba.length; index += 4) {
    if (rgba[index] === 0xc8 && rgba[index + 1] === 0x96 && rgba[index + 2] === 0x82 && rgba[index + 3] === 255) {
      rendered = true;
      break;
    }
  }
  assert.equal(rendered, true);
  await assert.rejects(
    () => workspace.importPng('helmet', encodePng(1, 1, Uint8Array.from([0xa0, 0xa0, 0xa0, 255]))),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'IMPORT_INPUT_INVALID',
  );
});

test('upserting an equipment part without a slot ramp fails validation and leaves files untouched', async (t) => {
  const bundle = fixtureBundle();
  delete (bundle.palette.slotRamps as Record<string, string>).chest;
  const { root } = await makeWorkspace(t, bundle);
  const workspace = await CharacterWorkspace.open(root);
  await assert.rejects(
    () => workspace.upsertPart(part('chest', 'chest', ['1'])),
    (error: unknown) => {
      assert.ok(error instanceof WorkspaceError);
      assert.equal(error.code, 'VALIDATION_FAILED');
      const details = error.details as { issues: Array<{ code: string; path: string }> };
      assert.ok(details.issues.some((issue) =>
        issue.code === 'V2_PALETTE_INVALID' && issue.path === '/palette/slotRamps/chest'));
      return true;
    },
  );
  assert.equal(workspace.revision, 1);
});
