import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { inferActionRequirements } from '../../runtime/src/action-taxonomy.ts';
import type { VfxRef } from '../../runtime/src/vfx-types.ts';
import { SIDE_CHIBI_64_ACTION_PRESETS } from '../src/action-presets.ts';
import { emitAction, PART_MASK_LAYERS, renderSide2Frame, type ActionSpec, type EmittedAction } from '../src/ik-emitter.ts';
import { decodeSpriteIndices, renderHairLayer, renderOutfitLayer, renderSerialized, type RigCharacterBundle, type SerializedActionSingle } from '../src/rig-pipeline.ts';
import { composeRigFrame, type RgbaSprite } from '../src/rig-compositor.ts';
import { SIDE_CHIBI_64_PROFILE } from '../src/rig-profile.ts';

const ACTIONS_DIR = fileURLToPath(new URL('../actions/side_chibi_64', import.meta.url));

function withoutRequirements(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutRequirements);
  if (value === null || typeof value !== 'object') return value;
  const result: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (key === 'requirements') continue;
    const next = withoutRequirements(child);
    if (next !== undefined) result[key] = next;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

const CORE_STATES = {
  death: { category: 'reaction', loop: false, preserveAirLift: false, weaponSocket: 'weapon_float' },
  fall: { category: 'locomotion', loop: false, preserveAirLift: true, weaponSocket: 'weapon_float' },
  guard: { category: 'defense', loop: true, preserveAirLift: false, weaponSocket: 'hand_R' },
  parry_recoil: { category: 'defense', loop: false, preserveAirLift: false, weaponSocket: 'weapon_float' },
  roll: {
    category: 'locomotion', loop: false, preserveAirLift: true, weaponSocket: 'weapon_float',
    vfxRefs: [{ vfxId: 'vfx_roll_ball', layer: 'back', triggerFrame: 0, endFrame: 3, anchor: { x: 32, y: 46 }, offset: { x: 0, y: 0 } }],
  },
  skid: {
    category: 'locomotion', loop: false, preserveAirLift: false, weaponSocket: 'weapon_float',
    vfxRefs: [{ vfxId: 'vfx_skid_dust', layer: 'back', triggerFrame: 0, endFrame: 2, anchor: { x: 24, y: 54 }, offset: { x: 0, y: 0 } }],
  },
  walk_exhausted: {
    category: 'locomotion', loop: true, preserveAirLift: false, weaponSocket: 'weapon_float',
    vfxRefs: [{ vfxId: 'vfx_exhaust_sweat', layer: 'front', triggerFrame: 1, endFrame: 3, anchor: 'head_top', offset: { x: 12, y: 10 } }],
  },
} as const;

type TaxonomyActionSpec = ActionSpec & {
  taxonomy: {
    canonicalId: string;
    category: (typeof CORE_STATES)[keyof typeof CORE_STATES]['category'];
    weaponClass: 'any';
    styleVariant: 'default';
    aliases: string[];
    vfxRefs?: VfxRef[];
  };
};

