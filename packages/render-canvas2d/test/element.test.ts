import test from 'node:test';
import assert from 'node:assert/strict';

import type { CharacterBundle } from '@pxs-gen/protocol';
import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';
import type { CharacterController } from '../src/controller.ts';

interface CapturedConstructor {
  observedAttributes?: string[];
  prototype: Record<string, unknown>;
}

interface DefineCall {
  name: string;
  constructor: CapturedConstructor;
}

interface Operation {
  kind: 'createImageData' | 'putImageData' | 'clearRect';
}

class FakeContext {
  readonly operations: Operation[] = [];

  createImageData(width: number, height: number): { data: Uint8ClampedArray } {
    this.operations.push({ kind: 'createImageData' });
    return { data: new Uint8ClampedArray(width * height * 4) };
  }

  putImageData(): void {
    this.operations.push({ kind: 'putImageData' });
  }

  clearRect(): void {
    this.operations.push({ kind: 'clearRect' });
  }
}

class FakeStyle {
  private widthValue = '';
  private heightValue = '';
  imageRendering = '';
  widthWrites = 0;
  heightWrites = 0;

  get width(): string {
    return this.widthValue;
  }

  set width(value: string) {
    this.widthValue = value;
    this.widthWrites += 1;
  }

  get height(): string {
    return this.heightValue;
  }

  set height(value: string) {
    this.heightValue = value;
    this.heightWrites += 1;
  }
}

class FakeCanvas {
  width = 0;
  height = 0;
  readonly style = new FakeStyle();
  readonly context = new FakeContext();
  returnNullContext = false;
  contextReads = 0;

  getContext(): FakeContext | null {
    this.contextReads += 1;
    return this.returnNullContext ? null : this.context;
  }
}

let constructingElement = false;

class FakeHTMLElement {
  private readonly attributes = new Map<string, string>();
  readonly children: FakeCanvas[] = [];

  constructor() {
    if (constructingElement) {
      // Mirrors the custom-element constructor contract: children cannot be added yet.
      queuedConstructionChecks.push(this);
    }
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  appendChild(child: FakeCanvas): unknown {
    if (constructingElement) {
      throw new Error('NotSupportedError: custom element constructor must not add children');
    }
    this.children.push(child);
    return child;
  }
}

const queuedConstructionChecks: FakeHTMLElement[] = [];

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

const fakeDocument = {
  returnNullContext: false,
  createElement(tagName: string): FakeCanvas {
    if (tagName !== 'canvas') throw new Error(`unexpected element ${tagName}`);
    const canvas = new FakeCanvas();
    canvas.returnNullContext = fakeDocument.returnNullContext;
    return canvas;
  },
};

interface PendingFrame {
  handle: number;
  callback: (timestamp: number) => number;
}

const pending = new Map<number, PendingFrame>();
const scheduled: PendingFrame[] = [];
const cancelled: number[] = [];
let nextHandle = 0;
const fakeRequest = (callback: (timestamp: number) => number): number => {
  nextHandle += 1;
  const entry = { handle: nextHandle, callback };
  pending.set(entry.handle, entry);
  scheduled.push(entry);
  return entry.handle;
};
const fakeCancel = (handle: number): void => {
  cancelled.push(handle);
  pending.delete(handle);
};

const globalRecord = globalThis as unknown as Record<string, unknown>;
globalRecord.HTMLElement = FakeHTMLElement;
globalRecord.customElements = fakeCustomElements;
globalRecord.document = fakeDocument;
globalRecord.requestAnimationFrame = fakeRequest;
globalRecord.cancelAnimationFrame = fakeCancel;

const { definePxsCharacter } = await import('../src/element.ts');

interface ElementInstance {
  bundle: CharacterBundle | null;
  connectedCallback(): void;
  disconnectedCallback(): void;
  attributeChangedCallback(name: string, oldValue: string | null, value: string | null): void;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  children: FakeCanvas[];
  controller: CharacterController | null;
  runtime: unknown;
  context: unknown;
}

let ElementCtor: new () => ElementInstance;

function createElement(): ElementInstance {
  constructingElement = true;
  try {
    const element = new ElementCtor();
    const appended = queuedConstructionChecks.splice(0, queuedConstructionChecks.length);
    for (const entry of appended) {
      if (entry.children.length > 0) {
        throw new Error('NotSupportedError: custom element constructor must not add children');
      }
    }
    return element;
  } finally {
    constructingElement = false;
  }
}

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

  ElementCtor = ctor as unknown as new () => ElementInstance;
  assert.equal(definePxsCharacter(), false);
  assert.equal(defineCalls.length, 1);
});

function runNext(timestamp: number): void {
  const next = pending.values().next().value;
  assert.ok(next, 'a frame is scheduled');
  pending.delete(next.handle);
  next.callback(timestamp);
}

