export interface PreviewOptions {
  mode?: 'single';
  actionId?: string;
  frameIndex?: number;
  scale?: number;
  facing?: 'e' | 'w';
  hideEquipment?: boolean;
}

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface SpatialManifest {
  schema: 'pxs-gen/spatial-manifest/2.0';
  revision: number;
  mode: 'single';
  scale: number;
  width: number;
  height: number;
  canvas: 64;
  groundY: 50;
  actionId: string;
  frameIndex: number;
  elapsedMs: number | null;
  facing: 'e' | 'w';
  mirrored: boolean;
  occupiedBBoxPx: Rect | null;
}

export interface PreviewResult {
  png: Uint8Array;
  width: number;
  height: number;
  manifest: SpatialManifest;
}

export function occupiedRect(width: number, height: number, rgba: Uint8Array | Uint8ClampedArray): Rect | null {
  let x0 = width;
  let y0 = height;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (rgba[(y * width + x) * 4 + 3] === 0) continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x + 1);
      y1 = Math.max(y1, y + 1);
    }
  }
  return x1 > x0 && y1 > y0 ? { x0, y0, x1, y1 } : null;
}

export function buildManifest(options: {
  revision: number;
  scale: number;
  width: number;
  height: number;
  actionId: string;
  frameIndex: number;
  facing: 'e' | 'w';
  frameRgba: Uint8Array | Uint8ClampedArray;
  elapsedMs?: number;
}): SpatialManifest {
  const occupied = occupiedRect(64, 64, options.frameRgba);
  return {
    schema: 'pxs-gen/spatial-manifest/2.0',
    revision: options.revision,
    mode: 'single',
    scale: options.scale,
    width: options.width,
    height: options.height,
    canvas: 64,
    groundY: 50,
    actionId: options.actionId,
    frameIndex: options.frameIndex,
    elapsedMs: options.elapsedMs ?? null,
    facing: options.facing,
    mirrored: options.facing === 'w',
    occupiedBBoxPx: occupied === null ? null : {
      x0: occupied.x0 * options.scale,
      y0: occupied.y0 * options.scale,
      x1: occupied.x1 * options.scale,
      y1: occupied.y1 * options.scale,
    },
  };
}
