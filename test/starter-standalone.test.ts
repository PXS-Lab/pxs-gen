import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import type { CharacterBundle } from '@pxs-gen/protocol';
import { compilePixelCharacter } from '@pxs-gen/pixel';
import { Runtime } from '@pxs-gen/runtime';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const EXAMPLE_DIR = resolve(REPO_ROOT, 'examples/starter-humanoid');

interface StubImageData {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

interface MountedStarter {
  controller: { running: boolean; pendingFrames: number; stop(): void };
  runtime: Runtime;
  readonly framesDrawn: number;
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

test('F16 standalone starter mounts, draws 300 frames, and matches the headless event hash', async (t: TestContext) => {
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
  assert.match(index, /fetch\(['"]\.\.\/\.\.\/dist\/character\.source\.json['"]\)/);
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
  const bundlePath = join(out, 'character.source.json');
  const bundle = JSON.parse(readFileSync(bundlePath, 'utf8')) as CharacterBundle;

  const expectedFrame = compilePixelCharacter(bundle).frames.idle[0];
  const expectedRuntime = new Runtime({ bundle, seed: 42, fixedDtMs: 16, defaultActionId: 'idle' });
  expectedRuntime.request({ kind: 'action', action: 'idle' });
  expectedRuntime.advance(16);
  for (let tick = 1; tick < 300; tick += 1) expectedRuntime.advance(16);

  const draws: Array<{ image: StubImageData; x: number; y: number }> = [];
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
    mountStarter(options: { canvas: typeof canvas; scheduler: RecordingScheduler; bundle: CharacterBundle }): MountedStarter;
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

  for (let frame = 0; frame < 300; frame += 1) scheduler.runNext((frame + 1) * 16);
  mounted.controller.stop();

  assert.equal(mounted.framesDrawn, 300);
  assert.equal(draws.length, 300);
  for (const draw of draws) {
    assert.equal(draw.image.width, expectedFrame.width);
    assert.equal(draw.image.height, expectedFrame.height);
    assert.equal(draw.x, 0);
    assert.equal(draw.y, 0);
  }
  assert.equal(canvas.width, expectedFrame.width);
  assert.equal(canvas.height, expectedFrame.height);
  assert.equal(mounted.runtime.snapshot().tick, 300);
  assert.equal(mounted.runtime.snapshot().eventHash, expectedRuntime.snapshot().eventHash);
  assert.equal(mounted.controller.pendingFrames, 0);

  const script = spawnSync(process.execPath, [mainPath, '--bundle', bundlePath, '--ticks', '300'], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(script.status, 0, script.stderr || script.stdout);
  assert.equal(script.stderr, '');
  const scriptOutput = JSON.parse(script.stdout) as { framesDrawn: number; tick: number; eventHash: string };
  assert.equal(scriptOutput.framesDrawn, 300);
  assert.equal(scriptOutput.tick, 300);
  assert.equal(scriptOutput.eventHash, expectedRuntime.snapshot().eventHash);
});
