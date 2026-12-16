import test from 'node:test';
import assert from 'node:assert/strict';

import { compileV2Character } from '@pxs-gen/pixel';
import type { V2Character, V2Frame } from '@pxs-gen/pixel';
import { ACTION_LIB_VERSION, BASE_ID, PRESET_ACTION_IDS, type V2Bundle } from '@pxs-gen/protocol';
import { createV2Playback } from '@pxs-gen/runtime';
import type { V2PlaybackSample } from '@pxs-gen/runtime';
import { CharacterController, definePxsCharacter, drawFrame } from '../src/index.ts';
import type { FrameScheduler, PixelDrawingContext } from '../src/index.ts';

function makeFrame(actionId: string, frameIndex: number, durationMs: number, marker: number): V2Frame {
  const rgba = new Uint8ClampedArray(64 * 64 * 4);
  rgba[0] = marker;
  rgba[1] = marker + 1;
  rgba[2] = marker + 2;
  rgba[3] = 255;
  return {
    actionId,
    frameIndex,
    width: 64,
    height: 64,
    durationMs,
    requestedPose: 'default',
    resolvedPose: 'default',
    rgba,
  };
}

const character: V2Character = {
  contentHash: 'v2-controller-test',
  baseId: 'humanoid-64',
  actionLib: '1.0.0',
  canvas: 64,
  groundY: 50,
  frames: {
    idle: { loop: true, frames: [makeFrame('idle', 0, 100, 1), makeFrame('idle', 1, 100, 11)] },
    jump: { loop: false, frames: [makeFrame('jump', 0, 100, 21), makeFrame('jump', 1, 100, 31)] },
    ext_spin: { loop: true, frames: [makeFrame('ext_spin', 0, 75, 41), makeFrame('ext_spin', 1, 75, 51)] },
    ext_once: { loop: false, frames: [makeFrame('ext_once', 0, 80, 61), makeFrame('ext_once', 1, 120, 71)] },
  },
  diagnostics: [],
  poseCoverage: {},
};

// Compile-time contract: drawFrame accepts only the public 2.0 frame shape, not a legacy PixelFrame.
// @ts-expect-error a frame without V2Frame requestedPose/resolvedPose is rejected
const _legacyFrameNotAccepted: Parameters<typeof drawFrame>[1] = {
  actionId: 'idle',
  frameIndex: 0,
  width: 64,
  height: 64,
  durationMs: 100,
  rgba: new Uint8ClampedArray(64 * 64 * 4),
};
void _legacyFrameNotAccepted;

class RecordingScheduler implements FrameScheduler {
  private nextHandle = 1;
  readonly pending = new Map<number, (timestamp: number) => number>();
  readonly cancelled: number[] = [];

  requestAnimationFrame(callback: (timestamp: number) => number): number {
    const handle = this.nextHandle;
    this.nextHandle += 1;
    this.pending.set(handle, callback);
    return handle;
  }

  cancelAnimationFrame(handle: number): void {
    this.cancelled.push(handle);
    this.pending.delete(handle);
  }

  runNext(timestamp: number): number {
    const first = this.pending.entries().next();
    assert.ok(!first.done, 'a frame is scheduled');
    const [handle, callback] = first.value;
    this.pending.delete(handle);
    return callback(timestamp);
  }
}

interface DrawOperation {
  kind: 'createImageData' | 'putImageData' | 'clearRect';
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  data?: Uint8ClampedArray;
}

class RecordingContext implements PixelDrawingContext {
  readonly operations: DrawOperation[] = [];
  scribble = false;

  createImageData(width: number, height: number): { data: Uint8ClampedArray } {
    this.operations.push({ kind: 'createImageData', width, height });
    return { data: new Uint8ClampedArray(width * height * 4) };
  }

  putImageData(imageData: unknown, x: number, y: number): void {
    const image = imageData as { data: Uint8ClampedArray };
    this.operations.push({ kind: 'putImageData', x, y, data: new Uint8ClampedArray(image.data) });
    if (this.scribble) image.data.fill(255);
  }

