import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  ACTION_LIB_VERSION,
  BASE_ID,
  PRESET_ACTION_IDS,
  V2ValidationError,
  type ActionExtension,
  type ActionFrame,
  type V2Bundle,
} from '@pxs-gen/protocol';
import { DECK_SPEEDS, createDeck } from '../assets/deck.js';

const CLOTH = ['#112233', '#445566', '#778899'];

function baseBundle(extensionList: ActionExtension[] = []): V2Bundle {
  return {
    schemaVersion: 'pxs-gen/2.0',
    id: 'hero',
    base: BASE_ID,
    actionLib: ACTION_LIB_VERSION,
    palette: {
      ramps: { cloth: [...CLOTH] },
      slotRamps: {},
      outline: 'classic_ink',
      ink: '#000000',
    },
    parts: {},
    equipment: {},
    actionExtensions: extensionList,
  };
}

function extension(
  id: string,
  overrides: Partial<ActionExtension> = {},
): ActionExtension {
  return {
    schemaVersion: 'pxs-action-ext/2.0',
    id,
    name: `Extension ${id}`,
    loop: false,
    frames: [{ pose: 'default', durationMs: 100 }],
    ...overrides,
  };
}

class RecordingScheduler {
  private next = 1;
  readonly pending = new Map<number, (timestamp: number) => number>();
  readonly cancelled: number[] = [];

  requestAnimationFrame(callback: (timestamp: number) => number): number {
    const handle = this.next;
    this.next += 1;
    this.pending.set(handle, callback);
    return handle;
  }

  cancelAnimationFrame(handle: number): void {
    this.cancelled.push(handle);
    this.pending.delete(handle);
  }

