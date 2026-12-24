import assert from 'node:assert/strict';
import test from 'node:test';

import { readmeBody } from '../../../scripts/build-release-packages.ts';

const REQUIRED_FRAGMENTS = [
  'ref',
  'rig pack',
  '--base',
  'rig starter',
  'rig inspect',
  'rig vfx-bank',
  'preview --bundle',
  '--dir',
  '--out-html',
  'export',
] as const;

test('staged CLI README names PXS-Rig and documents every CLI subcommand', () => {
  const readme = readmeBody();
  assert.match(readme, /\bPXS-Rig\b/);
  assert.doesNotMatch(readme, /NB3-Rig/);
  for (const fragment of REQUIRED_FRAGMENTS) {
    assert.ok(readme.includes(fragment), `CLI README must mention "${fragment}"`);
  }
});
