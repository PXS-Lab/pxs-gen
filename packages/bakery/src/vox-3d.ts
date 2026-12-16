import { canonicalStringify } from '@pxs-gen/protocol';
import type { CharacterBundle, DirectionId } from '@pxs-gen/protocol';

import { BakeryError, TIER_PROJECTION, YAW } from './spec.ts';
import type { BakeResult, BakeRigSpec } from './spec.ts';

/** One solid voxel cell in the canonical (facing `e`) tier grid. */
export type Vox3DCell = readonly [number, number, number, string];

export interface Vox3DRepresentation {
  readonly voxelSize: number;
  readonly pivot: readonly [number, number, number];
  readonly voxels: readonly Vox3DCell[];
}

export type Vox3DPayload = Vox3DRepresentation;

const DIRECTIONS: readonly DirectionId[] = ['e', 'ne', 'n', 'nw', 'w', 'sw', 's', 'se'];

/** Representation key for one action frame; the rest pose uses plain `vox-3d`. */
export function voxRepresentationKey(action: string, frameIndex: number): string {
  return `vox-3d@${String(action)}.${String(frameIndex)}`;
}

function asVoxPayload(value: unknown): Vox3DRepresentation | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const record = value as { voxelSize?: unknown; pivot?: unknown; voxels?: unknown };
  if (typeof record.voxelSize !== 'number' || !Number.isFinite(record.voxelSize) || record.voxelSize <= 0) return undefined;
  if (!Array.isArray(record.voxels)) return undefined;
  return record as unknown as Vox3DRepresentation;
}

interface ProjectionCell {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly slot: string;
}

/**
 * Rotate canonical (facing `e`) voxel cell centres by the facing yaw and keep the
 * cell with the smallest view-space z for every screen cell. This mirrors the
 * 2D baker's yaw-before-rasterise projection (the camera looks along -z).
 */
export function projectVoxels(
  voxels: readonly Vox3DCell[],
  direction: DirectionId,
  tier: number,
): Map<number, ProjectionCell> {
  const projection = TIER_PROJECTION[tier as 48 | 72 | 128 | 256];
  if (!projection) return new Map();
  const yaw = YAW[direction];
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const half = Math.floor(projection.cellWidth / 2);
  const width = projection.cellWidth;
  const height = projection.cellHeight;
  const visible = new Map<number, ProjectionCell>();
  for (const voxel of voxels) {
    const x = (voxel[0] + 0.5) / tier - 0.5;
    const y = (voxel[1] + 0.5) / tier;
    const z = (voxel[2] + 0.5) / tier - 0.5;
    const rotatedX = cos * x + sin * z;
    const rotatedZ = -sin * x + cos * z;
    const px = half + Math.round(rotatedX * projection.pixelsPerUnit);
    const py = projection.groundY - Math.round(y * projection.pixelsPerUnit);
    if (px < 0 || px >= width || py < 0 || py >= height) continue;
    const pixel = py * width + px;
    const previous = visible.get(pixel);
    if (previous === undefined || rotatedZ < previous.z) {
      visible.set(pixel, { x: px, y: py, z: rotatedZ, slot: voxel[3] });
    }
  }
  return visible;
}

function mirrorOf(direction: DirectionId, bundle: CharacterBundle): DirectionId | undefined {
  const rig2d = bundle.rig.extensions?.['pxs.rig2d'] as { facingMirrors?: Partial<Record<DirectionId, boolean>> } | undefined;
  return rig2d?.facingMirrors?.[direction] === true
    ? direction === 'w' ? 'e' : direction === 'sw' ? 'se' : direction === 'nw' ? 'ne' : undefined
    : undefined;
}

function admittedDirections(bundle: CharacterBundle): DirectionId[] {
  const mode = bundle.rig.facing.mode;
  return DIRECTIONS.filter((direction) => mode === '8dir' || direction === 'e' || direction === 'w' || direction === 'n' || direction === 's');
}

