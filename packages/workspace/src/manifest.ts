import { projectPoint, socketPosition } from '@pxs-gen/pixel';
import type { PixelFrame } from '@pxs-gen/pixel';
import { resolveClipId } from '@pxs-gen/protocol';
import type { CharacterBundle, ClipState, DirectionId, Pxs2DRepresentation } from '@pxs-gen/protocol';

export interface PreviewOptions {
  mode: 'single' | 'part_aligned' | 'inspect';
  partId?: string;
  actionId?: string;
  frameIndex?: number;
  scale?: number;
  facing?: DirectionId;
  hideEquipment?: boolean;
  overlays?: { ground?: boolean; center?: boolean; sockets?: boolean; anchors?: boolean; volumes?: boolean };
}

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface SpatialManifest {
  schema: 'pxs-gen/spatial-manifest/1';
  revision: number;
  mode: 'single' | 'part_aligned' | 'inspect';
  scale: number;
  width: number;
  height: number;
  cellMap: {
    cellWidth: number;
    cellHeight: number;
    groundY: number;
    pixelsPerUnit: number;
    origin: { x: number; y: number };
    actionId: string | null;
    frameIndex: number | null;
    elapsedMs: number | null;
    facing: DirectionId;
    mirrored: boolean;
    frames: Record<string, Array<{ x: number; y: number }>>;
  };
  socketsScreenPx: Record<string, { x: number; y: number }>;
  partAnchorPx: Record<string, { x: number; y: number; cell: [number, number] }>;
  occupiedBBoxPx: { frame: Rect | null; parts: Record<string, Rect> };
  volumesScreenRects: Array<{ id: string; kind: string; rect: Rect }>;
}

export interface PreviewResult {
  png: Uint8Array;
  width: number;
  height: number;
  manifest: SpatialManifest;
}

interface Projection {
  cellWidth: number;
  cellHeight: number;
  groundY: number;
  pixelsPerUnit: number;
}

export function pointToScreen(
  point: { x: number; y: number },
  projection: Projection,
  mirrored: boolean,
  scale: number,
): { x: number; y: number } {
  return {
    x: (mirrored ? projection.cellWidth - 1 - point.x : point.x) * scale,
    y: point.y * scale,
  };
}

export function rectToScreen(rect: Rect, projection: Projection, mirrored: boolean, scale: number): Rect {
  const cells = mirrored
    ? { x0: projection.cellWidth - rect.x1, y0: rect.y0, x1: projection.cellWidth - rect.x0, y1: rect.y1 }
    : rect;
  return { x0: cells.x0 * scale, y0: cells.y0 * scale, x1: cells.x1 * scale, y1: cells.y1 * scale };
}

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

function partGeometry(
  bundle: CharacterBundle,
  partId: string,
  state: ClipState,
  hideEquipment: boolean,
): { anchor: [number, number]; rect: Rect } | null {
  const projection = bundle.rig.extensions?.['pxs.rig2d'] as { defaultProjection: Projection } | undefined;
  const part = bundle.parts[partId];
  const payload = part?.representations['pxs-2d'] as Pxs2DRepresentation | undefined;
  if (!projection || !part || !payload?.grid) return null;
  const entry = Object.entries(bundle.equipment).find(([, equipped]) => equipped === partId);
  if (!entry) return null;
  const [slot, equipped] = entry;
  const slotDef = bundle.rig.slots[slot];
  if (!slotDef || (hideEquipment && slotDef.group !== 'body')) return null;
  const transform = state.sockets[slotDef.socket];
  if (!transform || transform.hidden || transform.partOverride === null) return null;
  const effectivePartId = typeof transform.partOverride === 'string' ? transform.partOverride : equipped;
  if (effectivePartId !== partId) return null;
  const pose = transform.pose ?? 'default';
  const variant = pose === 'default' ? undefined : payload.variants?.[pose];
  const grid = variant?.grid ?? payload.grid;
  const anchor = variant?.anchor ?? payload.anchor ?? [0, 0];
  const projected = projectPoint(projection.defaultProjection, socketPosition(bundle.rig, slotDef.socket), transform.translate, bundle.rig.motionScale ?? 1);
  const anchorX = projected.px - anchor[0];
  const anchorY = projected.py - anchor[1];
  let minCol = Number.POSITIVE_INFINITY;
  let minRow = Number.POSITIVE_INFINITY;
  let maxCol = Number.NEGATIVE_INFINITY;
  let maxRow = Number.NEGATIVE_INFINITY;
  for (let row = 0; row < grid.length; row += 1) {
    for (let col = 0; col < grid[row].length; col += 1) {
      const symbol = grid[row][col];
      if (symbol === '.' || symbol === ' ') continue;
      minCol = Math.min(minCol, col);
      minRow = Math.min(minRow, row);
      maxCol = Math.max(maxCol, col + 1);
      maxRow = Math.max(maxRow, row + 1);
    }
  }
  if (!Number.isFinite(minCol)) return null;
  return { anchor: [anchorX, anchorY], rect: { x0: anchorX + minCol, y0: anchorY + minRow, x1: anchorX + maxCol, y1: anchorY + maxRow } };
}

