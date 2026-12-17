import {
  ACTION_LIBRARY,
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  GENERIC_VFX_IDS,
  LAYER_GROUPS,
  SLOT_ANCHORS,
  resolvePose,
  resolveV2Bundle,
  type CharacterSlot,
  type LayerGroup,
  type PoseVariant,
  type PresetActionId,
  type ResolvedBundle,
  type ResolvedFrame,
  type V2Bundle,
  type V2Part,
} from '@pxs-gen/protocol';

export interface PreviewOptions {
  mode: 'single' | 'inspect';
  partId?: string;
  actionId?: string;
  frameIndex?: number;
  scale?: number;
  facing?: 'e' | 'w';
  hideEquipment?: boolean;
  overlays?: { ground?: boolean; center?: boolean; anchors?: boolean };
}

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface SpatialManifest {
  schema: 'pxs-gen/spatial-manifest/2.0';
  revision: number;
  mode: PreviewOptions['mode'];
  scale: number;
  width: number;
  height: number;
  canvas: 64;
  groundY: 50;
  cellWidth: number;
  cellHeight: number;
  actionId: string | null;
  frameIndex: number | null;
  elapsedMs: number | null;
  facing: 'e' | 'w';
  mirrored: boolean | null;
  frames: Record<string, Array<{ x: number; y: number }>>;
  partAnchorPx: Record<string, { x: number; y: number; cell: [number, number] }>;
  occupiedBBoxPx: { frame: Rect | null; parts: Record<string, Rect> };
}

export interface PreviewResult {
  png: Uint8Array;
  width: number;
  height: number;
  manifest: SpatialManifest;
}

interface PartEntry {
  slot: CharacterSlot | 'vfx';
  part: V2Part;
}

// Mirrors the compiler's slot-to-layer mapping for the supplied parts reported by manifests.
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

export function occupiedRect(width: number, height: number, rgba: Uint8Array | Uint8ClampedArray): Rect | null {
  let x0 = width;
  let y0 = height;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (rgba[(y * width + x) * 4 + 3] === 0) continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x + 1);
      y1 = Math.max(y1, y + 1);
    }
  }
  return x1 > x0 && y1 > y0 ? { x0, y0, x1, y1 } : null;
}

function suppliedEffectiveParts(bundle: V2Bundle, hideEquipment: boolean): PartEntry[] {
  const parts: PartEntry[] = [];
  for (const slot of BODY_SLOTS) {
    const supplied = bundle.parts[slot];
    if (supplied) parts.push({ slot, part: supplied });
  }
  if (!hideEquipment) {
    for (const slot of EQUIPMENT_SLOTS) {
      const supplied = bundle.parts[slot];
      if (supplied && bundle.equipment[slot] === supplied.id) parts.push({ slot, part: supplied });
    }
    if (bundle.vfxParts && bundle.vfx) {
      for (const vfxId of GENERIC_VFX_IDS) {
        const partId = bundle.vfx[vfxId];
        const part = partId ? bundle.vfxParts[partId] : undefined;
        if (part) parts.push({ slot: 'vfx', part });
      }
    }
  }
  return parts;
}

function visiblePartsResolved(
  bundle: V2Bundle,
  resolved: ResolvedBundle,
  actionId: string,
  hideEquipment: boolean,
): PartEntry[] {
  const action = resolved.actions[actionId];
  if (!action) return [];
  const isPreset = action.preset;
  const preset = isPreset ? ACTION_LIBRARY[actionId as PresetActionId] : undefined;
  const selectedLayers = new Set<LayerGroup>(
    isPreset
      ? LAYER_GROUPS
      : (bundle.actionExtensions?.find((extension) => extension.id === actionId)?.layers ?? LAYER_GROUPS),
  );
  const isAttack = isPreset ? (preset?.tags.includes('attack') ?? false) : true;
  const eligibleVfx = isPreset ? new Set<string>(preset?.vfx ?? []) : null;
  const helmetEntry = suppliedEffectiveParts(bundle, false).find((entry) => entry.slot === 'helmet');
  const hideHair = !hideEquipment
    && selectedLayers.has('head')
    && helmetEntry?.part.hidesSlots?.includes('hair') === true;
  return suppliedEffectiveParts(bundle, hideEquipment).filter(({ slot, part }) => {
    if (!selectedLayers.has(SLOT_LAYER[slot])) return false;
    if (hideEquipment && !(BODY_SLOTS as readonly string[]).includes(slot)) return false;
    if (part.attackOnly === true && !isAttack) return false;
    if (slot === 'vfx' && eligibleVfx !== null) {
      if (!part.vfxId || !eligibleVfx.has(part.vfxId)) return false;
    }
    if (slot === 'hair' && hideHair) return false;
    return true;
  });
}

