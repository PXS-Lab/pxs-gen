/**
 * Structural diagnostics derived from frozen base metadata and composed alpha.
 */

import {
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  HUMANOID_64_BASE,
  SLOT_ANCHORS,
  type BodySlot,
  type CharacterSlot,
  type JointId,
  type LayerGroup,
  type PoseVariant,
} from '@pxs-gen/protocol';

import type { V2Character } from './compile.ts';
import type { V2FallbackSource, V2PlacedCell } from './composit.ts';

const CANVAS = 64;
const BASE = HUMANOID_64_BASE;

export type StructuralDiagnosticCode =
  | 'EDGE_OVERFLOW'
  | 'ANCHOR_DRIFT'
  | 'LAYER_CLIPPING'
  | 'DETACHED_LIMB'
  | 'POSE_MISSING'
  | 'EMPTY_FRAME';

export interface StructuralDiagnostic {
  code: StructuralDiagnosticCode;
  severity: 'error' | 'warning';
  actionId: string;
  frameIndex: number;
  path: string;
  details: Readonly<Record<string, unknown>>;
}

export interface PoseCoverage {
  requested: PoseVariant;
  resolved: PoseVariant;
  source: 'exact' | 'part' | 'base' | 'library';
  partIds: readonly string[];
}

export interface V2PartOutcome {
  slot: CharacterSlot | 'vfx';
  partId: string;
  sourcePath: string;
  requested: PoseVariant;
  resolved: PoseVariant;
  source: V2FallbackSource;
}

export interface V2AnchorDrift {
  slot: BodySlot;
  partId: string;
  sourcePath: string;
  anchor: readonly [number, number];
  baseAnchor: readonly [number, number];
}

export interface V2FrameDiagnosticInput {
  actionId: string;
  frameIndex: number;
  dx: number;
  dy: number;
  /** Layers hidden or absent for this action/frame; suppresses adjacency checks. */
  hiddenLayers?: readonly LayerGroup[];
  placed: readonly V2PlacedCell[];
  alpha: Uint8Array;
  outcomes: readonly V2PartOutcome[];
  anchorDrifts: readonly V2AnchorDrift[];
}

const CONTEXTS = new WeakMap<object, readonly V2FrameDiagnosticInput[]>();
const PROTECTED_JOINTS = ['shoulder_l', 'shoulder_r', 'hip_l', 'hip_r'] as const;
const JOINT_BODY_LAYERS: Readonly<Record<JointId, readonly LayerGroup[]>> = {
  neck: ['torso', 'head'],
  shoulder_l: ['torso', 'arms', 'head'],
  shoulder_r: ['torso', 'arms', 'head'],
  elbow_l: ['arms'],
  elbow_r: ['arms'],
  hip_l: ['torso', 'legs'],
  hip_r: ['torso', 'legs'],
  knee_l: ['legs'],
  knee_r: ['legs'],
};

function freezeDetails(details: Record<string, unknown>): Readonly<Record<string, unknown>> {
  for (const value of Object.values(details)) {
    if (Array.isArray(value)) Object.freeze(value);
  }
  return Object.freeze(details);
}

function pointKey(x: number, y: number): number {
  return y * CANVAS + x;
}

function inBounds(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < CANVAS && y < CANVAS;
}

function alphaAt(alpha: Uint8Array, x: number, y: number): boolean {
  return inBounds(x, y) && alpha[pointKey(x, y)] === 1;
}

function hasAlphaNeighbor(alpha: Uint8Array, x: number, y: number): boolean {
  return alphaAt(alpha, x + 1, y) || alphaAt(alpha, x - 1, y)
    || alphaAt(alpha, x, y + 1) || alphaAt(alpha, x, y - 1);
}