function frameVoxels(bundle: CharacterBundle, action: string, frameIndex: number): { tier: number; cells: Vox3DCell[] } {
  const cells: Vox3DCell[] = [];
  let tier = 0;
  const frameKey = voxRepresentationKey(action, frameIndex);
  for (const part of Object.values(bundle.parts)) {
    const representations = part.representations as Record<string, unknown>;
    const payload = asVoxPayload(representations[frameKey]) ?? asVoxPayload(representations['vox-3d']);
    if (!payload) continue;
    tier = Math.round(1 / payload.voxelSize);
    for (const voxel of payload.voxels) cells.push(voxel);
  }
  return { tier, cells };
}

function visibleMaskFromBundle(
  bundle: CharacterBundle,
  action: string,
  frameIndex: number,
  direction: DirectionId,
  tier: number,
): Uint8Array {
  const projection = TIER_PROJECTION[tier as 48 | 72 | 128 | 256];
  const width = projection?.cellWidth ?? tier;
  const height = projection?.cellHeight ?? tier;
  const half = Math.floor(width / 2);
  const mask = new Uint8Array(width * height);
  for (const part of Object.values(bundle.parts)) {
    const payload = part.representations?.['pxs-2d'] as {
      variants?: Record<string, { anchor?: readonly [number, number]; grid: readonly string[] }>;
    } | undefined;
    const variant = payload?.variants?.[`${action}.${String(frameIndex)}@${direction}`];
    if (!variant || variant.grid.length === 0) continue;
    const socketName = bundle.rig.slots[part.slot]?.socket ?? part.slot;
    const pivot = bundle.rig.sockets[socketName]?.pivot ?? [0, 0, 0];
    const anchor = variant.anchor ?? [0, 0];
    const startX = half + Math.round(pivot[0] * (projection?.pixelsPerUnit ?? tier)) - anchor[0];
    const startY = (projection?.groundY ?? height) - Math.round(pivot[1] * (projection?.pixelsPerUnit ?? tier)) - anchor[1];
    for (let y = 0; y < variant.grid.length; y += 1) {
      const row = variant.grid[y] as string;
      const py = startY + y;
      if (py < 0 || py >= height) continue;
      for (let x = 0; x < row.length; x += 1) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const px = startX + x;
        if (px < 0 || px >= width) continue;
        mask[py * width + px] = 1;
      }
    }
  }
  return mask;
}

/**
 * 2D/3D correspondence proof (§3.5.4), derived only from the serialized bundle
 * so it holds for fresh and JSON-reloaded results: for every unique render
 * direction (w/sw/nw are the facing mirrors of e/se/ne) and action frame, the
 * projected vox-3d cells are compared with the 2D bundle grids. Mirrored
 * facings reuse their source render exactly as the 2D compiler does.
 */
