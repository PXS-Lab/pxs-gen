import type { ActionSpec } from './ik-emitter.ts';

const IDLE_ACTION: ActionSpec = {
  schemaVersion: 'pxs-action/1',
  id: 'idle',
  profile: 'side_chibi_64',
  direction: 'R',
  frameDurationMs: 220,
  loop: true,
  weaponSocket: 'weapon_float',
  preserveAirLift: false,
  frames: [
    { bob: 0, leanDeg: 0, legRFwd: -1.5, legLFwd: 1.8, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -28, armLSwing: 28, elbowRBend: 12, elbowLBend: 12 },
    { bob: -0.4, leanDeg: 0, legRFwd: -1.5, legLFwd: 1.8, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -30, armLSwing: 30, elbowRBend: 12, elbowLBend: 12 },
    { bob: -0.9, leanDeg: 0, legRFwd: -1.5, legLFwd: 1.8, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -32, armLSwing: 32, elbowRBend: 12, elbowLBend: 12 },
    { bob: -0.4, leanDeg: 0, legRFwd: -1.5, legLFwd: 1.8, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -30, armLSwing: 30, elbowRBend: 12, elbowLBend: 12 },
  ],
};

const WALK_ACTION: ActionSpec = {
  schemaVersion: 'pxs-action/1',
  id: 'walk',
  profile: 'side_chibi_64',
  direction: 'R',
  frameDurationMs: 180,
  loop: true,
  weaponSocket: 'weapon_float',
  frames: [
    { bob: 0.8, leanDeg: 1.5, legRFwd: -2.2, legLFwd: 2.4, footRLift: 0, footLLift: 3.2, toeRPitch: 0, toeLPitch: -22, armRSwing: -36, armLSwing: 44, elbowRBend: 10, elbowLBend: 20 },
    { bob: -0.3, leanDeg: 2.5, legRFwd: -6.4, legLFwd: 6, footRLift: 2.2, footLLift: 0, toeRPitch: -32, toeLPitch: 2, armRSwing: 20, armLSwing: -16, elbowRBend: 34, elbowLBend: 10 },
    { bob: 0.8, leanDeg: 1.5, legRFwd: 1, legLFwd: -1.2, footRLift: 1.6, footLLift: 0, toeRPitch: -10, toeLPitch: 0, armRSwing: -36, armLSwing: 44, elbowRBend: 10, elbowLBend: 20 },
    { bob: -0.3, leanDeg: 3.5, legRFwd: 5.8, legLFwd: -6.8, footRLift: 0, footLLift: 3.8, toeRPitch: 2, toeLPitch: -44, armRSwing: -58, armLSwing: 66, elbowRBend: 12, elbowLBend: 42 },
  ],
};

const RUN_ACTION: ActionSpec = {
  schemaVersion: 'pxs-action/1',
  id: 'run',
  profile: 'side_chibi_64',
  direction: 'R',
  frameDurationMs: 120,
  loop: true,
  weaponSocket: 'weapon_float',
  preserveAirLift: true,
  taxonomy: {
    category: 'locomotion',
    vfxRefs: [
      { vfxId: 'vfx_sprint_legs', layer: 'back', triggerFrame: 0, endFrame: 3, anchor: { x: 32, y: 52 }, offset: { x: 0, y: 0 } },
      { vfxId: 'vfx_sprint_wind', layer: 'back', triggerFrame: 0, endFrame: 3, anchor: 'back', offset: { x: -12, y: 0 } },
    ],
  },
  frames: [
    { bob: -1, leanDeg: 8, legRFwd: -7.4, legLFwd: 6.8, footRLift: 4.2, footLLift: 0, toeRPitch: -46, toeLPitch: 6, armRSwing: 58, armLSwing: -54, elbowRBend: 44, elbowLBend: 18 },
    { bob: 0.8, leanDeg: 7, legRFwd: -1.2, legLFwd: 1.8, footRLift: 3.2, footLLift: 1.5, toeRPitch: -22, toeLPitch: -12, armRSwing: -12, armLSwing: 16, elbowRBend: 28, elbowLBend: 28 },
    { bob: -1, leanDeg: 8, legRFwd: 6.8, legLFwd: -7.4, footRLift: 0, footLLift: 4.2, toeRPitch: 6, toeLPitch: -46, armRSwing: -56, armLSwing: 64, elbowRBend: 18, elbowLBend: 46 },
    { bob: 0.8, leanDeg: 7, legRFwd: 1.8, legLFwd: -1.2, footRLift: 1.5, footLLift: 3.2, toeRPitch: -12, toeLPitch: -22, armRSwing: 16, armLSwing: -12, elbowRBend: 28, elbowLBend: 28 },
  ],
};

