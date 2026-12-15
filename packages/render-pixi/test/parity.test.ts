import test from 'node:test';
import assert from 'node:assert/strict';

import type { CharacterBundle } from '@pxs-gen/protocol';
import {
  BakedCharacterBank,
  LiveCharacterBank,
  type BankVariant,
  type CompiledCharacterBank,
  type PixelFrame,
} from '@pxs-gen/pixel';
import { Runtime, type RuntimeSample } from '@pxs-gen/runtime';

import { mountPixiCharacter } from '../src/adapter.ts';
import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';
import {
  SLICE_C_BAKED,
  SLICE_C_BANK_VARIANTS,
  SLICE_C_PARITY_BAKED,
  SLICE_C_PARITY_BUNDLE,
} from '../../../fixtures/slice-c-bank.ts';
import { RecordingScheduler, RecordingSurface } from './fakes.ts';

class SpyBank implements CompiledCharacterBank {
  readonly frameCalls: Array<{ actionId: string; frameIndex: number; variant: BankVariant | undefined; frame: PixelFrame }> = [];
  readonly timelineCalls: Array<{ actionId: string; variant: BankVariant | undefined }> = [];

  private readonly delegate: CompiledCharacterBank;

  constructor(delegate: CompiledCharacterBank) {
    this.delegate = delegate;
  }

  get contentHash(): string {
    return this.delegate.contentHash;
  }

  get compileHashes(): readonly string[] {
    return this.delegate.compileHashes;
  }

  getFrame(actionId: string, frameIndex: number, variant?: BankVariant): PixelFrame {
    const frame = this.delegate.getFrame(actionId, frameIndex, variant);
    this.frameCalls.push({ actionId, frameIndex, variant, frame });
    return frame;
  }

  getTimeline(actionId: string, variant?: BankVariant) {
    this.timelineCalls.push({ actionId, variant });
    return this.delegate.getTimeline(actionId, variant);
  }
}

function resolvedVariant(variant: BankVariant, facing: string | null): BankVariant | undefined {
  if (facing !== null) return { ...variant, facing: facing as BankVariant['facing'] };
  const { facing: _ignored, ...rest } = variant;
  return rest;
}

function renderFrame(
  bundle: CharacterBundle,
  bank: CompiledCharacterBank,
  actionId: string,
  frameIndex: number,
  variant: BankVariant,
) {
  const runtime = new Runtime({ bundle, seed: 0, fixedDtMs: 16 });
  const timeline = bank.getTimeline(actionId, variant);
  const clip = bundle.clips[timeline.clipId];
  const frames = variant.facing ? clip.facingClips?.[variant.facing] ?? clip.frames : clip.frames;
  const elapsedBeforeFrame = frames.slice(0, frameIndex).reduce((sum, frame) => sum + frame.durationMs, 0);
  if (variant.facing) runtime.request({ kind: 'facing', direction: variant.facing });
  runtime.request({ kind: 'action', action: actionId, restart: true });
  runtime.step(16);
  if (frameIndex > 0) {
    const remaining = elapsedBeforeFrame + 16 - runtime.snapshot().simTimeMs;
    for (let elapsed = 0; elapsed < remaining; elapsed += 16) runtime.step(16);
  }
  const scheduler = new RecordingScheduler();
  const surface = new RecordingSurface();
  const samples: Array<RuntimeSample | null> = [];
  const adapter = mountPixiCharacter({
    runtime,
    bank,
    surface,
    scheduler,
    variant,
    onFrame: (sample) => samples.push(sample),
  });

  adapter.mount();
  adapter.step(0);
  adapter.destroy();

  return { runtime, surface, samples, timeline, frames };
}

const cases = [
  { name: 'shared bundle', bundle: SHARED_BUNDLE, baked: SLICE_C_BAKED, maxEntries: 4 },
  { name: 'parity bundle', bundle: SLICE_C_PARITY_BUNDLE, baked: SLICE_C_PARITY_BAKED, maxEntries: 8 },
] as const;

for (const fixture of cases) {
  test(`${fixture.name}: Baked and Live banks produce identical frames and timelines`, () => {
    const bakedBank = new BakedCharacterBank(fixture.baked);
    const liveBank = new SpyBank(new LiveCharacterBank(fixture.bundle, { maxEntries: fixture.maxEntries }));

    for (const actionId of Object.keys(fixture.bundle.actions)) {
      for (const variant of SLICE_C_BANK_VARIANTS) {
        assert.deepEqual(liveBank.getTimeline(actionId, variant), bakedBank.getTimeline(actionId, variant));
        const timeline = bakedBank.getTimeline(actionId, variant);
        const clip = fixture.bundle.clips[timeline.clipId];
        const frames = variant.facing ? clip.facingClips?.[variant.facing] ?? clip.frames : clip.frames;

        for (let frameIndex = 0; frameIndex < frames.length; frameIndex += 1) {
          const baked = renderFrame(fixture.bundle, bakedBank, actionId, frameIndex, variant);
          const frameCallStart = liveBank.frameCalls.length;
          const live = renderFrame(fixture.bundle, liveBank, actionId, frameIndex, variant);
          const bakedFrame = baked.surface.uploads.at(-1)!;
          const liveFrame = live.surface.uploads.at(-1)!;
          const sample = live.runtime.sample()!;
          const expectedVariant = resolvedVariant(variant, live.runtime.facing);

          assert.equal(sample.clip.frameIndex, frameIndex, `${fixture.name}/${actionId}/${JSON.stringify(variant)}`);
          assert.equal(bakedFrame.actionId, liveFrame.actionId);
          assert.equal(bakedFrame.frameIndex, liveFrame.frameIndex);
          assert.equal(bakedFrame.width, liveFrame.width);
          assert.equal(bakedFrame.height, liveFrame.height);
          assert.deepEqual(bakedFrame.rgba, liveFrame.rgba);
          assert.deepEqual(baked.timeline, live.timeline);

          assert.equal(live.surface.uploads.length, liveBank.frameCalls.length - frameCallStart);
          for (const [index, uploaded] of live.surface.uploads.entries()) {
            const call = liveBank.frameCalls[frameCallStart + index];
            const uploadedSample = live.samples[index]!;
            assert.equal(uploaded, call.frame);
            assert.equal(call.actionId, uploadedSample.actionId);
            assert.equal(call.frameIndex, uploadedSample.clip.frameIndex);
            assert.deepEqual(call.variant, expectedVariant);
          }
        }
      }
    }
  });
}
