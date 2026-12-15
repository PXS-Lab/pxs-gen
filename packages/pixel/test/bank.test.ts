import test from 'node:test';
import assert from 'node:assert/strict';

import { resolveActionTimeline } from '@pxs-gen/protocol';
import type { CharacterBundle } from '@pxs-gen/protocol';
import {
  BakedCharacterBank,
  BankError,
  bakeCharacter,
  compileHashOf,
  contentHashOf,
} from '../src/bank.ts';
import { compilePixelCharacter } from '../src/index.ts';
import { baseBundle, type Json } from './fixtures.ts';
import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';
import { SLICE_C_BANK_VARIANTS, SLICE_C_BAKED } from '../../../fixtures/slice-c-bank.ts';

function hashBundle(edit: (value: Json) => void = () => {}): CharacterBundle {
  const value = baseBundle();
  value.parts.hair.visibility = { hideWhenEquipmentHidden: true };
  value.actions.greet = {
    id: 'greet',
    priority: 0,
    loop: false,
    clipId: 'idle',
    events: [{ id: 'wave', atMs: 10, type: 'sound' }],
  };
  value.actionMap = { idle: 'idle', greet: 'greet' };
  value.equipment.weapon = 'blade';
  value.equipment.hair = 'hair';
  edit(value);
  return value as unknown as CharacterBundle;
}

function reorderRecord(value: unknown): Record<string, unknown> {
  const record = value as Record<string, unknown>;
  return Object.fromEntries(Object.entries(record).reverse());
}

function assertBankError(fn: () => unknown, code: string): void {
  assert.throws(fn, (error: unknown) => error instanceof BankError && error.code === code);
}

test('contentHashOf ignores key order in every named record', () => {
  const baseline = contentHashOf(hashBundle());
  const reordered = hashBundle((value) => {
    for (const key of ['parts', 'actions', 'clips', 'equipment', 'actionMap', 'palette', 'rig']) {
      if (key === 'palette') value.palette.slots = reorderRecord(value.palette.slots);
      else if (key === 'rig') {
        value.rig.sockets = reorderRecord(value.rig.sockets);
        value.rig.slots = reorderRecord(value.rig.slots);
      } else value[key] = reorderRecord(value[key]);
    }
  });
  assert.equal(contentHashOf(reordered), baseline);
});

test('contentHashOf changes for each content mutation', () => {
  const baseline = contentHashOf(hashBundle());
  const mutations: Array<[string, (value: Json) => void]> = [
    ['part payload', (value) => { value.parts.torso.representations['pxs-2d'].grid = ['A']; }],
    ['palette colour', (value) => { value.palette.slots.armor.baseColor = [129, 128, 128, 255]; }],
    ['shading style extension', (value) => {
      value.palette.extensions['pxs.shading2d'].defaultOutlineStyle = 'sel_out_unified';
    }],
    ['rig pxs.rig2d', (value) => {
      value.rig.extensions['pxs.rig2d'].defaultProjection.groundY = 13;
    }],
    ['equipment', (value) => { value.equipment = { body: 'torso', weapon: 'blade' }; }],
    ['action events', (value) => {
      value.actions.greet.events.push({ id: 'extra', atMs: 20, type: 'sound' });
    }],
  ];
  for (const [label, mutate] of mutations) {
    assert.notEqual(contentHashOf(hashBundle(mutate)), baseline, label);
  }
});

test('compileHashOf distinguishes facing and hideEquipment and normalizes omitted variants', () => {
  const contentHash = contentHashOf(hashBundle());
  const omitted = compileHashOf(contentHash);
  const empty = compileHashOf(contentHash, {});
  assert.equal(empty, omitted);

  const values = [
    empty,
    compileHashOf(contentHash, { facing: 'e' }),
    compileHashOf(contentHash, { facing: 'w' }),
    compileHashOf(contentHash, { hideEquipment: true }),
    compileHashOf(contentHash, { facing: 'e', hideEquipment: true }),
  ];
  assert.equal(new Set(values).size, values.length);
  assert.notEqual(compileHashOf(contentHash, { hideEquipment: false }), compileHashOf(contentHash, { hideEquipment: true }));
  assert.notEqual(compileHashOf('other-content'), omitted);
});

