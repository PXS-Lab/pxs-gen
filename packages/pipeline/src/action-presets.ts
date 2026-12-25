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

const WALK_EXHAUSTED_ACTION: ActionSpec = {
  schemaVersion: 'pxs-action/1',
  id: 'walk_exhausted',
  profile: 'side_chibi_64',
  direction: 'R',
  frameDurationMs: 240,
  loop: true,
  weaponSocket: 'weapon_float',
  preserveAirLift: false,
  taxonomy: {
    canonicalId: 'walk_exhausted',
    category: 'locomotion',
    weaponClass: 'any',
    styleVariant: 'default',
    aliases: ['walk_exhausted'],
    vfxRefs: [
      { vfxId: 'vfx_exhaust_sweat', layer: 'front', triggerFrame: 1, endFrame: 3, anchor: 'head_top', offset: { x: 12, y: 10 } },
    ],
  },
  frames: [
    { bob: 1.2, leanDeg: 8, legRFwd: -2.0, legLFwd: 2.2, footRLift: 0, footLLift: 1.8, toeRPitch: 0, toeLPitch: -14, armRSwing: -18, armLSwing: 22, elbowRBend: 26, elbowLBend: 30 },
    { bob: 0.2, leanDeg: 10, legRFwd: -4.2, legLFwd: 4.0, footRLift: 1.2, footLLift: 0, toeRPitch: -18, toeLPitch: 2, armRSwing: 12, armLSwing: -10, elbowRBend: 34, elbowLBend: 24 },
    { bob: 1.0, leanDeg: 9, legRFwd: 1.6, legLFwd: -1.8, footRLift: 1.4, footLLift: 0, toeRPitch: -8, toeLPitch: 0, armRSwing: -16, armLSwing: 20, elbowRBend: 28, elbowLBend: 32 },
    { bob: 0.0, leanDeg: 11, legRFwd: 4.0, legLFwd: -4.4, footRLift: 0, footLLift: 2.0, toeRPitch: 2, toeLPitch: -16, armRSwing: 10, armLSwing: -8, elbowRBend: 36, elbowLBend: 26 },
  ],
};

const SKID_ACTION: ActionSpec = {
  schemaVersion: 'pxs-action/1',
  id: 'skid',
  profile: 'side_chibi_64',
  direction: 'R',
  frameDurationMs: 140,
  loop: false,
  weaponSocket: 'weapon_float',
  preserveAirLift: false,
  taxonomy: {
    canonicalId: 'skid',
    category: 'locomotion',
    weaponClass: 'any',
    styleVariant: 'default',
    aliases: ['skid'],
    vfxRefs: [
      { vfxId: 'vfx_skid_dust', layer: 'back', triggerFrame: 0, endFrame: 2, anchor: { x: 24, y: 54 }, offset: { x: 0, y: 0 } },
    ],
  },
  frames: [
    { bob: -2.0, leanDeg: -16, legRFwd: 7.8, legLFwd: -5.6, footRLift: 0, footLLift: 1.8, toeRPitch: -18, toeLPitch: 8, armRSwing: 64, armLSwing: 78, elbowRBend: 30, elbowLBend: 38 },
    { bob: -3.0, leanDeg: -20, legRFwd: 10.0, legLFwd: -7.0, footRLift: 0, footLLift: 2.6, toeRPitch: -24, toeLPitch: 12, armRSwing: 76, armLSwing: 88, elbowRBend: 24, elbowLBend: 32 },
    { bob: -2.4, leanDeg: -14, legRFwd: 8.8, legLFwd: -6.2, footRLift: 0, footLLift: 1.4, toeRPitch: -16, toeLPitch: 6, armRSwing: 58, armLSwing: 72, elbowRBend: 34, elbowLBend: 42 },
    { bob: -0.8, leanDeg: -4, legRFwd: 5.2, legLFwd: -3.6, footRLift: 0, footLLift: 0, toeRPitch: -6, toeLPitch: 0, armRSwing: 32, armLSwing: 44, elbowRBend: 26, elbowLBend: 30 },
  ],
};

