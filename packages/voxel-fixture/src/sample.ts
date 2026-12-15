import { createHash } from 'node:crypto';

import {
  BACKEND_CAPABILITIES,
  RENDER_STYLES,
  sampleClipState,
  validateBundle,
  validateCapabilities,
} from '@pxs-gen/protocol';
import type {
  CharacterBundle,
  ClipState,
  DirectionId,
  PartAsset,
  PxsPbr3DExtension,
  PxsRig3DExtension,
  RGBA,
  Vec3,
} from '@pxs-gen/protocol';

import { socketPose, socketTransform, transformPoint } from './transforms.ts';

export type VoxelTuple = [number, number, number, number, number, number, number];

export interface VoxelSample {
  state: ClipState;
  voxels: VoxelTuple[];
  sampleSha256: string;
}

type VoxelEntry = [number, number, number, string];

interface Vox3DVariant {
  pivot?: Vec3;
  voxelSize?: number;
  voxels?: VoxelEntry[];
}

interface Vox3DPayload extends Vox3DVariant {
  variants?: Record<string, Vox3DVariant>;
}

function assertVoxelBundle(bundle: CharacterBundle): void {
  const validation = validateBundle(bundle);
  if (!validation.ok) {
    throw new Error(`voxel sample refused: ${validation.issues.map((issue) => issue.code).join(', ')}`);
  }
  const backend = BACKEND_CAPABILITIES['vox-3d'].backend;
  const style = RENDER_STYLES.find(
    (entry) => entry.id === 'pbr' && entry.supportedBackends.includes(backend),
  );
  if (!style) throw new Error('voxel sample refused: no vox-3d render style');
  const capabilities = validateCapabilities(bundle, backend, style);
  if (!capabilities.ok) {
    throw new Error(`voxel sample refused: ${capabilities.issues.map((issue) => issue.code).join(', ')}`);
  }
}

function visibleAtPose(
  part: PartAsset,
  pose: string,
  actionTags: readonly string[],
  hideEquipment: boolean,
): boolean {
  const predicate = part.visibility;
  if (!predicate) return true;
  if (predicate.hideWhenEquipmentHidden === true && hideEquipment) return false;
  if (
    predicate.whenActionTags &&
    predicate.whenActionTags.length > 0 &&
    !predicate.whenActionTags.some((tag) => actionTags.includes(tag))
  ) {
    return false;
  }
  if (predicate.poseIn && !predicate.poseIn.includes(pose)) return false;
  if (predicate.poseNotIn && predicate.poseNotIn.includes(pose)) return false;
  return true;
}

function clampByte(value: number): number {
  return Math.min(255, Math.max(0, value));
}

function shadedColor(bundle: CharacterBundle, part: PartAsset, material: string, pbr?: PxsPbr3DExtension): RGBA {
  const override = part.slotColorOverrides?.[material]?.baseColor;
  const base: RGBA = override ?? bundle.palette.slots[material]?.baseColor ?? [0, 0, 0, 0];
  if (pbr?.defaultShading === 'pbr') {
    const emissive = pbr.slotParams?.[material]?.emissive;
    if (emissive) {
      return [
        clampByte(base[0] + emissive[0]),
        clampByte(base[1] + emissive[1]),
        clampByte(base[2] + emissive[2]),
        base[3],
      ];
    }
  }
  return [base[0], base[1], base[2], base[3]];
}

