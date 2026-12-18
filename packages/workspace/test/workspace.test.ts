import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { previewWorkspaceReadOnly } from '../src/index.ts';
import { fixtureBundle } from './fixtures.ts';

test('previewWorkspaceReadOnly reads a bundle without creating .pxs-gen and defaults revision to 1', async (t: TestContext) => {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-readonly-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, 'character.json'), JSON.stringify(fixtureBundle()), 'utf8');

  const first = await previewWorkspaceReadOnly(root, { actionId: 'idle' });
  assert.equal(first.manifest.revision, 1);
  assert.equal(existsSync(join(root, '.pxs-gen')), false);

  mkdirSync(join(root, '.pxs-gen'));
  writeFileSync(
    join(root, '.pxs-gen', 'revision.json'),
    JSON.stringify({ schema: 'pxs-gen/workspace/1', revision: 7 }),
    'utf8',
  );
  const second = await previewWorkspaceReadOnly(root, { actionId: 'idle' });
  assert.equal(second.manifest.revision, 7);
});
