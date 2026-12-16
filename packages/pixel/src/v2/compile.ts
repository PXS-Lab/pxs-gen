/**
 * pxs-gen/2.0 compiler: validate, resolve, compose the fixed 64x64 frames and
 * derive structural diagnostics from base metadata and composed alpha.
 */

import {
  ACTION_LIBRARY,
  ACTION_LIB_VERSION,
  BASE_ID,
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  GENERIC_VFX_IDS,
  HUMANOID_64_BASE,
  LAYER_GROUPS,
  PRESET_ACTION_IDS,
  V2ValidationError,
  canonicalHash,
  resolvePose,
  resolveV2Bundle,
  validateV2Bundle,
  type BodySlot,
  type CharacterSlot,
  type LayerGroup,
  type PoseRaster,
  type PoseVariant,
  type PresetActionId,
  type V2Bundle,
  type V2Issue,
  type V2Part,
  type V2ValidationResult,
} from '@pxs-gen/protocol';

import { mirrorFrame } from '../outline.ts';
import { composeV2Frame, type V2FallbackSource, type V2ScenePart } from './composit.ts';
import {
  computeDiagnostics,
  registerDiagnosticContext,
  type PoseCoverage,
  type StructuralDiagnostic,
  type V2AnchorDrift,
  type V2FrameDiagnosticInput,
  type V2PartOutcome,
} from './diagnostics.ts';

export type { PoseCoverage, StructuralDiagnostic } from './diagnostics.ts';

export interface V2CompileOptions {
  facing?: 'e' | 'w';
  hideEquipment?: boolean;
}

export interface V2Frame {
  actionId: string;
  frameIndex: number;
  width: 64;
  height: 64;
  durationMs: number;
  requestedPose: PoseVariant;
  resolvedPose: PoseVariant;
  rgba: Uint8ClampedArray;
}

export interface V2ActionFrames {
  frames: readonly V2Frame[];
  loop: boolean;
}

export interface V2Character {
  contentHash: string;
  baseId: typeof BASE_ID;
  actionLib: typeof ACTION_LIB_VERSION;
  canvas: 64;
  groundY: 50;
  frames: Readonly<Record<string, V2ActionFrames>>;
  diagnostics: readonly StructuralDiagnostic[];
  poseCoverage: Readonly<Record<string, readonly PoseCoverage[]>>;
}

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

interface EffectivePart {
  slot: CharacterSlot | 'vfx';
  part: V2Part;
  isBase: boolean;
  sourcePath: string;
}

function effectiveParts(bundle: V2Bundle): EffectivePart[] {
  const parts: EffectivePart[] = [];
  for (const slot of BODY_SLOTS) {
    const supplied = bundle.parts[slot];
    if (supplied) {
      parts.push({ slot, part: supplied, isBase: false, sourcePath: `/parts/${slot}` });
    } else {
      parts.push({
        slot,
        part: HUMANOID_64_BASE.bodyParts[slot],
        isBase: true,
        sourcePath: `/base/bodyParts/${slot}`,
      });
    }
  }
  for (const slot of EQUIPMENT_SLOTS) {
    const supplied = bundle.parts[slot];
    if (supplied && bundle.equipment[slot] === supplied.id) {
      parts.push({ slot, part: supplied, isBase: false, sourcePath: `/parts/${slot}` });
    }
  }
  if (bundle.vfxParts && bundle.vfx) {
    for (const vfxId of GENERIC_VFX_IDS) {
      const partId = bundle.vfx[vfxId];
      if (!partId) continue;
      const part = bundle.vfxParts[partId];
      if (part) {
        parts.push({ slot: 'vfx', part, isBase: false, sourcePath: `/vfxParts/${partId}` });
      }
    }
  }
  return parts;
}

function sortIssues(issues: readonly V2Issue[]): V2Issue[] {
  const unique = new Map<string, V2Issue>();
  for (const issue of issues) {
    const key = `${issue.severity}\u0000${issue.path}\u0000${issue.code}\u0000${issue.message}`;
    if (!unique.has(key)) unique.set(key, issue);
  }
  return [...unique.values()].sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'error' ? -1 : 1;
    if (a.path !== b.path) return a.path < b.path ? -1 : 1;
    if (a.code !== b.code) return a.code < b.code ? -1 : 1;
    if (a.message !== b.message) return a.message < b.message ? -1 : 1;
    return 0;
  });
}

function hashInput(
  bundle: V2Bundle,
  facing: 'e' | 'w',
  hideEquipment: boolean,
): Record<string, unknown> {
  return {
    schemaVersion: bundle.schemaVersion,
    id: bundle.id,
    base: bundle.base,
    actionLib: bundle.actionLib,
    palette: bundle.palette,
    parts: bundle.parts,
    vfxParts: bundle.vfxParts ?? {},
    equipment: bundle.equipment,
    vfx: bundle.vfx ?? {},
    actionExtensions: bundle.actionExtensions ?? [],
    facing,
    hideEquipment,
  };
}