export function sampleVoxelCharacter(
  bundle: CharacterBundle,
  actionId: string,
  elapsedMs: number,
  options: { facing?: DirectionId; hideEquipment?: boolean } = {},
): VoxelSample {
  assertVoxelBundle(bundle);
  const state = sampleClipState(bundle, actionId, elapsedMs, options.facing);
  const actionTags = bundle.actions[actionId]?.tags ?? [];
  const pbr = bundle.palette.extensions?.['pxs.pbr'] as PxsPbr3DExtension | undefined;
  const rig3d = bundle.rig.extensions?.['pxs.rig3d'] as PxsRig3DExtension | undefined;
  const sortOrder = rig3d?.transparentSortOrder ?? [];
  const hideEquipment = options.hideEquipment === true;

  const equipped = new Map<string, string>();
  for (const [slot, partId] of Object.entries(bundle.equipment)) {
    if (hideEquipment && bundle.rig.slots[slot]?.group !== 'body') continue;
    equipped.set(slot, partId);
  }
  const hiddenSlots = new Set<string>();
  for (const partId of equipped.values()) {
    for (const hidden of bundle.parts[partId]?.hidesSlots ?? []) hiddenSlots.add(hidden);
  }

  const draws: Array<{ slot: string; part: PartAsset; pose: string }> = [];
  const poseCache = new Map<string, string>();
  for (const slot of Object.keys(bundle.rig.slots).sort()) {
    const slotDef = bundle.rig.slots[slot];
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
    const pose = socketPose(bundle, state, slotDef.socket, poseCache);
    if (!visibleAtPose(part, pose, actionTags, hideEquipment)) continue;
    if (!part.representations['vox-3d']) continue;
    draws.push({ slot, part, pose });
  }

  const rank = (partId: string): number => {
    const index = sortOrder.indexOf(partId);
    return index === -1 ? sortOrder.length : index;
  };
  draws.sort((left, right) => {
    const leftRank = rank(left.part.id);
    const rightRank = rank(right.part.id);
    if (leftRank !== rightRank) return leftRank - rightRank;
    if (left.part.id !== right.part.id) return left.part.id < right.part.id ? -1 : 1;
    return left.slot < right.slot ? -1 : left.slot > right.slot ? 1 : 0;
  });

  const plans = draws.map((draw) => {
    const payload = draw.part.representations['vox-3d'] as Vox3DPayload;
    const variant = draw.pose === 'default' ? undefined : payload.variants?.[draw.pose];
    const entries = variant?.voxels ?? payload.voxels ?? [];
    const pivot = variant?.pivot ?? payload.pivot ?? [0, 0, 0];
    const voxelSize = variant?.voxelSize ?? payload.voxelSize ?? 1;
    if (!(voxelSize > 0)) throw new Error(`voxel sample refused: invalid voxelSize on part "${draw.part.id}"`);
    return { draw, entries, pivot, voxelSize };
  });
  const canonicalVoxelSize = plans.length === 0 ? 1 : plans.reduce((min, plan) => Math.min(min, plan.voxelSize), Number.POSITIVE_INFINITY);

  const cellColor = new Map<string, RGBA>();
  for (const { draw, entries, pivot, voxelSize } of plans) {
    const slotDef = bundle.rig.slots[draw.slot];
    const world = socketTransform(bundle, state, slotDef.socket);
    for (const [vx, vy, vz, material] of entries) {
      const local: Vec3 = [
        pivot[0] + vx * voxelSize,
        pivot[1] + vy * voxelSize,
        pivot[2] + vz * voxelSize,
      ];
      const rotated = transformPoint(world.linear, local);
      const point: Vec3 = [
        rotated[0] + world.translation[0],
        rotated[1] + world.translation[1],
        rotated[2] + world.translation[2],
      ];
      const cell: Vec3 = [
        Math.round(point[0] / canonicalVoxelSize),
        Math.round(point[1] / canonicalVoxelSize),
        Math.round(point[2] / canonicalVoxelSize),
      ];
      cellColor.set(`${cell[0]},${cell[1]},${cell[2]}`, shadedColor(bundle, draw.part, material, pbr));
    }
  }

  const voxels: VoxelTuple[] = [];
  for (const [key, color] of cellColor) {
    const [x, y, z] = key.split(',').map(Number);
    voxels.push([x, y, z, color[0], color[1], color[2], color[3]]);
  }
  voxels.sort((left, right) => left[0] - right[0] || left[1] - right[1] || left[2] - right[2]);
  const sampleSha256 = createHash('sha256').update(JSON.stringify(voxels)).digest('hex');
  return { state, voxels, sampleSha256 };
}
