import { resolveClipId } from '@pxs-gen/protocol';
import { validateBehaviorTree } from '@pxs-gen/runtime';
import type { BehaviorTreeSpec } from '@pxs-gen/runtime';
import type {
  ActionEvent,
  ActionSpec,
  CharacterBundle,
  ClipKeyframe,
  ClipRule,
  ClipSpec,
  DirectionId,
  PartAsset,
  PartVisibilityPredicate,
  Pxs2DRepresentation,
  Pxs2DSymbolDef,
  RGBA,
  SocketChannelTransform,
} from '@pxs-gen/protocol';
import {
  CraftError,
  ImportError,
  auditCraft,
  buildShadeLookup,
  craftFrameFromGrid,
  importAsepriteParts,
  importConceptPng,
  parseAseprite,
  type AsepriteImport,
  type CraftTier,
  type ImportColorMode,
} from '@pxs-gen/craft';

import { decodeGridFromPng, decodePng } from './png.ts';
import { WorkspaceError, type WorkspaceErrorCode } from './transaction.ts';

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
  | { op: 'set_duration'; index: number; durationMs: number; facing?: DirectionId }
  | { op: 'replace_frames'; frames: ClipKeyframe[]; facing?: DirectionId };

export interface ComposeMotionPatch {
  clip: ClipSpec;
  clipRules: ClipRule[];
  events: ActionEvent[];
  visibility?: Readonly<Record<string, PartVisibilityPredicate>>;
  vfxPart?: PartAsset;
}

export interface ConceptImportOptions {
  targetSize: CraftTier;
  allowedSlots?: string[];
  colorMode?: ImportColorMode;
  craft?: boolean;
}

export type WorkspaceOperation =
  | { kind: 'upsert_part'; part: PartAsset }
  | { kind: 'patch_part_region'; partId: string; patch: RegionPatch }
  | { kind: 'patch_part_anchor'; partId: string; delta: { x: number; y: number }; variant?: string }
  | { kind: 'patch_clip'; clipId: string; op: ClipFrameOp }
  | { kind: 'patch_action_events'; actionId: string; events: ActionEvent[] }
  | { kind: 'patch_clip_rules'; actionId: string; clipRules: ClipRule[] }
  | { kind: 'patch_compose_motion'; actionId: string; patch: ComposeMotionPatch }
  | { kind: 'import_png'; partId: string; bytes: Uint8Array; symbols?: Record<string, RGBA>; mode?: 'exact' | 'concept'; concept?: ConceptImportOptions }
  | { kind: 'import_aseprite'; bytes: Uint8Array; mode?: 'append' | 'replace' }
  | { kind: 'set_tree'; tree: BehaviorTreeSpec };

function requireAction(bundle: CharacterBundle, actionId: unknown): ActionSpec {
  if (typeof actionId !== 'string' || !Object.hasOwn(bundle.actions, actionId)) {
    throw new WorkspaceError('PATCH_SHAPE', `action "${String(actionId)}" is not declared`);
  }
  return bundle.actions[actionId] as ActionSpec;
}

function validateEvents(events: unknown): ActionEvent[] {
  if (!Array.isArray(events)) throw new WorkspaceError('PATCH_SHAPE', 'events must be an array');
  for (const event of events as unknown[]) {
    if (typeof event !== 'object' || event === null || Array.isArray(event)) {
      throw new WorkspaceError('PATCH_SHAPE', 'events entries must be objects');
    }
  }
  return events as ActionEvent[];
}

function validateClipRules(clipRules: unknown): ClipRule[] {
  if (!Array.isArray(clipRules)) throw new WorkspaceError('PATCH_SHAPE', 'clipRules must be an array');
  for (const rule of clipRules as unknown[]) {
    if (typeof rule !== 'object' || rule === null || Array.isArray(rule)) {
      throw new WorkspaceError('PATCH_SHAPE', 'clipRules entries must be objects');
    }
  }
  return clipRules as ClipRule[];
}

function mergeSocketTransform(base: SocketChannelTransform | undefined, incoming: SocketChannelTransform): SocketChannelTransform {
  const merged: SocketChannelTransform = { ...(base ? structuredClone(base) : {}), ...structuredClone(incoming) };
  if (incoming.pose !== undefined) delete merged.hidden;
  if (incoming.hidden === true) delete merged.pose;
  return merged;
}

