import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

interface ModuleProbe {
  modules: string[];
  forbidden: string[];
  randomPatched: boolean;
  datePatched: boolean;
}

test('runtime resolves only @pxs-gen/protocol and stays free of DOM/host globals and nondeterministic time', () => {
  // Probe the real module graph in a fresh process: record every resolved module URL,
  // deny access to forbidden globals, and verify the public entry still simulates deterministically.
  // Dynamic import is required: this probe must measure the module graph and globals in a fresh process.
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
    const mod = await import('@pxs-gen/runtime');
    const rt = new mod.Runtime({ bundle: JSON.parse(process.argv[1]), seed: 1, fixedDtMs: 10 });
    rt.request({ kind: 'action', action: 'base' });
    rt.step(10);
    const added = Object.keys(globalThis).filter((key) => !before.has(key) && key !== 'Date');
    console.log(JSON.stringify({
      runtime: typeof mod.Runtime,
      modules,
      forbidden: [...touched],
      randomPatched: randomCalls > 0,
      datePatched: dateCalls > 0,
      added,
    }));
  `;
  const bundle = {
    schemaVersion: 'pxs-gen/1.0',
    id: 'boundary.probe',
    rig: {
      id: 'humanoid.standard',
      referenceHeight: 1,
      facing: { mode: '4dir', canonicalDirection: 'e' },
      sockets: { root: { pivot: [0, 0, 0] } },
      slots: { body: { socket: 'root', group: 'body', required: true } },
    },
    palette: { id: 'probe', name: 'Probe', slots: { armor: { baseColor: [80, 120, 200, 255] } } },
    parts: { torso: { id: 'torso', name: 'Torso', slot: 'body', representations: {} } },
    actions: { base: { id: 'base', priority: 5, loop: true, clipId: 'idle' } },
    clips: { idle: { id: 'idle', loop: true, frames: [{ durationMs: 100, sockets: {} }] } },
    equipment: { body: 'torso' },
  };
  const result = spawnSync(process.execPath, ['--input-type=module', '--eval', script, JSON.stringify(bundle)], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  const line = result.stdout.trim().split('\n').pop() ?? '{}';
  const parsed = JSON.parse(line) as ModuleProbe & { runtime: string; added: string[] };
  assert.equal(parsed.runtime, 'function');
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
  // No browser/package dependency may be part of the resolved graph.
  for (const fragment of ['/packages/pixel/', '/packages/migration/', '/packages/voxel-fixture/', '/packages/render-canvas2d/']) {
    assert.ok(!parsed.modules.some((url) => url.includes(fragment)), `runtime resolves forbidden package fragment ${fragment}`);
  }
});
