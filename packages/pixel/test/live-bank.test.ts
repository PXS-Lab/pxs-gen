import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

import { resolveActionTimeline, resolveClipId } from '@pxs-gen/protocol';
import type { CharacterBundle } from '@pxs-gen/protocol';
import { BakedCharacterBank, BankError, compileHashOf, contentHashOf } from '../src/bank.ts';
import { LiveCharacterBank } from '../src/live-bank.ts';
import { compilePixelCharacter } from '../src/index.ts';
import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';
import {
  SLICE_C_BANK_VARIANTS,
  SLICE_C_PARITY_BAKED,
  SLICE_C_PARITY_BUNDLE,
} from '../../../fixtures/slice-c-bank.ts';

function assertBankError(fn: () => unknown, code: string): void {
  assert.throws(fn, (error: unknown) => error instanceof BankError && error.code === code);
}

function sha256(rgba: Uint8ClampedArray): string {
  return createHash('sha256').update(Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength)).digest('hex');
}

function frameCount(bundle: CharacterBundle, actionId: string, variant: (typeof SLICE_C_BANK_VARIANTS)[number]): number {
  return compilePixelCharacter(bundle, variant).frames[actionId].length;
}

test('LiveCharacterBank compiles on miss and reuses the entry on hit', () => {
  const bank = new LiveCharacterBank(SHARED_BUNDLE, { maxEntries: 4 });
  assert.equal(bank.contentHash, contentHashOf(SHARED_BUNDLE));
  assert.deepEqual(bank.stats, { hits: 0, misses: 0, evictions: 0, size: 0, maxEntries: 4 });

  const expected = compilePixelCharacter(SHARED_BUNDLE).frames.greet[0];
  const first = bank.getFrame('greet', 0);
  assert.equal(first.width, expected.width);
  assert.equal(first.height, expected.height);
  assert.deepEqual(first.rgba, expected.rgba);
  assert.deepEqual(bank.stats, { hits: 0, misses: 1, evictions: 0, size: 1, maxEntries: 4 });

  const second = bank.getFrame('greet', 0);
  assert.deepEqual(second.rgba, expected.rgba);
  assert.deepEqual(bank.stats, { hits: 1, misses: 1, evictions: 0, size: 1, maxEntries: 4 });

  const snapshot = bank.stats as { hits: number };
  snapshot.hits = 99;
  assert.equal(bank.stats.hits, 1, 'stats is a fresh read-only snapshot');

  bank.getTimeline('greet');
  assert.deepEqual(bank.stats, { hits: 1, misses: 1, evictions: 0, size: 1, maxEntries: 4 });
});

test('LiveCharacterBank validates maxEntries', () => {
  for (const maxEntries of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assertBankError(() => new LiveCharacterBank(SHARED_BUNDLE, { maxEntries }), 'MAX_ENTRIES');
  }
  assert.equal(new LiveCharacterBank(SHARED_BUNDLE, { maxEntries: 1 }).stats.maxEntries, 1);
});

test('LiveCharacterBank evicts the least recently used entry at capacity', () => {
  const a = {};
  const b = { facing: 'e' as const };
  const c = { facing: 'w' as const };

  const bank = new LiveCharacterBank(SHARED_BUNDLE, { maxEntries: 2 });
  bank.getFrame('greet', 0, a);
  bank.getFrame('greet', 0, b);
  bank.getFrame('greet', 0, c);
  assert.deepEqual(bank.stats, { hits: 0, misses: 3, evictions: 1, size: 2, maxEntries: 2 });
  const expectedKeys = [compileHashOf(bank.contentHash, b), compileHashOf(bank.contentHash, c)].sort();
  assert.deepEqual(bank.compileHashes, expectedKeys);
  const beforeRead = bank.compileHashes;
  bank.getFrame('greet', 0, c);
  assert.deepEqual(bank.compileHashes, expectedKeys, 'reads do not change hash order');
  assert.deepEqual(beforeRead, expectedKeys);

  bank.getFrame('greet', 0, a);
  assert.equal(bank.stats.evictions, 2, 'evicted A compiles again');
  assert.equal(bank.stats.size, 2);

  const refreshing = new LiveCharacterBank(SHARED_BUNDLE, { maxEntries: 2 });
  refreshing.getFrame('greet', 0, a);
  refreshing.getFrame('greet', 0, b);
  refreshing.getFrame('greet', 0, a);
  refreshing.getFrame('greet', 0, c);
  assert.deepEqual(refreshing.stats, { hits: 1, misses: 3, evictions: 1, size: 2, maxEntries: 2 });
  refreshing.getFrame('greet', 0, a);
  assert.equal(refreshing.stats.hits, 2, 'recently used A survives while B is evicted');
});

