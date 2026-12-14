/**
 * Action and clip routing.
 *
 * Pure and media-agnostic: no clock, no state machine, no interruption. Callers
 * own time and transitions; this module only resolves what a bundle declares, so
 * the same bundle always yields the same action, clip and frame.
 */

import type {
  ActionSpec,
  CharacterBundle,
  ClipKeyframe,
  ClipRule,
  DirectionId,
  SocketChannelTransform,
} from './types.ts';

/** Every declared socket's transform for one frame, with defaults filled in. */
export interface ClipState {
  actionId: string;
  frameIndex: number;
  elapsedMsInFrame: number;
  sockets: Record<string, SocketChannelTransform & { hidden: boolean }>;
}

export interface ActionResolution {
  actionId: string;
  tier: 'part_override' | 'action_map' | 'asset_actions';
  /** Part id, `'actionMap'` or `'actions'`: the record that supplied the mapping. */
  source: string;
}

/**
 * Tier order is part override, then action map, then the declared actions.
 * Overrides are ranked by their slot's `actionOverridePriority` descending; a
 * priority tie breaks on slot name so the result never depends on key order.
 */
export function resolveActionId(bundle: CharacterBundle, logicalId: string): ActionResolution | null {
  const ranking: Array<{ slot: string; partId: string; priority: number }> = [];
  for (const [slot, partId] of Object.entries(bundle.equipment)) {
    const part = Object.hasOwn(bundle.parts, partId) ? bundle.parts[partId] : undefined;
    if (!part?.actionOverrides || !Object.hasOwn(part.actionOverrides, logicalId)) continue;
    ranking.push({ slot, partId, priority: bundle.rig.slots[slot]?.actionOverridePriority ?? 0 });
  }
  // Locale-independent tie-break keeps the result identical on every host.
  ranking.sort((left, right) => right.priority - left.priority || (left.slot < right.slot ? -1 : left.slot > right.slot ? 1 : 0));
  const winner = ranking[0];
  if (winner) return { actionId: bundle.parts[winner.partId].actionOverrides![logicalId], tier: 'part_override', source: winner.partId };

  const mapped = bundle.actionMap && Object.hasOwn(bundle.actionMap, logicalId) ? bundle.actionMap[logicalId] : undefined;
  if (mapped !== undefined) return { actionId: mapped, tier: 'action_map', source: 'actionMap' };

  if (Object.hasOwn(bundle.actions, logicalId)) return { actionId: logicalId, tier: 'asset_actions', source: 'actions' };

  return null;
}

/** Tags of every equipped part, deduplicated; the only input a clip rule sees. */
function equippedTags(bundle: CharacterBundle): Set<string> {
  const tags = new Set<string>();
  for (const partId of Object.values(bundle.equipment)) {
    const part = Object.hasOwn(bundle.parts, partId) ? bundle.parts[partId] : undefined;
    for (const tag of part?.tags ?? []) tags.add(tag);
  }
  return tags;
}

/**
 * Most specific clip rule wins: part tags + facing, then part tags, then facing,
 * then an unconditional rule. Within a tier the first rule in array order wins;
 * otherwise `action.clipId`.
 */
export function resolveClipId(bundle: CharacterBundle, action: ActionSpec, facing: DirectionId): string {
  const tags = equippedTags(bundle);
  let best: { rule: ClipRule; tier: number } | undefined;
  const rules: readonly unknown[] = Array.isArray(action.clipRules) ? action.clipRules : [];
  for (const rawRule of rules) {
    if (!rawRule || typeof rawRule !== 'object' || Array.isArray(rawRule)) continue;
    const rule = rawRule as ClipRule;
    if (typeof rule.clipId !== 'string' || rule.clipId.length === 0) continue;
    const partTags = rule.whenPartTags as unknown;
    if (partTags !== undefined && (!Array.isArray(partTags) || partTags.some((tag) => typeof tag !== 'string'))) continue;
    const whenFacing = rule.whenFacing as unknown;
    if (whenFacing !== undefined && typeof whenFacing !== 'string') continue;
    const tagsMatch = partTags === undefined || (partTags as string[]).some((tag) => tags.has(tag));
    const facingMatch = whenFacing === undefined || whenFacing === facing;
    if (!tagsMatch || !facingMatch) continue;
    // Both conditions outrank part tags alone, which outranks facing alone, which outranks an unconditional catch-all.
    const tier = (whenFacing === undefined ? 0 : 1) + (partTags === undefined ? 0 : 2);
    if (!best || tier > best.tier) best = { rule, tier };
  }
  return best ? best.rule.clipId : action.clipId;
}