  clearRect(x: number, y: number, width: number, height: number): void {
    this.operations.push({ kind: 'clearRect', x, y, width, height });
  }
}

type FrameHandler = (sample: V2PlaybackSample, frame: V2Frame | null) => void;

function setup(options: { speed?: 0.25 | 0.5 | 1 | 2; onFrame?: FrameHandler } = {}) {
  const scheduler = new RecordingScheduler();
  const events: Array<{ sample: V2PlaybackSample; frame: V2Frame | null }> = [];
  const controller = new CharacterController({
    character,
    scheduler,
    speed: options.speed,
    onFrame: (sample, frame) => {
      events.push({ sample, frame });
      options.onFrame?.(sample, frame);
    },
  });
  return { controller, scheduler, events };
}

test('drawFrame writes V2Frame bytes through createImageData and putImageData at the requested offset', () => {
  const ctx = new RecordingContext();
  const frame = character.frames.idle.frames[0]!;
  const before = Uint8ClampedArray.from(frame.rgba);

  drawFrame(ctx, frame, { x: 5, y: 7 });

  assert.equal(ctx.operations.length, 2);
  assert.deepEqual(ctx.operations[0], { kind: 'createImageData', width: 64, height: 64 });
  assert.equal(ctx.operations[1]!.kind, 'putImageData');
  assert.equal(ctx.operations[1]!.x, 5);
  assert.equal(ctx.operations[1]!.y, 7);
  assert.deepEqual(ctx.operations[1]!.data, before);
  assert.deepEqual(frame.rgba, before);

  ctx.scribble = true;
  drawFrame(ctx, frame);
  assert.deepEqual(frame.rgba, before);
  assert.equal(ctx.operations[2]!.kind, 'createImageData');
  assert.equal(ctx.operations[3]!.kind, 'putImageData');
  assert.equal(ctx.operations[3]!.x, 0);
  assert.equal(ctx.operations[3]!.y, 0);
  assert.equal(ctx.operations.some((operation) => operation.kind === 'clearRect'), false);
});

test('CharacterController starts no loop before start and defaults to the first action on frame', () => {
  const { controller, scheduler, events } = setup();
  assert.equal(controller.running, false);
  assert.equal(controller.pendingFrames, 0);
  assert.equal(scheduler.pending.size, 0);

  controller.frame(0);

  assert.equal(controller.running, false);
  assert.equal(controller.pendingFrames, 0);
  assert.equal(events.length, 1);
  assert.deepEqual(events[0]!.sample, {
    actionId: 'idle',
    frameIndex: 0,
    frameCount: 2,
    elapsedMs: 0,
    finished: false,
  });
  assert.equal(events[0]!.frame, character.frames.idle.frames[0]);
});

test('CharacterController keeps one scheduled frame, advances by timestamp delta and stops cleanly', () => {
  const { controller, scheduler, events } = setup();
  controller.setAction('idle');

  controller.start();
  assert.equal(controller.running, true);
  assert.equal(controller.pendingFrames, 1);
  assert.equal(scheduler.pending.size, 1);

  controller.start();
  assert.equal(controller.pendingFrames, 1);
  assert.equal(scheduler.pending.size, 1);

  scheduler.runNext(1000);
  assert.equal(events[0]!.sample.elapsedMs, 0);
  assert.equal(events[0]!.sample.frameIndex, 0);
  assert.equal(controller.pendingFrames, 1);

  scheduler.runNext(1016);
  assert.equal(events[1]!.sample.elapsedMs, 16);
  assert.equal(events[1]!.sample.frameIndex, 0);

  scheduler.runNext(1100);
  assert.deepEqual(events[2]!.sample, {
    actionId: 'idle',
    frameIndex: 1,
    frameCount: 2,
    elapsedMs: 100,
    finished: false,
  });
  assert.equal(events[2]!.frame, character.frames.idle.frames[1]);

  const stale = [...scheduler.pending.entries()][0]!;
  controller.stop();
  assert.equal(controller.running, false);
  assert.equal(controller.pendingFrames, 0);
  assert.deepEqual(scheduler.cancelled, [stale[0]]);
  const count = events.length;
  stale[1](1200);
  assert.equal(events.length, count);
  assert.equal(controller.pendingFrames, 0);
});

