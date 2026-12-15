import { validateBehaviorTree } from '@pxs-gen/runtime';
import type { BehaviorTreeSpec } from '@pxs-gen/runtime';
import type { CharacterBundle, ClipKeyframe, DirectionId, PartAsset, Pxs2DRepresentation, RGBA } from '@pxs-gen/protocol';

import { decodeGridFromPng } from './png.ts';
import { WorkspaceError } from './transaction.ts';

export interface RegionPatch {
  row: number;
  col: number;
  rows: string[];
  variant?: string;
  boundsMode: 'strict' | 'clip';
  anchorDelta?: { x: number; y: number };
}

export type ClipFrameOp =
  | { op: 'insert_frame'; index: number; frame: ClipKeyframe; facing?: DirectionId }
  | { op: 'delete_frame'; index: number; facing?: DirectionId }
  | { op: 'reorder_frame'; from: number; to: number; facing?: DirectionId }
  | { op: 'set_duration'; index: number; durationMs: number; facing?: DirectionId };

export type WorkspaceOperation =
  | { kind: 'upsert_part'; part: PartAsset }
  | { kind: 'patch_part_region'; partId: string; patch: RegionPatch }
  | { kind: 'patch_part_anchor'; partId: string; delta: { x: number; y: number }; variant?: string }
  | { kind: 'patch_clip'; clipId: string; op: ClipFrameOp }
  | { kind: 'import_png'; partId: string; bytes: Uint8Array; symbols?: Record<string, RGBA> }
  | { kind: 'set_tree'; tree: BehaviorTreeSpec };

export interface TimeOffsetWarning {
  code: 'TIME_OFFSET_CHANGED';
  actionId: string;
  clipId: string;
  target: 'event' | 'volume';
  id: string;
  frameIndex: number;
  atMs: number;
  deltaMs: number;
}

export interface AppliedOperation {
  bundle: CharacterBundle;
  warnings: TimeOffsetWarning[];
  result: unknown;
  tree?: BehaviorTreeSpec;
}

function partPayload(bundle: CharacterBundle, partId: string): { part: PartAsset; payload: Pxs2DRepresentation } {
  const part = bundle.parts[partId];
  if (!part) throw new WorkspaceError('PART_MISSING', `part "${partId}" is not declared`);
  const payload = part.representations['pxs-2d'] as Pxs2DRepresentation | undefined;
  if (!payload) throw new WorkspaceError('PATCH_SHAPE', `part "${partId}" has no pxs-2d representation`);
  return { part, payload };
}

function integerDelta(delta: { x: number; y: number }): void {
  if (!Number.isSafeInteger(delta.x) || !Number.isSafeInteger(delta.y)) {
    throw new WorkspaceError('PATCH_SHAPE', 'anchor delta must contain safe integers');
  }
}

function applyAnchor(payload: Pxs2DRepresentation, variant: string | undefined, delta: { x: number; y: number }): void {
  const anchor: [number, number] = variant
    ? payload.variants?.[variant]?.anchor ?? payload.anchor ?? [0, 0]
    : payload.anchor ?? [0, 0];
  const next: [number, number] = [anchor[0] + delta.x, anchor[1] + delta.y];
  if (!Number.isSafeInteger(next[0]) || !Number.isSafeInteger(next[1])) {
    throw new WorkspaceError('VALIDATION_FAILED', 'anchor leaves integer range', {
      issues: [{ code: 'ANCHOR_SHAPE', severity: 'error', path: 'anchor', message: 'anchor must be a pair of safe integers' }],
    });
  }
  if (variant) {
    const target = payload.variants?.[variant];
    if (!target) throw new WorkspaceError('PATCH_SHAPE', `variant "${variant}" is not declared`);
    target.anchor = next;
  } else {
    payload.anchor = next;
  }
}