const DEFAULT_TRANSFORM = Object.freeze({ translate: [0, 0, 0] as const, rotate: [0, 0, 0] as const, scale: [1, 1, 1] as const });

function frameAndElapsed(frames: readonly ClipKeyframe[], loop: boolean, elapsedMs: number): { frame: ClipKeyframe; index: number; elapsedMsInFrame: number } {
  if (frames.length === 0) throw new Error('clip has no frames');
  const totalMs = frames.reduce((sum, frame) => sum + frame.durationMs, 0);

  if (loop && totalMs > 0) {
    let offset = ((elapsedMs % totalMs) + totalMs) % totalMs;
    for (const [index, frame] of frames.entries()) {
      if (offset < frame.durationMs) return { frame, index, elapsedMsInFrame: offset };
      offset -= frame.durationMs;
    }
  }
  let remaining = Math.max(0, elapsedMs);
  const last = frames.length - 1;
  for (const [index, frame] of frames.entries()) {
    if (remaining < frame.durationMs) return { frame, index, elapsedMsInFrame: remaining };
    remaining -= frame.durationMs;
    if (index === last) return { frame, index, elapsedMsInFrame: frame.durationMs };
  }
  return { frame: frames[last], index: last, elapsedMsInFrame: frames[last].durationMs };
}

/**
 * Frame transform for `elapsedMs`, defaults filled in for every declared socket.
 * Looping clips wrap; other clips clamp to the last frame.
 */
export function sampleClipState(
  bundle: CharacterBundle,
  actionId: string,
  elapsedMs: number,
  facing?: DirectionId,
): ClipState {
  const action = Object.hasOwn(bundle.actions, actionId) ? bundle.actions[actionId] : undefined;
  if (!action) throw new Error(`action "${actionId}" is not declared`);
  const clipId = facing === undefined ? action.clipId : resolveClipId(bundle, action, facing);
  const clip = Object.hasOwn(bundle.clips, clipId) ? bundle.clips[clipId] : undefined;
  if (!clip) throw new Error(`clip "${clipId}" is not declared`);

  const frames = (facing !== undefined ? clip.facingClips?.[facing] : undefined) ?? clip.frames;
  const { frame, index, elapsedMsInFrame } = frameAndElapsed(frames, clip.loop, elapsedMs);

  const sockets: ClipState['sockets'] = {};
  const names = new Set([...Object.keys(bundle.rig.sockets), ...Object.keys(frame.sockets)]);
  for (const name of names) {
    const transform = frame.sockets[name] ?? {};
    const entry: SocketChannelTransform & { hidden: boolean } = {
      translate: [...(transform.translate ?? DEFAULT_TRANSFORM.translate)] as [number, number, number],
      rotate: [...(transform.rotate ?? DEFAULT_TRANSFORM.rotate)] as [number, number, number],
      scale: [...(transform.scale ?? DEFAULT_TRANSFORM.scale)] as [number, number, number],
      pose: transform.pose ?? 'default',
      hidden: transform.hidden ?? false,
    };
    if (transform.partOverride !== undefined) entry.partOverride = transform.partOverride;
    sockets[name] = entry;
  }

  return { actionId, frameIndex: index, elapsedMsInFrame, sockets };
}
