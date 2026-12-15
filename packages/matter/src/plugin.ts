import { canonicalHash } from '@pxs-gen/protocol';
import type { CharacterBundle } from '@pxs-gen/protocol';
import type { PluginRegistry, RuntimePlugin, RuntimeSnapshot } from '@pxs-gen/runtime';

import { MATTER_NAMESPACE } from './schema.ts';
import type { MatterSubstanceDef } from './schema.ts';

export const MATTER_PLUGIN_ID = 'pxs.matter';

export interface MatterPartState {
  readonly partId: string;
  readonly slot: string;
  /** `definition.ref` for inline definitions; the selected key for `bySlot`/`default` strings. */
  readonly substance: string | null;
  /** `null` when the referenced `materials` entry is absent or not an object. */
  readonly definition: MatterSubstanceDef | null;
  readonly source: 'bySlot' | 'default';
}

export interface MatterTickState {
  readonly tick: number;
  readonly simTimeMs: number;
  readonly actionId: string | null;
  /** Only equipped parts that resolved a substance; sorted by slot name. */
  readonly parts: readonly MatterPartState[];
  /** `canonicalHash({ actionId, parts: [[slot, partId, substance, definition]] })` from `@pxs-gen/protocol`. */
  readonly hash: string;
}

export interface MatterPluginOptions {
  /** Static part definitions; effective equipment always comes from the runtime snapshot. */
  bundle: CharacterBundle;
  onState?: (state: MatterTickState) => void;
}

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function resolveMatterState(bundle: CharacterBundle, snapshot: RuntimeSnapshot): MatterTickState {
  const parts: MatterPartState[] = [];
  const entries = Object.entries(snapshot.equipment).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  for (const [slot, partId] of entries) {
    const payload = bundle.parts[partId]?.extensions?.[MATTER_NAMESPACE];
    if (!isObject(payload)) continue;
    const bySlot = isObject(payload.bySlot) ? payload.bySlot : undefined;
    let source: 'bySlot' | 'default';
    let selection: unknown;
    if (bySlot && Object.hasOwn(bySlot, slot)) {
      source = 'bySlot';
      selection = bySlot[slot];
    } else if (Object.hasOwn(payload, 'default')) {
      source = 'default';
      selection = payload.default;
    } else {
      continue;
    }
    if (typeof selection === 'string') {
      const materials = isObject(payload.materials) ? payload.materials : undefined;
      const material = materials && Object.hasOwn(materials, selection) ? materials[selection] : undefined;
      parts.push({
        partId,
        slot,
        substance: selection,
        definition: isObject(material) ? (material as MatterSubstanceDef) : null,
        source,
      });
    } else if (isObject(selection)) {
      const definition = selection as MatterSubstanceDef;
      parts.push({
        partId,
        slot,
        substance: typeof definition.ref === 'string' ? definition.ref : null,
        definition,
        source,
      });
    }
  }
  const actionId = snapshot.action?.actionId ?? null;
  const hash = canonicalHash({
    actionId,
    parts: parts.map((part) => [part.slot, part.partId, part.substance, part.definition]),
  });
  return {
    tick: snapshot.tick,
    simTimeMs: snapshot.simTimeMs,
    actionId,
    parts,
    hash,
  };
}

export function createMatterPlugin(options: MatterPluginOptions): RuntimePlugin {
  return {
    id: MATTER_PLUGIN_ID,
    onTick(context) {
      const state = resolveMatterState(options.bundle, context.snapshot());
      options.onState?.(state);
    },
  };
}

export function registerMatterPlugin(registry: PluginRegistry, options: MatterPluginOptions): void {
  registry.register(createMatterPlugin(options));
}