test('fixture bakes SHARED_BUNDLE variants through bakeCharacter', () => {
  assert.equal(SLICE_C_BAKED.schema, 'pxs-gen/baked/1');
  assert.equal(SLICE_C_BAKED.contentHash, contentHashOf(SHARED_BUNDLE));
  assert.ok(Object.isFrozen(SLICE_C_BAKED.bundle));
  assert.deepEqual(
    SLICE_C_BAKED.variants.map((variant) => ({ facing: variant.facing, hideEquipment: variant.hideEquipment, compileHash: variant.compileHash })),
    SLICE_C_BANK_VARIANTS.map((variant) => ({
      facing: variant.facing ?? null,
      hideEquipment: variant.hideEquipment === true,
      compileHash: compileHashOf(contentHashOf(SHARED_BUNDLE), variant),
    })),
  );
});

test('BakedCharacterBank returns compiled frames and timelines for every action, frame and variant', () => {
  const bank = new BakedCharacterBank(SLICE_C_BAKED);
  assert.equal(bank.contentHash, SLICE_C_BAKED.contentHash);
  assert.deepEqual(
    bank.compileHashes,
    SLICE_C_BANK_VARIANTS.map((variant) => compileHashOf(bank.contentHash, variant)),
  );

  for (const variant of SLICE_C_BANK_VARIANTS) {
    const expected = compilePixelCharacter(SHARED_BUNDLE, variant);
    for (const actionId of Object.keys(SHARED_BUNDLE.actions)) {
      assert.deepEqual(
        bank.getTimeline(actionId, variant),
        resolveActionTimeline(SHARED_BUNDLE, actionId, variant.facing),
      );
      const frames = expected.frames[actionId];
      assert.ok(frames, `compiled frames for ${actionId}`);
      for (let frameIndex = 0; frameIndex < frames.length; frameIndex += 1) {
        const actual = bank.getFrame(actionId, frameIndex, variant);
        const frame = frames[frameIndex];
        assert.equal(actual.actionId, frame.actionId);
        assert.equal(actual.frameIndex, frameIndex);
        assert.equal(actual.width, frame.width);
        assert.equal(actual.height, frame.height);
        assert.equal(actual.durationMs, frame.durationMs);
        assert.deepEqual(actual.rgba, frame.rgba);
      }
    }
  }
});

test('bakeCharacter deeply freezes shallow-frozen bundles', () => {
  const source = hashBundle();
  Object.freeze(source);
  const baked = bakeCharacter(source, [{}]);
  assert.ok(Object.isFrozen(baked.bundle.parts));
  assert.ok(Object.isFrozen(baked.bundle.parts.torso));
  assert.ok(Object.isFrozen(baked.bundle.parts.torso.representations['pxs-2d']));
  assert.ok(Object.isFrozen(baked.bundle.palette));
  assert.ok(Object.isFrozen(baked.bundle.palette.slots));
  assert.ok(Object.isFrozen(baked.bundle.actions));
  assert.ok(Object.isFrozen(baked.bundle.actions.greet));
  assert.throws(() => {
    baked.bundle.parts.torso.name = 'mutated';
  }, TypeError);
  assert.throws(() => {
    baked.bundle.palette.slots.armor.baseColor[0] = 0;
  }, TypeError);
  assert.throws(() => {
    baked.bundle.actions.greet.priority = 99;
  }, TypeError);
});

