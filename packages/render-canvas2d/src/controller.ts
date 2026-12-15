import type { BankVariant, CompiledCharacterBank, PixelFrame } from '@pxs-gen/pixel';
import type { Runtime, RuntimeSample } from '@pxs-gen/runtime';

export interface FrameScheduler {
  requestAnimationFrame(callback: (timestamp: number) => number): number;
  cancelAnimationFrame(handle: number): void;
}

export interface ControllerOptions {
  runtime: Runtime;
  bank: CompiledCharacterBank;
  variant?: BankVariant;
  scheduler?: FrameScheduler;
  onFrame?: (sample: RuntimeSample | null, frame: PixelFrame | null) => void;
}

interface GlobalFrameHooks {
  requestAnimationFrame(callback: (timestamp: number) => number): number;
  cancelAnimationFrame(handle: number): void;
}

export class CharacterController {
  private readonly runtime: Runtime;
  private readonly bank: CompiledCharacterBank;
  private readonly scheduler: FrameScheduler | undefined;
  private readonly onFrame: ControllerOptions['onFrame'];
  private variant: BankVariant | undefined;
  private resolvedVariant: BankVariant | undefined;
  private variantDirty = true;
  private lastRuntimeFacing: string | null | undefined;
  private handle: number | null = null;
  private isRunning = false;
  private lastTimestamp: number | null = null;

  constructor(options: ControllerOptions) {
    this.runtime = options.runtime;
    this.bank = options.bank;
    this.variant = options.variant;
    this.scheduler = options.scheduler;
    this.onFrame = options.onFrame;
  }

  get running(): boolean {
    return this.isRunning;
  }

  get pendingFrames(): number {
    return this.handle === null ? 0 : 1;
  }

  setVariant(variant: BankVariant): void {
    this.variant = variant;
    this.variantDirty = true;
  }

  start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTimestamp = null;
    try {
      this.schedule();
    } catch (error) {
      this.isRunning = false;
      this.handle = null;
      this.lastTimestamp = null;
      throw error;
    }
  }

  stop(): void {
    this.isRunning = false;
    this.lastTimestamp = null;
    this.cancelScheduled();
  }

  frame(timestamp: number): void {
    this.cancelScheduled();
    this.runFrame(timestamp);
  }

  private cancelScheduled(): void {
    const handle = this.handle;
    if (handle === null) return;
    this.handle = null;
    if (this.scheduler) {
      this.scheduler.cancelAnimationFrame(handle);
      return;
    }
    const cancel = (globalThis as unknown as Partial<GlobalFrameHooks>).cancelAnimationFrame;
    if (typeof cancel === 'function') cancel.call(globalThis, handle);
  }

  private runFrame(timestamp: number): void {
    try {
      const previous = this.lastTimestamp;
      this.lastTimestamp = timestamp;
      this.runtime.advance(previous === null ? 0 : timestamp - previous);
      const sample = this.runtime.sample();
      // Keep bank compilation aligned with the facing runtime sampled the clip with.
      const runtimeFacing = this.runtime.facing;
      if (this.variantDirty || runtimeFacing !== this.lastRuntimeFacing) {
        this.lastRuntimeFacing = runtimeFacing;
        this.variantDirty = false;
        if (runtimeFacing !== null) {
          this.resolvedVariant =
            this.variant?.facing === runtimeFacing
              ? this.variant
              : { ...this.variant, facing: runtimeFacing };
        } else if (this.variant) {
          const { facing: _ignored, ...rest } = this.variant;
          this.resolvedVariant = rest;
        } else {
          this.resolvedVariant = undefined;
        }
      }
      const variant = this.resolvedVariant;
      const frame = sample ? this.bank.getFrame(sample.actionId, sample.clip.frameIndex, variant) : null;
      this.onFrame?.(sample, frame);
    } catch (error) {
      this.isRunning = false;
      this.lastTimestamp = null;
      throw error;
    }
    if (this.isRunning) {
      try {
        this.schedule();
      } catch (error) {
        this.isRunning = false;
        this.handle = null;
        this.lastTimestamp = null;
        throw error;
      }
    }
  }

  private schedule(): void {
    if (this.handle !== null) return;
    let handle = 0;
    const callback = (timestamp: number): number => {
      if (this.handle !== handle) return 0;
      this.handle = null;
      this.runFrame(timestamp);
      return 0;
    };
    if (this.scheduler) {
      handle = this.scheduler.requestAnimationFrame(callback);
      this.handle = handle;
      return;
    }
    // Default scheduler is resolved per request so module evaluation and construction stay DOM-free.
    const request = (globalThis as unknown as Partial<GlobalFrameHooks>).requestAnimationFrame;
    if (typeof request !== 'function') {
      throw new Error('requestAnimationFrame is unavailable');
    }
    handle = request.call(globalThis, callback);
    this.handle = handle;
  }
}
