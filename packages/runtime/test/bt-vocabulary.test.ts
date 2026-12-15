import test from 'node:test';
import assert from 'node:assert/strict';

import { SCHEMA_VERSION } from '../../protocol/src/schema-version.ts';
import type { CharacterBundle } from '../../protocol/src/types.ts';
import { BehaviorTreeRunner, BtError, Runtime, validateBehaviorTree } from '../src/index.ts';
import type { BehaviorTreeSpec, RuntimePlugin } from '../src/index.ts';

type Json = Record<string, unknown>;

function makeBundle(): CharacterBundle {
  const bundle: Json = {
    schemaVersion: SCHEMA_VERSION,
    id: 'bt.vocab.hero',
    rig: {
      id: 'humanoid.standard',
      referenceHeight: 1,
      facing: { mode: '4dir', canonicalDirection: 'e' },
      sockets: { root: { pivot: [0, 0, 0] } },
      slots: {
        body: { socket: 'root', group: 'body', required: true },
        weapon: { socket: 'root', group: 'gear' },
      },
    },
    palette: { id: 'hero', name: 'Hero', slots: { armor: { baseColor: [80, 120, 200, 255] } } },
    parts: {
      torso: { id: 'torso', name: 'Torso', slot: 'body', representations: {} },
      blade: { id: 'blade', name: 'Blade', slot: 'weapon', representations: {} },
    },
    actions: {
      base: { id: 'base', priority: 5, loop: true, clipId: 'idle' },
      attack: {
        id: 'attack',
        priority: 10,
        loop: false,
        clipId: 'idle',
        durationMs: 50,
        events: [{ id: 'hit', atMs: 10, type: 'hit' }],
      },
    },
    clips: { idle: { id: 'idle', loop: true, frames: [{ durationMs: 100, sockets: {} }] } },
    equipment: { body: 'torso' },
  };
  return bundle as unknown as CharacterBundle;
}

function treeOf(root: unknown, id = 'vocab.tree'): BehaviorTreeSpec {
  return { schema: 'pxs-gen/bt/1', id, root } as unknown as BehaviorTreeSpec;
}

function expectBtError(fn: () => void, code: string): void {
  assert.throws(fn, (error: unknown) => error instanceof BtError && error.code === code);
}

test('unknown leaf type, unresolvable action and unknown emit event are lenient warnings', () => {
  const bundle = makeBundle();
  const tree = treeOf({
    id: 'seq',
    type: 'sequence',
    children: [
      { id: 'mystery', type: 'dance' },
      { id: 'attack', type: 'play_action', params: { action: 'missing' } },
      { id: 'emitter', type: 'emit', params: { event: 'nope' } },
      { id: 'known_emit', type: 'emit', params: { event: 'hit' } },
      { id: 'runtime_emit', type: 'emit', params: { event: 'action_end' } },
    ],
  });
  const result = validateBehaviorTree(tree, bundle);
  assert.equal(result.ok, true);
  const unknown = result.issues.filter((issue) => issue.code === 'unknown_preserved');
  assert.equal(unknown.length, 3);
  assert.ok(unknown.every((issue) => issue.severity === 'warning' && issue.path.length > 0));
  assert.deepEqual(
    result.vocabulary.filter((verdict) => verdict.verdict === 'unknown_preserved').map((verdict) => [verdict.kind, verdict.name]).sort(),
    [
      ['action', 'missing'],
      ['event', 'nope'],
      ['intent', 'dance'],
    ],
  );
  assert.equal(result.vocabulary.find((verdict) => verdict.name === 'dance')?.path, 'root.children[0]');
  assert.equal(result.vocabulary.find((verdict) => verdict.kind === 'action')?.path, 'root.children[1].params.action');
  assert.equal(result.vocabulary.find((verdict) => verdict.kind === 'event' && verdict.name === 'nope')?.path, 'root.children[2].params.event');
  assert.equal(result.vocabulary.find((verdict) => verdict.name === 'hit')?.verdict, 'valid_builtin');
  assert.equal(result.vocabulary.find((verdict) => verdict.name === 'action_end')?.verdict, 'valid_builtin');
});

