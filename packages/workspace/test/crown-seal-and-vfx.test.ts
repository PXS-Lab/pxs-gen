import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { composeRigFrame } from '../src/rig-compositor.ts';
import type { RgbaSprite } from '../src/rig-compositor.ts';
import {
  COZY_48_ISO8_PROFILE,
  STUDIO_64_ISO8_PROFILE,
  type RigProfile,
} from '../src/rig-profile.ts';
import {
  compileRigCharacter,
  renderHairLayer,
  renderOutfitLayer,
  renderSerialized,
  type RigCharacterBundle,
  type SerializedAction,
  type SerializedActionDirection,
} from '../src/rig-pipeline.ts';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const PXS_ROOT = '/Users/bibi/workspace/organizations/pxs-lab/pxs-gen';
const RAW_ROOTS = {
  cozy_48_iso8: join(PXS_ROOT, '.mstar/notes/2026-12-21/wave7-iso8-raw'),
  studio_64_iso8: join(PXS_ROOT, '.mstar/notes/2026-12-21/wave8-studio64-iso8-raw'),
} as const;

interface HeadBounds { x0: number; y0: number; x1: number; y1: number }

function headBounds(profile: RigProfile): HeadBounds {
  const cell = profile.cell;
  const box = profile.headHairSplit.headBox;
  return {
    x0: Math.max(0, Math.floor(box.x0 * cell)),
    y0: Math.max(0, Math.floor(box.y0 * cell)),
    x1: Math.min(cell - 1, Math.ceil(box.x1 * cell) - 1),
    y1: Math.min(cell - 1, Math.ceil(box.y1 * cell) - 1),
  };
}

function sliceCellFrame(strip: RgbaSprite, cell: number, frame: number): RgbaSprite {
  const rgba = new Uint8Array(cell * cell * 4);
  for (let y = 0; y < cell; y += 1) {
    const start = (y * strip.width + frame * cell) * 4;
    rgba.set(strip.rgba.subarray(start, start + cell * 4), y * cell * 4);
  }
  return { width: cell, height: cell, rgba };
}

function isSkinColor(r: number, g: number, b: number): boolean {
  return r > 150 && r > g + 10 && g > b + 5;
}

function isOutlineColor(r: number, g: number, b: number): boolean {
  return r * 0.299 + g * 0.587 + b * 0.114 < 75;
}

interface CrownExposure { skin: number; outline: number }

function measureCrownExposure(
  composed: RgbaSprite,
  hair: { bangs: RgbaSprite; back: RgbaSprite; top: RgbaSprite },
  outfit: RgbaSprite,
  profile: RigProfile,
  direction: string,
): CrownExposure {
  const cell = profile.cell;
  const head = headBounds(profile);
  const faceTop = Math.max(head.y0, Math.floor((head.y0 + head.y1) / 2));
  const neckCut = Math.min(cell, Math.ceil(profile.neckY * cell));
  const backFacing = direction === 'N' || direction === 'NE' || direction === 'NW';
  const crownEnd = backFacing ? Math.min(head.y1 + 1, neckCut) : Math.min(faceTop, neckCut);
  let skin = 0, outline = 0;
  for (let y = head.y0; y < crownEnd; y += 1) {
    for (let x = head.x0; x <= head.x1; x += 1) {
      const p = (y * cell + x) * 4;
      if (composed.rgba[p + 3]! < 128) continue;
      const hairCovered = hair.top.rgba[p + 3]! >= 128
        || hair.bangs.rgba[p + 3]! >= 128
        || hair.back.rgba[p + 3]! >= 128;
      if (hairCovered || outfit.rgba[p + 3]! >= 128) continue;
      const r = composed.rgba[p]!, g = composed.rgba[p + 1]!, b = composed.rgba[p + 2]!;
      if (isSkinColor(r, g, b)) skin += 1;
      else if (isOutlineColor(r, g, b)) outline += 1;
    }
  }
  return { skin, outline };
}

