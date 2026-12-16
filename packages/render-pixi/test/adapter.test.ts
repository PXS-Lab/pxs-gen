import test from 'node:test';
import assert from 'node:assert/strict';

import { BakedCharacterBank, LiveCharacterBank } from '@pxs-gen/pixel';
import { Runtime } from '@pxs-gen/runtime';

import { mountPixiCharacter } from '../src/adapter.ts';
import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';
import { BAKED_CHARACTER } from '../../../fixtures/character-bank.ts';
import { RecordingScheduler, RecordingSurface } from './fakes.ts';

function setup(options: { onFrame?: (sample: unknown, frame: unknown) => void; surface?: RecordingSurface } = {}) {
  const runtime = new Runtime({ bundle: SHARED_BUNDLE, seed: 0, fixedDtMs: 16 });
  runtime.request({ kind: 'action', action: 'greet' });
  runtime.step(16);
  const bank = new BakedCharacterBank(BAKED_CHARACTER);
  const scheduler = new RecordingScheduler();
  const surface = options.surface ?? new RecordingSurface();
  const adapter = mountPixiCharacter({ runtime, bank, surface, scheduler, onFrame: options.onFrame });
  return { runtime, bank, scheduler, surface, adapter };
}

test('mount is idempotent and keeps exactly one pending frame', () => {
  const { adapter, scheduler } = setup();

  adapter.mount();
  adapter.mount();

  assert.equal(adapter.running, true);
  assert.equal(adapter.pendingFrames, 1);
  assert.equal(scheduler.requests.length, 1);
  assert.equal(scheduler.pending, 1);
});

test('step advances by the timestamp delta, uploads before onFrame, and reschedules once', () => {
  const calls: Array<{ sample: unknown; frame: unknown }> = [];
  const { runtime, scheduler, surface, adapter } = setup({
    onFrame: (sample, frame) => {
      assert.equal(surface.uploads.at(-1), frame);
      calls.push({ sample, frame });
    },
  });

  adapter.mount();
  adapter.step(16);
  adapter.step(32);

  const sample = runtime.sample();
  assert.equal(runtime.snapshot().simTimeMs, 32);
  assert.equal(surface.uploads.length, 2);
  assert.equal(surface.uploads[1].actionId, sample?.actionId);
  assert.equal(surface.uploads[1].frameIndex, sample?.clip.frameIndex);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].frame, surface.uploads[1]);
  assert.deepEqual(scheduler.cancelled, [1, 2]);
  assert.equal(scheduler.requests.length, 3);
  assert.equal(adapter.pendingFrames, 1);
});

test('a null runtime sample invokes onFrame without uploading', () => {
  const runtime = new Runtime({ bundle: SHARED_BUNDLE, seed: 0, fixedDtMs: 16 });
  const scheduler = new RecordingScheduler();
  const surface = new RecordingSurface();
  const calls: Array<{ sample: unknown; frame: unknown }> = [];
  const adapter = mountPixiCharacter({
    runtime,
    bank: new BakedCharacterBank(BAKED_CHARACTER),
    surface,
    scheduler,
    onFrame: (sample, frame) => calls.push({ sample, frame }),
  });

  adapter.mount();
  adapter.step(16);

  assert.deepEqual(calls, [{ sample: null, frame: null }]);
  assert.equal(surface.uploads.length, 0);
  assert.equal(adapter.pendingFrames, 1);
});

test('update changes the variant without touching runtime state or the pending handle', () => {
  const { runtime, scheduler, surface, adapter } = setup();
  adapter.mount();
  adapter.step(16);
  const stateHash = runtime.snapshot().stateHash;
  const handle = scheduler.requests.at(-1)?.handle;
  const requestCount = scheduler.requests.length;

  adapter.update({ variant: { hideEquipment: true } });

  assert.equal(runtime.snapshot().stateHash, stateHash);
  assert.equal(scheduler.requests.length, requestCount);
  assert.equal(scheduler.requests.at(-1)?.handle, handle);
  assert.equal(adapter.pendingFrames, 1);

  adapter.step(32);
  const sample = runtime.sample();
  const expected = new BakedCharacterBank(BAKED_CHARACTER).getFrame(sample!.actionId, sample!.clip.frameIndex, {
    hideEquipment: true,
  });
  assert.equal(surface.uploads.at(-1), expected);
});

