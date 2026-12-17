import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

import {
  REPO_ROOT,
  SHOWCASE_OUTPUT,
  SHOWCASE_SOURCES,
  checkViewerShowcase,
  generateViewerShowcase,
  renderShowcaseModule,
} from './generate-viewer-showcase.ts';
import {
  createHumanoid64WhiteboxBundle,
  validateV2Bundle,
} from '../packages/protocol/src/index.ts';

test('generated showcase module matches committed file and seven-entry order', () => {
  const text = readFileSync(SHOWCASE_OUTPUT, 'utf8');
  assert.equal(text, renderShowcaseModule());
  assert.equal(text, generateViewerShowcase());
  assert.deepEqual(
    SHOWCASE_SOURCES.map((entry) => entry.id),
    ['humanoid-64', 'starter-humanoid', 'knight', 'mage', 'rogue', 'engineer', 'archer'],
  );
  assert.deepEqual(
    SHOWCASE_SOURCES.map((entry) => entry.label),
    ['Whitebox', 'Starter', 'Knight', 'Mage', 'Rogue', 'Engineer', 'Archer'],
  );
  assert.match(text, /createHumanoid64WhiteboxBundle/);
  assert.match(text, /SHOWCASE_ENTRIES/);
  assert.doesNotMatch(text, /\bfetch\s*\(|XMLHttpRequest|WebSocket|node:/);
  for (const source of SHOWCASE_SOURCES) {
    assert.ok(text.includes(`id: '${source.id}'`), `${source.id} is generated`);
    if ('path' in source && source.path) {
      const raw = JSON.parse(readFileSync(resolve(REPO_ROOT, source.path), 'utf8')) as {
        id: string;
      };
      assert.equal(raw.id, source.id);
      assert.equal(validateV2Bundle(raw).ok, true, source.path);
    }
  }
  assert.equal(validateV2Bundle(createHumanoid64WhiteboxBundle()).ok, true);
});

test('--check reports drift and the real script exits 0 when in sync', () => {
  assert.deepEqual(checkViewerShowcase(), []);
  assert.deepEqual(checkViewerShowcase(`${renderShowcaseModule()}// drift\n`), ['showcase.js']);

  const scriptPath = resolve(REPO_ROOT, 'scripts/generate-viewer-showcase.ts');
  const result = spawnSync(process.execPath, [scriptPath, '--check'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});
