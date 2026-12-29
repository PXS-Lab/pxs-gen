import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { createRigPlayer, mirrorRgbaX } from '@pxs-gen/runtime';

import { ARCH_GRID, ARCH_GRID_2X4, extractNb3 } from '../src/extract.ts';
import { emitAction } from '../src/ik-emitter.ts';
import { decodePng, encodePng } from '../src/png.ts';
import { FACE_BUDGET } from '../src/ref-card.ts';
import type { RigProfile } from '../src/rig-profile.ts';
import {
  compileRigCharacter,
  decodeSpriteIndices,
  renderSerialized,
  resolveActionDirection,
  type SerializedAction,
  type SerializedActionDirection,
  type SerializedIndexedLayer,
} from '../src/rig-pipeline.ts';
import { validateSlotOverrides } from '../src/rig-slots.ts';

type RgbTuple = readonly [number, number, number];

const PROFILE_IDS = [
  'side_chibi_64',
  'cozy_48',
  'cozy_48_iso8',
  'studio_64',
  'studio_64_iso8',
  'chibi_32',
  'chibi_32_iso8',
  'heroic_128',
  'heroic_128_iso8',
  'heroic_256',
  'heroic_256_iso8',
  'quad_pet_64',
] as const;

const TOPDOWN4_DIRECTIONS = {
  codes: ['S', 'E', 'N', 'W'],
  canonical: ['S', 'E', 'N'],
  mirror: [{ from: 'E', to: 'W', flipX: true }],
  facingYawDeg: 0,
};

const ISO8_DIRECTIONS = {
  codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'],
  canonical: ['S', 'SE', 'E', 'NE', 'N'],
  mirror: [
    { from: 'SE', to: 'SW', flipX: true },
    { from: 'E', to: 'W', flipX: true },
    { from: 'NE', to: 'NW', flipX: true },
  ],
  facingYawDeg: 0,
};

const EXISTING_PROFILE_HASHES: Record<string, string> = {
  side_chibi_64: '3d73be16',
  cozy_48: '121fd4c4',
  cozy_48_iso8: 'f84fd757',
  studio_64: 'ec246054',
  studio_64_iso8: '001db078',
};

const EXISTING_PROFILE_SLOTS: Record<string, { slots: string[]; primary: string | null }> = {
  side_chibi_64: { slots: ['back', 'hand_L', 'hand_R', 'headgear', 'weapon_float'], primary: 'hand_R' },
  cozy_48: { slots: ['back', 'headgear'], primary: null },
  cozy_48_iso8: { slots: ['back', 'headgear'], primary: null },
  studio_64: { slots: ['back', 'headgear', 'weapon_float'], primary: 'weapon_float' },
  studio_64_iso8: { slots: ['back', 'headgear', 'weapon_float'], primary: 'weapon_float' },
};

// Eight deterministic fixture colors quantize within the lossy palette's <=3 mean-color envelope.
const HEROIC_CARD_COLORS: readonly (readonly [RgbTuple, RgbTuple, RgbTuple, RgbTuple])[] = [
  [[240, 50, 50], [236, 54, 54], [50, 50, 240], [240, 240, 50]],
  [[240, 150, 40], [40, 200, 200], [30, 30, 30], [240, 240, 240]],
];

const QUAD_DIRECTION_COLORS: Record<string, RgbTuple> = {
  S: [200, 120, 80],
  SE: [80, 170, 200],
  E: [170, 120, 200],
  NE: [120, 190, 120],
  N: [210, 150, 70],
};

async function workspaceModule(): Promise<Record<string, unknown>> {
  // Dynamic import so this fails-first suite loads while the new Wave 9A exports are absent.
  return await import('../src/index.ts') as unknown as Record<string, unknown>;
}

