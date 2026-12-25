/**
 * Signature stage materials (darkroom / paper / alpha), theme defaults, session pinning,
 * and pixel shoe-sole ground baseline geometry.
 */

import { buildFramePlan, computeViewport } from './player.ts';
import type { RigBundle } from './player.ts';
import type { ThemeName } from './tokens.ts';

export const STAGE_MATERIALS = ['darkroom', 'paper', 'alpha'] as const;
export type StageMaterial = (typeof STAGE_MATERIALS)[number];

export const STAGE_LABEL_KEYS: Record<StageMaterial, string> = {
  darkroom: 'bdDarkroom',
  paper: 'bdPaper',
  alpha: 'bdAlpha',
};

export const STAGE_SHORTCUT_KEY = 'B';

export function isStageMaterial(value: unknown): value is StageMaterial {
  return value === 'darkroom' || value === 'paper' || value === 'alpha';
}

export function defaultStageMaterial(theme: ThemeName | string | null | undefined): StageMaterial {
  return theme === 'light' ? 'paper' : 'darkroom';
}

export function nextStageMaterial(current: StageMaterial): StageMaterial {
  const index = STAGE_MATERIALS.indexOf(current);
  return STAGE_MATERIALS[(index + 1) % STAGE_MATERIALS.length]!;
}

export interface StageBaseline {
  footPct: number;
  footY: number;
  maxPixelY: number;
  viewportH: number;
}

export interface StageModel {
  readonly material: StageMaterial;
  readonly theme: string;
  readonly pinned: boolean;
  setTheme(theme: string): StageMaterial;
  setMaterial(material: StageMaterial): StageMaterial;
  cycle(): StageMaterial;
}

/**
 * Session stage state: theme picks default (dark -> darkroom, light -> paper) until the
 * user switches manually; after a manual switch the choice is pinned across theme changes.
 */
export function createStageModel(options: { theme?: string; material?: StageMaterial } = {}): StageModel {
  let theme = options.theme || 'dark';
  let material = options.material || defaultStageMaterial(theme);
  let pinned = options.material !== undefined;
  return {
    get material() {
      return material;
    },
    get theme() {
      return theme;
    },
    get pinned() {
      return pinned;
    },
    setTheme(nextTheme) {
      theme = nextTheme;
      if (!pinned) material = defaultStageMaterial(theme);
      return material;
    },
    setMaterial(nextMaterial) {
      if (isStageMaterial(nextMaterial)) {
        material = nextMaterial;
        pinned = true;
      }
      return material;
    },
    cycle() {
      return this.setMaterial(nextStageMaterial(material));
    },
  };
}

export function computeShoeSoleBaseline(
  rig: RigBundle,
  options: { actionName?: string | null; directionName?: string | null; outfitName?: string | null; lutName?: string | null } = {},
): StageBaseline {
  const vp = computeViewport(rig);
  try {
    const plan = buildFramePlan(rig, {
      actionName: options.actionName ?? undefined,
      directionName: options.directionName ?? undefined,
      outfitName: options.outfitName ?? undefined,
      lutName: options.lutName ?? undefined,
    });
    const frame = plan.frames[0];
    let maxY = -1;
    if (frame) {
      const bodyLayers = frame.layers.filter((layer) => layer.kind === 'outfit' || layer.kind === 'base');
      const scan = bodyLayers.length > 0 ? bodyLayers : frame.layers;
      for (const layer of scan) {
        const offY = typeof layer.y === 'number' ? layer.y : 0;
        for (let y = 0; y < layer.height; y++) {
          for (let x = 0; x < layer.width; x++) {
            const idx = layer.indices[y * layer.width + x]!;
            if (idx === layer.transparentIndex || idx >= layer.palette.length) continue;
            const py = y + offY;
            if (py > maxY) maxY = py;
          }
        }
      }
    }
    if (maxY >= 0 && vp.viewportH > 0) {
      const footY = vp.offsetY + maxY + 1;
      return { footPct: Math.max(40, Math.min(98, (footY / vp.viewportH) * 100)), footY, maxPixelY: maxY, viewportH: vp.viewportH };
    }
  } catch {
    // Fall through to default baseline when the frame cannot be planned.
  }
  return { footPct: 88, footY: Math.round(vp.viewportH * 0.88), maxPixelY: -1, viewportH: vp.viewportH };
}

export interface StageElementLike {
  dataset?: Record<string, string>;
  setAttribute?: (name: string, value: string) => void;
  classList?: { add?: (name: string) => void };
  style?: { setProperty?: (name: string, value: string) => void };
}

export function applyStageToElement(element: StageElementLike | null | undefined, material: StageMaterial, baseline?: StageBaseline): void {
  if (!element || !isStageMaterial(material)) return;
  if (element.dataset) element.dataset.backdrop = material;
  if (typeof element.setAttribute === 'function') element.setAttribute('data-backdrop', material);
  if (element.classList && typeof element.classList.add === 'function') element.classList.add('pxs-stage');
  if (baseline && element.style && typeof element.style.setProperty === 'function') {
    element.style.setProperty('--pxs-ground-top', `${baseline.footPct.toFixed(2)}%`);
  }
}
