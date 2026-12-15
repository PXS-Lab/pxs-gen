/**
 * Action duration, end and authored-event timeline.
 *
 * Pure derivation from a bundle and facing; callers own instances and time.
 */

import type { CharacterBundle, DirectionId } from './types.ts';
import { resolveClipId } from './routing.ts';

export interface TimelineEvent {
  index: number;
  eventId: string;
  atMs: number;
  type: string;
  payload?: Readonly<Record<string, unknown>>;
}

export interface ActionTimeline {
  actionId: string;
  facing: DirectionId | null;
  clipId: string;
  clipDurationMs: number;
  durationMs: number;
  loop: boolean;
  endMs: number;
  events: readonly TimelineEvent[];
}

export function resolveActionTimeline(bundle: CharacterBundle, actionId: string, facing?: DirectionId): ActionTimeline {
  const action = Object.hasOwn(bundle.actions, actionId) ? bundle.actions[actionId] : undefined;
  if (!action) throw new Error(`action "${actionId}" is not declared`);
  const clipId = resolveClipId(bundle, action, facing);
  const clip = Object.hasOwn(bundle.clips, clipId) ? bundle.clips[clipId] : undefined;
  if (!clip) throw new Error(`clip "${clipId}" is not declared`);

  const frames = facing !== undefined ? clip.facingClips?.[facing] ?? clip.frames : clip.frames;
  const clipDurationMs = frames.reduce((sum, frame) => sum + frame.durationMs, 0);
  const durationMs = action.durationMs ?? clipDurationMs;
  const loop = action.loop;
  const endMs = loop ? action.maxDurationMs ?? Number.POSITIVE_INFINITY : durationMs;

  const events: TimelineEvent[] = [];
  const authored = Array.isArray(action.events) ? action.events : [];
  const eventUpperMs = Math.min(durationMs, endMs);
  for (let index = 0; index < authored.length; index += 1) {
    const event = authored[index];
    if (!(event.atMs >= 0 && event.atMs <= eventUpperMs)) continue;
    const entry: TimelineEvent = { index, eventId: event.id, atMs: event.atMs, type: event.type };
    if (event.payload !== undefined) entry.payload = event.payload;
    events.push(entry);
  }
  events.sort((left, right) => left.atMs - right.atMs || left.index - right.index);

  return { actionId, facing: facing ?? null, clipId, clipDurationMs, durationMs, loop, endMs, events };
}

export function sampleActionElapsed(timeline: ActionTimeline, elapsedMs: number): number {
  if (!timeline.loop) return Math.min(elapsedMs, timeline.durationMs);
  if (timeline.durationMs <= 0) return 0;
  return ((elapsedMs % timeline.durationMs) + timeline.durationMs) % timeline.durationMs;
}
