import { compileV2Character } from '@pxs-gen/pixel';
import { createV2Playback } from '@pxs-gen/runtime';
import type { V2PlaybackSample } from '@pxs-gen/runtime';
import { CharacterWorkspace } from '@pxs-gen/workspace';

import { CliError } from './workspace-commands.ts';

export type SimulateSpeed = 0.25 | 0.5 | 1 | 2;

export interface SimulateOptions {
  workspace: string;
  actionId?: string;
  ticks: number;
  dtMs?: number;
  speed?: SimulateSpeed;
  facing?: 'e' | 'w';
  hideEquipment?: boolean;
}

export interface SimulateTransition {
  tick: number;
  actionId: string;
  fromFrameIndex: number;
  toFrameIndex: number;
  finished: boolean;
}

export interface SimulateResult {
  characterId: string;
  contentHash: string;
  actionId: string;
  ticks: number;
  dtMs: number;
  speed: SimulateSpeed;
  facing: 'e' | 'w';
  samples: V2PlaybackSample[];
  transitions: SimulateTransition[];
}

export async function simulatePlayback(options: SimulateOptions): Promise<SimulateResult> {
  const workspace = await CharacterWorkspace.open(options.workspace);
  const validation = workspace.validate();
  if (!validation.ok) {
    throw new CliError('VALIDATION_FAILED', 'workspace bundle failed validation', { issues: validation.issues }, 3);
  }
  const bundle = workspace.readBundle();
  const facing = options.facing ?? 'e';
  const hideEquipment = options.hideEquipment === true;
  const character = compileV2Character(bundle, { facing, hideEquipment });
  const runtime = createV2Playback(character);
  const actionId = options.actionId ?? 'idle';
  if (!runtime.actionIds.includes(actionId)) {
    throw new CliError('INPUT_INVALID', `unknown action "${actionId}"`, { actionId, actionIds: runtime.actionIds });
  }
  const dtMs = options.dtMs ?? 16;
  const speed = options.speed ?? 1;
  runtime.setSpeed(speed);
  runtime.play(actionId);
  const samples: V2PlaybackSample[] = [];
  const transitions: SimulateTransition[] = [];
  let previous: V2PlaybackSample | null = null;
  for (let tick = 0; tick < options.ticks; tick += 1) {
    const sample = runtime.step(dtMs);
    samples.push(sample);
    if (previous !== null && (previous.frameIndex !== sample.frameIndex || previous.finished !== sample.finished)) {
      transitions.push({
        tick,
        actionId: sample.actionId,
        fromFrameIndex: previous.frameIndex,
        toFrameIndex: sample.frameIndex,
        finished: sample.finished,
      });
    }
    previous = sample;
  }
  return {
    characterId: bundle.id,
    contentHash: character.contentHash,
    actionId,
    ticks: options.ticks,
    dtMs,
    speed,
    facing,
    samples,
    transitions,
  };
}