test('LiveCharacterBank setBundle clears the LRU and recomputes contentHash', () => {
  const bank = new LiveCharacterBank(SHARED_BUNDLE, { maxEntries: 2 });
  const before = bank.getFrame('greet', 0);
  assert.equal(bank.stats.size, 1);

  bank.setBundle(SLICE_C_PARITY_BUNDLE);
  assert.equal(bank.contentHash, contentHashOf(SLICE_C_PARITY_BUNDLE));
  assert.notEqual(bank.contentHash, contentHashOf(SHARED_BUNDLE));
  assert.deepEqual(bank.stats, { hits: 0, misses: 1, evictions: 0, size: 0, maxEntries: 2 });
  assert.deepEqual(bank.compileHashes, []);

  const after = bank.getFrame('greet', 0);
  assert.equal(bank.stats.misses, 2);
  assert.equal(bank.stats.size, 1);
  assert.deepEqual(after.rgba, compilePixelCharacter(SLICE_C_PARITY_BUNDLE).frames.greet[0].rgba);
  assert.notEqual(sha256(after.rgba), sha256(before.rgba), 'a bundle change recompiles with the new content');
});

test('LiveCharacterBank instances share no entries or stats', () => {
  const first = new LiveCharacterBank(SHARED_BUNDLE, { maxEntries: 2 });
  const second = new LiveCharacterBank(SHARED_BUNDLE, { maxEntries: 2 });

  first.getFrame('greet', 0);
  assert.deepEqual(first.stats, { hits: 0, misses: 1, evictions: 0, size: 1, maxEntries: 2 });
  assert.deepEqual(second.stats, { hits: 0, misses: 0, evictions: 0, size: 0, maxEntries: 2 });
  assert.deepEqual(second.compileHashes, []);

  second.getFrame('greet', 0);
  assert.deepEqual(second.stats, { hits: 0, misses: 1, evictions: 0, size: 1, maxEntries: 2 });
  assert.deepEqual(first.stats, { hits: 0, misses: 1, evictions: 0, size: 1, maxEntries: 2 });
});

test('LiveCharacterBank reports missing actions and frames', () => {
  const bank = new LiveCharacterBank(SHARED_BUNDLE, { maxEntries: 2 });
  const frames = frameCount(SHARED_BUNDLE, 'greet', {});
  assertBankError(() => bank.getFrame('unknown', 0), 'FRAME_MISSING');
  assertBankError(() => bank.getFrame('greet', -1), 'FRAME_MISSING');
  assertBankError(() => bank.getFrame('greet', frames), 'FRAME_MISSING');
  assertBankError(() => bank.getFrame('greet', 1.5), 'FRAME_MISSING');
  const hitsBefore = bank.stats.hits;
  bank.getFrame('greet', 0);
  assert.equal(bank.stats.hits, hitsBefore + 1, 'a compiled entry is cached even when an earlier lookup throws');
  assert.throws(() => bank.getTimeline('unknown'), Error);
});

test('Baked and Live banks agree on frames, dimensions, sha256 and timelines across the full matrix', () => {
  const baked = new BakedCharacterBank(SLICE_C_PARITY_BAKED);
  const live = new LiveCharacterBank(SLICE_C_PARITY_BUNDLE, { maxEntries: SLICE_C_BANK_VARIANTS.length });

  for (const variant of SLICE_C_BANK_VARIANTS) {
    for (const actionId of Object.keys(SLICE_C_PARITY_BUNDLE.actions)) {
      assert.deepEqual(
        live.getTimeline(actionId, variant),
        baked.getTimeline(actionId, variant),
        `timeline ${actionId} ${JSON.stringify(variant)}`,
      );
      assert.deepEqual(
        live.getTimeline(actionId, variant),
        resolveActionTimeline(SLICE_C_PARITY_BUNDLE, actionId, variant.facing),
      );
      const action = SLICE_C_PARITY_BUNDLE.actions[actionId];
      const clipId = resolveClipId(SLICE_C_PARITY_BUNDLE, action, variant.facing);
      const clip = SLICE_C_PARITY_BUNDLE.clips[clipId];
      const keyframes = (variant.facing !== undefined ? clip.facingClips?.[variant.facing] : undefined) ?? clip.frames;
      const compileHash = compileHashOf(contentHashOf(SLICE_C_PARITY_BUNDLE), variant);
      const bakedVariant = SLICE_C_PARITY_BAKED.variants.find((entry) => entry.compileHash === compileHash);
      assert.ok(bakedVariant, `baked variant ${JSON.stringify(variant)}`);
      const bakedCount = Object.hasOwn(bakedVariant.character.frames, actionId)
        ? bakedVariant.character.frames[actionId].length
        : 0;
      const liveCount = frameCount(SLICE_C_PARITY_BUNDLE, actionId, variant);
      const labelBase = `${actionId} ${JSON.stringify(variant)}`;
      assert.ok(keyframes.length > 0, `non-empty clip ${labelBase}`);
      assert.ok(bakedCount > 0, `non-empty baked frames ${labelBase}`);
      assert.equal(liveCount, bakedCount, `frame count ${labelBase}`);
      assert.equal(bakedCount, keyframes.length, `baked keyframe count ${labelBase}`);
      for (let frameIndex = 0; frameIndex < keyframes.length; frameIndex += 1) {
        const bakedFrame = baked.getFrame(actionId, frameIndex, variant);
        const liveFrame = live.getFrame(actionId, frameIndex, variant);
        const label = `${labelBase}[${frameIndex}]`;
        assert.equal(liveFrame.width, bakedFrame.width, `width ${label}`);
        assert.equal(liveFrame.height, bakedFrame.height, `height ${label}`);
        assert.equal(sha256(liveFrame.rgba), sha256(bakedFrame.rgba), `sha256 ${label}`);
      }
    }
  }
});