test('mount, double mount, attributes and disconnect/reconnect keep one controller and frame', () => {
  pending.clear();
  const el = createElement();
  assert.equal(el.children.length, 0, 'constructor must not append children');
  assert.equal(pending.size, 0);

  el.disconnectedCallback();
  el.attributeChangedCallback('scale', null, '2');
  assert.equal(el.children.length, 0, 'disconnect/scale before connection create no canvas');

  el.connectedCallback();
  assert.equal(el.children.length, 1, 'connecting appends exactly one canvas');
  assert.equal(el.children[0].style.imageRendering, 'pixelated');
  assert.equal(pending.size, 0, 'connected without bundle starts nothing');
  assert.equal(el.controller, null);
  el.disconnectedCallback();

  el.setAttribute('action', 'greet');
  el.setAttribute('facing', 'w');
  el.bundle = SHARED_BUNDLE;
  assert.equal(pending.size, 0, 'bundle set while disconnected does not start');
  assert.equal(el.controller, null);

  el.connectedCallback();
  const controller = el.controller as unknown as CharacterController;
  assert.ok(controller);
  assert.equal(controller.running, true);
  assert.equal(controller.pendingFrames, 1);
  assert.equal(pending.size, 1);

  el.connectedCallback();
  el.bundle = SHARED_BUNDLE;
  assert.equal(el.controller, controller);
  assert.equal(controller.pendingFrames, 1);
  assert.equal(pending.size, 1);

  const requestsBefore = scheduled.length;
  el.setAttribute('action', 'greet');
  el.attributeChangedCallback('action', null, 'greet');
  el.attributeChangedCallback('facing', null, 'w');
  el.attributeChangedCallback('scale', null, '3');
  assert.equal(scheduled.length, requestsBefore);
  assert.equal(el.children.length, 1);
  assert.equal(el.children[0].style.imageRendering, 'pixelated');

  runNext(0);
  runNext(16);
  assert.equal(controller.pendingFrames, 1);
  assert.equal(pending.size, 1);
  assert.ok(el.children[0].context.operations.some((operation: Operation) => operation.kind === 'putImageData'));
  assert.equal(el.children[0].style.width.endsWith('px'), true);

  el.disconnectedCallback();
  assert.equal(controller.running, false);
  assert.equal(controller.pendingFrames, 0);
  assert.equal(pending.size, 0);

  el.connectedCallback();
  assert.equal(el.controller, controller);
  assert.equal(controller.running, true);
  assert.equal(controller.pendingFrames, 1);
  assert.equal(pending.size, 1);
  assert.equal(el.children.length, 1);
  el.disconnectedCallback();
  assert.equal(pending.size, 0);
});

test('bundle replacement stops and swaps the single controller, null clears and stops', () => {
  pending.clear();
  const el = createElement();
  el.bundle = SHARED_BUNDLE;
  el.connectedCallback();
  const firstController = el.controller;
  const firstRuntime = el.runtime;
  assert.ok(firstController);
  assert.equal(pending.size, 1);
  runNext(0);

  const replacement = { ...SHARED_BUNDLE, id: 'shared.hero.replacement' } as CharacterBundle;
  el.bundle = replacement;
  assert.notEqual(el.controller, firstController);
  assert.notEqual(el.runtime, firstRuntime);
  assert.equal(firstController.running, false);
  assert.equal(firstController.pendingFrames, 0);
  assert.equal(el.controller?.running, true);
  assert.equal(el.controller?.pendingFrames, 1);
  assert.equal(pending.size, 1);
  assert.equal(el.children.length, 1);

  runNext(16);
  const canvas = el.children[0];
  const clearsBefore = canvas.context.operations.filter((operation: Operation) => operation.kind === 'clearRect').length;
  el.bundle = null;
  const clearedAfter = canvas.context.operations.filter((operation: Operation) => operation.kind === 'clearRect').length;
  assert.equal(clearedAfter, clearsBefore + 1);
  assert.equal(el.controller, null);
  assert.equal(el.runtime, null);
  assert.equal(pending.size, 0);

  const requestsAfterClear = scheduled.length;
  el.connectedCallback();
  assert.equal(scheduled.length, requestsAfterClear, 'reconnect with no bundle schedules nothing');
});

test('null getContext still mounts and tears down cleanly', () => {
  pending.clear();
  const el = createElement();
  el.bundle = SHARED_BUNDLE;
  fakeDocument.returnNullContext = true;
  assert.equal(el.children.length, 0, 'no canvas before connection');

  el.connectedCallback();
  assert.equal(el.children.length, 1);
  const canvas = el.children[0];
  assert.equal(canvas.contextReads, 1);
  assert.equal(el.controller?.running, true);
  assert.equal(pending.size, 1);
  runNext(0);
  assert.equal(pending.size, 1);
  assert.equal(canvas.context.operations.length, 0);

  el.disconnectedCallback();
  fakeDocument.returnNullContext = false;
  assert.equal(pending.size, 0);
  assert.equal(el.controller?.running, false);
  el.bundle = null;
  assert.equal(el.controller, null);
});

