import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { PRESET_ACTION_IDS, validateV2Bundle } from '@pxs-gen/protocol';
import type { V2Bundle } from '@pxs-gen/protocol';
import { compileV2Character } from '@pxs-gen/pixel';
import type { V2Character } from '@pxs-gen/pixel';
import { createV2Playback } from '@pxs-gen/runtime';
import type { V2PlaybackSample } from '@pxs-gen/runtime';

import { SHARED_BUNDLE } from '../fixtures/shared-character.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const EXAMPLE_DIR = resolve(REPO_ROOT, 'examples/starter-humanoid');
const STARTER_FIXTURE_DIR = resolve(REPO_ROOT, 'fixtures/starter-humanoid');

interface StubImageData {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

interface DrawCall {
  image: StubImageData;
  x: number;
  y: number;
}

interface MountedStarter {
  controller: { running: boolean; pendingFrames: number; stop(): void };
  character: V2Character;
  readonly framesDrawn: number;
  readonly lastSample: V2PlaybackSample | null;
}

class RecordingScheduler {
  private nextHandle = 1;
  readonly pending = new Map<number, (timestamp: number) => number>();

  requestAnimationFrame(callback: (timestamp: number) => number): number {
    const handle = this.nextHandle;
    this.nextHandle += 1;
    this.pending.set(handle, callback);
    return handle;
  }

  cancelAnimationFrame(handle: number): void {
    this.pending.delete(handle);
  }

  runNext(timestamp: number): void {
    const next = this.pending.entries().next().value;
    assert.ok(next, 'expected a scheduled animation frame');
    this.pending.delete(next[0]);
    next[1](timestamp);
  }
}

function runCli(args: string[]) {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function tempDir(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-standalone-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function listFiles(root: string, prefix = ''): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(join(root, prefix), { withFileTypes: true })) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...listFiles(root, path));
    else out.push(path);
  }
  return out.sort();
}

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

test('starter fixture is a self-contained valid 2.0 bundle compiling to fixed 64x64 with matching MIT manifest', () => {
  assert.deepEqual(listFiles(STARTER_FIXTURE_DIR), ['LICENSE-MANIFEST.json', 'character.json']);
  const raw = readFileSync(join(STARTER_FIXTURE_DIR, 'character.json'));
  const bundle = JSON.parse(raw.toString('utf8')) as V2Bundle;
  assert.equal(bundle.schemaVersion, 'pxs-gen/2.0');
  assert.equal(bundle.id, 'starter-humanoid');
  assert.equal(bundle.base, 'humanoid-64');
  assert.equal(bundle.actionLib, '1.0.0');
  for (const legacy of ['rig', 'sockets', 'actions', 'clips', 'anchors', 'layers']) {
    assert.equal(Object.hasOwn(bundle, legacy), false, `legacy field ${legacy}`);
  }
  for (const slot of ['head', 'torso', 'bust', 'arms', 'legs'] as const) {
    assert.ok(bundle.parts[slot], `self-contained body slot ${slot}`);
  }

  const validation = validateV2Bundle(bundle);
  assert.deepEqual(validation.issues, []);
  assert.equal(validation.ok, true);

  const character = compileV2Character(bundle);
  assert.equal(character.canvas, 64);
  assert.equal(character.groundY, 50);
  assert.deepEqual(Object.keys(character.frames), [...PRESET_ACTION_IDS]);
  for (const [actionId, entry] of Object.entries(character.frames)) {
    for (const frame of entry.frames) {
      assert.equal(frame.width, 64, `${actionId} width`);
      assert.equal(frame.height, 64, `${actionId} height`);
      assert.equal(frame.rgba.length, 64 * 64 * 4, `${actionId} rgba length`);
    }
  }
  assert.deepEqual(character.diagnostics.filter((entry) => entry.severity === 'error'), []);

  const manifest = JSON.parse(readFileSync(join(STARTER_FIXTURE_DIR, 'LICENSE-MANIFEST.json'), 'utf8')) as {
    schema: string;
    packId: string;
    license: string;
    provenance: string;
    attestation: string;
    files: Array<{ path: string; source: string; license: string; sha256: string; notes: string }>;
  };
  assert.equal(manifest.schema, 'pxs-gen/license-manifest/1');
  assert.equal(manifest.packId, 'starter-humanoid');
  assert.equal(manifest.license, 'MIT');
  assert.equal(manifest.provenance, 'fresh');
  assert.match(manifest.attestation, /authored for the pxs-gen repository/);
  assert.deepEqual(manifest.files.map(({ path }) => path), ['character.json']);
  assert.equal(manifest.files[0]!.source, 'fresh');
  assert.equal(manifest.files[0]!.license, 'MIT');
  assert.equal(manifest.files[0]!.sha256, sha256(raw));
});

