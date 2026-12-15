import test from 'node:test';
import assert from 'node:assert/strict';

import type { BankVariant, CompiledCharacterBank, PixelFrame } from '@pxs-gen/pixel';
import type { Runtime, RuntimeSample } from '@pxs-gen/runtime';
import { CharacterController } from '../src/controller.ts';
import type { FrameScheduler } from '../src/controller.ts';

class FakeRuntime {
  readonly advances: number[] = [];
  samples = 0;
  facing: 'e' | 'w' | 'n' | 's' | null = 'e';
  sampleValue: RuntimeSample | null = {
    actionId: 'idle',
    instance: 1,
    elapsedMs: 0,
    sampleElapsedMs: 0,
    phase: 'active',
    clip: { actionId: 'idle', frameIndex: 0, elapsedMsInFrame: 0, sockets: {} },
  };

  advance(deltaMs: number): { ticks: number; pendingMs: number } {
    this.advances.push(deltaMs);
    return { ticks: 0, pendingMs: 0 };
  }

  sample(): RuntimeSample | null {
    this.samples += 1;
    return this.sampleValue;
  }
}

class FakeBank {
  readonly requests: Array<{ actionId: string; frameIndex: number; variant: BankVariant | undefined }> = [];
  readonly frameValue: PixelFrame = {
    actionId: 'idle',
    frameIndex: 0,
    width: 1,
    height: 1,
    durationMs: 100,
    rgba: new Uint8ClampedArray([1, 2, 3, 4]),
    state: { actionId: 'idle', frameIndex: 0, elapsedMsInFrame: 0, sockets: {} },
  };

  get contentHash(): string {
    return 'hash';
  }

  get compileHashes(): readonly string[] {
    return [];
  }

  getFrame(actionId: string, frameIndex: number, variant?: BankVariant): PixelFrame {
    this.requests.push({ actionId, frameIndex, variant });
    return this.frameValue;
  }

  getTimeline(): never {
    throw new Error('unused');
  }
}

class RecordingScheduler implements FrameScheduler {
  private nextHandle = 1;
  readonly requests: Array<{ handle: number; callback: (timestamp: number) => number }> = [];
  readonly cancelled: number[] = [];

  requestAnimationFrame(callback: (timestamp: number) => number): number {
    const handle = this.nextHandle;
    this.nextHandle += 1;
    this.requests.push({ handle, callback });
    return handle;
  }

  cancelAnimationFrame(handle: number): void {
    this.cancelled.push(handle);
  }
}

type FrameHandler = (sample: RuntimeSample | null, frame: PixelFrame | null) => void;

function setup(options: { scheduler?: FrameScheduler; onFrame?: FrameHandler; variant?: BankVariant } = {}) {
  const runtime = new FakeRuntime();
  const bank = new FakeBank();
  const scheduler = options.scheduler ?? new RecordingScheduler();
  const frames: Array<{ sample: RuntimeSample | null; frame: PixelFrame | null }> = [];
  const onFrame = options.onFrame ?? ((sample: RuntimeSample | null, frame: PixelFrame | null) => {
    frames.push({ sample, frame });
  });
  const controller = new CharacterController({
    runtime: runtime as unknown as Runtime,
    bank: bank as unknown as CompiledCharacterBank,
    variant: options.variant,
    scheduler,
    onFrame,
  });
  return { runtime, bank, scheduler: scheduler as RecordingScheduler, controller, frames };
}

test('F13 start twice keeps pendingFrames at 1', () => {
  const { controller, scheduler } = setup();

  assert.equal(controller.running, false);
  assert.equal(controller.pendingFrames, 0);
  controller.start();
  controller.start();

  assert.equal(controller.running, true);
  assert.equal(controller.pendingFrames, 1);
  assert.equal(scheduler.requests.length, 1);
});

test('F13 stop is a no-op when stopped and cancels exactly one handle when running', () => {
  const { controller, scheduler } = setup();

  controller.stop();
  assert.deepEqual(scheduler.cancelled, []);
  assert.equal(controller.pendingFrames, 0);

  controller.start();
  const handle = scheduler.requests[0].handle;
  controller.stop();
  controller.stop();

  assert.deepEqual(scheduler.cancelled, [handle]);
  assert.equal(controller.pendingFrames, 0);
  assert.equal(controller.running, false);
});

