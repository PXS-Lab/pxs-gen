import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ENTRY = pathToFileURL(join(ROOT, 'packages/runtime/src/index.ts')).href;

interface ModuleProbe {
  modules: string[];
  forbidden: string[];
  randomPatched: boolean;
  datePatched: boolean;
  runtime: string;
  added: string[];
}

test('runtime resolves only @pxs-gen/protocol and stays free of DOM/host globals and nondeterministic time', () => {
  // Probe the real module graph in a fresh process: record every resolved module URL,
  // deny access to forbidden globals, and verify the public entry samples deterministically.
  const script = `
    import { registerHooks } from 'node:module';
    const modules = [];
    registerHooks({
      resolve(specifier, context, nextResolve) {
        const result = nextResolve(specifier, context);
        modules.push(result.url);
        return result;
      },
    });
    const before = new Set(Object.keys(globalThis));
    const forbidden = ['window', 'document', 'navigator', 'HTMLElement', 'customElements', 'performance', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame'];
    const touched = new Set();
    for (const name of forbidden) {
      const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
      if (descriptor && !descriptor.configurable) continue;
      Object.defineProperty(globalThis, name, {
        configurable: true,
        get() {
          touched.add(name);
          throw new Error('forbidden global ' + name);
        },
      });
    }
    const RealDate = globalThis.Date;
    let dateCalls = 0;
    globalThis.Date = class extends RealDate {
      constructor(...args) {
        dateCalls += 1;
        super(...args);
      }
      static now() {
        dateCalls += 1;
        return super.now();
      }
    };
    const originalRandom = Math.random;
    let randomCalls = 0;
    Math.random = () => {
      randomCalls += 1;
      return originalRandom();
    };
    const mod = await import(${JSON.stringify(ENTRY)});
    const playback = mod.createV2Playback({
      frames: { idle: { frames: [{ actionId: 'idle', frameIndex: 0, durationMs: 100 }], loop: true } },
    });
    playback.play('idle');
    const sample = playback.step(10);
    const added = Object.keys(globalThis).filter((key) => !before.has(key) && key !== 'Date');
    console.log(JSON.stringify({
      runtime: typeof mod.createV2Playback,
      sampleElapsedMs: sample.elapsedMs,
      modules,
      forbidden: [...touched],
      randomPatched: randomCalls > 0,
      datePatched: dateCalls > 0,
      added,
    }));
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '--eval', script], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  const line = result.stdout.trim().split('\n').pop() ?? '{}';
  const parsed = JSON.parse(line) as ModuleProbe & { sampleElapsedMs: number };
  assert.equal(parsed.runtime, 'function');
  assert.equal(parsed.sampleElapsedMs, 10);
  assert.deepEqual(parsed.forbidden, []);
  assert.equal(parsed.randomPatched, false);
  assert.equal(parsed.datePatched, false);
  assert.deepEqual(parsed.added, []);
  const runtimeModules = parsed.modules.filter((url) => url.includes('/packages/runtime/'));
  assert.ok(runtimeModules.length > 0);
  for (const url of parsed.modules) {
    const allowed =
      url.includes('/packages/runtime/') ||
      url.includes('/packages/protocol/') ||
      url.startsWith('node:');
    assert.ok(allowed, `runtime resolves forbidden module ${url}`);
  }
  assert.ok(runtimeModules.some((url) => url.includes('/packages/runtime/src/')));
  for (const fragment of ['/packages/pixel/', '/packages/voxel-fixture/', '/packages/render-canvas2d/']) {
    assert.ok(!parsed.modules.some((url) => url.includes(fragment)), `runtime resolves forbidden package fragment ${fragment}`);
  }
});
