/**
 * Deterministic 2D ramps for the 2.0 compositor.
 *
 * A 3-tuple is `[dark, mid, light]`; the deep, outline and highlight tiers are
 * derived with the legacy integer-quantized mixes. A 6-tuple is
 * `[outline, deep, dark, mid, light, highlight]` and is taken verbatim.
 */

import type { ColorRamp, RGBA } from '@pxs-gen/protocol';

export interface ResolvedRamp {
  outline: RGBA;
  deep: RGBA;
  dark: RGBA;
  mid: RGBA;
  light: RGBA;
  highlight: RGBA;
}

/** Legacy highlight target per channel. */
const HIGHLIGHT_TARGET: RGBA = [255, 250, 222, 255];

/** `deep` per-channel weights: dark contribution, then ink contribution. */
const DEEP_DARK = [0.72, 0.68, 0.74] as const;
const DEEP_INK = [0.2, 0.22, 0.24] as const;
const OUTLINE_INK = 0.56;
/** `highlight` per-channel lift toward the highlight target. */
const HIGHLIGHT_LIFT = [0.42, 0.36, 0.24] as const;

const quantize = (value: number): number => Math.max(0, Math.min(255, Math.round(value)));

function hexToRgba(hex: string): RGBA {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
    255,
  ];
}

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

export function resolveColorRamp(ramp: ColorRamp, ink: RGBA): ResolvedRamp {
  if (ramp.length === 6) {
    const [outline, deep, dark, mid, light, highlight] = ramp.map(hexToRgba) as [
      RGBA, RGBA, RGBA, RGBA, RGBA, RGBA,
    ];
    return { outline, deep, dark, mid, light, highlight };
  }
  const dark = hexToRgba(ramp[0]);
  const mid = hexToRgba(ramp[1]);
  const light = hexToRgba(ramp[2]);
  const deep = deepTone(dark, ink);
  const outline = mix(deep, ink, OUTLINE_INK);
  const highlight = mixChannels(light, HIGHLIGHT_TARGET, HIGHLIGHT_LIFT);
  return { outline, deep, dark, mid, light, highlight };
}
