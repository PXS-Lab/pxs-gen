import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { mkdirSync, copyFileSync, cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

import { canonicalStringify, RIG_PROFILES } from '@pxs-gen/pipeline';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const CLI_BIN = join(REPO_ROOT, 'packages/cli/src/bin.ts');
const PIPELINE_RIGS = join(REPO_ROOT, 'packages/pipeline/rigs');
const RIGS_MANIFEST = join(PIPELINE_RIGS, 'rigs-manifest.json');
const VFX_BANK_SOURCE = join(REPO_ROOT, 'packages/pipeline/vfx/vfx-bank.json');

type CliChild = SpawnSyncReturns<string>;

function runCli(args: readonly string[], cwd = REPO_ROOT): CliChild {
  const child = spawnSync(process.execPath, [CLI_BIN, ...args], { cwd, encoding: 'utf8' });
  assert.ifError(child.error);
  return child;
}

function runNode(script: string, args: readonly string[], cwd: string): CliChild {
  const child = spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });
  assert.ifError(child.error);
  return child;
}

function parseError(stderr: string): { code: string; message: string } {
  const error = JSON.parse(stderr) as { code: string; message: string };
  assert.equal(typeof error.code, 'string');
  assert.equal(typeof error.message, 'string');
  return error;
}

function assertSuccess<T = unknown>(child: CliChild): T {
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const result = JSON.parse(child.stdout) as T;
  assert.equal(child.stdout, `${canonicalStringify(result)}\n`);
  return result;
}

