import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { SCHEMA_VERSION } from 'pxs-gen/protocol';
import type { CharacterBundle } from 'pxs-gen/protocol';
import type { CharacterController, FrameScheduler } from 'pxs-gen/render-canvas2d';
import type { Runtime } from 'pxs-gen/runtime';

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

function trackListeners(target: EventTarget) {
  const active: Array<{ type: string; listener: unknown; capture: boolean }> = [];
  const add = target.addEventListener.bind(target);
  const remove = target.removeEventListener.bind(target);
  const captureOf = (options: unknown): boolean =>
    typeof options === 'boolean' ? options : Boolean((options as { capture?: boolean } | undefined)?.capture);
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

interface HarnessProps {
  action?: string;
  scheduler: FrameScheduler;
  onController: (controller: CharacterController | null) => void;
  onRuntime: (runtime: Runtime | null) => void;
}

function Harness(props: HarnessProps) {
  const canvasRef = usePxsCharacter({
    bundle: BUNDLE,
    action: props.action,
    scheduler: props.scheduler,
    onController: props.onController,
    onRuntime: props.onRuntime,
  });
  return React.createElement('canvas', { ref: canvasRef });
}

function renderRoot(container: HTMLElement, action?: string) {
  const scheduler = new RecordingScheduler();
  const live = new Set<CharacterController>();
  let current: CharacterController | null = null;
  let created = 0;
  let runtime: Runtime | null = null;
  const onController = (controller: CharacterController | null) => {
    if (controller) {
      created += 1;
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
  const mountNode = win.document.createElement('div');
  container.appendChild(mountNode);
  const root = createRoot(mountNode);
  const element = (nextAction?: string) =>
    React.createElement(
      React.StrictMode,
      null,
      React.createElement(Harness, {
        action: nextAction,
        scheduler,
        onController,
        onRuntime,
      }),
    );
  React.act(() => {
    root.render(element(action));
  });
  return {
    root,
    scheduler,
    live,
    get created() {
      return created;
    },
    get runtime() {
      return runtime;
    },
    update(nextAction?: string) {
      React.act(() => {
        root.render(element(nextAction));
      });
    },
    unmount() {
      React.act(() => {
        root.unmount();
      });
    },
  };
}

function createContainer(): HTMLElement {
  const container = win.document.createElement('div');
  win.document.body.appendChild(container);
  return container;
}

test('F13 React StrictMode mount, action update and unmount keep one controller and zero leaks', () => {
  installGetContext('ctx');
  const container = createContainer();
  const listeners = trackListeners(container);
  const view = renderRoot(container);

  assert.ok(view.created >= 2, 'StrictMode double-invoked the effect');
  assert.equal(view.live.size, 1);
  const controller = [...view.live][0];
  assert.equal(controller.running, true);
  assert.equal(controller.pendingFrames, 1);
  assert.equal(view.scheduler.pending.size, 1);
  const requestsBeforeUpdate = view.scheduler.requests;

  view.update('greet');

  assert.equal(view.live.size, 1);
  assert.equal([...view.live][0], controller, 'same controller survives an action update');
  assert.equal(controller.pendingFrames, 1);
  assert.equal(view.scheduler.pending.size, 1);
  assert.equal(view.scheduler.requests, requestsBeforeUpdate);
  assert.equal(view.runtime?.snapshot().pendingIntents, 1);

  view.unmount();

  assert.equal(view.live.size, 0);
  assert.equal(controller.running, false);
  assert.equal(controller.pendingFrames, 0);
  assert.equal(view.scheduler.pending.size, 0);
  assert.ok(view.scheduler.cancelled.length >= 1);
  assert.equal(view.runtime, null);
  assert.equal(listeners.length, 0);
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
});
