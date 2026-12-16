import test from 'node:test';
import assert from 'node:assert/strict';

import { createV2Playback } from '../src/index.ts';

function makeFrames(actionId: string, durations: readonly number[]) {
  return durations.map((durationMs, frameIndex) => ({
    actionId,
    frameIndex,
    width: 64 as const,
    height: 64 as const,
    durationMs,
    requestedPose: 'default' as const,
    resolvedPose: 'default' as const,
    rgba: new Uint8ClampedArray(64 * 64 * 4),
  }));
}

function character() {
  return {
    contentHash: 'runtime-v2-test',
    baseId: 'humanoid-64' as const,
    actionLib: '1.0.0' as const,
    canvas: 64 as const,
    groundY: 50 as const,
    frames: {
      idle: { loop: true, frames: makeFrames('idle', [500, 500]) },
      jump: { loop: false, frames: makeFrames('jump', [100, 120, 160, 120]) },
      hit: { loop: false, frames: makeFrames('hit', [70, 90, 180]) },
      ext_spin: { loop: true, frames: makeFrames('ext_spin', [80, 120]) },
      ext_once: { loop: false, frames: makeFrames('ext_once', [70, 90, 180]) },
    },
    diagnostics: [],
    poseCoverage: {},
  };
}

test('createV2Playback exposes the exact v2 runtime surface and actionIds', () => {
  const playback = createV2Playback(character());
  assert.deepEqual(Object.keys(playback).sort(), ['actionIds', 'play', 'setSpeed', 'step', 'stop']);
  assert.deepEqual(playback.actionIds, ['idle', 'jump', 'hit', 'ext_once', 'ext_spin']);
});

test('createV2Playback orders PRESET_ACTION_IDS first then lexicographic extras even for numeric keys', () => {
  const base = character();
  const numeric = {
    ...base,
    frames: {
      ...base.frames,
      '10': { loop: false, frames: makeFrames('10', [100]) },
      '2': { loop: false, frames: makeFrames('2', [100]) },
    },
  };
  const playback = createV2Playback(numeric);
  assert.deepEqual(
    playback.actionIds,
    ['idle', 'jump', 'hit', '10', '2', 'ext_once', 'ext_spin'],
  );
});

test('step samples deterministic frame boundaries for non-looping actions and clamps at the last frame', () => {
  const playback = createV2Playback(character());
  playback.play('jump');

  assert.deepEqual(playback.step(0), {
    actionId: 'jump',
    frameIndex: 0,
    frameCount: 4,
    elapsedMs: 0,
    finished: false,
  });
  assert.equal(playback.step(100).frameIndex, 1);
  assert.deepEqual(playback.step(100), {
    actionId: 'jump',
    frameIndex: 1,
    frameCount: 4,
    elapsedMs: 200,
    finished: false,
  });
  assert.equal(playback.step(160).frameIndex, 2);
  assert.equal(playback.step(20).elapsedMs, 380);
  assert.equal(playback.step(20).frameIndex, 3);

  const finished = playback.step(1000);
  assert.deepEqual(finished, {
    actionId: 'jump',
    frameIndex: 3,
    frameCount: 4,
    elapsedMs: 500,
    finished: true,
  });
  assert.deepEqual(playback.step(250), finished);
});

test('looping actions wrap elapsed time modulo total duration and never finish', () => {
  const playback = createV2Playback(character());
  playback.play('idle');

  assert.equal(playback.step(499).frameIndex, 0);
  assert.deepEqual(playback.step(1), {
    actionId: 'idle',
    frameIndex: 1,
    frameCount: 2,
    elapsedMs: 500,
    finished: false,
  });
  assert.deepEqual(playback.step(500), {
    actionId: 'idle',
    frameIndex: 0,
    frameCount: 2,
    elapsedMs: 0,
    finished: false,
  });
  assert.deepEqual(playback.step(1500), {
    actionId: 'idle',
    frameIndex: 1,
    frameCount: 2,
    elapsedMs: 500,
    finished: false,
  });
});