/** Dark paired-component eye detector (matches compile proof); rejects warm skin and magenta fringe. */
function countDarkEyePixels(frame: RgbaSprite, profile: RigProfile, hairLayers?: readonly RgbaSprite[]): number[] {
  const cell = profile.cell;
  const head = headBounds(profile);
  const faceY0 = Math.max(head.y0, Math.floor((head.y0 + head.y1) / 2));
  const faceY1 = Math.min(head.y1, cell - 1);
  const lum = (x: number, y: number): number => {
    const p = (y * cell + x) * 4;
    return frame.rgba[p]! * 0.299 + frame.rgba[p + 1]! * 0.587 + frame.rgba[p + 2]! * 0.114;
  };
  const opaque = (x: number, y: number): boolean => {
    if (x < 0 || x >= cell || y < 0 || y >= cell) return false;
    const p = (y * cell + x) * 4;
    if (frame.rgba[p + 3]! < 128) return false;
    if (hairLayers === undefined) return true;
    for (const layer of hairLayers) if (layer.rgba[p + 3]! >= 128) return false;
    return true;
  };
  const lums: number[] = [];
  for (let y = faceY0; y <= faceY1; y += 1) {
    for (let x = head.x0; x <= head.x1; x += 1) if (opaque(x, y)) lums.push(lum(x, y));
  }
  if (lums.length === 0) return [];
  lums.sort((a, b) => a - b);
  const median = lums[lums.length >> 1]!;
  const dark = new Set<number>();
  for (let y = faceY0; y <= faceY1; y += 1) {
    for (let x = head.x0; x <= head.x1; x += 1) {
      if (!opaque(x, y) || !opaque(x - 1, y) || !opaque(x + 1, y) || !opaque(x, y - 1) || !opaque(x, y + 1)) continue;
      const p = (y * cell + x) * 4;
      const r = frame.rgba[p]!, g = frame.rgba[p + 1]!, b = frame.rgba[p + 2]!;
      const l = lum(x, y);
      if (l >= median - 45 || l > 90) continue;
      if (r > g + 25 && r > b + 25) continue;
      if (r > g + 20 && b > g + 20) continue;
      dark.add(y * cell + x);
    }
  }
  const maxWidth = Math.max(4, Math.floor(cell * 0.15));
  const maxHeight = Math.max(5, Math.floor(cell * 0.15));
  const visited = new Set<number>();
  const comps: Array<{ minX: number; maxX: number; minY: number; maxY: number; area: number }> = [];
  for (const start of dark) {
    if (visited.has(start)) continue;
    const stack = [start];
    visited.add(start);
    let minX = cell, maxX = -1, minY = cell, maxY = -1, area = 0;
    while (stack.length > 0) {
      const id = stack.pop()!;
      const x = id % cell, y = (id - x) / cell;
      area += 1;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
        const nid = ny * cell + nx;
        if (!dark.has(nid) || visited.has(nid)) continue;
        visited.add(nid);
        stack.push(nid);
      }
    }
    const width = maxX - minX + 1;
    const height = maxY - minY + 1;
    if (area >= 2 && area <= 16 && height >= 2 && height >= width && width <= maxWidth && height <= maxHeight) {
      comps.push({ minX, maxX, minY, maxY, area });
    }
  }
  const headCenter = (head.x0 + head.x1) / 2;
  const maxMidOffset = Math.max(4, Math.floor((head.x1 - head.x0 + 1) * 0.25));
  const maxCenterDy = Math.max(2, Math.floor(cell * 0.05));
  const paired = new Set<number>();
  for (let i = 0; i < comps.length; i += 1) {
    for (let j = i + 1; j < comps.length; j += 1) {
      const a = comps[i]!, b = comps[j]!;
      const ax = (a.minX + a.maxX) / 2, ay = (a.minY + a.maxY) / 2;
      const bx = (b.minX + b.maxX) / 2, by = (b.minY + b.maxY) / 2;
      if (Math.abs(ay - by) > maxCenterDy) continue;
      if (Math.abs(ax - bx) < 2) continue;
      if (Math.abs((ax + bx) / 2 - headCenter) > maxMidOffset) continue;
      paired.add(i); paired.add(j);
    }
  }
  const pixels: number[] = [];
  for (const i of paired) pixels.push(comps[i]!.area);
  return pixels;
}

