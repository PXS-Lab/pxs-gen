import assert from 'node:assert/strict';
import test from 'node:test';

import { CharacterWorkspace } from '../src/index.ts';
import { conceptBundle, fixtureBundle, makeWorkspace, staticConceptBundle } from './fixtures.ts';

test('auditCraft returns a read-only bundle craft audit', async (t) => {
  const { root } = await makeWorkspace(t, conceptBundle());
  const workspace = await CharacterWorkspace.open(root);
  const before = workspace.readBundle();
  const audit = workspace.auditCraft();
  assert.equal(audit.schema, 'pxs-gen/craft-bundle-audit/1');
  assert.equal(audit.passed, true);
  assert.equal(audit.actions.idle.passed, true);
  assert.equal(workspace.revision, 1);
  assert.deepEqual(workspace.readBundle(), before);

  const filtered = workspace.auditCraft({ actions: ['idle'] });
  assert.deepEqual(Object.keys(filtered.actions), ['idle']);
});

test('validate with craft reports the audit and flips ok when craft fails', async (t) => {
  const { root: goodRoot } = await makeWorkspace(t, conceptBundle());
  const good = await CharacterWorkspace.open(goodRoot);
  const goodValidation = good.validate({ strict: true, craft: true });
  assert.equal(goodValidation.ok, true);
  assert.equal(goodValidation.craft?.passed, true);
  assert.equal(good.revision, 1);

  const { root: badRoot } = await makeWorkspace(t, fixtureBundle());
  const bad = await CharacterWorkspace.open(badRoot);
  const withoutCraft = bad.validate();
  assert.equal(withoutCraft.ok, true);
  assert.equal('craft' in withoutCraft, false);
  const badValidation = bad.validate({ craft: true });
  assert.equal(badValidation.ok, false);
  assert.equal(badValidation.craft?.passed, false);
  assert.ok(Object.values(badValidation.craft?.actions ?? {}).some((action) => !action.passed));
});

test('auditCraft rejects static frame sequences through the sequence gate', async (t) => {
  const { root } = await makeWorkspace(t, staticConceptBundle());
  const workspace = await CharacterWorkspace.open(root);
  const audit = workspace.auditCraft();
  assert.equal(audit.passed, false);
  assert.equal(audit.actions.idle.sequence.gate, 'fail');
  assert.ok(audit.actions.idle.failures.some((failure) => failure.code === 'CRAFT_STATIC_FRAMES'));
});
