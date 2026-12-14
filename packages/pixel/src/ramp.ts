/**
 * Deterministic 2D ramps.
 *
 * A slot ramp has three authored tones (`dark`, `mid`, `light`) and three derived
 * ones. The derivation is the legacy six-tier ramp: `deep` is a per-channel
 * multiply of `dark` toward `ink`, `outline` mixes `deep` with `ink`, and
 * `highlight` lifts `light` toward the legacy highlight target. A bundle that
 * authors only `baseColor` still compiles, so the three authored tones are
 * derived from it.
 */

import type { CharacterBundle, ColorRamp, PartAsset, RGBA } from '@pxs-gen/protocol';

export interface ResolvedRamp {
  outline: RGBA;
  dark: RGBA;
  mid: RGBA;
  light: RGBA;
  highlight: RGBA;
  deep: RGBA;
}

/** Legacy highlight target per channel. */
const HIGHLIGHT_TARGET: RGBA = [255, 250, 222, 255];
export const DEFAULT_INK: RGBA = [0, 0, 0, 255];

/** `deep` per-channel weights: dark contribution, then ink contribution. */
const DEEP_DARK = [0.72, 0.68, 0.74] as const;
const DEEP_INK = [0.2, 0.22, 0.24] as const;
const OUTLINE_INK = 0.56;
/** `highlight` per-channel lift toward the highlight target. */
const HIGHLIGHT_LIFT = [0.42, 0.36, 0.24] as const;

/** Fallback tones for a base color with no authored ramp. */
const FALLBACK_DARK = 0.4;
const FALLBACK_LIGHT = 0.3;

const quantize = (value: number): number => Math.max(0, Math.min(255, Math.round(value)));

/** Straight per-channel mix; alpha is preserved from `from`, as in legacy `mixRgba`. */
export function mix(from: RGBA, to: RGBA, ratio: number): RGBA {
  return [
    quantize(from[0] + (to[0] - from[0]) * ratio),
    quantize(from[1] + (to[1] - from[1]) * ratio),
    quantize(from[2] + (to[2] - from[2]) * ratio),
    from[3],
  ];
}

function mixChannels(from: RGBA, to: RGBA, ratios: readonly [number, number, number]): RGBA {
  return [
    quantize(from[0] + (to[0] - from[0]) * ratios[0]),
    quantize(from[1] + (to[1] - from[1]) * ratios[1]),
    quantize(from[2] + (to[2] - from[2]) * ratios[2]),
    from[3],
  ];
}

function deepTone(dark: RGBA, ink: RGBA): RGBA {
  return [
    quantize(dark[0] * DEEP_DARK[0] + ink[0] * DEEP_INK[0]),
    quantize(dark[1] * DEEP_DARK[1] + ink[1] * DEEP_INK[1]),
    quantize(dark[2] * DEEP_DARK[2] + ink[2] * DEEP_INK[2]),
    dark[3],
  ];
}

export function resolveRamp(base: RGBA, authored: ColorRamp | undefined, ink: RGBA): ResolvedRamp {
  const dark = authored?.dark ?? mix(base, ink, FALLBACK_DARK);
  const mid = authored?.mid ?? base;
  const light = authored?.light ?? mix(base, HIGHLIGHT_TARGET, FALLBACK_LIGHT);
  const deep = authored?.deep ?? deepTone(dark, ink);
  const outline = authored?.outline ?? mix(deep, ink, OUTLINE_INK);
  const highlight = authored?.highlight ?? mixChannels(light, HIGHLIGHT_TARGET, HIGHLIGHT_LIFT);
  return { dark, mid, light, outline, deep, highlight };
}

/** Shade levels follow the legacy ramp order; an absent shade reads as `mid`. */
export function shadeColor(ramp: ResolvedRamp, shade: number | undefined): RGBA {
  switch (shade) {
    case 0:
      return ramp.outline;
    case 1:
      return ramp.dark;
    case 3:
      return ramp.light;
    case 4:
      return ramp.highlight;
    case 5:
      return ramp.deep;
    default:
      return ramp.mid;
  }
}

/**
 * Effective ramp for one part's material slot. A part-level
 * `slotColorOverrides` baseColor wins over the palette slot and bypasses the
 * global authored `slotRamps`; otherwise authored ramps apply, else the ramp
 * derives from the palette slot's `baseColor`.
 */
export function rampFor(palette: CharacterBundle['palette'], part: PartAsset, slot: string): ResolvedRamp {
  const shading = palette.extensions?.['pxs.shading2d'] as
    | { ink?: RGBA; slotRamps?: Record<string, ColorRamp> }
    | undefined;
  const ink = shading?.ink ?? DEFAULT_INK;
  const overrideBase = part.slotColorOverrides?.[slot]?.baseColor;
  if (overrideBase) return resolveRamp(overrideBase, undefined, ink);
  const authored = shading?.slotRamps?.[slot];
  const base = palette.slots[slot]?.baseColor ?? [255, 255, 255, 255];
  return resolveRamp(base, authored, ink);
}