function reachable(alpha: Uint8Array, from: readonly [number, number], to: readonly [number, number]): boolean {
  if (from[0] === to[0] && from[1] === to[1]) return true;
  const visited = new Uint8Array(CANVAS * CANVAS);
  const queue: number[] = [pointKey(from[0], from[1])];
  visited[queue[0]] = 1;
  const target = pointKey(to[0], to[1]);
  for (let head = 0; head < queue.length; head += 1) {
    const index = queue[head];
    if (index === target) return true;
    const x = index % CANVAS;
    const y = Math.floor(index / CANVAS);
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
      if (!alphaAt(alpha, nx, ny)) continue;
      const next = pointKey(nx, ny);
      if (visited[next]) continue;
      visited[next] = 1;
      queue.push(next);
    }
  }
  return false;
}

function transform(point: readonly [number, number], dx: number, dy: number): readonly [number, number] {
  return [point[0] + dx, point[1] + dy];
}

function frozenBaseBodyAlpha(dx: number, dy: number): Map<string, Set<number>> {
  const map = new Map<string, Set<number>>();
  for (const slot of BODY_SLOTS) {
    const { grid, anchor } = BASE.bodyParts[slot].raster.default;
    const slotAnchor = SLOT_ANCHORS[slot];
    const originX = 32 + slotAnchor[0] + dx;
    const originY = 50 + slotAnchor[1] + dy;
    const set = new Set<number>();
    for (let row = 0; row < grid.length; row += 1) {
      const line = grid[row];
      for (let col = 0; col < line.length; col += 1) {
        const symbol = line[col];
        if (symbol === '.' || symbol === ' ') continue;
        const x = originX + col - anchor[0];
        const y = originY + row - anchor[1];
        if (inBounds(x, y)) set.add(pointKey(x, y));
      }
    }
    map.set(slot, set);
  }
  return map;
}

function compareDiagnostics(a: StructuralDiagnostic, b: StructuralDiagnostic): number {
  if (a.severity !== b.severity) return a.severity === 'error' ? -1 : 1;
  if (a.code !== b.code) return a.code < b.code ? -1 : 1;
  if (a.path !== b.path) return a.path < b.path ? -1 : 1;
  const ad = JSON.stringify(a.details);
  const bd = JSON.stringify(b.details);
  if (ad !== bd) return ad < bd ? -1 : 1;
  return 0;
}

