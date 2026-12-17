/**
 * Deterministic per-layer action resolution, explicit-only pose fallback and
 * action-library invariants L1-L6.
 */

import { canonicalStringify } from '../hash.ts';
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
import { GENERIC_VFX_LIBRARY } from './vfx.ts';

export interface PoseFallback {
  requested: PoseVariant;
  used: PoseVariant;
  chain: readonly PoseVariant[];
  source: 'exact' | 'part' | 'base' | 'library';
}

export interface PoseCoverageEntry {
  requested: PoseVariant;
  resolved: PoseVariant;
  source: PoseFallback['source'];
  partIds: readonly string[];
}

export interface ResolvedLayerState {
  dx: number;
  dy: number;
  variant: PoseVariant;
  hidden: boolean;
  partOverride: string | null;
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
  poseCoverage: readonly PoseCoverageEntry[];
}

export interface ResolvedFrame extends ActionFrame {
  resolvedLayers: Readonly<Record<LayerGroup, ResolvedLayerState>>;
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

const ID_RE = /^[a-z0-9][a-z0-9_.-]{0,63}$/;
const TRANSFORM_KEYS = new Set(['dx', 'dy', 'variant', 'hidden', 'partOverride']);
const LAYER_VARIANT_WHITELIST: Readonly<Record<LayerGroup, ReadonlySet<string>>> = {
  head: new Set(['default']),
  torso: new Set(['default']),
  legs: new Set(['default', 'walk_a', 'pass_a', 'walk_b', 'pass_b', 'strike']),
  arms: new Set(['default', 'walk_a', 'walk_b', 'windup', 'strike', 'follow', 'thrust', 'guard_low', 'upward']),
  bust: new Set(['default', 'follow', 'walk_a', 'walk_b', 'strike']),
  cape: new Set(POSE_VARIANTS),
  offhand: new Set(POSE_VARIANTS),
  weapon: new Set(POSE_VARIANTS),
  vfx: new Set(POSE_VARIANTS),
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
  readonly slot: CharacterSlot;
  readonly part: V2Part;
  readonly isBase: boolean;
  readonly sourcePath: string;
}

function effectiveParts(bundle: V2Bundle, base: Humanoid64Base, hideEquipment: boolean): EffectivePart[] {
  const parts: EffectivePart[] = [];
  for (const slot of BODY_SLOTS) {
    const supplied = bundle.parts[slot];
    if (supplied) {
      parts.push({ slot, part: supplied, isBase: false, sourcePath: `/parts/${slot}` });
    } else {
      const basePart = base.bodyParts[slot];
      if (basePart) {
        parts.push({ slot, part: basePart, isBase: true, sourcePath: `/base/bodyParts/${slot}` });
      }
    }
  }
  if (!hideEquipment) {
    for (const slot of EQUIPMENT_SLOTS) {
      const supplied = bundle.parts[slot];
      if (supplied && bundle.equipment[slot] === supplied.id) {
        parts.push({ slot, part: supplied, isBase: false, sourcePath: `/parts/${slot}` });
      }
    }
  }
  return parts;
}

function invalidLibrary(message: string, path = '/actions'): never {
  throw new V2ValidationError([
    { code: 'V2_ACTION_INVALID', severity: 'error', path, message },
  ]);
}

function validateLibrary(
  library: Readonly<Record<string, PresetAction>>,
): Map<PresetActionId, PresetAction> {
  if (typeof library !== 'object' || library === null || Array.isArray(library)) {
    invalidLibrary('Action library must be a record containing exactly the 28 preset actions');
  }
  const keys = Object.keys(library);
  if (keys.length !== PRESET_ACTION_IDS.length) {
    invalidLibrary(`Action library must contain exactly ${PRESET_ACTION_IDS.length} preset actions`);
  }
  const ordered = new Map<PresetActionId, PresetAction>();
  const declaredVfx = new Set<string>();
  const usedVfx = new Set<string>();
  const choreographies = new Map<string, PresetActionId>();

  for (const presetId of PRESET_ACTION_IDS) {
    if (!hasOwn(library, presetId)) {
      invalidLibrary(`Action library is missing preset action "${presetId}"`);
    }
    const action = (library as Record<string, PresetAction>)[presetId];
    if (typeof action !== 'object' || action === null || Array.isArray(action)) {
      invalidLibrary(`Preset action "${presetId}" must be an object`);
    }
    const candidate = action as unknown as Record<string, unknown>;
    if (candidate.id !== presetId) invalidLibrary(`Preset action "${presetId}" has a mismatched id`);
    if (typeof candidate.name !== 'string') invalidLibrary(`Preset action "${presetId}" has an invalid name`);
    if (typeof candidate.loop !== 'boolean') invalidLibrary(`Preset action "${presetId}" has an invalid loop flag`);
    if (!Array.isArray(candidate.tags) || !candidate.tags.every((tag) => typeof tag === 'string')) {
      invalidLibrary(`Preset action "${presetId}" has invalid tags`);
    }
    if (
      !Array.isArray(candidate.vfx) ||
      !candidate.vfx.every((vfxId) => typeof vfxId === 'string' &&
        (GENERIC_VFX_IDS as readonly string[]).includes(vfxId))
    ) {
      invalidLibrary(`Preset action "${presetId}" has invalid vfx ids`);
    }
    const actionVfx = candidate.vfx as readonly string[];
    for (const vfxId of actionVfx) declaredVfx.add(vfxId);
    if (!Array.isArray(candidate.frames) || candidate.frames.length === 0) {
      invalidLibrary(`Preset action "${presetId}" must contain at least one frame`);
    }
    if ((candidate.frames as unknown[]).length > 256) {
      invalidLibrary(`Preset action "${presetId}" exceeds the 256-frame limit`);
    }

    let legsRecovery = false;
    let attackWeaponVariant = false;
    (candidate.frames as unknown[]).forEach((frame, frameIndex) => {
      if (typeof frame !== 'object' || frame === null || Array.isArray(frame)) {
        invalidLibrary(`Preset action "${presetId}" contains a non-object frame`);
      }
      const entry = frame as Record<string, unknown>;
      if (!Number.isInteger(entry.durationMs) || (entry.durationMs as number) < 1 ||
        (entry.durationMs as number) > 1000) {
        invalidLibrary(`Preset action "${presetId}" frame ${frameIndex} contains an invalid duration`);
      }
      if (typeof entry.layers !== 'object' || entry.layers === null || Array.isArray(entry.layers)) {
        invalidLibrary(`Preset action "${presetId}" frame ${frameIndex} layers must be an object`);
      }
      const layers = entry.layers as Record<string, unknown>;
      const layerKeys = Object.keys(layers);
      if (layerKeys.length > LAYER_GROUPS.length) {
        invalidLibrary(`Preset action "${presetId}" frame ${frameIndex} has too many layers`);
      }
      for (const layer of layerKeys) {
        if (!(LAYER_GROUPS as readonly string[]).includes(layer)) {
          invalidLibrary(`Preset action "${presetId}" frame ${frameIndex} has unknown layer "${layer}"`);
        }
        const transform = layers[layer];
        if (typeof transform !== 'object' || transform === null || Array.isArray(transform)) {
          invalidLibrary(`Preset action "${presetId}" frame ${frameIndex} layer "${layer}" must be an object`);
        }
        const t = transform as Record<string, unknown>;
        for (const key of Object.keys(t)) {
          if (!TRANSFORM_KEYS.has(key)) {
            invalidLibrary(`Preset action "${presetId}" frame ${frameIndex} layer "${layer}" has forbidden field "${key}"`);
          }
        }
        if (hasOwn(t, 'dx') && (!Number.isInteger(t.dx) || (t.dx as number) < -20 || (t.dx as number) > 9)) {
          invalidLibrary(`Preset action "${presetId}" frame ${frameIndex} layer "${layer}" has invalid dx`);
        }
        if (hasOwn(t, 'dy') && (!Number.isInteger(t.dy) || (t.dy as number) < -6 || (t.dy as number) > 10)) {
          invalidLibrary(`Preset action "${presetId}" frame ${frameIndex} layer "${layer}" has invalid dy`);
        }
        if (hasOwn(t, 'hidden') && typeof t.hidden !== 'boolean') {
          invalidLibrary(`Preset action "${presetId}" frame ${frameIndex} layer "${layer}" has invalid hidden`);
        }
        if (hasOwn(t, 'variant')) {
          if (typeof t.variant !== 'string' || !(POSE_VARIANTS as readonly string[]).includes(t.variant)) {
            invalidLibrary(`Preset action "${presetId}" frame ${frameIndex} layer "${layer}" has an unknown variant`);
          }
          if (layer === 'head' || layer === 'torso') {
            invalidLibrary(`Preset action "${presetId}" frame ${frameIndex} layer "${layer}" must not declare variant`);
          }
          if (!LAYER_VARIANT_WHITELIST[layer as LayerGroup].has(t.variant as string)) {
            invalidLibrary(
              `Preset action "${presetId}" frame ${frameIndex} layer "${layer}" variant "${t.variant as string}" is outside the layer whitelist`,
            );
          }
        }
        if (hasOwn(t, 'partOverride') && t.partOverride !== null) {
          if (layer !== 'vfx') {
            invalidLibrary(`Preset action "${presetId}" frame ${frameIndex} partOverride is only legal on vfx`);
          }
          if (typeof t.partOverride !== 'string' || !ID_RE.test(t.partOverride)) {
            invalidLibrary(`Preset action "${presetId}" frame ${frameIndex} vfx.partOverride is invalid`);
          }
        }
      }
      const legsTransform = layers.legs as Record<string, unknown> | undefined;
      if (legsTransform === undefined ||
        legsTransform.variant === undefined || legsTransform.variant === 'default') {
        legsRecovery = true;
      }
      const weaponTransform = layers.weapon as Record<string, unknown> | undefined;
      if (weaponTransform?.variant !== undefined && weaponTransform.variant !== 'default') {
        attackWeaponVariant = true;
      }
      const vfxTransform = layers.vfx as Record<string, unknown> | undefined;
      if (vfxTransform && vfxTransform.partOverride !== undefined && vfxTransform.partOverride !== null) {
        const override = vfxTransform.partOverride;
        if (
          typeof override !== 'string' ||
          !(GENERIC_VFX_IDS as readonly string[]).includes(override) ||
          !actionVfx.includes(override)
        ) {
          invalidLibrary(
            `Preset action "${presetId}" frame ${frameIndex} vfx.partOverride must be a declared GENERIC_VFX_IDS member`,
            `/frames/${frameIndex}/layers/vfx/partOverride`,
          );
        }
        usedVfx.add(override);
      }
    });

    // Spec §2.6 L3: every preset except run needs a legs recovery frame.
    if (presetId !== 'run' && !legsRecovery) {
      invalidLibrary(`Preset action "${presetId}" is missing a legs recovery frame`);
    }
    // Spec §2.6 L5: every attack action requests a non-default weapon variant.
    if ((candidate.tags as string[]).includes('attack') && !attackWeaponVariant) {
      invalidLibrary(`Attack action "${presetId}" must request a non-default weapon variant`);
    }
    // Spec §2.6 L6: choreography must be unique across preset actions.
    const canonical = canonicalStringify(candidate.frames);
    const duplicateOf = choreographies.get(canonical);
    if (duplicateOf !== undefined) {
      invalidLibrary(`Preset action "${presetId}" duplicates choreography of "${duplicateOf}"`);
    }
    choreographies.set(canonical, presetId);
    ordered.set(presetId, action);
  }

  // Spec §2.6 L4: every generic VFX id is declared and used at least once.
  for (const vfxId of GENERIC_VFX_IDS) {
    if (!declaredVfx.has(vfxId)) {
      invalidLibrary(`Generic VFX "${vfxId}" is not declared by any preset action`);
    }
    if (!usedVfx.has(vfxId)) {
      invalidLibrary(`Generic VFX "${vfxId}" is not used by any preset action frame`);
    }
  }
  return ordered;
}

function resolveLayerState(
  layers: Readonly<Partial<Record<LayerGroup, Record<string, unknown>>>>,
  layer: LayerGroup,
): ResolvedLayerState {
  const transform = layers[layer];
  const inheritsTorso = layer === 'bust' && transform === undefined;
  const torso = layers.torso;
  const dx = inheritsTorso ? (torso?.dx as number | undefined ?? 0) : (transform?.dx as number | undefined ?? 0);
  const dy = inheritsTorso ? (torso?.dy as number | undefined ?? 0) : (transform?.dy as number | undefined ?? 0);
  const variant = (transform?.variant as PoseVariant | undefined) ?? 'default';
  const hidden = transform?.hidden === true;
  const partOverride = layer === 'vfx'
    ? ((transform?.partOverride as string | null | undefined) ?? null)
    : null;
  return { dx, dy, variant, hidden, partOverride };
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
  },
  parts: readonly EffectivePart[],
  vfxParts: Readonly<Record<string, V2Part>> | undefined,
  poseFallbackMap: Map<string, PoseFallback>,
  warnings: V2Issue[],
  errors: V2Issue[],
  hideEquipment: boolean,
): ResolvedAction {
  const selectedLayers = new Set<LayerGroup>(action.layers);
  const helmet = parts.find((effective) => effective.slot === 'helmet');
  const hidesHair = !hideEquipment && helmet?.part.hidesHair === true;
  const partsByLayer = new Map<LayerGroup, EffectivePart[]>();
  for (const effective of parts) {
    const layer = SLOT_LAYER[effective.slot];
    const bucket = partsByLayer.get(layer);
    if (bucket) bucket.push(effective);
    else partsByLayer.set(layer, [effective]);
  }

  const coverage = new Map<string, { requested: PoseVariant; resolved: PoseVariant; source: PoseFallback['source']; partIds: string[] }>();

  const recordResolution = (
    requested: PoseVariant,
    used: PoseVariant,
    chain: readonly PoseVariant[],
    source: PoseFallback['source'],
    partId: string,
  ): void => {
    const fallback = makeFallback(requested, used, chain, source);
    const fallbackKey = `${fallback.requested}\u0000${fallback.used}\u0000${fallback.source}`;
    if (!poseFallbackMap.has(fallbackKey)) poseFallbackMap.set(fallbackKey, fallback);
    const coverageKey = `${requested}\u0000${used}\u0000${source}`;
    let bucket = coverage.get(coverageKey);
    if (!bucket) {
      bucket = { requested, resolved: used, source, partIds: [] };
      coverage.set(coverageKey, bucket);
    }
    if (!bucket.partIds.includes(partId)) bucket.partIds.push(partId);
  };

  const frames: ResolvedFrame[] = action.frames.map((frame, frameIndex) => {
    const rawLayers = (frame.layers ?? {}) as Partial<Record<LayerGroup, Record<string, unknown>>>;
    const resolvedLayers = {} as Record<LayerGroup, ResolvedLayerState>;
    for (const layer of LAYER_GROUPS) {
      resolvedLayers[layer] = resolveLayerState(rawLayers, layer);
    }
    const weaponVariant = resolvedLayers.weapon.variant;

    for (const layer of LAYER_GROUPS) {
      if (!selectedLayers.has(layer)) continue;
      const state = resolvedLayers[layer];
      if (state.hidden) continue;

      if (layer === 'vfx') {
        const override = state.partOverride;
        if (typeof override !== 'string' || override.length === 0) continue;
        let part: V2Part | undefined;
        let sourcePath = '';
        let isBase = false;
        if (vfxParts && hasOwn(vfxParts, override)) {
          part = vfxParts[override];
          sourcePath = `/vfxParts/${override}`;
        } else if (hasOwn(GENERIC_VFX_LIBRARY, override)) {
          part = GENERIC_VFX_LIBRARY[override as keyof typeof GENERIC_VFX_LIBRARY];
          sourcePath = `/vfxLibrary/${override}`;
          isBase = true;
        }
        if (!part) {
          errors.push({
            code: 'V2_PART_UNRESOLVED',
            severity: 'error',
            path: `/frames/${frameIndex}/layers/vfx/partOverride`,
            message: `VFX override "${override}" does not resolve to a bundle vfxPart or GENERIC_VFX_LIBRARY entry`,
          });
          continue;
        }
        if (hideEquipment) continue;
        if (state.variant === 'default') continue;
        const resolution = resolvePose(state.variant, partAvailability(part.raster));
        if (!resolution) {
          throw new V2ValidationError([{
            code: 'V2_FIELD_MISSING',
            severity: 'error',
            path: `${sourcePath}/raster/default`,
            message: `Part "${part.id}" has no default raster for pose "${state.variant}"`,
          }]);
        }
        const source: PoseFallback['source'] = resolution.used === state.variant
          ? 'exact'
          : isBase ? 'base' : 'part';
        recordResolution(state.variant, resolution.used, resolution.chain, source, part.id);
        if (source !== 'exact') {
          warnings.push({
            code: 'V2_POSE_MISSING',
            severity: 'warning',
            path: `${sourcePath}/raster/poses/${state.variant}`,
            message: `Pose "${state.variant}" is missing on ${part.id}; using "${resolution.used}"`,
            details: {
              slot: 'vfx',
              partId: part.id,
              requested: state.variant,
              resolved: resolution.used,
              source,
            },
          });
        }
        continue;
      }

      if (state.variant === 'default') continue;
      const layerParts = partsByLayer.get(layer) ?? [];
      for (const effective of layerParts) {
        if (effective.slot === 'hair' && hidesHair) continue;
        if (
          effective.part.attackOnly === true &&
          !(action.isAttack && weaponVariant !== 'default')
        ) continue;
        const resolution = resolvePose(state.variant, partAvailability(effective.part.raster));
        if (!resolution) {
          throw new V2ValidationError([{
            code: 'V2_FIELD_MISSING',
            severity: 'error',
            path: `${effective.sourcePath}/raster/default`,
            message: `Part "${effective.part.id}" has no default raster for pose "${state.variant}"`,
          }]);
        }
        const source: PoseFallback['source'] = resolution.used === state.variant
          ? 'exact'
          : effective.isBase ? 'base' : 'part';
        recordResolution(state.variant, resolution.used, resolution.chain, source, effective.part.id);
        if (source !== 'exact') {
          warnings.push({
            code: 'V2_POSE_MISSING',
            severity: 'warning',
            path: `${effective.sourcePath}/raster/poses/${state.variant}`,
            message: `Pose "${state.variant}" is missing on ${effective.part.id}; using "${resolution.used}"`,
            details: {
              slot: effective.slot,
              partId: effective.part.id,
              requested: state.variant,
              resolved: resolution.used,
              source,
            },
          });
        }
      }
    }

    return {
      durationMs: frame.durationMs,
      layers: cloneJson(frame.layers ?? {}),
      resolvedLayers,
    };
  });

  const poseCoverage = [...coverage.values()].sort((a, b) => {
    const requestedOrder = poseIndex(a.requested) - poseIndex(b.requested);
    if (requestedOrder !== 0) return requestedOrder;
    const resolvedOrder = poseIndex(a.resolved) - poseIndex(b.resolved);
    if (resolvedOrder !== 0) return resolvedOrder;
    if (a.source !== b.source) return a.source < b.source ? -1 : 1;
    return a.partIds.join(',').localeCompare(b.partIds.join(','));
  }).map((entry) => ({ ...entry, partIds: [...entry.partIds] }));

  return {
    id: action.id,
    name: action.name,
    loop: action.loop,
    frames,
    preset: action.preset,
    poseCoverage,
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
  const hideEquipment = options.hideEquipment === true;
  const parts = effectiveParts(bundle, base, hideEquipment);
  const poseFallbackMap = new Map<string, PoseFallback>();
  const warnings: V2Issue[] = [];
  const errors: V2Issue[] = [];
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
      },
      parts,
      bundle.vfxParts,
      poseFallbackMap,
      warnings,
      errors,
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
      },
      parts,
      bundle.vfxParts,
      poseFallbackMap,
      warnings,
      errors,
      hideEquipment,
    );
  }

  if (errors.length > 0) throw new V2ValidationError(sortV2Issues(errors));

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