const FALL_ACTION: ActionSpec = {
  schemaVersion: 'pxs-action/1',
  id: 'fall',
  profile: 'side_chibi_64',
  direction: 'R',
  frameDurationMs: 150,
  loop: false,
  weaponSocket: 'weapon_float',
  preserveAirLift: true,
  taxonomy: {
    canonicalId: 'fall',
    category: 'locomotion',
    weaponClass: 'any',
    styleVariant: 'default',
    aliases: ['fall'],
  },
  frames: [
    { bob: -5.0, airLift: 7.2, leanDeg: 55, legRFwd: 8.0, legLFwd: 6.0, footRLift: 8.0, footLLift: 7.0, toeRPitch: -50, toeLPitch: -45, armRSwing: -78, armLSwing: 84, elbowRBend: 28, elbowLBend: 34 },
    { bob: -2.6, airLift: 5.2, leanDeg: 40, legRFwd: 9.0, legLFwd: 7.0, footRLift: 7.0, footLLift: 6.0, toeRPitch: -46, toeLPitch: -40, armRSwing: -68, armLSwing: 74, elbowRBend: 34, elbowLBend: 40 },
    { bob: -0.2, airLift: 3.2, leanDeg: 25, legRFwd: 7.0, legLFwd: 5.0, footRLift: 5.0, footLLift: 4.0, toeRPitch: -38, toeLPitch: -32, armRSwing: -48, armLSwing: 54, elbowRBend: 42, elbowLBend: 48 },
    { bob: 1.2, airLift: 0, leanDeg: 10, legRFwd: -4.0, legLFwd: 4.0, footRLift: 0, footLLift: 0, toeRPitch: -20, toeLPitch: -8, armRSwing: 30, armLSwing: 40, elbowRBend: 48, elbowLBend: 54 },
  ],
};

const ROLL_ACTION: ActionSpec = {
  schemaVersion: 'pxs-action/1',
  id: 'roll',
  profile: 'side_chibi_64',
  direction: 'R',
  frameDurationMs: 130,
  loop: false,
  weaponSocket: 'weapon_float',
  preserveAirLift: true,
  taxonomy: {
    canonicalId: 'roll',
    category: 'locomotion',
    weaponClass: 'any',
    styleVariant: 'default',
    aliases: ['roll'],
    vfxRefs: [
      { vfxId: 'vfx_roll_ball', layer: 'back', triggerFrame: 0, endFrame: 3, anchor: { x: 32, y: 46 }, offset: { x: 0, y: 0 } },
    ],
  },
  frames: [
    { bob: 4.0, airLift: 0, leanDeg: -120, legRFwd: 6.0, legLFwd: 4.0, footRLift: 17.0, footLLift: 16.0, toeRPitch: -78, toeLPitch: -72, armRSwing: -80, armLSwing: -70, elbowRBend: 120, elbowLBend: 125, bodyYawDeg: 8, headFollow: { base: 0.35, slope: 0.006, cap: 0.9 } },
    { bob: -10.0, airLift: 0, leanDeg: -45, legRFwd: 8.0, legLFwd: 6.0, footRLift: 19.0, footLLift: 18.0, toeRPitch: -85, toeLPitch: -78, armRSwing: -90, armLSwing: -80, elbowRBend: 125, elbowLBend: 130, bodyYawDeg: 8, headFollow: { base: 0.35, slope: 0.006, cap: 0.9 } },
    { bob: 0, airLift: 19.0, leanDeg: 135, legRFwd: 7.0, legLFwd: 5.0, footRLift: 18.0, footLLift: 17.0, toeRPitch: -82, toeLPitch: -75, armRSwing: -95, armLSwing: -85, elbowRBend: 130, elbowLBend: 135, bodyYawDeg: 8, headFollow: { base: 0.35, slope: 0.006, cap: 0.9 } },
    { bob: -6.0, airLift: 0, leanDeg: 60, legRFwd: 5.0, legLFwd: 3.0, footRLift: 16.0, footLLift: 15.0, toeRPitch: -72, toeLPitch: -65, armRSwing: -80, armLSwing: -70, elbowRBend: 120, elbowLBend: 125, bodyYawDeg: 8, headFollow: { base: 0.35, slope: 0.006, cap: 0.9 } },
  ],
};

