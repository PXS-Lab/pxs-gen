import type { CharacterBundle } from '@pxs-gen/protocol';

import { bakeCharacter, type BankVariant } from '../packages/pixel/src/bank.ts';
import { SHARED_BUNDLE } from './shared-character.ts';

export const SLICE_C_BANK_VARIANTS: readonly BankVariant[] = [
  {},
  { facing: 'e' },
  { facing: 'w' },
  { hideEquipment: true },
];

export const SLICE_C_BAKED = bakeCharacter(SHARED_BUNDLE, SLICE_C_BANK_VARIANTS);

/** Clone of SHARED_BUNDLE with mirroring, an asymmetric part and a second action. */
function buildParityBundle(): CharacterBundle {
  const source = structuredClone(SHARED_BUNDLE) as unknown as Record<string, any>;
  source.rig.extensions['pxs.rig2d'].facingMirrors = { w: true };
  source.parts.arm.representations['pxs-2d'] = {
    anchor: [0, 0],
    symbols: { A: { kind: 'color', slot: 'armor' } },
    grid: ['AAA'],
    variants: {
      ready: { anchor: [0, 0], grid: ['AA'] },
      strike: { anchor: [0, 0], grid: ['A', 'A'] },
    },
  };
  source.actions.idle = {
    id: 'idle',
    name: 'Idle',
    priority: 0,
    loop: true,
    clipId: 'idle',
    events: [{ id: 'tick', atMs: 50, type: 'sound' }],
  };
  source.clips.idle = {
    id: 'idle',
    loop: true,
    frames: [{ durationMs: 100, sockets: { arm: { pose: 'ready', translate: [0, 0, 0] } } }],
  };
  source.clips.greet.facingClips = {
    w: [
      { durationMs: 100, sockets: { arm: { pose: 'ready', translate: [0, 0, 0] } } },
      { durationMs: 100, sockets: { arm: { pose: 'strike', translate: [0.25, 0, 0] } } },
      { durationMs: 100, sockets: { arm: { pose: 'ready', translate: [0, 0, 0] } } },
    ],
  };
  return source as unknown as CharacterBundle;
}

export const SLICE_C_PARITY_BUNDLE = buildParityBundle();
export const SLICE_C_PARITY_BAKED = bakeCharacter(SLICE_C_PARITY_BUNDLE, SLICE_C_BANK_VARIANTS);