test('CharacterController setAction switches actions and setSpeed delegates without resetting elapsed', () => {
  const { controller, scheduler, events } = setup({ speed: 2 });
  controller.start();
  scheduler.runNext(0);
  scheduler.runNext(50);
  assert.equal(events[1]!.sample.elapsedMs, 100);
  assert.equal(events[1]!.sample.frameIndex, 1);

  controller.setSpeed(0.5);
  scheduler.runNext(90);
  assert.equal(events[2]!.sample.elapsedMs, 120);
  assert.equal(events[2]!.sample.frameIndex, 1);

  controller.setAction('jump');
  scheduler.runNext(100);
  assert.deepEqual(events[3]!.sample, {
    actionId: 'jump',
    frameIndex: 0,
    frameCount: 2,
    elapsedMs: 5,
    finished: false,
  });

  scheduler.runNext(300);
  assert.deepEqual(events[4]!.sample, {
    actionId: 'jump',
    frameIndex: 1,
    frameCount: 2,
    elapsedMs: 105,
    finished: false,
  });
  scheduler.runNext(500);
  assert.deepEqual(events[5]!.sample, {
    actionId: 'jump',
    frameIndex: 1,
    frameCount: 2,
    elapsedMs: 200,
    finished: true,
  });
  controller.stop();
});

test('CharacterController wraps extension loop:true actions through scheduled frames', () => {
  const { controller, scheduler, events } = setup();
  controller.setAction('ext_spin');
  controller.start();

  scheduler.runNext(0);
  assert.deepEqual(events[0]!.sample, {
    actionId: 'ext_spin',
    frameIndex: 0,
    frameCount: 2,
    elapsedMs: 0,
    finished: false,
  });
  scheduler.runNext(100);
  assert.deepEqual(events[1]!.sample, {
    actionId: 'ext_spin',
    frameIndex: 1,
    frameCount: 2,
    elapsedMs: 100,
    finished: false,
  });
  assert.equal(events[1]!.frame, character.frames.ext_spin.frames[1]);
  scheduler.runNext(200);
  assert.deepEqual(events[2]!.sample, {
    actionId: 'ext_spin',
    frameIndex: 0,
    frameCount: 2,
    elapsedMs: 50,
    finished: false,
  });
  assert.equal(events[2]!.frame, character.frames.ext_spin.frames[0]);
  controller.stop();
});

test('CharacterController clamps and finishes extension loop:false actions through scheduled frames', () => {
  const { controller, scheduler, events } = setup();
  controller.setAction('ext_once');
  controller.start();

  scheduler.runNext(0);
  assert.deepEqual(events[0]!.sample, {
    actionId: 'ext_once',
    frameIndex: 0,
    frameCount: 2,
    elapsedMs: 0,
    finished: false,
  });
  scheduler.runNext(80);
  assert.deepEqual(events[1]!.sample, {
    actionId: 'ext_once',
    frameIndex: 1,
    frameCount: 2,
    elapsedMs: 80,
    finished: false,
  });
  assert.equal(events[1]!.frame, character.frames.ext_once.frames[1]);
  scheduler.runNext(280);
  assert.deepEqual(events[2]!.sample, {
    actionId: 'ext_once',
    frameIndex: 1,
    frameCount: 2,
    elapsedMs: 200,
    finished: true,
  });
  assert.equal(events[2]!.frame, character.frames.ext_once.frames[1]);
  scheduler.runNext(380);
  assert.deepEqual(events[3]!.sample, {
    actionId: 'ext_once',
    frameIndex: 1,
    frameCount: 2,
    elapsedMs: 200,
    finished: true,
  });
  controller.stop();
});