const GUARD_ACTION: ActionSpec = {
  schemaVersion: 'pxs-action/1',
  id: 'guard',
  profile: 'side_chibi_64',
  direction: 'R',
  frameDurationMs: 220,
  loop: true,
  weaponSocket: 'weapon_float',
  preserveAirLift: false,
  taxonomy: {
    canonicalId: 'guard',
    category: 'defense',
    weaponClass: 'any',
    styleVariant: 'default',
    aliases: ['guard'],
  },
  frames: [
    { bob: -1.4, leanDeg: -4, legRFwd: -4.2, legLFwd: 4.8, footRLift: 0, footLLift: 0, toeRPitch: -4, toeLPitch: 4, armRSwing: 62, armLSwing: 48, elbowRBend: 82, elbowLBend: 92 },
    { bob: -1.8, leanDeg: -6, legRFwd: -4.8, legLFwd: 5.2, footRLift: 0, footLLift: 0, toeRPitch: -6, toeLPitch: 6, armRSwing: 70, armLSwing: 54, elbowRBend: 88, elbowLBend: 98 },
    { bob: -1.6, leanDeg: -5, legRFwd: -4.6, legLFwd: 5.0, footRLift: 0, footLLift: 0, toeRPitch: -5, toeLPitch: 5, armRSwing: 66, armLSwing: 50, elbowRBend: 86, elbowLBend: 96 },
    { bob: -1.4, leanDeg: -4, legRFwd: -4.2, legLFwd: 4.8, footRLift: 0, footLLift: 0, toeRPitch: -4, toeLPitch: 4, armRSwing: 62, armLSwing: 48, elbowRBend: 82, elbowLBend: 92 },
  ],
};

const PARRY_RECOIL_ACTION: ActionSpec = {
  schemaVersion: 'pxs-action/1',
  id: 'parry_recoil',
  profile: 'side_chibi_64',
  direction: 'R',
  frameDurationMs: 110,
  loop: false,
  weaponSocket: 'weapon_float',
  preserveAirLift: false,
  taxonomy: {
    canonicalId: 'parry_recoil',
    category: 'defense',
    weaponClass: 'any',
    styleVariant: 'default',
    aliases: ['parry_recoil'],
  },
  frames: [
    { bob: -1.6, leanDeg: 4, legRFwd: -4.0, legLFwd: 4.6, footRLift: 0, footLLift: 0, toeRPitch: -4, toeLPitch: 4, armRSwing: 84, armLSwing: 62, elbowRBend: 54, elbowLBend: 76 },
    { bob: -3.0, leanDeg: -18, legRFwd: -6.4, legLFwd: 5.2, footRLift: 0, footLLift: 2.4, toeRPitch: -12, toeLPitch: -24, armRSwing: 34, armLSwing: 86, elbowRBend: 88, elbowLBend: 64 },
    { bob: -2.2, leanDeg: -10, legRFwd: -5.6, legLFwd: 4.8, footRLift: 1.6, footLLift: 0, toeRPitch: -28, toeLPitch: 6, armRSwing: 48, armLSwing: 72, elbowRBend: 72, elbowLBend: 82 },
    { bob: -0.8, leanDeg: 2, legRFwd: -3.0, legLFwd: 3.4, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 24, armLSwing: 36, elbowRBend: 42, elbowLBend: 48 },
  ],
};

