import { ACTION_LIBRARY } from '@pxs-gen/protocol';
import type { PresetActionId } from '@pxs-gen/protocol';

export interface V2PlaybackSample {
  actionId: string;
  frameIndex: number;
  frameCount: number;
  elapsedMs: number;
  finished: boolean;
}

export interface V2Runtime {
  readonly actionIds: readonly string[];
  play(actionId: string): void;
  stop(): void;
  step(dtMs: number): V2PlaybackSample;
  setSpeed(speed: 0.25 | 0.5 | 1 | 2): void;
}

interface PlaybackFrame {
  readonly frameIndex: number;
  readonly durationMs: number;
}

interface PlaybackCharacter {
  readonly frames: Readonly<Record<string, readonly PlaybackFrame[]>>;
}

export function createV2Playback(character: PlaybackCharacter): V2Runtime {
  const actionIds = Object.freeze(Object.keys(character.frames));
  let speed: 0.25 | 0.5 | 1 | 2 = 1;
  let actionId: string | null = null;
  let elapsedMs = 0;
  let finished = false;

  function play(nextActionId: string): void {
    const frames = Object.hasOwn(character.frames, nextActionId)
      ? character.frames[nextActionId]
      : undefined;
    if (!frames || frames.length === 0) {
      throw new Error(`Unknown action: ${nextActionId}`);
    }
    if (actionId === nextActionId && !finished) return;
    actionId = nextActionId;
    elapsedMs = 0;
    finished = false;
  }

  function stop(): void {
    actionId = null;
    elapsedMs = 0;
    finished = false;
  }

  function setSpeed(nextSpeed: 0.25 | 0.5 | 1 | 2): void {
    speed = nextSpeed;
  }

  function step(dtMs: number): V2PlaybackSample {
    if (actionId === null) {
      throw new Error('No action is playing');
    }
    const frames = character.frames[actionId]!;
    let totalMs = 0;
    for (const frame of frames) totalMs += frame.durationMs;
    const rawElapsedMs = elapsedMs + dtMs * speed;

    // V2Character stores frames only; preset loop flags come from the frozen action library.
    const preset = Object.hasOwn(ACTION_LIBRARY, actionId)
      ? ACTION_LIBRARY[actionId as PresetActionId]
      : undefined;
    if (preset?.loop === true) {
      elapsedMs = totalMs > 0 ? ((rawElapsedMs % totalMs) + totalMs) % totalMs : 0;
      finished = false;
    } else if (rawElapsedMs >= totalMs) {
      elapsedMs = totalMs;
      finished = true;
    } else {
      elapsedMs = rawElapsedMs;
      finished = false;
    }

    let frameIndex = frames.length - 1;
    let cursor = 0;
    for (let index = 0; index < frames.length; index += 1) {
      const durationMs = frames[index]!.durationMs;
      if (elapsedMs < cursor + durationMs) {
        frameIndex = index;
        break;
      }
      cursor += durationMs;
    }

    return {
      actionId,
      frameIndex,
      frameCount: frames.length,
      elapsedMs,
      finished,
    };
  }

  return { actionIds, play, stop, step, setSpeed };
}