const EXISTING_ACTIONS: Record<string, ActionSpec> = {
  idle: {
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
  },
  walk: {
    schemaVersion: 'pxs-action/1',
    id: 'walk',
    profile: 'side_chibi_64',
    direction: 'R',
    frameDurationMs: 180,
    loop: true,
    weaponSocket: 'weapon_float',
    frames: [
      { bob: 0.8, leanDeg: 1.5, legRFwd: -2.2, legLFwd: 2.4, footRLift: 0, footLLift: 3.2, toeRPitch: 0, toeLPitch: -22, armRSwing: -36, armLSwing: 44, elbowRBend: 10, elbowLBend: 20 },
      { bob: -0.3, leanDeg: 2.5, legRFwd: -6.4, legLFwd: 6.0, footRLift: 2.2, footLLift: 0, toeRPitch: -32, toeLPitch: 2, armRSwing: 20, armLSwing: -16, elbowRBend: 34, elbowLBend: 10 },
      { bob: 0.8, leanDeg: 1.5, legRFwd: 1.0, legLFwd: -1.2, footRLift: 1.6, footLLift: 0, toeRPitch: -10, toeLPitch: 0, armRSwing: -36, armLSwing: 44, elbowRBend: 10, elbowLBend: 20 },
      { bob: -0.3, leanDeg: 3.5, legRFwd: 5.8, legLFwd: -6.8, footRLift: 0, footLLift: 3.8, toeRPitch: 2, toeLPitch: -44, armRSwing: -58, armLSwing: 66, elbowRBend: 12, elbowLBend: 42 },
    ],
  },
  run: {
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
      { bob: -1.0, leanDeg: 8, legRFwd: -7.4, legLFwd: 6.8, footRLift: 4.2, footLLift: 0, toeRPitch: -46, toeLPitch: 6, armRSwing: 58, armLSwing: -54, elbowRBend: 44, elbowLBend: 18 },
      { bob: 0.8, leanDeg: 7, legRFwd: -1.2, legLFwd: 1.8, footRLift: 3.2, footLLift: 1.5, toeRPitch: -22, toeLPitch: -12, armRSwing: -12, armLSwing: 16, elbowRBend: 28, elbowLBend: 28 },
      { bob: -1.0, leanDeg: 8, legRFwd: 6.8, legLFwd: -7.4, footRLift: 0, footLLift: 4.2, toeRPitch: 6, toeLPitch: -46, armRSwing: -56, armLSwing: 64, elbowRBend: 18, elbowLBend: 46 },
      { bob: 0.8, leanDeg: 7, legRFwd: 1.8, legLFwd: -1.2, footRLift: 1.5, footLLift: 3.2, toeRPitch: -12, toeLPitch: -22, armRSwing: 16, armLSwing: -12, elbowRBend: 28, elbowLBend: 28 },
    ],
  },
  jump: {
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
      { bob: 0, airLift: 2.5, leanDeg: 2, legRFwd: -4.0, legLFwd: 4.2, footRLift: 2.8, footLLift: 1.8, toeRPitch: -32, toeLPitch: -18, armRSwing: 68, armLSwing: 76, elbowRBend: 32, elbowLBend: 36 },
      { bob: 0, airLift: 3.2, leanDeg: 3, legRFwd: -5.2, legLFwd: 5.0, footRLift: 4.4, footLLift: 3.6, toeRPitch: -40, toeLPitch: -24, armRSwing: -52, armLSwing: 74, elbowRBend: 20, elbowLBend: 44 },
      { bob: -1.5, airLift: 0, leanDeg: 4.5, legRFwd: -3.0, legLFwd: 3.4, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -34, armLSwing: 36, elbowRBend: 18, elbowLBend: 20 },
    ],
  },
  attack: {
    schemaVersion: 'pxs-action/1',
    id: 'attack',
    profile: 'side_chibi_64',
    direction: 'R',
    frameDurationMs: 110,
    loop: false,
    weaponSocket: 'hand_R',
    frames: [
      { bob: -1.0, leanDeg: -4, legRFwd: -2.8, legLFwd: 3.0, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -140, armLSwing: 34, elbowRBend: 30, elbowLBend: 18 },
      { bob: -2.2, leanDeg: -7, legRFwd: -3.4, legLFwd: 3.8, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -158, armLSwing: 44, elbowRBend: 40, elbowLBend: 24 },
      { bob: -1.2, leanDeg: 13, legRFwd: 4.8, legLFwd: -5.6, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 46, armLSwing: -68, elbowRBend: 6, elbowLBend: 30 },
      { bob: -0.6, leanDeg: 8, legRFwd: 3.0, legLFwd: -3.8, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 18, armLSwing: -44, elbowRBend: 20, elbowLBend: 25 },
    ],
  },
  hit: {
    schemaVersion: 'pxs-action/1',
    id: 'hit',
    profile: 'side_chibi_64',
    direction: 'R',
    frameDurationMs: 120,
    loop: false,
    weaponSocket: 'weapon_float',
    preserveAirLift: false,
    frames: [
      { bob: -1.2, leanDeg: -15, legRFwd: -5.2, legLFwd: 4.6, footRLift: 0, footLLift: 2.0, toeRPitch: 0, toeLPitch: -18, armRSwing: 48, armLSwing: 38, elbowRBend: 36, elbowLBend: 30 },
      { bob: -2.6, leanDeg: -10, legRFwd: -4.0, legLFwd: 3.8, footRLift: 0, footLLift: 1.4, toeRPitch: 0, toeLPitch: -22, armRSwing: 76, armLSwing: 66, elbowRBend: 94, elbowLBend: 98 },
      { bob: -1.8, leanDeg: -5, legRFwd: -6.4, legLFwd: 5.6, footRLift: 1.8, footLLift: 0, toeRPitch: -30, toeLPitch: 8, armRSwing: 54, armLSwing: 40, elbowRBend: 70, elbowLBend: 74 },
      { bob: -0.6, leanDeg: 1.5, legRFwd: -2.0, legLFwd: 2.2, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -16, armLSwing: 22, elbowRBend: 22, elbowLBend: 20 },
    ],
  },
  cast: {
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
      { bob: 0, airLift: 2.8, leanDeg: 0, legRFwd: -1.4, legLFwd: 1.4, footRLift: 2.2, footLLift: 2.0, toeRPitch: 0, toeLPitch: 0, armRSwing: -148, armLSwing: -138, elbowRBend: 18, elbowLBend: 18 },
      { bob: 0, airLift: 2.2, leanDeg: 0, legRFwd: -1.2, legLFwd: 1.2, footRLift: 2.0, footLLift: 1.8, toeRPitch: 0, toeLPitch: 0, armRSwing: 86, armLSwing: 84, elbowRBend: 4, elbowLBend: 4 },
      { bob: -0.4, airLift: 0, leanDeg: 0, legRFwd: -0.6, legLFwd: 0.6, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 16, armLSwing: 18, elbowRBend: 20, elbowLBend: 20 },
    ],
  },
};

