import test from 'node:test';
import assert from 'node:assert/strict';

const DOM_GLOBALS = ['window', 'document', 'HTMLElement', 'customElements'] as const;

const REQUIRED_ROOT_EXPORTS = [
  'createRigPlayer',
  'loadRig',
  'loadVfxBank',
  'resolveSlotSchema',
  'evaluateActionAvailability',
  'encodeRigIndices',
  'composeRigFrame',
  'mountRig',
  'drawRigFrame',
  'RigController',
  'definePxsRig',
] as const;

test('root entry imports without DOM globals and exposes runtime and Canvas 2D exports', async () => {
  const globals = globalThis as unknown as Record<string, unknown>;
  const saved = new Map<string, PropertyDescriptor | undefined>();
  const touched: string[] = [];

  try {
    for (const key of DOM_GLOBALS) {
      const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
      saved.set(key, descriptor);
      Object.defineProperty(globalThis, key, {
        configurable: true,
        enumerable: descriptor?.enumerable ?? false,
        get() {
          touched.push(key);
          throw new Error(`root entry read DOM global "${key}" during module evaluation`);
        },
      });
    }

    let root: Record<string, unknown>;
    try {
      // Dynamic import: throwing DOM getters must be installed before module evaluation.
      root = (await import('../../index.ts')) as unknown as Record<string, unknown>;
    } catch (error) {
      assert.fail(`importing packages/index.ts failed without a usable DOM-free root entry: ${String(error)}`);
    }

    assert.deepEqual(touched, []);
    for (const name of REQUIRED_ROOT_EXPORTS) {
      assert.equal(typeof root[name], 'function', `root entry must export ${name}`);
    }
  } finally {
    for (const key of DOM_GLOBALS) {
      const descriptor = saved.get(key);
      if (descriptor === undefined) delete globals[key];
      else Object.defineProperty(globalThis, key, descriptor);
    }
  }
});