test('bakeCharacter deep-freezes a clone and leaves the caller bundle mutable', () => {
  const source = hashBundle();
  const sourceHash = contentHashOf(source);
  const baked = bakeCharacter(source, [{}]);

  assert.notEqual(baked.bundle, source);
  assert.equal(baked.contentHash, sourceHash);
  assert.equal(contentHashOf(baked.bundle), baked.contentHash);
  assert.ok(Object.isFrozen(baked.bundle.parts.torso));
  assert.ok(Object.isFrozen(baked.bundle.palette.slots.armor.baseColor));

  source.parts.torso.name = 'mutated';
  source.palette.slots.armor.baseColor[0] = 0;
  assert.equal(source.parts.torso.name, 'mutated');
  assert.notEqual(contentHashOf(source), sourceHash);
  assert.equal(baked.bundle.parts.torso.name, 'torso');
  assert.deepEqual([...baked.bundle.palette.slots.armor.baseColor], [128, 128, 128, 255]);
  assert.equal(contentHashOf(baked.bundle), baked.contentHash);
  assert.throws(() => {
    baked.bundle.parts.torso.name = 'mutated';
  }, TypeError);
});

test('BakedCharacterBank defaults an omitted variant to {}', () => {
  const bank = new BakedCharacterBank(SLICE_C_BAKED);
  assert.deepEqual(bank.getFrame('greet', 0), bank.getFrame('greet', 0, {}));
  assert.deepEqual(bank.getTimeline('greet'), bank.getTimeline('greet', {}));
});

test('BakedCharacterBank reads stored data without recompiling', () => {
  const variant = SLICE_C_BAKED.variants[0];
  const stored = {
    ...variant.character,
    frames: {
      greet: [
        {
          actionId: 'greet',
          frameIndex: 0,
          width: 1,
          height: 1,
          durationMs: 1,
          rgba: new Uint8ClampedArray([1, 2, 3, 255]),
          state: { actionId: 'greet', frameIndex: 0, elapsedMsInFrame: 0, sockets: {} },
        },
      ],
    },
  };
  const baked = {
    ...SLICE_C_BAKED,
    variants: [{ ...variant, character: stored }],
  };
  const bank = new BakedCharacterBank(baked);
  const frame = bank.getFrame('greet', 0);
  assert.deepEqual([...frame.rgba], [1, 2, 3, 255]);
});

test('BakedCharacterBank reports missing variants and frames', () => {
  const bank = new BakedCharacterBank(SLICE_C_BAKED);
  const actionId = Object.keys(SHARED_BUNDLE.actions)[0];
  const frameCount = compilePixelCharacter(SHARED_BUNDLE).frames[actionId].length;

  assertBankError(() => bank.getFrame(actionId, 0, { facing: 'n' }), 'VARIANT_MISSING');
  assertBankError(() => bank.getFrame(actionId, 0, { facing: 'e', hideEquipment: true }), 'VARIANT_MISSING');
  assertBankError(() => bank.getTimeline(actionId, { facing: 'n' }), 'VARIANT_MISSING');

  assertBankError(() => bank.getFrame('unknown', 0), 'FRAME_MISSING');
  assertBankError(() => bank.getFrame(actionId, -1), 'FRAME_MISSING');
  assertBankError(() => bank.getFrame(actionId, frameCount), 'FRAME_MISSING');
  assertBankError(() => bank.getFrame(actionId, 1.5), 'FRAME_MISSING');

  assert.throws(() => bank.getTimeline('unknown'), Error);
});

test('BakedCharacterBank rejects tampered content or variant hashes', () => {
  assertBankError(
    () => new BakedCharacterBank({ ...SLICE_C_BAKED, contentHash: '0000000000000000' }),
    'BAKED_MISMATCH',
  );
  const tamperedVariants = SLICE_C_BAKED.variants.map((variant, index) =>
    index === 0 ? { ...variant, compileHash: '0000000000000000' } : variant,
  );
  assertBankError(
    () => new BakedCharacterBank({ ...SLICE_C_BAKED, variants: tamperedVariants }),
    'BAKED_MISMATCH',
  );
  const mismatchedBundle = hashBundle();
  assertBankError(
    () => new BakedCharacterBank({ ...bakeCharacter(mismatchedBundle, [{}]), contentHash: contentHashOf(SHARED_BUNDLE) }),
    'BAKED_MISMATCH',
  );
});
