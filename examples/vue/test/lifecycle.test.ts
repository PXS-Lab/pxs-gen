import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { V2Bundle } from 'pxs-gen/protocol';
import { compileV2Character } from 'pxs-gen/pixel';
import type { V2Character } from 'pxs-gen/pixel';
import type { CharacterController, FrameScheduler } from 'pxs-gen/render-canvas2d';

const dom = new JSDOM('<!doctype html><html><body></body></html>');
const win = dom.window;
for (const key of [
  'window',
  'document',
  'navigator',
  'HTMLElement',
  'HTMLCanvasElement',
  'Element',
  'SVGElement',
  'Node',
  'Event',
  'CustomEvent',
] as const) {
  Object.defineProperty(globalThis, key, { value: win[key], configurable: true, writable: true });
}
Object.defineProperty(globalThis, 'getComputedStyle', {
  value: win.getComputedStyle.bind(win),
  configurable: true,
  writable: true,
});

const { createApp, defineComponent, h, nextTick, reactive, ref } = await import('vue');
const { usePxsCharacter } = await import('../src/usePxsCharacter.ts');

const BUNDLE = {
  schemaVersion: 'pxs-gen/2.0',
  id: 'example.hero',
  base: 'humanoid-64',
  actionLib: '2.0.0',
  palette: {
    ramps: { armor: ['#2f4e8a', '#4063a9', '#5078c8'] },
    slotRamps: { helmet: 'armor' },
    outline: 'classic_ink',
    ink: '#141414',
  },
  parts: {
    helmet: {
      id: 'example-helmet',
      slot: 'helmet',
      raster: { default: { grid: ['33'], anchor: [0, 0] } },
    },
  },
  equipment: { helmet: 'example-helmet' },
} satisfies V2Bundle;

class RecordingScheduler implements FrameScheduler {
  private nextHandle = 1;
  readonly pending = new Map<number, (timestamp: number) => number>();
  readonly cancelled: number[] = [];
  requests = 0;

  requestAnimationFrame(callback: (timestamp: number) => number): number {
    const handle = this.nextHandle;
    this.nextHandle += 1;
    this.requests += 1;
    this.pending.set(handle, callback);
    return handle;
  }

  cancelAnimationFrame(handle: number): void {
    this.cancelled.push(handle);
    this.pending.delete(handle);
  }

  runNext(timestamp: number): void {
    const first = this.pending.entries().next();
    assert.ok(!first.done, 'a frame is scheduled');
    const [handle, callback] = first.value;
    this.pending.delete(handle);
    callback(timestamp);
  }
}

interface DrawCall {
  width: number;
  height: number;
  x: number;
  y: number;
  data: Uint8ClampedArray;
}

let drawLog: DrawCall[] = [];

function installGetContext(mode: 'ctx' | 'null'): void {
  drawLog = [];
  const prototype = win.HTMLCanvasElement.prototype as unknown as {
    getContext: (contextId: string) => unknown;
  };
  prototype.getContext = (contextId: string) => {
    if (contextId !== '2d') return null;
    if (mode === 'null') return null;
    return {
      createImageData(width: number, height: number) {
        return { width, height, data: new Uint8ClampedArray(width * height * 4) };
      },
      putImageData(image: unknown, x: number, y: number) {
        const current = image as { width: number; height: number; data: Uint8ClampedArray };
        drawLog.push({
          width: current.width,
          height: current.height,
          x,
          y,
          data: new Uint8ClampedArray(current.data),
        });
      },
      clearRect() {},
    };
  };
}

interface ListenerRecord {
  type: string;
  listener: unknown;
  capture: boolean;
}

function captureOf(options: unknown): boolean {
  return typeof options === 'boolean' ? options : Boolean((options as { capture?: boolean } | undefined)?.capture);
}

function trackListeners(target: EventTarget): ListenerRecord[] {
  const active: ListenerRecord[] = [];
  const add = target.addEventListener.bind(target);
  const remove = target.removeEventListener.bind(target);
  target.addEventListener = ((type: string, listener: unknown, options?: unknown) => {
    active.push({ type, listener, capture: captureOf(options) });
    add(type, listener as EventListener, options as AddEventListenerOptions);
  }) as typeof target.addEventListener;
  target.removeEventListener = ((type: string, listener: unknown, options?: unknown) => {
    const capture = captureOf(options);
    const index = active.findIndex(
      (entry) => entry.type === type && entry.listener === listener && entry.capture === capture,
    );
    if (index >= 0) active.splice(index, 1);
    remove(type, listener as EventListener, options as EventListenerOptions);
  }) as typeof target.removeEventListener;
  return active;
}

