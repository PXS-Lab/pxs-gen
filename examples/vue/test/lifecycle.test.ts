import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { SCHEMA_VERSION } from 'pxs-gen/protocol';
import type { CharacterBundle } from 'pxs-gen/protocol';
import type { CharacterController, FrameScheduler } from 'pxs-gen/render-canvas2d';
import type { Runtime } from 'pxs-gen/runtime';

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

const { createApp, defineComponent, h, isReactive, nextTick, reactive, ref } = await import('vue');
const { usePxsCharacter } = await import('../src/usePxsCharacter.ts');

const BUNDLE = {
  schemaVersion: SCHEMA_VERSION,
  id: 'example.hero',
  rig: {
    id: 'humanoid.standard',
    referenceHeight: 1,
    facing: { mode: '2dir', canonicalDirection: 'e' },
    sockets: { root: { pivot: [0, 0, 0] } },
    slots: { body: { socket: 'root', group: 'body' } },
    extensions: {
      'pxs.rig2d': {
        defaultProjection: { cellWidth: 16, cellHeight: 16, groundY: 12, pixelsPerUnit: 8 },
        batches: [{ id: 'body', slots: ['body'] }],
      },
    },
  },
  palette: {
    id: 'hero',
    name: 'Hero',
    slots: { armor: { baseColor: [80, 120, 200, 255] } },
    extensions: { 'pxs.shading2d': { ink: [20, 20, 20, 255] } },
  },
  parts: {
    body: {
      id: 'body',
      name: 'Body',
      slot: 'body',
      representations: {
        'pxs-2d': { anchor: [0, 0], symbols: { A: { kind: 'color', slot: 'armor' } }, grid: ['A'] },
      },
    },
  },
  actions: {
    idle: { id: 'idle', priority: 0, loop: true, clipId: 'idle' },
    greet: { id: 'greet', priority: 1, loop: false, clipId: 'greet' },
  },
  clips: {
    idle: { id: 'idle', loop: true, frames: [{ durationMs: 100, sockets: {} }] },
    greet: { id: 'greet', loop: false, frames: [{ durationMs: 100, sockets: {} }] },
  },
  equipment: { body: 'body' },
} satisfies CharacterBundle;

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
}

