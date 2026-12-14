/**
 * DOM-free Pixel compiler.
 *
 * Every decision reads one explicit bundle field: draw order from
 * `rig.extensions['pxs.rig2d'].batches`, projection from its `defaultProjection`,
 * outline style and ramps from `palette.extensions['pxs.shading2d']`, geometry
 * from `representations['pxs-2d']`, and time-dependent state from
 * `sampleClipState`. A bundle that fails validation or capability checks is
 * refused with its issues.
 */

import { RENDER_STYLES, resolveClipId, sampleClipState, validateBundle, validateCapabilities } from '@pxs-gen/protocol';
import type {
  CharacterBundle,
  ClipState,
  DirectionId,
  Issue,
  PartAsset,
  Pxs2DRepresentation,
  PxsRig2DExtension,
  PxsShading2DExtension,
  RGBA,
  RenderBatch2DDef,
  RenderStyleDescriptor,
} from '@pxs-gen/protocol';

import { packAtlas } from './atlas.ts';
import { applySelOutAo, blitBuffer, createFrameRgba, inkBatch, inkSilhouette, mirrorFrame, writeBuffer } from './outline.ts';
import {
  PixelCompileError,
  createBuffer,
  placePart,
  projectPoint,
  socketPosition,
  variantOf,
  type PlacedCell,
  type PixelBuffer,
  type Projection2D,
} from './raster.ts';
import { DEFAULT_INK } from './ramp.ts';

export interface PixelCompileOptions {
  facing?: DirectionId;
  hideEquipment?: boolean;
}

export interface PixelFrame {
  actionId: string;
  frameIndex: number;
  width: number;
  height: number;
  durationMs: number;
  rgba: Uint8ClampedArray;
  state: ClipState;
}

export interface PixelCharacter {
  atlas: { width: number; height: number; rgba: Uint8ClampedArray };
  frames: Record<string, PixelFrame[]>;
  styleId: string;
}

type OutlineStyleId = 'classic_ink' | 'sel_out_unified' | 'sticker_unified';
type OutlinePolicy = 'inherit' | 'separate' | 'none';

function setCell(buffer: PixelBuffer, placed: PlacedCell): void {
  const { x, y } = placed;
  if (x < 0 || y < 0 || x >= buffer.width || y >= buffer.height) return;
  buffer.cells[y * buffer.width + x] = placed.cell;
}

function isVisible(part: PartAsset, pose: string, actionTags: readonly string[], hideEquipment: boolean): boolean {
  const predicate = part.visibility;
  if (!predicate) return true;
  if (predicate.hideWhenEquipmentHidden === true && hideEquipment) return false;
  if (predicate.whenActionTags && predicate.whenActionTags.length > 0) {
    if (!predicate.whenActionTags.some((tag) => actionTags.includes(tag))) return false;
  }
  if (predicate.poseIn && !predicate.poseIn.includes(pose)) return false;
  if (predicate.poseNotIn && predicate.poseNotIn.includes(pose)) return false;
  return true;
}

function styleFor(palette: CharacterBundle['palette']): { id: OutlineStyleId; descriptor: RenderStyleDescriptor } {
  const shading = palette.extensions?.['pxs.shading2d'] as PxsShading2DExtension | undefined;
  const id = (shading?.defaultOutlineStyle ?? 'classic_ink') as OutlineStyleId;
  const descriptor = RENDER_STYLES.find((entry) => entry.id === id);
  if (!descriptor) {
    throw new PixelCompileError([
      {
        code: 'PIXEL_STYLE_UNKNOWN',
        severity: 'error',
        path: 'palette.extensions["pxs.shading2d"].defaultOutlineStyle',
        message: `unknown 2D outline style "${String(id)}"`,
      },
    ]);
  }
  return { id, descriptor };
}

interface BatchPlan {
  batch: RenderBatch2DDef;
  draws: Array<{ slot: string; cells: PlacedCell[] }>;
}

