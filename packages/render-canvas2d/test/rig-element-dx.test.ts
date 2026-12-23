import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createRigPlayer } from '@pxs-gen/runtime';
import type { RigCharacterBundle, RigPlayer, RigRenderState, RgbaSprite, VfxBank } from '@pxs-gen/runtime';
import { definePxsRig } from '../src/index.ts';
import type { RigController } from '../src/index.ts';

interface DrawCall {
  image: { data: Uint8ClampedArray };
  x: number;
  y: number;
}

class MockContext {
  readonly draws: DrawCall[] = [];
  readonly clears: { x: number; y: number; width: number; height: number }[] = [];

  createImageData(width: number, height: number): { data: Uint8ClampedArray } {
    return { data: new Uint8ClampedArray(width * height * 4) };
  }

  putImageData(image: { data: Uint8ClampedArray }, x: number, y: number): void {
    this.draws.push({ image, x, y });
  }

  clearRect(x: number, y: number, width: number, height: number): void {
    this.clears.push({ x, y, width, height });
  }

  get lastDraw(): DrawCall {
    const draw = this.draws[this.draws.length - 1];
    assert.ok(draw, 'expected at least one putImageData call');
    return draw;
  }
}

class MockCanvas {
  width = 0;
  height = 0;
  readonly style = { width: '', height: '', imageRendering: '' };
  readonly context = new MockContext();

  getContext(contextId: '2d'): MockContext | null {
    return contextId === '2d' ? this.context : null;
  }
}

interface MockEvent {
  type: string;
  detail?: unknown;
}

class MockCustomEvent implements MockEvent {
  readonly type: string;
  readonly detail?: unknown;
  readonly bubbles: boolean;
  readonly cancelable: boolean;

  constructor(type: string, init: { detail?: unknown; bubbles?: boolean; cancelable?: boolean } = {}) {
    this.type = type;
    this.detail = init.detail;
    this.bubbles = init.bubbles ?? false;
    this.cancelable = init.cancelable ?? false;
  }
}

interface MockElementCallbacks {
  attributeChangedCallback?(name: string, oldValue: string | null, value: string | null): void;
}

class MockHTMLElement {
  readonly attributes = new Map<string, string>();
  readonly children: unknown[] = [];
  readonly events: MockEvent[] = [];

  getAttribute(name: string): string | null {
    return this.attributes.has(name) ? this.attributes.get(name)! : null;
  }

  setAttribute(name: string, value: string): void {
    const oldValue = this.getAttribute(name);
    const nextValue = String(value);
    this.attributes.set(name, nextValue);
    this.notifyAttributeChanged(name, oldValue, nextValue);
  }

  removeAttribute(name: string): void {
    const oldValue = this.getAttribute(name);
    this.attributes.delete(name);
    this.notifyAttributeChanged(name, oldValue, null);
  }

  appendChild(child: unknown): unknown {
    this.children.push(child);
    return child;
  }

  dispatchEvent(event: MockEvent): boolean {
    this.events.push(event);
    return true;
  }

  private notifyAttributeChanged(name: string, oldValue: string | null, value: string | null): void {
    const constructor = this.constructor as { observedAttributes?: readonly string[] };
    if (!constructor.observedAttributes?.includes(name)) return;
    const callbacks = this as unknown as MockElementCallbacks;
    callbacks.attributeChangedCallback?.(name, oldValue, value);
  }
}

class MockRaf {
  readonly pending = new Map<number, (timestamp: number) => number>();
  nextId = 1;
  requests = 0;
  cancels = 0;

  request = (callback: (timestamp: number) => number): number => {
    const handle = this.nextId++;
    this.pending.set(handle, callback);
    this.requests += 1;
    return handle;
  };

  cancel = (handle: number): void => {
    this.cancels += 1;
    this.pending.delete(handle);
  };

  reset(): void {
    this.pending.clear();
    this.requests = 0;
    this.cancels = 0;
  }

  tick(timestamp: number): void {
    const callbacks = [...this.pending.values()];
    this.pending.clear();
    for (const callback of callbacks) callback(timestamp);
  }
}

