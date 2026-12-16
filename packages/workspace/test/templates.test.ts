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

test('listTemplates registers only the single 64x64 starter template without tier fields', () => {
  assert.deepEqual([...TEMPLATE_IDS], ['starter-humanoid']);
  assert.deepEqual(listTemplates(), [
    { id: 'starter-humanoid', title: 'Starter humanoid', path: '../../../fixtures/starter-humanoid/' },
  ]);
  assert.deepEqual(listTemplates().map(({ id }) => id), [...TEMPLATE_IDS]);
  assert.equal('tier' in listTemplates()[0], false);
});

test('resolveTemplate returns the registry entry and refuses unknown ids with TEMPLATE_UNKNOWN', () => {
  const starter = resolveTemplate('starter-humanoid');
  assert.equal(starter.title, 'Starter humanoid');
  assert.equal(starter.path, '../../../fixtures/starter-humanoid/');
  for (const id of ['unknown', '', 'legacy-template-48', 'legacy-template-256']) {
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
  assert.ok(Object.hasOwn(files, 'character.json'));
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
