/**
 * Deterministic per-part pose resolution and fallback.
 */

import {
  ACTION_LIBRARY as DEFAULT_ACTION_LIBRARY,
} from './actions.ts';
import { HUMANOID_64_BASE } from './base.ts';
import {
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  GENERIC_VFX_IDS,
  LAYER_GROUPS,
  POSE_VARIANTS,
  PRESET_ACTION_IDS,
  deepFreeze,
} from './constants.ts';
import type {
  ActionFrame,
  ActionExtension,
  CharacterSlot,
  Humanoid64Base,
  LayerGroup,
  PartRaster,
  PoseRaster,
  PoseVariant,
  PresetAction,
  PresetActionId,
  V2Bundle,
  V2Part,
} from './types.ts';
import {
  V2ValidationError,
  sortV2Issues,
  validateV2Bundle,
  type V2Issue,
} from './validate.ts';

export interface PoseFallback {
  requested: PoseVariant;
  used: PoseVariant;
  chain: readonly PoseVariant[];
  source: 'exact' | 'part' | 'base' | 'library';
}

export interface ResolvedBundle {
  bundle: V2Bundle;
  base: Humanoid64Base;
  actions: Readonly<Record<string, ResolvedAction>>;
  poseFallbacks: readonly PoseFallback[];
  warnings: readonly V2Issue[];
}

export interface ResolvedAction {
  id: string;
  name: string;
  loop: boolean;
  frames: readonly ResolvedFrame[];
  preset: boolean;
}

export interface ResolvedFrame extends ActionFrame {
  requestedPose: PoseVariant;
  poseFallback: PoseFallback;
}

const POSE_FALLBACK_CHAINS: Readonly<Record<PoseVariant, readonly PoseVariant[]>> = deepFreeze({
  default: ['default'],
  idle_a: ['idle_a', 'idle_b', 'default'],
  idle_b: ['idle_b', 'idle_a', 'default'],
  walk_a: ['walk_a', 'walk_b', 'default'],
  pass_a: ['pass_a', 'walk_a', 'default'],
  walk_b: ['walk_b', 'walk_a', 'default'],
  pass_b: ['pass_b', 'walk_b', 'default'],
  windup: ['windup', 'idle_a', 'default'],
  strike: ['strike', 'follow', 'default'],
  follow: ['follow', 'strike', 'default'],
  thrust: ['thrust', 'strike', 'default'],
  guard_low: ['guard_low', 'idle_a', 'default'],
  upward: ['upward', 'windup', 'default'],
  back_swing: ['back_swing', 'follow', 'default'],
});

const SLOT_LAYER: Readonly<Record<CharacterSlot | 'vfx', LayerGroup>> = {
  head: 'head',
  torso: 'torso',
  bust: 'bust',
  arms: 'arms',
  legs: 'legs',
  hair: 'head',
  helmet: 'head',
  chest: 'torso',
  arms_gear: 'arms',
  legs_gear: 'legs',
  cape: 'cape',
  weapon: 'weapon',
  offhand: 'offhand',
  vfx: 'vfx',
};

function hasOwn(record: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function cloneJson<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((entry) => cloneJson(entry)) as unknown as T;
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(value as Record<string, unknown>)) {
    result[key] = cloneJson((value as Record<string, unknown>)[key]);
  }
  return result as T;
}

export function resolvePose(
  requested: PoseVariant,
  available: Readonly<Record<string, unknown>>,
): { used: PoseVariant; chain: readonly PoseVariant[] } | null {
  const chain = (POSE_FALLBACK_CHAINS as Readonly<Record<string, readonly PoseVariant[]>>)[requested];
  if (!chain || typeof available !== 'object' || available === null) return null;
  for (const candidate of chain) {
    if (hasOwn(available, candidate)) return { used: candidate, chain };
  }
  return null;
}

function partAvailability(raster: PartRaster): Record<string, unknown> {
  const available: Record<string, unknown> = {};
  if (isPoseRaster(raster.default)) available.default = raster.default;
  if (raster.poses) {
    for (const pose of Object.keys(raster.poses)) {
      const entry = (raster.poses as Record<string, PoseRaster | undefined>)[pose];
      if (entry !== undefined) available[pose] = entry;
    }
  }
  return available;
}