interface FetchCall {
  url: string;
  init: RequestInit | undefined;
  resolve(response: Response): void;
  resolveJson(value: unknown, status?: number): void;
  reject(error: unknown): void;
}

let fetchCalls: FetchCall[] = [];
const originalFetch = globalThis.fetch;

function deferred<T>(): {
  promise: Promise<T>;
  resolve(value: T | PromiseLike<T>): void;
  reject(reason?: unknown): void;
} {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function installFetch(): void {
  fetchCalls = [];
  globalThis.fetch = ((input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const { promise, resolve, reject } = deferred<Response>();
    const call: FetchCall = {
      url: String(input),
      init,
      resolve,
      reject,
      resolveJson(value: unknown, status = 200): void {
        resolve(
          new Response(JSON.stringify(value), {
            status,
            headers: { 'content-type': 'application/json' },
          }),
        );
      },
    };
    fetchCalls.push(call);
    init?.signal?.addEventListener('abort', () => {
      reject(new DOMException('The operation was aborted.', 'AbortError'));
    });
    return promise;
  }) as typeof fetch;
}

function flush(): Promise<void> {
  const { promise, resolve } = deferred<void>();
  setImmediate(resolve);
  return promise;
}

const registry = new Map<string, unknown>();
const raf = new MockRaf();
const globalScope = globalThis as Record<string, unknown>;
const mockGlobals: Record<string, unknown> = {
  customElements: {
    get(name: string): unknown {
      return registry.get(name);
    },
    define(name: string, constructor: unknown): void {
      registry.set(name, constructor);
    },
  },
  HTMLElement: MockHTMLElement,
  document: {
    createElement(tagName: string): MockCanvas {
      if (tagName !== 'canvas') throw new Error(`unexpected element "${tagName}"`);
      return new MockCanvas();
    },
  },
  CustomEvent: MockCustomEvent,
  requestAnimationFrame: raf.request,
  cancelAnimationFrame: raf.cancel,
};
const savedGlobals = new Map<string, { present: boolean; value: unknown }>();
for (const key of Object.keys(mockGlobals)) {
  savedGlobals.set(key, { present: Object.hasOwn(globalScope, key), value: globalScope[key] });
  globalScope[key] = mockGlobals[key];
}
after(() => {
  globalThis.fetch = originalFetch;
  for (const [key, saved] of savedGlobals) {
    if (saved.present) globalScope[key] = saved.value;
    else delete globalScope[key];
  }
});

const firstDefine = definePxsRig();
const secondDefine = definePxsRig();

interface MockRigElement extends MockHTMLElement {
  rig: RigCharacterBundle | null;
  vfxBank: VfxBank | null;
  showVfx: boolean;
  readonly frame: RgbaSprite | null;
  readonly player: RigPlayer | null;
  readonly controller: RigController | null;
  connectedCallback(): void;
  disconnectedCallback(): void;
  play(actionId: string): void;
  playIntent(intent: string, opts?: Record<string, unknown>): void;
  setLoadout(loadout: Record<string, string | null>): void;
}

function loadRig(name: string): RigCharacterBundle {
  const url = new URL(`../../workspace/rigs/${name}/rig.json`, import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8')) as RigCharacterBundle;
}

const sideRig = loadRig('side_chibi_64_mvp');
const cozyRig = loadRig('cozy_48_pilot');
const sideRigWithHat = (() => {
  const next = structuredClone(sideRig);
  delete next.slotSchema;
  const grimoire = next.weapons.spirit_grimoire!;
  next.weapons = {
    spirit_grimoire: structuredClone(grimoire),
    iron_sword: {
      ...structuredClone(grimoire),
      id: 'iron_sword',
      label: 'Iron Sword',
      socket: 'hand_R',
      weaponClass: 'sword',
      grip: '1h',
      compatibleSlots: ['hand_R', 'hand_L', 'weapon_float', 'back'],
    },
  };
  const bow = structuredClone(next.actions.attack_unarmed!);
  bow.id = 'attack_bow_1';
  delete bow.taxonomy;
  bow.weaponSocket = 'hand_R';
  next.actions.attack_bow_1 = bow;
  next.hats.cozy_hat = structuredClone(cozyRig.hats.cozy_hat!);
  return next;
})();
const vfxBank = JSON.parse(
  readFileSync(new URL('../../workspace/vfx/vfx-bank.json', import.meta.url), 'utf8'),
) as VfxBank;

function bundleWithVfx(bundle: RigCharacterBundle, actionId = 'idle'): RigCharacterBundle {
  const next = structuredClone(bundle);
  const action = next.actions[actionId]!;
  action.taxonomy = {
    ...action.taxonomy,
    category: action.taxonomy?.category ?? 'social',
    vfxRefs: [
      {
        vfxId: 'vfx_slash_arc',
        layer: 'front',
        triggerFrame: 0,
        anchor: { x: next.cell / 2, y: next.cell / 2 },
      },
    ],
  } as typeof action.taxonomy;
  return next;
}

function createElement(attributes: Record<string, string> = {}): MockRigElement {
  const Constructor = registry.get('pxs-rig') as new () => MockRigElement;
  const element = new Constructor();
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

function connect(element: MockRigElement): { canvas: MockCanvas; context: MockContext } {
  element.connectedCallback();
  const canvas = element.children[0] as MockCanvas;
  assert.ok(canvas, 'connected <pxs-rig> must append a canvas child');
  return { canvas, context: canvas.context };
}

function expectedPlayerFor(bundle: RigCharacterBundle): RigPlayer {
  const player = createRigPlayer(bundle);
  player.setDirection(bundle.profile === 'side_chibi_64' ? 'R' : 'S');
  player.setOutfit(null);
  const slotIds = player.getSchema().equipmentSlots.map((slot) => slot.id);
  if (player.getSchema().primaryWeaponSlot !== null) player.setWeapon(null);
  if (slotIds.includes('headgear')) player.setHat(null);
  player.setPalette('original');
  return player;
}

function eventDetails(element: MockRigElement, type: string): Record<string, unknown>[] {
  return element.events
    .filter((event) => event.type === type)
    .map((event) => (event.detail ?? {}) as Record<string, unknown>);
}

function assertSameFrame(actual: RgbaSprite | null, expected: RgbaSprite, message?: string): void {
  assert.ok(actual, message ?? 'expected a rendered frame');
  assert.equal(actual.width, expected.width, message);
  assert.equal(actual.height, expected.height, message);
  assert.deepEqual(Array.from(actual.rgba), Array.from(expected.rgba), message);
}

test('definePxsRig observes URL loading and mode attributes alongside legacy attributes', () => {
  assert.equal(firstDefine, true);
  assert.equal(secondDefine, false);
  const Constructor = registry.get('pxs-rig') as { observedAttributes?: readonly string[] };
  const observed = Constructor.observedAttributes ?? [];
  for (const name of [
    'src',
    'vfx-src',
    'hair-mode',
    'carry-mode',
    'unified-outline',
    'action',
    'paused',
    'scale',
    'flip',
  ]) {
    assert.ok(observed.includes(name), `<pxs-rig> must observe ${name}`);
  }
});

test('<pxs-rig> exposes public player and controller handles once a rig is mounted', () => {
  raf.reset();
  const element = createElement({ paused: 'true' });
  const initialPlayer = element.player;
  const initialController = element.controller;
  assert.equal(initialPlayer, null);
  assert.equal(initialController, null);

  element.rig = sideRig;
  const { canvas, context } = connect(element);
  assert.ok(element.player, '<pxs-rig> must expose .player');
  assert.ok(element.controller, '<pxs-rig> must expose .controller');
  assert.equal(element.player, element.controller.player);
  assert.equal(typeof element.player.play, 'function');
  assert.equal(canvas.style.imageRendering, 'pixelated');
  assert.equal(context.draws.length, 1);
  // PR #103 guards unsupported slot attributes as no-ops on mounted <pxs-rig> elements.
  assert.doesNotThrow(() => element.setAttribute('hat', 'x'));
  assert.equal(element.player.getSlots().headgear, undefined);
  element.disconnectedCallback();
});

test('<pxs-rig> loads a rig from src and dispatches pxs-load with rig and vfxBank detail', async () => {
  installFetch();
  raf.reset();
  const element = createElement({ src: 'https://pxs.test/rigs/side.json', paused: 'true' });
  const { canvas, context } = connect(element);

  assert.equal(fetchCalls.length, 1, 'connecting with src must request the rig URL');
  assert.equal(fetchCalls[0]!.url, 'https://pxs.test/rigs/side.json');
  assert.equal(element.rig, null);
  assert.equal(element.player, null);

  fetchCalls[0]!.resolveJson(sideRig);
  await flush();

  assert.deepEqual(element.rig, sideRig);
  assert.ok(element.player, 'loaded rig must expose .player');
  assert.ok(element.controller, 'loaded rig must expose .controller');
  assert.equal(element.player, element.controller.player);
  assert.equal(canvas.style.imageRendering, 'pixelated');
  assert.equal(context.draws.length, 1, 'paused src load renders the initial frame');
  assert.deepEqual(
    Array.from(context.lastDraw.image.data),
    Array.from(expectedPlayerFor(sideRig).renderFrame().rgba),
  );

  const loads = eventDetails(element, 'pxs-load');
  assert.equal(loads.length, 1);
  assert.deepEqual(loads[0]!.rig, sideRig);
  assert.equal(loads[0]!.vfxBank ?? null, null);
  assert.equal(eventDetails(element, 'pxs-error').length, 0);
  element.disconnectedCallback();
});

test('<pxs-rig> loads a VFX bank from vfx-src and dispatches pxs-load with the bank', async () => {
  installFetch();
  raf.reset();
  const element = createElement({
    'vfx-src': 'https://pxs.test/vfx/vfx-bank.json',
    paused: 'true',
  });
  element.rig = sideRig;
  const { context } = connect(element);
  const drawsBeforeLoad: number = context.draws.length;

  assert.equal(fetchCalls.length, 1, 'connecting with vfx-src must request the VFX URL');
  assert.equal(fetchCalls[0]!.url, 'https://pxs.test/vfx/vfx-bank.json');
  assert.equal(element.vfxBank, null);

  fetchCalls[0]!.resolveJson(vfxBank);
  await flush();

  assert.deepEqual(element.vfxBank, vfxBank);
  assert.ok(element.controller, 'vfx-src load must keep the controller available');
  assert.ok(context.draws.length >= drawsBeforeLoad, 'vfx-src load must not drop rendered frames');
  const loads = eventDetails(element, 'pxs-load');
  assert.ok(loads.length >= 1, 'vfx-src load must dispatch pxs-load');
  const detail = loads[loads.length - 1]!;
  assert.deepEqual(detail.vfxBank, vfxBank);
  assert.deepEqual(detail.rig, sideRig);
  assert.equal(eventDetails(element, 'pxs-error').length, 0);
  element.disconnectedCallback();
});

test('<pxs-rig> dispatches pxs-error for failed rig and VFX loads', async () => {
  installFetch();
  raf.reset();
  const rigElement = createElement({ src: 'https://pxs.test/rigs/missing.json' });
  connect(rigElement);
  assert.equal(fetchCalls.length, 1);
  fetchCalls[0]!.resolve(new Response('missing', { status: 404, statusText: 'Not Found' }));
  await flush();

  assert.equal(rigElement.rig, null);
  assert.equal(rigElement.player, null);
  const rigErrors = eventDetails(rigElement, 'pxs-error');
  assert.equal(rigErrors.length, 1);
  assert.equal(rigErrors[0]!.source, 'rig');
  assert.ok(rigErrors[0]!.error instanceof Error);
  assert.equal(eventDetails(rigElement, 'pxs-load').length, 0);
  rigElement.disconnectedCallback();

  installFetch();
  raf.reset();
  const vfxElement = createElement({ 'vfx-src': 'https://pxs.test/vfx/missing.json', paused: 'true' });
  vfxElement.rig = sideRig;
  connect(vfxElement);
  assert.equal(fetchCalls.length, 1);
  fetchCalls[0]!.resolve(new Response('unavailable', { status: 503, statusText: 'Service Unavailable' }));
  await flush();

  assert.equal(vfxElement.vfxBank, null);
  assert.deepEqual(vfxElement.rig, sideRig);
  const vfxErrors = eventDetails(vfxElement, 'pxs-error');
  assert.equal(vfxErrors.length, 1);
  assert.equal(vfxErrors[0]!.source, 'vfx');
  assert.ok(vfxErrors[0]!.error instanceof Error);
  assert.equal(eventDetails(vfxElement, 'pxs-load').length, 0);
  vfxElement.disconnectedCallback();
});

test('<pxs-rig> suppresses stale responses when src changes rapidly', async () => {
  installFetch();
  raf.reset();
  const element = createElement({ src: 'https://pxs.test/rigs/first.json' });
  connect(element);
  assert.equal(fetchCalls.length, 1);
  const first = fetchCalls[0]!;
  assert.equal(first.url, 'https://pxs.test/rigs/first.json');

  element.setAttribute('src', 'https://pxs.test/rigs/second.json');
  assert.equal(fetchCalls.length, 2, 'changing src must issue a new request');
  const second = fetchCalls[1]!;
  assert.equal(second.url, 'https://pxs.test/rigs/second.json');
  if (first.init?.signal) {
    assert.equal(first.init.signal.aborted, true, 'superseded src request should be aborted');
  }

  second.resolveJson(cozyRig);
  await flush();
  assert.deepEqual(element.rig, cozyRig);

  first.resolveJson(sideRig);
  await flush();
  assert.deepEqual(element.rig, cozyRig, 'late response from superseded src must be ignored');
  assert.equal(eventDetails(element, 'pxs-error').length, 0);
  const loads = eventDetails(element, 'pxs-load');
  assert.ok(loads.length >= 1);
  for (const detail of loads) assert.deepEqual(detail.rig, cozyRig);
  element.disconnectedCallback();
});

test('<pxs-rig> cancels or ignores in-flight loads after disconnect', async () => {
  installFetch();
  raf.reset();
  const element = createElement({ src: 'https://pxs.test/rigs/slow.json' });
  connect(element);
  assert.equal(fetchCalls.length, 1);
  const pending = fetchCalls[0]!;

  element.disconnectedCallback();
  if (pending.init?.signal) {
    assert.equal(pending.init.signal.aborted, true, 'disconnect should abort the in-flight request');
  }

  pending.resolveJson(sideRig);
  await flush();
  assert.equal(element.rig, null);
  assert.equal(element.player, null);
  assert.equal(element.controller, null);
  assert.equal(eventDetails(element, 'pxs-load').length, 0);
  assert.equal(eventDetails(element, 'pxs-error').length, 0);
});

test('<pxs-rig> applies hair-mode, carry-mode and unified-outline attributes to the player', () => {
  raf.reset();
  const element = createElement({
    paused: 'true',
    hat: 'cozy_hat',
    weapon: 'iron_sword',
  });
  element.rig = sideRigWithHat;
  connect(element);
  const expected = expectedPlayerFor(sideRigWithHat);
  expected.setHat('cozy_hat');
  expected.setWeapon('iron_sword');
  assertSameFrame(element.frame, expected.renderFrame(), 'baseline');

  element.setAttribute('hair-mode', 'helmet');
  expected.setHairMode('helmet');
  assertSameFrame(element.frame, expected.renderFrame(), 'hair-mode=helmet');

  element.setAttribute('hair-mode', 'accessory');
  expected.setHairMode('accessory');
  assertSameFrame(element.frame, expected.renderFrame(), 'hair-mode=accessory');

  element.removeAttribute('hair-mode');
  expected.setHairMode(null);
  assertSameFrame(element.frame, expected.renderFrame(), 'hair-mode removed');

  element.setAttribute('carry-mode', 'hand');
  expected.setCarryMode('hand');
  assertSameFrame(element.frame, expected.renderFrame(), 'carry-mode=hand');

  element.setAttribute('carry-mode', 'back');
  expected.setCarryMode('back');
  assertSameFrame(element.frame, expected.renderFrame(), 'carry-mode=back');

  element.removeAttribute('carry-mode');
  expected.setCarryMode(null);
  assertSameFrame(element.frame, expected.renderFrame(), 'carry-mode removed');

  element.setAttribute('unified-outline', 'true');
  expected.setUnifiedOutline(true);
  assertSameFrame(element.frame, expected.renderFrame(), 'unified-outline=true');

  element.setAttribute('unified-outline', 'false');
  expected.setUnifiedOutline(false);
  assertSameFrame(element.frame, expected.renderFrame(), 'unified-outline=false');

  element.removeAttribute('unified-outline');
  expected.setUnifiedOutline(false);
  assertSameFrame(element.frame, expected.renderFrame(), 'unified-outline removed');
  element.disconnectedCallback();
});

test('<pxs-rig> exposes a read-only controller handle that external assignment cannot replace', () => {
  raf.reset();
  const element = createElement();
  element.rig = sideRig;
  const { context } = connect(element);
  const original = element.controller;
  assert.ok(original, '<pxs-rig> must expose .controller');
  assert.equal(original.running, true);

  assert.throws(() => {
    (element as unknown as { controller: RigController | null }).controller = null;
  }, TypeError);

  assert.equal(element.controller, original, 'external assignment must not replace the handle');
  assert.equal(element.controller.player, element.player);
  assert.equal(original.running, true, 'the running controller must not be orphaned');
  raf.tick(0);
  assert.equal(context.draws.length, 1);
  assert.equal(element.controller, original);
  element.disconnectedCallback();
  assert.equal(original.running, false);
});

test('<pxs-rig> loads and mounts a rig without throwing when CustomEvent is unavailable', async () => {
  installFetch();
  raf.reset();
  const element = createElement({ src: 'https://pxs.test/rigs/side.json', paused: 'true' });
  const savedCustomEvent = globalScope.CustomEvent;
  delete globalScope.CustomEvent;
  try {
    const { canvas, context } = connect(element);
    assert.equal(fetchCalls.length, 1);
    fetchCalls[0]!.resolveJson(sideRig);
    await flush();

    assert.deepEqual(element.rig, sideRig);
    assert.ok(element.controller, 'rig must still mount without CustomEvent');
    assert.equal(element.controller.player, element.player);
    assert.equal(canvas.style.imageRendering, 'pixelated');
    assert.equal(context.draws.length, 1, 'paused src load renders the initial frame');
    assert.equal(element.events.length, 0, 'no events are dispatched without CustomEvent');
  } finally {
    globalScope.CustomEvent = savedCustomEvent;
  }
  element.disconnectedCallback();
});

test('<pxs-rig> dispatches pxs-error when a loaded rig has an unsupported profile', async () => {
  installFetch();
  raf.reset();
  const unsupported = structuredClone(sideRig);
  unsupported.profile = 'unsupported_profile' as RigCharacterBundle['profile'];
  const element = createElement({ src: 'https://pxs.test/rigs/unsupported.json' });
  const { context } = connect(element);
  assert.equal(fetchCalls.length, 1);
  fetchCalls[0]!.resolveJson(unsupported);
  await flush();

  assert.equal(element.rig, null, 'failed application must not retain the broken rig');
  assert.equal(element.player, null);
  assert.equal(element.controller, null);
  const errors = eventDetails(element, 'pxs-error');
  assert.equal(errors.length, 1);
  assert.equal(errors[0]!.source, 'rig');
  assert.ok(errors[0]!.error instanceof Error);
  assert.equal(eventDetails(element, 'pxs-load').length, 0);
  assert.equal(context.draws.length, 0);
  element.disconnectedCallback();
});

test('<pxs-rig> dispatches pxs-error when a loaded VFX bank has a malformed asset', async () => {
  installFetch();
  raf.reset();
  const malformed = structuredClone(vfxBank);
  malformed.assets.vfx_slash_arc!.frameDurationMs = 0;
  const bundle = bundleWithVfx(sideRig);
  const element = createElement({
    'vfx-src': 'https://pxs.test/vfx/malformed.json',
    paused: 'true',
  });
  element.rig = bundle;
  connect(element);
  assert.equal(fetchCalls.length, 1);
  fetchCalls[0]!.resolveJson(malformed);
  await flush();

  assert.equal(element.vfxBank, null, 'failed application must not retain the malformed bank');
  assert.ok(element.player, 'rig must stay mounted after VFX application failure');
  assert.equal(element.rig, bundle);
  const errors = eventDetails(element, 'pxs-error');
  assert.equal(errors.length, 1);
  assert.equal(errors[0]!.source, 'vfx');
  assert.ok(errors[0]!.error instanceof Error);
  assert.equal(eventDetails(element, 'pxs-load').length, 0);
  element.disconnectedCallback();
});

test('<pxs-rig> dispatches pxs-error during VFX fulfillment for a running rig with a malformed asset', async () => {
  installFetch();
  raf.reset();
  const rejections: unknown[] = [];
  const onRejection = (reason: unknown): void => {
    rejections.push(reason);
  };
  process.on('unhandledRejection', onRejection);
  try {
    const malformed = structuredClone(vfxBank);
    malformed.assets.vfx_slash_arc!.frameDurationMs = 0;
    const bundle = bundleWithVfx(sideRig);
    const element = createElement({ 'vfx-src': 'https://pxs.test/vfx/malformed-running.json' });
    element.rig = bundle;
    element.vfxBank = vfxBank;
    connect(element);
    assert.equal(fetchCalls.length, 1);
    fetchCalls[0]!.resolveJson(malformed);
    await flush();
    await flush();

    assert.equal(element.vfxBank, vfxBank, 'failed application must retain the previous bank');
    assert.ok(element.player, 'rig must stay mounted after VFX application failure');
    assert.equal(element.rig, bundle);
    assert.doesNotThrow(() => element.frame, 'previous VFX binding must still render cleanly');
    const errors = eventDetails(element, 'pxs-error');
    assert.equal(errors.length, 1);
    assert.equal(errors[0]!.source, 'vfx');
    assert.ok(errors[0]!.error instanceof Error);
    assert.equal(eventDetails(element, 'pxs-load').length, 0);
    assert.equal(rejections.length, 0, 'malformed VFX fulfillment must not produce an unhandled rejection');
    element.disconnectedCallback();
  } finally {
    process.off('unhandledRejection', onRejection);
  }
});

test('<pxs-rig> dispatches pxs-error when vfx-src resolves before any rig or controller', async () => {
  installFetch();
  raf.reset();
  const rejections: unknown[] = [];
  const onRejection = (reason: unknown): void => {
    rejections.push(reason);
  };
  process.on('unhandledRejection', onRejection);
  try {
    const malformed = structuredClone(vfxBank);
    malformed.assets.vfx_slash_arc!.frameDurationMs = 0;
    const element = createElement({ 'vfx-src': 'https://pxs.test/vfx/malformed-before-rig.json' });
    connect(element);
    assert.equal(fetchCalls.length, 1);
    assert.equal(element.controller, null, 'no rig is mounted yet');
    fetchCalls[0]!.resolveJson(malformed);
    await flush();
    await flush();

    assert.equal(element.vfxBank, null, 'malformed bank must not be retained');
    assert.equal(element.controller, null);
    const errors = eventDetails(element, 'pxs-error');
    assert.equal(errors.length, 1);
    assert.equal(errors[0]!.source, 'vfx');
    assert.ok(errors[0]!.error instanceof Error);
    assert.equal(eventDetails(element, 'pxs-load').length, 0);
    assert.equal(rejections.length, 0, 'malformed VFX load must not produce an unhandled rejection');
    element.disconnectedCallback();
  } finally {
    process.off('unhandledRejection', onRejection);
  }
});

test('<pxs-rig> play, playIntent and setLoadout delegate to the player', () => {
  raf.reset();
  const element = createElement({ paused: 'true' });
  element.rig = sideRigWithHat;
  connect(element);
  const expected = expectedPlayerFor(sideRigWithHat);

  element.play('walk');
  expected.play('walk');
  assertSameFrame(element.frame, expected.renderFrame(), 'play(actionId)');

  element.setLoadout({ hand_R: 'iron_sword', weapon_float: 'spirit_grimoire' });
  expected.setWeapon('iron_sword');
  expected.setFloatWeapon('spirit_grimoire');
  const slots = element.player!.getSlots();
  assert.equal(slots.hand_R, 'iron_sword');
  assert.equal(slots.weapon_float, 'spirit_grimoire');
  assertSameFrame(element.frame, expected.renderFrame(), 'setLoadout(patch)');

  element.playIntent('attack');
  expected.playIntent('attack');
  assertSameFrame(element.frame, expected.renderFrame(), 'playIntent(intent)');

  element.playIntent('attack', { actionId: 'attack_bow_1' });
  expected.playIntent('attack', { actionId: 'attack_bow_1' });
  assertSameFrame(element.frame, expected.renderFrame(), 'playIntent(intent, opts)');
  element.disconnectedCallback();
});

test('<pxs-rig> ignores empty/removed hat attribute on float-only rigs', () => {
  raf.reset();
  const element = createElement({ hat: '', paused: 'true' });
  element.rig = sideRig;
  const { context } = connect(element);
  assert.ok(element.player, 'float-only rig mounts cleanly with hat=""');
  assert.equal(element.player.getSlots().headgear, undefined);
  assert.equal(context.draws.length, 1);

  assert.doesNotThrow(() => element.setAttribute('hat', ''));
  assert.equal(element.player.getSlots().headgear, undefined);
  assert.doesNotThrow(() => element.removeAttribute('hat'));
  assert.equal(element.player.getSlots().headgear, undefined);
  element.disconnectedCallback();
});

test('<pxs-rig> keeps previous rig, player, controller and canvas live when rig swap replay throws', () => {
  raf.reset();
  const element = createElement();
  element.rig = sideRig;
  const { canvas, context } = connect(element);
  raf.tick(0);

  element.setAttribute('action', 'skid');
  const prevPlayer = element.player!;
  const prevController = element.controller!;
  const prevFrame = element.frame!;
  const prevWidth = canvas.width;
  const prevHeight = canvas.height;
  const prevClears = context.clears.length;
  const prevRafPending = raf.pending.size;
  assert.ok(prevRafPending > 0, 'unpaused rig has an active RAF callback');

  const otherRig = structuredClone(sideRig);
  delete otherRig.actions.skid;

  assert.throws(() => {
    element.rig = otherRig;
  });

  assert.equal(element.rig, sideRig, 'previous rig bundle is preserved');
  assert.equal(element.player, prevPlayer, 'previous player handle is preserved');
  assert.equal(element.controller, prevController, 'previous controller handle is preserved');
  assert.equal(element.controller!.paused, false, 'previous controller stays unpaused');
  assert.equal(context.clears.length, prevClears, 'canvas was not cleared on failed swap');
  assert.equal(canvas.width, prevWidth, 'canvas width unchanged on failed swap');
  assert.equal(canvas.height, prevHeight, 'canvas height unchanged on failed swap');
  assert.equal(raf.pending.size, prevRafPending, 'previous RAF loop stays live');
  assertSameFrame(element.frame, prevFrame, 'previous frame remains intact');

  // Verify the preserved controller still advances cleanly on the next RAF tick.
  const drawsBeforeTick = context.draws.length;
  raf.tick(500);
  assert.ok(context.draws.length > drawsBeforeTick, 'preserved controller continues rendering');
  element.disconnectedCallback();
});
