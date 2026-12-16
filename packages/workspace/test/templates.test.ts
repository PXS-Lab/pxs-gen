import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  TEMPLATE_IDS,
  WorkspaceError,
  listTemplates,
  readTemplate,
  resolveTemplate,
} from '../src/index.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const STARTER_ROOT = join(REPO_ROOT, 'fixtures/starter-humanoid');

test('listTemplates registers starter-humanoid and every pro tier with paths and titles', () => {
  assert.deepEqual([...TEMPLATE_IDS], [
    'starter-humanoid',
    'pro-vanguard-48',
    'pro-vanguard-72',
    'pro-vanguard-128',
    'pro-vanguard-256',
  ]);
  assert.deepEqual(listTemplates(), [
    { id: 'starter-humanoid', tier: 16, title: 'Starter humanoid', path: '../../../fixtures/starter-humanoid/' },
    { id: 'pro-vanguard-48', tier: 48, title: 'Vanguard (sword and board)', path: '../../../fixtures/templates/pro-vanguard-48/' },
    { id: 'pro-vanguard-72', tier: 72, title: 'Vanguard (sword and board)', path: '../../../fixtures/templates/pro-vanguard-72/' },
    { id: 'pro-vanguard-128', tier: 128, title: 'Vanguard (sword and board)', path: '../../../fixtures/templates/pro-vanguard-128/' },
    { id: 'pro-vanguard-256', tier: 256, title: 'Vanguard (sword and board)', path: '../../../fixtures/templates/pro-vanguard-256/' },
  ]);
  assert.deepEqual(listTemplates().map(({ id }) => id), [...TEMPLATE_IDS]);
});

test('resolveTemplate returns the registry entry and refuses unknown ids with TEMPLATE_UNKNOWN', () => {
  const starter = resolveTemplate('starter-humanoid');
  assert.equal(starter.tier, 16);
  assert.equal(starter.path, '../../../fixtures/starter-humanoid/');
  assert.equal(resolveTemplate('pro-vanguard-256').tier, 256);

  for (const id of ['unknown', '', 'pro-vanguard-64']) {
    assert.throws(
      () => resolveTemplate(id),
      (error: unknown) => error instanceof WorkspaceError
        && error.code === 'TEMPLATE_UNKNOWN'
        && (error.details as { template?: string } | undefined)?.template === id,
    );
  }
});

test('readTemplate reads starter-humanoid files as utf-8 relative path content', async () => {
  const files = await readTemplate('starter-humanoid');
  assert.deepEqual(Object.keys(files).sort(), [
    'LICENSE-MANIFEST.json',
    'bt.json',
    'character.json',
    'parts/arms.json',
    'parts/head.json',
    'parts/legs.json',
    'parts/torso.json',
  ]);
  for (const [path, content] of Object.entries(files)) {
    assert.equal(content, await readFile(join(STARTER_ROOT, path), 'utf8'), path);
  }
});

test('readTemplate refuses unknown template ids with TEMPLATE_UNKNOWN', async () => {
  await assert.rejects(
    readTemplate('missing-template'),
    (error: unknown) => error instanceof WorkspaceError
      && error.code === 'TEMPLATE_UNKNOWN'
      && (error.details as { template?: string } | undefined)?.template === 'missing-template',
  );
});