function isPoseRaster(value: unknown): value is PoseRaster {
  return typeof value === 'object' && value !== null;
}

function baseBodyAvailabilities(base: Humanoid64Base): Record<string, unknown> {
  const available: Record<string, unknown> = {};
  for (const slot of BODY_SLOTS) {
    const part = base.bodyParts[slot];
    if (!part) continue;
    for (const key of Object.keys(partAvailability(part.raster))) available[key] = true;
  }
  return available;
}

function makeFallback(
  requested: PoseVariant,
  used: PoseVariant,
  chain: readonly PoseVariant[],
  source: PoseFallback['source'],
): PoseFallback {
  return { requested, used, chain: Object.freeze([...chain]), source };
}

function poseIndex(pose: PoseVariant): number {
  return POSE_VARIANTS.indexOf(pose);
}

interface EffectivePart {
  readonly slot: CharacterSlot | 'vfx';
  readonly part: V2Part;
  readonly base: boolean;
  readonly warningBase: string;
}

function effectiveParts(bundle: V2Bundle, base: Humanoid64Base): EffectivePart[] {
  const parts: EffectivePart[] = [];
  for (const slot of BODY_SLOTS) {
    const supplied = bundle.parts[slot];
    if (supplied) {
      parts.push({ slot, part: supplied, base: false, warningBase: `/parts/${slot}` });
    } else {
      const basePart = base.bodyParts[slot];
      if (basePart) {
        parts.push({ slot, part: basePart, base: true, warningBase: `/base/bodyParts/${slot}` });
      }
    }
  }
  for (const slot of EQUIPMENT_SLOTS) {
    const supplied = bundle.parts[slot];
    if (supplied && bundle.equipment[slot] === supplied.id) {
      parts.push({ slot, part: supplied, base: false, warningBase: `/parts/${slot}` });
    }
  }
  if (bundle.vfxParts && bundle.vfx) {
    for (const vfxId of GENERIC_VFX_IDS) {
      const partId = bundle.vfx[vfxId];
      if (!partId) continue;
      const part = bundle.vfxParts[partId];
      if (part) {
        parts.push({ slot: 'vfx', part, base: false, warningBase: `/vfxParts/${partId}` });
      }
    }
  }
  return parts;
}

