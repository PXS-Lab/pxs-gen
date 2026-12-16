import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { encodeAseprite } from '@pxs-gen/craft';
import type { BehaviorTreeSpec } from '@pxs-gen/runtime';
import type { ClipKeyframe, Pxs2DRepresentation } from '@pxs-gen/protocol';
import { CharacterWorkspace, WorkspaceError, type ClipFrameOp } from '../src/index.ts';
import { fixtureBundle, makeWorkspace, part } from './fixtures.ts';

function payload(workspace: CharacterWorkspace, id = 'torso'): Pxs2DRepresentation {
  return workspace.readBundle().parts[id].representations['pxs-2d'] as Pxs2DRepresentation;
}

test('region patch preserves spaces, erases with bang and applies anchorDelta atomically', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const result = await workspace.patchPartRegion(
    'torso',
    { row: 0, col: 0, rows: [' !'], boundsMode: 'strict', anchorDelta: { x: 1, y: -1 } },
    { expectedRevision: 1 },
  );
  assert.equal(result.revision, 2);
  assert.deepEqual(payload(workspace).grid, ['A.']);
  assert.deepEqual(payload(workspace).anchor, [1, -1]);
});

test('strict bounds refuse overflow while clip discards outside cells without growing', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  await assert.rejects(
    () => workspace.patchPartRegion('torso', { row: 0, col: 1, rows: ['AA'], boundsMode: 'strict' }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PATCH_BOUNDS',
  );
  await workspace.patchPartRegion('torso', { row: 0, col: 1, rows: ['AA'], boundsMode: 'clip' });
  assert.deepEqual(payload(workspace).grid, ['AA']);
  await assert.rejects(
    () => workspace.patchPartRegion('torso', { row: 0, col: 0, rows: [], boundsMode: 'strict' }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PATCH_SHAPE',
  );
});

test('anchor patch moves a base or variant anchor by one pixel', async (t) => {
  const bundle = fixtureBundle();
  const representation = bundle.parts.torso.representations['pxs-2d'] as Pxs2DRepresentation;
  representation.variants = { pose: { grid: ['A'], anchor: [2, 3] } };
  const { root } = await makeWorkspace(t, bundle);
  const workspace = await CharacterWorkspace.open(root);
  await workspace.patchPartAnchor('torso', { x: 1, y: 0 }, { variant: 'pose' });
  assert.deepEqual((payload(workspace).variants?.pose.anchor), [3, 3]);
  await workspace.patchPartAnchor('torso', { x: 0, y: 1 });
  assert.deepEqual(payload(workspace).anchor, [0, 1]);
});

test('upsert creates and replaces a part through the validation gate', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  await workspace.upsertPart(part('blade', 'head', ['A']));
  assert.deepEqual(payload(workspace, 'blade').grid, ['A']);
  await workspace.upsertPart(part('blade', 'head', ['AA']));
  assert.deepEqual(payload(workspace, 'blade').grid, ['AA']);
  const invalid = part('broken', 'head', ['?']);
  await assert.rejects(
    () => workspace.upsertPart(invalid),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'VALIDATION_FAILED',
  );
});

test('setTree validates and writes bt.json', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const tree: BehaviorTreeSpec = {
    schema: 'pxs-gen/bt/1',
    id: 'test.tree',
    root: { id: 'wait', type: 'wait', params: { durationMs: 10 } },
  };
  await workspace.setTree(tree);
  assert.deepEqual(workspace.tree, tree);
  await assert.rejects(
    () => workspace.setTree({ schema: 'pxs-gen/bt/1', id: 'bad', root: { id: 'x', type: 'wait' } }),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'VALIDATION_FAILED',
  );
});