function mergeClipFrames(baseFrames: readonly ClipKeyframe[] | undefined, frames: readonly ClipKeyframe[]): ClipKeyframe[] {
  if (!Array.isArray(frames) || frames.length === 0) {
    throw new WorkspaceError('PATCH_SHAPE', 'replace_frames requires a non-empty frames array');
  }
  return frames.map((rawFrame, index) => {
    const frame = rawFrame as unknown;
    if (typeof frame !== 'object' || frame === null || Array.isArray(frame)) {
      throw new WorkspaceError('PATCH_SHAPE', `frames[${String(index)}] must be an object`);
    }
    if (!('durationMs' in frame)) {
      throw new WorkspaceError('PATCH_SHAPE', `frames[${String(index)}].durationMs must be positive and finite`);
    }
    const durationMs = frame.durationMs;
    if (typeof durationMs !== 'number' || !Number.isFinite(durationMs) || durationMs <= 0) {
      throw new WorkspaceError('PATCH_SHAPE', `frames[${String(index)}].durationMs must be positive and finite`);
    }
    if (!('sockets' in frame)) {
      throw new WorkspaceError('PATCH_SHAPE', `frames[${String(index)}].sockets must be an object`);
    }
    const rawSockets = frame.sockets;
    if (typeof rawSockets !== 'object' || rawSockets === null || Array.isArray(rawSockets)) {
      throw new WorkspaceError('PATCH_SHAPE', `frames[${String(index)}].sockets must be an object`);
    }
    for (const [socket, transform] of Object.entries(rawSockets)) {
      if (typeof transform !== 'object' || transform === null || Array.isArray(transform)) {
        throw new WorkspaceError('PATCH_SHAPE', `frames[${String(index)}].sockets.${socket} must be an object`);
      }
    }
    const base = baseFrames && baseFrames.length > 0
      ? baseFrames[Math.min(index, baseFrames.length - 1)]
      : undefined;
    const sockets: Record<string, SocketChannelTransform> = {};
    for (const [socket, transform] of Object.entries(base?.sockets ?? {})) {
      sockets[socket] = structuredClone(transform);
    }
    for (const [socket, transform] of Object.entries(rawSockets)) {
      // Shape is validated above; the merge only reads channel fields.
      const incoming = transform as SocketChannelTransform;
      sockets[socket] = mergeSocketTransform(sockets[socket], incoming);
    }
    return { durationMs, sockets };
  });
}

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
    case 'replace_frames': {
      const replaced = mergeClipFrames(oldFrames, op.frames);
      frames.splice(0, frames.length, ...replaced);
      firstChanged = 0;
      break;
    }
    default:
      throw new WorkspaceError('PATCH_SHAPE', `unsupported clip op "${String(operationName)}"`);
  }
  if (facingFrames) clip.facingClips![op.facing!] = frames;
  else clip.frames = frames;
  return clipWarnings(bundle, clipId, oldFrames, frames, firstChanged);
}

function applyActionEventsOperation(
  bundle: CharacterBundle,
  operation: Extract<WorkspaceOperation, { kind: 'patch_action_events' }>,
): ActionSpec {
  const action = requireAction(bundle, operation.actionId);
  action.events = structuredClone(validateEvents(operation.events));
  return action;
}

function applyClipRulesOperation(
  bundle: CharacterBundle,
  operation: Extract<WorkspaceOperation, { kind: 'patch_clip_rules' }>,
): ActionSpec {
  const action = requireAction(bundle, operation.actionId);
  const clipRules = validateClipRules(operation.clipRules);
  for (const rule of clipRules) {
    if (!Object.hasOwn(bundle.clips, rule.clipId)) {
      throw new WorkspaceError('CLIP_MISSING', `clip "${rule.clipId}" is not declared`);
    }
  }
  action.clipRules = structuredClone(clipRules);
  return action;
}

/** Procedural VFX parts generated by the composer key their variants as `f<i>`. */
function isGeneratedVfxPart(part: PartAsset): boolean {
  const payload = part.representations?.['pxs-2d'] as Pxs2DRepresentation | undefined;
  const variants = Object.keys(payload?.variants ?? {});
  return variants.length > 0 && variants.every((name) => /^f\d+$/.test(name));
}

interface GeneratedVfx {
  partId: string;
  slot: string;
  socket: string;
}