function trackCanvasListeners(): { active: ListenerRecord[]; restore: () => void } {
  const proto = win.HTMLCanvasElement.prototype;
  const active: ListenerRecord[] = [];
  const originalAdd = proto.addEventListener;
  const originalRemove = proto.removeEventListener;
  proto.addEventListener = function (this: HTMLCanvasElement, type: string, listener: unknown, options?: unknown) {
    active.push({ type, listener, capture: captureOf(options) });
    return originalAdd.call(this, type, listener as EventListener, options as AddEventListenerOptions);
  } as typeof proto.addEventListener;
  proto.removeEventListener = function (this: HTMLCanvasElement, type: string, listener: unknown, options?: unknown) {
    const capture = captureOf(options);
    const index = active.findIndex(
      (entry) => entry.type === type && entry.listener === listener && entry.capture === capture,
    );
    if (index >= 0) active.splice(index, 1);
    return originalRemove.call(this, type, listener as EventListener, options as EventListenerOptions);
  } as typeof proto.removeEventListener;
  return {
    active,
    restore() {
      proto.addEventListener = originalAdd;
      proto.removeEventListener = originalRemove;
    },
  };
}

function createContainer(): HTMLElement {
  const container = win.document.createElement('div');
  win.document.body.appendChild(container);
  return container;
}

interface MountState {
  bundle: V2Bundle;
  scheduler: FrameScheduler;
}

function mountHarness(container: HTMLElement, initial: Partial<MountState> = {}) {
  const bundle = ref<V2Bundle>(initial.bundle ?? BUNDLE);
  const scheduler = ref<FrameScheduler>(initial.scheduler ?? new RecordingScheduler());
  const action = ref<string | undefined>(undefined);
  const live = new Set<CharacterController>();
  let current: CharacterController | null = null;
  let character: V2Character | null = null;
  const onController = (controller: CharacterController | null) => {
    if (controller) {
      current = controller;
      live.add(controller);
      return;
    }
    if (current) {
      live.delete(current);
      current = null;
    }
  };
  const onCharacter = (value: V2Character | null) => {
    character = value;
  };
  const nodeListeners = trackListeners(container);
  const canvasListeners = trackCanvasListeners();
  const Harness = defineComponent({
    setup() {
      const { canvasRef } = usePxsCharacter({
        bundle,
        action,
        scheduler,
        onController,
        onCharacter,
      });
      return () => h('canvas', { ref: canvasRef });
    },
  });
  const app = createApp(Harness);
  app.mount(container);
  return {
    app,
    action,
    live,
    nodeListeners,
    canvasListeners,
    get character() {
      return character;
    },
    async update(nextAction: string) {
      action.value = nextAction;
      await nextTick();
    },
    async updateBundle(nextBundle: V2Bundle) {
      bundle.value = nextBundle;
      await nextTick();
    },
    async updateScheduler(nextScheduler: FrameScheduler) {
      scheduler.value = nextScheduler;
      await nextTick();
    },
    unmount() {
      app.unmount();
      canvasListeners.restore();
    },
  };
}

test('F13 Vue mount, double mount, action update and unmount keep one controller and zero hook listeners', async () => {
  installGetContext('ctx');
  const container = createContainer();
  const scheduler = new RecordingScheduler();

  const first = mountHarness(container, { scheduler });
  assert.equal(first.live.size, 1);
  const controller = [...first.live][0];
  assert.equal(controller.running, true);
  assert.equal(controller.pendingFrames, 1);
  assert.equal(scheduler.pending.size, 1);
  assert.equal(first.nodeListeners.length, 0, 'hook registers no container listeners');
  assert.equal(first.canvasListeners.active.length, 0, 'hook registers no canvas listeners');

  await first.update('walk');

  assert.equal(first.live.size, 1);
  assert.equal([...first.live][0], controller, 'same controller survives an action update');
  assert.equal(controller.pendingFrames, 1);
  assert.equal(scheduler.pending.size, 1);
  assert.equal(scheduler.requests, 1);
  assert.equal(first.character?.baseId, 'humanoid-64');

  first.unmount();

  assert.equal(first.live.size, 0);
  assert.equal(controller.running, false);
  assert.equal(controller.pendingFrames, 0);
  assert.equal(scheduler.pending.size, 0);
  assert.equal(first.character, null);
  assert.equal(first.nodeListeners.length, 0);
  assert.equal(first.canvasListeners.active.length, 0);

  const second = mountHarness(container, { scheduler });
  assert.equal(second.live.size, 1);
  const remounted = [...second.live][0];
  assert.equal(remounted.running, true);
  assert.equal(remounted.pendingFrames, 1);
  assert.equal(scheduler.pending.size, 1);

  second.unmount();

  assert.equal(second.live.size, 0);
  assert.equal(remounted.running, false);
  assert.equal(remounted.pendingFrames, 0);
  assert.equal(scheduler.pending.size, 0);
  assert.equal(second.nodeListeners.length, 0);
});

