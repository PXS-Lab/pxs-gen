import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import type { CharacterBundle, Pxs2DRepresentation } from '@pxs-gen/protocol';
import { CharacterWorkspace, WorkspaceError, validateWorkspaceBundle } from '../src/index.ts';
import { fixtureBundle, makeWorkspace, part } from './fixtures.ts';

test('frozen GRID_RECT is relabeled RAGGED_ROW with the first mismatched row', () => {
  const bundle = fixtureBundle();
  (bundle.parts.torso.representations['pxs-2d'] as Pxs2DRepresentation).grid = ['AA', 'A', 'AAA'];
  const result = validateWorkspaceBundle(bundle);
  const issue = result.issues.find((entry) => entry.code === 'RAGGED_ROW');
  assert.ok(issue);
  assert.equal(issue.row, 1);
  assert.match(issue.path, /grid\[1\]$/);
  assert.equal(result.ok, false);
});

test('UNKNOWN_SYMBOL reports the exact row, column, symbol and grid path', () => {
  const bundle = fixtureBundle();
  (bundle.parts.torso.representations['pxs-2d'] as Pxs2DRepresentation).grid = ['A?', 's '];
  const issue = validateWorkspaceBundle(bundle).issues.find((entry) => entry.code === 'UNKNOWN_SYMBOL');
  assert.ok(issue);
  assert.equal(issue.row, 0);
  assert.equal(issue.col, 1);
  assert.equal(issue.symbol, '?');
  assert.match(issue.path, /grid\[0\]\[1\]$/);
});

test('POSE_DRIFT reports size, anchor, bbox and palette as warnings in both modes', () => {
  const cases: Array<[string, (representation: Pxs2DRepresentation) => void, string]> = [
    ['size', (value) => { value.variants = { pose: { grid: ['AAA'] } }; }, 'size'],
    ['anchor', (value) => { value.variants = { pose: { grid: ['AA'], anchor: [1, 0] } }; }, 'anchor'],
    ['bbox', (value) => {
      value.grid = ['AA', 'AA'];
      value.variants = { pose: { grid: ['..', '..'] } };
    }, 'bbox'],
    ['palette', (value) => {
      value.grid = ['AA', 'AA'];
      value.variants = { pose: { grid: ['As', 'AA'] } };
    }, 'palette'],
  ];
  for (const [name, edit, kind] of cases) {
    const bundle = fixtureBundle();
    edit(bundle.parts.torso.representations['pxs-2d'] as Pxs2DRepresentation);
    for (const strict of [false, true]) {
      const result = validateWorkspaceBundle(bundle, { strict });
      const issue = result.issues.find((entry) => {
        const details = entry.details;
        return entry.code === 'POSE_DRIFT' && typeof details === 'object' && details !== null && 'kind' in details && details.kind === kind;
      });
      assert.ok(issue, `${name}/${strict}`);
      assert.equal(issue.severity, 'warning');
    }
  }
});

test('unknown_preserved passes as a lenient warning and fails strict validation', () => {
  const bundle: CharacterBundle = fixtureBundle();
  bundle.parts.torso.extensions = { 'vendor.unknown': { enabled: true } };
  const lenient = validateWorkspaceBundle(bundle);
  assert.equal(lenient.ok, true);
  assert.ok(lenient.issues.some((issue) => issue.code === 'unknown_preserved' && issue.severity === 'warning'));
  const strict = validateWorkspaceBundle(bundle, { strict: true });
  assert.equal(strict.ok, false);
  assert.ok(strict.issues.some((issue) => issue.code === 'unknown_preserved' && issue.severity === 'error'));
});

test('mutation validation failure returns issues and performs zero writes', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const before = await readFile(`${root}/parts/torso.json`, 'utf8');
  await assert.rejects(
    () => workspace.upsertPart(part('broken', 'head', ['?'])),
    (error: unknown) => {
      assert.ok(error instanceof WorkspaceError);
      assert.equal(error.code, 'VALIDATION_FAILED');
      const details = error.details as { issues: Array<{ code: string }> };
      assert.ok(details.issues.some((issue) => issue.code === 'UNKNOWN_SYMBOL'));
      return true;
    },
  );
  assert.equal(await readFile(`${root}/parts/torso.json`, 'utf8'), before);
  assert.equal(workspace.revision, 1);
});