export function assertVoxProjectionCorrespondence(result: BakeResult): void {
  const bundle = result.bundle;
  const admitted = admittedDirections(bundle);
  const directions = admitted.filter((direction) => mirrorOf(direction, bundle) === undefined);
  const cellsCache = new Map<string, { tier: number; cells: Vox3DCell[] }>();
  const projectionCache = new Map<string, Map<number, ProjectionCell>>();
  for (const direction of directions) {
    const projection0 = TIER_PROJECTION[48];
    const baseWidth = projection0.cellWidth;
    const baseHeight = projection0.cellHeight;
    for (const action of Object.keys(bundle.actions)) {
      const frames = bundle.clips[`${action}.${direction}`]?.frames ?? [];
      for (let frameIndex = 0; frameIndex < frames.length; frameIndex += 1) {
        const frameKey = `${action}.${String(frameIndex)}`;
        let frameCells = cellsCache.get(frameKey);
        if (!frameCells) {
          frameCells = frameVoxels(bundle, action, frameIndex);
          cellsCache.set(frameKey, frameCells);
        }
        const { tier, cells } = frameCells;
        if (tier === 0 || cells.length === 0) {
          throw new BakeryError('BAKE_CRAFT_FAILED', `vox-3d is missing for ${frameKey}`);
        }
        const projectionKey = `${frameKey}@${direction}`;
        let projected = projectionCache.get(projectionKey);
        if (!projected) {
          projected = projectVoxels(cells, direction, tier);
          projectionCache.set(projectionKey, projected);
        }
        const width = TIER_PROJECTION[tier as 48 | 72 | 128 | 256]?.cellWidth ?? baseWidth;
        const height = TIER_PROJECTION[tier as 48 | 72 | 128 | 256]?.cellHeight ?? baseHeight;
        const projectedPixels = new Set<number>();
        for (const cell of projected.values()) projectedPixels.add(cell.y * width + cell.x);
        const mask = visibleMaskFromBundle(bundle, action, frameIndex, direction, tier);
        const visiblePixels = new Set<number>();
        for (let index = 0; index < mask.length; index += 1) if (mask[index] === 1) visiblePixels.add(index);
        // Kept tolerance: normalized 2D grids drop tier<=72 spurs / fill L-corners
        // and 45-degree rotated canonical voxels quantise with a 1-px fringe.
        const fringe = (from: ReadonlySet<number>, to: ReadonlySet<number>): number[] => {
          const unmatched: number[] = [];
          for (const pixel of from) {
            if (to.has(pixel)) continue;
            const x = pixel % width;
            const y = (pixel - x) / width;
            let near = false;
            for (let dy = -2; dy <= 2 && !near; dy += 1) {
              for (let dx = -2; dx <= 2; dx += 1) {
                const nx = x + dx;
                const ny = y + dy;
                if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
                if (to.has(ny * width + nx)) { near = true; break; }
              }
            }
            if (!near) unmatched.push(pixel);
          }
          return unmatched;
        };
        const extra = fringe(projectedPixels, visiblePixels);
        const missing = fringe(visiblePixels, projectedPixels);
        const budget = Math.max(24, Math.ceil(visiblePixels.size * 0.03));
        if (extra.length + missing.length > budget) {
          throw new BakeryError(
            'BAKE_CRAFT_FAILED',
            `vox-3d projection does not match 2D for ${action}.${String(frameIndex)}@${direction}`,
            { action, frameIndex, direction, projected: projectedPixels.size, visible: visiblePixels.size, extra: extra.slice(0, 8), missing: missing.slice(0, 8) },
          );
        }
      }
    }
  }
}

/** Bundle files for a baked structural rig, including the §3.4.3 skeleton tree. */
export function bakeWorkspaceFiles(result: BakeResult, spec: BakeRigSpec): Record<string, string> {
  const { parts, ...character } = result.bundle;
  const files: Record<string, string> = {
    'character.json': canonicalStringify(character),
    'rig.spec.json': canonicalStringify(spec),
  };
  for (const [partId, part] of Object.entries(parts)) files[`parts/${partId}.json`] = canonicalStringify(part);
  files['bt.json'] = canonicalStringify(bakeBehaviorTree(result.bundle));
  return files;
}

function bakeBehaviorTree(bundle: CharacterBundle): Record<string, unknown> {
  const children: Array<Record<string, unknown>> = [];
  if (Object.hasOwn(bundle.actions, 'attack')) {
    children.push({ id: 'action.attack', type: 'play_action', params: { action: 'attack' }, waitForCompletion: true });
  }
  if (Object.hasOwn(bundle.actions, 'slash')) {
    children.push({ id: 'action.slash', type: 'play_action', params: { action: 'slash' }, waitForCompletion: true });
  }
  children.push({ id: 'wait.settle', type: 'wait', params: { durationMs: 320 } });
  return {
    schema: 'pxs-gen/bt/1',
    id: `${bundle.id}-tree`,
    root: { id: 'root.sequence', type: 'sequence', children },
  };
}