test('strict mode reports unknown vocabulary as errors and the constructor throws BT_UNKNOWN_VOCAB', () => {
  const bundle = makeBundle();
  const cases: Array<{ root: unknown; kind: string; name: string }> = [
    { root: { id: 'mystery', type: 'dance' }, kind: 'intent', name: 'dance' },
    { root: { id: 'attack', type: 'play_action', params: { action: 'missing' } }, kind: 'action', name: 'missing' },
    { root: { id: 'emitter', type: 'emit', params: { event: 'nope' } }, kind: 'event', name: 'nope' },
  ];
  for (const entry of cases) {
    const tree = treeOf(entry.root);
    const strict = validateBehaviorTree(tree, bundle, { mode: 'strict' });
    assert.equal(strict.ok, false);
    const issue = strict.issues.find((candidate) => candidate.code === 'unknown_preserved');
    assert.ok(issue);
    assert.equal(issue.severity, 'error');
    assert.equal(strict.vocabulary.find((verdict) => verdict.name === entry.name && verdict.kind === entry.kind)?.verdict, 'unknown_preserved');
    const runtime = new Runtime({ bundle, seed: 1, fixedDtMs: 10 });
    expectBtError(() => new BehaviorTreeRunner({ runtime, tree, seed: 1, fixedDtMs: 10, mode: 'strict' }), 'BT_UNKNOWN_VOCAB');
  }
  const lenientRuntime = new Runtime({ bundle, seed: 1, fixedDtMs: 10 });
  const lenient = new BehaviorTreeRunner({ runtime: lenientRuntime, tree: treeOf({ id: 'mystery', type: 'dance' }), seed: 1, fixedDtMs: 10 });
  assert.equal(lenient.vocabulary[0]?.verdict, 'unknown_preserved');
});

test('plugin-registered action ids are valid_registered and execute through the runtime', () => {
  const bundle = makeBundle();
  const seen: string[] = [];
  const plugin: RuntimePlugin = {
    id: 'custom-plugin',
    vocabulary: { actions: ['plugin_strike'] },
    onEvent(_context, event) {
      seen.push(event.type);
    },
  };
  const tree = treeOf({ id: 'plugin', type: 'play_action', params: { action: 'plugin_strike' } });
  const validated = validateBehaviorTree(tree, bundle, { plugins: [plugin] });
  assert.equal(validated.ok, true);
  assert.equal(validated.vocabulary.find((verdict) => verdict.kind === 'action')?.verdict, 'valid_registered');
  const runtime = new Runtime({ bundle, seed: 1, fixedDtMs: 10, plugins: [plugin] });
  const runner = new BehaviorTreeRunner({ runtime, tree, seed: 1, fixedDtMs: 10 });
  const first = runner.tick({ tick: 1, simTimeMs: 10, sensors: {} });
  assert.equal(first.status, 'SUCCESS');
  assert.equal(first.intents[0]?.type, 'play_action');
  const second = runner.tick({ tick: 2, simTimeMs: 20, sensors: {} });
  assert.ok(second.events.some((event) => event.type === 'custom_action'));
  assert.ok(seen.includes('custom_action'));
});