function validateLibrary(
  library: Readonly<Record<string, PresetAction>>,
): Map<PresetActionId, PresetAction> {
  const invalid = (message: string): never => {
    throw new V2ValidationError([
      { code: 'V2_ACTION_INVALID', severity: 'error', path: '/actions', message },
    ]);
  };
  if (typeof library !== 'object' || library === null || Array.isArray(library)) {
    invalid('Action library must be a record containing exactly the 28 preset actions');
  }
  const keys = Object.keys(library);
  if (keys.length !== PRESET_ACTION_IDS.length) {
    invalid(`Action library must contain exactly ${PRESET_ACTION_IDS.length} preset actions`);
  }
  const ordered = new Map<PresetActionId, PresetAction>();
  for (const presetId of PRESET_ACTION_IDS) {
    if (!hasOwn(library, presetId)) {
      invalid(`Action library is missing preset action "${presetId}"`);
    }
    const action = (library as Record<string, PresetAction>)[presetId];
    if (typeof action !== 'object' || action === null || Array.isArray(action)) {
      invalid(`Preset action "${presetId}" must be an object`);
    }
    const candidate = action as unknown as Record<string, unknown>;
    if (candidate.id !== presetId) invalid(`Preset action "${presetId}" has a mismatched id`);
    if (typeof candidate.name !== 'string') invalid(`Preset action "${presetId}" has an invalid name`);
    if (typeof candidate.loop !== 'boolean') invalid(`Preset action "${presetId}" has an invalid loop flag`);
    if (!Array.isArray(candidate.tags) || !candidate.tags.every((tag) => typeof tag === 'string')) {
      invalid(`Preset action "${presetId}" has invalid tags`);
    }
    if (
      !Array.isArray(candidate.vfx) ||
      !candidate.vfx.every((vfxId) => typeof vfxId === 'string' && (GENERIC_VFX_IDS as readonly string[]).includes(vfxId))
    ) {
      invalid(`Preset action "${presetId}" has invalid vfx ids`);
    }
    if (!Array.isArray(candidate.frames) || candidate.frames.length === 0) {
      invalid(`Preset action "${presetId}" must contain at least one frame`);
    }
    if ((candidate.frames as unknown[]).length > 256) {
      invalid(`Preset action "${presetId}" exceeds the 256-frame limit`);
    }
    let hasDefaultFrame = false;
    for (const frame of candidate.frames as unknown[]) {
      if (typeof frame !== 'object' || frame === null || Array.isArray(frame)) {
        invalid(`Preset action "${presetId}" contains a non-object frame`);
      }
      const entry = frame as Record<string, unknown>;
      if (typeof entry.pose !== 'string' || !(POSE_VARIANTS as readonly string[]).includes(entry.pose)) {
        invalid(`Preset action "${presetId}" contains an unknown pose reference`);
      }
      if (entry.pose === 'default') hasDefaultFrame = true;
      if (!Number.isInteger(entry.durationMs) || (entry.durationMs as number) < 1 || (entry.durationMs as number) > 1000) {
        invalid(`Preset action "${presetId}" contains an invalid duration`);
      }
      if (hasOwn(entry, 'dx') && (!Number.isInteger(entry.dx) || (entry.dx as number) < -20 || (entry.dx as number) > 9)) {
        invalid(`Preset action "${presetId}" contains an invalid dx offset`);
      }
      if (hasOwn(entry, 'dy') && (!Number.isInteger(entry.dy) || (entry.dy as number) < -6 || (entry.dy as number) > 10)) {
        invalid(`Preset action "${presetId}" contains an invalid dy offset`);
      }
      if (hasOwn(entry, 'flip') && typeof entry.flip !== 'boolean') {
        invalid(`Preset action "${presetId}" contains an invalid flip flag`);
      }
    }
    // Spec §3/§5: run is the sole frozen continuous-cycle preset exempt from a default frame.
    if (presetId !== 'run' && !hasDefaultFrame) {
      invalid(`Preset action "${presetId}" is missing a default pose frame`);
    }
    ordered.set(presetId, action);
  }
  return ordered;
}

function resolveAction(
  action: {
    id: string;
    name: string;
    loop: boolean;
    frames: readonly ActionFrame[];
    preset: boolean;
    layers: readonly LayerGroup[];
    isAttack: boolean;
    eligibleVfx: ReadonlySet<string> | null;
  },
  parts: readonly EffectivePart[],
  baseAvailability: Record<string, unknown>,
  poseFallbackMap: Map<string, PoseFallback>,
  warnings: V2Issue[],
  hideEquipment: boolean,
): ResolvedAction {
  const selectedLayers = new Set<string>(action.layers);
  const helmet = parts.find((effective) => effective.slot === 'helmet');
  const hideHair = !hideEquipment && selectedLayers.has('head') &&
    helmet?.part.hidesSlots?.includes('hair') === true;
  const frames: ResolvedFrame[] = action.frames.map((frame) => {
    const summary = resolvePose(frame.pose, baseAvailability);
    const summaryUsed = summary?.used ?? 'default';
    const summaryChain = summary?.chain ?? (['default'] as const);
    const summaryFallback = makeFallback(
      frame.pose,
      summaryUsed,
      summaryChain,
      summaryUsed === frame.pose ? 'exact' : 'base',
    );
    for (const effective of parts) {
      if (!selectedLayers.has(SLOT_LAYER[effective.slot])) continue;
      if (hideEquipment && !(BODY_SLOTS as readonly string[]).includes(effective.slot)) continue;
      if (effective.part.attackOnly === true && !action.isAttack) continue;
      if (action.eligibleVfx !== null && effective.slot === 'vfx') {
        const vfxId = effective.part.vfxId;
        if (!vfxId || !action.eligibleVfx.has(vfxId)) continue;
      }
      if (effective.slot === 'hair' && hideHair) continue;
      const resolution = resolvePose(frame.pose, partAvailability(effective.part.raster));
      if (!resolution) {
        throw new V2ValidationError([
          {
            code: 'V2_FIELD_MISSING',
            severity: 'error',
            path: `${effective.warningBase}/raster/default`,
            message: `Part "${effective.part.id}" has no default raster for pose "${frame.pose}"`,
          },
        ]);
      }
      const source: PoseFallback['source'] = resolution.used === frame.pose
        ? 'exact'
        : effective.base ? 'base' : 'part';
      const fallback = makeFallback(frame.pose, resolution.used, resolution.chain, source);
      const key = `${fallback.requested}\u0000${fallback.used}\u0000${fallback.source}`;
      if (!poseFallbackMap.has(key)) poseFallbackMap.set(key, fallback);
      if (source !== 'exact') {
        warnings.push({
          code: 'V2_POSE_MISSING',
          severity: 'warning',
          path: `${effective.warningBase}/raster/poses/${frame.pose}`,
          message: `Pose "${frame.pose}" is missing on ${effective.part.id}; using "${resolution.used}"`,
        });
      }
    }
    return {
      ...frame,
      requestedPose: frame.pose,
      poseFallback: summaryFallback,
    };
  });
  return {
    id: action.id,
    name: action.name,
    loop: action.loop,
    frames: deepFreeze(frames),
    preset: action.preset,
  };
}