test('extension loop:true entries wrap elapsed time modulo total duration and never finish', () => {
  const playback = createV2Playback(character());
  playback.play('ext_spin');

  assert.deepEqual(playback.step(0), {
    actionId: 'ext_spin',
    frameIndex: 0,
    frameCount: 2,
    elapsedMs: 0,
    finished: false,
  });
  assert.equal(playback.step(79).frameIndex, 0);
  assert.deepEqual(playback.step(1), {
    actionId: 'ext_spin',
    frameIndex: 1,
    frameCount: 2,
    elapsedMs: 80,
    finished: false,
  });
  assert.deepEqual(playback.step(120), {
    actionId: 'ext_spin',
    frameIndex: 0,
    frameCount: 2,
    elapsedMs: 0,
    finished: false,
  });
  assert.deepEqual(playback.step(280), {
    actionId: 'ext_spin',
    frameIndex: 1,
    frameCount: 2,
    elapsedMs: 80,
    finished: false,
  });
});

test('extension loop:false entries clamp at the last frame and finish', () => {
  const playback = createV2Playback(character());
  playback.play('ext_once');

  assert.equal(playback.step(69).frameIndex, 0);
  assert.deepEqual(playback.step(1), {
    actionId: 'ext_once',
    frameIndex: 1,
    frameCount: 3,
    elapsedMs: 70,
    finished: false,
  });
  assert.deepEqual(playback.step(100), {
    actionId: 'ext_once',
    frameIndex: 2,
    frameCount: 3,
    elapsedMs: 170,
    finished: false,
  });
  const finished = playback.step(1000);
  assert.deepEqual(finished, {
    actionId: 'ext_once',
    frameIndex: 2,
    frameCount: 3,
    elapsedMs: 340,
    finished: true,
  });
  assert.deepEqual(playback.step(50), finished);
});

test('speed scales each step without altering accumulated elapsed time', () => {
  const playback = createV2Playback(character());
  playback.play('idle');

  playback.setSpeed(2);
  assert.equal(playback.step(100).elapsedMs, 200);
  playback.setSpeed(0.5);
  assert.equal(playback.step(200).elapsedMs, 300);
  playback.setSpeed(0.25);
  assert.equal(playback.step(400).elapsedMs, 400);
  playback.setSpeed(1);
  const sample = playback.step(100);
  assert.equal(sample.elapsedMs, 500);
  assert.equal(sample.frameIndex, 1);
});

test('play restarts only for a different action or a finished action', () => {
  const playback = createV2Playback(character());
  playback.play('idle');
  playback.step(300);
  playback.play('idle');
  assert.equal(playback.step(0).elapsedMs, 300);

  playback.play('jump');
  assert.deepEqual(playback.step(0), {
    actionId: 'jump',
    frameIndex: 0,
    frameCount: 4,
    elapsedMs: 0,
    finished: false,
  });

  const finished = playback.step(600);
  assert.equal(finished.finished, true);
  assert.equal(finished.frameIndex, 3);
  playback.play('jump');
  assert.deepEqual(playback.step(0), {
    actionId: 'jump',
    frameIndex: 0,
    frameCount: 4,
    elapsedMs: 0,
    finished: false,
  });
});

test('play rejects unknown actions without changing the active sample', () => {
  const playback = createV2Playback(character());
  playback.play('idle');
  playback.step(250);

  assert.throws(() => playback.play('missing'), /missing/);
  assert.equal(playback.step(0).elapsedMs, 250);
  assert.equal(playback.step(0).actionId, 'idle');
});

test('stop clears playback so the same action restarts from frame zero', () => {
  const playback = createV2Playback(character());
  playback.play('idle');
  playback.step(300);
  playback.stop();

  playback.play('idle');
  const sample = playback.step(0);
  assert.equal(sample.elapsedMs, 0);
  assert.equal(sample.frameIndex, 0);
  assert.equal(sample.finished, false);
});
