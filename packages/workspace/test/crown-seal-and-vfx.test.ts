import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { ARCH_GRID_2X4 } from '../src/extract.ts';
import { encodePng } from '../src/png.ts';
import { composeRigFrame, mirrorRgbaX } from '../src/rig-compositor.ts';
import type { RgbaSprite } from '../src/rig-compositor.ts';
import {
  COZY_48_ISO8_PROFILE,
  STUDIO_64_ISO8_PROFILE,
  getRigProfile,
  type RigProfile,
} from '../src/rig-profile.ts';
import {
  compileRigCharacter,
  decodeSpriteIndices,
  renderHairLayer,
  renderOutfitLayer,
  renderSerialized,
  resolveActionDirection,
  type RigCharacterBundle,
  type SerializedAction,
  type SerializedActionDirection,
  type SerializedIndexedSprite,
} from '../src/rig-pipeline.ts';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const CARD_SCALE = 8;
const EYE = [18, 18, 28] as const;
const EMERALD = [40, 200, 150] as const;
const SKIN = [246, 200, 160] as const;
const HAIR = [110, 65, 35] as const;
const BODY = [90, 130, 190] as const;
const TUNIC = [120, 150, 190] as const;
const COLLAR = [170, 200, 230] as const;

type Iso8Direction = 'S' | 'SE' | 'E' | 'NE' | 'N';
type RawLayer = 'base' | 'hair' | 'outfit';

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

function referenceHeadTopY(profile: RigProfile): number {
  const sideIdentity = Math.round(profile.footY - profile.body.headY - profile.body.headRy);
  if (sideIdentity >= 0 && sideIdentity < profile.cell) return sideIdentity;
  const pitchCos = Math.sqrt(Math.max(0, 1 - profile.perspective.pitchSin * profile.perspective.pitchSin));
  return Math.round(profile.footY - profile.body.headY * pitchCos - profile.body.headRy);
}

