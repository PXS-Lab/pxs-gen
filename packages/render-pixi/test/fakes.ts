import type { PixelFrame } from '@pxs-gen/pixel';
import type { FrameScheduler } from '@pxs-gen/render-canvas2d';

import type { PixiTextureSurface } from '../src/adapter.ts';

export class RecordingScheduler implements FrameScheduler {
  private nextHandle = 1;
  private readonly callbacks = new Map<number, (timestamp: number) => number>();
  readonly requests: Array<{ handle: number; callback: (timestamp: number) => number }> = [];
  readonly cancelled: number[] = [];

  requestAnimationFrame(callback: (timestamp: number) => number): number {
    const handle = this.nextHandle;
    this.nextHandle += 1;
    this.callbacks.set(handle, callback);
    this.requests.push({ handle, callback });
    return handle;
  }

  cancelAnimationFrame(handle: number): void {
    this.cancelled.push(handle);
    this.callbacks.delete(handle);
  }

  get pending(): number {
    return this.callbacks.size;
  }

  runNext(timestamp: number): boolean {
    for (const request of this.requests) {
      if (!this.callbacks.has(request.handle)) continue;
      this.callbacks.delete(request.handle);
      request.callback(timestamp);
      return true;
    }
    return false;
  }
}

export class RecordingSurface implements PixiTextureSurface {
  readonly uploads: PixelFrame[] = [];
  destroyCalls = 0;
  uploadError: Error | null = null;

  upload(frame: PixelFrame): void {
    this.uploads.push(frame);
    if (this.uploadError) throw this.uploadError;
  }

  destroy(): void {
    this.destroyCalls += 1;
  }
}