test('update swaps the forwarding bank without rebuilding the controller', () => {
  const { runtime, scheduler, surface, adapter } = setup();
  adapter.mount();
  adapter.step(16);
  const previous = surface.uploads.at(-1);
  const live = new LiveCharacterBank(SHARED_BUNDLE, { maxEntries: 4 });
  const requestCount = scheduler.requests.length;

  adapter.update({ bank: live });
  assert.equal(scheduler.requests.length, requestCount);
  adapter.step(32);

  const sample = runtime.sample();
  const expected = live.getFrame(sample!.actionId, sample!.clip.frameIndex);
  assert.equal(surface.uploads.at(-1), expected);
  assert.notEqual(surface.uploads.at(-1), previous);
});

test('update swaps and clears onFrame', () => {
  let firstCalls = 0;
  let secondCalls = 0;
  const { surface, adapter } = setup({ onFrame: () => { firstCalls += 1; } });
  adapter.mount();
  adapter.step(16);

  adapter.update({ onFrame: () => { secondCalls += 1; } });
  adapter.step(32);
  adapter.update({ onFrame: null });
  adapter.step(48);

  assert.equal(firstCalls, 1);
  assert.equal(secondCalls, 1);
  assert.equal(surface.uploads.length, 3);
});

test('destroy cancels the handle, destroys the surface once, and rejects later work', () => {
  const { scheduler, surface, adapter } = setup();
  adapter.mount();
  adapter.step(16);
  const staleCallback = scheduler.requests.at(-1)!.callback;

  adapter.destroy();
  adapter.destroy();

  assert.equal(adapter.running, false);
  assert.equal(adapter.pendingFrames, 0);
  assert.equal(surface.destroyCalls, 1);
  assert.deepEqual(scheduler.cancelled, [1, 2]);

  const uploads = surface.uploads.length;
  staleCallback(64);
  adapter.step(64);
  assert.equal(surface.uploads.length, uploads);
  assert.throws(() => adapter.update({}), /pixi adapter is destroyed/);
  assert.throws(() => adapter.mount(), /pixi adapter is destroyed/);
});

test('a surface upload failure stops scheduling and is rethrown', () => {
  const failure = new Error('upload failed');
  const surface = new RecordingSurface();
  surface.uploadError = failure;
  const { adapter, scheduler } = setup({ surface });
  adapter.mount();

  assert.throws(() => adapter.step(16), (error) => error === failure);
  assert.equal(adapter.running, false);
  assert.equal(adapter.pendingFrames, 0);
  assert.equal(scheduler.requests.length, 1);
  assert.equal(surface.uploads.length, 1);
});

test('a callback failure stops scheduling and is rethrown', () => {
  const failure = new Error('callback failed');
  const { adapter, scheduler } = setup({ onFrame: () => { throw failure; } });
  adapter.mount();

  assert.throws(() => adapter.step(16), (error) => error === failure);
  assert.equal(adapter.running, false);
  assert.equal(adapter.pendingFrames, 0);
  assert.equal(scheduler.requests.length, 1);
});

test('mount without a scheduler fails cleanly when requestAnimationFrame is unavailable', () => {
  const runtime = new Runtime({ bundle: SHARED_BUNDLE, seed: 0, fixedDtMs: 16 });
  const adapter = mountPixiCharacter({
    runtime,
    bank: new BakedCharacterBank(BAKED_CHARACTER),
    surface: new RecordingSurface(),
  });

  assert.throws(() => adapter.mount(), /requestAnimationFrame is unavailable/);
  assert.equal(adapter.running, false);
  assert.equal(adapter.pendingFrames, 0);
});