function rasterAvailable(part: V2Part): Record<string, unknown> {
  const available: Record<string, unknown> = { default: part.raster.default };
  if (part.raster.poses) {
    for (const pose of Object.keys(part.raster.poses)) {
      const raster = part.raster.poses[pose as PoseVariant];
      if (raster !== undefined) available[pose] = raster;
    }
  }
  return available;
}

function resolvedRaster(part: V2Part, used: PoseVariant): PoseRaster {
  if (used === 'default') return part.raster.default;
  return part.raster.poses?.[used] ?? part.raster.default;
}

function anchorDriftsFor(scene: readonly V2ScenePart[]): V2AnchorDrift[] {
  const drifts: V2AnchorDrift[] = [];
  const seen = new Set<string>();
  for (const part of scene) {
    if (!(BODY_SLOTS as readonly string[]).includes(part.slot) || part.isBase) continue;
    if (seen.has(part.slot)) continue;
    const baseAnchor = HUMANOID_64_BASE.bodyParts[part.slot as BodySlot].raster.default.anchor;
    const anchors: Array<readonly [number, number]> = [part.part.raster.default.anchor];
    if (part.part.raster.poses) {
      for (const raster of Object.values(part.part.raster.poses)) {
        if (raster) anchors.push(raster.anchor);
      }
    }
    const drifted = anchors.find((anchor) =>
      Math.abs(anchor[0] - baseAnchor[0]) >= 2 || Math.abs(anchor[1] - baseAnchor[1]) >= 2);
    if (!drifted) continue;
    seen.add(part.slot);
    drifts.push({
      slot: part.slot as BodySlot,
      partId: part.part.id,
      sourcePath: part.sourcePath,
      anchor: [drifted[0], drifted[1]],
      baseAnchor: [baseAnchor[0], baseAnchor[1]],
    });
  }
  return drifts;
}

function extensionLayers(bundle: V2Bundle): Map<string, readonly LayerGroup[]> {
  const map = new Map<string, readonly LayerGroup[]>();
  for (const extension of bundle.actionExtensions ?? []) {
    map.set(extension.id, extension.layers ?? LAYER_GROUPS);
  }
  return map;
}

