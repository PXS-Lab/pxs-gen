/// <reference lib="dom" />

/**
 * Offscreen 32x32 pixel thumbnail rendering for library lists and rig switchers.
 * Uses nearest-neighbor sampling and bottom-aligns the sprite near the sole baseline.
 */

import {
  DEFAULT_LUT,
  actionNames,
  buildFramePlan,
  documentCanvasFactory,
  renderFramePlan,
} from './player.ts';
import type { CanvasFactory, CanvasLike, RigBundle } from './player.ts';

interface PngDataUrlSource {
  toDataURL(type?: string): string;
}

export interface ThumbnailFit {
  scale: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

export function computeThumbnailFit(frameW: number, frameH: number, size = 32, padding = 2): ThumbnailFit {
  const safeW = Math.max(1, frameW);
  const safeH = Math.max(1, frameH);
  const inner = Math.max(1, size - padding * 2);
  const scale = Math.min(inner / safeW, inner / safeH);
  const dw = Math.max(1, Math.round(safeW * scale));
  const dh = Math.max(1, Math.round(safeH * scale));
  return {
    scale,
    dx: Math.max(0, Math.round((size - dw) / 2)),
    dy: Math.max(0, Math.round(size - padding - dh)),
    dw,
    dh,
  };
}

export interface ThumbnailOptions {
  createCanvas?: CanvasFactory;
  document?: Document;
  size?: number;
  lutName?: string | null;
  outfitName?: string | null;
  actionName?: string | null;
  directionName?: string | null;
}

export function renderRigThumbnailCanvas(rig: RigBundle, options: ThumbnailOptions = {}): CanvasLike | null {
  const size = Math.max(1, Math.round(options.size || 32));
  const factory: CanvasFactory = options.createCanvas || documentCanvasFactory(options.document);
  const names = actionNames(rig);
  if (names.length === 0) return null;
  const actionName = options.actionName && names.includes(options.actionName)
    ? options.actionName
    : (names.includes('idle') ? 'idle' : names[0]!);
  try {
    const plan = buildFramePlan(rig, {
      actionName,
      directionName: options.directionName ?? 'S',
      outfitName: options.outfitName ?? rig.defaultOutfit,
      lutName: options.lutName || DEFAULT_LUT,
    });
    const rendered = renderFramePlan(plan, factory);
    if (rendered.length === 0) return null;
    const target = factory(size, size);
    target.width = size;
    target.height = size;
    const ctx = target.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, size, size);
    const fit = computeThumbnailFit(plan.frameW, plan.frameH, size);
    const sourceImage = rendered[0] as unknown as CanvasImageSource;
    ctx.drawImage(sourceImage, fit.dx, fit.dy, fit.dw, fit.dh);
    return target;
  } catch {
    return null;
  }
}

const thumbUrlCache = new Map<string, string>();

export function renderRigThumbnailDataUrl(rig: RigBundle, options: ThumbnailOptions = {}): string {
  const size = options.size || 32;
  const key = [rig.id || '', size, options.lutName || DEFAULT_LUT, options.outfitName ?? rig.defaultOutfit ?? '', options.actionName || '', options.directionName || 'S'].join('|');
  if (!options.createCanvas && thumbUrlCache.has(key)) return thumbUrlCache.get(key)!;
  const canvas = renderRigThumbnailCanvas(rig, options);
  let url = '';
  if (canvas && 'toDataURL' in canvas && typeof canvas.toDataURL === 'function') {
    try {
      const dataCanvas = canvas as unknown as PngDataUrlSource;
      url = dataCanvas.toDataURL('image/png');
    } catch {
      url = '';
    }
  }
  if (!options.createCanvas && url) thumbUrlCache.set(key, url);
  return url;
}
