import test from 'node:test';
import assert from 'node:assert/strict';

import { canonicalHash } from '@pxs-gen/protocol';
import type { CharacterBundle } from '@pxs-gen/protocol';
import { BehaviorTreeRunner, Runtime, RuntimeError } from '@pxs-gen/runtime';
import type { RuntimeSnapshot } from '@pxs-gen/runtime';

import {
  MATTER_NAMESPACE,
  MATTER_PLUGIN_ID,
  createMatterPlugin,
  registerMatterPlugin,
  resolveMatterState,
} from '../src/index.ts';
import type { MatterPartState, MatterSubstanceDef, MatterTickState } from '../src/index.ts';
import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';
import { SIMULATOR_TREE } from '../../../fixtures/behavior-tree.ts';

function snapshotWith(equipment: Record<string, string>, patch: Partial<RuntimeSnapshot> = {}): RuntimeSnapshot {
  return {
    tick: 7,
    simTimeMs: 112,
    stateHash: 'state',
    eventHash: 'event',
    lastEventOrdinal: 0,
    action: { actionId: 'greet', instance: 1, elapsedMs: 16, phase: 'active' },
    equipment,
    facing: null,
    rngState: 0,
    pendingIntents: 0,
    ...patch,
  };
}

function syntheticPart(id: string, slot: string, matter: unknown, withExtension = true) {
  return {
    id,
    name: id,
    slot,
    representations: {},
    ...(withExtension ? { extensions: { [MATTER_NAMESPACE]: matter } } : {}),
  };
}

function runtimeMatterBundle(): CharacterBundle {
  const linen: MatterSubstanceDef = { density: 0.4 };
  const inline: MatterSubstanceDef = { ref: 'synthetic_oak', hardness: 3 };
  const parts: CharacterBundle['parts'] = {};
  for (const [partId, part] of Object.entries(SHARED_BUNDLE.parts)) {
    const extension =
      partId === 'body'
        ? {
            materials: { synthetic_linen: linen },
            bySlot: { body: 'synthetic_linen' },
            default: 'synthetic_linen',
          }
        : partId === 'head'
          ? { default: 'synthetic_missing' }
          : { default: inline };
    parts[partId] = { ...part, extensions: { ...part.extensions, [MATTER_NAMESPACE]: extension } };
  }
  return {
    ...SHARED_BUNDLE,
    parts,
    equipment: { arm: 'arm', head: 'head', body: 'body' },
  };
}

test('resolveMatterState sorts slots, selects bySlot over default, resolves strings/inline objects and skips invalid parts', () => {
  const linen: MatterSubstanceDef = { density: 0.4 };
  const inlineNoRef: MatterSubstanceDef = { hardness: 2 };
  const inlineWithRef: MatterSubstanceDef = { ref: 'synthetic_oak', hardness: 4 };
  const bodyPayload = {
    materials: { synthetic_linen: linen },
    bySlot: { body: 'synthetic_linen' },
    default: { ref: 'synthetic_default', density: 9 },
  };
  const headPayload = {
    materials: { synthetic_linen: linen },
    bySlot: { arm: 'synthetic_linen' },
    default: 'synthetic_missing',
  };
  const armPayload = {
    bySlot: { arm: inlineNoRef },
    default: 'synthetic_linen',
  };
  const tailPayload = { default: inlineWithRef };
  const nosePayload = { bySlot: { nose: 42 } };
  const bundle: CharacterBundle = {
    ...SHARED_BUNDLE,
    parts: {
      body: syntheticPart('body', 'body', bodyPayload),
      head: syntheticPart('head', 'head', headPayload),
      arm: syntheticPart('arm', 'arm', armPayload),
      tail: syntheticPart('tail', 'tail', tailPayload),
      ear: syntheticPart('ear', 'ear', undefined, false),
      leg: syntheticPart('leg', 'leg', 'opaque-payload'),
      nose: syntheticPart('nose', 'nose', nosePayload),
    },
  };
  const snapshot = snapshotWith({
    tail: 'tail',
    leg: 'leg',
    arm: 'arm',
    nose: 'nose',
    head: 'head',
    ear: 'ear',
    body: 'body',
  });

  const state = resolveMatterState(bundle, snapshot);

  assert.equal(state.tick, 7);
  assert.equal(state.simTimeMs, 112);
  assert.equal(state.actionId, 'greet');
  const expected: MatterPartState[] = [
    { partId: 'arm', slot: 'arm', substance: null, definition: inlineNoRef, source: 'bySlot' },
    { partId: 'body', slot: 'body', substance: 'synthetic_linen', definition: linen, source: 'bySlot' },
    { partId: 'head', slot: 'head', substance: 'synthetic_missing', definition: null, source: 'default' },
    { partId: 'tail', slot: 'tail', substance: 'synthetic_oak', definition: inlineWithRef, source: 'default' },
  ];
  assert.deepEqual(state.parts, expected);
  assert.equal(state.parts[0]!.definition, inlineNoRef);
  assert.equal(state.parts[1]!.definition, linen);
  assert.equal(state.parts[3]!.definition, inlineWithRef);
  assert.equal(
    state.hash,
    canonicalHash({
      actionId: 'greet',
      parts: expected.map((part) => [part.slot, part.partId, part.substance, part.definition]),
    }),
  );
});

test('resolveMatterState yields empty parts and stable empty hash without matter', () => {
  const snapshot = snapshotWith(SHARED_BUNDLE.equipment, { action: null });
  const state = resolveMatterState(SHARED_BUNDLE, snapshot);
  assert.deepEqual(state.parts, []);
  assert.equal(state.actionId, null);
  assert.equal(state.hash, canonicalHash({ actionId: null, parts: [] }));
});

