import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { canonicalStringify } from '@pxs-gen/protocol';
import { BakedCharacterBank, bakeCharacter } from '@pxs-gen/pixel';
import { CharacterWorkspace, readBakedBuild, writeBuild } from '../src/index.ts';
import { makeWorkspace } from './fixtures.ts';

test('build writes canonical source JSON and a baked envelope accepted by BakedCharacterBank', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const out = `${root}/build`;
  const paths = await writeBuild(workspace, out);
  assert.equal(await readFile(paths.source, 'utf8'), canonicalStringify(workspace.readBundle()));

  const restored = await readBakedBuild(paths.baked);
  const expected = bakeCharacter(workspace.readBundle(), [{}, { facing: 'e' }, { facing: 'w' }]);
  assert.equal(restored.contentHash, expected.contentHash);
  assert.deepEqual(restored.variants.map((variant) => variant.compileHash), expected.variants.map((variant) => variant.compileHash));
  const bank = new BakedCharacterBank(restored);
  const expectedBank = new BakedCharacterBank(expected);
  assert.deepEqual(bank.compileHashes, expectedBank.compileHashes);
  for (const facing of [undefined, 'e', 'w'] as const) {
    assert.deepEqual(
      bank.getFrame('idle', 1, facing ? { facing } : undefined).rgba,
      expectedBank.getFrame('idle', 1, facing ? { facing } : undefined).rgba,
    );
  }
  assert.ok(restored.variants[0].character.atlas.rgba instanceof Uint8ClampedArray);
  assert.ok(restored.variants[0].character.frames.idle[0].rgba instanceof Uint8ClampedArray);
});