const EXISTING_ACTION_OBJECT_SHA256: Record<string, string> = {
  idle: 'e8f7d110775d88fefc22bfdfdce82567fe5907c8a2515d64367a7bbcc535be20',
  walk: '2542ed1fd49ac24eccd46c9cb1860bde2652d2be0f4ac4ac35e14ddaa6165f1b',
  run: 'de448fb3de86c97d43f6f763c69681fdb1bbd5a89d80ffd43915ab11629468ac',
  jump: '8ef7d0e3a2bf539a62314a67cee09b10f056692e6a4021deb4eaf27191d4fd2d',
  attack: '2fa96e598d35a45c2a00504e2b84f22cad84fa0617fc833ff1bd0f212cf4ae5d',
  hit: '5426859fcf45019b8ea147bc65185a70da3444dcc89e1a4ee255a3238daf84bd',
  cast: '22ef0e39facecd13b5f76455e8e37d21442f8bd066118ab93f35f2c27716a7c1',
};

const EXISTING_FRAME_BASELINES: Record<string, string[]> = {
  idle: [
    '44bfb50d9f30b7bff8d0c53e067e3a9c822dda1a82eed12009bb3cb09cabb5cd',
    '4332758395bdf95cbb13a09c3d2a5e4fd0c27371adb85fb0bf7e9f34895d8964',
    '7fdda796039470ab0be1a558f059a2cb555ea1e4b6e2b1b672fb6f2912329bf4',
    '4332758395bdf95cbb13a09c3d2a5e4fd0c27371adb85fb0bf7e9f34895d8964',
  ],
  walk: [
    '30d4fbc0221c5baaead6ecea621b5a07211707a5e8832ffb9d6b5707f7ce9460',
    'a3681634d2cf0c541098e53282d7e743d4d38def321d67abd05dfa7ee550f04a',
    '193bad0ffc57b4ccb2b053850742f508f1b897775e5d1d2a20c661adde8eec72',
    'd6224ecb325c319d6527003a716d6beee8d5dc59d74e84bfb8771f28a7964bbe',
  ],
  run: [
    '8e6c26b879f9506e34d7e2684dd01129fab79e812fc4318408b17e8190553610',
    'de26955a95949d3e76707518d8327f83718182a216433b5bdaa68c2322ec572d',
    '8c9a63650c4d9ff24dff6c87fd04450303fea8cc1ff8ca977c84daa44a821dcd',
    'c732847e960327c78f662bd532d1b85225eebdcdf1e252b3c38413fffcb9fc4f',
  ],
  jump: [
    'b77085ab8d97d05846ed58effff8740e81561c34252c8272f93bada642c4b674',
    '39f1785166be6eb8c9bce7ab14e6f494b9b459b95a6cd72b4082b46b5d87277d',
    '5799bc8736493f7e45da64858ed946c19c9b9da1dc0d5c6f8c680473eeb1e557',
    '4c3f7aca35c57c1f0d8329acfdee0051bd69cd45d45500f6cdd5cc8ed193c7b3',
  ],
  attack: [
    '540ba863a72fd8a01113c821fa5839cb808c63541d0c07342933dc32649e72ba',
    'e21fbaf741f41d9c75b364b051dfc8f82a797f70b2076a96fa028b2ea33ca3d3',
    'b6cea7a53bd748f02521dee9ebcb5c95254d828571968533f6e9b91391ff9237',
    'beca8602b96d8d74179e4b9c71c8ce5b2c8f41bc4417ebbd80191b10ad13ec0d',
  ],
  hit: [
    '454de60d9d5cac6e705206e847cd547f670a419bc5ca1f7ca077fd7a7f50ba6f',
    'f1e38c24260f703117ebf2e8f1b81ad2166ad5f12e3b97f0d11dd6e03224903b',
    '41f6216ea7729ba100f16aba4f1e22d17f3998503724621d4b40745f0390e15d',
    '5e0ab9a69bc66cc8e3a7d093e1e38d5196a9f189ed7a4840b47b09981889a6c5',
  ],
  cast: [
    '44369fe579e8cd2b92c68ed1db9323c96ed6d28f1d889915d937937f8fb5850c',
    '1ccd643d742b9cdb313d80c76d8477927e2d76cd54ffcb0a1a3caa648b1c25ab',
    '257daa8e901a3521dcc4adeb84fc94126e2c7e8acd310b7d20fdb95e90d13a5a',
    '6c78ba46244ea60dfdd4b38418ad040489eee0c1bd8553c6531bd0593a923c53',
  ],
};

const loadAction = async (id: string): Promise<ActionSpec> => JSON.parse(
  await readFile(join(ACTIONS_DIR, `${id}.json`), 'utf8'),
) as ActionSpec;

const loadCompiledRig = async (): Promise<RigCharacterBundle> => JSON.parse(
  await readFile(new URL('../rigs/side_chibi_64_mvp/rig.json', import.meta.url), 'utf8'),
) as RigCharacterBundle;

interface IndexedPayload {
  width: number;
  height: number;
  indices: string;
  codec?: 'raw-b64/1' | 'rle-b64/1';
}