test('F13 Vue container with null 2d context still mounts and tears down', () => {
  installGetContext('null');
  const container = createContainer();
  const scheduler = new RecordingScheduler();
  const view = mountHarness(container, { scheduler });

  assert.equal(view.live.size, 1);
  const controller = [...view.live][0];
  assert.equal(controller.running, true);
  assert.equal(controller.pendingFrames, 1);
  assert.equal(scheduler.pending.size, 1);

  view.unmount();

  assert.equal(view.live.size, 0);
  assert.equal(controller.running, false);
  assert.equal(controller.pendingFrames, 0);
  assert.equal(scheduler.pending.size, 0);
});

test('F2 Vue bundle or scheduler change recreates runtime with the current action and one controller', async () => {
  installGetContext('ctx');
  const container = createContainer();
  const firstScheduler = new RecordingScheduler();
  const view = mountHarness(container, { scheduler: firstScheduler, bundle: BUNDLE });

  await view.update('walk');

  assert.equal(view.live.size, 1);
  const firstController = [...view.live][0];
  const firstCharacter = view.character;
  assert.equal(firstCharacter?.baseId, 'humanoid-64');
  assert.equal(firstScheduler.pending.size, 1);

  const altBundle = { ...BUNDLE, id: 'example.hero.alt' } satisfies V2Bundle;
  await view.updateBundle(altBundle);

  assert.equal(view.live.size, 1);
  const secondController = [...view.live][0];
  assert.notEqual(secondController, firstController, 'bundle change creates a fresh controller');
  assert.equal(firstController.running, false);
  assert.equal(firstController.pendingFrames, 0);
  assert.equal(secondController.running, true);
  assert.equal(secondController.pendingFrames, 1);
  assert.equal(firstScheduler.pending.size, 1, 'old scheduler has exactly the new controller handle');
  const secondCharacter = view.character;
  assert.notEqual(secondCharacter, firstCharacter);
  assert.equal(secondCharacter?.contentHash, compileV2Character(altBundle).contentHash);
  firstScheduler.runNext(0);
  assert.deepEqual(drawLog.at(-1)?.data, compileV2Character(altBundle).frames.walk.frames[0]!.rgba);

  const secondScheduler = new RecordingScheduler();
  await view.updateScheduler(secondScheduler);

  assert.equal(view.live.size, 1);
  const thirdController = [...view.live][0];
  assert.notEqual(thirdController, secondController, 'scheduler change creates a fresh controller');
  assert.equal(secondController.running, false);
  assert.equal(secondController.pendingFrames, 0);
  assert.equal(firstScheduler.pending.size, 0, 'old scheduler handle cancelled');
  assert.equal(thirdController.running, true);
  assert.equal(thirdController.pendingFrames, 1);
  assert.equal(secondScheduler.pending.size, 1);
  assert.equal(secondScheduler.requests, 1, 'no duplicate rAF request');
  const thirdCharacter = view.character;
  assert.notEqual(thirdCharacter, secondCharacter);
  secondScheduler.runNext(0);
  assert.deepEqual(drawLog.at(-1)?.data, compileV2Character(altBundle).frames.walk.frames[0]!.rgba);

  view.unmount();

  assert.equal(view.live.size, 0);
  assert.equal(thirdController.running, false);
  assert.equal(secondScheduler.pending.size, 0);
  assert.equal(view.character, null);
});

test('Vue hook applies latest callbacks without recreating the controller', async () => {
  installGetContext('ctx');
  const container = createContainer();
  const scheduler = new RecordingScheduler();
  const firstEvents: string[] = [];
  const secondEvents: string[] = [];
  const onController = ref<(controller: CharacterController | null) => void>((controller) => {
    firstEvents.push(controller ? 'set' : 'clear');
  });
  const onCharacter = ref<(character: V2Character | null) => void>((character) => {
    firstEvents.push(character ? 'set' : 'clear');
  });
  const secondCallbacks = {
    onController: (controller: CharacterController | null) => {
      secondEvents.push(controller ? 'set' : 'clear');
    },
    onCharacter: (character: V2Character | null) => {
      secondEvents.push(character ? 'set' : 'clear');
    },
  };
  const Harness = defineComponent({
    setup() {
      const { canvasRef } = usePxsCharacter({
        bundle: BUNDLE,
        action: 'idle',
        scheduler,
        onController,
        onCharacter,
      });
      return () => h('canvas', { ref: canvasRef });
    },
  });
  const app = createApp(Harness);
  app.mount(container);

  assert.equal(scheduler.pending.size, 1);
  const requestsAfterMount = scheduler.requests;
  const firstEventsAfterMount = firstEvents.length;
  assert.ok(firstEventsAfterMount >= 2, 'first callbacks observed initial creation');

  onController.value = secondCallbacks.onController;
  onCharacter.value = secondCallbacks.onCharacter;
  await nextTick();

  assert.equal(scheduler.pending.size, 1);
  assert.equal(scheduler.requests, requestsAfterMount, 'callback update does not recreate the controller');
  assert.equal(secondEvents.length, 0, 'new callbacks are not replayed on callback-only update');

  app.unmount();

  assert.equal(scheduler.pending.size, 0);
  assert.deepEqual(secondEvents, ['clear', 'clear'], 'latest callbacks observe teardown');
  assert.equal(firstEvents.length, firstEventsAfterMount, 'stale callbacks are not invoked after replacement');
});