/** VFX parts a prior compose left on equipped vfx slots and referenced from `previousClipId`. */
function previousGeneratedVfx(bundle: CharacterBundle, previousClipId: string): GeneratedVfx[] {
  const clip = bundle.clips[previousClipId];
  if (!clip) return [];
  const found: GeneratedVfx[] = [];
  for (const [slot, partId] of Object.entries(bundle.equipment)) {
    const slotDef = bundle.rig.slots[slot];
    const part = bundle.parts[partId];
    if (!slotDef || !part || slotDef.group !== 'vfx' || !isGeneratedVfxPart(part)) continue;
    const payload = part.representations['pxs-2d'] as Pxs2DRepresentation | undefined;
    const variants = payload?.variants ?? {};
    const referenced = clip.frames.some((frame) => {
      const transform = frame.sockets[slotDef.socket];
      return transform?.pose !== undefined && Object.hasOwn(variants, transform.pose);
    });
    if (referenced) found.push({ partId, slot, socket: slotDef.socket });
  }
  return found;
}

function applyComposeMotionOperation(
  bundle: CharacterBundle,
  operation: Extract<WorkspaceOperation, { kind: 'patch_compose_motion' }>,
): { result: unknown; warnings: TimeOffsetWarning[] } {
  const action = requireAction(bundle, operation.actionId);
  const patch = operation.patch;
  const clip = patch?.clip;
  if (typeof clip !== 'object' || clip === null || typeof clip.id !== 'string' || clip.id.length === 0 || typeof clip.loop !== 'boolean') {
    throw new WorkspaceError('PATCH_SHAPE', 'compose motion requires a clip with id and loop');
  }
  const existingClip = Object.hasOwn(bundle.clips, clip.id) ? bundle.clips[clip.id] : undefined;
  const ownedClip = action.clipId === clip.id || (action.clipRules ?? []).some((rule) => rule.clipId === clip.id);
  if (existingClip && !ownedClip) {
    throw new WorkspaceError('PATCH_SHAPE', `clip "${clip.id}" already exists and is not owned by action "${action.id}"`);
  }
  const previousClipId = resolveClipId(bundle, action);
  const previousVfx = previousGeneratedVfx(bundle, previousClipId);
  const incomingVfx = patch.vfxPart;
  if (incomingVfx !== undefined) {
    if (typeof incomingVfx !== 'object' || incomingVfx === null || typeof incomingVfx.id !== 'string' || typeof incomingVfx.slot !== 'string') {
      throw new WorkspaceError('PATCH_SHAPE', 'vfxPart requires id and slot');
    }
    if (Object.hasOwn(bundle.parts, incomingVfx.id) && !previousVfx.some((entry) => entry.partId === incomingVfx.id)) {
      throw new WorkspaceError('PATCH_SHAPE', `part "${incomingVfx.id}" already exists and is not owned by action "${action.id}"`);
    }
  }

  let baseFrames = clip.id === action.clipId
    ? existingClip?.frames
    : (bundle.clips[action.clipId]?.frames ?? existingClip?.frames);
  if (existingClip && clip.id === action.clipId && baseFrames) {
    // The original pose clip was overwritten by a prior compose: drop motion channels the new patch drops.
    const declared = new Set<string>();
    if (Array.isArray(clip.frames)) {
      for (const frame of clip.frames as ClipKeyframe[]) {
        const sockets = (frame as Partial<ClipKeyframe> | null)?.sockets;
        if (sockets && typeof sockets === 'object') for (const socket of Object.keys(sockets)) declared.add(socket);
      }
    }
    const priorVfxSockets = new Set(previousVfx.map((entry) => entry.socket));
    baseFrames = baseFrames.map((frame) => {
      const sockets: Record<string, SocketChannelTransform> = {};
      for (const [socket, transform] of Object.entries(frame.sockets)) {
        if (declared.has(socket)) {
          sockets[socket] = structuredClone(transform);
          continue;
        }
        if (priorVfxSockets.has(socket)) {
          sockets[socket] = { hidden: true };
          continue;
        }
        const rest = structuredClone(transform);
        delete rest.translate;
        if (Object.keys(rest).length > 0) sockets[socket] = rest;
      }
      return { ...frame, sockets };
    });
  }
  const oldFrames = existingClip?.frames ?? bundle.clips[action.clipId]?.frames;
  const frames = mergeClipFrames(baseFrames, clip.frames);
  const storedClip: ClipSpec = {
    ...(existingClip ? structuredClone(existingClip) : {}),
    id: clip.id,
    loop: clip.loop,
    frames,
  };
  bundle.clips[clip.id] = storedClip;

  const clipRules = validateClipRules(patch.clipRules);
  for (const rule of clipRules) {
    if (!Object.hasOwn(bundle.clips, rule.clipId)) {
      throw new WorkspaceError('CLIP_MISSING', `clip "${rule.clipId}" is not declared`);
    }
  }
  action.clipRules = structuredClone(clipRules);

  const events = validateEvents(patch.events);
  if (events.length > 0) action.events = structuredClone(events);

  if (patch.visibility !== undefined && (typeof patch.visibility !== 'object' || patch.visibility === null || Array.isArray(patch.visibility))) {
    throw new WorkspaceError('PATCH_SHAPE', 'visibility must be an object');
  }
  for (const previous of previousVfx) {
    if (previous.partId === patch.vfxPart?.id) continue;
    if (bundle.equipment[previous.slot] === previous.partId) {
      if (Object.hasOwn(bundle.parts, previous.slot)) bundle.equipment[previous.slot] = previous.slot;
      else delete bundle.equipment[previous.slot];
    }
    delete bundle.parts[previous.partId];
  }
  if (patch.vfxPart !== undefined) {
    const part = structuredClone(patch.vfxPart);
    const predicate = patch.visibility?.[part.id];
    if (predicate !== undefined) part.visibility = structuredClone(predicate);
    bundle.parts[part.id] = part;
    if (Object.hasOwn(bundle.rig.slots, part.slot)) bundle.equipment[part.slot] = part.id;
  }
  if (patch.visibility !== undefined) {
    for (const [partId, predicate] of Object.entries(patch.visibility)) {
      if (patch.vfxPart?.id === partId) continue;
      if (Object.hasOwn(bundle.parts, partId)) bundle.parts[partId].visibility = structuredClone(predicate);
    }
  }

  const warnings = oldFrames ? clipWarnings(bundle, storedClip.id, oldFrames, frames, 0) : [];
  return {
    result: {
      actionId: action.id,
      clipId: storedClip.id,
      frameCount: frames.length,
      eventIds: (action.events ?? []).map((event) => event.id),
      ...(patch.vfxPart ? { vfxPartId: patch.vfxPart.id } : {}),
    },
    warnings,
  };
}