function installGetContext(mode: 'ctx' | 'null'): void {
  const prototype = win.HTMLCanvasElement.prototype as unknown as {
    getContext: (contextId: string) => unknown;
  };
  prototype.getContext = (contextId: string) => {
    if (contextId !== '2d') return null;
    if (mode === 'null') return null;
    return {
      createImageData(width: number, height: number) {
        return { data: new Uint8ClampedArray(width * height * 4) };
      },
      putImageData() {},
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
  bundle: CharacterBundle;
  scheduler: FrameScheduler;
}

function mountHarness(container: HTMLElement, initial: Partial<MountState> = {}) {
  const bundle = ref<CharacterBundle>(initial.bundle ?? BUNDLE);
  const scheduler = ref<FrameScheduler>(initial.scheduler ?? new RecordingScheduler());
  const action = ref<string | undefined>(undefined);
  const live = new Set<CharacterController>();
  let current: CharacterController | null = null;
  let runtime: Runtime | null = null;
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
  const onRuntime = (value: Runtime | null) => {
    runtime = value;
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
        onRuntime,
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
    get runtime() {
      return runtime;
    },
    async update(nextAction: string) {
      action.value = nextAction;
      await nextTick();
    },
    async updateBundle(nextBundle: CharacterBundle) {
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

  await first.update('greet');

  assert.equal(first.live.size, 1);
  assert.equal([...first.live][0], controller, 'same controller survives an action update');
  assert.equal(controller.pendingFrames, 1);
  assert.equal(scheduler.pending.size, 1);
  assert.equal(scheduler.requests, 1);
  assert.equal(first.runtime?.snapshot().pendingIntents, 1);

  first.unmount();

  assert.equal(first.live.size, 0);
  assert.equal(controller.running, false);
  assert.equal(controller.pendingFrames, 0);
  assert.equal(scheduler.pending.size, 0);
  assert.equal(first.runtime, null);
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

  await view.update('greet');

  assert.equal(view.live.size, 1);
  const firstController = [...view.live][0];
  const firstRuntime = view.runtime;
  assert.equal(firstRuntime?.snapshot().pendingIntents, 1);
  assert.equal(firstScheduler.pending.size, 1);

  await view.updateBundle({ ...BUNDLE, id: 'example.hero.alt' } as CharacterBundle);

  assert.equal(view.live.size, 1);
  const secondController = [...view.live][0];
  assert.notEqual(secondController, firstController, 'bundle change creates a fresh controller');
  assert.equal(firstController.running, false);
  assert.equal(firstController.pendingFrames, 0);
  assert.equal(secondController.running, true);
  assert.equal(secondController.pendingFrames, 1);
  assert.equal(firstScheduler.pending.size, 1, 'old scheduler has exactly the new controller handle');
  const secondRuntime = view.runtime;
  assert.notEqual(secondRuntime, firstRuntime);
  assert.equal(secondRuntime?.snapshot().pendingIntents, 1, 'new runtime receives the unchanged action');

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
  const thirdRuntime = view.runtime;
  assert.notEqual(thirdRuntime, secondRuntime);
  assert.equal(thirdRuntime?.snapshot().pendingIntents, 1, 'new runtime receives the unchanged action');

  view.unmount();

  assert.equal(view.live.size, 0);
  assert.equal(thirdController.running, false);
  assert.equal(secondScheduler.pending.size, 0);
  assert.equal(view.runtime, null);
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
  const onRuntime = ref<(runtime: Runtime | null) => void>((runtime) => {
    firstEvents.push(runtime ? 'set' : 'clear');
  });
  const secondCallbacks = {
    onController: (controller: CharacterController | null) => {
      secondEvents.push(controller ? 'set' : 'clear');
    },
    onRuntime: (runtime: Runtime | null) => {
      secondEvents.push(runtime ? 'set' : 'clear');
    },
  };
  const Harness = defineComponent({
    setup() {
      const { canvasRef } = usePxsCharacter({
        bundle: BUNDLE,
        action: 'idle',
        scheduler,
        onController,
        onRuntime,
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
  onRuntime.value = secondCallbacks.onRuntime;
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
  assert.equal(isReactive(reactiveBundle), true);
  const mounted: { runtime: Runtime | null } = { runtime: null };
  const Harness = defineComponent({
    setup() {
      const { canvasRef } = usePxsCharacter({
        bundle: reactiveBundle,
        action: 'idle',
        scheduler,
        onRuntime: (value) => {
          mounted.runtime = value;
        },
      });
      return () => h('canvas', { ref: canvasRef });
    },
  });
  const app = createApp(Harness);
  app.mount(container);

  assert.ok(mounted.runtime, 'controller runtime mounted with reactive bundle');
  assert.equal(scheduler.pending.size, 1);
  assert.equal(mounted.runtime.snapshot().pendingIntents, 1);

  app.unmount();
  assert.equal(scheduler.pending.size, 0);
});

test('Vue invalid action rejects setup and leaves no running controller or pending frame', async () => {
  installGetContext('ctx');
  const container = createContainer();
  const scheduler = new RecordingScheduler();
  const controllers: CharacterController[] = [];
  let liveCount = 0;
  let runtime: Runtime | null = null;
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
          onRuntime: (value) => {
            runtime = value;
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
  assert.equal(runtime, null);
  for (const controller of controllers) {
    assert.equal(controller.running, false);
    assert.equal(controller.pendingFrames, 0);
  }
  assert.equal(scheduler.pending.size, 0);
  assert.equal(scheduler.requests, 0, 'action validation happens before start schedules a frame');
});