test('compiled numeric extension ids keep idle first in playback and controller defaults', () => {
  const bundle = {
    schemaVersion: 'pxs-gen/2.0',
    id: 'numeric-ext',
    base: BASE_ID,
    actionLib: ACTION_LIB_VERSION,
    palette: {
      ramps: {},
      slotRamps: {},
      outline: 'classic_ink',
      ink: '#000000',
    },
    parts: {},
    equipment: {},
    actionExtensions: [
      {
        schemaVersion: 'pxs-action-ext/2.0',
        id: '10',
        name: 'Ten',
        loop: false,
        frames: [{ pose: 'default', durationMs: 100 }],
      },
      {
        schemaVersion: 'pxs-action-ext/2.0',
        id: '2',
        name: 'Two',
        loop: true,
        frames: [{ pose: 'default', durationMs: 120 }],
      },
    ],
  } as unknown as V2Bundle;
  const compiled = compileV2Character(bundle);
  const playback = createV2Playback(compiled);
  assert.deepEqual([...playback.actionIds.slice(0, PRESET_ACTION_IDS.length)], [...PRESET_ACTION_IDS]);
  assert.deepEqual([...playback.actionIds.slice(PRESET_ACTION_IDS.length)], ['10', '2']);
  assert.equal(playback.actionIds[0], 'idle');

  const scheduler = new RecordingScheduler();
  const events: Array<{ sample: V2PlaybackSample; frame: V2Frame | null }> = [];
  const controller = new CharacterController({
    character: compiled,
    scheduler,
    onFrame: (sample, frame) => events.push({ sample, frame }),
  });
  controller.frame(0);
  assert.equal(events[0]!.sample.actionId, 'idle');
  assert.equal(events[0]!.sample.frameIndex, 0);
  assert.equal(events[0]!.frame, compiled.frames.idle.frames[0]);

  controller.setAction('10');
  controller.frame(100);
  assert.equal(events[1]!.sample.actionId, '10');
  assert.equal(events[1]!.sample.frameIndex, 0);
  controller.setAction('2');
  controller.frame(200);
  assert.equal(events[2]!.sample.actionId, '2');
  assert.equal(events[2]!.sample.frameIndex, 0);
});

test('CharacterController rejects unknown actions without clearing the active sample', () => {
  const { controller, events } = setup();
  controller.frame(0);
  controller.frame(50);
  assert.equal(events[1]!.sample.elapsedMs, 50);

  assert.throws(() => controller.setAction('missing'), /missing/);
  controller.frame(60);
  assert.equal(events[2]!.sample.actionId, 'idle');
  assert.equal(events[2]!.sample.elapsedMs, 60);
});

test('CharacterController stops scheduling when onFrame throws and can restart', () => {
  let shouldThrow = true;
  const { controller, scheduler } = setup({
    onFrame: () => {
      if (shouldThrow) throw new Error('onFrame failed');
    },
  });
  controller.start();
  assert.throws(() => scheduler.runNext(0), /onFrame failed/);
  assert.equal(controller.running, false);
  assert.equal(controller.pendingFrames, 0);
  assert.equal(scheduler.pending.size, 0);

  shouldThrow = false;
  controller.start();
  scheduler.runNext(10);
  assert.equal(controller.pendingFrames, 1);
  controller.stop();
});

interface CapturedConstructor {
  observedAttributes?: string[];
  prototype: Record<string, unknown>;
}

interface ElementInstance {
  character: V2Character | null;
  connectedCallback(): void;
  disconnectedCallback(): void;
  attributeChangedCallback(name: string, oldValue: string | null, value: string | null): void;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  children: FakeCanvas[];
}

class FakeStyle {
  width = '';
  height = '';
  imageRendering = '';
  widthWrites = 0;
  heightWrites = 0;
}

class FakeCanvas {
  width = 0;
  height = 0;
  readonly style = new FakeStyle();
  readonly context = new RecordingContext();

  getContext(): RecordingContext {
    return this.context;
  }
}

let constructingElement = false;

class FakeHTMLElement {
  private readonly attributes = new Map<string, string>();
  readonly children: FakeCanvas[] = [];

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  appendChild(child: FakeCanvas): unknown {
    if (constructingElement) {
      throw new Error('custom element constructors must not append children');
    }
    this.children.push(child);
    return child;
  }
}

const registered = new Map<string, unknown>();
let defineCalls = 0;
let definitionConstructor: (new () => ElementInstance) | null = null;
const pending = new Map<number, (timestamp: number) => number>();
const cancelledHandles: number[] = [];
let nextHandle = 1;

