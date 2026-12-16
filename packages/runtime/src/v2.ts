import { PRESET_ACTION_IDS, type PoseVariant } from '@pxs-gen/protocol';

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

// Mirrors the accepted pixel V2Character contract; runtime may import only @pxs-gen/protocol.
type StructuralDiagnosticCode =
  | 'EDGE_OVERFLOW'
  | 'ANCHOR_DRIFT'
  | 'LAYER_CLIPPING'
  | 'DETACHED_LIMB'
  | 'POSE_MISSING'
  | 'EMPTY_FRAME';

interface StructuralDiagnostic {
  code: StructuralDiagnosticCode;
  severity: 'error' | 'warning';
  actionId: string;
  frameIndex: number;
  path: string;
  details: Readonly<Record<string, unknown>>;
}

interface PoseCoverage {
  requested: PoseVariant;
  resolved: PoseVariant;
  source: 'exact' | 'part' | 'base' | 'library';
  partIds: readonly string[];
}

interface V2Frame {
  actionId: string;
  frameIndex: number;
  width: 64;
  height: 64;
  durationMs: number;
  requestedPose: PoseVariant;
  resolvedPose: PoseVariant;
  rgba: Uint8ClampedArray;
}

interface V2ActionFrames {
  frames: readonly V2Frame[];
  loop: boolean;
}

interface V2Character {
  contentHash: string;
  baseId: 'humanoid-64';
  actionLib: '1.0.0';
  canvas: 64;
  groundY: 50;
  frames: Readonly<Record<string, V2ActionFrames>>;
  diagnostics: readonly StructuralDiagnostic[];
  poseCoverage: Readonly<Record<string, readonly PoseCoverage[]>>;
}

export function createV2Playback(character: V2Character): V2Runtime {
  const present = Object.keys(character.frames);
  const presetIds = PRESET_ACTION_IDS.filter((id) => Object.hasOwn(character.frames, id));
  const extraIds = present
    .filter((id) => !(PRESET_ACTION_IDS as readonly string[]).includes(id))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const actionIds = Object.freeze([...presetIds, ...extraIds]);
  let speed: 0.25 | 0.5 | 1 | 2 = 1;
  let actionId: string | null = null;
  let elapsedMs = 0;
  let finished = false;

  function play(nextActionId: string): void {
    const entry = Object.hasOwn(character.frames, nextActionId)
      ? character.frames[nextActionId]
      : undefined;
    if (!entry || entry.frames.length === 0) {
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
    const entry = character.frames[actionId]!;
    const frames = entry.frames;
    let totalMs = 0;
    for (const frame of frames) totalMs += frame.durationMs;
    const rawElapsedMs = elapsedMs + dtMs * speed;

    if (entry.loop) {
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