function patchRegion(bundle: CharacterBundle, operation: Extract<WorkspaceOperation, { kind: 'patch_part_region' }>): void {
  const { partId, patch } = operation;
  const { payload } = partPayload(bundle, partId);
  if (
    !Number.isSafeInteger(patch.row) ||
    !Number.isSafeInteger(patch.col) ||
    !Array.isArray(patch.rows) ||
    patch.rows.length === 0 ||
    !patch.rows.every((row) => typeof row === 'string') ||
    !patch.rows.every((row) => row.length === patch.rows[0].length)
  ) {
    throw new WorkspaceError('PATCH_SHAPE', 'patch rows must be a non-empty array of equal-length strings');
  }
  if (patch.boundsMode !== 'strict' && patch.boundsMode !== 'clip') {
    throw new WorkspaceError('PATCH_SHAPE', 'boundsMode must be strict or clip');
  }
  if (patch.anchorDelta) integerDelta(patch.anchorDelta);
  const variant = patch.variant;
  const target = variant ? payload.variants?.[variant] : undefined;
  if (variant && !target) throw new WorkspaceError('PATCH_SHAPE', `variant "${variant}" is not declared`);
  const grid = target?.grid ?? payload.grid;
  if (!grid) throw new WorkspaceError('PATCH_SHAPE', 'the effective grid is missing');
  const height = grid.length;
  const width = grid[0]?.length ?? 0;
  if (patch.boundsMode === 'strict') {
    for (let row = 0; row < patch.rows.length; row += 1) {
      for (let col = 0; col < patch.rows[row].length; col += 1) {
        const y = patch.row + row;
        const x = patch.col + col;
        if (x >= 0 && y >= 0 && x < width && y < height) continue;
        throw new WorkspaceError('PATCH_BOUNDS', `patch cell (${String(y)}, ${String(x)}) is outside the grid`, { row: y, col: x });
      }
    }
  }
  const next = [...grid];
  for (let row = 0; row < patch.rows.length; row += 1) {
    const y = patch.row + row;
    if (y < 0 || y >= height) continue;
    let line = next[y];
    for (let col = 0; col < patch.rows[row].length; col += 1) {
      const x = patch.col + col;
      if (x < 0 || x >= width) continue;
      const symbol = patch.rows[row][col];
      if (symbol === ' ') continue;
      line = `${line.slice(0, x)}${symbol === '!' ? '.' : symbol}${line.slice(x + 1)}`;
    }
    next[y] = line;
  }
  if (target) target.grid = next;
  else payload.grid = next;
  if (patch.anchorDelta) applyAnchor(payload, variant, patch.anchorDelta);
}

function startsOf(frames: readonly ClipKeyframe[]): number[] {
  const starts: number[] = [];
  let elapsed = 0;
  for (const frame of frames) {
    starts.push(elapsed);
    elapsed += frame.durationMs;
  }
  return starts;
}

function frameAt(starts: readonly number[], atMs: number): number {
  for (let index = starts.length - 1; index >= 0; index -= 1) {
    if (atMs >= starts[index]) return index;
  }
  return 0;
}

function clipWarnings(
  after: CharacterBundle,
  clipId: string,
  oldFrames: readonly ClipKeyframe[],
  newFrames: readonly ClipKeyframe[],
  firstChanged: number,
): TimeOffsetWarning[] {
  const oldStarts = startsOf(oldFrames);
  const newStarts = startsOf(newFrames);
  const boundary = oldStarts[firstChanged] ?? oldStarts[oldStarts.length - 1] ?? 0;
  const warnings: TimeOffsetWarning[] = [];
  for (const action of Object.values(after.actions)) {
    if (action.clipId !== clipId && !action.clipRules?.some((rule) => rule.clipId === clipId)) continue;
    const emit = (target: 'event' | 'volume', id: string, atMs: number): void => {
      if (atMs < boundary || oldFrames.length === 0 || newFrames.length === 0) return;
      const oldIndex = frameAt(oldStarts, atMs);
      const mapped = newFrames.indexOf(oldFrames[oldIndex]);
      const newIndex = mapped >= 0 ? mapped : Math.min(oldIndex, newFrames.length - 1);
      warnings.push({
        code: 'TIME_OFFSET_CHANGED',
        actionId: action.id,
        clipId,
        target,
        id,
        frameIndex: newIndex,
        atMs,
        deltaMs: newStarts[newIndex] - oldStarts[oldIndex],
      });
    };
    for (const event of action.events ?? []) emit('event', event.id, event.atMs);
    for (const volume of action.volumes ?? []) {
      emit('volume', volume.id, volume.startMs);
      emit('volume', volume.id, volume.endMs);
    }
  }
  return warnings;
}

