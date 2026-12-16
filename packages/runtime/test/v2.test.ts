import test from 'node:test';
import assert from 'node:assert/strict';

import { createV2Playback } from '../src/index.ts';

function frames(actionId: string, durations: readonly number[]) {
  return durations.map((durationMs, frameIndex) => ({ actionId, frameIndex, durationMs }));
}

function character() {
  return {
    frames: {
      idle: frames('idle', [500, 500]),
      jump: frames('jump', [100, 120, 160, 120]),
      hit: frames('hit', [70, 90, 180]),
    },
  };
}

test('createV2Playback exposes the exact v2 runtime surface and actionIds', () => {
  const playback = createV2Playback(character());
  assert.deepEqual(Object.keys(playback).sort(), ['actionIds', 'play', 'setSpeed', 'step', 'stop']);
  assert.deepEqual(playback.actionIds, ['idle', 'jump', 'hit']);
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
