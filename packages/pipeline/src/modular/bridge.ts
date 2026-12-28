import { encodeRigIndices } from '@pxs-gen/runtime';

import { SIDE_CHIBI_64_ACTION_PRESETS } from '../action-presets.ts';
import { buildPaletteLuts, quantizeToIndexed, type SemanticGroup } from '../indexed-palette.ts';
import type { FrameSockets, SocketPose } from '../ik-emitter.ts';
import { getRigProfile, type ActionWeaponSocket } from '../rig-profile.ts';
import {
  serializeIndexed,
  type RigCharacterBundle,
  type RigTelemetry,
  type SerializedActionSingle,
  type SerializedIndexedLayer,
  type SerializedLayerSet,
  type SerializedOutfitInfo,
} from '../rig-pipeline.ts';
import {
  compileModularCharacter,
  resolveRecipeLayerAnchors,
  type ModularRenderOptions,
} from './renderer.ts';
import type {
  CharacterRecipe,
  CompiledModularAnimation,
  LayerGroupId,
  ModularAssetRegistry,
  RenderedFrame,
} from './types.ts';

export interface ModularCompileOptions extends ModularRenderOptions {
  /** Override output bundle id (defaults to recipe.id). */
  id?: string;
  /** Filter or override recipe.animations list. */
  actions?: readonly string[];
  /** Optional outfit id wrapper (defaults to 'modular_default' when equipment is present, or omitted if 'none'). */
  outfitId?: string;
  /** Optional outfit display label. */
  outfitLabel?: string;
  /** Palette color cap (clamped 8..24, default 24). */
  maxColors?: number;
}

function measureFrameBounds(frame: RenderedFrame): { w: number; h: number; y0: number; y1: number; footY: number | null } {
  let minX = frame.width;
  let maxX = -1;
  let minY = frame.height;
  let maxY = -1;
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      if (frame.rgba[(y * frame.width + x) * 4 + 3]! >= 128) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) {
    return { w: 0, h: 0, y0: 0, y1: 0, footY: null };
  }
  return {
    w: maxX - minX + 1,
    h: maxY - minY + 1,
    y0: minY,
    y1: maxY,
    footY: maxY,
  };
}

function buildStripRgba(frames: readonly RenderedFrame[], cell: number): Uint8Array {
  const width = frames.length * cell;
  const strip = new Uint8Array(width * cell * 4);
  for (let f = 0; f < frames.length; f++) {
    const frame = frames[f]!;
    const srcW = Math.min(frame.width, cell);
    const srcH = Math.min(frame.height, cell);
    const xOff = f * cell + Math.floor((cell - srcW) / 2);
    const yOff = Math.floor((cell - srcH) / 2);
    for (let y = 0; y < srcH; y++) {
      for (let x = 0; x < srcW; x++) {
        const sOff = (y * frame.width + x) * 4;
        const dOff = ((yOff + y) * width + (xOff + x)) * 4;
        strip[dOff] = frame.rgba[sOff]!;
        strip[dOff + 1] = frame.rgba[sOff + 1]!;
        strip[dOff + 2] = frame.rgba[sOff + 2]!;
        strip[dOff + 3] = frame.rgba[sOff + 3]!;
      }
    }
  }
  return strip;
}

function deriveModularFrameSockets(
  recipe: CharacterRecipe,
  anim: CompiledModularAnimation,
): FrameSockets[] {
  const anchors = resolveRecipeLayerAnchors(recipe);
  const motionScale = recipe.animationMotionScale ?? (recipe.rigProfile === 'large' ? 1.5 : 1);
  const originX = Math.floor(recipe.cellWidth / 2);
  const originY = recipe.groundY;

  const pos = (frameIndex: number, group: LayerGroupId): { x: number; y: number } => {
    const base = anchors[group];
    const t = anim.spec.frames[frameIndex]?.layers[group];
    return {
      x: originX + base.x + Math.round((t?.dx ?? 0) * motionScale),
      y: originY + base.y + Math.round((t?.dy ?? 0) * motionScale),
    };
  };

  return anim.frames.map((_, frameIndex) => {
    const head = pos(frameIndex, 'head');
    const torso = pos(frameIndex, 'torso');
    const weapon = pos(frameIndex, 'weapon');
    const offhand = pos(frameIndex, 'offhand');
    const cape = pos(frameIndex, 'cape');

    const makePose = (x: number, y: number, z: number, layer: 'front' | 'back'): SocketPose => ({
      x,
      y,
      z,
      angleDeg: 0,
      layer,
    });

    return {
      frame: frameIndex,
      sockets: {
        hand_R: makePose(weapon.x, weapon.y, 1, 'front'),
        hand_L: makePose(offhand.x, offhand.y, -1, 'back'),
        weapon_float: makePose(weapon.x + 6, head.y - 6, 1, 'front'),
        head_top: makePose(head.x, head.y - 9, 1, 'front'),
        neck: makePose(torso.x, torso.y - 4, 1, 'front'),
        mouth: makePose(head.x + 2, head.y + 1, 1, 'front'),
        back: makePose(cape.x - 4, cape.y, -1, 'back'),
      },
    };
  });
}