function rethrowImportError(error: unknown): never {
  if (error instanceof ImportError || error instanceof CraftError) {
    throw new WorkspaceError(error.code as WorkspaceErrorCode, error.message, error.details);
  }
  throw error;
}

function importConceptPngOperation(
  bundle: CharacterBundle,
  payload: Pxs2DRepresentation,
  operation: Extract<WorkspaceOperation, { kind: 'import_png' }>,
): unknown {
  if (operation.symbols !== undefined) {
    throw new WorkspaceError('PATCH_SHAPE', 'symbols cannot be combined with concept import mode');
  }
  const raw: unknown = operation.concept;
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new WorkspaceError('PATCH_SHAPE', 'concept import requires a concept options object');
  }
  const concept = raw as Record<string, unknown>;
  const allowedKeys: Record<string, true> = { targetSize: true, allowedSlots: true, colorMode: true, craft: true };
  for (const key of Object.keys(concept)) {
    if (!Object.hasOwn(allowedKeys, key)) throw new WorkspaceError('PATCH_SHAPE', `unknown concept option "${key}"`);
  }
  if (typeof concept.targetSize !== 'number') {
    throw new WorkspaceError('PATCH_SHAPE', 'concept.targetSize is required');
  }
  const targetSize = concept.targetSize as CraftTier;
  const paletteSlots = bundle.palette.slots ?? {};
  let allowedSlots: string[];
  if (concept.allowedSlots === undefined) {
    allowedSlots = Object.keys(paletteSlots).sort();
  } else if (!Array.isArray(concept.allowedSlots) || !concept.allowedSlots.every((slot): slot is string => typeof slot === 'string')) {
    throw new WorkspaceError('PATCH_SHAPE', 'concept.allowedSlots must be an array of slot ids');
  } else {
    allowedSlots = [...concept.allowedSlots];
  }
  for (const slot of allowedSlots) {
    if (!Object.hasOwn(paletteSlots, slot)) {
      throw new WorkspaceError('IMPORT_SLOT_UNKNOWN', `palette slot "${slot}" is not declared`, { slot });
    }
  }
  const colorMode = concept.colorMode === undefined ? 'adaptive' : concept.colorMode;
  if (colorMode !== 'palette' && colorMode !== 'adaptive') {
    throw new WorkspaceError('PATCH_SHAPE', 'concept.colorMode must be palette or adaptive');
  }
  const craft = concept.craft === undefined ? true : concept.craft;
  if (typeof craft !== 'boolean') {
    throw new WorkspaceError('PATCH_SHAPE', 'concept.craft must be a boolean');
  }
  const slotCenters: Record<string, RGBA> = {};
  for (const slot of allowedSlots) slotCenters[slot] = paletteSlots[slot].baseColor;
  const decoded = decodePng(operation.bytes, { maxDimension: 4096 });
  let imported;
  try {
    imported = importConceptPng(decoded, { targetSize, allowedSlots, slotCenters, colorMode });
  } catch (error) {
    rethrowImportError(error);
  }
  payload.grid = imported.grid;
  payload.symbols = structuredClone(imported.symbols) as Record<string, Pxs2DSymbolDef>;
  if (craft) {
    try {
      const frame = craftFrameFromGrid(payload.grid, payload.symbols, buildShadeLookup(bundle));
      const audit = auditCraft([frame]);
      if (!audit.passed) {
        throw new WorkspaceError('CRAFT_GATE_FAILED', 'concept import failed craft gate', { audit });
      }
    } catch (error) {
      if (error instanceof WorkspaceError) throw error;
      rethrowImportError(error);
    }
  }
  return imported;
}