export function visibleParts(
  bundle: V2Bundle,
  options: { actionId: string; hideEquipment: boolean },
): PartEntry[] {
  const resolved = resolveV2Bundle(bundle);
  return visiblePartsResolved(bundle, resolved, options.actionId, options.hideEquipment);
}

export function mirrorCellX(x: number): number {
  return 63 - x;
}

interface PartGeometry {
  anchor: { x: number; y: number; cell: [number, number] };
  rect: Rect;
}

function partGeometryForCell(
  slot: CharacterSlot | 'vfx',
  part: V2Part,
  resolvedFrame: ResolvedFrame,
  mirrored: boolean,
  scale: number,
  cellX: number,
  cellY: number,
): PartGeometry | null {
  const slotAnchor = SLOT_ANCHORS[slot];
  const dx = resolvedFrame.dx ?? 0;
  const dy = resolvedFrame.dy ?? 0;
  const availability: Record<string, unknown> = { default: true };
  for (const pose of Object.keys(part.raster.poses ?? {})) availability[pose] = true;
  const used = resolvePose(resolvedFrame.pose, availability)?.used ?? 'default';
  const raster = used === 'default'
    ? part.raster.default
    : part.raster.poses?.[used as PoseVariant] ?? part.raster.default;
  const localX = 32 + slotAnchor[0] + dx - raster.anchor[0];
  const localY = 50 + slotAnchor[1] + dy - raster.anchor[1];
  let minCol = Number.POSITIVE_INFINITY;
  let minRow = Number.POSITIVE_INFINITY;
  let maxCol = Number.NEGATIVE_INFINITY;
  let maxRow = Number.NEGATIVE_INFINITY;
  for (let row = 0; row < raster.grid.length; row += 1) {
    for (let col = 0; col < raster.grid[row].length; col += 1) {
      const symbol = raster.grid[row][col];
      if (symbol === '.' || symbol === ' ') continue;
      minCol = Math.min(minCol, col);
      minRow = Math.min(minRow, row);
      maxCol = Math.max(maxCol, col + 1);
      maxRow = Math.max(maxRow, row + 1);
    }
  }
  if (!Number.isFinite(minCol)) return null;
  const anchorCellX = (mirrored ? mirrorCellX(localX) : localX) + cellX;
  const anchorCellY = localY + cellY;
  let x0 = localX + minCol;
  let x1 = localX + maxCol;
  if (mirrored) {
    const mirroredX0 = 64 - x1;
    const mirroredX1 = 64 - x0;
    x0 = mirroredX0;
    x1 = mirroredX1;
  }
  return {
    anchor: {
      x: anchorCellX * scale,
      y: anchorCellY * scale,
      cell: [anchorCellX, anchorCellY],
    },
    rect: {
      x0: (cellX + x0) * scale,
      y0: (cellY + localY + minRow) * scale,
      x1: (cellX + x1) * scale,
      y1: (cellY + localY + maxRow) * scale,
    },
  };
}