test('structural faults report BT_TREE_INVALID with a path and throw in both modes', () => {
  const bundle = makeBundle();
  const cases: Array<{ name: string; tree: unknown; path: string }> = [
    { name: 'bad schema', tree: { schema: 'pxs-gen/bt/2', id: 't', root: { id: 'w', type: 'wait', params: { durationMs: 10 } } }, path: 'schema' },
    { name: 'bad tree id', tree: { schema: 'pxs-gen/bt/1', id: 'Bad ID', root: { id: 'w', type: 'wait', params: { durationMs: 10 } } }, path: 'id' },
    {
      name: 'duplicate node id',
      tree: treeOf({ id: 's', type: 'sequence', children: [{ id: 'dup', type: 'wait', params: { durationMs: 10 } }, { id: 'dup', type: 'wait', params: { durationMs: 10 } }] }),
      path: 'root.children[1].id',
    },
    { name: 'composite without children', tree: treeOf({ id: 's', type: 'sequence', children: [] }), path: 'root.children' },
    { name: 'decorator without child', tree: treeOf({ id: 'c', type: 'cooldown', durationMs: 10 }), path: 'root.child' },
    { name: 'decorator with child array', tree: treeOf({ id: 'c', type: 'cooldown', durationMs: 10, child: [] }), path: 'root.child' },
    { name: 'non-positive wait duration', tree: treeOf({ id: 'w', type: 'wait', params: { durationMs: 0 } }), path: 'root.params.durationMs' },
    { name: 'non-finite decorator duration', tree: treeOf({ id: 'c', type: 'timeout', durationMs: Number.POSITIVE_INFINITY, child: { id: 'w', type: 'wait', params: { durationMs: 10 } } }), path: 'root.durationMs' },
    { name: 'parallel without policy', tree: treeOf({ id: 'p', type: 'parallel', children: [{ id: 'w', type: 'wait', params: { durationMs: 10 } }] }), path: 'root.policy' },
    { name: 'unknown params key', tree: treeOf({ id: 'w', type: 'wait', params: { durationMs: 10, extra: true } }), path: 'root.params.extra' },
    { name: 'missing required param', tree: treeOf({ id: 'w', type: 'wait', params: {} }), path: 'root.params.durationMs' },
    { name: 'bad check op', tree: treeOf({ id: 'c', type: 'check', params: { key: 'x', op: 'between' } }), path: 'root.params.op' },
    { name: 'missing play_action action', tree: treeOf({ id: 'p', type: 'play_action', params: {} }), path: 'root.params.action' },
  ];
  for (const entry of cases) {
    const result = validateBehaviorTree(entry.tree, bundle);
    assert.equal(result.ok, false, entry.name);
    const issue = result.issues.find((candidate) => candidate.code === 'BT_TREE_INVALID');
    assert.ok(issue, entry.name);
    assert.equal(issue.severity, 'error', entry.name);
    assert.equal(issue.path, entry.path, entry.name);
  }
  const deep: Json = { id: 'n0', type: 'sequence', children: [] };
  let cursor = deep;
  for (let depth = 1; depth <= 65; depth += 1) {
    const child: Json = { id: `n${depth}`, type: 'sequence', children: [] };
    cursor.children = [child];
    cursor = child;
  }
  cursor.children = [{ id: 'leaf', type: 'wait', params: { durationMs: 10 } }];
  const deepResult = validateBehaviorTree(treeOf(deep), bundle);
  assert.ok(deepResult.issues.some((issue) => issue.code === 'BT_TREE_INVALID' && issue.path.length > 0));

  const wideChildren: Json[] = [];
  for (let index = 0; index < 4096; index += 1) {
    wideChildren.push({ id: `w${index}`, type: 'move_to', params: { target: [0, 0, 0] } });
  }
  const wideResult = validateBehaviorTree(treeOf({ id: 's', type: 'sequence', children: wideChildren }), bundle);
  assert.ok(wideResult.issues.some((issue) => issue.code === 'BT_TREE_INVALID'));

  for (const mode of ['lenient', 'strict'] as const) {
    const runtime = new Runtime({ bundle, seed: 1, fixedDtMs: 10 });
    expectBtError(
      () => new BehaviorTreeRunner({ runtime, tree: treeOf({ id: 'w', type: 'wait', params: { durationMs: 0 } }), seed: 1, fixedDtMs: 10, mode }),
      'BT_TREE_INVALID',
    );
  }
});
