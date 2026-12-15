import type { ActionEvent, ActionSpec, ActionTimeline, TimelineEvent } from '@pxs-gen/protocol';

export interface InterruptState {
  spec: ActionSpec;
  elapsedMs: number;
  resting: boolean;
}

function sharesTag(left: readonly string[] | undefined, right: readonly string[] | undefined): boolean {
  if (!left || !right) return false;
  return left.some((tag) => right.includes(tag));
}

/** Incoming `canInterrupt` plus outgoing `interruptibleBy`; a resting instance always passes outgoing. */
export function canInterrupt(cur: InterruptState | null, next: ActionSpec): boolean {
  if (cur) {
    const incoming = next.canInterrupt;
    if (incoming === false) return false;
    if (incoming !== undefined && typeof incoming === 'object') {
      const targetTags = incoming.targetTags;
      if (targetTags && targetTags.length > 0 && !sharesTag(targetTags, cur.spec.tags)) return false;
      if (incoming.lowerPriorityOnly === true && !(cur.spec.priority < next.priority)) return false;
    }
  }
  if (!cur || cur.resting) return true;
  const outgoing = cur.spec.interruptibleBy;
  if (outgoing === false) return false;
  if (outgoing !== undefined && typeof outgoing === 'object') {
    if (outgoing.afterMs !== undefined && !(cur.elapsedMs >= outgoing.afterMs)) return false;
    const tags = outgoing.tags;
    if (tags && tags.length > 0 && !sharesTag(tags, next.tags)) return false;
    if (outgoing.higherPriorityOnly === true && !(next.priority > cur.spec.priority)) return false;
  }
  return true;
}

/** First branch whose `inputTag` matches inside the half-open combo window, or null. */
export function comboTarget(curSpec: ActionSpec | undefined, elapsedMs: number, inputTag: string | undefined): string | null {
  if (!curSpec || inputTag === undefined) return null;
  const combo = curSpec.combo;
  if (!combo) return null;
  if (!(combo.windowStartMs <= elapsedMs && elapsedMs < combo.windowEndMs)) return null;
  const branch = combo.branches.find((candidate) => candidate.inputTag === inputTag);
  return branch ? branch.nextActionId : null;
}

/** Authored events crossed in `(prevMs, min(elapsedMs, durationMs)]`, already sorted by `(atMs, index)`. */
export function crossedEvents(timeline: ActionTimeline, prevMs: number, elapsedMs: number): readonly TimelineEvent[] {
  const upper = Math.min(elapsedMs, timeline.durationMs);
  return timeline.events.filter((event) => prevMs < event.atMs && event.atMs <= upper);
}

/** Raw authored events emitted at instance start (`atMs <= 0`), in declaration order. NaN never qualifies. */
export function startEvents(action: ActionSpec | undefined): readonly ActionEvent[] {
  if (!action || !Array.isArray(action.events)) return [];
  return action.events.filter((event) => typeof event.atMs === 'number' && event.atMs <= 0);
}
