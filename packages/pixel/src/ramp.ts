/**
 * Deterministic 2D ramps for the 2.0 compositor.
 *
 * `resolveRamp` derives the outline/deep/dark tiers from a base colour plus
 * the palette ink. The derivation keeps the legacy six-tier ramp math so
 * accepted 2.0 output bytes stay identical: `deep` is a per-channel multiply
 * of `dark` toward `ink`, `outline` mixes `deep` with `ink`, and `highlight`
 * lifts `light` toward the legacy highlight target.
 */

import type { RGBA } from '@pxs-gen/protocol';

export interface ResolvedRamp {
  outline: RGBA;
  dark: RGBA;
  mid: RGBA;
  light: RGBA;
  highlight: RGBA;
  deep: RGBA;
}

interface AuthoredRamp {
  dark: RGBA;
  mid: RGBA;
  light: RGBA;
  outline?: RGBA;
  deep?: RGBA;
  highlight?: RGBA;
}

/** Legacy highlight target per channel. */
const HIGHLIGHT_TARGET: RGBA = [255, 250, 222, 255];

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

/** Straight per-channel mix; alpha is preserved from `from`. */
function mix(from: RGBA, to: RGBA, ratio: number): RGBA {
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

export function resolveRamp(base: RGBA, authored: AuthoredRamp | undefined, ink: RGBA): ResolvedRamp {
  const dark = authored?.dark ?? mix(base, ink, FALLBACK_DARK);
  const mid = authored?.mid ?? base;
  const light = authored?.light ?? mix(base, HIGHLIGHT_TARGET, FALLBACK_LIGHT);
  const deep = authored?.deep ?? deepTone(dark, ink);
  const outline = authored?.outline ?? mix(deep, ink, OUTLINE_INK);
  const highlight = authored?.highlight ?? mixChannels(light, HIGHLIGHT_TARGET, HIGHLIGHT_LIFT);
  return { dark, mid, light, outline, deep, highlight };
}