const DEATH_ACTION: ActionSpec = {
  schemaVersion: 'pxs-action/1',
  id: 'death',
  profile: 'side_chibi_64',
  direction: 'R',
  frameDurationMs: 180,
  loop: false,
  weaponSocket: 'weapon_float',
  preserveAirLift: false,
  taxonomy: {
    canonicalId: 'death',
    category: 'reaction',
    weaponClass: 'any',
    styleVariant: 'default',
    aliases: ['death'],
  },
  frames: [
    { bob: -1.0, leanDeg: -12, legRFwd: -4.8, legLFwd: 4.2, footRLift: 0, footLLift: 1.2, toeRPitch: -8, toeLPitch: 4, armRSwing: 42, armLSwing: 58, elbowRBend: 38, elbowLBend: 46 },
    { bob: -4.0, leanDeg: 34, legRFwd: -7.0, legLFwd: 6.4, footRLift: 1.8, footLLift: 3.0, toeRPitch: -24, toeLPitch: 12, armRSwing: 66, armLSwing: 82, elbowRBend: 52, elbowLBend: 58 },
    { bob: -8.0, leanDeg: 72, legRFwd: -9.0, legLFwd: 8.0, footRLift: 2.8, footLLift: 4.2, toeRPitch: -36, toeLPitch: 20, armRSwing: 88, armLSwing: 104, elbowRBend: 64, elbowLBend: 70 },
    { bob: -10.0, leanDeg: 88, legRFwd: -10.0, legLFwd: 9.0, footRLift: 1.0, footLLift: 2.2, toeRPitch: -12, toeLPitch: 6, armRSwing: 96, armLSwing: 112, elbowRBend: 72, elbowLBend: 76, bodyYawDeg: 40 },
  ],
};

const ATTACK_UNARMED_ACTION: ActionSpec = {
  schemaVersion: 'pxs-action/1',
  id: 'attack_unarmed',
  profile: 'side_chibi_64',
  direction: 'R',
  frameDurationMs: 103,
  loop: true,
  weaponSocket: 'weapon_float',
  preserveAirLift: false,
  taxonomy: {
    canonicalId: 'attack_unarmed',
    category: 'combat',
    weaponClass: 'unarmed',
    styleVariant: 'default',
    aliases: ['attack_unarmed'],
    vfxRefs: [
      { vfxId: 'vfx_punch_burst', layer: 'front', triggerFrame: 1, endFrame: 2, anchor: 'hand_R', offset: { x: 12, y: 0 } },
    ],
  },
  frames: [
    { bob: -1.2, leanDeg: -5, legRFwd: -2.0, legLFwd: 2.4, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -46, armLSwing: 30, elbowRBend: 66, elbowLBend: 40 },
    { bob: -1.6, leanDeg: 12, legRFwd: 3.6, legLFwd: -4.0, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 86, armLSwing: -34, elbowRBend: 6, elbowLBend: 34 },
    { bob: -1.2, leanDeg: 8, legRFwd: 2.4, legLFwd: -2.8, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 66, armLSwing: -24, elbowRBend: 22, elbowLBend: 30 },
    { bob: -0.6, leanDeg: 1, legRFwd: 0.4, legLFwd: -0.6, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 20, armLSwing: 18, elbowRBend: 42, elbowLBend: 30 },
  ],
};

export const SIDE_CHIBI_64_ACTION_PRESETS: Readonly<Record<string, ActionSpec>> = {
  idle: IDLE_ACTION,
  walk: WALK_ACTION,
  run: RUN_ACTION,
  walk_exhausted: WALK_EXHAUSTED_ACTION,
  skid: SKID_ACTION,
  jump: JUMP_ACTION,
  fall: FALL_ACTION,
  roll: ROLL_ACTION,
  guard: GUARD_ACTION,
  parry_recoil: PARRY_RECOIL_ACTION,
  hit: HIT_ACTION,
  death: DEATH_ACTION,
  attack_unarmed: ATTACK_UNARMED_ACTION,
  cast: CAST_ACTION,
  attack: ATTACK_ACTION,
};
