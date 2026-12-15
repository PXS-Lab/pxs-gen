import test from 'node:test';
import assert from 'node:assert/strict';

interface CapturedConstructor {
  observedAttributes?: string[];
  prototype: Record<string, unknown>;
}

interface DefineCall {
  name: string;
  constructor: CapturedConstructor;
}

class FakeHTMLElement {
  private readonly attributes = new Map<string, string>();

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
}

const defineCalls: DefineCall[] = [];
const registered = new Map<string, unknown>();
const fakeCustomElements = {
  get(name: string): unknown {
    return registered.get(name);
  },
  define(name: string, constructor: unknown): void {
    defineCalls.push({ name, constructor: constructor as CapturedConstructor });
    registered.set(name, constructor);
  },
};

const globalRecord = globalThis as unknown as Record<string, unknown>;
globalRecord.HTMLElement = FakeHTMLElement;
globalRecord.customElements = fakeCustomElements;

const { definePxsCharacter } = await import('../src/element.ts');

test('importing element module defines nothing', () => {
  assert.equal(defineCalls.length, 0);
  assert.equal(registered.size, 0);
});

test('definePxsCharacter defines pxs-character once with the required surface', () => {
  assert.equal(definePxsCharacter(), true);
  assert.equal(defineCalls.length, 1);
  assert.equal(defineCalls[0].name, 'pxs-character');

  const ctor = defineCalls[0].constructor;
  assert.deepEqual(ctor.observedAttributes, ['action', 'facing', 'scale']);
  for (const method of ['connectedCallback', 'disconnectedCallback', 'attributeChangedCallback']) {
    assert.equal(typeof ctor.prototype[method], 'function', method);
  }

  assert.equal(definePxsCharacter(), false);
  assert.equal(defineCalls.length, 1);
});