export function buildManifest(options: {
  bundle: CharacterBundle;
  revision: number;
  mode: PreviewOptions['mode'];
  scale: number;
  width: number;
  height: number;
  actionId: string;
  frameIndex: number;
  facing: DirectionId;
  frame: PixelFrame;
  frameRgba: Uint8Array | Uint8ClampedArray;
  hideEquipment: boolean;
  partId?: string;
  inspectFrames?: Record<string, Array<{ x: number; y: number }>>;
}): SpatialManifest {
  const { bundle, revision, mode, scale, width, height, actionId, frameIndex, facing, frame, frameRgba, hideEquipment, partId } = options;
  const rig2d = bundle.rig.extensions?.['pxs.rig2d'] as { defaultProjection: Projection; facingMirrors?: Partial<Record<DirectionId, boolean>> } | undefined;
  if (!rig2d) throw new Error('missing pxs.rig2d');
  const projection = rig2d.defaultProjection;
  const mirrored = rig2d.facingMirrors?.[facing] === true;
  const motionScale = bundle.rig.motionScale ?? 1;
  const projectedOrigin = projectPoint(projection, [0, 0, 0], undefined, motionScale);
  const origin = {
    x: mirrored ? projection.cellWidth - 1 - projectedOrigin.px : projectedOrigin.px,
    y: projectedOrigin.py,
  };
  const socketsScreenPx: SpatialManifest['socketsScreenPx'] = {};
  for (const socketId of Object.keys(bundle.rig.sockets)) {
    const projected = projectPoint(projection, socketPosition(bundle.rig, socketId), frame.state.sockets[socketId]?.translate, motionScale);
    socketsScreenPx[socketId] = pointToScreen({ x: projected.px, y: projected.py }, projection, mirrored, scale);
  }

  const partAnchorPx: SpatialManifest['partAnchorPx'] = {};
  const parts: Record<string, Rect> = {};
  const partIds = partId ? [partId] : Object.keys(bundle.parts).sort();
  for (const id of partIds) {
    const geometry = partGeometry(bundle, id, frame.state, hideEquipment);
    if (!geometry) continue;
    const screen = pointToScreen({ x: geometry.anchor[0], y: geometry.anchor[1] }, projection, mirrored, scale);
    partAnchorPx[id] = { ...screen, cell: [screen.x / scale, screen.y / scale] };
    parts[id] = rectToScreen(geometry.rect, projection, mirrored, scale);
  }

  const clip = bundle.clips[resolveClipId(bundle, bundle.actions[actionId], facing)];
  const facingFrames = clip.facingClips?.[facing] ?? clip.frames;
  const elapsedMs = facingFrames.slice(0, frameIndex).reduce((sum, entry) => sum + entry.durationMs, 0);
  const volumesScreenRects: SpatialManifest['volumesScreenRects'] = [];
  for (const volume of bundle.actions[actionId].volumes ?? []) {
    if (volume.startMs > elapsedMs || elapsedMs >= volume.endMs) continue;
    const translate = volume.socket === undefined ? undefined : frame.state.sockets[volume.socket]?.translate;
    const center = projectPoint(projection, volume.shape.center, translate, motionScale);
    const halfX = volume.shape.type === 'box' ? volume.shape.size[0] / 2 : volume.shape.radius;
    const halfY = volume.shape.type === 'box' ? volume.shape.size[1] / 2 : volume.shape.radius;
    const rect: Rect = {
      x0: Math.floor(center.px - halfX * projection.pixelsPerUnit),
      y0: Math.floor(center.py - halfY * projection.pixelsPerUnit),
      x1: Math.floor(center.px + halfX * projection.pixelsPerUnit),
      y1: Math.floor(center.py + halfY * projection.pixelsPerUnit),
    };
    volumesScreenRects.push({ id: volume.id, kind: volume.kind, rect: rectToScreen(rect, projection, mirrored, scale) });
  }

  return {
    schema: 'pxs-gen/spatial-manifest/1',
    revision,
    mode,
    scale,
    width,
    height,
    cellMap: {
      cellWidth: projection.cellWidth,
      cellHeight: projection.cellHeight,
      groundY: projection.groundY,
      pixelsPerUnit: projection.pixelsPerUnit,
      origin,
      actionId,
      frameIndex,
      elapsedMs,
      facing,
      mirrored,
      frames: options.inspectFrames ?? {},
    },
    socketsScreenPx,
    partAnchorPx,
    occupiedBBoxPx: {
      frame: (() => {
        const rect = occupiedRect(projection.cellWidth, projection.cellHeight, frameRgba);
        return rect === null ? null : rectToScreen(rect, projection, false, scale);
      })(),
      parts,
    },
    volumesScreenRects,
  };
}