test('facing e and w change compileHash and flip pixel columns while {} differs from e', () => {
  const bundle = SLICE_C_PARITY_BUNDLE;
  const baked = new BakedCharacterBank(SLICE_C_PARITY_BAKED);
  const live = new LiveCharacterBank(bundle, { maxEntries: 4 });

  const omitted = compileHashOf(contentHashOf(bundle), {});
  const east = compileHashOf(contentHashOf(bundle), { facing: 'e' });
  const west = compileHashOf(contentHashOf(bundle), { facing: 'w' });
  assert.equal(new Set([omitted, east, west]).size, 3);
  assert.ok(baked.compileHashes.includes(omitted));
  assert.ok(baked.compileHashes.includes(east));
  assert.ok(baked.compileHashes.includes(west));
  assert.notEqual(omitted, east, '{} and { facing: "e" } are distinct variants');

  const eastFrame = live.getFrame('greet', 0, { facing: 'e' });
  const westFrame = live.getFrame('greet', 0, { facing: 'w' });
  assert.equal(live.stats.size, 2, '{} is distinct from an explicit facing');
  live.getFrame('greet', 0);
  assert.equal(live.stats.size, 3, '{} and { facing: "e" } occupy separate cache entries');

  assert.deepEqual(baked.getFrame('greet', 0, { facing: 'e' }).rgba, eastFrame.rgba);
  assert.deepEqual(baked.getFrame('greet', 0, { facing: 'w' }).rgba, westFrame.rgba);

  let differingPixels = 0;
  for (let y = 0; y < eastFrame.height; y += 1) {
    for (let x = 0; x < eastFrame.width; x += 1) {
      const eastOffset = (y * eastFrame.width + x) * 4;
      const westOffset = (y * westFrame.width + (westFrame.width - 1 - x)) * 4;
      for (let channel = 0; channel < 4; channel += 1) {
        assert.equal(
          westFrame.rgba[westOffset + channel],
          eastFrame.rgba[eastOffset + channel],
          `mirrored pixel (${x},${y})`,
        );
        if (westFrame.rgba[eastOffset + channel] !== eastFrame.rgba[eastOffset + channel]) differingPixels += 1;
      }
    }
  }
  assert.ok(differingPixels > 0, 'facing w mirrors the east pixel columns');
});

test('LiveCharacterBank owns a frozen clone of its input bundle', () => {
  const source = structuredClone(SHARED_BUNDLE) as unknown as Record<string, any>;
  const sourceHash = contentHashOf(source as unknown as CharacterBundle);
  const bank = new LiveCharacterBank(source as unknown as CharacterBundle, { maxEntries: 2 });

  const expectedFrame = compilePixelCharacter(SHARED_BUNDLE).frames.greet[0];
  const expectedTimeline = resolveActionTimeline(SHARED_BUNDLE, 'greet');
  const frameBefore = bank.getFrame('greet', 0);
  const timelineBefore = bank.getTimeline('greet');
  assert.equal(bank.contentHash, sourceHash);
  assert.equal(sha256(frameBefore.rgba), sha256(expectedFrame.rgba));

  // Caller can still mutate its own bundle; the bank snapshot is unaffected.
  source.palette.slots.armor.baseColor[0] = 7;
  source.parts.body.name = 'changed';
  source.actions.greet.durationMs = 999;
  source.clips.greet.frames[0].durationMs = 1;
  assert.notEqual(contentHashOf(source as unknown as CharacterBundle), sourceHash);
  assert.equal(bank.contentHash, sourceHash);
  assert.deepEqual(bank.getFrame('greet', 0).rgba, frameBefore.rgba);
  assert.deepEqual(bank.getTimeline('greet'), timelineBefore);
  assert.deepEqual(bank.getTimeline('greet'), expectedTimeline);
  assert.equal(bank.stats.hits, 1, 'frame reads keep using the frozen snapshot');

  // setBundle also owns a frozen clone of its input.
  const next = structuredClone(SHARED_BUNDLE) as unknown as Record<string, any>;
  const nextHash = contentHashOf(next as unknown as CharacterBundle);
  bank.setBundle(next as unknown as CharacterBundle);
  next.parts.body.name = 'changed-again';
  next.palette.slots.armor.baseColor[0] = 9;
  next.actions.greet.durationMs = 123;
  next.clips.greet.frames[0].durationMs = 5;
  assert.equal(bank.contentHash, nextHash);
  assert.notEqual(contentHashOf(next as unknown as CharacterBundle), nextHash);
  assert.deepEqual(bank.getFrame('greet', 0).rgba, frameBefore.rgba);
  assert.deepEqual(bank.getTimeline('greet'), timelineBefore);
});