test('frame advances by timestamp delta with first delta 0 and calls onFrame', () => {
  const { controller, runtime, bank, scheduler, frames } = setup();

  controller.start();
  assert.equal(scheduler.requests.length, 1);
  scheduler.requests[0].callback(100);

  assert.deepEqual(runtime.advances, [0]);
  assert.equal(frames.length, 1);
  assert.equal(frames[0].sample, runtime.sampleValue);
  assert.equal(frames[0].frame, bank.frameValue);
  assert.deepEqual(bank.requests, [{ actionId: 'idle', frameIndex: 0, variant: { facing: 'e' } }]);
  assert.equal(controller.pendingFrames, 1);
  assert.equal(scheduler.requests.length, 2);

  scheduler.requests[1].callback(116);
  assert.deepEqual(runtime.advances, [0, 16]);
  assert.equal(frames.length, 2);
});

test('setVariant changes bank lookup without a second runtime or frame request', () => {
  const { controller, runtime, bank, scheduler } = setup();

  controller.start();
  controller.setVariant({ facing: 'w' });

  assert.deepEqual(runtime.advances, []);
  assert.equal(runtime.samples, 0);
  assert.equal(scheduler.requests.length, 1);
  assert.equal(controller.pendingFrames, 1);

  scheduler.requests[0].callback(0);

  assert.equal(runtime.samples, 1);
  assert.equal(bank.requests.length, 1);
  assert.deepEqual(bank.requests[0].variant, { facing: 'e' });
  assert.equal(scheduler.requests.length, 2);
  assert.equal(controller.pendingFrames, 1);
});

test('bank lookup reconciles variant.facing with runtime.facing on every frame', () => {
  const { controller, runtime, bank, scheduler } = setup({ variant: { facing: 'w', hideEquipment: true } });

  controller.start();
  scheduler.requests[0].callback(0);
  assert.deepEqual(bank.requests[0].variant, { facing: 'e', hideEquipment: true });

  runtime.facing = 'n';
  scheduler.requests[1].callback(16);
  assert.deepEqual(bank.requests[1].variant, { facing: 'n', hideEquipment: true });

  runtime.facing = null;
  controller.setVariant({ hideEquipment: true });
  scheduler.requests[2].callback(32);
  assert.deepEqual(bank.requests[2].variant, { hideEquipment: true });
});

test('reuses resolved variant object across frames when facing is unchanged', () => {
  const { controller, runtime, bank, scheduler } = setup({ variant: { facing: 'e', hideEquipment: true } });
  controller.start();
  scheduler.requests[0].callback(0);
  scheduler.requests[1].callback(16);
  scheduler.requests[2].callback(32);

  assert.equal(bank.requests.length, 3);
  assert.equal(bank.requests[0].variant, bank.requests[1].variant);
  assert.equal(bank.requests[1].variant, bank.requests[2].variant);
  assert.deepEqual(bank.requests[0].variant, { facing: 'e', hideEquipment: true });

  runtime.facing = 'w';
  scheduler.requests[3].callback(48);
  assert.deepEqual(bank.requests[3].variant, { facing: 'w', hideEquipment: true });
  assert.notEqual(bank.requests[3].variant, bank.requests[2].variant);

  runtime.facing = null;
  controller.setVariant({ facing: 'w', hideEquipment: true });
  scheduler.requests[4].callback(64);
  scheduler.requests[5].callback(80);
  assert.deepEqual(bank.requests[4].variant, { hideEquipment: true });
  assert.equal(bank.requests[4].variant, bank.requests[5].variant, 'stripped variant reused while facing stays null');
});

test('public frame cancels the pending handle and flushed callbacks do nothing after stop', () => {
  const { controller, runtime, bank, scheduler, frames } = setup();
  controller.start();
  assert.equal(scheduler.requests.length, 1);
  const firstRequest = scheduler.requests[0];

  controller.frame(0);

  assert.deepEqual(scheduler.cancelled, [firstRequest.handle]);
  assert.deepEqual(runtime.advances, [0]);
  assert.equal(frames.length, 1);
  assert.equal(controller.pendingFrames, 1);
  assert.equal(scheduler.requests.length, 2, 'manual frame schedules one fresh handle');
  const secondRequest = scheduler.requests[1];

  controller.stop();
  assert.deepEqual(scheduler.cancelled, [firstRequest.handle, secondRequest.handle]);
  assert.equal(controller.pendingFrames, 0);

  const advancesBeforeFlush = runtime.advances.length;
  const samplesBeforeFlush = runtime.samples;
  const requestsBeforeFlush = bank.requests.length;
  const framesBeforeFlush = frames.length;
  firstRequest.callback(16);
  secondRequest.callback(32);

  assert.equal(runtime.advances.length, advancesBeforeFlush, 'stale callbacks do not advance runtime');
  assert.equal(runtime.samples, samplesBeforeFlush, 'stale callbacks do not sample');
  assert.equal(bank.requests.length, requestsBeforeFlush, 'stale callbacks do not render');
  assert.equal(frames.length, framesBeforeFlush, 'stale callbacks do not call onFrame');
  assert.equal(scheduler.requests.length, 2, 'stale callbacks do not reschedule');
  assert.equal(controller.pendingFrames, 0);
});