function countEmeraldEyePixels(frame: RgbaSprite, profile: RigProfile, coverLayers?: readonly RgbaSprite[]): number {
  const cell = profile.cell;
  const head = headBounds(profile);
  let count = 0;
  for (let y = head.y0; y <= head.y1; y += 1) {
    for (let x = head.x0; x <= head.x1; x += 1) {
      const p = (y * cell + x) * 4;
      if (frame.rgba[p + 3]! < 128) continue;
      if (coverLayers !== undefined && coverLayers.some((layer) => layer.rgba[p + 3]! >= 128)) continue;
      const r = frame.rgba[p]!, g = frame.rgba[p + 1]!, b = frame.rgba[p + 2]!;
      if (g > r + 30 && g > b && g > 70 && r < 100) count += 1;
    }
  }
  return count;
}

function countFaceSkinPixels(frame: RgbaSprite, profile: RigProfile): number {
  const cell = profile.cell;
  const head = headBounds(profile);
  const faceY0 = Math.max(head.y0, Math.floor((head.y0 + head.y1) / 2));
  const neckCut = Math.min(cell, Math.ceil(profile.neckY * cell));
  let count = 0;
  for (let y = faceY0; y < neckCut; y += 1) {
    for (let x = head.x0; x <= head.x1; x += 1) {
      const p = (y * cell + x) * 4;
      if (frame.rgba[p + 3]! < 128) continue;
      if (isSkinColor(frame.rgba[p]!, frame.rgba[p + 1]!, frame.rgba[p + 2]!)) count += 1;
    }
  }
  return count;
}

interface RigCase {
  id: 'cozy_48_iso8' | 'studio_64_iso8';
  profile: RigProfile;
  rawPrefix: string;
  outfit: string;
  hatId: string;
  hatOffsetY: number;
  directions: readonly string[];
  usesEmeraldEyes: boolean;
}

const CASES: readonly RigCase[] = [
  {
    id: 'cozy_48_iso8',
    profile: COZY_48_ISO8_PROFILE,
    rawPrefix: 'cozy_48',
    outfit: 'cozy_tunic',
    hatId: 'cozy_hat',
    hatOffsetY: 4,
    directions: ['NE', 'N', 'SE'],
    usesEmeraldEyes: false,
  },
  {
    id: 'studio_64_iso8',
    profile: STUDIO_64_ISO8_PROFILE,
    rawPrefix: 'studio_64',
    outfit: 'xianxia_robe',
    hatId: 'jade_crown',
    hatOffsetY: 1,
    directions: ['N', 'NE', 'SE'],
    usesEmeraldEyes: true,
  },
];

async function compileIso8Case(rig: RigCase): Promise<RigCharacterBundle> {
  const canonical = rig.profile.directions.canonical;
  const rawDir = RAW_ROOTS[rig.id];
  const paths = new Map<string, { base: string; outfit: string }>();
  for (const direction of canonical) {
    paths.set(direction, {
      base: join(rawDir, `${rig.rawPrefix}_${direction}_base_body_2x4.png`),
      outfit: join(rawDir, `${rig.rawPrefix}_${direction}_${rig.outfit}_2x4.png`),
    });
  }
  const pilotPath = join(REPO_ROOT, `packages/workspace/rigs/${rig.id === 'cozy_48_iso8' ? 'cozy_48_pilot' : 'studio_64_pilot'}/rig.json`);
  const pilot = JSON.parse(await readFile(pilotPath, 'utf8')) as RigCharacterBundle;
  const bundle = await compileRigCharacter({
    id: rig.id,
    profile: rig.profile,
    actions: [{
      id: 'walk',
      frameDurationMs: 140,
      loop: true,
      weaponSocket: 'weapon_float',
      directions: Object.fromEntries(canonical.map((direction) => [direction, {
        rawPath: paths.get(direction)!.outfit,
        baseRawPath: paths.get(direction)!.base,
      }])),
    }],
    outfits: [{
      id: rig.outfit,
      label: rig.outfit,
      directionRawPaths: { walk: Object.fromEntries(canonical.map((direction) => [direction, paths.get(direction)!.outfit])) },
    }],
    defaultOutfit: rig.outfit,
    gear: [],
  });
  bundle.weapons = pilot.weapons;
  bundle.hats = {
    ...pilot.hats,
    [rig.hatId]: {
      ...pilot.hats[rig.hatId]!,
      offset: { ...pilot.hats[rig.hatId]!.offset, y: rig.hatOffsetY },
    },
  };
  bundle.telemetry.gear = pilot.telemetry.gear;
  return bundle;
}