export function buildManifest(options: {
  bundle: V2Bundle;
  revision: number;
  mode: PreviewOptions['mode'];
  scale: number;
  width: number;
  height: number;
  actionId: string;
  frameIndex: number;
  facing: 'e' | 'w';
  frameRgba: Uint8Array | Uint8ClampedArray;
  hideEquipment: boolean;
  partId?: string;
  elapsedMs?: number;
}): SpatialManifest {
  const { bundle, revision, mode, scale, width, height, actionId, frameIndex, facing, frameRgba, hideEquipment, partId } = options;
  const resolved = resolveV2Bundle(bundle);
  const action = resolved.actions[actionId];
  if (!action) throw new Error(`action "${actionId}" is not resolved`);
  const resolvedFrame = action.frames[frameIndex];
  if (!resolvedFrame) throw new Error(`frame ${String(frameIndex)} is out of range for action "${actionId}"`);
  const mirrored = (facing === 'w') !== (resolvedFrame.flip === true);

  const partAnchorPx: SpatialManifest['partAnchorPx'] = {};
  const parts: Record<string, Rect> = {};
  for (const { slot, part } of visiblePartsResolved(bundle, resolved, actionId, hideEquipment)) {
    if (partId !== undefined && part.id !== partId) continue;
    const geometry = partGeometryForCell(slot, part, resolvedFrame, mirrored, scale, 0, 0);
    if (geometry === null) continue;
    partAnchorPx[part.id] = geometry.anchor;
    parts[part.id] = geometry.rect;
  }

  const occupied = occupiedRect(64, 64, frameRgba);
  return {
    schema: 'pxs-gen/spatial-manifest/2.0',
    revision,
    mode,
    scale,
    width,
    height,
    canvas: 64,
    groundY: 50,
    cellWidth: 64,
    cellHeight: 64,
    actionId,
    frameIndex,
    elapsedMs: options.elapsedMs ?? null,
    facing,
    mirrored,
    frames: {},
    partAnchorPx,
    occupiedBBoxPx: {
      frame: occupied === null ? null : {
        x0: occupied.x0 * scale,
        y0: occupied.y0 * scale,
        x1: occupied.x1 * scale,
        y1: occupied.y1 * scale,
      },
      parts,
    },
  };
}

export function buildInspectManifest(options: {
  bundle: V2Bundle;
  revision: number;
  scale: number;
  width: number;
  height: number;
  facing: 'e' | 'w';
  hideEquipment: boolean;
  partId?: string;
  frames: Record<string, Array<{ x: number; y: number }>>;
  occupied: Rect | null;
}): SpatialManifest {
  const resolved = resolveV2Bundle(options.bundle, ACTION_LIBRARY, { hideEquipment: options.hideEquipment });
  const actionIds = Object.keys(options.frames).sort();
  const partAnchorPx: SpatialManifest['partAnchorPx'] = {};
  const parts: Record<string, Rect> = {};
  let sheetMirrored: boolean | null = null;
  let mirroredKnown = false;
  let mirroredMixed = false;

  for (const actionId of actionIds) {
    const action = resolved.actions[actionId];
    if (!action) continue;
    const origins = options.frames[actionId];
    const visible = visiblePartsResolved(options.bundle, resolved, actionId, options.hideEquipment)
      .filter(({ part }) => options.partId === undefined || part.id === options.partId);
    for (let frameIndex = 0; frameIndex < origins.length; frameIndex += 1) {
      const resolvedFrame = action.frames[frameIndex];
      const origin = origins[frameIndex];
      if (!resolvedFrame || !origin) continue;
      const mirrored = (options.facing === 'w') !== (resolvedFrame.flip === true);
      if (!mirroredKnown) {
        sheetMirrored = mirrored;
        mirroredKnown = true;
      } else if (sheetMirrored !== mirrored) {
        mirroredMixed = true;
      }
      for (const { slot, part } of visible) {
        const geometry = partGeometryForCell(
          slot,
          part,
          resolvedFrame,
          mirrored,
          options.scale,
          origin.x,
          origin.y,
        );
        if (geometry === null) continue;
        if (!Object.hasOwn(partAnchorPx, part.id)) partAnchorPx[part.id] = geometry.anchor;
        const existing = parts[part.id];
        parts[part.id] = existing === undefined
          ? geometry.rect
          : {
            x0: Math.min(existing.x0, geometry.rect.x0),
            y0: Math.min(existing.y0, geometry.rect.y0),
            x1: Math.max(existing.x1, geometry.rect.x1),
            y1: Math.max(existing.y1, geometry.rect.y1),
          };
      }
    }
  }

  const occupied = options.occupied;
  return {
    schema: 'pxs-gen/spatial-manifest/2.0',
    revision: options.revision,
    mode: 'inspect',
    scale: options.scale,
    width: options.width,
    height: options.height,
    canvas: 64,
    groundY: 50,
    cellWidth: 64,
    cellHeight: 64,
    actionId: null,
    frameIndex: null,
    elapsedMs: null,
    facing: options.facing,
    mirrored: mirroredMixed ? null : sheetMirrored,
    frames: options.frames,
    partAnchorPx,
    occupiedBBoxPx: {
      frame: occupied === null ? null : {
        x0: occupied.x0 * options.scale,
        y0: occupied.y0 * options.scale,
        x1: occupied.x1 * options.scale,
        y1: occupied.y1 * options.scale,
      },
      parts,
    },
  };
}
