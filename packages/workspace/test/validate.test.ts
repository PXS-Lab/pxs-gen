import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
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
  assert.equal(issue.severity, 'error');
  assert.equal(issue.row, 1);
  assert.match(issue.path, /grid\[1\]$/);
  assert.equal(result.ok, false);
  assert.deepEqual((bundle.parts.torso.representations['pxs-2d'] as Pxs2DRepresentation).grid, ['AA', 'A', 'AAA']);
});

test('malformed grids keep frozen GRID_RECT issues without additive checks', () => {
  for (const grid of ['AA', ['AA', 1]]) {
    const bundle = fixtureBundle();
    const representation = bundle.parts.torso.representations['pxs-2d'] as Pxs2DRepresentation;
    Object.assign(representation, { grid });
    const result = validateWorkspaceBundle(bundle);
    assert.equal(result.ok, false);
    assert.ok(result.issues.some((issue) => issue.code === 'GRID_RECT'));
    assert.ok(!result.issues.some((issue) => issue.code === 'RAGGED_ROW' || issue.code === 'UNKNOWN_SYMBOL' || issue.code === 'POSE_DRIFT'));
  }
});

test('UNKNOWN_SYMBOL reports the exact row, column, symbol and grid path', () => {
  const bundle = fixtureBundle();
  (bundle.parts.torso.representations['pxs-2d'] as Pxs2DRepresentation).grid = ['A??', 's '];
  const result = validateWorkspaceBundle(bundle);
  const issues = result.issues.filter((entry) => entry.code === 'UNKNOWN_SYMBOL');
  assert.equal(issues.length, 2);
  assert.equal(issues[0].severity, 'error');
  assert.equal(issues[0].row, 0);
  assert.equal(issues[0].col, 1);
  assert.equal(issues[0].symbol, '?');
  assert.match(issues[0].path, /grid\[0\]\[1\]$/);
  assert.equal(issues[1].row, 0);
  assert.equal(issues[1].col, 2);
  assert.match(issues[1].path, /grid\[0\]\[2\]$/);
  assert.equal(result.ok, false);
});

test('POSE_DRIFT reports size, anchor, bbox and palette as warnings in both modes', () => {
  const cases: Array<[string, (representation: Pxs2DRepresentation) => void, Record<string, unknown>]> = [
    ['size', (value) => { value.variants = { pose: { grid: ['AAA'] } }; }, {
      kind: 'size', base: { rows: 1, cols: 2 }, variant: { rows: 1, cols: 3 },
    }],
    ['anchor', (value) => {
      value.grid = ['AAA'];
      value.variants = { pose: { grid: ['AAA'], anchor: [1, 0] } };
    }, { kind: 'anchor', base: [0, 0], variant: [1, 0] }],
    ['bbox', (value) => {
      value.grid = ['AA', 'AA'];
      value.variants = { pose: { grid: ['.A', '..'] } };
    }, { kind: 'bbox', base: 4, variant: 1, overlap: 0.25 }],
    ['palette', (value) => {
      value.grid = ['AA', 'AA'];
      value.variants = { pose: { grid: ['As', 'AA'] } };
    }, { kind: 'palette', base: ['A'], variant: ['A', 's'] }],
  ];
  for (const [name, edit, details] of cases) {
    const bundle = fixtureBundle();
    edit(bundle.parts.torso.representations['pxs-2d'] as Pxs2DRepresentation);
    for (const strict of [false, true]) {
      const result = validateWorkspaceBundle(bundle, { strict });
      const issues = result.issues.filter((entry) => entry.code === 'POSE_DRIFT');
      assert.deepEqual(result.issues.map((entry) => entry.code), ['POSE_DRIFT'], `${name}/${strict}`);
      assert.equal(issues.length, 1);
      const issue = issues[0];
      assert.equal(issue.severity, 'warning');
      assert.equal(issue.variant, 'pose');
      assert.deepEqual(issue.details, details);
      assert.equal(result.ok, true);
    }
  }
});

test('POSE_DRIFT stays silent at the occupied-cell overlap threshold', () => {
  const bundle = fixtureBundle();
  const representation = bundle.parts.torso.representations['pxs-2d'] as Pxs2DRepresentation;
  representation.grid = ['AA'];
  representation.variants = { pose: { grid: ['A.'] } };
  for (const strict of [false, true]) {
    assert.deepEqual(validateWorkspaceBundle(bundle, { strict }).issues, []);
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

test('CharacterWorkspace.validate includes behavior tree vocabulary issues', async (t) => {
  const { root } = await makeWorkspace(t);
  await writeFile(join(root, 'bt.json'), JSON.stringify({
    schema: 'pxs-gen/bt/1',
    id: 'unknown.tree',
    root: { id: 'unknown.leaf', type: 'mystery', params: {} },
  }));
  const workspace = await CharacterWorkspace.open(root);
  const lenient = workspace.validate();
  assert.equal(lenient.ok, true);
  assert.ok(lenient.issues.some((issue) => issue.code === 'unknown_preserved' && issue.severity === 'warning'));
  const strict = workspace.validate({ strict: true });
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
