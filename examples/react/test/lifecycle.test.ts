import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { V2Bundle } from 'pxs-gen/protocol';
import { compileV2Character } from 'pxs-gen/pixel';
import type { V2Character } from 'pxs-gen/pixel';
import type { CharacterController, FrameScheduler } from 'pxs-gen/render-canvas2d';

const dom = new JSDOM('<!doctype html><html><body></body></html>');
const win = dom.window;
const globalRecord = globalThis as unknown as Record<string, unknown>;
for (const key of [
  'window',
  'document',
  'navigator',
  'HTMLElement',
  'HTMLCanvasElement',
  'Element',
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
globalRecord.IS_REACT_ACT_ENVIRONMENT = true;

const React = await import('react');
const { createRoot } = await import('react-dom/client');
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

const frameworkListenerKeys = (() => {
  const probe = win.document.createElement('div');
  win.document.body.appendChild(probe);
  const listeners = trackListeners(probe);
  const root = createRoot(probe);
  React.act(() => {
    root.render(React.createElement('div'));
  });
  const keys = new Set(listeners.map((entry) => `${entry.type}|${entry.capture}`));
  React.act(() => {
    root.unmount();
  });
  probe.remove();
  return keys;
})();

function hookOwnedListeners(listeners: readonly ListenerRecord[]): ListenerRecord[] {
  return listeners.filter((entry) => !frameworkListenerKeys.has(`${entry.type}|${entry.capture}`));
}

interface HarnessProps {
  bundle: V2Bundle;
  action?: string;
  scheduler: FrameScheduler;
  onController: (controller: CharacterController | null) => void;
  onCharacter: (character: V2Character | null) => void;
}

function Harness(props: HarnessProps) {
  const canvasRef = usePxsCharacter({
    bundle: props.bundle,
    action: props.action,
    scheduler: props.scheduler,
    onController: props.onController,
    onCharacter: props.onCharacter,
  });
  return React.createElement('canvas', { ref: canvasRef });
}

interface RootState {
  bundle: V2Bundle;
  action?: string;
  scheduler: FrameScheduler;
}

function renderRoot(container: HTMLElement, initial: Partial<RootState> = {}) {
  const state: RootState = {
    bundle: initial.bundle ?? BUNDLE,
    action: initial.action,
    scheduler: initial.scheduler ?? new RecordingScheduler(),
  };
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
  const mountNode = win.document.createElement('div');
  container.appendChild(mountNode);
  const nodeListeners = trackListeners(mountNode);
  const canvasListeners = trackCanvasListeners();
  const root = createRoot(mountNode);
  const element = () =>
    React.createElement(
      React.StrictMode,
      null,
      React.createElement(Harness, {
        bundle: state.bundle,
        action: state.action,
        scheduler: state.scheduler,
        onController,
        onCharacter,
      }),
    );
  React.act(() => {
    root.render(element());
  });
  return {
    root,
    mountNode,
    nodeListeners,
    canvasListeners,
    live,
    get scheduler() {
      return state.scheduler as RecordingScheduler;
    },
    get character() {
      return character;
    },
    update(nextAction?: string) {
      state.action = nextAction;
      React.act(() => {
        root.render(element());
      });
    },
    updateBundle(nextBundle: V2Bundle) {
      state.bundle = nextBundle;
      React.act(() => {
        root.render(element());
      });
    },
    updateScheduler(nextScheduler: FrameScheduler) {
      state.scheduler = nextScheduler;
      React.act(() => {
        root.render(element());
      });
    },
    unmount() {
      React.act(() => {
        root.unmount();
      });
      canvasListeners.restore();
    },
  };
}

function createContainer(): HTMLElement {
  const container = win.document.createElement('div');
  win.document.body.appendChild(container);
  return container;
}

test('F13 React StrictMode mount, action update and unmount keep one controller and zero hook listeners', () => {
  installGetContext('ctx');
  const container = createContainer();
  const view = renderRoot(container);

  assert.equal(view.live.size, 1);
  const controller = [...view.live][0];
  assert.equal(controller.running, true);
  assert.equal(controller.pendingFrames, 1);
  assert.equal(view.scheduler.pending.size, 1);
  assert.equal(view.canvasListeners.active.length, 0, 'hook registers no canvas listeners');
  assert.equal(hookOwnedListeners(view.nodeListeners).length, 0, 'hook registers no root listeners');
  const requestsBeforeUpdate = view.scheduler.requests;
  assert.equal(view.character?.baseId, 'humanoid-64');

  view.update('walk');

  assert.equal(view.live.size, 1);
  assert.equal([...view.live][0], controller, 'same controller survives an action update');
  assert.equal(controller.pendingFrames, 1);
  assert.equal(view.scheduler.pending.size, 1);
  assert.equal(view.scheduler.requests, requestsBeforeUpdate);
  assert.equal(hookOwnedListeners(view.nodeListeners).length, 0);
  assert.equal(view.canvasListeners.active.length, 0);

  view.unmount();

  assert.equal(view.live.size, 0);
  assert.equal(controller.running, false);
  assert.equal(controller.pendingFrames, 0);
  assert.equal(view.scheduler.pending.size, 0);
  assert.ok(view.scheduler.cancelled.length >= 1);
  assert.equal(view.character, null);
  assert.equal(hookOwnedListeners(view.nodeListeners).length, 0, 'hook-owned listeners removed on unmount');
  assert.equal(view.canvasListeners.active.length, 0, 'canvas has no surviving listeners');
});

test('F13 React container with null 2d context still mounts and tears down', () => {
  installGetContext('null');
  const container = createContainer();
  const view = renderRoot(container);

  assert.equal(view.live.size, 1);
  const controller = [...view.live][0];
  assert.equal(controller.running, true);
  assert.equal(controller.pendingFrames, 1);
  assert.equal(view.scheduler.pending.size, 1);

  view.unmount();

  assert.equal(view.live.size, 0);
  assert.equal(controller.running, false);
  assert.equal(controller.pendingFrames, 0);
  assert.equal(view.scheduler.pending.size, 0);
  assert.equal(view.canvasListeners.active.length, 0);
});

test('F2 React bundle or scheduler change recreates runtime with the current action and one controller', () => {
  installGetContext('ctx');
  const container = createContainer();
  const firstScheduler = new RecordingScheduler();
  const view = renderRoot(container, { action: 'walk', scheduler: firstScheduler });

  assert.equal(view.live.size, 1);
  const firstController = [...view.live][0];
  const firstCharacter = view.character;
  assert.equal(firstCharacter?.baseId, 'humanoid-64');
  assert.equal(firstScheduler.pending.size, 1);

  const altBundle = { ...BUNDLE, id: 'example.hero.alt' } satisfies V2Bundle;
  view.updateBundle(altBundle);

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
  view.updateScheduler(secondScheduler);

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

test('React invalid action rejects setup and leaves no running controller or pending frame', () => {
  installGetContext('ctx');
  const container = createContainer();
  const scheduler = new RecordingScheduler();
  const controllers: CharacterController[] = [];
  let liveCount = 0;
  let character: V2Character | null = null;
  const onController = (controller: CharacterController | null) => {
    if (controller) {
      controllers.push(controller);
      liveCount += 1;
      return;
    }
    liveCount = 0;
  };
  const root = createRoot(container);
  let thrown: unknown = null;
  try {
    React.act(() => {
      root.render(
        React.createElement(
          React.StrictMode,
          null,
          React.createElement(Harness, {
            bundle: BUNDLE,
            action: 'missing',
            scheduler,
            onController,
            onCharacter: (value) => {
              character = value;
            },
          }),
        ),
      );
    });
  } catch (error) {
    thrown = error;
  }

  assert.ok(thrown instanceof Error, 'invalid action propagates setup failure');
  assert.ok(controllers.length >= 1, 'setup reached controller creation');
  assert.equal(liveCount, 0, 'rollback clears the live controller');
  assert.equal(character, null);
  for (const controller of controllers) {
    assert.equal(controller.running, false);
    assert.equal(controller.pendingFrames, 0);
  }
  assert.equal(scheduler.pending.size, 0);
  assert.equal(scheduler.requests, 0, 'action validation happens before start schedules a frame');

  try {
    React.act(() => {
      root.unmount();
    });
  } catch {
    // React may have already unmounted the failed root.
  }
});

test('React hook applies latest callbacks without recreating the controller', () => {
  installGetContext('ctx');
  const container = createContainer();
  const scheduler = new RecordingScheduler();
  const firstEvents: string[] = [];
  const secondEvents: string[] = [];
  const firstCallbacks = {
    onController: (controller: CharacterController | null) => {
      firstEvents.push(controller ? 'set' : 'clear');
    },
    onCharacter: (character: V2Character | null) => {
      firstEvents.push(character ? 'set' : 'clear');
    },
  };
  const secondCallbacks = {
    onController: (controller: CharacterController | null) => {
      secondEvents.push(controller ? 'set' : 'clear');
    },
    onCharacter: (character: V2Character | null) => {
      secondEvents.push(character ? 'set' : 'clear');
    },
  };
  interface CallbackHarnessProps {
    onController: (controller: CharacterController | null) => void;
    onCharacter: (character: V2Character | null) => void;
  }
  function CallbackHarness(props: CallbackHarnessProps) {
    const canvasRef = usePxsCharacter({
      bundle: BUNDLE,
      action: 'idle',
      scheduler,
      onController: props.onController,
      onCharacter: props.onCharacter,
    });
    return React.createElement('canvas', { ref: canvasRef });
  }
  const root = createRoot(container);
  const render = (callbacks: CallbackHarnessProps) =>
    React.createElement(React.StrictMode, null, React.createElement(CallbackHarness, callbacks));

  React.act(() => {
    root.render(render(firstCallbacks));
  });
  assert.equal(scheduler.pending.size, 1);
  const requestsAfterMount = scheduler.requests;
  const firstEventsAfterMount = firstEvents.length;
  assert.ok(firstEvents.includes('set'), 'first callbacks observed initial creation');

  React.act(() => {
    root.render(render(secondCallbacks));
  });
  assert.equal(scheduler.pending.size, 1);
  assert.equal(scheduler.requests, requestsAfterMount, 'callback update does not recreate the controller');
  assert.equal(secondEvents.length, 0, 'new callbacks are not replayed on callback-only update');

  React.act(() => {
    root.unmount();
  });
  assert.equal(scheduler.pending.size, 0);
  assert.deepEqual(secondEvents, ['clear', 'clear'], 'latest callbacks observe teardown');
  assert.equal(firstEvents.length, firstEventsAfterMount, 'stale callbacks are not invoked after replacement');
});

test('React hook draws only 64x64 frames through the public Canvas2D renderer', () => {
  installGetContext('ctx');
  const container = createContainer();
  const scheduler = new RecordingScheduler();
  const view = renderRoot(container, { action: 'walk', scheduler });
  const canvas = view.mountNode.querySelector('canvas');
  assert.ok(canvas);
  const compiled = compileV2Character(BUNDLE);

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