function measureCrownExposure(
  composed: RgbaSprite,
  hair: { bangs: RgbaSprite; back: RgbaSprite; top: RgbaSprite },
  outfit: RgbaSprite,
  profile: RigProfile,
  direction: string,
  headTopY: number,
): CrownExposure {
  const cell = profile.cell;
  const head = headBounds(profile);
  const headDy = Math.round(headTopY - referenceHeadTopY(profile));
  const y0 = Math.max(0, Math.min(cell, head.y0 + headDy));
  const y1 = Math.max(0, Math.min(cell - 1, head.y1 + headDy));
  const faceTop = Math.max(y0, Math.floor((y0 + y1) / 2));
  const neckCut = Math.min(cell, Math.ceil(profile.neckY * cell) + headDy);
  const backFacing = direction === 'N' || direction === 'NE' || direction === 'NW';
  const crownEnd = backFacing ? Math.min(y1 + 1, neckCut) : Math.min(faceTop, neckCut);
  let skin = 0, outline = 0;
  for (let y = y0; y < crownEnd; y += 1) {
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

/** Synthetic cozy_48_iso8 2x4 raw cards; hair starts below the bald crown so the base compiler leaks crown rows. */
function makeCozyIso8RawSheet(direction: Iso8Direction, layer: RawLayer): Uint8Array {
  const cfg = ARCH_GRID_2X4.cozy_48;
  const [gw, gh] = cfg.grid;
  const width = gw * CARD_SCALE;
  const height = gh * CARD_SCALE;
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set([255, 0, 255, 255], i * 4);
  const paint = (frame: number, cx0: number, cy0: number, cx1: number, cy1: number, color: readonly [number, number, number]): void => {
    const row = Math.floor(frame / 4);
    const col = frame % 4;
    const vx0 = cfg.x_bounds[col]!;
    const vy0 = cfg.y_bounds[row]!;
    for (let y0 = cy0; y0 <= cy1; y0 += 1) {
      for (let x0 = cx0; x0 <= cx1; x0 += 1) {
        const vx = vx0 + x0 - 6;
        const vy = cfg.row_base_y[row]! - cfg.foot_y + y0;
        if (vx < cfg.x_bounds[col]! || vx >= cfg.x_bounds[col + 1]!) continue;
        if (vy < cfg.y_bounds[row]! || vy >= cfg.y_bounds[row + 1]!) continue;
        for (let y = vy * CARD_SCALE; y < (vy + 1) * CARD_SCALE; y += 1) {
          for (let x = vx * CARD_SCALE; x < (vx + 1) * CARD_SCALE; x += 1) {
            rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
          }
        }
      }
    }
  };
  for (let f = 0; f < 8; f += 1) {
    paint(f, 17, 6, 30, 19, SKIN);
    if (direction === 'S' || direction === 'SE' || direction === 'E') {
      paint(f, 20, 12, 20, 13, EYE);
      paint(f, 26, 12, 26, 13, EYE);
    }
    paint(f, 19, 20, 28, 40, BODY);
    if (layer === 'hair') {
      if (direction === 'NE') {
        paint(f, 17, 8, 30, 9, HAIR);
        paint(f, 17, 10, 17, 18, HAIR);
        paint(f, 30, 10, 30, 18, HAIR);
      } else {
        paint(f, 17, 8, 30, 8, HAIR);
        paint(f, 17, 9, 17, 14, HAIR);
        paint(f, 30, 9, 30, 14, HAIR);
      }
    }
    if (layer === 'outfit') {
      paint(f, 19, 21, 28, 40, TUNIC);
      paint(f, 19, 21, 28, 21, COLLAR);
    }
  }
  return encodePng(width, height, rgba);
}

/** Synthetic studio_64_iso8 2x4 raw cards; hair starts below the bald crown so the base compiler leaks crown rows. */
function makeStudioIso8RawSheet(direction: Iso8Direction, layer: RawLayer): Uint8Array {
  const cfg = ARCH_GRID_2X4.studio_64;
  const scale = CARD_SCALE;
  const width = cfg.grid[0] * scale;
  const height = cfg.grid[1] * scale;
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set([255, 0, 255, 255], i * 4);
  const paint = (frame: number, x0: number, y0: number, x1: number, y1: number, color: readonly [number, number, number]): void => {
    const row = Math.floor(frame / 4);
    const col = frame % 4;
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cx = x0; cx <= x1; cx += 1) {
        const vx = cx + cfg.centers[col]! - 32;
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
    paint(f, 26, 6, 37, 21, SKIN);
    if (direction !== 'NE' && direction !== 'N') {
      paint(f, 29, 16, 30, 18, EMERALD);
      paint(f, 34, 16, 35, 18, EMERALD);
    }
    paint(f, 27, 22, 36, 58, BODY);
    if (layer === 'hair') {
      paint(f, 25, 5, 38, 8, HAIR);
      paint(f, 24, 9, 25, 21, HAIR);
      paint(f, 38, 9, 39, 21, HAIR);
    }
    if (layer === 'outfit') {
      paint(f, 26, 22, 37, 58, TUNIC);
      paint(f, 26, 22, 37, 24, COLLAR);
    }
  }
  return encodePng(width, height, rgba);
}

interface RigCase {
  id: 'cozy_48_iso8' | 'studio_64_iso8';
  profile: RigProfile;
  outfit: string;
  hatId: string;
  hatOffsetY: number;
  directions: readonly string[];
  usesEmeraldEyes: boolean;
  makeSheet: (direction: Iso8Direction, layer: RawLayer) => Uint8Array;
}

const CASES: readonly RigCase[] = [
  {
    id: 'cozy_48_iso8',
    profile: COZY_48_ISO8_PROFILE,
    outfit: 'cozy_tunic',
    hatId: 'cozy_hat',
    hatOffsetY: 4,
    directions: ['NE', 'N', 'SE'],
    usesEmeraldEyes: false,
    makeSheet: makeCozyIso8RawSheet,
  },
  {
    id: 'studio_64_iso8',
    profile: STUDIO_64_ISO8_PROFILE,
    outfit: 'xianxia_robe',
    hatId: 'jade_crown',
    hatOffsetY: 1,
    directions: ['N', 'NE', 'SE'],
    usesEmeraldEyes: true,
    makeSheet: makeStudioIso8RawSheet,
  },
];

async function compileIso8Case(rig: RigCase, rawRoot: string): Promise<RigCharacterBundle> {
  const canonical = rig.profile.directions.canonical;
  const paths = new Map<string, { base: string; hair: string; outfit: string }>();
  for (const direction of canonical) {
    const base = join(rawRoot, `${rig.id}_${direction}_base.png`);
    const hair = join(rawRoot, `${rig.id}_${direction}_hair.png`);
    const outfit = join(rawRoot, `${rig.id}_${direction}_outfit.png`);
    await writeFile(base, rig.makeSheet(direction as Iso8Direction, 'base'));
    await writeFile(hair, rig.makeSheet(direction as Iso8Direction, 'hair'));
    await writeFile(outfit, rig.makeSheet(direction as Iso8Direction, 'outfit'));
    paths.set(direction, { base, hair, outfit });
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
        rawPath: paths.get(direction)!.hair,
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

test('crown seal falsifier: iso8 cozy_48_iso8 NE/N/SE and studio_64_iso8 N/NE/SE expose zero bare-skull crown pixels', async (t) => {
  const rawRoot = await mkdtemp(join(tmpdir(), 'pxs-crown-seal-'));
  t.after(() => rm(rawRoot, { recursive: true, force: true }));
  for (const rig of CASES) {
    const bundle = await compileIso8Case(rig, rawRoot);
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
        const exposure = measureCrownExposure(
          composed, hair, outfit, rig.profile, direction, view.sockets[f]!.sockets.head_top.y,
        );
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
          const baseEmerald = countEmeraldEyePixels(base, rig.profile);
          const composedEmerald = countEmeraldEyePixels(composed, rig.profile);
          const uncoveredEmerald = countEmeraldEyePixels(composed, rig.profile, coverLayers);
          assert.ok(baseEmerald > 0, `${rig.id} ${direction} frame ${f + 1}: base face preserves emerald eyes (base=${baseEmerald})`);
          assert.ok(
            composedEmerald > 0,
            `${rig.id} ${direction} frame ${f + 1}: composed face preserves emerald eyes (base=${baseEmerald} composed=${composedEmerald} uncovered=${uncoveredEmerald})`,
          );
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

const SHIPPED_RIGS = [
  {
    id: 'cozy_48_pilot',
    viewer: 'cozy48-pilot-data.json',
    outfit: 'cozy_tunic',
    layers: 101,
    weapons: ['cozy_blade'],
    hats: ['cozy_hat'],
    hatOffsets: { cozy_hat: { x: 0, y: 0 } },
    backFacing: ['N'],
  },
  {
    id: 'cozy_48_iso8',
    viewer: 'cozy48-iso8-data.json',
    outfit: 'cozy_tunic',
    layers: 167,
    weapons: ['cozy_blade'],
    hats: ['cozy_hat'],
    hatOffsets: { cozy_hat: { x: 0, y: 4 } },
    backFacing: ['NE', 'N', 'NW'],
  },
  {
    id: 'studio_64_pilot',
    viewer: 'studio64-pilot-data.json',
    outfit: 'xianxia_robe',
    layers: 101,
    weapons: ['jade_sword'],
    hats: ['jade_crown'],
    hatOffsets: { jade_crown: { x: 0, y: 0 } },
    backFacing: ['N'],
  },
  {
    id: 'studio_64_iso8',
    viewer: 'studio64-iso8-data.json',
    outfit: 'xianxia_robe',
    layers: 167,
    weapons: ['jade_sword'],
    hats: ['jade_crown'],
    hatOffsets: { jade_crown: { x: 0, y: 1 } },
    backFacing: ['NE', 'N', 'NW'],
  },
] as const;

function sliceSerializedFrame(strip: RgbaSprite, cell: number, frame: number): RgbaSprite {
  const rgba = new Uint8Array(cell * cell * 4);
  for (let y = 0; y < cell; y += 1) {
    const start = (y * strip.width + frame * cell) * 4;
    rgba.set(strip.rgba.subarray(start, start + cell * 4), y * cell * 4);
  }
  return { width: cell, height: cell, rgba };
}

function collectShippedSprites(value: unknown): SerializedIndexedSprite[] {
  const out: SerializedIndexedSprite[] = [];
  const visit = (node: unknown): void => {
    if (node === null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    const object = node as Record<string, unknown>;
    if (typeof object.indices === 'string') out.push(object as unknown as SerializedIndexedSprite);
    else Object.values(object).forEach(visit);
  };
  visit(value);
  return out;
}

test('shipped multi-direction rigs expose zero crown pixels, keep back views eye-less, mirrors exact, and gear contracts unchanged', async (t) => {
  for (const spec of SHIPPED_RIGS) {
    await t.test(spec.id, async () => {
      const rigPath = join(REPO_ROOT, `packages/workspace/rigs/${spec.id}/rig.json`);
      const viewerPath = join(REPO_ROOT, `packages/viewer/assets/${spec.viewer}`);
      const [rigText, viewerBytes] = await Promise.all([readFile(rigPath, 'utf8'), readFile(viewerPath)]);
      assert.equal(rigText, JSON.stringify(JSON.parse(rigText)), `${spec.id} compact JSON`);
      assert.equal(Buffer.compare(Buffer.from(rigText), viewerBytes), 0, `${spec.id} Viewer data byte-identical`);
      const bundle = JSON.parse(rigText) as RigCharacterBundle;
      const profile = getRigProfile(bundle.profile);
      const cell = profile.cell;
      const action = bundle.actions.walk as Extract<SerializedAction, { directions: Record<string, SerializedActionDirection> }>;
      assert.ok(action?.directions, `${spec.id} walk directions`);

      // Compact rle-b64/1 payloads and declared layer count.
      const sprites = collectShippedSprites(bundle);
      assert.equal(sprites.length, spec.layers, `${spec.id} layer count`);
      for (const sprite of sprites) {
        assert.equal(sprite.codec, 'rle-b64/1', `${spec.id} sprite codec`);
        assert.equal(decodeSpriteIndices(sprite).byteLength, sprite.width * sprite.height, `${spec.id} sprite decode size`);
      }

      // Gear / hat / outfit contracts.
      assert.deepEqual(Object.keys(bundle.weapons), [...spec.weapons], `${spec.id} weapons`);
      assert.deepEqual(Object.keys(bundle.hats), [...spec.hats], `${spec.id} hats`);
      for (const hatId of spec.hats) {
        assert.deepEqual(
          bundle.hats[hatId]!.offset,
          spec.hatOffsets[hatId],
          `${spec.id} ${hatId} offset unchanged`,
        );
        assert.equal(bundle.hats[hatId]!.mount, 'headwear', `${spec.id} ${hatId} mount`);
        assert.equal(bundle.hats[hatId]!.socket, 'head_top', `${spec.id} ${hatId} socket`);
        assert.equal(bundle.hats[hatId]!.rotateWithSocket, false, `${spec.id} ${hatId} rotation`);
      }
      for (const weaponId of spec.weapons) {
        assert.equal(bundle.weapons[weaponId]!.mount, 'weapon_grip', `${spec.id} ${weaponId} mount`);
        assert.equal(bundle.weapons[weaponId]!.socket, 'weapon_float', `${spec.id} ${weaponId} socket`);
        assert.deepEqual(bundle.weapons[weaponId]!.offset, { x: 0, y: 0 }, `${spec.id} ${weaponId} offset`);
      }
      assert.deepEqual(Object.keys(bundle.outfits), [spec.outfit], `${spec.id} outfit catalog`);
      assert.equal(bundle.defaultOutfit, spec.outfit, `${spec.id} default outfit`);
      assert.deepEqual(bundle.viewport, {
        width: profile.viewport.width,
        height: profile.viewport.height,
        baseOffsetY: profile.viewport.baseOffsetY,
      }, `${spec.id} viewport unchanged`);

      const renderCanonicalFrame = (view: SerializedActionDirection, frame: number) => {
        const base = sliceSerializedFrame(
          renderSerialized(view.strip, 'original'), cell, frame,
        );
        const hairFrame = view.hairLayers!.frames[frame]!;
        const hair = {
          bangs: renderHairLayer(hairFrame.hair_bangs, view.hairLayers!, 'original'),
          back: renderHairLayer(hairFrame.hair_back, view.hairLayers!, 'original'),
          top: renderHairLayer(hairFrame.hair_top, view.hairLayers!, 'original'),
        };
        const outfitSet = view.outfits![spec.outfit]!;
        const outfit = renderOutfitLayer(outfitSet.frames[frame]!, outfitSet, 'original');
        const composed = composeRigFrame({
          base,
          outfit,
          hair,
          ...(view.zOrder === undefined ? {} : { zOrder: view.zOrder }),
        });
        return { base, hair, outfit, composed };
      };

      // Zero bare-skull crown exposure and eye checks on every stored canonical view/frame.
      for (const direction of profile.directions.canonical) {
        const view = action.directions[direction]!;
        assert.equal(view.sockets.length, 8, `${spec.id} ${direction} frame count`);
        const backFacing = (spec.backFacing as readonly string[]).includes(direction);
        for (let f = 0; f < view.sockets.length; f += 1) {
          const { base, hair, outfit, composed } = renderCanonicalFrame(view, f);
          const exposure = measureCrownExposure(
            composed, hair, outfit, profile, direction, view.sockets[f]!.sockets.head_top.y,
          );
          assert.equal(
            exposure.skin,
            0,
            `${spec.id} ${direction} frame ${f + 1}: exposed bare-skull crown skin=${exposure.skin}`,
          );
          assert.equal(
            exposure.outline,
            0,
            `${spec.id} ${direction} frame ${f + 1}: exposed bare-skull crown outline=${exposure.outline}`,
          );
          const coverLayers = [hair.top, hair.bangs, hair.back, outfit];
          if (backFacing) {
            assert.equal(
              countEmeraldEyePixels(composed, profile, coverLayers),
              0,
              `${spec.id} ${direction} frame ${f + 1}: back view has zero emerald eye pixels`,
            );
            assert.deepEqual(
              countDarkEyePixels(composed, profile, coverLayers),
              [],
              `${spec.id} ${direction} frame ${f + 1}: back view has zero dark eye pixels`,
            );
            assert.equal(
              countEmeraldEyePixels(base, profile),
              0,
              `${spec.id} ${direction} frame ${f + 1}: back view base has zero emerald eye pixels`,
            );
          } else {
            assert.ok(
              countFaceSkinPixels(composed, profile) > 0,
              `${spec.id} ${direction} frame ${f + 1}: face skin remains visible`,
            );
          }
        }
      }

      // Exact mirrors: every declared mirror target resolves to its canonical source with flipX.
      for (const mirror of profile.directions.mirror) {
        const resolved = resolveActionDirection(action, profile, mirror.to);
        assert.equal(resolved.key, mirror.from, `${spec.id} ${mirror.to} source`);
        assert.equal(resolved.mirrored, mirror.flipX, `${spec.id} ${mirror.to} mirrored`);
        assert.equal(resolved.view, action.directions[mirror.from], `${spec.id} ${mirror.to} view reuse`);
        assert.equal(Object.hasOwn(action.directions, mirror.to), false, `${spec.id} ${mirror.to} derived`);
        for (let f = 0; f < 8; f += 1) {
          const { base, hair, outfit, composed } = renderCanonicalFrame(action.directions[mirror.from]!, f);
          const flipped = composeRigFrame({
            base,
            outfit,
            hair,
            ...(action.directions[mirror.from]!.zOrder === undefined
              ? {}
              : { zOrder: action.directions[mirror.from]!.zOrder }),
            flipX: mirror.flipX,
          });
          assert.deepEqual(
            [...flipped.rgba],
            [...mirrorRgbaX(composed).rgba],
            `${spec.id} ${mirror.to} frame ${f + 1}: exact mirror of ${mirror.from}`,
          );
        }
      }
    });
  }
});
