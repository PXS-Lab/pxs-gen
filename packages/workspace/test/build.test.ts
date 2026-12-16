import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';

import { canonicalStringify } from '@pxs-gen/protocol';
import { compileV2Character, diagnoseV2Character } from '@pxs-gen/pixel';
import { CharacterWorkspace, WorkspaceError, readBuild, writeBuild } from '../src/index.ts';
import { makeWorkspace } from './fixtures.ts';

test('build writes canonical source JSON and a deterministic v2 build compiled at 64x64', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const out = join(root, 'build');
  const paths = await writeBuild(workspace, out);
  assert.equal(await readFile(paths.source, 'utf8'), canonicalStringify(workspace.readBundle()));

  const compiled = compileV2Character(workspace.readBundle(), { facing: 'e' });
  const expectedDiagnostics = diagnoseV2Character(compiled);
  const restored = await readBuild(paths.build);
  assert.equal(restored.schema, 'pxs-gen/build/2.0');
  assert.equal(restored.baseId, 'humanoid-64');
  assert.equal(restored.actionLib, '1.0.0');
  assert.equal(restored.canvas, 64);
  assert.equal(restored.groundY, 50);
  assert.equal(restored.facing, 'e');
  assert.equal(restored.hideEquipment, false);
  assert.equal(restored.contentHash, compiled.contentHash);
  assert.deepEqual(restored.diagnostics, expectedDiagnostics);
  assert.deepEqual(restored.frames.idle.loop, compiled.frames.idle.loop);
  assert.equal(restored.frames.idle.frames.length, compiled.frames.idle.frames.length);
  for (const [actionId, entry] of Object.entries(compiled.frames)) {
    assert.equal(restored.frames[actionId].loop, entry.loop);
    entry.frames.forEach((frame, index) => {
      const stored = restored.frames[actionId].frames[index];
      assert.equal(stored.actionId, actionId);
      assert.equal(stored.frameIndex, frame.frameIndex);
      assert.equal(stored.width, 64);
      assert.equal(stored.height, 64);
      assert.equal(stored.durationMs, frame.durationMs);
      assert.equal(stored.requestedPose, frame.requestedPose);
      assert.equal(stored.resolvedPose, frame.resolvedPose);
      assert.equal(Buffer.from(stored.rgba, 'base64').length, 64 * 64 * 4);
      assert.deepEqual(
        [...Buffer.from(stored.rgba, 'base64')],
        [...frame.rgba],
      );
    });
  }

  const secondOut = join(root, 'build-again');
  const second = await writeBuild(workspace, secondOut);
  assert.equal(await readFile(paths.source, 'utf8'), await readFile(second.source, 'utf8'));
  assert.equal(await readFile(paths.build, 'utf8'), await readFile(second.build, 'utf8'));
});

test('readBuild refuses malformed envelopes and unsupported schemas', async (t) => {
  const { root } = await makeWorkspace(t);
  const badJson = join(root, 'bad.json');
  await writeFile(badJson, '{', 'utf8');
  await assert.rejects(() => readBuild(badJson), (error: unknown) =>
    error instanceof WorkspaceError && error.code === 'WORKSPACE_INVALID');
  const legacy = join(root, 'legacy.json');
  await writeFile(legacy, JSON.stringify({ schema: 'pxs-gen/baked-json/1', baked: {} }), 'utf8');
  await assert.rejects(() => readBuild(legacy), (error: unknown) =>
    error instanceof WorkspaceError && error.code === 'WORKSPACE_INVALID');
  const missing = join(root, 'missing.json');
  await assert.rejects(() => readBuild(missing), (error: unknown) =>
    error instanceof WorkspaceError && error.code === 'WORKSPACE_INVALID');
});