test('Vue hook mounts with a reactive bundle proxy', () => {
  installGetContext('ctx');
  const container = createContainer();
  const scheduler = new RecordingScheduler();
  const reactiveBundle = reactive(BUNDLE);
  const mounted: { character: V2Character | null } = { character: null };
  const Harness = defineComponent({
    setup() {
      const { canvasRef } = usePxsCharacter({
        bundle: reactiveBundle,
        action: 'idle',
        scheduler,
        onCharacter: (value) => {
          mounted.character = value;
        },
      });
      return () => h('canvas', { ref: canvasRef });
    },
  });
  const app = createApp(Harness);
  app.mount(container);

  assert.ok(mounted.character, 'controller character mounted with reactive bundle');
  assert.equal(mounted.character.baseId, 'humanoid-64');
  assert.equal(scheduler.pending.size, 1);

  app.unmount();
  assert.equal(scheduler.pending.size, 0);
});

test('Vue hook draws only 64x64 frames through the public Canvas2D renderer', async () => {
  installGetContext('ctx');
  const container = createContainer();
  const scheduler = new RecordingScheduler();
  const view = mountHarness(container, { scheduler });
  const canvas = container.querySelector('canvas');
  assert.ok(canvas);
  const compiled = compileV2Character(BUNDLE);

  await view.update('walk');
  scheduler.runNext(0);

  assert.equal(canvas.width, 64);
  assert.equal(canvas.height, 64);
  assert.equal(drawLog.length, 1);
  assert.equal(drawLog[0]!.width, 64);
  assert.equal(drawLog[0]!.height, 64);
  assert.equal(drawLog[0]!.x, 0);
  assert.equal(drawLog[0]!.y, 0);
  assert.deepEqual(drawLog[0]!.data, compiled.frames.walk.frames[0]!.rgba);

  scheduler.runNext(compiled.frames.walk.frames[0]!.durationMs);

  assert.equal(drawLog.length, 2);
  assert.equal(drawLog[1]!.width, 64);
  assert.equal(drawLog[1]!.height, 64);
  assert.deepEqual(drawLog[1]!.data, compiled.frames.walk.frames[1]!.rgba);

  view.unmount();
});

test('Vue invalid action rejects setup and leaves no running controller or pending frame', async () => {
  installGetContext('ctx');
  const container = createContainer();
  const scheduler = new RecordingScheduler();
  const controllers: CharacterController[] = [];
  let liveCount = 0;
  let character: V2Character | null = null;
  const errors: unknown[] = [];
  const consoleError = console.error;
  const consoleWarn = console.warn;
  console.error = (...args: unknown[]) => {
    errors.push(args);
  };
  console.warn = (...args: unknown[]) => {
    errors.push(args);
  };
  try {
    const Harness = defineComponent({
      setup() {
        const { canvasRef } = usePxsCharacter({
          bundle: BUNDLE,
          action: 'missing',
          scheduler,
          onController: (controller) => {
            if (controller) {
              controllers.push(controller);
              liveCount += 1;
              return;
            }
            liveCount = 0;
          },
          onCharacter: (value) => {
            character = value;
          },
        });
        return () => h('canvas', { ref: canvasRef });
      },
    });
    const app = createApp(Harness);
    let thrown: unknown = null;
    try {
      app.mount(container);
      await nextTick();
    } catch (error) {
      thrown = error;
    }
    assert.ok(thrown instanceof Error, 'invalid action propagates setup failure');
    try {
      app.unmount();
    } catch {
      // Vue may have partially mounted the failed app.
    }
  } finally {
    console.error = consoleError;
    console.warn = consoleWarn;
  }

  assert.ok(controllers.length >= 1, 'setup reached controller creation');
  assert.equal(liveCount, 0);
  assert.equal(character, null);
  for (const controller of controllers) {
    assert.equal(controller.running, false);
    assert.equal(controller.pendingFrames, 0);
  }
  assert.equal(scheduler.pending.size, 0);
  assert.equal(scheduler.requests, 0, 'action validation happens before start schedules a frame');
});