const JUMP_ACTION: ActionSpec = {
  schemaVersion: 'pxs-action/1',
  id: 'jump',
  profile: 'side_chibi_64',
  direction: 'R',
  frameDurationMs: 140,
  loop: false,
  weaponSocket: 'weapon_float',
  preserveAirLift: true,
  frames: [
    { bob: -1.8, airLift: 0, leanDeg: 6, legRFwd: -2.2, legLFwd: 2.6, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -42, armLSwing: -34, elbowRBend: 24, elbowLBend: 24 },
    { bob: 0, airLift: 2.5, leanDeg: 2, legRFwd: -4, legLFwd: 4.2, footRLift: 2.8, footLLift: 1.8, toeRPitch: -32, toeLPitch: -18, armRSwing: 68, armLSwing: 76, elbowRBend: 32, elbowLBend: 36 },
    { bob: 0, airLift: 3.2, leanDeg: 3, legRFwd: -5.2, legLFwd: 5, footRLift: 4.4, footLLift: 3.6, toeRPitch: -40, toeLPitch: -24, armRSwing: -52, armLSwing: 74, elbowRBend: 20, elbowLBend: 44 },
    { bob: -1.5, airLift: 0, leanDeg: 4.5, legRFwd: -3, legLFwd: 3.4, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -34, armLSwing: 36, elbowRBend: 18, elbowLBend: 20 },
  ],
};

const ATTACK_ACTION: ActionSpec = {
  schemaVersion: 'pxs-action/1',
  id: 'attack',
  profile: 'side_chibi_64',
  direction: 'R',
  frameDurationMs: 110,
  loop: false,
  weaponSocket: 'hand_R',
  frames: [
    { bob: -1, leanDeg: -4, legRFwd: -2.8, legLFwd: 3, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -140, armLSwing: 34, elbowRBend: 30, elbowLBend: 18 },
    { bob: -2.2, leanDeg: -7, legRFwd: -3.4, legLFwd: 3.8, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -158, armLSwing: 44, elbowRBend: 40, elbowLBend: 24 },
    { bob: -1.2, leanDeg: 13, legRFwd: 4.8, legLFwd: -5.6, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 46, armLSwing: -68, elbowRBend: 6, elbowLBend: 30 },
    { bob: -0.6, leanDeg: 8, legRFwd: 3, legLFwd: -3.8, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 18, armLSwing: -44, elbowRBend: 20, elbowLBend: 25 },
  ],
};

const HIT_ACTION: ActionSpec = {
  schemaVersion: 'pxs-action/1',
  id: 'hit',
  profile: 'side_chibi_64',
  direction: 'R',
  frameDurationMs: 120,
  loop: false,
  weaponSocket: 'weapon_float',
  preserveAirLift: false,
  frames: [
    { bob: -1.2, leanDeg: -15, legRFwd: -5.2, legLFwd: 4.6, footRLift: 0, footLLift: 2, toeRPitch: 0, toeLPitch: -18, armRSwing: 48, armLSwing: 38, elbowRBend: 36, elbowLBend: 30 },
    { bob: -2.6, leanDeg: -10, legRFwd: -4, legLFwd: 3.8, footRLift: 0, footLLift: 1.4, toeRPitch: 0, toeLPitch: -22, armRSwing: 76, armLSwing: 66, elbowRBend: 94, elbowLBend: 98 },
    { bob: -1.8, leanDeg: -5, legRFwd: -6.4, legLFwd: 5.6, footRLift: 1.8, footLLift: 0, toeRPitch: -30, toeLPitch: 8, armRSwing: 54, armLSwing: 40, elbowRBend: 70, elbowLBend: 74 },
    { bob: -0.6, leanDeg: 1.5, legRFwd: -2, legLFwd: 2.2, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -16, armLSwing: 22, elbowRBend: 22, elbowLBend: 20 },
  ],
};

const CAST_ACTION: ActionSpec = {
  schemaVersion: 'pxs-action/1',
  id: 'cast',
  profile: 'side_chibi_64',
  direction: 'R',
  frameDurationMs: 170,
  loop: false,
  weaponSocket: 'weapon_float',
  preserveAirLift: true,
  taxonomy: {
    category: 'combat',
    vfxRefs: [
      { vfxId: 'vfx_cast_charge', layer: 'back', triggerFrame: 0, endFrame: 1, anchor: 'weapon_float', offset: { x: -2, y: 0 } },
      { vfxId: 'vfx_cast_burst', layer: 'front', triggerFrame: 2, endFrame: 3, anchor: 'weapon_float', offset: { x: -6, y: 0 } },
    ],
  },
  frames: [
    { bob: 0, airLift: 0, leanDeg: -2, legRFwd: -0.6, legLFwd: 0.6, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 28, armLSwing: 32, elbowRBend: 65, elbowLBend: 65 },
    { bob: 0, airLift: 2.8, leanDeg: 0, legRFwd: -1.4, legLFwd: 1.4, footRLift: 2.2, footLLift: 2, toeRPitch: 0, toeLPitch: 0, armRSwing: -148, armLSwing: -138, elbowRBend: 18, elbowLBend: 18 },
    { bob: 0, airLift: 2.2, leanDeg: 0, legRFwd: -1.2, legLFwd: 1.2, footRLift: 2, footLLift: 1.8, toeRPitch: 0, toeLPitch: 0, armRSwing: 86, armLSwing: 84, elbowRBend: 4, elbowLBend: 4 },
    { bob: -0.4, airLift: 0, leanDeg: 0, legRFwd: -0.6, legLFwd: 0.6, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 16, armLSwing: 18, elbowRBend: 20, elbowLBend: 20 },
  ],
};

export const SIDE_CHIBI_64_ACTION_PRESETS: Readonly<Record<string, ActionSpec>> = {
  idle: IDLE_ACTION,
  walk: WALK_ACTION,
  run: RUN_ACTION,
  jump: JUMP_ACTION,
  attack: ATTACK_ACTION,
  hit: HIT_ACTION,
  cast: CAST_ACTION,
};