const sliceCompiledFrame = (strip: RgbaSprite, frame: number): RgbaSprite => {
  const rgba = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y += 1) {
    const src = (y * strip.width + frame * 64) * 4;
    rgba.set(strip.rgba.subarray(src, src + 64 * 4), y * 64 * 4);
  }
  return { width: 64, height: 64, rgba };
};

type TestOutfit = 'base' | 'adventurer_tunic';

const composeCompiledTestFrame = (action: SerializedActionSingle, frame: number, outfitId: TestOutfit): RgbaSprite => {
  const base = sliceCompiledFrame(renderSerialized(action.strip, 'original'), frame);
  if (outfitId !== 'base') {
    const outfitSet = action.outfits![outfitId]!;
    return renderOutfitLayer(outfitSet.frames[frame]!, outfitSet, 'original');
  }
  const hairSet = action.hairLayers;
  if (!hairSet) return base;
  const hairFrame = hairSet.frames[frame]!;
  const hair = {
    bangs: renderHairLayer(hairFrame.hair_bangs, hairSet, 'original'),
    back: renderHairLayer(hairFrame.hair_back, hairSet, 'original'),
    top: renderHairLayer(hairFrame.hair_top, hairSet, 'original'),
  };
  return composeRigFrame({ base, hair });
};

const dilateHeadMask = (mask: Uint8Array, radius: number): Uint8Array => {
  const out = new Uint8Array(64 * 64);
  for (let y = 0; y < 64; y += 1) for (let x = 0; x < 64; x += 1) {
    if (mask[y * 64 + x] !== 1) continue;
    for (let dy = -radius; dy <= radius; dy += 1) for (let dx = -radius; dx <= radius; dx += 1) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && nx < 64 && ny >= 0 && ny < 64) out[ny * 64 + nx] = 1;
    }
  }
  return out;
};

const detectSkinHead = (base: RgbaSprite): { mask: Uint8Array; area: number; bounds: { x0: number; y0: number; x1: number; y1: number } | null } => {
  const skin = new Uint8Array(64 * 64);
  for (let y = 0; y < 64; y += 1) for (let x = 0; x < 64; x += 1) {
    const s = (y * 64 + x) * 4;
    if (base.rgba[s + 3]! < 128) continue;
    const r = base.rgba[s]!, g = base.rgba[s + 1]!, b = base.rgba[s + 2]!;
    if (r >= 180 && g >= 140 && b >= 100 && r - g >= 15 && g - b >= 5 && r - b >= 40) skin[y * 64 + x] = 1;
  }
  const eroded = new Uint8Array(64 * 64);
  for (let y = 1; y < 63; y += 1) for (let x = 1; x < 63; x += 1) {
    let solid = 1;
    for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
      if (skin[(y + dy) * 64 + x + dx] !== 1) solid = 0;
    }
    if (solid === 1) eroded[y * 64 + x] = 1;
  }
  const visited = new Uint8Array(64 * 64);
  let best: number[] = [];
  for (let start = 0; start < 64 * 64; start += 1) {
    if (eroded[start] !== 1 || visited[start] === 1) continue;
    const queue = [start];
    visited[start] = 1;
    const pixels: number[] = [];
    for (let head = 0; head < queue.length; head += 1) {
      const p = queue[head]!;
      pixels.push(p);
      const x = p % 64, y = Math.floor(p / 64);
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || nx >= 64 || ny < 0 || ny >= 64) continue;
        const np = ny * 64 + nx;
        if (eroded[np] !== 1 || visited[np] === 1) continue;
        visited[np] = 1;
        queue.push(np);
      }
    }
    if (pixels.length > best.length) best = pixels;
  }
  const core = new Uint8Array(64 * 64);
  for (const p of best) core[p] = 1;
  const restored = dilateHeadMask(core, 3);
  const mask = new Uint8Array(64 * 64);
  let minX = 64, maxX = -1, minY = 64, maxY = -1;
  for (let p = 0; p < 64 * 64; p += 1) {
    if (restored[p] !== 1 || skin[p] !== 1) continue;
    mask[p] = 1;
    const x = p % 64, y = Math.floor(p / 64);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { mask, area: best.length, bounds: maxX >= 0 ? { x0: minX, y0: minY, x1: maxX, y1: maxY } : null };
};

const connectedComponentCount = (sprite: RgbaSprite): number => {
  const visited = new Uint8Array(64 * 64);
  let count = 0;
  for (let start = 0; start < 64 * 64; start += 1) {
    if (visited[start] === 1 || sprite.rgba[start * 4 + 3]! < 128) continue;
    count += 1;
    const queue = [start];
    visited[start] = 1;
    for (let head = 0; head < queue.length; head += 1) {
      const p = queue[head]!;
      const x = p % 64, y = Math.floor(p / 64);
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || nx >= 64 || ny < 0 || ny >= 64) continue;
        const np = ny * 64 + nx;
        if (visited[np] === 1 || sprite.rgba[np * 4 + 3]! < 128) continue;
        visited[np] = 1;
        queue.push(np);
      }
    }
  }
  return count;
};