function importAsepriteOperation(
  bundle: CharacterBundle,
  operation: Extract<WorkspaceOperation, { kind: 'import_aseprite' }>,
): AsepriteImport {
  const mode = operation.mode ?? 'replace';
  if (mode !== 'append' && mode !== 'replace') {
    throw new WorkspaceError('PATCH_SHAPE', 'aseprite import mode must be append or replace');
  }
  const imported = importAsepriteParts(parseAseprite(operation.bytes), { base: bundle, mode });
  for (const part of imported.parts) bundle.parts[part.id] = part;
  for (const clip of imported.clips) bundle.clips[clip.id] = clip;
  for (const action of imported.actions) {
    if (action.id === undefined) continue;
    bundle.actions[action.id] = { ...(bundle.actions[action.id] ?? { id: action.id, priority: 0 }), ...action };
  }
  for (const [slot, definition] of Object.entries(imported.paletteSlots)) {
    const existing = bundle.palette.slots[slot];
    bundle.palette.slots[slot] = { ...(existing ?? {}), baseColor: definition.baseColor };
  }
  return imported;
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
    case 'patch_action_events':
      result = applyActionEventsOperation(bundle, operation);
      break;
    case 'patch_clip_rules':
      result = applyClipRulesOperation(bundle, operation);
      break;
    case 'patch_compose_motion': {
      const composed = applyComposeMotionOperation(bundle, operation);
      warnings = composed.warnings;
      result = composed.result;
      break;
    }
    case 'import_png': {
      const { payload } = partPayload(bundle, operation.partId);
      const mode = operation.mode ?? 'exact';
      if (mode !== 'exact' && mode !== 'concept') {
        throw new WorkspaceError('PATCH_SHAPE', 'import mode must be exact or concept');
      }
      if (mode === 'exact') {
        if (operation.concept !== undefined) {
          throw new WorkspaceError('PATCH_SHAPE', 'concept options require mode "concept"');
        }
        const defaultSymbols = Object.fromEntries(
          Object.entries(payload.symbols ?? {}).flatMap(([symbol, definition]) => definition.rgba ? [[symbol, definition.rgba]] : []),
        );
        const decoded = decodeGridFromPng(operation.bytes, { symbols: operation.symbols ?? defaultSymbols });
        payload.grid = decoded.grid;
        result = decoded;
        break;
      }
      result = importConceptPngOperation(bundle, payload, operation);
      break;
    }
    case 'import_aseprite':
      result = importAsepriteOperation(bundle, operation);
      break;
  }
  return { bundle, warnings, result };
}