export function resolveV2Bundle(
  input: V2Bundle,
  library: Readonly<Record<PresetActionId, PresetAction>> = DEFAULT_ACTION_LIBRARY,
  options: { readonly hideEquipment?: boolean } = {},
): ResolvedBundle {
  const validation = validateV2Bundle(input);
  if (!validation.ok) throw new V2ValidationError(validation.issues);
  const orderedLibrary = validateLibrary(library as Readonly<Record<string, PresetAction>>);

  const bundle = deepFreeze(cloneJson(input));
  const base = HUMANOID_64_BASE;
  const parts = effectiveParts(bundle, base);
  const hideEquipment = options.hideEquipment === true;
  const baseAvailability = baseBodyAvailabilities(base);
  const poseFallbackMap = new Map<string, PoseFallback>();
  const warnings: V2Issue[] = [];
  const actions: Record<string, ResolvedAction> = {};

  for (const presetId of PRESET_ACTION_IDS) {
    const preset = orderedLibrary.get(presetId);
    if (!preset) continue;
    actions[presetId] = resolveAction(
      {
        id: preset.id,
        name: preset.name,
        loop: preset.loop,
        frames: preset.frames,
        preset: true,
        layers: [...LAYER_GROUPS],
        isAttack: preset.tags.includes('attack'),
        eligibleVfx: new Set<string>(preset.vfx),
      },
      parts,
      baseAvailability,
      poseFallbackMap,
      warnings,
      hideEquipment,
    );
  }

  const extensions: readonly ActionExtension[] = bundle.actionExtensions ?? [];
  const sortedExtensions = [...extensions].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const extension of sortedExtensions) {
    actions[extension.id] = resolveAction(
      {
        id: extension.id,
        name: extension.name,
        loop: extension.loop,
        frames: extension.frames,
        preset: false,
        layers: extension.layers ? [...extension.layers] : [...LAYER_GROUPS],
        isAttack: true,
        eligibleVfx: null,
      },
      parts,
      baseAvailability,
      poseFallbackMap,
      warnings,
      hideEquipment,
    );
  }

  const poseFallbacks = [...poseFallbackMap.values()].sort((a, b) => {
    const requestedOrder = poseIndex(a.requested) - poseIndex(b.requested);
    if (requestedOrder !== 0) return requestedOrder;
    const usedOrder = poseIndex(a.used) - poseIndex(b.used);
    if (usedOrder !== 0) return usedOrder;
    return a.source < b.source ? -1 : a.source > b.source ? 1 : 0;
  });

  return {
    bundle,
    base,
    actions: deepFreeze(actions),
    poseFallbacks: deepFreeze(poseFallbacks),
    warnings: deepFreeze(sortV2Issues(warnings)),
  };
}
