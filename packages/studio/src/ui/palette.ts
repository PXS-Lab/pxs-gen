/**
 * Live 3-swatch RGB palette extraction from frame 0 under the active LUT.
 * Picks frequent non-transparent, non-outline, perceptually distinct colors.
 */

import { DEFAULT_LUT, buildFramePlan, resolveView, selectPalette } from './player.ts';
import type { Rgb, RigBundle } from './player.ts';

export const PALETTE_KEYS = ['original', 'ember', 'frost', 'forest'] as const;

export const DEFAULT_FALLBACK_SWATCHES: Rgb[] = [[102, 102, 102], [153, 153, 153], [204, 204, 204]];

function luminance(rgb: Rgb): number {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function colorDistance(a: Rgb, b: Rgb): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function rgbToCss(rgb: Rgb): string {
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

export function rgbToHex(rgb: Rgb): string {
  const part = (value: number) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0');
  return `#${part(rgb[0])}${part(rgb[1])}${part(rgb[2])}`;
}

export function availablePaletteKeys(rig: RigBundle | null | undefined): string[] {
  if (!rig) return [...PALETTE_KEYS];
  const view = resolveView(rig, null, null);
  const luts = view?.strip.luts;
  if (luts && typeof luts === 'object') {
    const keys = Object.keys(luts);
    const preferred = PALETTE_KEYS.filter((key) => keys.includes(key));
    const rest = keys.filter((key) => !(preferred as string[]).includes(key));
    const combined = [...preferred, ...rest];
    if (combined.length > 0) return combined;
  }
  return [...PALETTE_KEYS];
}

/**
 * Selects palette indices by pixel frequency from an indexed frame layer:
 * pass 0 excludes outlines (luminance < 28) and near-duplicate colors (distance < 42);
 * pass 1 relaxes constraints if fewer than `limit` colors exist.
 */
export function pickSalientIndices(
  indices: ArrayLike<number>,
  palette: readonly Rgb[],
  transparentIndex: number,
  limit = 3,
): number[] {
  const counts = new Map<number, number>();
  for (let i = 0; i < indices.length; i++) {
    const idx = indices[i]!;
    if (idx === transparentIndex || idx < 0 || idx >= palette.length) continue;
    counts.set(idx, (counts.get(idx) || 0) + 1);
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([idx]) => idx);
  const picked: number[] = [];
  for (const pass of [0, 1]) {
    for (const idx of ranked) {
      if (picked.length >= limit) break;
      if (picked.includes(idx)) continue;
      const rgb = palette[idx];
      if (!rgb || rgb.length < 3) continue;
      if (pass === 0) {
        if (luminance(rgb) < 28) continue;
        if (picked.some((prev) => palette[prev] && colorDistance(palette[prev], rgb) < 42)) continue;
      }
      picked.push(idx);
    }
    if (picked.length >= limit) break;
  }
  return picked;
}

export interface PaletteExtractOptions {
  actionName?: string | null;
  directionName?: string | null;
  outfitName?: string | null;
  lutName?: string | null;
  limit?: number;
}

/**
 * Extracts top-3 salient RGB colors from frame 0 mapped through `lutName`.
 */
export function extractPaletteSwatches(rig: RigBundle, options: PaletteExtractOptions = {}): Rgb[] {
  const limit = Math.max(1, options.limit ?? 3);
  const lutName = options.lutName || DEFAULT_LUT;
  const fallbackFromLut = (): Rgb[] => {
    try {
      const view = resolveView(rig, options.actionName ?? null, options.directionName ?? null);
      const out = options.outfitName && view ? view.outfitSource[options.outfitName] : null;
      const pal = selectPalette(lutName, out, view ? view.strip : null);
      const usable = pal.length >= limit ? pal : [...pal, ...DEFAULT_FALLBACK_SWATCHES];
      return Array.from({ length: limit }, (_, i) => [...(usable[i] || DEFAULT_FALLBACK_SWATCHES[i % 3]!)] as Rgb);
    } catch {
      return Array.from({ length: limit }, (_, i) => [...DEFAULT_FALLBACK_SWATCHES[i % 3]!] as Rgb);
    }
  };

  try {
    const plan = buildFramePlan(rig, {
      actionName: options.actionName ?? undefined,
      directionName: options.directionName ?? undefined,
      outfitName: options.outfitName ?? undefined,
      lutName,
    });
    const frame = plan.frames[0];
    if (!frame || frame.layers.length === 0) return fallbackFromLut();
    const mainLayer = frame.layers.find((layer) => layer.kind === 'outfit')
      || frame.layers.find((layer) => layer.kind === 'base')
      || frame.layers[frame.layers.length - 1]!;
    const topIndices = pickSalientIndices(mainLayer.indices, mainLayer.palette, mainLayer.transparentIndex, limit);
    const picked: Rgb[] = topIndices
      .map((idx) => mainLayer.palette[idx])
      .filter((rgb): rgb is Rgb => Array.isArray(rgb) && rgb.length >= 3)
      .map((rgb) => [rgb[0], rgb[1], rgb[2]]);
    if (picked.length === 0) return fallbackFromLut();
    while (picked.length < limit) picked.push([...picked[picked.length - 1]!] as Rgb);
    return picked.slice(0, limit);
  } catch {
    return fallbackFromLut();
  }
}

export function extractPaletteSwatchCss(rig: RigBundle, options: PaletteExtractOptions = {}): string[] {
  return extractPaletteSwatches(rig, options).map(rgbToCss);
}