test('clip insert, delete, reorder and duration changes emit time-offset warnings', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const frame = (durationMs: number): ClipKeyframe => ({ durationMs, sockets: {} });
  const inserted = await workspace.patchClip('idle', { op: 'insert_frame', index: 1, frame: frame(50) });
  assert.equal(inserted.warnings.filter((warning) => warning.code === 'TIME_OFFSET_CHANGED').length, 2);
  assert.deepEqual(workspace.readBundle().clips.idle.frames.map((entry) => entry.durationMs), [100, 50, 100]);

  await workspace.patchClip('idle', { op: 'set_duration', index: 0, durationMs: 120 });
  assert.deepEqual(workspace.readBundle().clips.idle.frames.map((entry) => entry.durationMs), [120, 50, 100]);
  await workspace.patchClip('idle', { op: 'reorder_frame', from: 2, to: 0 });
  assert.deepEqual(workspace.readBundle().clips.idle.frames.map((entry) => entry.durationMs), [100, 120, 50]);
  await workspace.patchClip('idle', { op: 'delete_frame', index: 1 });
  assert.deepEqual(workspace.readBundle().clips.idle.frames.map((entry) => entry.durationMs), [100, 50]);

  const one = await workspace.patchClip('idle', { op: 'delete_frame', index: 1 });
  assert.equal(one.warnings.length, 2);
  await assert.rejects(
    () => workspace.patchClip('idle', { op: 'delete_frame', index: 0 }),
    (error: unknown) =>
      error instanceof WorkspaceError &&
      error.code === 'VALIDATION_FAILED' &&
      typeof error.details === 'object' &&
      error.details !== null &&
      'issues' in error.details &&
      Array.isArray(error.details.issues) &&
      error.details.issues.some((issue: { code: string }) => issue.code === 'CLIP_SHAPE'),
  );
});

test('unknown clip ops reject without changing files or revision', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const before = workspace.readBundle();
  const beforeBytes = await readFile(`${root}/character.json`, 'utf8');
  await assert.rejects(
    () => workspace.patchClip('idle', { op: 'bogus' } as unknown as ClipFrameOp),
    (error: unknown) => error instanceof WorkspaceError && error.code === 'PATCH_SHAPE',
  );
  assert.equal(workspace.revision, 1);
  assert.deepEqual(workspace.readBundle(), before);
  assert.equal(await readFile(`${root}/character.json`, 'utf8'), beforeBytes);
});

test('import_aseprite adds new palette slots and keeps existing slot fields', async (t) => {
  const bundle = fixtureBundle();
  bundle.palette.slots.armor.tags = ['metal'];
  const { root } = await makeWorkspace(t, bundle);
  const workspace = await CharacterWorkspace.open(root);
  const bytes = encodeAseprite({
    width: 4,
    height: 4,
    layers: [{
      name: 'body',
      opacity: 255,
      blendMode: 0,
      visible: true,
      userData: { 'pxs.anchor': [0, 0], 'pxs.socket': 'root', 'pxs.part': 'torso' },
    }],
    frames: [{ durationMs: 100, cels: [] }],
    tags: [],
    palette: [
      { index: 0, rgba: [1, 2, 3, 255], name: 'armor.2' },
      { index: 1, rgba: [4, 5, 6, 255], name: 'newslot.2' },
    ],
  });
  await workspace.importAseprite(bytes);
  const read = workspace.readBundle();
  assert.deepEqual(read.palette.slots.armor, { baseColor: [1, 2, 3, 255], tags: ['metal'] });
  assert.deepEqual(read.palette.slots.newslot, { baseColor: [4, 5, 6, 255] });
});

test('facing clip operations only change the selected facing', async (t) => {
  const bundle = fixtureBundle();
  bundle.clips.idle.facingClips = {
    w: [
      { durationMs: 80, sockets: {} },
      { durationMs: 90, sockets: {} },
    ],
  };
  const { root } = await makeWorkspace(t, bundle);
  const workspace = await CharacterWorkspace.open(root);
  await workspace.patchClip('idle', { op: 'set_duration', index: 0, durationMs: 85, facing: 'w' });
  assert.equal(workspace.readBundle().clips.idle.frames[0].durationMs, 100);
  assert.equal(workspace.readBundle().clips.idle.facingClips?.w?.[0].durationMs, 85);
});