function collectIndexedPayloads(value: unknown, out: IndexedPayload[]): void {
  if (value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach((item) => collectIndexedPayloads(item, out));
    return;
  }
  const object = value as Record<string, unknown>;
  if (typeof object.indices === 'string') {
    out.push(object as unknown as IndexedPayload);
    return;
  }
  Object.values(object).forEach((child) => collectIndexedPayloads(child, out));
}

const frameHash = (frame: ReturnType<typeof renderSide2Frame>): string => {
  const hash = createHash('sha256');
  hash.update('rgba\0');
  hash.update(frame.rgba);
  hash.update('partIds\0');
  hash.update(frame.partIds);
  return hash.digest('hex');
};

const silhouetteBounds = (emitted: EmittedAction) => emitted.sockets.frames.map((_, frameIndex) => {
  const center = SIDE_CHIBI_64_PROFILE.virtualGrid.centers[frameIndex]!;
  let minX = Infinity, maxX = -1, minY = Infinity, maxY = -1;
  for (let y = 0; y < emitted.partMask.height; y += 1) {
    for (let x = Math.max(0, center - SIDE_CHIBI_64_PROFILE.cell / 2); x < Math.min(emitted.partMask.width, center + SIDE_CHIBI_64_PROFILE.cell / 2); x += 1) {
      if (emitted.partMask.ids[y * emitted.partMask.width + x] === 0) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  return { width: maxX - minX + 1, height: maxY - minY + 1 };
});

test('seven core-state action files contain four frames and Taxonomy v1 metadata', async () => {
  for (const [id, expected] of Object.entries(CORE_STATES)) {
    const path = join(ACTIONS_DIR, `${id}.json`);
    assert.ok(existsSync(path), `${id}.json must exist`);
    const action = await loadAction(id) as TaxonomyActionSpec;
    assert.equal(action.schemaVersion, 'pxs-action/1', id);
    assert.equal(action.id, id);
    assert.equal(action.profile, 'side_chibi_64', id);
    assert.equal(action.frames.length, 4, `${id} must contain four frames`);
    assert.deepEqual(action.taxonomy, {
      canonicalId: id,
      category: expected.category,
      weaponClass: 'any',
      styleVariant: 'default',
      aliases: [id],
      ...('vfxRefs' in expected ? { vfxRefs: expected.vfxRefs } : {}),
    }, `${id} taxonomy`);
  }
});

test('core-state actions declare their required playback and socket semantics', async () => {
  for (const [id, expected] of Object.entries(CORE_STATES)) {
    const action = await loadAction(id);
    assert.equal(action.loop, expected.loop, `${id}.loop`);
    assert.equal(action.preserveAirLift, expected.preserveAirLift, `${id}.preserveAirLift`);
    assert.equal(action.weaponSocket, expected.weaponSocket, `${id}.weaponSocket`);
  }
});

test('existing seven action specs remain deep-equal to the baseline', async () => {
  for (const [id, expected] of Object.entries(EXISTING_ACTIONS)) {
    assert.deepEqual(await loadAction(id), expected, `${id} changed from the baseline`);
  }
});

test('run and cast preset, action JSON and compiled rig carry identical default VFX taxonomy', async () => {
  const rig = await loadCompiledRig();
  const expected = {
    run: {
      category: 'locomotion',
      vfxRefs: [
        { vfxId: 'vfx_sprint_legs', layer: 'back', triggerFrame: 0, endFrame: 3, anchor: { x: 32, y: 52 }, offset: { x: 0, y: 0 } },
        { vfxId: 'vfx_sprint_wind', layer: 'back', triggerFrame: 0, endFrame: 3, anchor: 'back', offset: { x: -12, y: 0 } },
      ],
    },
    cast: {
      category: 'combat',
      vfxRefs: [
        { vfxId: 'vfx_cast_charge', layer: 'back', triggerFrame: 0, endFrame: 1, anchor: 'weapon_float', offset: { x: -2, y: 0 } },
        { vfxId: 'vfx_cast_burst', layer: 'front', triggerFrame: 2, endFrame: 3, anchor: 'weapon_float', offset: { x: -6, y: 0 } },
      ],
    },
  } as const;
  for (const id of ['run', 'cast'] as const) {
    assert.deepEqual(SIDE_CHIBI_64_ACTION_PRESETS[id]!.taxonomy, expected[id], `${id} preset taxonomy`);
    const action = await loadAction(id);
    assert.deepEqual(action.taxonomy, expected[id], `${id} action JSON taxonomy`);
    const compiled = rig.actions[id]!.taxonomy;
    assert.deepEqual(withoutRequirements(compiled), expected[id], `${id} compiled rig taxonomy`);
    assert.ok(
      inferActionRequirements(id, { ...(compiled ?? { category: 'locomotion' }), requirements: undefined }) === undefined
        || (id === 'cast' && inferActionRequirements(id, { ...(compiled ?? { category: 'combat' }), requirements: undefined })!.length > 0),
      `${id} inferred requirements`,
    );
    assert.deepEqual(action.taxonomy, withoutRequirements(compiled), `${id} source/compiled taxonomy parity`);
  }
});

test('cast keeps the exact front-hover socket sequence', () => {
  const emitted = emitAction({ action: EXISTING_ACTIONS.cast!, profile: SIDE_CHIBI_64_PROFILE });
  assert.deepEqual(
    emitted.sockets.frames.map((frame) => frame.sockets.weapon_float!.layer),
    ['front', 'front', 'front', 'front'],
  );
  const positions = emitted.sockets.frames
    .map((frame) => `${frame.sockets.weapon_float!.x},${frame.sockets.weapon_float!.y}`)
    .join('/');
  assert.equal(`${positions} front`, '50,38/50,30/54,34/50,40 front');
});

test('fall stays airborne with tucked legs before contact', async () => {
  const emitted = emitAction({ action: await loadAction('fall'), profile: SIDE_CHIBI_64_PROFILE });
  const legIds = new Set([PART_MASK_LAYERS.indexOf('leg_R'), PART_MASK_LAYERS.indexOf('leg_L')]);
  const legBottoms = emitted.sockets.frames.map((_, frameIndex) => {
    const center = SIDE_CHIBI_64_PROFILE.virtualGrid.centers[frameIndex]!;
    let bottom = -1;
    for (let y = 0; y < emitted.partMask.height; y += 1) {
      for (let x = Math.max(0, center - SIDE_CHIBI_64_PROFILE.cell / 2); x < Math.min(emitted.partMask.width, center + SIDE_CHIBI_64_PROFILE.cell / 2); x += 1) {
        if (legIds.has(emitted.partMask.ids[y * emitted.partMask.width + x]!)) bottom = Math.max(bottom, y);
      }
    }
    return bottom;
  });
  const contactHeadY = emitted.sockets.frames[3]!.sockets.head_top!.y;
  for (let frame = 0; frame < 3; frame += 1) {
    assert.ok(
      emitted.sockets.frames[frame]!.sockets.head_top!.y < contactHeadY,
      `fall frame ${frame + 1} head must stay above the contact frame`,
    );
  }
  const airborneLegBottom = Math.max(...legBottoms.slice(0, 3));
  assert.ok(
    legBottoms[3]! - airborneLegBottom >= SIDE_CHIBI_64_PROFILE.cell / 16,
    `fall legs must tuck above contact: contact=${legBottoms[3]}, airborne=${airborneLegBottom}`,
  );
});

test('roll forms a low tucked curl and death finishes horizontally', async () => {
  const roll = emitAction({ action: await loadAction('roll'), profile: SIDE_CHIBI_64_PROFILE });
  const death = emitAction({ action: await loadAction('death'), profile: SIDE_CHIBI_64_PROFILE });
  const rollBounds = silhouetteBounds(roll);
  const deathBounds = silhouetteBounds(death);
  assert.ok(
    roll.sockets.frames[2]!.sockets.head_top!.x - roll.sockets.frames[0]!.sockets.head_top!.x > SIDE_CHIBI_64_PROFILE.cell / 16,
    'roll head must travel around the curl rather than stay above a diagonal lean',
  );
  assert.ok(
    roll.sockets.frames.slice(1, 3).some((frame) => frame.sockets.head_top!.y > frame.sockets.back!.y),
    'roll head must cross below the torso/back in a middle somersault frame',
  );
  assert.ok(
    roll.sockets.frames[3]!.sockets.head_top!.y < roll.sockets.frames[3]!.sockets.back!.y,
    'roll must finish in a low tucked pose with the head back above the torso',
  );
  assert.ok(
    rollBounds.filter((bounds) => bounds.height < deathBounds[3]!.height).length >= 2,
    'roll must pass through low compact crouch and curl frames',
  );
  assert.ok(deathBounds[3]!.width > deathBounds[3]!.height, 'death final pose must be horizontal');
});

test('all core-state frames keep clear space from the 64x64 cell boundaries', async () => {
  const contacts: string[] = [];
  const cell = SIDE_CHIBI_64_PROFILE.cell;
  for (const id of Object.keys(CORE_STATES)) {
    const action = await loadAction(id);
    action.frames.forEach((keyframe, frameIndex) => {
      const { rgba } = renderSide2Frame(keyframe, SIDE_CHIBI_64_PROFILE, frameIndex, id);
      const sides = new Set<string>();
      for (let offset = 0; offset < cell; offset += 1) {
        if (rgba[offset * 4 + 3] !== 0) sides.add('top');
        if (rgba[((cell - 1) * cell + offset) * 4 + 3] !== 0) sides.add('bottom');
        if (rgba[(offset * cell) * 4 + 3] !== 0) sides.add('left');
        if (rgba[(offset * cell + cell - 1) * 4 + 3] !== 0) sides.add('right');
      }
      if (sides.size > 0) contacts.push(`${id} frame ${frameIndex + 1}: ${[...sides].join(', ')}`);
    });
  }
  assert.deepEqual(contacts, []);
});

test('final 192x108 cards keep outer-frame silhouettes off the canvas edges', async () => {
  const failures: string[] = [];
  for (const id of Object.keys(CORE_STATES)) {
    const emitted = emitAction({ action: await loadAction(id), profile: SIDE_CHIBI_64_PROFILE });
    const { width, height, ids } = emitted.partMask;
    const sides = new Set<string>();
    for (let y = 0; y < height; y += 1) {
      if (ids[y * width] !== 0) sides.add('left');
      if (ids[y * width + width - 1] !== 0) sides.add('right');
    }
    for (let x = 0; x < width; x += 1) {
      if (ids[x] !== 0) sides.add('top');
      if (ids[(height - 1) * width + x] !== 0) sides.add('bottom');
    }
    if (sides.size > 0) failures.push(`${id}: ${[...sides].join(', ')}`);
  }
  assert.deepEqual(failures, []);
});

test('existing action frame RGBA and part masks stay byte-identical', async () => {
  for (const [id, expected] of Object.entries(EXISTING_FRAME_BASELINES)) {
    const action = await loadAction(id);
    assert.equal(action.frames.length, expected.length, id);
    action.frames.forEach((keyframe, frameIndex) => {
      const frame = renderSide2Frame(keyframe, SIDE_CHIBI_64_PROFILE, frameIndex, id);
      assert.equal(frameHash(frame), expected[frameIndex], `${id} frame ${frameIndex + 1} changed from the pre-fix baseline`);
    });
  }
});

const MVP_ACTION_IDS = [
  'idle', 'walk', 'run', 'walk_exhausted', 'skid', 'jump', 'fall',
  'roll', 'guard', 'parry_recoil', 'hit', 'death', 'attack_unarmed', 'cast',
] as const;

test('compiled MVP rig contains fourteen weapon-independent actions, complete adventurer_tunic, zero hairLayers/hats, and spirit_grimoire', async () => {
  const rig = await loadCompiledRig();
  assert.deepEqual(Object.keys(rig.actions), [...MVP_ACTION_IDS]);
  assert.deepEqual(Object.keys(rig.outfits), ['adventurer_tunic']);
  assert.equal(rig.outfits.adventurer_tunic!.composition, 'complete');
  assert.equal(rig.defaultOutfit, 'adventurer_tunic');
  assert.deepEqual(Object.keys(rig.weapons), ['spirit_grimoire']);
  assert.deepEqual(Object.keys(rig.hats), []);
  for (const id of Object.keys(CORE_STATES)) {
    assert.ok(rig.actions[id], `${id} must be compiled`);
    const compiled = rig.actions[id]!.taxonomy;
    assert.deepEqual(withoutRequirements(compiled), (await loadAction(id)).taxonomy, `${id} compiled taxonomy`);
    assert.equal(compiled?.requirements, undefined, `${id} omits serialized requirements`);
  }
  assert.equal(EXISTING_ACTION_OBJECT_SHA256.idle?.length, 64, 'baseline constants retained');
});

test('compiled cast keeps the exact front-hover socket sequence', async () => {
  const rig = await loadCompiledRig();
  const cast = rig.actions.cast as SerializedActionSingle;
  assert.deepEqual(
    cast.sockets.map((frame) => frame.sockets.weapon_float!.layer),
    ['front', 'front', 'front', 'front'],
  );
  const positions = cast.sockets
    .map((frame) => `${frame.sockets.weapon_float!.x},${frame.sockets.weapon_float!.y}`)
    .join('/');
  assert.equal(`${positions} front`, '50,38/50,30/55,34/50,40 front');
});

test('compiled core-state payloads use rle-b64/1 and decode at their declared size', async () => {
  const rig = await loadCompiledRig();
  for (const id of Object.keys(CORE_STATES)) {
    const action = rig.actions[id] as SerializedActionSingle;
    const spec = await loadAction(id);
    assert.equal(action.frameDurationMs, spec.frameDurationMs, `${id}.frameDurationMs`);
    assert.equal(action.loop, spec.loop, `${id}.loop`);
    assert.equal(action.weaponSocket, 'weapon_float', `${id}.weaponSocket`);
    assert.equal(action.hairLayers, undefined, `${id}.hairLayers omitted`);
    assert.deepEqual(Object.keys(action.outfits ?? {}), ['adventurer_tunic'], `${id}.outfits`);
    assert.equal(action.outfits!.adventurer_tunic!.palette.length, 24, `${id}.palette length`);
    const payloads: IndexedPayload[] = [];
    collectIndexedPayloads(action, payloads);
    assert.equal(payloads.length, 5, `${id} indexed payload count (1 strip + 4 complete frames)`);
    for (const payload of payloads) {
      assert.equal(payload.codec, 'rle-b64/1', `${id} codec`);
      assert.equal(
        decodeSpriteIndices(payload).length,
        payload.width * payload.height,
        `${id} decoded size`,
      );
    }
  }
});

test('roll/death complete adventurer_tunic skins render detectable heads and retire mage_robe', async () => {
  const rig = await loadCompiledRig();
  assert.equal(Object.hasOwn(rig.outfits, 'mage_robe'), false, 'mage_robe retired');
  let checked = 0;
  for (const id of ['roll', 'death'] as const) {
    const action = rig.actions[id] as SerializedActionSingle;
    const set = action.outfits!.adventurer_tunic!;
    for (let frame = 0; frame < 4; frame += 1) {
      const outfit = renderOutfitLayer(set.frames[frame]!, set, 'original');
      const head = detectSkinHead(outfit);
      assert.ok(head.bounds, `${id} f${frame + 1} complete adventurer_tunic must render a head`);
      checked += 1;
    }
  }
  assert.equal(checked, 8);
});

test('all 56 compiled core-state action/mode/frame composites are single-component and edge-clear', async () => {
  const rig = await loadCompiledRig();
  let clearFrames = 0;
  for (const id of Object.keys(CORE_STATES)) {
    const action = rig.actions[id] as SerializedActionSingle;
    for (const outfitId of ['base', 'adventurer_tunic'] as const) {
      for (let frame = 0; frame < 4; frame += 1) {
        const composite = composeCompiledTestFrame(action, frame, outfitId);
        assert.equal(connectedComponentCount(composite), 1, `${id} f${frame + 1} ${outfitId} must be one connected silhouette`);
        for (let y = 0; y < 64; y += 1) for (let x = 0; x < 64; x += 1) {
          if (composite.rgba[(y * 64 + x) * 4 + 3]! < 128) continue;
          assert.ok(x >= 2 && x <= 61 && y >= 2 && y <= 61, `${id} f${frame + 1} ${outfitId} opaque pixel at ${x},${y}`);
        }
        clearFrames += 1;
      }
    }
  }
  assert.equal(clearFrames, 56);
});

test('fall f1/f2 preserve a rounded crown below a 2px top margin', async () => {
  const rig = await loadCompiledRig();
  const fall = rig.actions.fall as SerializedActionSingle;
  for (const outfitId of ['base', 'adventurer_tunic'] as const) {
    for (const frame of [0, 1]) {
      const composite = composeCompiledTestFrame(fall, frame, outfitId);
      let topMargin = -1;
      for (let y = 0; y < 64; y += 1) {
        let opaque = 0;
        for (let x = 0; x < 64; x += 1) if (composite.rgba[(y * 64 + x) * 4 + 3]! >= 128) opaque += 1;
        if (opaque > 0) { topMargin = y; break; }
      }
      assert.ok(topMargin >= 2, `fall f${frame + 1} ${outfitId} crown top margin`);
      const rowWidths = Array.from({ length: 4 }, (_, row) => {
        let width = 0;
        for (let x = 0; x < 64; x += 1) if (composite.rgba[((topMargin + row) * 64 + x) * 4 + 3]! >= 128) width += 1;
        return width;
      });
      assert.ok(rowWidths[0]! <= 16, `fall f${frame + 1} ${outfitId} crown must not be flat-topped`);
      assert.ok(rowWidths[2]! > rowWidths[0]!, `fall f${frame + 1} ${outfitId} crown must round outward`);
    }
  }
});

test('Viewer mvp data is byte-identical to the compiled rig', async () => {
  const [rig, viewer] = await Promise.all([
    readFile(new URL('../rigs/side_chibi_64_mvp/rig.json', import.meta.url)),
    readFile(new URL('../../viewer/assets/mvp-data.json', import.meta.url)),
  ]);
  assert.equal(Buffer.compare(rig, viewer), 0);
});

test('every core-state frame is one 4-connected opaque silhouette', async () => {
  const failures: string[] = [];
  const cell = SIDE_CHIBI_64_PROFILE.cell;
  for (const id of Object.keys(CORE_STATES)) {
    const action = await loadAction(id);
    action.frames.forEach((keyframe, frameIndex) => {
      const { rgba } = renderSide2Frame(keyframe, SIDE_CHIBI_64_PROFILE, frameIndex, id);
      const visited = new Uint8Array(cell * cell);
      let components = 0;
      for (let start = 0; start < cell * cell; start += 1) {
        if (visited[start] || rgba[start * 4 + 3] === 0) continue;
        components += 1;
        const stack = [start];
        visited[start] = 1;
        while (stack.length > 0) {
          const index = stack.pop()!;
          const x = index % cell, y = Math.floor(index / cell);
          const neighbors = [x > 0 ? index - 1 : -1, x < cell - 1 ? index + 1 : -1, y > 0 ? index - cell : -1, y < cell - 1 ? index + cell : -1];
          for (const neighbor of neighbors) {
            if (neighbor < 0 || visited[neighbor] || rgba[neighbor * 4 + 3] === 0) continue;
            visited[neighbor] = 1;
            stack.push(neighbor);
          }
        }
      }
      if (components !== 1) failures.push(`${id} frame ${frameIndex + 1}: ${components} components`);
    });
  }
  assert.deepEqual(failures, []);
});