function patchClip(bundle: CharacterBundle, clipId: string, op: ClipFrameOp): TimeOffsetWarning[] {
  const clip = bundle.clips[clipId];
  if (!clip) throw new WorkspaceError('CLIP_MISSING', `clip "${clipId}" is not declared`);
  if (op.facing !== undefined && !clip.facingClips?.[op.facing]) {
    throw new WorkspaceError('PATCH_SHAPE', `clip "${clipId}" has no facing clip for "${op.facing}"`);
  }
  const facingFrames = op.facing === undefined ? undefined : clip.facingClips?.[op.facing];
  const oldFrames = facingFrames ?? clip.frames;
  const frames = [...oldFrames];
  let firstChanged = 0;
  const requireIndex = (index: number, allowEnd = false): void => {
    if (!Number.isSafeInteger(index) || index < 0 || index > frames.length - (allowEnd ? 0 : 1)) {
      throw new WorkspaceError('PATCH_SHAPE', 'clip frame index is out of range');
    }
  };
  const operationName: unknown = op.op;
  switch (op.op) {
    case 'insert_frame':
      requireIndex(op.index, true);
      frames.splice(op.index, 0, structuredClone(op.frame));
      firstChanged = op.index;
      break;
    case 'delete_frame':
      requireIndex(op.index);
      if (frames.length === 1) {
        throw new WorkspaceError('VALIDATION_FAILED', 'the last frame of a clip cannot be deleted', {
          issues: [{ code: 'CLIP_SHAPE', severity: 'error', path: `clips.${clipId}.frames`, message: 'clip frames must be a non-empty array' }],
        });
      }
      frames.splice(op.index, 1);
      firstChanged = op.index;
      break;
    case 'reorder_frame':
      requireIndex(op.from);
      requireIndex(op.to);
      {
        const [frame] = frames.splice(op.from, 1);
        frames.splice(op.to, 0, frame);
      }
      firstChanged = Math.min(op.from, op.to);
      break;
    case 'set_duration':
      requireIndex(op.index);
      if (!Number.isFinite(op.durationMs) || op.durationMs <= 0) {
        throw new WorkspaceError('VALIDATION_FAILED', 'frame duration must be positive and finite', {
          issues: [{ code: 'CLIP_SHAPE', severity: 'error', path: `clips.${clipId}.frames[${String(op.index)}].durationMs`, message: 'durationMs must be positive' }],
        });
      }
      frames[op.index] = { ...frames[op.index], durationMs: op.durationMs };
      firstChanged = op.index;
      break;
    default:
      throw new WorkspaceError('PATCH_SHAPE', `unsupported clip op "${String(operationName)}"`);
  }
  if (facingFrames) clip.facingClips![op.facing!] = frames;
  else clip.frames = frames;
  return clipWarnings(bundle, clipId, oldFrames, frames, firstChanged);
}

export function applyWorkspaceOperation(
  current: CharacterBundle,
  operation: WorkspaceOperation,
  options: { strict?: boolean } = {},
): AppliedOperation {
  if (operation.kind === 'set_tree') {
    const validation = validateBehaviorTree(operation.tree, current, { mode: options.strict === true ? 'strict' : 'lenient' });
    if (!validation.ok) {
      throw new WorkspaceError('VALIDATION_FAILED', 'behavior tree validation failed', { issues: validation.issues });
    }
    return { bundle: current, warnings: [], result: operation.tree, tree: operation.tree };
  }

  const bundle = structuredClone(current);
  let warnings: TimeOffsetWarning[] = [];
  let result: unknown;
  switch (operation.kind) {
    case 'upsert_part':
      bundle.parts[operation.part.id] = structuredClone(operation.part);
      result = operation.part;
      break;
    case 'patch_part_region':
      patchRegion(bundle, operation);
      result = bundle.parts[operation.partId];
      break;
    case 'patch_part_anchor': {
      const { payload } = partPayload(bundle, operation.partId);
      integerDelta(operation.delta);
      applyAnchor(payload, operation.variant, operation.delta);
      result = bundle.parts[operation.partId];
      break;
    }
    case 'patch_clip':
      warnings = patchClip(bundle, operation.clipId, operation.op);
      result = bundle.clips[operation.clipId];
      break;
    case 'import_png': {
      const { payload } = partPayload(bundle, operation.partId);
      const defaultSymbols = Object.fromEntries(
        Object.entries(payload.symbols ?? {}).flatMap(([symbol, definition]) => definition.rgba ? [[symbol, definition.rgba]] : []),
      );
      const decoded = decodeGridFromPng(operation.bytes, { symbols: operation.symbols ?? defaultSymbols });
      payload.grid = decoded.grid;
      result = decoded;
      break;
    }
  }
  return { bundle, warnings, result };
}