export function compilePixelCharacter(bundle: CharacterBundle, options: PixelCompileOptions = {}): PixelCharacter {
  const validation = validateBundle(bundle);
  if (!validation.ok) throw new PixelCompileError(validation.issues);
  const style = styleFor(bundle.palette);
  const capabilities = validateCapabilities(bundle, 'pxs-2d', style.descriptor);
  if (!capabilities.ok) throw new PixelCompileError(capabilities.issues);

  const rig = bundle.rig;
  const rig2d = rig.extensions?.['pxs.rig2d'] as PxsRig2DExtension | undefined;
  if (!rig2d || !rig2d.defaultProjection || !Array.isArray(rig2d.batches)) {
    throw new PixelCompileError([
      {
        code: 'PIXEL_MISSING_RIG2D',
        severity: 'error',
        path: 'rig.extensions["pxs.rig2d"]',
        message: 'the Pixel compiler needs a pxs.rig2d extension with defaultProjection and batches',
      },
    ]);
  }
  const projection: Projection2D = rig2d.defaultProjection;
  const width = Math.floor(projection.cellWidth);
  const height = Math.floor(projection.cellHeight);
  const shading = bundle.palette.extensions?.['pxs.shading2d'] as PxsShading2DExtension | undefined;
  const ink: RGBA = shading?.ink ?? DEFAULT_INK;
  const motionScale = rig.motionScale ?? 1;
  const hideEquipment = options.hideEquipment === true;
  const facing = options.facing;
  const mirrors = facing !== undefined && rig2d.facingMirrors?.[facing] === true;

  const renderFrame = (actionId: string, state: ClipState): Uint8ClampedArray => {
    const action = bundle.actions[actionId];
    const actionTags = action.tags ?? [];

    const equipped = new Map<string, string>();
    for (const [slot, partId] of Object.entries(bundle.equipment)) {
      if (hideEquipment && rig.slots[slot]?.group !== 'body') continue;
      equipped.set(slot, partId);
    }
    const hiddenSlots = new Set<string>();
    for (const partId of equipped.values()) {
      for (const hidden of bundle.parts[partId]?.hidesSlots ?? []) hiddenSlots.add(hidden);
    }

    let layerOrder = 0;
    const plans: BatchPlan[] = [];
    for (const batch of rig2d.batches) {
      const policy: OutlinePolicy = batch.outlinePolicy ?? 'inherit';
      const draws: BatchPlan['draws'] = [];
      for (const slot of batch.slots) {
        const slotDef = rig.slots[slot];
        if (!slotDef) continue;
        if (hideEquipment && slotDef.group !== 'body') continue;
        if (hiddenSlots.has(slot)) continue;
        const transform = state.sockets[slotDef.socket];
        if (!transform || transform.hidden) continue;
        const override = transform.partOverride;
        if (override === null) continue;
        const partId = typeof override === 'string' ? override : equipped.get(slot);
        if (!partId) continue;
        const part = bundle.parts[partId];
        if (!part) continue;
        const pose = transform.pose ?? 'default';
        if (!isVisible(part, pose, actionTags, hideEquipment)) continue;
        const payload = part.representations['pxs-2d'] as Pxs2DRepresentation | undefined;
        if (!payload) continue;
        const cells = placePart({
          payload,
          pose,
          part,
          palette: bundle.palette,
          projection,
          pivot: socketPosition(rig, slotDef.socket),
          translate: transform.translate,
          motionScale,
          layerOrder,
          vfx: slotDef.group === 'vfx',
          ink,
          outlineEnabled: policy !== 'none',
          squareBottomCorners: batch.squareBottomCorners === true,
        });
        draws.push({ slot, cells });
      }
      if (draws.length > 0) layerOrder += 1;
      plans.push({ batch, draws });
    }

    // Target slot geometry: projected grid origin minus variant anchor, so the
    // limit is the grid's top row even when that row is blank.
    const targetBounds = (slot: string): { top: number; bottom: number } | null => {
      const slotDef = rig.slots[slot];
      if (!slotDef) return null;
      const transform = state.sockets[slotDef.socket];
      if (!transform || transform.hidden) return null;
      const override = transform.partOverride;
      if (override === null) return null;
      const partId = typeof override === 'string' ? override : equipped.get(slot);
      if (!partId) return null;
      const part = bundle.parts[partId];
      const payload = part?.representations['pxs-2d'] as Pxs2DRepresentation | undefined;
      if (!payload) return null;
      const { anchor, grid } = variantOf(payload, transform.pose ?? 'default');
      const { py } = projectPoint(projection, socketPosition(rig, slotDef.socket), transform.translate, motionScale);
      const top = py - anchor[1];
      return { top, bottom: top + grid.length - 1 };
    };

    for (const plan of plans) {
      const rule = plan.batch.clipRule;
      if (!rule) continue;
      const targetDef = rig.slots[rule.targetSlot];
      const targetTransform = targetDef ? state.sockets[targetDef.socket] : undefined;
      if (targetTransform?.partOverride !== undefined && rule.disableWhenTargetOverridden !== false) continue;
      const bounds = targetBounds(rule.targetSlot);
      if (!bounds) continue;
      const limit = rule.edge === 'top' ? bounds.top : bounds.bottom;
      for (const draw of plan.draws) {
        if (draw.slot === rule.targetSlot) continue;
        draw.cells = draw.cells.filter((cell) => (rule.edge === 'top' ? cell.y <= limit : cell.y >= limit));
      }
    }

    const buffer = createBuffer(width, height);
    if (style.id === 'classic_ink') {
      for (const plan of plans) {
        const policy: OutlinePolicy = plan.batch.outlinePolicy ?? 'inherit';
        const batchBuffer = createBuffer(width, height);
        for (const draw of plan.draws) for (const cell of draw.cells) setCell(batchBuffer, cell);
        if (policy !== 'none') inkBatch(batchBuffer, ink);
        blitBuffer(batchBuffer, buffer);
      }
    } else {
      const styleId = style.id;
      for (const plan of plans) {
        const policy: OutlinePolicy = plan.batch.outlinePolicy ?? 'inherit';
        if (policy === 'separate') {
          const batchBuffer = createBuffer(width, height);
          for (const draw of plan.draws) for (const cell of draw.cells) setCell(batchBuffer, cell);
          inkSilhouette(batchBuffer, styleId, ink);
          for (const cell of batchBuffer.cells) if (cell) cell.outlineable = false;
          blitBuffer(batchBuffer, buffer);
        } else {
          for (const draw of plan.draws) for (const cell of draw.cells) setCell(buffer, cell);
        }
      }
      inkSilhouette(buffer, styleId, ink);
      if (styleId === 'sel_out_unified') applySelOutAo(buffer);
    }

    const rgba = createFrameRgba(width, height);
    writeBuffer(buffer, rgba);
    if (mirrors) mirrorFrame(rgba, width, height);
    return rgba;
  };

  const frames: Record<string, PixelFrame[]> = {};
  const ordered: PixelFrame[] = [];
  for (const actionId of Object.keys(bundle.actions).sort()) {
    const action = bundle.actions[actionId];
    const clipId = facing === undefined ? action.clipId : resolveClipId(bundle, action, facing);
    const clip = bundle.clips[clipId];
    if (!clip) continue;
    const keyframes = (facing !== undefined ? clip.facingClips?.[facing] : undefined) ?? clip.frames;
    const output: PixelFrame[] = [];
    let elapsed = 0;
    for (let index = 0; index < keyframes.length; index += 1) {
      const durationMs = keyframes[index].durationMs;
      const state = sampleClipState(bundle, actionId, elapsed, facing);
      output.push({
        actionId,
        frameIndex: index,
        width,
        height,
        durationMs,
        rgba: renderFrame(actionId, state),
        state,
      });
      elapsed += durationMs;
    }
    frames[actionId] = output;
    ordered.push(...output);
  }

  return { atlas: packAtlas(ordered, width, height), frames, styleId: style.id };
}