function sliceIndexedFrameLayer(
  stripIndices: Uint8Array,
  stripWidth: number,
  cell: number,
  frameIndex: number,
  transparentIndex: number,
): SerializedIndexedLayer {
  const frameBuf = new Uint8Array(cell * cell);
  const x0 = frameIndex * cell;
  for (let y = 0; y < cell; y++) {
    const rowStart = y * stripWidth + x0;
    frameBuf.set(stripIndices.subarray(rowStart, rowStart + cell), y * cell);
  }
  const encoded = encodeRigIndices(frameBuf, 'rle-b64/1');
  return {
    width: cell,
    height: cell,
    transparentIndex,
    indices: encoded.data,
    codec: encoded.codec,
  };
}

/**
 * Compiles a PixelEngine modular character recipe directly into a zero-ghosting
 * `pxs-rig-character/1` bundle compatible with PXS Studio, preview, and export.
 */
export function compileModularToRigBundle(
  recipe: CharacterRecipe,
  registry: ModularAssetRegistry,
  options: ModularCompileOptions = {},
): RigCharacterBundle {
  const effectiveRecipe: CharacterRecipe = options.actions && options.actions.length > 0
    ? { ...recipe, animations: [...options.actions] }
    : recipe;

  const profile = getRigProfile('side_chibi_64');
  const cell = profile.cell;
  const compiled = compileModularCharacter(effectiveRecipe, registry, options);

  const hasEquip = !options.hideEquipment && Object.values(effectiveRecipe.equipment).some(Boolean);
  const outfitId = options.outfitId === 'none'
    ? undefined
    : (options.outfitId ?? (hasEquip ? 'modular_outfit' : undefined));
  const outfitLabel = options.outfitLabel ?? (outfitId ? effectiveRecipe.name : undefined);

  const actions: Record<string, SerializedActionSingle> = {};
  const extraction: RigTelemetry['extraction'] = {};

  let totalColors = 0;
  let maxMse = 0;
  let maxError = 0;
  const groupCounts: Record<SemanticGroup, number> = {
    hair: 0,
    skin: 0,
    outfit: 0,
    accent: 0,
    outline: 0,
  };

  for (const anim of compiled.animations) {
    const stripRgba = buildStripRgba(anim.frames, cell);
    const stripWidth = anim.frames.length * cell;
    const indexed = quantizeToIndexed(stripRgba, stripWidth, cell, {
      colors: options.maxColors ?? 24,
    });
    const luts = buildPaletteLuts(indexed);
    const serializedStrip = serializeIndexed(indexed, luts, 'rle-b64/1');
    const avgDurationMs = Math.max(
      16,
      Math.round(anim.frames.reduce((sum, f) => sum + f.durationMs, 0) / Math.max(1, anim.frames.length)),
    );
    const preset = SIDE_CHIBI_64_ACTION_PRESETS[anim.id];
    const weaponSocket: ActionWeaponSocket =
      preset?.weaponSocket ?? (anim.id.startsWith('attack') ? 'hand_R' : 'weapon_float');

    let outfits: Record<string, SerializedLayerSet> | undefined;
    if (outfitId) {
      const palette = indexed.palette.map((e) => e.rgb);
      const groups = indexed.palette.map((e) => e.group);
      const frames: SerializedIndexedLayer[] = anim.frames.map((_, frameIndex) =>
        sliceIndexedFrameLayer(indexed.indices, stripWidth, cell, frameIndex, indexed.transparentIndex),
      );
      outfits = {
        [outfitId]: {
          transparentIndex: indexed.transparentIndex,
          palette,
          groups,
          luts,
          frames,
        },
      };
    }

    actions[anim.id] = {
      id: anim.id,
      frameDurationMs: avgDurationMs,
      loop: anim.loop,
      weaponSocket,
      ...(preset?.taxonomy ? { taxonomy: preset.taxonomy } : {}),
      strip: serializedStrip,
      ...(outfits ? { outfits } : {}),
      sockets: deriveModularFrameSockets(effectiveRecipe, anim),
    };

    extraction[anim.id] = {
      leak_pct: 0,
      var_score: 0,
      floatingFootAlert: false,
      frames: anim.frames.map((frame, index) => ({
        frame: index,
        ...measureFrameBounds(frame),
      })),
    };

    totalColors = Math.max(totalColors, indexed.telemetry.colors);
    maxMse = Math.max(maxMse, indexed.telemetry.mse);
    maxError = Math.max(maxError, indexed.telemetry.maxError);
    for (const entry of indexed.palette) {
      groupCounts[entry.group] = Math.max(groupCounts[entry.group], 1);
    }
  }

  const outfitsCatalog: Record<string, SerializedOutfitInfo> = {};
  if (outfitId) {
    outfitsCatalog[outfitId] = {
      id: outfitId,
      label: outfitLabel ?? outfitId,
      composition: 'complete',
    };
  }

  return {
    schemaVersion: 'pxs-rig-character/1',
    id: options.id ?? effectiveRecipe.id,
    profile: profile.id,
    cell: profile.cell,
    viewport: {
      width: profile.viewport.width,
      height: profile.viewport.height,
      baseOffsetY: profile.viewport.baseOffsetY,
    },
    actions,
    weapons: {},
    hats: {},
    outfits: outfitsCatalog,
    ...(outfitId ? { defaultOutfit: outfitId } : {}),
    telemetry: {
      extraction,
      gear: {},
      palette: {
        colors: totalColors,
        mse: maxMse,
        maxError,
        groups: groupCounts,
      },
    },
  };
}