export function computeFrameDiagnostics(input: V2FrameDiagnosticInput): StructuralDiagnostic[] {
  const { actionId, frameIndex, dx, dy, placed, alpha, outcomes, anchorDrifts, hiddenLayers } = input;
  const hiddenLayerSet = new Set(hiddenLayers ?? []);
  const diagnostics: StructuralDiagnostic[] = [];
  const push = (
    code: StructuralDiagnosticCode,
    severity: StructuralDiagnostic['severity'],
    path: string,
    details: Record<string, unknown>,
  ): void => {
    diagnostics.push({
      code,
      severity,
      actionId,
      frameIndex,
      path,
      details: freezeDetails(details),
    });
  };

  for (const outcome of outcomes) {
    if (outcome.source === 'exact') continue;
    push('POSE_MISSING', 'warning', `${outcome.sourcePath}/raster/poses/${outcome.requested}`, {
      slot: outcome.slot,
      partId: outcome.partId,
      requested: outcome.requested,
      resolved: outcome.resolved,
      source: outcome.source,
    });
  }

  for (const drift of anchorDrifts) {
    push('ANCHOR_DRIFT', 'error', `${drift.sourcePath}/raster`, {
      slot: drift.slot,
      partId: drift.partId,
      anchor: [...drift.anchor],
      baseAnchor: [...drift.baseAnchor],
      delta: [drift.anchor[0] - drift.baseAnchor[0], drift.anchor[1] - drift.baseAnchor[1]],
    });
  }

  for (const cell of placed) {
    if (inBounds(cell.x, cell.y)) continue;
    push('EDGE_OVERFLOW', 'error', `${cell.sourcePath}/raster`, {
      slot: cell.slot,
      partId: cell.partId,
      layer: cell.layer,
      x: cell.x,
      y: cell.y,
    });
  }

  const baseBodyAlpha = frozenBaseBodyAlpha(dx, dy);
  const equipmentCells = placed.filter((cell) =>
    (EQUIPMENT_SLOTS as readonly string[]).includes(cell.slot));
  for (const joint of PROTECTED_JOINTS) {
    const point = transform(BASE.protectedJoints[joint], dx, dy);
    if (!inBounds(point[0], point[1])) continue;
    const rule = BASE.protectedJointRules[joint];
    const key = pointKey(point[0], point[1]);
    for (const cell of equipmentCells) {
      if (cell.x !== point[0] || cell.y !== point[1]) continue;
      const layer: LayerGroup = cell.layer;
      if (rule.forbidden.includes(layer)) {
        push('LAYER_CLIPPING', 'error', `/base/protectedJoints/${joint}`, {
          joint,
          slot: cell.slot,
          partId: cell.partId,
          layer,
          point: [point[0], point[1]],
          rule: 'forbidden',
        });
      } else if (rule.conditional.includes(layer)) {
        const bodySlot = layer as CharacterSlot;
        const covered = baseBodyAlpha.get(bodySlot)?.has(key) ?? false;
        if (!covered) {
          push('LAYER_CLIPPING', 'error', `/base/protectedJoints/${joint}`, {
            joint,
            slot: cell.slot,
            partId: cell.partId,
            layer,
            point: [point[0], point[1]],
            rule: 'conditional',
          });
        }
      }
    }
  }

  for (let edgeIndex = 0; edgeIndex < BASE.jointAdjacency.length; edgeIndex += 1) {
    const [fromJoint, toJoint] = BASE.jointAdjacency[edgeIndex] as readonly [JointId, JointId];
    const bodyLayers = [...JOINT_BODY_LAYERS[fromJoint], ...JOINT_BODY_LAYERS[toJoint]];
    if (bodyLayers.some((layer) => hiddenLayerSet.has(layer))) continue;
    const fromPoint = transform(BASE.joints[fromJoint], dx, dy);
    const toPoint = transform(BASE.joints[toJoint], dx, dy);
    const fromOk = alphaAt(alpha, fromPoint[0], fromPoint[1])
      && hasAlphaNeighbor(alpha, fromPoint[0], fromPoint[1]);
    const toOk = alphaAt(alpha, toPoint[0], toPoint[1])
      && hasAlphaNeighbor(alpha, toPoint[0], toPoint[1]);
    let reason: string | null = null;
    if (!fromOk || !toOk) reason = 'endpoint';
    else if (!reachable(alpha, fromPoint, toPoint)) reason = 'gap';
    if (reason === null) continue;
    push('DETACHED_LIMB', 'error', `/base/jointAdjacency/${edgeIndex}`, {
      from: fromJoint,
      to: toJoint,
      fromPoint: [...fromPoint],
      toPoint: [...toPoint],
      reason,
    });
  }

  let anyAlpha = false;
  for (let index = 0; index < alpha.length; index += 1) {
    if (alpha[index] === 1) {
      anyAlpha = true;
      break;
    }
  }
  if (!anyAlpha) {
    push('EMPTY_FRAME', 'error', `/frames/${actionId}/${frameIndex}`, {});
  }

  const unique = new Map<string, StructuralDiagnostic>();
  for (const entry of diagnostics) {
    const key = `${entry.severity}\u0000${entry.code}\u0000${entry.path}\u0000${JSON.stringify(entry.details)}`;
    if (!unique.has(key)) unique.set(key, entry);
  }
  return [...unique.values()].sort(compareDiagnostics);
}

export function computeDiagnostics(inputs: readonly V2FrameDiagnosticInput[]): readonly StructuralDiagnostic[] {
  const all: StructuralDiagnostic[] = [];
  for (const input of inputs) all.push(...computeFrameDiagnostics(input));
  return Object.freeze(all);
}

export function registerDiagnosticContext(
  character: object,
  inputs: readonly V2FrameDiagnosticInput[],
): void {
  CONTEXTS.set(character, inputs);
}

export function diagnoseV2Character(character: V2Character): readonly StructuralDiagnostic[] {
  const inputs = CONTEXTS.get(character);
  if (!inputs) return character.diagnostics;
  return computeDiagnostics(inputs);
}