test('shared fixture exports a deep-frozen valid 2.0 bundle compiling to fixed 64x64', () => {
  assert.equal(SHARED_BUNDLE.schemaVersion, 'pxs-gen/2.0');
  assert.equal(SHARED_BUNDLE.base, 'humanoid-64');
  assert.equal(SHARED_BUNDLE.actionLib, '1.0.0');
  assert.equal(Object.isFrozen(SHARED_BUNDLE), true);
  assert.equal(Object.isFrozen(SHARED_BUNDLE.palette), true);
  assert.equal(Object.isFrozen(SHARED_BUNDLE.parts), true);
  assert.throws(() => {
    (SHARED_BUNDLE as { id: string }).id = 'mutated';
  }, TypeError);

  const validation = validateV2Bundle(SHARED_BUNDLE);
  assert.deepEqual(validation.issues, []);
  assert.equal(validation.ok, true);
  const character = compileV2Character(SHARED_BUNDLE);
  assert.equal(character.canvas, 64);
  assert.equal(character.groundY, 50);
  for (const entry of Object.values(character.frames)) {
    for (const frame of entry.frames) {
      assert.equal(frame.width, 64);
      assert.equal(frame.height, 64);
      assert.equal(frame.rgba.length, 64 * 64 * 4);
    }
  }
  assert.deepEqual(character.diagnostics.filter((entry) => entry.severity === 'error'), []);
});