test('repeated unchanged frames and same-value scale do not rewrite canvas styles', () => {
  pending.clear();
  const el = createElement();
  el.setAttribute('action', 'greet');
  el.bundle = SHARED_BUNDLE;
  el.connectedCallback();
  const canvas = el.children[0];
  runNext(0);
  runNext(16);
  assert.equal(canvas.style.width, `${canvas.width}px`);
  assert.equal(canvas.style.height, `${canvas.height}px`);
  const widthWrites = canvas.style.widthWrites;
  const heightWrites = canvas.style.heightWrites;
  assert.equal(widthWrites, 1);
  assert.equal(heightWrites, 1);

  runNext(32);
  runNext(48);
  assert.equal(canvas.style.widthWrites, widthWrites);
  assert.equal(canvas.style.heightWrites, heightWrites);

  el.setAttribute('scale', '1');
  el.attributeChangedCallback('scale', null, '1');
  assert.equal(canvas.style.widthWrites, widthWrites);
  assert.equal(canvas.style.heightWrites, heightWrites);

  el.setAttribute('scale', '2');
  el.attributeChangedCallback('scale', null, '2');
  assert.equal(canvas.style.width, `${canvas.width * 2}px`);
  assert.equal(canvas.style.widthWrites, widthWrites + 1);
  el.disconnectedCallback();
});

test('invalid scale values throw a clear RangeError without changing styles', () => {
  pending.clear();
  const el = createElement();
  el.setAttribute('action', 'greet');
  el.bundle = SHARED_BUNDLE;
  el.connectedCallback();
  const canvas = el.children[0];
  runNext(0);
  runNext(16);
  const initialWidth = canvas.style.width;
  const initialHeight = canvas.style.height;
  const widthWrites = canvas.style.widthWrites;

  for (const invalid of ['abc', '0', '-1', 'Infinity', 'NaN']) {
    assert.throws(
      () => el.attributeChangedCallback('scale', null, invalid),
      (error: unknown) => error instanceof RangeError && /scale/.test(error.message),
      `expected invalid scale "${invalid}" to throw`,
    );
  }
  assert.equal(canvas.style.width, initialWidth);
  assert.equal(canvas.style.height, initialHeight);
  assert.equal(canvas.style.widthWrites, widthWrites);

  el.attributeChangedCallback('scale', null, '2');
  assert.equal(canvas.style.width, `${canvas.width * 2}px`);
  el.attributeChangedCallback('scale', null, null);
  assert.equal(canvas.style.width, `${canvas.width}px`);
  el.disconnectedCallback();
});

test('invalid scale during connect leaves no partial state and recovers after correction', () => {
  pending.clear();
  const el = createElement();
  el.setAttribute('action', 'greet');
  el.setAttribute('scale', '2x');
  el.bundle = SHARED_BUNDLE;

  assert.throws(
    () => el.connectedCallback(),
    (error: unknown) => error instanceof RangeError && /scale/.test(error.message),
  );
  assert.equal(el.controller, null);
  assert.equal(el.runtime, null);
  assert.equal(el.context, null);
  assert.equal(pending.size, 0);

  el.setAttribute('scale', '2');
  el.connectedCallback();
  const controller = el.controller as CharacterController | null;
  assert.ok(controller);
  assert.ok(el.runtime);
  assert.equal(controller.running, true);
  assert.equal(controller.pendingFrames, 1);
  assert.equal(pending.size, 1);
  const canvas = el.children[0];
  runNext(0);
  runNext(16);
  runNext(32);
  assert.equal(canvas.style.width, `${canvas.width * 2}px`);
  el.disconnectedCallback();
  assert.equal(pending.size, 0);
});

test('invalid facing or action during connect leaves no partial state and recovers after correction', () => {
  for (const [attribute, invalid, valid] of [
    ['facing', 'sideways', 'w'],
    ['action', 'missing', 'greet'],
  ] as const) {
    pending.clear();
    const el = createElement();
    el.setAttribute('action', 'greet');
    el.setAttribute(attribute, invalid);
    el.bundle = SHARED_BUNDLE;

    assert.throws(
      () => el.connectedCallback(),
      (error: unknown) => error instanceof Error,
      `expected invalid ${attribute} to throw`,
    );
    assert.equal(el.controller, null);
    assert.equal(el.runtime, null);
    assert.equal(el.context, null);
    assert.equal(pending.size, 0);

    el.setAttribute(attribute, valid);
    el.connectedCallback();
    const controller = el.controller as CharacterController | null;
    assert.ok(controller);
    assert.ok(el.runtime);
    assert.equal(controller.running, true);
    assert.equal(controller.pendingFrames, 1);
    assert.equal(pending.size, 1);
    const canvas = el.children[0];
    runNext(0);
    runNext(16);
    runNext(32);
    assert.ok(canvas.context.operations.some((operation: Operation) => operation.kind === 'putImageData'));
    el.disconnectedCallback();
    assert.equal(pending.size, 0);
  }
});
