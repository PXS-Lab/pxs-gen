import type { V2Frame } from '@pxs-gen/pixel';

export interface PixelDrawingContext {
  createImageData(width: number, height: number): { data: Uint8ClampedArray };
  putImageData(imageData: unknown, x: number, y: number): void;
  clearRect(x: number, y: number, width: number, height: number): void;
}

export function drawFrame(
  ctx: PixelDrawingContext,
  frame: V2Frame,
  options: { x?: number; y?: number } = {},
): void {
  const image = ctx.createImageData(frame.width, frame.height);
  image.data.set(frame.rgba);
  ctx.putImageData(image, options.x ?? 0, options.y ?? 0);
}

const SIZE = 64;
const PIXEL_BYTES = SIZE * SIZE * 4;

export function drawFrameComposite(
  ctx: PixelDrawingContext,
  frames: { baseFrame: V2Frame; currentFrame: V2Frame },
): void {
  const base = frames.baseFrame.rgba;
  const current = frames.currentFrame.rgba;
  ctx.clearRect(0, 0, SIZE, SIZE);
  const image = ctx.createImageData(SIZE, SIZE);
  const out = image.data;
  for (let offset = 0; offset < PIXEL_BYTES; offset += 4) {
    const baseAlpha = Math.round(base[offset + 3]! * 0.5);
    const currentAlpha = current[offset + 3]!;
    const currentWeight = currentAlpha * 255;
    const baseWeight = baseAlpha * (255 - currentAlpha);
    const totalWeight = currentWeight + baseWeight;
    if (totalWeight === 0) {
      out[offset] = 0;
      out[offset + 1] = 0;
      out[offset + 2] = 0;
      out[offset + 3] = 0;
      continue;
    }
    const inverseTotal = 1 / totalWeight;
    out[offset] = Math.round(
      (current[offset]! * currentWeight + base[offset]! * baseWeight) * inverseTotal,
    );
    out[offset + 1] = Math.round(
      (current[offset + 1]! * currentWeight + base[offset + 1]! * baseWeight) * inverseTotal,
    );
    out[offset + 2] = Math.round(
      (current[offset + 2]! * currentWeight + base[offset + 2]! * baseWeight) * inverseTotal,
    );
    out[offset + 3] = Math.round(totalWeight / 255);
  }
  ctx.putImageData(image, 0, 0);
}