test('F16 standalone starter mounts, draws 64x64 frames deterministically and matches v2 playback', async (t: TestContext) => {
  const index = readFileSync(join(EXAMPLE_DIR, 'index.html'), 'utf8');
  const importMapMatch = /<script type="importmap">\s*([\s\S]*?)\s*<\/script>/.exec(index);
  assert.ok(importMapMatch, 'index.html needs an import map');
  const importMap = JSON.parse(importMapMatch[1]) as { imports: Record<string, string> };
  assert.deepEqual(importMap.imports, {
    'pxs-gen/protocol': '../../dist/protocol/src/index.js',
    'pxs-gen/pixel': '../../dist/pixel/src/index.js',
    'pxs-gen/runtime': '../../dist/runtime/src/index.js',
    'pxs-gen/render-canvas2d': '../../dist/render-canvas2d/src/index.js',
  });
  assert.match(index, /fetch\(['"]\.\.\/\.\.\/dist\/character\.json['"]\)/);
  assert.match(index, /from ['"]\.\/main\.js['"]/);
  assert.doesNotMatch(index, /https?:\/\//);

  const root = tempDir(t);
  const packageRoot = join(root, 'package');
  mkdirSync(packageRoot);
  for (const file of ['package.json', 'LICENSE', 'README.md']) {
    copyFileSync(join(REPO_ROOT, file), join(packageRoot, file));
  }
  const build = spawnSync(process.execPath, [join(REPO_ROOT, 'scripts/build-package.ts')], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, PXS_GEN_DIST_DIR: join(packageRoot, 'dist') },
  });
  assert.equal(build.status, 0, build.stderr || build.stdout);

  const nodeModules = join(root, 'node_modules');
  mkdirSync(nodeModules);
  symlinkSync(packageRoot, join(nodeModules, 'pxs-gen'), 'dir');
  const mainPath = join(root, 'main.js');
  copyFileSync(join(EXAMPLE_DIR, 'main.js'), mainPath);

  const workspace = join(root, 'workspace');
  const initialized = runCli(['init', '--template', 'starter-humanoid', workspace]);
  assert.equal(initialized.status, 0, initialized.stderr || initialized.stdout);
  const out = join(root, 'build');
  const built = runCli(['build', '--workspace', workspace, '--out', out]);
  assert.equal(built.status, 0, built.stderr || built.stdout);
  const bundlePath = join(out, 'character.json');
  const bundle = JSON.parse(readFileSync(bundlePath, 'utf8')) as V2Bundle;
  assert.equal(validateV2Bundle(bundle).ok, true);

  const expectedCharacter = compileV2Character(bundle);
  const expectedPlayback = createV2Playback(expectedCharacter);
  expectedPlayback.play('idle');
  const expectedFrames = [];
  let expectedLastSample: V2PlaybackSample | null = null;
  for (let tick = 0; tick < 300; tick += 1) {
    const sample = expectedPlayback.step(tick === 0 ? 0 : 16);
    expectedLastSample = sample;
    expectedFrames.push(expectedCharacter.frames[sample.actionId]!.frames[sample.frameIndex]!);
  }

  const draws: DrawCall[] = [];
  const context = {
    createImageData(width: number, height: number): StubImageData {
      return { width, height, data: new Uint8ClampedArray(width * height * 4) };
    },
    putImageData(image: StubImageData, x: number, y: number): void {
      draws.push({ image, x, y });
    },
    clearRect(): void {},
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext(kind: string) {
      assert.equal(kind, '2d');
      return context;
    },
  };
  const scheduler = new RecordingScheduler();
  type StarterModule = {
    mountStarter(options: { canvas: typeof canvas; scheduler: RecordingScheduler; bundle: V2Bundle }): MountedStarter;
  };
  // The copied JS module has no declarations and must resolve through the temporary package link.
  const starterModule = await import(pathToFileURL(mainPath).href) as StarterModule;
  const { mountStarter } = starterModule;
  let mounted: MountedStarter | undefined;
  assert.doesNotThrow(() => {
    mounted = mountStarter({ canvas, scheduler, bundle });
  });
  assert.ok(mounted);
  assert.equal(mounted.controller.running, true);
  assert.equal(mounted.controller.pendingFrames, 1);
  assert.equal(mounted.character.contentHash, expectedCharacter.contentHash);

  for (let frame = 0; frame < 300; frame += 1) scheduler.runNext((frame + 1) * 16);
  mounted.controller.stop();

  assert.equal(mounted.framesDrawn, 300);
  assert.equal(draws.length, 300);
  for (let index = 0; index < draws.length; index += 1) {
    const draw = draws[index]!;
    const expected = expectedFrames[index]!;
    assert.equal(draw.image.width, 64);
    assert.equal(draw.image.height, 64);
    assert.equal(draw.x, 0);
    assert.equal(draw.y, 0);
    assert.deepEqual(draw.image.data, expected.rgba);
  }
  assert.equal(canvas.width, 64);
  assert.equal(canvas.height, 64);
  assert.deepEqual(mounted.lastSample, expectedLastSample);
  assert.equal(mounted.controller.pendingFrames, 0);

  const script = spawnSync(process.execPath, [mainPath, '--bundle', bundlePath, '--ticks', '300'], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(script.status, 0, script.stderr || script.stdout);
  assert.equal(script.stderr, '');
  const scriptOutput = JSON.parse(script.stdout) as {
    framesDrawn: number;
    putImageDataCalls: number;
    contentHash: string;
    actionId: string;
    frameIndex: number;
    elapsedMs: number;
    finished: boolean;
  };
  assert.equal(scriptOutput.framesDrawn, 300);
  assert.equal(scriptOutput.putImageDataCalls, 300);
  assert.equal(scriptOutput.contentHash, expectedCharacter.contentHash);
  assert.equal(scriptOutput.actionId, expectedLastSample!.actionId);
  assert.equal(scriptOutput.frameIndex, expectedLastSample!.frameIndex);
  assert.equal(scriptOutput.elapsedMs, expectedLastSample!.elapsedMs);
  assert.equal(scriptOutput.finished, expectedLastSample!.finished);
});

void relative;