function exportedProfile(ws: Record<string, unknown>, name: string): RigProfile {
  assert.ok(ws[name], `${name} must be exported by @pxs-gen/pipeline`);
  return ws[name] as RigProfile;
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const object = value as Record<string, unknown>;
    return `{${Object.keys(object).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(object[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function assertNormalizedSplit(profile: RigProfile): void {
  for (const key of ['headBox', 'crownBox', 'bangsBox', 'backBox'] as const) {
    const box = profile.headHairSplit[key];
    assert.ok(box.x0 >= 0 && box.x0 < box.x1 && box.x1 <= 1, `${profile.id} ${key} x bounds`);
    assert.ok(box.y0 >= 0 && box.y0 < box.y1 && box.y1 <= 1, `${profile.id} ${key} y bounds`);
  }
  assert.ok(profile.neckY > 0 && profile.neckY < 1, `${profile.id} neckY must be normalized`);
  assert.equal(profile.schemaVersion, 'rig-profile/1');
}

function makeHeroicCard(colors: readonly RgbTuple[], scale = 4): Uint8Array {
  const cfg = ARCH_GRID.heroic_128;
  const [gw, gh] = cfg.grid;
  const width = gw * scale;
  const height = gh * scale;
  const rgba = new Uint8Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) rgba.set([255, 0, 255, 255], index * 4);
  const fillVirtual = (x0: number, y0: number, x1: number, y1: number, color: RgbTuple): void => {
    for (let vy = y0; vy <= y1; vy += 1) {
      for (let vx = x0; vx <= x1; vx += 1) {
        for (let y = vy * scale; y < (vy + 1) * scale; y += 1) {
          for (let x = vx * scale; x < (vx + 1) * scale; x += 1) {
            rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
          }
        }
      }
    }
  };
  colors.forEach((color, frame) => {
    const center = cfg.centers[frame]!;
    fillVirtual(center - 8, cfg.base_y - 24, center + 7, cfg.base_y - 1, color);
  });
  return encodePng(width, height, rgba);
}

/** Heroic card with noisy/dropped frames so card-local telemetry is non-zero and distinct from card 0. */
function makeNoisyHeroicCard(colors: readonly RgbTuple[], seed: number, scale = 4): Uint8Array {
  const cfg = ARCH_GRID.heroic_128;
  const [gw, gh] = cfg.grid;
  const width = gw * scale;
  const height = gh * scale;
  const rgba = new Uint8Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) rgba.set([255, 0, 255, 255], index * 4);
  let state = seed >>> 0;
  const nextInt = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  };
  const fillVirtual = (x0: number, y0: number, x1: number, y1: number, color: RgbTuple, noisy: boolean): void => {
    for (let vy = y0; vy <= y1; vy += 1) {
      for (let vx = x0; vx <= x1; vx += 1) {
        for (let y = vy * scale; y < (vy + 1) * scale; y += 1) {
          for (let x = vx * scale; x < (vx + 1) * scale; x += 1) {
            const delta = noisy ? (nextInt() % 61) - 30 : 0;
            const clamp = (value: number): number => Math.max(0, Math.min(255, value + delta));
            rgba.set([clamp(color[0]), clamp(color[1]), clamp(color[2]), 255], (y * width + x) * 4);
          }
        }
      }
    }
  };
  colors.forEach((color, frame) => {
    const center = cfg.centers[frame]!;
    const lift = frame === 0 ? 3 : 0;
    fillVirtual(center - 8, cfg.base_y - 24, center + 7, cfg.base_y - 1 - lift, color, frame === 3);
  });
  return encodePng(width, height, rgba);
}

function makeQuadBaseCard(color: RgbTuple, scale = 4): Uint8Array {
  const width = 200 * scale;
  const height = 150 * scale;
  const rgba = new Uint8Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) rgba.set([255, 0, 255, 255], index * 4);
  const fillVirtual = (x0: number, y0: number, x1: number, y1: number): void => {
    for (let vy = y0; vy <= y1; vy += 1) {
      for (let vx = x0; vx <= x1; vx += 1) {
        for (let y = vy * scale; y < (vy + 1) * scale; y += 1) {
          for (let x = vx * scale; x < (vx + 1) * scale; x += 1) {
            rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
          }
        }
      }
    }
  };
  for (let frame = 0; frame < 8; frame += 1) {
    const row = Math.floor(frame / 4);
    const col = frame % 4;
    const sx0 = col * 50;
    const sy0 = row * 75;
    fillVirtual(sx0 + 12, sy0 + 30, sx0 + 37, sy0 + 55);
    fillVirtual(sx0 + 18, sy0 + 20, sx0 + 27, sy0 + 32);
  }
  return encodePng(width, height, rgba);
}

function makeQuadOutfitCard(scale = 4): Uint8Array {
  const width = 200 * scale;
  const height = 150 * scale;
  const rgba = new Uint8Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) rgba.set([255, 0, 255, 255], index * 4);
  const fillVirtual = (x0: number, y0: number, x1: number, y1: number): void => {
    for (let vy = y0; vy <= y1; vy += 1) {
      for (let vx = x0; vx <= x1; vx += 1) {
        for (let y = vy * scale; y < (vy + 1) * scale; y += 1) {
          for (let x = vx * scale; x < (vx + 1) * scale; x += 1) {
            rgba.set([120, 150, 190, 255], (y * width + x) * 4);
          }
        }
      }
    }
  };
  for (let frame = 0; frame < 8; frame += 1) {
    const row = Math.floor(frame / 4);
    const col = frame % 4;
    fillVirtual(col * 50, row * 75 + 11, col * 50 + 49, row * 75 + 74);
  }
  return encodePng(width, height, rgba);
}

function assertFourLuts(set: { luts: object }): void {
  assert.deepEqual(Object.keys(set.luts).sort(), ['ember', 'forest', 'frost', 'original']);
}

function assertEmptyHairLayer(layer: SerializedIndexedLayer, message: string): void {
  assert.equal(layer.width, 64, message);
  assert.equal(layer.height, 64, message);
  assert.equal(layer.codec, 'rle-b64/1', message);
  const indices = decodeSpriteIndices(layer);
  assert.equal(indices.findIndex((value) => value !== layer.transparentIndex), -1, message);
}

function meanOpaqueColor(rgba: Uint8Array, width: number, cell: number, frame: number): { count: number; rgb: [number, number, number] } {
  let count = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (let y = 0; y < cell; y += 1) {
    for (let x = 0; x < cell; x += 1) {
      const index = (y * width + frame * cell + x) * 4;
      if (rgba[index + 3]! < 128) continue;
      count += 1;
      sumR += rgba[index]!;
      sumG += rgba[index + 1]!;
      sumB += rgba[index + 2]!;
    }
  }
  return { count, rgb: [sumR / Math.max(1, count), sumG / Math.max(1, count), sumB / Math.max(1, count)] };
}

test('RIG_PROFILES registers exactly 12 profiles with resolvable canonical and mirrored directions', async () => {
  const ws = await workspaceModule();
  const profiles = ws.RIG_PROFILES as Record<string, RigProfile> | undefined;
  assert.ok(profiles, 'RIG_PROFILES must be exported');
  assert.deepEqual(Object.keys(profiles).sort(), [...PROFILE_IDS].sort());

  for (const [id, profile] of Object.entries(profiles)) {
    assert.equal(profile.id, id, `${id} id`);
    assert.equal(profile.schemaVersion, 'rig-profile/1', `${id} schemaVersion`);
    for (const canonical of profile.directions.canonical) {
      assert.ok(profile.directions.codes.includes(canonical), `${id} canonical ${canonical} must be a supported code`);
    }
    for (const mirror of profile.directions.mirror) {
      assert.ok(profile.directions.codes.includes(mirror.to), `${id} mirror target ${mirror.to}`);
      assert.ok(profile.directions.canonical.includes(mirror.from), `${id} mirror source ${mirror.from}`);
      assert.equal(mirror.flipX, true, `${id} mirror ${mirror.from}->${mirror.to} must flip X`);
    }

    const action = {
      id: 'walk',
      frameDurationMs: 100,
      loop: true,
      weaponSocket: 'weapon_float',
      directions: Object.fromEntries(profile.directions.canonical.map((direction) => [direction, {} as SerializedActionDirection])),
    } as unknown as SerializedAction;
    for (const code of profile.directions.codes) {
      const mirror = profile.directions.mirror.find((entry) => entry.to === code);
      const resolved = resolveActionDirection(action, profile, code);
      if (mirror) {
        assert.equal(resolved.key, mirror.from, `${id} ${code} resolves from ${mirror.from}`);
        assert.equal(resolved.mirrored, true, `${id} ${code} is mirrored`);
      } else {
        assert.equal(resolved.key, code, `${id} ${code} is canonical`);
        assert.equal(resolved.mirrored, false, `${id} ${code} is not mirrored`);
      }
    }
    assert.throws(() => resolveActionDirection(action, profile, 'Q'), /unknown direction "Q"/, `${id} rejects unknown direction`);
  }
});

test('new Wave 9A profile constants match handoff constants and alias map', async () => {
  const ws = await workspaceModule();
  const profiles = ws.RIG_PROFILES as Record<string, RigProfile>;
  const chibi = exportedProfile(ws, 'CHIBI_32_PROFILE');
  const chibiIso8 = exportedProfile(ws, 'CHIBI_32_ISO8_PROFILE');
  const heroic = exportedProfile(ws, 'HEROIC_128_PROFILE');
  const heroicIso8 = exportedProfile(ws, 'HEROIC_128_ISO8_PROFILE');
  const quad = exportedProfile(ws, 'QUAD_PET_64_PROFILE');

  assert.equal(profiles.chibi_32, chibi);
  assert.equal(profiles.chibi_32_iso8, chibiIso8);
  assert.equal(profiles.heroic_128, heroic);
  assert.equal(profiles.heroic_128_iso8, heroicIso8);
  assert.equal(profiles.quad_pet_64, quad);

  assert.equal(chibi.id, 'chibi_32');
  assert.equal(chibi.cell, 32);
  assert.equal(chibi.footY, 27);
  assert.deepEqual(chibi.perspective, { kind: 'topdown4', pitchSin: 0.5, bodyYawDeg: 0, headYawDeg: 0 });
  assert.deepEqual(chibi.directions, TOPDOWN4_DIRECTIONS);
  assert.deepEqual(chibi.virtualGrid, {
    layout: '2x4', width: 104, height: 78, centers: [14, 39, 64, 89], rowBaseY: [35, 73], scale: 12,
  });
  assert.equal(Object.hasOwn(chibi.virtualGrid, 'baseY'), false);
  assert.deepEqual(chibi.viewport, { width: 32, height: 40, baseOffsetY: 6 });
  assert.deepEqual(chibi.faceBudget, FACE_BUDGET.chibi_32);
  assert.deepEqual(chibi.body, {
    headRx: 5.3, headRy: 4.9, headRz: 4.9, headY: 19.0,
    chestRx: 3.7, chestRy: 2.9, chestRz: 3.1, chestY: 11.9,
    waistRx: 3.6, waistRy: 1.9, waistRz: 3.0, waistY: 9.1,
    hipY: 7.2, hipX: 1.95, shY: 12.8, shX: 3.9,
    creaseDz: 3.6, eyeW: 1, eyeH: 2,
    eyeRel: {
      0: [[-2, 1], [2, 1]],
      1: [[1, 1], [3, 0]],
      2: [[3, 0]],
      6: [[-3, 0]],
      7: [[-1, 1], [-3, 0]],
    },
  });
  assert.deepEqual(chibi.ikParams, {
    upperArm: 2.8, foreArm: 2.6, armRa: 1.55, armRb: 1.4, handR: 1.5,
    legRa: 1.8, legRb: 1.6, ankleR: 1.6, footR: 1.6, toeLen: 1.2,
    ankleY0: 1.65, legRestLength: 5.55, legL1Factor: 0.535, legL2Factor: 0.495,
  });
  assertNormalizedSplit(chibi);

  const chibiIsoExpected = structuredClone(chibi);
  chibiIsoExpected.id = 'chibi_32_iso8';
  chibiIsoExpected.perspective = { kind: 'iso8', pitchSin: 0.4472, bodyYawDeg: 0, headYawDeg: 0 };
  chibiIsoExpected.directions = structuredClone(ISO8_DIRECTIONS);
  chibiIsoExpected.sockets = {
    head_top: { layer: 'front', mount: 'headwear', rotationSource: 'fixed', zBias: 0.55, offset: { x: 0, y: 0 } },
    back: { layer: 'back', mount: 'back', rotationSource: 'fixed', zBias: -0.2 },
    weapon_float: { layer: 'back', mount: 'weapon_float', rotationSource: 'fixed', zBias: -0.4, offset: { x: -5, y: 2 } },
  };
  chibiIsoExpected.capabilities = {
    ...structuredClone(chibi.capabilities),
    weapons: ['chibi_wand'],
    hats: ['chibi_beret'],
  };
  chibiIsoExpected.equipmentSlots = [
    { id: 'weapon_float', label: 'Float Weapon', socket: 'weapon_float', kind: 'weapon', acceptsGrip: ['float'], defaultLayer: 'back' },
    { id: 'back', label: 'Back', socket: 'back', kind: 'back', defaultLayer: 'back' },
    { id: 'headgear', label: 'Headgear', socket: 'head_top', kind: 'hat', defaultLayer: 'front' },
  ];
  chibiIsoExpected.primaryWeaponSlot = 'weapon_float';
  assert.deepEqual(chibiIso8, chibiIsoExpected);

  assert.equal(heroic.id, 'heroic_128');
  assert.equal(heroic.cell, 128);
  assert.equal(heroic.footY, 110);
  assert.deepEqual(heroic.perspective, { kind: 'topdown4', pitchSin: 0.5, bodyYawDeg: 0, headYawDeg: 0 });
  assert.deepEqual(heroic.directions, TOPDOWN4_DIRECTIONS);
  assert.deepEqual(heroic.virtualGrid, {
    layout: '1x4', width: 256, height: 144, centers: [33, 96, 160, 223], baseY: 127, scale: 10,
  });
  assert.deepEqual(heroic.viewport, { width: 128, height: 148, baseOffsetY: 16 });
  assert.deepEqual(heroic.faceBudget, FACE_BUDGET.heroic_128);
  assert.deepEqual(heroic.body, {
    headRx: 9.8, headRy: 11.0, headRz: 9.6, headY: 78.5,
    chestRx: 8.3, chestRy: 9.8, chestRz: 6.0, chestY: 57.5,
    waistRx: 6.6, waistRy: 5.4, waistRz: 5.3, waistY: 44.5,
    hipY: 38.5, hipX: 4.7, shY: 61.5, shX: 9.0,
    creaseDz: 2.6, eyeW: 2, eyeH: 3,
    eyeRel: {
      0: [[-4, 1], [2, 1]],
      1: [[1, 1], [5, 0]],
      2: [[6, 0]],
      6: [[-7, 0]],
      7: [[-2, 1], [-6, 0]],
    },
  });
  assert.deepEqual(heroic.ikParams, {
    upperArm: 12.6, foreArm: 11.8, armRa: 3.05, armRb: 2.5, handR: 2.7,
    legRa: 4.25, legRb: 3.25, ankleR: 2.55, footR: 3.05, toeLen: 4.4,
    ankleY0: 3.4, legRestLength: 35.1, legL1Factor: 0.535, legL2Factor: 0.495,
  });
  assertNormalizedSplit(heroic);

  const heroicIsoExpected = structuredClone(heroic);
  heroicIsoExpected.id = 'heroic_128_iso8';
  heroicIsoExpected.perspective = { kind: 'iso8', pitchSin: 0.4472, bodyYawDeg: 0, headYawDeg: 0 };
  heroicIsoExpected.directions = structuredClone(ISO8_DIRECTIONS);
  assert.deepEqual(heroicIso8, heroicIsoExpected);

  assert.equal(quad.id, 'quad_pet_64');
  assert.equal(quad.cell, 64);
  assert.equal(quad.footY, 51);
  assert.deepEqual(quad.perspective, { kind: 'quad_iso8', pitchSin: 0.4472, bodyYawDeg: 0, headYawDeg: 0 });
  assert.deepEqual(quad.directions, ISO8_DIRECTIONS);
  assert.deepEqual(quad.virtualGrid, {
    layout: '2x4', width: 200, height: 150, centers: [25, 75, 125, 175], rowBaseY: [62, 137], scale: 11,
  });
  assert.deepEqual(quad.viewport, { width: 64, height: 72, baseOffsetY: 6 });
  const quadFace = (FACE_BUDGET as unknown as Record<string, unknown>).quad_pet_64;
  assert.ok(quadFace, 'FACE_BUDGET.quad_pet_64 must be registered');
  assert.deepEqual(quad.faceBudget, quadFace);
  assertNormalizedSplit(quad);
  assert.deepEqual(Object.keys(quad.sockets).sort(), ['back', 'head_top', 'weapon_float']);
  assert.deepEqual(quad.equipmentSlots.map((slot) => slot.id).sort(), ['back', 'headgear', 'weapon_float']);
  assert.equal(quad.weaponFloatBob.length, 8);

  // Dynamic imports keep the fails-first suite loading before the new profile exports exist.
  const profileModule = await import('../src/rig-profile.ts') as unknown as Record<string, unknown>;
  assert.ok(profileModule.PROFILE_ARCHETYPE, 'PROFILE_ARCHETYPE must be exported by rig-profile.ts');
  assert.equal(ws.PROFILE_ARCHETYPE, profileModule.PROFILE_ARCHETYPE);
  assert.deepEqual(profileModule.PROFILE_ARCHETYPE, {
    cozy_48_iso8: 'cozy_48',
    studio_64_iso8: 'studio_64',
    chibi_32_iso8: 'chibi_32',
    heroic_128_iso8: 'heroic_128',
    heroic_256_iso8: 'heroic_256',
    quad_pet_64: 'quad_pet_64',
  });
});

const CHIBI_PROFILES = ['CHIBI_32_PROFILE', 'CHIBI_32_ISO8_PROFILE'] as const;
const HEROIC_PROFILES = ['HEROIC_128_PROFILE', 'HEROIC_128_ISO8_PROFILE'] as const;

test('chibi_32 synthetic compile aligns face/hair, builds neck-clipped outfit, and mirror-resolves W from E', async (t) => {
  const ws = await workspaceModule();
  const root = await mkdtemp(join(tmpdir(), 'pxs-wave9-chibi32-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const cfg = ARCH_GRID_2X4.chibi_32;
  const scale = 8;
  const SKIN = [246, 200, 160] as const;
  const HAIR = [110, 65, 35] as const;
  const BODY = [90, 130, 190] as const;
  const TUNIC = [120, 150, 190] as const;
  const EYE = [18, 18, 28] as const;
  const makeSheet = (layer: 'base' | 'hair' | 'outfit'): Uint8Array => {
    const width = cfg.grid[0] * scale;
    const height = cfg.grid[1] * scale;
    const rgba = new Uint8Array(width * height * 4);
    for (let i = 0; i < width * height; i += 1) rgba.set([255, 0, 255, 255], i * 4);
    const paint = (frame: number, cx0: number, cy0: number, cx1: number, cy1: number, color: readonly [number, number, number]): void => {
      const row = Math.floor(frame / 4);
      const col = frame % 4;
      for (let cy = cy0; cy <= cy1; cy += 1) {
        for (let cx = cx0; cx <= cx1; cx += 1) {
          const vx = cx + cfg.centers[col]! - 16;
          const vy = cy + cfg.row_base_y[row]! - cfg.foot_y;
          if (vx < cfg.x_bounds[col]! || vx >= cfg.x_bounds[col + 1]!) continue;
          if (vy < cfg.y_bounds[row]! || vy >= cfg.y_bounds[row + 1]!) continue;
          for (let y = vy * scale; y < (vy + 1) * scale; y += 1) {
            for (let x = vx * scale; x < (vx + 1) * scale; x += 1) {
              rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
            }
          }
        }
      }
    };
    for (let f = 0; f < 8; f += 1) {
      paint(f, 13, 4, 18, 11, SKIN);
      paint(f, 14, 8, 14, 9, EYE);
      paint(f, 17, 8, 17, 9, EYE);
      paint(f, 13, 12, 18, 24, BODY);
      if (layer === 'hair') {
        paint(f, 12, 3, 19, 5, HAIR);
        paint(f, 12, 6, 12, 10, HAIR);
        paint(f, 19, 6, 19, 10, HAIR);
      }
      if (layer === 'outfit') {
        paint(f, 13, 12, 18, 24, TUNIC);
        paint(f, 13, 12, 18, 12, [170, 200, 230]);
      }
    }
    return encodePng(width, height, rgba);
  };
  const paths: Record<'base' | 'hair' | 'outfit', string> = { base: '', hair: '', outfit: '' };
  for (const layer of ['base', 'hair', 'outfit'] as const) {
    const path = join(root, `${layer}.png`);
    await writeFile(path, makeSheet(layer));
    paths[layer] = path;
  }
  for (const profileName of CHIBI_PROFILES) {
    const chibi = exportedProfile(ws, profileName);
    const canonical = chibi.directions.canonical;
    const bundle = await compileRigCharacter({
      id: 'chibi_32_test',
      profile: chibi,
      actions: [{
        id: 'walk',
        frameDurationMs: 140,
        loop: true,
        weaponSocket: 'weapon_float',
        directions: Object.fromEntries(canonical.map((direction) => [direction, {
          rawPath: paths.hair!,
          baseRawPath: paths.base!,
        }])),
      }],
      outfits: [{
        id: 'chibi_tunic',
        label: 'Chibi Tunic',
        directionRawPaths: { walk: Object.fromEntries(canonical.map((direction) => [direction, paths.outfit!])) },
      }],
      defaultOutfit: 'chibi_tunic',
      gear: [],
    });
    assert.equal(bundle.profile, chibi.id);
    assert.equal(bundle.cell, 32);
    assert.deepEqual(bundle.viewport, { width: 32, height: 40, baseOffsetY: 6 });
    const action = bundle.actions.walk as Extract<SerializedAction, { directions: Record<string, SerializedActionDirection> }>;
    assert.deepEqual(Object.keys(action.directions).sort(), [...canonical].sort());
    const neckCut = Math.ceil(chibi.neckY * 32);
    for (const direction of canonical) {
      const view = action.directions[direction]!;
      assert.deepEqual([view.strip.width, view.strip.height], [32 * 8, 32]);
      assert.equal(view.hairLayers?.frames.length, 8);
      assert.equal(view.outfits?.chibi_tunic?.frames.length, 8);
      assert.equal(view.sockets.length, 8);
      const outfitSet = view.outfits!.chibi_tunic!;
      let belowOpaque = 0;
      for (let f = 0; f < 8; f += 1) {
        const indices = decodeSpriteIndices(outfitSet.frames[f]!);
        for (let y = 0; y < 32; y += 1) {
          for (let x = 0; x < 32; x += 1) {
            const opaque = indices[y * 32 + x]! !== outfitSet.transparentIndex;
            if (y < neckCut) assert.equal(opaque, false, `${profileName} ${direction} f${f} outfit leaks above neckY at (${x},${y})`);
            else if (opaque && y <= 16) belowOpaque += 1;
          }
        }
      }
      assert.ok(belowOpaque > 0, `${profileName} ${direction} outfit covers body below neckY`);
    }
    for (const mirror of chibi.directions.mirror) {
      const mirrored = resolveActionDirection(action, chibi, mirror.to);
      assert.equal(mirrored.key, mirror.from, `${profileName} ${mirror.to} resolves ${mirror.from}`);
      assert.equal(mirrored.mirrored, true, `${profileName} ${mirror.to} is mirrored`);
      assert.equal(mirrored.view, action.directions[mirror.from]);
    }
  }
});

test('iso8 profile clones isolate nested fields from their base profiles', async () => {
  const ws = await workspaceModule();
  const pairs: Array<[string, string]> = [
    ['CHIBI_32_PROFILE', 'CHIBI_32_ISO8_PROFILE'],
    ['HEROIC_128_PROFILE', 'HEROIC_128_ISO8_PROFILE'],
  ];
  for (const [baseName, isoName] of pairs) {
    const base = exportedProfile(ws, baseName);
    const iso = exportedProfile(ws, isoName);
    const snapshot = structuredClone(base);
    const originalHeadX = iso.headHairSplit.headBox.x0;
    const originalBackY = iso.headHairSplit.backBox.y1;
    const originalUpperArm = iso.ikParams.upperArm;
    const originalSocketBias = iso.sockets.head_top!.zBias;
    try {
      iso.headHairSplit.headBox.x0 = 0.01;
      iso.headHairSplit.backBox.y1 = 0.99;
      iso.ikParams.upperArm = 999;
      iso.sockets.head_top!.zBias = 9;
      assert.deepEqual(base, snapshot, `${isoName} mutation must not alter ${baseName}`);
    } finally {
      iso.headHairSplit.headBox.x0 = originalHeadX;
      iso.headHairSplit.backBox.y1 = originalBackY;
      iso.ikParams.upperArm = originalUpperArm;
      iso.sockets.head_top!.zBias = originalSocketBias;
    }
  }
});

test('existing five profiles remain deep-equal to their pre-change contracts', async () => {
  const ws = await workspaceModule();
  const profiles = ws.RIG_PROFILES as Record<string, RigProfile>;
  for (const [id, expectedHash] of Object.entries(EXISTING_PROFILE_HASHES)) {
    const current = profiles[id];
    assert.ok(current, `${id} must remain registered`);
    // Wave 10 added equipmentSlots/primaryWeaponSlot; the legacy hash intentionally excludes only those two fields.
    const { equipmentSlots: _equipmentSlots, primaryWeaponSlot: _primaryWeaponSlot, ...preWave10 } = current;
    assert.equal(fnv1a(stableStringify(preWave10)), expectedHash, `${id} drifted from base contract`);
    const expectedSlotSpec = EXISTING_PROFILE_SLOTS[id]!;
    assert.deepEqual(current.equipmentSlots.map((slot) => slot.id).sort(), expectedSlotSpec.slots);
    assert.equal(current.primaryWeaponSlot, expectedSlotSpec.primary);
  }
});

const HEROIC_MIRRORS: Record<string, ReadonlyArray<readonly [string, string]>> = {
  heroic_128: [['W', 'E']],
  heroic_128_iso8: [['SW', 'SE'], ['W', 'E'], ['NW', 'NE']],
};

test('heroic_128 stitches two 1x4 cards into eight sequential frames, keeps scalar paths, rejects count mismatches, and mirrors W from E', async (t) => {
  const ws = await workspaceModule();
  const root = await mkdtemp(join(tmpdir(), 'pxs-wave9-heroic-'));
  t.after(() => rm(root, { recursive: true, force: true }));

  const card0 = join(root, 'heroic-h0.png');
  const card1 = join(root, 'heroic-h1.png');
  const card0Bytes = makeHeroicCard(HEROIC_CARD_COLORS[0]!);
  const card1Bytes = makeHeroicCard(HEROIC_CARD_COLORS[1]!);
  await Promise.all([writeFile(card0, card0Bytes), writeFile(card1, card1Bytes)]);
  const expectedFrameColors = [...HEROIC_CARD_COLORS[0]!, ...HEROIC_CARD_COLORS[1]!];

  for (const profileName of HEROIC_PROFILES) {
    const heroic = exportedProfile(ws, profileName);
    const canonical = heroic.directions.canonical;
    const bundle = await compileRigCharacter({
      id: 'heroic_128_stitch_test',
      profile: heroic,
      actions: [{
        id: 'walk',
        frameDurationMs: 100,
        loop: true,
        weaponSocket: 'weapon_float',
        directions: Object.fromEntries(canonical.map((direction) => [direction, {
          rawPath: card0,
          baseRawPath: card0,
          rawPaths: [card0, card1],
          baseRawPaths: [card0, card1],
        }])),
      }],
      gear: [],
    });
    assert.equal(bundle.profile, heroic.id);
    assert.equal(bundle.cell, 128);
    assert.deepEqual(bundle.viewport, { width: 128, height: 148, baseOffsetY: 16 });
    const action = bundle.actions.walk as Extract<SerializedAction, { directions: Record<string, SerializedActionDirection> }>;
    assert.ok(action.directions, 'walk is multi-direction');
    assert.deepEqual(Object.keys(action.directions).sort(), [...canonical].sort());

    for (const direction of canonical) {
      const view = action.directions[direction]!;
      assert.deepEqual([view.strip.width, view.strip.height], [128 * 8, 128], `${profileName} ${direction} 8-frame strip`);
      assert.equal(view.strip.codec, 'rle-b64/1', `${profileName} ${direction} strip codec`);
      assert.equal(view.sockets.length, 8, `${profileName} ${direction} sockets`);
      assert.equal(view.hairLayers?.frames.length, 8, `${profileName} ${direction} hair frames`);
      const rendered = renderSerialized(view.strip, 'original');
      for (let frame = 0; frame < 8; frame += 1) {
        const mean = meanOpaqueColor(rendered.rgba, rendered.width, 128, frame);
        const expected = expectedFrameColors[frame]!;
        assert.ok(mean.count > 300, `${profileName} ${direction} frame ${frame} has stitched foreground pixels`);
        for (let channel = 0; channel < 3; channel += 1) {
          assert.ok(
            Math.abs(mean.rgb[channel]! - expected[channel]!) <= 3,
            `${profileName} ${direction} frame ${frame} channel ${channel} expected ~${expected[channel]} got ${mean.rgb[channel]}`,
          );
        }
      }
    }

    const mirrors = HEROIC_MIRRORS[heroic.id]!;
    assert.deepEqual(
      heroic.directions.mirror.map((entry) => [entry.to, entry.from]),
      mirrors,
      `${profileName} mirror table`,
    );
    for (const [target, source] of mirrors) {
      const mirrored = resolveActionDirection(action, heroic, target);
      assert.equal(mirrored.key, source, `${profileName} ${target} resolves ${source}`);
      assert.equal(mirrored.mirrored, true, `${profileName} ${target} is mirrored`);
      assert.equal(mirrored.view, action.directions[source]);
    }

    const renderDirection = (direction: string): Uint8Array[] => {
      const player = createRigPlayer(bundle);
      player.setDirection(direction);
      const frames: Uint8Array[] = [];
      for (let frame = 0; frame < 8; frame += 1) {
        frames.push(player.renderFrame().rgba);
        player.step(100);
      }
      return frames;
    };
    const rendered = new Map<string, Uint8Array[]>();
    for (const direction of heroic.directions.codes) rendered.set(direction, renderDirection(direction));
    for (const [target, source] of mirrors) {
      const sourceFrames = rendered.get(source)!;
      const targetFrames = rendered.get(target)!;
      for (let frame = 0; frame < 8; frame += 1) {
        const mirrored = mirrorRgbaX({ width: 128, height: 128, rgba: sourceFrames[frame]! }).rgba;
        assert.deepEqual(
          [...targetFrames[frame]!],
          [...mirrored],
          `${profileName} ${target} must exactly mirror ${source} frame ${frame}`,
        );
      }
    }

    await assert.rejects(
      compileRigCharacter({
        id: 'heroic_128_mismatch_test',
        profile: heroic,
        actions: [{
          id: 'walk',
          frameDurationMs: 100,
          loop: true,
          weaponSocket: 'weapon_float',
          directions: Object.fromEntries(canonical.map((direction) => [direction, {
            rawPath: card0,
            baseRawPath: card0,
            rawPaths: [card0],
            baseRawPaths: [card0, card1],
          }])),
        }],
        gear: [],
      }),
      /mismatch|match|count|length|card/i,
      `${profileName} mismatched card counts must reject clearly`,
    );

    const crossDirection = Object.fromEntries(canonical.map((direction, index) => [direction, index === 1
      ? { rawPaths: [card0], baseRawPaths: [card0] }
      : { rawPaths: [card0, card1], baseRawPaths: [card0, card1] }]));
    await assert.rejects(
      compileRigCharacter({
        id: 'heroic_128_cross_direction_mismatch_test',
        profile: heroic,
        actions: [{
          id: 'walk',
          frameDurationMs: 100,
          loop: true,
          weaponSocket: 'weapon_float',
          directions: crossDirection,
        }],
        gear: [],
      }),
      /frame count|expected 8|has 4 frames/i,
      `${profileName} cross-direction frame count mismatch must reject clearly`,
    );
  }

  const keyframes = {
    schemaVersion: 'pxs-action/1' as const,
    id: 'walk',
    profile: 'heroic_128' as const,
    frameDurationMs: 100,
    loop: true,
    frames: [{}, {}, {}, {}],
  };
  const scalarBundle = await compileRigCharacter({
    id: 'heroic_128_scalar_test',
    profile: exportedProfile(ws, 'HEROIC_128_PROFILE'),
    actions: [{
      id: 'walk',
      rawPath: card0,
      baseRawPath: card0,
      keyframes,
    }],
    gear: [],
  });
  const scalarAction = scalarBundle.actions.walk!;
  assert.equal(scalarAction.directions, undefined, 'legacy scalar action remains single-direction');
  assert.deepEqual([scalarAction.strip!.width, scalarAction.strip!.height], [128 * 4, 128], 'scalar path keeps four-frame behavior');
  assert.equal(scalarAction.sockets!.length, 4, 'scalar sockets');
  assert.equal(scalarAction.hairLayers?.frames.length, 4, 'scalar hair frames');

  // Stitched telemetry renumbers frames sequentially and aggregates leak/var/floating-foot across every card.
  const noisyCard = join(root, 'heroic-noisy.png');
  const noisyBytes = makeNoisyHeroicCard(HEROIC_CARD_COLORS[0]!, 7);
  await writeFile(noisyCard, noisyBytes);
  const cardOptions = { archetype: 'heroic_128' as const, layout: '1x4' as const, autoPitch: false };
  const first = extractNb3(decodePng(card0Bytes, { maxDimension: 8192 }), cardOptions);
  const second = extractNb3(decodePng(noisyBytes, { maxDimension: 8192 }), cardOptions);
  assert.ok(second.leak_pct > 0 || second.var_score > 0, 'noisy card carries non-zero telemetry');
  assert.equal(second.floatingFootAlert, true, 'noisy card raises floating-foot alert');
  for (const profileName of HEROIC_PROFILES) {
    const heroic = exportedProfile(ws, profileName);
    const telemetryBundle = await compileRigCharacter({
      id: 'heroic_128_telemetry_test',
      profile: heroic,
      actions: [{
        id: 'walk',
        frameDurationMs: 100,
        loop: true,
        weaponSocket: 'weapon_float',
        directions: Object.fromEntries(heroic.directions.canonical.map((direction) => [direction, {
          rawPath: card0,
          baseRawPath: card0,
          rawPaths: [card0, noisyCard],
          baseRawPaths: [card0, noisyCard],
        }])),
      }],
      gear: [],
    });
    const entry = telemetryBundle.telemetry.extraction[`walk:${heroic.directions.canonical[0]}`]!;
    assert.deepEqual(entry.frames.map((frame) => frame.frame), [1, 2, 3, 4, 5, 6, 7, 8], `${profileName} stitched frames renumbered sequentially`);
    const mean = (key: 'leak_pct' | 'var_score'): number =>
      Math.round(((first[key] + second[key]) / 2) * 100) / 100;
    assert.equal(entry.leak_pct, mean('leak_pct'), `${profileName} aggregated leak_pct`);
    assert.equal(entry.var_score, mean('var_score'), `${profileName} aggregated var_score`);
    assert.equal(entry.floatingFootAlert, first.floatingFootAlert || second.floatingFootAlert, `${profileName} aggregated floatingFootAlert`);
  }
});

test('quad_pet_64 compiles eight directions with empty hair, full-frame outfit, derived sockets, four LUTs, rle-b64/1, and exact SW/W/NW mirrors', async (t) => {
  const ws = await workspaceModule();
  const quad = exportedProfile(ws, 'QUAD_PET_64_PROFILE');
  const root = await mkdtemp(join(tmpdir(), 'pxs-wave9-quad-'));
  t.after(() => rm(root, { recursive: true, force: true }));

  const canonical = ['S', 'SE', 'E', 'NE', 'N'] as const;
  const basePaths: Record<string, string> = {};
  for (const direction of canonical) {
    const path = join(root, `base-${direction}.png`);
    await writeFile(path, makeQuadBaseCard(QUAD_DIRECTION_COLORS[direction]!));
    basePaths[direction] = path;
  }
  const outfitPath = join(root, 'outfit.png');
  await writeFile(outfitPath, makeQuadOutfitCard());

  const bundle = await compileRigCharacter({
    id: 'quad_pet_64_test',
    profile: quad,
    actions: [{
      id: 'walk',
      frameDurationMs: 100,
      loop: true,
      weaponSocket: 'weapon_float',
      directions: Object.fromEntries(canonical.map((direction) => [direction, {
        ...(direction === 'S' ? {} : { rawPath: basePaths[direction]! }),
        baseRawPath: basePaths[direction]!,
      }])),
    }],
    outfits: [{
      id: 'pet_outfit',
      label: 'Pet Outfit',
      directionRawPaths: {
        walk: Object.fromEntries(canonical.map((direction) => [direction, outfitPath])),
      },
    }],
    defaultOutfit: 'pet_outfit',
    gear: [],
  });

  assert.equal(bundle.profile, 'quad_pet_64');
  assert.equal(bundle.cell, 64);
  assert.deepEqual(bundle.viewport, { width: 64, height: 72, baseOffsetY: 6 });
  assert.deepEqual(Object.keys(bundle.outfits), ['pet_outfit']);
  assert.equal(bundle.defaultOutfit, 'pet_outfit');
  const action = bundle.actions.walk as Extract<SerializedAction, { directions: Record<string, SerializedActionDirection> }>;
  assert.ok(action.directions, 'quad compile stores canonical directions');
  assert.deepEqual(Object.keys(action.directions).sort(), [...canonical].sort());

  for (const direction of canonical) {
    const view = action.directions[direction]!;
    assert.deepEqual([view.strip.width, view.strip.height], [512, 64], `${direction} strip`);
    assert.equal(view.strip.codec, 'rle-b64/1', `${direction} strip codec`);
    assertFourLuts(view.strip);
    const hair = view.hairLayers;
    assert.ok(hair, `${direction} emits hair layer containers`);
    assertFourLuts(hair);
    assert.equal(hair.frames.length, 8, `${direction} hair frames`);
    for (const frame of hair.frames) {
      assertEmptyHairLayer(frame.hair_bangs, `${direction} frame ${frame.frame} hair_bangs transparent`);
      assertEmptyHairLayer(frame.hair_back, `${direction} frame ${frame.frame} hair_back transparent`);
      assertEmptyHairLayer(frame.hair_top, `${direction} frame ${frame.frame} hair_top transparent`);
    }

    const outfit = view.outfits?.pet_outfit;
    assert.ok(outfit, `${direction} outfit layers`);
    assertFourLuts(outfit);
    assert.equal(outfit.frames.length, 8, `${direction} outfit frames`);
    let topRowsOpaque = 0;
    for (let frameIndex = 0; frameIndex < outfit.frames.length; frameIndex += 1) {
      const frame: SerializedIndexedLayer = outfit.frames[frameIndex]!;
      assert.equal(frame.codec, 'rle-b64/1', `${direction} outfit frame ${frameIndex} codec`);
      const indices = decodeSpriteIndices(frame);
      let opaque = 0;
      for (let y = 0; y < 64; y += 1) {
        for (let x = 0; x < 64; x += 1) {
          const index = y * 64 + x;
          if (indices[index] === frame.transparentIndex) continue;
          opaque += 1;
          if (y < 10) topRowsOpaque += 1;
        }
      }
      assert.ok(opaque > 2000, `${direction} frame ${frameIndex} keeps full-frame outfit pixels (got ${opaque})`);
    }
    assert.ok(topRowsOpaque > 0, `${direction} outfit is not clipped above a humanoid neckY`);

    assert.equal(view.sockets.length, 8, `${direction} sockets`);
    for (let frameIndex = 0; frameIndex < view.sockets.length; frameIndex += 1) {
      const frame = view.sockets[frameIndex]!;
      assert.equal(frame.frame, frameIndex + 1, `${direction} socket frame index`);
      assert.deepEqual(Object.keys(frame.sockets).sort(), ['back', 'head_top', 'weapon_float'], `${direction} frame ${frameIndex} quad sockets only`);
      for (const socketId of ['head_top', 'back', 'weapon_float'] as const) {
        const socket = frame.sockets[socketId];
        assert.ok(socket, `${direction} frame ${frameIndex} ${socketId}`);
        assert.ok(Number.isFinite(socket.x) && Number.isFinite(socket.y), `${direction} frame ${frameIndex} ${socketId} derived finite coords`);
      }
      assert.ok(frame.sockets.head_top!.x >= 0 && frame.sockets.head_top!.x < 64, `${direction} head_top.x in cell`);
      assert.ok(frame.sockets.head_top!.y >= 0 && frame.sockets.head_top!.y < 64, `${direction} head_top.y in cell`);
      assert.ok(frame.sockets.back!.x >= 0 && frame.sockets.back!.x < 64, `${direction} back.x in cell`);
      assert.ok(frame.sockets.back!.y >= 0 && frame.sockets.back!.y < 64, `${direction} back.y in cell`);
    }
  }

  const mirrors = [['SW', 'SE'], ['W', 'E'], ['NW', 'NE']] as const;
  for (const [target, source] of mirrors) {
    const resolved = resolveActionDirection(action, quad, target);
    assert.equal(resolved.key, source, `${target} resolves ${source}`);
    assert.equal(resolved.mirrored, true, `${target} is mirrored`);
    assert.equal(resolved.view, action.directions[source]);
  }

  const renderDirection = (direction: string): Uint8Array[] => {
    const player = createRigPlayer(bundle);
    player.setOutfit('pet_outfit');
    player.setDirection(direction);
    const frames: Uint8Array[] = [];
    for (let frame = 0; frame < 8; frame += 1) {
      frames.push(player.renderFrame().rgba);
      player.step(100);
    }
    return frames;
  };
  const rendered = new Map<string, Uint8Array[]>();
  for (const direction of ['S', 'SE', 'E', 'NE', 'N', 'SW', 'W', 'NW']) rendered.set(direction, renderDirection(direction));
  for (const [target, source] of mirrors) {
    const sourceFrames = rendered.get(source)!;
    const targetFrames = rendered.get(target)!;
    for (let frame = 0; frame < 8; frame += 1) {
      const mirrored = mirrorRgbaX({ width: 64, height: 64, rgba: sourceFrames[frame]! }).rgba;
      assert.deepEqual(
        [...targetFrames[frame]!],
        [...mirrored],
        `${target} must exactly mirror ${source} frame ${frame}`,
      );
    }
  }
});

test('emitAction renders chibi 2x4 eight-keyframe cards, preserves 1x4, and rejects quad_iso8', async () => {
  const ws = await workspaceModule();
  const chibi = exportedProfile(ws, 'CHIBI_32_PROFILE');
  const chibiIso8 = exportedProfile(ws, 'CHIBI_32_ISO8_PROFILE');
  const heroic = exportedProfile(ws, 'HEROIC_128_PROFILE');
  const quad = exportedProfile(ws, 'QUAD_PET_64_PROFILE');
  const action = (profile: RigProfile['id'], count: number) => ({
    schemaVersion: 'pxs-action/1' as const,
    id: 'walk',
    profile,
    frameDurationMs: 100,
    loop: true,
    weaponSocket: 'weapon_float' as const,
    frames: Array.from({ length: count }, () => ({})),
  });
  for (const profile of [chibi, chibiIso8]) {
    const emitted = emitAction({ action: action(profile.id, 8), profile });
    assert.equal(emitted.card.meta.archetype, 'chibi_32');
    assert.equal(emitted.card.meta.layout, '2x4');
    assert.equal(emitted.card.meta.frames, 8);
    assert.deepEqual(emitted.card.meta.grid, { width: 104, height: 78 });
    assert.equal(emitted.sockets.layout, '2x4');
    assert.equal(emitted.sockets.frames.length, 8);
    assert.deepEqual([emitted.partMask.width, emitted.partMask.height], [104, 78]);
    assert.deepEqual(emitted.meta.extractedCell, { cell: profile.cell, footY: profile.footY });
    assert.equal(emitted.meta.socketSpace, `${profile.cell}x${profile.cell} extracted cell`);
    assert.throws(() => emitAction({ action: action(profile.id, 4), profile }), /8 keyframes/);
  }
  const heroicEmitted = emitAction({ action: action(heroic.id, 4), profile: heroic });
  assert.equal(heroicEmitted.card.meta.archetype, 'heroic_128');
  assert.equal(heroicEmitted.card.meta.layout, '1x4');
  assert.equal(heroicEmitted.card.meta.frames, 4);
  assert.deepEqual(heroicEmitted.meta.extractedCell, { cell: 128, footY: 110 });
  assert.equal(heroicEmitted.meta.socketSpace, '128x128 extracted cell');
  assert.equal(heroicEmitted.sockets.layout, '1x4');
  assert.equal(heroicEmitted.sockets.frames.length, 4);
  assert.throws(
    () => emitAction({ action: action('quad_pet_64', 8), profile: quad }),
    /quad_iso8/,
  );
});

test('quad_pet_64 single-direction compile derives silhouette sockets and transparent hair from legacy keyframes', async (t) => {
  const ws = await workspaceModule();
  const quad = exportedProfile(ws, 'QUAD_PET_64_PROFILE');
  const root = await mkdtemp(join(tmpdir(), 'pxs-wave9-quad-single-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const basePath = join(root, 'base.png');
  await writeFile(basePath, makeQuadBaseCard(QUAD_DIRECTION_COLORS.S!));

  const bundle = await compileRigCharacter({
    id: 'quad_pet_64_single_test',
    profile: quad,
    actions: [{
      id: 'walk',
      baseRawPath: basePath,
      keyframes: {
        schemaVersion: 'pxs-action/1',
        id: 'walk',
        profile: 'quad_pet_64',
        frameDurationMs: 100,
        loop: true,
        frames: Array.from({ length: 8 }, () => ({})),
      },
    }],
    gear: [],
  });

  assert.equal(bundle.profile, 'quad_pet_64');
  const action = bundle.actions.walk as Extract<SerializedAction, { strip: NonNullable<SerializedAction['strip']>; sockets: NonNullable<SerializedAction['sockets']> }>;
  assert.equal(action.directions, undefined, 'single-direction quad remains scalar');
  assert.deepEqual([action.strip.width, action.strip.height], [64 * 8, 64], 'single-direction quad keeps 2x4 eight-frame layout');
  assert.equal(action.sockets.length, 8, 'single-direction quad sockets');
  // Silhouette-derived sockets carry zero angle (keyframe sockets have arm/hand angles); a 2x4 strip has no per-frame head bob here.
  assert.deepEqual(action.sockets, Array.from({ length: 8 }, (_, index) => ({
    frame: index + 1,
    sockets: action.sockets[0]!.sockets,
  })), 'single-direction quad sockets come from the shared silhouette, not keyframe emitters');
  for (const frame of action.sockets) {
    for (const socket of Object.values(frame.sockets)) {
      assert.equal(socket.angleDeg, 0, `frame ${frame.frame} uses silhouette-derived socket angles`);
      assert.ok(Number.isInteger(socket.x) && Number.isInteger(socket.y), `frame ${frame.frame} uses integer silhouette coords`);
    }
  }
  const hair = action.hairLayers;
  assert.ok(hair, 'single-direction quad emits hair containers');
  assert.equal(hair.frames.length, 8, 'single-direction quad hair frames');
  for (const frame of hair.frames) {
    assertEmptyHairLayer(frame.hair_bangs, `frame ${frame.frame} hair_bangs transparent`);
    assertEmptyHairLayer(frame.hair_back, `frame ${frame.frame} hair_back transparent`);
    assertEmptyHairLayer(frame.hair_top, `frame ${frame.frame} hair_top transparent`);
  }
});

test('workspace slot coordinates accept 128 and reject 129', () => {
  const validPayload = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: {
      weapon_float: {
        all: { offset: { x: 128, y: -128 }, anchor: { x: -128, y: 128 } },
        frames: { walk: { '0': { dx: 128, dy: -128 } } },
      },
    },
  };
  const valid = validateSlotOverrides(validPayload);
  assert.equal(valid.schemaVersion, 'pxs-slot-overrides/1');

  const invalidPayloads: Array<[string, Record<string, unknown>]> = [
    ['offset.x', { slots: { weapon_float: { all: { offset: { x: 129 } } } } }],
    ['offset.y', { slots: { weapon_float: { all: { offset: { y: -129 } } } } }],
    ['anchor.x', { slots: { weapon_float: { all: { anchor: { x: 129 } } } } }],
    ['anchor.y', { slots: { weapon_float: { all: { anchor: { y: -129 } } } } }],
    ['frames.dx', { slots: { weapon_float: { frames: { walk: { '0': { dx: 129 } } } } } }],
    ['frames.dy', { slots: { weapon_float: { frames: { walk: { '0': { dy: -129 } } } } } }],
  ];
  for (const [label, payload] of invalidPayloads) {
    assert.throws(
      () => validateSlotOverrides({ schemaVersion: 'pxs-slot-overrides/1', ...payload }),
      (error: unknown) => (error as { code?: string }).code === 'SLOTS_INVALID',
      label,
    );
  }
});
