import { createRigPlayer } from '@pxs-gen/runtime';
import type {
  RigCharacterBundle,
  RigPlayer,
  RigRenderState,
  RgbaSprite,
  VfxBank,
} from '@pxs-gen/runtime';
export interface PixelDrawingContext {
  createImageData(width: number, height: number): { data: Uint8ClampedArray };
  putImageData(imageData: unknown, x: number, y: number): void;
  clearRect(x: number, y: number, width: number, height: number): void;
}

export interface FrameScheduler {
  requestAnimationFrame(callback: (timestamp: number) => number): number;
  cancelAnimationFrame(handle: number): void;
}

export interface RigFrameOptions {
  x?: number;
  y?: number;
  flip?: boolean;
}

export function drawRigFrame(
  ctx: PixelDrawingContext,
  frame: RgbaSprite,
  options: RigFrameOptions = {},
): void {
  const image = ctx.createImageData(frame.width, frame.height);
  if (!options.flip) {
    image.data.set(frame.rgba);
  } else {
    const { width, height, rgba } = frame;
    const out = image.data;
    for (let y = 0; y < height; y += 1) {
      const row = y * width * 4;
      for (let x = 0; x < width; x += 1) {
        const src = row + x * 4;
        const dst = row + (width - 1 - x) * 4;
        out[dst] = rgba[src]!;
        out[dst + 1] = rgba[src + 1]!;
        out[dst + 2] = rgba[src + 2]!;
        out[dst + 3] = rgba[src + 3]!;
      }
    }
  }
  ctx.putImageData(image, options.x ?? 0, options.y ?? 0);
}

export interface RigControllerOptions {
  bundle: RigCharacterBundle;
  scheduler?: FrameScheduler;
  onFrame?: (frame: RgbaSprite, state: RigRenderState) => void;
  speed?: number;
  paused?: boolean;
  vfxBank?: VfxBank;
  showVfx?: boolean;
}

interface GlobalFrameHooks {
  requestAnimationFrame(callback: (timestamp: number) => number): number;
  cancelAnimationFrame(handle: number): void;
}

export class RigController {
  readonly player: RigPlayer;
  private readonly scheduler: FrameScheduler | undefined;
  private readonly onFrame: RigControllerOptions['onFrame'];
  private handle: number | null = null;
  private isRunning = false;
  private isPaused = false;
  private lastTimestamp: number | null = null;

  constructor(options: RigControllerOptions) {
    this.player = createRigPlayer(options.bundle);
    this.scheduler = options.scheduler;
    this.onFrame = options.onFrame;
    this.isPaused = options.paused ?? false;
    if (options.speed !== undefined) this.player.setSpeed(options.speed);
    if (options.vfxBank !== undefined) this.player.setVfxBank(options.vfxBank);
    if (options.showVfx !== undefined) this.player.setShowVfx(options.showVfx);
  }

  get running(): boolean {
    return this.isRunning;
  }

  get paused(): boolean {
    return this.isPaused;
  }

  setPaused(paused: boolean): void {
    if (this.isPaused === paused) return;
    this.isPaused = paused;
    this.lastTimestamp = null;
    if (paused) {
      this.cancelScheduled();
      return;
    }
    if (!this.isRunning) return;
    try {
      this.schedule();
    } catch (error) {
      this.isRunning = false;
      this.handle = null;
      this.lastTimestamp = null;
      throw error;
    }
  }

  start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTimestamp = null;
    if (this.isPaused) return;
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
    if (this.isPaused) return;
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
      const state = this.player.step(previous === null ? 0 : timestamp - previous);
      const frame = this.player.renderFrame();
      this.onFrame?.(frame, state);
    } catch (error) {
      this.isRunning = false;
      this.lastTimestamp = null;
      throw error;
    }
    if (this.isRunning && !this.isPaused) {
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
    if (this.handle !== null || this.isPaused) return;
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

export interface CanvasLike {
  width: number;
  height: number;
  style: { width: string; height: string; imageRendering: string };
  getContext(contextId: '2d'): PixelDrawingContext | null;
}

export interface MountRigOptions {
  scale?: number;
  flip?: boolean;
  paused?: boolean;
  scheduler?: FrameScheduler;
  onFrame?: (frame: RgbaSprite, state: RigRenderState) => void;
}

export interface MountedRig {
  player: RigPlayer;
  controller: RigController;
  setScale(scale: number): void;
  setFlip(flip: boolean): void;
  destroy(): void;
}

export function mountRig(
  canvas: CanvasLike,
  bundle: RigCharacterBundle,
  options: MountRigOptions = {},
): MountedRig {
  const context = canvas.getContext('2d');
  if (canvas.width !== bundle.cell) canvas.width = bundle.cell;
  if (canvas.height !== bundle.cell) canvas.height = bundle.cell;
  canvas.style.imageRendering = 'pixelated';
  let scale = options.scale ?? 1;
  let flip = options.flip ?? false;
  const applyScale = (): void => {
    canvas.style.width = `${canvas.width * scale}px`;
    canvas.style.height = `${canvas.height * scale}px`;
  };
  const paint = (frame: RgbaSprite): void => {
    if (!context) return;
    drawRigFrame(context, frame, { flip });
  };
  applyScale();
  const controller = new RigController({
    bundle,
    scheduler: options.scheduler,
    paused: options.paused,
    onFrame: (frame, state) => {
      paint(frame);
      options.onFrame?.(frame, state);
    },
  });
  if (controller.paused) {
    paint(controller.player.renderFrame());
  } else {
    controller.start();
  }
  return {
    player: controller.player,
    controller,
    setScale(scaleValue: number): void {
      scale = scaleValue;
      applyScale();
    },
    setFlip(flipValue: boolean): void {
      flip = flipValue;
      if (controller.paused) paint(controller.player.renderFrame());
    },
    destroy(): void {
      controller.stop();
    },
  };
}
