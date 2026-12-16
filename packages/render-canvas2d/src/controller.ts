import type { V2Character } from '@pxs-gen/pixel';
import { createV2Playback } from '@pxs-gen/runtime';
import type { V2PlaybackSample, V2Runtime } from '@pxs-gen/runtime';
import type { V2Frame } from '@pxs-gen/pixel';

export interface FrameScheduler {
  requestAnimationFrame(callback: (timestamp: number) => number): number;
  cancelAnimationFrame(handle: number): void;
}

export interface ControllerOptions {
  character: V2Character;
  scheduler?: FrameScheduler;
  onFrame?: (sample: V2PlaybackSample, frame: V2Frame | null) => void;
  speed?: 0.25 | 0.5 | 1 | 2;
}

interface GlobalFrameHooks {
  requestAnimationFrame(callback: (timestamp: number) => number): number;
  cancelAnimationFrame(handle: number): void;
}

export class CharacterController {
  private readonly character: V2Character;
  private readonly playback: V2Runtime;
  private readonly scheduler: FrameScheduler | undefined;
  private readonly onFrame: ControllerOptions['onFrame'];
  private handle: number | null = null;
  private isRunning = false;
  private lastTimestamp: number | null = null;

  constructor(options: ControllerOptions) {
    this.character = options.character;
    this.playback = createV2Playback(options.character);
    this.scheduler = options.scheduler;
    this.onFrame = options.onFrame;
    if (options.speed !== undefined) this.playback.setSpeed(options.speed);
    const initial = this.playback.actionIds.includes('idle')
      ? 'idle'
      : this.playback.actionIds[0];
    if (initial !== undefined) this.playback.play(initial);
  }

  get running(): boolean {
    return this.isRunning;
  }

  get pendingFrames(): number {
    return this.handle === null ? 0 : 1;
  }

  setAction(actionId: string): void {
    this.playback.play(actionId);
  }

  setSpeed(speed: 0.25 | 0.5 | 1 | 2): void {
    this.playback.setSpeed(speed);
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
      const sample = this.playback.step(previous === null ? 0 : timestamp - previous);
      const frame = this.character.frames[sample.actionId]?.frames[sample.frameIndex] ?? null;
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