  runNext(timestamp: number): number {
    const first = this.pending.entries().next();
    assert.ok(!first.done, 'expected a scheduled frame');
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

class RecordingContext {
  readonly operations: DrawOperation[] = [];

  createImageData(width: number, height: number): { data: Uint8ClampedArray } {
    this.operations.push({ kind: 'createImageData', width, height });
    return { data: new Uint8ClampedArray(width * height * 4) };
  }

  putImageData(imageData: unknown, x: number, y: number): void {
    assert.ok(typeof imageData === 'object' && imageData !== null && 'data' in imageData);
    assert.ok(imageData.data instanceof Uint8ClampedArray);
    this.operations.push({
      kind: 'putImageData',
      x,
      y,
      data: new Uint8ClampedArray(imageData.data),
    });
  }

  clearRect(x: number, y: number, width: number, height: number): void {
    this.operations.push({ kind: 'clearRect', x, y, width, height });
  }
}

function validationErrorCode(error: unknown): { name: string; codes: string[] } {
  assert.ok(error instanceof Error, `unexpected error: ${String(error)}`);
  assert.equal(error.name, 'V2ValidationError');
  assert.ok('issues' in error && Array.isArray(error.issues), 'error must expose validation issues');
  const codes = error.issues.map((issue: unknown): string => {
    assert.ok(typeof issue === 'object' && issue !== null && 'code' in issue);
    if (typeof issue.code !== 'string') assert.fail('validation issue code must be a string');
    return issue.code;
  });
  return { name: error.name, codes };
}

test('deck enumerates exactly 28 presets in constant order then sorted extension ids', () => {
  const bundle = baseBundle([
    extension('zeta'),
    extension('beta_2'),
    extension('alpha'),
    extension('beta_1'),
  ]);
  const deck = createDeck(bundle);
  const state = deck.state;

  assert.deepEqual(Object.keys(state).sort(), [
    'extensionIds',
    'frameIndex',
    'playing',
    'presetIds',
    'selectedActionId',
    'speed',
  ]);
  assert.deepEqual(state.presetIds, [...PRESET_ACTION_IDS]);
  assert.equal(state.presetIds.length, 28);
  assert.deepEqual(state.extensionIds, ['alpha', 'beta_1', 'beta_2', 'zeta']);
  assert.deepEqual(
    deck.actionIds,
    [...PRESET_ACTION_IDS, 'alpha', 'beta_1', 'beta_2', 'zeta'],
  );
  assert.equal(state.selectedActionId, 'idle');
  assert.equal(state.playing, false);
  assert.equal(state.speed, 1);
  assert.equal(state.frameIndex, 0);
  assert.deepEqual(DECK_SPEEDS, [0.25, 0.5, 1, 2]);
});

test('deck rejects duplicate, preset-colliding, invalid and unknown action ids', () => {
  assert.throws(
    () => createDeck(baseBundle([extension('dup'), extension('dup')])),
    (error: unknown) => validationErrorCode(error).codes.includes('V2_ACTION_DUPLICATE'),
  );
  assert.throws(
    () => createDeck(baseBundle([extension('idle')])),
    (error: unknown) => validationErrorCode(error).codes.includes('V2_ACTION_DUPLICATE'),
  );
  assert.throws(
    () => createDeck(baseBundle([extension('Bad Id')])),
    (error: unknown) => validationErrorCode(error).codes.includes('V2_ID_INVALID'),
  );

  const deck = createDeck(baseBundle([extension('valid_ext')]));
  assert.throws(() => deck.selectAction('missing_ext'), /Unknown action/);
  assert.throws(() => deck.selectAction('not-a-real-preset'), /Unknown action/);
  assert.equal(deck.state.selectedActionId, 'idle');
});

test('all actions compile eagerly once and switching actions never recompiles', () => {
  const bundle = baseBundle([extension('ext_b'), extension('ext_a')]);
  const deck = createDeck(bundle);
  const character = deck.character;
  const expectedIds = [...PRESET_ACTION_IDS, 'ext_a', 'ext_b'];
  assert.deepEqual(Object.keys(character.frames).sort(), [...expectedIds].sort());

  // Mutating the source bundle after creation would make any recompilation fail.
  Object.assign(bundle, { schemaVersion: 'broken/after-create', actionExtensions: [] });

  for (const actionId of expectedIds) {
    deck.selectAction(actionId);
    assert.equal(deck.state.selectedActionId, actionId);
    assert.equal(deck.state.frameIndex, 0);
    assert.equal(deck.character, character);
  }
});

test('deck enables only after the first drawFrame and delegates pixels to drawFrame', () => {
  const bundle = baseBundle([extension('draw_ext')]);
  const deck = createDeck(bundle);
  const context = new RecordingContext();

  assert.equal(deck.enabled, false);
  deck.selectAction('draw_ext');
  assert.equal(deck.enabled, false);
  assert.equal(context.operations.length, 0);

  deck.draw(context);
  assert.equal(deck.enabled, true);
  assert.equal(context.operations.length, 2);
  assert.deepEqual(context.operations[0], {
    kind: 'createImageData',
    width: 64,
    height: 64,
  });
  assert.equal(context.operations[1]!.kind, 'putImageData');
  assert.equal(context.operations[1]!.x, 0);
  assert.equal(context.operations[1]!.y, 0);
  assert.deepEqual(context.operations[1]!.data, deck.currentFrame.rgba);

  const count = context.operations.length;
  deck.selectAction('idle');
  assert.equal(deck.enabled, true);
  assert.equal(context.operations.length, count);
  deck.draw(context);
  assert.equal(context.operations.length, count + 2);
  assert.equal(context.operations.some((operation) => operation.kind === 'clearRect'), false);
});

test('play, pause, single-step and restart are deterministic through CharacterController', () => {
  const rawFrames: ActionFrame[] = [
    { pose: 'default', durationMs: 100 },
    { pose: 'default', durationMs: 100 },
    { pose: 'default', durationMs: 100 },
  ];
  const bundle = baseBundle([extension('probe', { frames: rawFrames })]);
  const scheduler = new RecordingScheduler();
  const samples: Array<{ actionId: string; frameIndex: number; elapsedMs: number }> = [];
  const deck = createDeck(bundle, {
    scheduler,
    onFrame: (sample: { actionId: string; frameIndex: number; elapsedMs: number }) => {
      samples.push({
        actionId: sample.actionId,
        frameIndex: sample.frameIndex,
        elapsedMs: sample.elapsedMs,
      });
    },
  });

  deck.selectAction('probe');
  assert.equal(deck.state.frameIndex, 0);
  assert.equal(deck.state.playing, false);
  assert.deepEqual(samples.at(-1), { actionId: 'probe', frameIndex: 0, elapsedMs: 0 });

  deck.step();
  assert.equal(deck.state.frameIndex, 1);
  assert.equal(deck.state.playing, false);
  deck.step();
  assert.equal(deck.state.frameIndex, 2);
  deck.step();
  assert.equal(deck.state.frameIndex, 2);
  assert.equal(samples.at(-1)!.elapsedMs, 300);

  deck.restart();
  assert.equal(deck.state.frameIndex, 0);
  assert.equal(deck.state.playing, false);
  assert.deepEqual(samples.at(-1), { actionId: 'probe', frameIndex: 0, elapsedMs: 0 });

  deck.play();
  assert.equal(deck.state.playing, true);
  assert.equal(scheduler.pending.size, 1);
  scheduler.runNext(0);
  assert.equal(deck.state.frameIndex, 0);
  scheduler.runNext(100);
  assert.equal(deck.state.frameIndex, 1);

  deck.pause();
  assert.equal(deck.state.playing, false);
  assert.equal(scheduler.pending.size, 0);

  deck.play();
  scheduler.runNext(500);
  assert.equal(deck.state.frameIndex, 1);
  scheduler.runNext(600);
  assert.equal(deck.state.frameIndex, 2);
  deck.pause();
  assert.equal(deck.state.playing, false);
  assert.equal(scheduler.pending.size, 0);
});

test('scheduled playback ticks notify onFrame without a prior step, including restart and selection', () => {
  const frames: ActionFrame[] = [
    { pose: 'default', durationMs: 100 },
    { pose: 'default', durationMs: 100 },
    { pose: 'default', durationMs: 100 },
  ];
  const bundle = baseBundle([
    extension('probe', { frames, loop: true }),
    extension('wave', { frames, loop: true }),
  ]);
  const scheduler = new RecordingScheduler();
  const samples: Array<{ actionId: string; frameIndex: number }> = [];
  const deck = createDeck(bundle, {
    scheduler,
    onFrame: (sample: { actionId: string; frameIndex: number }) => {
      samples.push({ actionId: sample.actionId, frameIndex: sample.frameIndex });
    },
  });
  assert.deepEqual(samples, [], 'priming frame at construction is suppressed');

  deck.selectAction('probe');
  samples.length = 0;

  deck.play();
  scheduler.runNext(0);
  scheduler.runNext(100);
  assert.deepEqual(samples, [
    { actionId: 'probe', frameIndex: 0 },
    { actionId: 'probe', frameIndex: 1 },
  ]);

  samples.length = 0;
  deck.restart();
  scheduler.runNext(500);
  scheduler.runNext(600);
  assert.deepEqual(samples, [
    { actionId: 'probe', frameIndex: 0 },
    { actionId: 'probe', frameIndex: 0 },
    { actionId: 'probe', frameIndex: 1 },
  ]);

  samples.length = 0;
  deck.selectAction('wave');
  scheduler.runNext(700);
  scheduler.runNext(800);
  assert.deepEqual(samples, [
    { actionId: 'wave', frameIndex: 0 },
    { actionId: 'wave', frameIndex: 0 },
    { actionId: 'wave', frameIndex: 1 },
  ]);
  deck.pause();
});

test('four playback speeds scale elapsed deterministically and unsupported speeds reject', () => {
  const rawFrames: ActionFrame[] = [
    { pose: 'default', durationMs: 100 },
    { pose: 'default', durationMs: 100 },
    { pose: 'default', durationMs: 100 },
    { pose: 'default', durationMs: 100 },
  ];
  const bundle = baseBundle([extension('speed_ext', { loop: true, frames: rawFrames })]);

  for (const speed of DECK_SPEEDS) {
    const scheduler = new RecordingScheduler();
    const deck = createDeck(bundle, { scheduler });
    deck.selectAction('speed_ext');
    deck.setSpeed(speed);
    assert.equal(deck.state.speed, speed);
    deck.play();
    scheduler.runNext(0);
    scheduler.runNext(100);
    const expectedElapsed = 100 * speed;
    assert.equal(deck.state.frameIndex, Math.floor(expectedElapsed / 100));
    deck.pause();
  }

  const scheduler = new RecordingScheduler();
  const stepped = createDeck(bundle, { scheduler });
  stepped.selectAction('speed_ext');
  stepped.setSpeed(2);
  stepped.step();
  assert.equal(stepped.state.frameIndex, 1);
  stepped.setSpeed(0.25);
  stepped.step();
  assert.equal(stepped.state.frameIndex, 2);
  assert.throws(() => stepped.setSpeed(3), RangeError);
});

test('viewer deck, qa and app stay browser-only with no direct pixel writes or network API', async () => {
  const [deckSource, qaSource, appSource] = await Promise.all([
    readFile(new URL('../assets/deck.js', import.meta.url), 'utf8'),
    readFile(new URL('../assets/qa.js', import.meta.url), 'utf8'),
    readFile(new URL('../assets/app.js', import.meta.url), 'utf8'),
  ]);
  for (const source of [deckSource, qaSource, appSource]) {
    assert.ok(source.length > 0, 'source scanned');
    assert.doesNotMatch(source, /\bfrom\s+['"]node:|\brequire\(|\bimport\s*\(\s*['"]node:/);
    assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|WebSocket|EventSource|\/api\//);
    assert.doesNotMatch(source, /sessionStorage|localStorage|Authorization/);
    assert.doesNotMatch(source, /\b(putImageData|createImageData|getImageData|fillRect)\b/);
  }
});
