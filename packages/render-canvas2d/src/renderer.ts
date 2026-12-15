import type { PixelFrame } from '@pxs-gen/pixel';

export interface PixelDrawingContext {
  createImageData(width: number, height: number): { data: Uint8ClampedArray };
  putImageData(imageData: unknown, x: number, y: number): void;
  clearRect(x: number, y: number, width: number, height: number): void;
}

export function drawFrame(
  ctx: PixelDrawingContext,
  frame: PixelFrame,
  options: { x?: number; y?: number } = {},
): void {
  const image = ctx.createImageData(frame.width, frame.height);
  image.data.set(frame.rgba);
  ctx.putImageData(image, options.x ?? 0, options.y ?? 0);
}
