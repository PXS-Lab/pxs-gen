import assert from 'node:assert/strict';
import test from 'node:test';

const DOM_GLOBALS = ['window', 'document', 'HTMLElement', 'customElements'] as const;

test('render-canvas2d imports without DOM globals and adds no runtime exports', async () => {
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
          throw new Error(`render-canvas2d read DOM global "${key}" during module evaluation`);
        },
      });
    }

    // Dynamic import is required: the DOM getters must be installed before module evaluation.
    const mod = (await import('../src/index.ts')) as Record<string, unknown>;
    assert.deepEqual(touched, []);
    assert.deepEqual(Object.keys(mod).sort(), [
      'RigController',
      'definePxsRig',
      'drawRigFrame',
      'mountRig',
    ]);
  } finally {
    for (const key of DOM_GLOBALS) {
      const descriptor = saved.get(key);
      if (descriptor === undefined) delete globals[key];
      else Object.defineProperty(globalThis, key, descriptor);
    }
  }
});