export function compileV2Bundle(
  input: V2Bundle,
  options: V2CompileOptions = {},
): { character: V2Character; validation: V2ValidationResult } {
  const shape = validateV2Bundle(input);
  if (!shape.ok) throw new V2ValidationError(shape.issues);

  const resolved = resolveV2Bundle(input);
  const bundle = resolved.bundle;
  const facing: 'e' | 'w' = options.facing === 'w' ? 'w' : 'e';
  const hideEquipment = options.hideEquipment === true;
  const contentHash = canonicalHash(hashInput(bundle, facing, hideEquipment));
  const parts = effectiveParts(bundle);
  const extLayers = extensionLayers(bundle);

  const actionIds: string[] = [];
  for (const id of PRESET_ACTION_IDS) {
    if (Object.prototype.hasOwnProperty.call(resolved.actions, id)) actionIds.push(id);
  }
  const extensionIds = Object.keys(resolved.actions)
    .filter((id) => !(PRESET_ACTION_IDS as readonly string[]).includes(id))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  actionIds.push(...extensionIds);

  const framesRecord: Record<string, V2ActionFrames> = {};
  const coverageRecord: Record<string, readonly PoseCoverage[]> = {};
  const diagnosticInputs: V2FrameDiagnosticInput[] = [];

  for (const actionId of actionIds) {
    const action = resolved.actions[actionId];
    const isPreset = action.preset;
    const preset = isPreset ? ACTION_LIBRARY[actionId as PresetActionId] : undefined;
    const selectedLayers = new Set<LayerGroup>(
      isPreset ? LAYER_GROUPS : (extLayers.get(actionId) ?? LAYER_GROUPS),
    );
    const isAttack = isPreset ? (preset?.tags.includes('attack') ?? false) : true;
    const eligibleVfx = isPreset ? new Set<string>(preset?.vfx ?? []) : null;

    const coverage = new Map<string, { requested: PoseVariant; resolved: PoseVariant; source: V2FallbackSource; partIds: string[] }>();
    const actionFrames: V2Frame[] = [];

    const helmetEntry = parts.find((entry) => entry.slot === 'helmet');
    const hideHair = !hideEquipment && selectedLayers.has('head')
      && helmetEntry?.part.hidesSlots?.includes('hair') === true;

    action.frames.forEach((frame, frameIndex) => {
      const dx = frame.dx ?? 0;
      const dy = frame.dy ?? 0;
      const scene: V2ScenePart[] = [];
      const outcomes: V2PartOutcome[] = [];

      for (const entry of parts) {
        const layer = SLOT_LAYER[entry.slot];
        if (!selectedLayers.has(layer)) continue;
        if (hideEquipment && !(BODY_SLOTS as readonly string[]).includes(entry.slot)) continue;
        if (entry.part.attackOnly === true && !isAttack) continue;
        if (entry.slot === 'vfx' && eligibleVfx !== null) {
          const vfxId = entry.part.vfxId;
          if (!vfxId || !eligibleVfx.has(vfxId)) continue;
        }
        if (entry.slot === 'hair' && hideHair) continue;

        const resolution = resolvePose(frame.pose, rasterAvailable(entry.part));
        if (!resolution) {
          throw new V2ValidationError([{
            code: 'V2_FIELD_MISSING',
            severity: 'error',
            path: `${entry.sourcePath}/raster/default`,
            message: `Part "${entry.part.id}" has no default raster for pose "${frame.pose}"`,
          }]);
        }
        const used = resolution.used;
        const source: V2FallbackSource = used === frame.pose
          ? 'exact'
          : entry.isBase ? 'base' : 'part';
        scene.push({
          slot: entry.slot,
          part: entry.part,
          layer,
          isBase: entry.isBase,
          raster: resolvedRaster(entry.part, used),
          requestedPose: frame.pose,
          resolvedPose: used,
          fallbackSource: source,
          sourcePath: entry.sourcePath,
        });
        outcomes.push({
          slot: entry.slot,
          partId: entry.part.id,
          sourcePath: entry.sourcePath,
          requested: frame.pose,
          resolved: used,
          source,
        });
        const key = `${frame.pose}\u0000${used}\u0000${source}`;
        let bucket = coverage.get(key);
        if (!bucket) {
          bucket = { requested: frame.pose, resolved: used, source, partIds: [] };
          coverage.set(key, bucket);
        }
        if (!bucket.partIds.includes(entry.part.id)) bucket.partIds.push(entry.part.id);
      }

      const unionAvailability: Record<string, unknown> = {};
      for (const part of scene) {
        unionAvailability.default = true;
        if (part.part.raster.poses) {
          for (const pose of Object.keys(part.part.raster.poses)) {
            if (part.part.raster.poses[pose as PoseVariant] !== undefined) unionAvailability[pose] = true;
          }
        }
      }
      const summary = resolvePose(frame.pose, unionAvailability);
      const resolvedPose: PoseVariant = summary?.used ?? 'default';

      const composed = composeV2Frame(scene, bundle.palette, dx, dy);
      const alpha = new Uint8Array(64 * 64);
      for (let index = 0; index < composed.buffer.cells.length; index += 1) {
        if (composed.buffer.cells[index]) alpha[index] = 1;
      }
      if ((facing === 'w') !== (frame.flip === true)) {
        mirrorFrame(composed.rgba, 64, 64);
      }
      actionFrames.push({
        actionId,
        frameIndex,
        width: 64,
        height: 64,
        durationMs: frame.durationMs,
        requestedPose: frame.pose,
        resolvedPose,
        rgba: composed.rgba,
      });
      diagnosticInputs.push({
        actionId,
        frameIndex,
        dx,
        dy,
        placed: composed.placed,
        alpha,
        outcomes,
        anchorDrifts: anchorDriftsFor(scene),
      });
    });

    framesRecord[actionId] = { frames: actionFrames, loop: action.loop };
    coverageRecord[actionId] = [...coverage.values()].map((entry) => ({
      requested: entry.requested,
      resolved: entry.resolved,
      source: entry.source,
      partIds: [...entry.partIds],
    }));
  }

  const issues = sortIssues([...shape.issues, ...resolved.warnings]);
  const validation: V2ValidationResult = {
    ok: issues.every((issue) => issue.severity !== 'error'),
    issues,
  };
  if (!validation.ok) throw new V2ValidationError(issues);

  const diagnostics = computeDiagnostics(diagnosticInputs);
  const character: V2Character = {
    contentHash,
    baseId: BASE_ID,
    actionLib: ACTION_LIB_VERSION,
    canvas: 64,
    groundY: 50,
    frames: framesRecord,
    diagnostics,
    poseCoverage: coverageRecord,
  };
  registerDiagnosticContext(character, diagnosticInputs);
  return { character, validation };
}

export function compileV2Character(
  input: V2Bundle,
  options: V2CompileOptions = {},
): V2Character {
  return compileV2Bundle(input, options).character;
}