test('a scheduler throwing on reschedule stops cleanly and allows restart', () => {
  let failNext = false;
  const inner = new RecordingScheduler();
  const scheduler: FrameScheduler = {
    requestAnimationFrame(callback) {
      if (failNext) throw new Error('schedule-failed');
      return inner.requestAnimationFrame(callback);
    },
    cancelAnimationFrame(handle) {
      inner.cancelAnimationFrame(handle);
    },
  };
  const { controller } = setup({ scheduler });

  controller.start();
  assert.equal(controller.pendingFrames, 1);
  failNext = true;
  assert.throws(() => inner.requests[0].callback(10), /schedule-failed/);

  assert.equal(controller.running, false);
  assert.equal(controller.pendingFrames, 0);
  assert.equal(inner.requests.length, 1);

  failNext = false;
  controller.start();
  assert.equal(controller.running, true);
  assert.equal(controller.pendingFrames, 1);
  assert.equal(inner.requests.length, 2);
  controller.stop();
  assert.deepEqual(inner.cancelled, [inner.requests[1].handle]);
});

test('a throwing onFrame leaves pendingFrames at 0', () => {
  const { controller, scheduler } = setup({
    onFrame: () => {
      throw new Error('boom');
    },
  });

  controller.start();
  const first = scheduler.requests[0];
  assert.throws(() => first.callback(10), /boom/);

  assert.equal(controller.pendingFrames, 0);
  assert.equal(controller.running, false);
  assert.equal(scheduler.requests.length, 1);
  assert.deepEqual(scheduler.cancelled, []);
});

test('default scheduler reads globalThis only when a frame is requested', () => {
  let requestReads = 0;
  let cancelReads = 0;
  const requested: Array<{ handle: number; callback: (timestamp: number) => number }> = [];
  const cancelled: number[] = [];
  let nextHandle = 0;
  const request = (callback: (timestamp: number) => number): number => {
    nextHandle += 1;
    requested.push({ handle: nextHandle, callback });
    return nextHandle;
  };
  const cancel = (handle: number): void => {
    cancelled.push(handle);
  };
  const globalRecord = globalThis as unknown as { requestAnimationFrame?: unknown; cancelAnimationFrame?: unknown };
  const restoreRequest = Object.getOwnPropertyDescriptor(globalThis, 'requestAnimationFrame');
  const restoreCancel = Object.getOwnPropertyDescriptor(globalThis, 'cancelAnimationFrame');
  try {
    Object.defineProperty(globalThis, 'requestAnimationFrame', {
      configurable: true,
      get() {
        requestReads += 1;
        return request;
      },
    });
    Object.defineProperty(globalThis, 'cancelAnimationFrame', {
      configurable: true,
      get() {
        cancelReads += 1;
        return cancel;
      },
    });

    const runtime = new FakeRuntime();
    const bank = new FakeBank();
    const controller = new CharacterController({
      runtime: runtime as unknown as Runtime,
      bank: bank as unknown as CompiledCharacterBank,
    });
    assert.equal(requestReads, 0);
    assert.equal(cancelReads, 0);

    controller.setVariant({ facing: 'e' });
    assert.equal(requestReads, 0);
    assert.equal(cancelReads, 0);

    controller.start();
    assert.equal(requestReads, 1);
    assert.equal(requested.length, 1);
    assert.equal(controller.pendingFrames, 1);

    controller.stop();
    assert.equal(cancelReads, 1);
    assert.deepEqual(cancelled, [1]);
    assert.equal(controller.pendingFrames, 0);
  } finally {
    if (restoreRequest) Object.defineProperty(globalThis, 'requestAnimationFrame', restoreRequest);
    else delete globalRecord.requestAnimationFrame;
    if (restoreCancel) Object.defineProperty(globalThis, 'cancelAnimationFrame', restoreCancel);
    else delete globalRecord.cancelAnimationFrame;
  }
});
