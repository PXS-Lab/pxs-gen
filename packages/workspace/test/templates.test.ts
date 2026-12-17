import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { compileV2Character } from '@pxs-gen/pixel';
import { validateV2Bundle, type V2Bundle } from '@pxs-gen/protocol';

import {
  TEMPLATE_IDS,
  WorkspaceError,
  listTemplates,
  readTemplate,
  resolveTemplate,
} from '../src/index.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const STARTER_ROOT = join(REPO_ROOT, 'fixtures/starter-humanoid');

test('listTemplates registers only the humanoid-64 starter template without tier fields', () => {
  assert.deepEqual([...TEMPLATE_IDS], ['humanoid-64']);
  assert.deepEqual(listTemplates(), [
    { id: 'humanoid-64', title: 'Starter humanoid', path: '../../../fixtures/starter-humanoid/' },
  ]);
  assert.deepEqual(listTemplates().map(({ id }) => id), [...TEMPLATE_IDS]);
  assert.equal('tier' in listTemplates()[0], false);
});

test('resolveTemplate returns the registry entry and refuses unknown ids with TEMPLATE_UNKNOWN', () => {
  const starter = resolveTemplate('humanoid-64');
  assert.equal(starter.title, 'Starter humanoid');
  assert.equal(starter.path, '../../../fixtures/starter-humanoid/');
  for (const id of ['unknown', '', 'starter-humanoid', 'pro-vanguard-48']) {
    assert.throws(
      () => resolveTemplate(id),
      (error: unknown) => error instanceof WorkspaceError
        && error.code === 'TEMPLATE_UNKNOWN'
        && (error.details as { template?: string } | undefined)?.template === id,
    );
  }
});

test('readTemplate reads the complete self-contained starter bundle from humanoid-64', async () => {
  const files = await readTemplate('humanoid-64');
  assert.ok(Object.hasOwn(files, 'character.json'));
  for (const [path, content] of Object.entries(files)) {
    assert.equal(content, await readFile(join(STARTER_ROOT, path), 'utf8'), path);
  }
  const bundle = JSON.parse(files['character.json']!) as V2Bundle;
  assert.equal(bundle.schemaVersion, 'pxs-gen/2.0');
  assert.equal(bundle.id, 'starter-humanoid');
  assert.equal(bundle.base, 'humanoid-64');
  assert.equal(bundle.actionLib, '2.0.0');
  for (const slot of ['head', 'torso', 'bust', 'arms', 'legs', 'hair'] as const) {
    assert.ok(bundle.parts[slot], `starter bundle includes ${slot} raster`);
  }
  assert.deepEqual(validateV2Bundle(bundle), { ok: true, issues: [] });
  const character = compileV2Character(bundle);
  assert.deepEqual(character.diagnostics.filter((entry) => entry.severity === 'error'), []);
  assert.equal(Object.keys(character.frames).length, 28);
});

test('readTemplate refuses unknown template ids with TEMPLATE_UNKNOWN', async () => {
  await assert.rejects(
    readTemplate('starter-humanoid'),
    (error: unknown) => error instanceof WorkspaceError
      && error.code === 'TEMPLATE_UNKNOWN'
      && (error.details as { template?: string } | undefined)?.template === 'starter-humanoid',
  );
});