const fakes = globalThis as unknown as Record<string, unknown>;
fakes.HTMLElement = FakeHTMLElement;
fakes.customElements = {
  get(name: string): unknown {
    return registered.get(name);
  },
  define(name: string, constructor: unknown): void {
    defineCalls += 1;
    registered.set(name, constructor);
    definitionConstructor = constructor as new () => ElementInstance;
  },
};
fakes.document = {
  createElement(): FakeCanvas {
    return new FakeCanvas();
  },
};
fakes.requestAnimationFrame = (callback: (timestamp: number) => number): number => {
  const handle = nextHandle;
  nextHandle += 1;
  pending.set(handle, callback);
  return handle;
};
fakes.cancelAnimationFrame = (handle: number): void => {
  cancelledHandles.push(handle);
  pending.delete(handle);
};

function createElement(): ElementInstance {
  assert.ok(definitionConstructor);
  constructingElement = true;
  try {
    return new definitionConstructor();
  } finally {
    constructingElement = false;
  }
}

function runNext(timestamp: number): void {
  const first = pending.entries().next();
  assert.ok(!first.done, 'element scheduled a frame');
  const [handle, callback] = first.value;
  pending.delete(handle);
  callback(timestamp);
}

test('definePxsCharacter renders V2Character through the controller and drawFrame only', () => {
  pending.clear();
  assert.equal(definePxsCharacter(), true);
  assert.equal(defineCalls, 1);
  assert.deepEqual((registered.get('pxs-character') as CapturedConstructor).observedAttributes, ['action', 'scale']);
  assert.equal(definePxsCharacter(), false);
  assert.equal(defineCalls, 1);

  const el = createElement();
  assert.equal(el.children.length, 0);
  assert.equal(pending.size, 0);

  el.setAttribute('action', 'idle');
  el.setAttribute('scale', '2');
  el.character = character;
  assert.equal(el.children.length, 0);
  assert.equal(pending.size, 0);

  el.connectedCallback();
  assert.equal(el.children.length, 1);
  assert.equal(pending.size, 1);
  const canvas = el.children[0]!;
  assert.equal(canvas.style.imageRendering, 'pixelated');

  runNext(0);
  assert.equal(canvas.width, 64);
  assert.equal(canvas.height, 64);
  assert.equal(canvas.style.width, '128px');
  assert.equal(canvas.style.height, '128px');
  assert.equal(canvas.context.operations.length, 2);
  assert.deepEqual(canvas.context.operations[0], { kind: 'createImageData', width: 64, height: 64 });
  assert.equal(canvas.context.operations[1]!.kind, 'putImageData');
  assert.deepEqual(canvas.context.operations[1]!.data, character.frames.idle.frames[0]!.rgba);

  runNext(100);
  const put = canvas.context.operations[3]!;
  assert.equal(put.kind, 'putImageData');
  assert.deepEqual(put.data, character.frames.idle.frames[1]!.rgba);

  el.setAttribute('action', 'jump');
  el.attributeChangedCallback('action', null, 'jump');
  runNext(150);
  assert.deepEqual(canvas.context.operations[5]!.data, character.frames.jump.frames[0]!.rgba);

  assert.throws(() => el.attributeChangedCallback('action', null, 'missing'), /missing/);
  runNext(175);
  assert.deepEqual(canvas.context.operations[7]!.data, character.frames.jump.frames[0]!.rgba);

  const stale = [...pending.entries()][0]!;
  el.disconnectedCallback();
  assert.equal(pending.size, 0);
  const drawsBeforeStale = canvas.context.operations.length;
  stale[1](250);
  assert.equal(canvas.context.operations.length, drawsBeforeStale);
  assert.equal(pending.size, 0);

  const clearsBefore = canvas.context.operations.filter((operation) => operation.kind === 'clearRect').length;
  el.character = null;
  assert.equal(canvas.context.operations.filter((operation) => operation.kind === 'clearRect').length, clearsBefore + 1);
  assert.equal(pending.size, 0);
});