test("resolveMatterState resolves inherited material names like '__proto__' to definition null", () => {
  const bundle: CharacterBundle = {
    ...SHARED_BUNDLE,
    parts: {
      body: syntheticPart('body', 'body', { materials: {}, default: '__proto__' }),
    },
  };
  const state = resolveMatterState(bundle, snapshotWith({ body: 'body' }, { action: null }));
  assert.deepEqual(state.parts, [
    { partId: 'body', slot: 'body', substance: '__proto__', definition: null, source: 'default' },
  ]);
  assert.equal(state.hash, canonicalHash({ actionId: null, parts: [['body', 'body', '__proto__', null]] }));
});

test('createMatterPlugin runs through Runtime plugins and observes once per step', () => {
  const bundle = runtimeMatterBundle();
  const states: MatterTickState[] = [];
  const plugin = createMatterPlugin({ bundle, onState: (state) => states.push(state) });

  assert.equal(plugin.id, MATTER_PLUGIN_ID);

  const runtime = new Runtime({ bundle, seed: 3, fixedDtMs: 16, plugins: [plugin] });
  assert.equal(runtime.plugins.has(MATTER_PLUGIN_ID), true);
  runtime.request({ kind: 'action', action: 'greet' });
  runtime.step(16);
  assert.equal(states.length, 1);
  assert.deepEqual(
    { tick: states[0]!.tick, simTimeMs: states[0]!.simTimeMs, actionId: states[0]!.actionId },
    { tick: 1, simTimeMs: 16, actionId: 'greet' },
  );
  assert.deepEqual(
    states[0]!.parts.map((part) => [part.slot, part.partId, part.substance]),
    [
      ['arm', 'arm', 'synthetic_oak'],
      ['body', 'body', 'synthetic_linen'],
      ['head', 'head', 'synthetic_missing'],
    ],
  );
  assert.equal(states[0]!.actionId, runtime.snapshot().action?.actionId ?? null);

  runtime.step(16);
  assert.equal(states.length, 2);
  assert.equal(states[1]!.tick, 2);
  assert.equal(states[1]!.simTimeMs, 32);
  assert.equal(states[1]!.actionId, 'greet');
});

test('registerMatterPlugin registers on a runtime registry and duplicate registration throws PLUGIN_DUPLICATE', () => {
  const bundle = runtimeMatterBundle();
  const states: MatterTickState[] = [];
  const runtime = new Runtime({ bundle, seed: 3, fixedDtMs: 16 });
  registerMatterPlugin(runtime.plugins, { bundle, onState: (state) => states.push(state) });
  assert.equal(runtime.plugins.has(MATTER_PLUGIN_ID), true);

  runtime.step(16);
  assert.equal(states.length, 1);
  assert.equal(states[0]!.tick, 1);
  assert.equal(states[0]!.simTimeMs, 16);
  assert.equal(states[0]!.actionId, null);

  const isDuplicate = (error: unknown) => error instanceof RuntimeError && error.code === 'PLUGIN_DUPLICATE';
  assert.throws(() => registerMatterPlugin(runtime.plugins, { bundle }), isDuplicate);
  assert.throws(
    () =>
      new Runtime({
        bundle,
        seed: 3,
        fixedDtMs: 16,
        plugins: [createMatterPlugin({ bundle }), createMatterPlugin({ bundle })],
      }),
    isDuplicate,
  );
});

test('matter plugin keeps per-tick hashes and final state/event hashes equal to plugin-less runtime under SIMULATOR_TREE', () => {
  const bundle = runtimeMatterBundle();
  const bundleHashBefore = canonicalHash(bundle);
  const ticks = 12;
  const fixedDtMs = 16;

  function run(usePlugin: boolean) {
    const states: MatterTickState[] = [];
    const plugin = usePlugin ? createMatterPlugin({ bundle, onState: (state) => states.push(state) }) : undefined;
    const runtime = new Runtime({
      bundle,
      seed: 3,
      fixedDtMs,
      ...(plugin ? { plugins: [plugin] } : {}),
    });
    const runner = new BehaviorTreeRunner({ runtime, tree: SIMULATOR_TREE, seed: 3, fixedDtMs });
    const stateHashes: string[] = [];
    const eventHashes: string[] = [];
    const matterHashes: string[] = [];
    for (let tick = 1; tick <= ticks; tick += 1) {
      runner.tick({ tick, simTimeMs: tick * fixedDtMs, sensors: {} });
      const snapshot = runtime.snapshot();
      stateHashes.push(snapshot.stateHash);
      eventHashes.push(snapshot.eventHash);
      if (states.length > 0) matterHashes.push(states[states.length - 1]!.hash);
    }
    return { states, stateHashes, eventHashes, matterHashes, snapshot: runtime.snapshot() };
  }

  const first = run(true);
  const second = run(true);
  const control = run(false);

  assert.equal(first.states.length, ticks);
  assert.equal(second.states.length, ticks);
  assert.equal(control.states.length, 0);
  assert.deepEqual(first.states, second.states);
  assert.deepEqual(first.matterHashes, second.matterHashes);
  assert.equal(first.matterHashes.length, ticks);
  assert.deepEqual(first.stateHashes, control.stateHashes);
  assert.deepEqual(first.eventHashes, control.eventHashes);
  assert.equal(first.snapshot.stateHash, control.snapshot.stateHash);
  assert.equal(first.snapshot.eventHash, control.snapshot.eventHash);
  for (let index = 0; index < ticks; index += 1) {
    assert.equal(first.states[index]!.tick, index + 1);
    assert.equal(first.states[index]!.simTimeMs, (index + 1) * fixedDtMs);
    assert.deepEqual(first.states[index]!.parts.map((part) => part.slot), ['arm', 'body', 'head']);
  }
  assert.equal(canonicalHash(bundle), bundleHashBefore);
});
