import type { BankVariant, CompiledCharacterBank, PixelFrame } from '@pxs-gen/pixel';
import type { Runtime, RuntimeSample } from '@pxs-gen/runtime';
import { CharacterController, type FrameScheduler } from '@pxs-gen/render-canvas2d';

export type { FrameScheduler };

export type PixiFrameCallback = (sample: RuntimeSample | null, frame: PixelFrame | null) => void;

export interface PixiTextureSurface {
  upload(frame: PixelFrame): void;
  destroy(): void;
}

export interface PixiAdapterOptions {
  runtime: Runtime;
  bank: CompiledCharacterBank;
  surface: PixiTextureSurface;
  variant?: BankVariant;
  scheduler?: FrameScheduler;
  onFrame?: PixiFrameCallback;
}

export interface PixiAdapterUpdateOptions {
  bank?: CompiledCharacterBank;
  variant?: BankVariant;
  onFrame?: PixiFrameCallback | null;
}

export interface PixiCharacterAdapter {
  readonly running: boolean;
  readonly pendingFrames: number;
  mount(): void;
  update(options: PixiAdapterUpdateOptions): void;
  step(timestamp: number): void;
  destroy(): void;
}

export function mountPixiCharacter(options: PixiAdapterOptions): PixiCharacterAdapter {
  let bank = options.bank;
  let currentOnFrame = options.onFrame;
  let destroyed = false;
  const forwardingBank: CompiledCharacterBank = {
    get contentHash() {
      return bank.contentHash;
    },
    get compileHashes() {
      return bank.compileHashes;
    },
    getFrame(actionId, frameIndex, variant) {
      return bank.getFrame(actionId, frameIndex, variant);
    },
    getTimeline(actionId, variant) {
      return bank.getTimeline(actionId, variant);
    },
  };
  const controller = new CharacterController({
    runtime: options.runtime,
    bank: forwardingBank,
    variant: options.variant,
    scheduler: options.scheduler,
    onFrame(sample, frame) {
      if (destroyed) return;
      if (frame) options.surface.upload(frame);
      currentOnFrame?.(sample, frame);
    },
  });

  return {
    get running() {
      return controller.running;
    },
    get pendingFrames() {
      return controller.pendingFrames;
    },
    mount() {
      if (destroyed) throw new Error('pixi adapter is destroyed');
      controller.start();
    },
    update(updateOptions) {
      if (destroyed) throw new Error('pixi adapter is destroyed');
      if (updateOptions.bank !== undefined) bank = updateOptions.bank;
      if (updateOptions.variant !== undefined) controller.setVariant(updateOptions.variant);
      if (updateOptions.onFrame !== undefined) currentOnFrame = updateOptions.onFrame ?? undefined;
    },
    step(timestamp) {
      if (destroyed) return;
      controller.frame(timestamp);
    },
    destroy() {
      if (destroyed) return;
      controller.stop();
      destroyed = true;
      options.surface.destroy();
    },
  };
}
