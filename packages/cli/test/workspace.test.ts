import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { canonicalStringify } from '@pxs-gen/protocol';
import type { V2Bundle } from '@pxs-gen/protocol';
import { CharacterWorkspace, readBuild } from '@pxs-gen/workspace';
import type { WorkspaceValidation } from '@pxs-gen/workspace';

import { fixtureBundle, part, workspaceFiles } from '../../workspace/test/fixtures.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');

async function makeWorkspace(t: TestContext, bundle: V2Bundle = fixtureBundle()): Promise<string> {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-workspace-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  await CharacterWorkspace.create(root, workspaceFiles(bundle));
  return root;
}

function runCli(args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function parseError(stderr: string): { code: string; message: string; details: unknown } {
  const error = JSON.parse(stderr) as { code: string; message: string; details: unknown };
  assert.equal(typeof error.code, 'string');
  assert.equal(typeof error.message, 'string');
  assert.ok(Object.hasOwn(error, 'details'));
  return error;
}

function assertSuccess(child: SpawnSyncReturns<string>): unknown {
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const result: unknown = JSON.parse(child.stdout);
  assert.equal(child.stdout, `${canonicalStringify(result)}\n`);
  return result;
}

function overflowBundle(): V2Bundle {
  const bundle = fixtureBundle();
  return {
    ...bundle,
    palette: {
      ...bundle.palette,
      ramps: { ...bundle.palette.ramps, blade: ['#8899aa', '#aabbcc', '#ccddee'] },
      slotRamps: { ...bundle.palette.slotRamps, weapon: 'blade' },
    },
    parts: {
      ...bundle.parts,
      weapon: part('blade', 'weapon', Array.from({ length: 64 }, () => '1'.repeat(64)), [0, 0]),
    },
    equipment: { ...bundle.equipment, weapon: 'blade' },
  };
}

test('removed and unknown CLI commands return USAGE', () => {
  for (const command of ['slice', 'import', 'guide', 'checkpoint', 'undo', 'unknown-command']) {
    const child = runCli([command]);
    assert.equal(child.status, 1, `${command}: ${child.stderr}`);
    assert.equal(child.stdout, '');
    assert.equal(parseError(child.stderr).code, 'USAGE', command);
  }
});

test('validate reports v2 shape diagnostics and strict compilation diagnostics', async (t) => {
  const root = await makeWorkspace(t);
  assert.deepEqual(assertSuccess(runCli(['validate', root])), { ok: true, issues: [] });
  assert.deepEqual(assertSuccess(runCli(['validate', root, '--strict'])), { ok: true, issues: [] });

  writeFileSync(join(root, 'character.json'), JSON.stringify({ ...fixtureBundle(), clips: {} }));
  const invalid = runCli(['validate', root]);
  assert.equal(invalid.status, 3, invalid.stderr);
  const validation = JSON.parse(invalid.stdout) as WorkspaceValidation;
  assert.equal(validation.ok, false);
  assert.ok(validation.issues.some((issue) => issue.code === 'V2_FIELD_FORBIDDEN'));

  const overflowRoot = await makeWorkspace(t, overflowBundle());
  const strictOverflow = runCli(['validate', overflowRoot, '--strict']);
  assert.equal(strictOverflow.status, 3, strictOverflow.stderr);
  const strictValidation = JSON.parse(strictOverflow.stdout) as WorkspaceValidation;
  assert.ok(strictValidation.issues.some((issue) => issue.code === 'EDGE_OVERFLOW'));
});

test('render writes a deterministic frame PNG and spatial manifest', async (t) => {
  const root = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const expected = workspace.renderPreview({ actionId: 'idle', frameIndex: 0 });
  const out = join(root, 'previews', 'idle-0.png');
  const manifest = assertSuccess(runCli([
    'render', root, '--action', 'idle', '--frame', '0', '--out', out,
  ])) as { schema: string; actionId: string; frameIndex: number };
  assert.deepEqual(manifest, expected.manifest);
  assert.equal(manifest.schema, 'pxs-gen/spatial-manifest/2.0');
  assert.equal(manifest.actionId, 'idle');
  assert.equal(manifest.frameIndex, 0);
  assert.deepEqual(readFileSync(out), Buffer.from(expected.png));
});

test('build writes deterministic source and build artifacts', async (t) => {
  const root = await makeWorkspace(t);
  const workspace = await CharacterWorkspace.open(root);
  const out = join(root, 'build');
  const built = assertSuccess(runCli(['build', root, '--out', out])) as { source: string; build: string };
  assert.equal(readFileSync(built.source, 'utf8'), canonicalStringify(workspace.readBundle()));
  const artifact = await readBuild(built.build);
  assert.equal(artifact.schema, 'pxs-gen/build/2.0');
  assert.equal(artifact.canvas, 64);
  assert.equal(artifact.groundY, 50);
});
