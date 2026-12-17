/** Derived per-layer pose matrix from the shipped action library. */

import { ACTION_LIBRARY } from './actions.ts';
import { LAYER_GROUPS, POSE_VARIANTS, PRESET_ACTION_IDS, deepFreeze } from './constants.ts';
import type { LayerGroup, PoseVariant } from './types.ts';

function deriveRequiredLayerPoses(): Readonly<Record<LayerGroup, readonly PoseVariant[]>> {
  const required = {} as Record<LayerGroup, PoseVariant[]>;
  for (const layer of LAYER_GROUPS) {
    const seen = new Set<PoseVariant>();
    for (const id of PRESET_ACTION_IDS) {
      for (const frame of ACTION_LIBRARY[id].frames) {
        const transform = frame.layers[layer];
        if (!transform || transform.hidden === true) continue;
        if (transform.variant && transform.variant !== 'default') seen.add(transform.variant);
      }
    }
    required[layer] = POSE_VARIANTS.filter((pose) => pose !== 'default' && seen.has(pose));
  }
  return required;
}

export const REQUIRED_LAYER_POSES: Readonly<Record<LayerGroup, readonly PoseVariant[]>> =
  deepFreeze(deriveRequiredLayerPoses());
