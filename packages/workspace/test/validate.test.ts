import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { CharacterWorkspace, WorkspaceError, validateWorkspaceBundle } from '../src/index.ts';
import { fixtureBundle, makeWorkspace, part, workspaceFiles, writeWorkspaceFiles } from './fixtures.ts';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('validateWorkspaceBundle accepts a self-contained v2 bundle', () => {
  const result = validateWorkspaceBundle(fixtureBundle());
  assert.deepEqual(result, { ok: true, issues: [] });
});

test('legacy schema and legacy bundle fields report v2 codes with JSON Pointers', () => {
  const legacySchema = validateWorkspaceBundle({ ...fixtureBundle(), schemaVersion: 'pxs-gen/1.0' } as never);
  assert.equal(legacySchema.ok, false);
  assert.ok(legacySchema.issues.some((issue) =>
    issue.code === 'V2_SCHEMA_UNSUPPORTED' && issue.path === '/schemaVersion'));

  const legacyFields = validateWorkspaceBundle({
    ...fixtureBundle(),
    clips: { idle: { frames: [] } },
    actions: {},
  } as never);
  assert.equal(legacyFields.ok, false);
  assert.ok(legacyFields.issues.some((issue) =>
    issue.code === 'V2_FIELD_FORBIDDEN' && issue.path === '/clips'));
  assert.ok(legacyFields.issues.some((issue) =>
    issue.code === 'V2_FIELD_FORBIDDEN' && issue.path === '/actions'));
});

test('invalid raster symbols and missing slot ramps report exact v2 pointers', () => {
  const bundle = fixtureBundle();
  bundle.parts.helmet!.raster.default.grid = ['0'];
  const symbol = validateWorkspaceBundle(bundle);
  assert.equal(symbol.ok, false);
  assert.ok(symbol.issues.some((issue) =>
    issue.code === 'V2_RASTER_INVALID' && issue.path === '/parts/helmet/raster/default/grid/0'));

  const ramps = fixtureBundle();
  delete (ramps.palette.slotRamps as Record<string, string>).helmet;
  const missingRamp = validateWorkspaceBundle(ramps);
  assert.equal(missingRamp.ok, false);
  assert.ok(missingRamp.issues.some((issue) =>
    issue.code === 'V2_PALETTE_INVALID' && issue.path === '/palette/slotRamps/helmet'));
});

test('CharacterWorkspace.validate reads the current v2 bundle without mutating it', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const before = await readFile(join(root, 'character.json'), 'utf8');
  const result = workspace.validate();
  assert.deepEqual(result, { ok: true, issues: [] });
  assert.equal(workspace.revision, 1);
  assert.equal(await readFile(join(root, 'character.json'), 'utf8'), before);

  const invalidRoot = await mkdtemp(join(tmpdir(), 'pxs-workspace-invalid-'));
  t.after(() => rm(invalidRoot, { recursive: true, force: true }));
  await writeWorkspaceFiles(invalidRoot, workspaceFiles({ ...fixtureBundle(), schemaVersion: 'pxs-gen/1.0' } as never));
  const invalid = await CharacterWorkspace.open(invalidRoot);
  const validation = invalid.validate();
  assert.equal(validation.ok, false);
  assert.ok(validation.issues.some((issue) => issue.code === 'V2_SCHEMA_UNSUPPORTED'));
});

test('mutation validation failure returns v2 issues and performs zero writes', async (t) => {
  const { root } = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const before = await readFile(join(root, 'character.json'), 'utf8');
  await assert.rejects(
    () => workspace.upsertPart(part('chest', 'chest', ['0'])),
    (error: unknown) => {
      assert.ok(error instanceof WorkspaceError);
      assert.equal(error.code, 'VALIDATION_FAILED');
      const details = error.details as { issues: Array<{ code: string; path: string }> };
      assert.ok(details.issues.some((issue) => issue.code === 'V2_RASTER_INVALID' && issue.path === '/parts/chest/raster/default/grid/0'));
      return true;
    },
  );
  assert.equal(await readFile(join(root, 'character.json'), 'utf8'), before);
  assert.equal(workspace.revision, 1);
});