test('crown seal falsifier: iso8 cozy_48_iso8 NE/N/SE and studio_64_iso8 N/NE/SE expose zero bare-skull crown pixels', async () => {
  for (const rig of CASES) {
    assert.ok(existsSync(RAW_ROOTS[rig.id]), `${rig.id} raw root exists: ${RAW_ROOTS[rig.id]}`);
    const bundle = await compileIso8Case(rig);
    const cell = rig.profile.cell;
    const action = bundle.actions.walk as Extract<SerializedAction, { directions: Record<string, SerializedActionDirection> }>;
    assert.ok(action?.directions, `${rig.id} has multi-direction walk action`);
    assert.deepEqual(bundle.hats[rig.hatId]!.offset, { x: 0, y: rig.hatOffsetY }, `${rig.id} hat seating offset unchanged`);

    for (const direction of rig.directions) {
      const view = action.directions[direction]!;
      const baseStrip = renderSerialized(view.strip, 'original');
      const backFacing = direction === 'N' || direction === 'NE' || direction === 'NW';
      for (let f = 0; f < view.sockets.length; f += 1) {
        const base = sliceCellFrame(baseStrip, cell, f);
        const hairFrame = view.hairLayers!.frames[f]!;
        const hair = {
          bangs: renderHairLayer(hairFrame.hair_bangs, view.hairLayers!, 'original'),
          back: renderHairLayer(hairFrame.hair_back, view.hairLayers!, 'original'),
          top: renderHairLayer(hairFrame.hair_top, view.hairLayers!, 'original'),
        };
        const outfitSet = view.outfits![rig.outfit]!;
        const outfit = renderOutfitLayer(outfitSet.frames[f]!, outfitSet, 'original');
        const composed = composeRigFrame({
          base,
          outfit,
          hair,
          ...(view.zOrder === undefined ? {} : { zOrder: view.zOrder }),
        });
        const exposure = measureCrownExposure(composed, hair, outfit, rig.profile, direction);
        assert.equal(
          exposure.skin,
          0,
          `${rig.id} ${direction} frame ${f + 1}: exposed bare-skull crown skin=${exposure.skin}`,
        );
        assert.equal(
          exposure.outline,
          0,
          `${rig.id} ${direction} frame ${f + 1}: exposed bare-skull crown outline=${exposure.outline}`,
        );

        const coverLayers = [hair.top, hair.bangs, hair.back, outfit];
        if (backFacing) {
          assert.equal(countEmeraldEyePixels(composed, rig.profile, coverLayers), 0, `${rig.id} ${direction} frame ${f + 1}: back view has zero emerald eye pixels`);
          assert.equal(countEmeraldEyePixels(base, rig.profile), 0, `${rig.id} ${direction} frame ${f + 1}: back view base has zero emerald eye pixels`);
        } else if (rig.usesEmeraldEyes) {
          assert.ok(countEmeraldEyePixels(base, rig.profile) > 0, `${rig.id} ${direction} frame ${f + 1}: base face preserves emerald eyes`);
          assert.ok(countEmeraldEyePixels(composed, rig.profile) > 0, `${rig.id} ${direction} frame ${f + 1}: composed face preserves emerald eyes`);
        } else {
          assert.ok(countDarkEyePixels(base, rig.profile).length > 0, `${rig.id} ${direction} frame ${f + 1}: base face preserves dark eyes`);
          assert.ok(countFaceSkinPixels(composed, rig.profile) > 0, `${rig.id} ${direction} frame ${f + 1}: composed face preserves skin`);
        }
        if (!backFacing) {
          assert.ok(countFaceSkinPixels(composed, rig.profile) > 0, `${rig.id} ${direction} frame ${f + 1}: face skin remains visible`);
        }
      }
    }
  }
});
