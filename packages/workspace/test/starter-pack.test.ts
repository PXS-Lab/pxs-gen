import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { access, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { simulateBehaviorTree } from '@pxs-gen/runtime';
import { CharacterWorkspace, writeBuild } from '../src/index.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PACK_ROOT = join(REPO_ROOT, 'fixtures/starter-humanoid');
const IMAGE_EXTENSIONS: Record<string, true> = {
  '.jpg': true, '.jpeg': true, '.webp': true, '.gif': true, '.bmp': true,
  '.tif': true, '.tiff': true, '.ico': true, '.avif': true, '.svg': true,
};

interface ManifestFile {
  path: string;
  assetId: string;
  source: string;
  license: string;
  sha256: string;
  notes: string;
}

interface LicenseManifest {
  schema: string;
  packId: string;
  license: string;
  author: string;
  provenance: string;
  attestation: string;
  files: ManifestFile[];
}

async function listFiles(root: string, relative = ''): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(join(root, relative), { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
  const files: string[] = [];
  for (const entry of entries) {
    const path = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...await listFiles(root, path));
    else if (entry.isFile()) files.push(path);
  }
  return files.sort();
}

async function packFiles(): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  for (const path of await listFiles(PACK_ROOT)) {
    if (path === 'LICENSE-MANIFEST.json') continue;
    files[path] = await readFile(join(PACK_ROOT, path), 'utf8');
  }
  return files;
}

test('starter manifest covers every pack file with matching fresh MIT provenance', async () => {
  const manifest = JSON.parse(await readFile(join(PACK_ROOT, 'LICENSE-MANIFEST.json'), 'utf8')) as LicenseManifest;
  assert.equal(manifest.schema, 'pxs-gen/license-manifest/1');
  assert.equal(manifest.packId, 'starter-humanoid');
  assert.equal(manifest.license, 'MIT');
  assert.equal(manifest.author, 'pxs-gen contributors');
  assert.equal(manifest.provenance, 'fresh');
  assert.equal(manifest.attestation, 'Every file in this pack was authored for the pxs-gen repository and is not derived from any third-party asset.');
  assert.ok(Array.isArray(manifest.files));

  const actual = (await listFiles(PACK_ROOT)).filter((path) => path !== 'LICENSE-MANIFEST.json');
  const listed = manifest.files.map((entry) => entry.path);
  assert.equal(new Set(listed).size, listed.length, 'manifest paths must be unique');
  assert.deepEqual([...listed].sort(), actual);

  for (const entry of manifest.files) {
    assert.equal(entry.source, 'fresh', entry.path);
    assert.equal(entry.license, 'MIT', entry.path);
    assert.equal(typeof entry.assetId, 'string');
    assert.ok(entry.assetId.length > 0, entry.path);
    assert.equal(typeof entry.notes, 'string');
    assert.ok(entry.notes.length > 0, entry.path);
    assert.equal(Object.hasOwn(entry, 'originRepo'), false, entry.path);
    assert.equal(Object.hasOwn(entry, 'firstCommit'), false, entry.path);
    assert.equal(extname(entry.path), '.json', entry.path);
    const bytes = await readFile(join(PACK_ROOT, entry.path));
    assert.equal(entry.sha256, createHash('sha256').update(bytes).digest('hex'), entry.path);
  }
});

test('starter pack and scanned asset directories contain no forbidden provenance or images', async () => {
  for (const root of [PACK_ROOT, join(REPO_ROOT, 'skills'), join(REPO_ROOT, 'examples')]) {
    for (const path of await listFiles(root)) {
      assert.equal(path.includes('PixelAlchemist'), false, path);
      assert.equal(IMAGE_EXTENSIONS[extname(path).toLowerCase()] === true, false, path);
      const bytes = await readFile(join(root, path));
      assert.equal(bytes.includes(Buffer.from('PixelAlchemist')), false, path);
    }
  }
});

test('starter character exposes the complete humanoid workspace contract', async () => {
  const character = JSON.parse(await readFile(join(PACK_ROOT, 'character.json'), 'utf8')) as {
    id: string;
    parts?: unknown;
    actions: Record<string, unknown>;
    clips: Record<string, unknown>;
    equipment: Record<string, string>;
  };
  assert.equal(character.id, 'starter-humanoid');
  assert.equal(Object.hasOwn(character, 'parts'), false);
  assert.deepEqual(Object.keys(character.actions).sort(), ['attack', 'idle', 'walk']);
  assert.deepEqual(Object.keys(character.clips).sort(), ['attack', 'idle', 'walk']);
  assert.deepEqual(character.equipment, { head: 'head', torso: 'torso', arms: 'arms', legs: 'legs' });
});

test('starter workspace validates strictly, builds and simulates without rejected or duplicate intents', async (t: TestContext) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-starter-pack-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const files = await packFiles();
  files['LICENSE-MANIFEST.json'] = await readFile(join(PACK_ROOT, 'LICENSE-MANIFEST.json'), 'utf8');
  const workspace = await CharacterWorkspace.create(root, files, { checkpointName: 'init' });

  assert.equal(workspace.revision, 1);
  assert.deepEqual(workspace.listCheckpoints().map(({ id, name, revision }) => ({ id, name, revision })), [
    { id: 'checkpoint-1', name: 'init', revision: 1 },
  ]);
  const validation = workspace.validate({ strict: true });
  assert.equal(validation.ok, true, JSON.stringify(validation.issues));
  assert.deepEqual(validation.issues.filter(({ code }) => code === 'POSE_DRIFT' || code === 'RAGGED_ROW' || code === 'UNKNOWN_SYMBOL'), []);

  const tree = workspace.tree;
  assert.ok(tree);
  const out = join(root, 'dist');
  const build = await writeBuild(workspace, out);
  await access(build.source);
  await access(build.baked);

  const simulation = simulateBehaviorTree({ bundle: workspace.readBundle(), tree, ticks: 300, seed: 42, mode: 'strict' });
  assert.equal(simulation.tickCount, 300);
  assert.ok(simulation.stats.playActionIntents > 0);
  assert.equal(simulation.stats.duplicateTriggers, 0);
  assert.equal(simulation.stats.rejectedIntents, 0);
});