function makeTemp(t: TestContext, prefix: string): string {
  const root = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

interface ManifestRig {
  id: string;
  profile: string;
  label: string;
  data: string;
}

interface StarterEntry {
  id: string;
  profile: string;
  label: string;
  cell: number;
  actions: string[];
  directions: string[];
}

function expectedStarters(): StarterEntry[] {
  const manifest = JSON.parse(readFileSync(RIGS_MANIFEST, 'utf8')) as { rigs: ManifestRig[] };
  return manifest.rigs.map((rig) => {
    const dataPath = join(PIPELINE_RIGS, rig.data.replace(/^\.\//, ''));
    const bundle = JSON.parse(readFileSync(dataPath, 'utf8')) as {
      cell: number;
      actions: Record<string, unknown>;
    };
    const profile = RIG_PROFILES[rig.profile as keyof typeof RIG_PROFILES];
    assert.ok(profile, `missing profile ${rig.profile}`);
    return {
      id: rig.id,
      profile: rig.profile,
      label: rig.label,
      cell: bundle.cell,
      actions: Object.keys(bundle.actions).sort(),
      directions: [...profile.directions.codes],
    };
  });
}

test('rig starter --list returns all 9 built-in starters with required fields', () => {
  const result = assertSuccess<StarterEntry[]>(runCli(['rig', 'starter', '--list']));
  const expected = expectedStarters();
  assert.equal(result.length, 9);
  assert.deepEqual(result, expected);
  for (const entry of result) {
    assert.deepEqual(Object.keys(entry).sort(), ['actions', 'cell', 'directions', 'id', 'label', 'profile']);
    assert.ok(entry.actions.length > 0);
    assert.ok(entry.directions.length > 0);
  }
  assert.deepEqual(result.map((entry) => entry.id), [
    'side_chibi_64_mvp',
    'cozy_48_pilot',
    'studio_64_pilot',
    'cozy_48_iso8',
    'studio_64_iso8',
    'chibi_32_iso8',
    'heroic_128_pilot',
    'heroic_256_pilot',
    'quad_pet_64_shiba',
  ]);
});

test('rig starter file mode writes .json and .pxsrig outputs exactly', (t) => {
  const root = makeTemp(t, 'pxs-cli-starter-file-');
  const source = readFileSync(join(PIPELINE_RIGS, 'side_chibi_64_mvp', 'rig.json'));
  const outJson = join(root, 'nested', 'starter.json');
  const result = assertSuccess<{ id: string; profile: string; out: string; bytes: number; vfxOut?: string }>(
    runCli(['rig', 'starter', '--id', 'side_chibi_64_mvp', '--out', outJson]),
  );
  assert.deepEqual(result, {
    id: 'side_chibi_64_mvp',
    profile: 'side_chibi_64',
    out: outJson,
    bytes: source.byteLength,
  });
  assert.deepEqual(readFileSync(outJson), source);
  assert.equal(existsSync(join(dirname(outJson), 'vfx-bank.json')), false);

  const outPxsrig = join(root, 'starter.pxsrig');
  const second = assertSuccess<{ id: string; profile: string; out: string; bytes: number }>(
    runCli(['rig', 'starter', '--id', 'side_chibi_64_mvp', '--out', outPxsrig]),
  );
  assert.equal(second.out, outPxsrig);
  assert.equal(second.bytes, source.byteLength);
  assert.deepEqual(readFileSync(outPxsrig), source);
});

test('rig starter directory mode writes <out>/rig.json', (t) => {
  const root = makeTemp(t, 'pxs-cli-starter-dir-');
  const outDir = join(root, 'starter-out');
  const source = readFileSync(join(PIPELINE_RIGS, 'studio_64_pilot', 'rig.json'));
  const result = assertSuccess<{ id: string; profile: string; out: string; bytes: number; vfxOut?: string }>(
    runCli(['rig', 'starter', '--id', 'studio_64_pilot', '--out', outDir]),
  );
  const expectedOut = join(outDir, 'rig.json');
  assert.deepEqual(result, {
    id: 'studio_64_pilot',
    profile: 'studio_64',
    out: expectedOut,
    bytes: source.byteLength,
  });
  assert.deepEqual(readFileSync(expectedOut), source);
  assert.equal(existsSync(join(outDir, 'vfx-bank.json')), false);
});

test('rig starter --with-vfx writes a sibling vfx-bank.json in file and directory modes', (t) => {
  const root = makeTemp(t, 'pxs-cli-starter-vfx-');
  const vfxSource = readFileSync(VFX_BANK_SOURCE);

  const fileOut = join(root, 'file-mode', 'custom.pxsrig');
  const fileResult = assertSuccess<{
    id: string;
    profile: string;
    out: string;
    bytes: number;
    vfxOut?: string;
  }>(runCli(['rig', 'starter', '--id', 'cozy_48_pilot', '--out', fileOut, '--with-vfx']));
  const fileRigSource = readFileSync(join(PIPELINE_RIGS, 'cozy_48_pilot', 'rig.json'));
  const fileVfxOut = join(dirname(fileOut), 'vfx-bank.json');
  assert.deepEqual(fileResult, {
    id: 'cozy_48_pilot',
    profile: 'cozy_48',
    out: fileOut,
    bytes: fileRigSource.byteLength,
    vfxOut: fileVfxOut,
  });
  assert.deepEqual(readFileSync(fileOut), fileRigSource);
  assert.deepEqual(readFileSync(fileVfxOut), vfxSource);

  const dirOut = join(root, 'dir-mode');
  const dirResult = assertSuccess<{
    id: string;
    profile: string;
    out: string;
    bytes: number;
    vfxOut?: string;
  }>(runCli(['rig', 'starter', '--id', 'quad_pet_64_shiba', '--out', dirOut, '--with-vfx']));
  const rigSource = readFileSync(join(PIPELINE_RIGS, 'quad_pet_64_shiba', 'rig.json'));
  assert.deepEqual(dirResult, {
    id: 'quad_pet_64_shiba',
    profile: 'quad_pet_64',
    out: join(dirOut, 'rig.json'),
    bytes: rigSource.byteLength,
    vfxOut: join(dirOut, 'vfx-bank.json'),
  });
  assert.deepEqual(readFileSync(join(dirOut, 'rig.json')), rigSource);
  assert.deepEqual(readFileSync(join(dirOut, 'vfx-bank.json')), vfxSource);
});

test('rig starter exits 2 for an unknown id and writes nothing', (t) => {
  const root = makeTemp(t, 'pxs-cli-starter-unknown-');
  const out = join(root, 'missing.json');
  const child = runCli(['rig', 'starter', '--id', 'not_a_starter', '--out', out]);
  assert.equal(child.status, 2, child.stderr || child.stdout);
  assert.equal(child.stdout, '');
  const error = parseError(child.stderr);
  assert.equal(error.code, 'INPUT_INVALID');
  assert.match(error.message, /unknown starter "not_a_starter"/);
  assert.equal(existsSync(out), false);
});

test('rig starter resolves assets from a staged dist-packages/cli layout', (t) => {
  const root = makeTemp(t, 'pxs-cli-starter-staged-');
  const packageRoot = join(root, 'dist-packages', 'cli');
  const distDir = join(packageRoot, 'dist');
  cpSync(join(REPO_ROOT, 'packages/cli/src'), join(distDir, 'cli', 'src'), { recursive: true });
  cpSync(PIPELINE_RIGS, join(distDir, 'rigs'), { recursive: true });
  mkdirSync(join(distDir, 'vfx'), { recursive: true });
  copyFileSync(VFX_BANK_SOURCE, join(distDir, 'vfx', 'vfx-bank.json'));
  writeFileSync(join(packageRoot, 'package.json'), `${JSON.stringify({ type: 'module' })}\n`);
  symlinkSync(join(REPO_ROOT, 'packages/cli/node_modules'), join(packageRoot, 'node_modules'), 'dir');
  const stagedBin = join(distDir, 'cli', 'src', 'bin.ts');

  const checkoutList = assertSuccess<StarterEntry[]>(runCli(['rig', 'starter', '--list']));
  const stagedList = assertSuccess<StarterEntry[]>(runNode(stagedBin, ['rig', 'starter', '--list'], root));
  assert.deepEqual(stagedList, checkoutList);

  const outDir = join(root, 'staged-out');
  const source = readFileSync(join(PIPELINE_RIGS, 'chibi_32_iso8', 'rig.json'));
  const result = assertSuccess<{
    id: string;
    profile: string;
    out: string;
    bytes: number;
    vfxOut?: string;
  }>(
    runNode(
      stagedBin,
      ['rig', 'starter', '--id', 'chibi_32_iso8', '--out', outDir, '--with-vfx'],
      root,
    ),
  );
  assert.deepEqual(result, {
    id: 'chibi_32_iso8',
    profile: 'chibi_32_iso8',
    out: join(outDir, 'rig.json'),
    bytes: source.byteLength,
    vfxOut: join(outDir, 'vfx-bank.json'),
  });
  assert.deepEqual(readFileSync(join(outDir, 'rig.json')), source);
  assert.deepEqual(readFileSync(join(outDir, 'vfx-bank.json')), readFileSync(VFX_BANK_SOURCE));
});
