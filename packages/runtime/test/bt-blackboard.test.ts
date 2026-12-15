import test from 'node:test';
import assert from 'node:assert/strict';

import { SCHEMA_VERSION } from '../../protocol/src/schema-version.ts';
import type { CharacterBundle } from '../../protocol/src/types.ts';
import { BehaviorTreeRunner, BtError, Runtime } from '../src/index.ts';
import type { BehaviorTreeSpec } from '../src/index.ts';

type Json = Record<string, unknown>;

function makeBundle(): CharacterBundle {
  const bundle: Json = {
    schemaVersion: SCHEMA_VERSION,
    id: 'bt.bb.hero',
    rig: {
      id: 'humanoid.standard',
      referenceHeight: 1,
      facing: { mode: '4dir', canonicalDirection: 'e' },
      sockets: { root: { pivot: [0, 0, 0] } },
      slots: { body: { socket: 'root', group: 'body', required: true } },
    },
    palette: { id: 'hero', name: 'Hero', slots: { armor: { baseColor: [80, 120, 200, 255] } } },
    parts: { torso: { id: 'torso', name: 'Torso', slot: 'body', representations: {} } },
    actions: { base: { id: 'base', priority: 5, loop: true, clipId: 'idle' } },
    clips: { idle: { id: 'idle', loop: true, frames: [{ durationMs: 100, sockets: {} }] } },
    equipment: { body: 'torso' },
  };
  return bundle as unknown as CharacterBundle;
}

function makeRunner(tree: BehaviorTreeSpec): BehaviorTreeRunner {
  const runtime = new Runtime({ bundle: makeBundle(), seed: 1, fixedDtMs: 10 });
  return new BehaviorTreeRunner({ runtime, tree, seed: 1, fixedDtMs: 10 });
}

function simpleRunner(): BehaviorTreeRunner {
  const tree: BehaviorTreeSpec = {
    schema: 'pxs-gen/bt/1',
    id: 'bb.tree',
    root: { id: 'wait', type: 'wait', params: { durationMs: 10 } },
  };
  return makeRunner(tree);
}

test('blackboard keeps persistent and episode scopes separate', () => {
  const runner = simpleRunner();
  runner.blackboard.set('persistent', 'level', 3);
  runner.blackboard.set('episode', 'target', 'goblin');
  assert.equal(runner.blackboard.get('persistent', 'level'), 3);
  assert.equal(runner.blackboard.get('episode', 'level'), undefined);
  assert.equal(runner.blackboard.get('episode', 'target'), 'goblin');
  assert.equal(runner.blackboard.get('persistent', 'target'), undefined);
});

test('blackboard snapshot returns plain copies that survive a JSON round-trip', () => {
  const runner = simpleRunner();
  const value = { list: [1, 2, { nested: true }], name: 'x', none: null };
  runner.blackboard.set('persistent', 'config', value);
  runner.blackboard.set('episode', 'seen', false);
  const snap = runner.blackboard.snapshot();
  assert.deepEqual(JSON.parse(JSON.stringify(snap)), snap);

  snap.persistent.config = 'mutated';
  assert.deepEqual(runner.blackboard.get('persistent', 'config'), value);
  if (Array.isArray(value.list)) value.list.push(99);
  assert.deepEqual(runner.blackboard.get('persistent', 'config'), { list: [1, 2, { nested: true }], name: 'x', none: null });
});

test('resetEpisode clears episode scope and leaves persistent intact', () => {
  const runner = simpleRunner();
  runner.blackboard.set('persistent', 'kept', [1, 2, 3]);
  runner.blackboard.set('episode', 'temp', 'gone');
  runner.blackboard.resetEpisode();
  assert.equal(runner.blackboard.get('episode', 'temp'), undefined);
  assert.deepEqual(runner.blackboard.get('persistent', 'kept'), [1, 2, 3]);
  assert.deepEqual(runner.blackboard.snapshot().episode, {});
});

test('set rejects non-JSON values with BT_BLACKBOARD_VALUE', () => {
  const runner = simpleRunner();
  const circular: Record<string, unknown> = {};
  circular.self = circular;
  const bad: unknown[] = [undefined, Number.NaN, Number.POSITIVE_INFINITY, () => 1, Symbol('s'), 10n, circular, { a: undefined }];
  for (const value of bad) {
    assert.throws(
      () => runner.blackboard.set('episode', 'bad', value as never),
      (error: unknown) => error instanceof BtError && error.code === 'BT_BLACKBOARD_VALUE',
    );
  }
  assert.equal(runner.blackboard.get('episode', 'bad'), undefined);
});

test('a provided blackboard is used by the runner and shared with the caller', () => {
  const first = simpleRunner();
  const tree: BehaviorTreeSpec = {
    schema: 'pxs-gen/bt/1',
    id: 'bb.shared',
    root: { id: 'set', type: 'set_bb', params: { key: 'flag', value: true } },
  };
  const runtime = new Runtime({ bundle: makeBundle(), seed: 1, fixedDtMs: 10 });
  const runner = new BehaviorTreeRunner({ runtime, tree, seed: 1, fixedDtMs: 10, blackboard: first.blackboard });
  const out = runner.tick({ tick: 1, simTimeMs: 10, sensors: {} });
  assert.equal(out.status, 'SUCCESS');
  assert.equal(first.blackboard.get('episode', 'flag'), true);
});
