/**
 * Authors deterministic multi-frame walk animations across all four showcase
 * characters plus a complete six-action set (idle, walk, attack, slash, dash,
 * roll) for ember-knight-48, rebuilds dist/character.source.json and MIT
 * LICENSE-MANIFEST.json hashes, validates all strict/craft/simulation gates,
 * and exports five crisp nearest-neighbor animated GIFs under docs/assets/.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  auditBundleCraft,
  craftFramesFromBundle,
  detectNaiveUpscale,
  measureDetailDensity,
  normalizePixelCraft,
  type CraftTier,
} from '@pxs-gen/craft';
import { compilePixelCharacter, type PixelFrame } from '@pxs-gen/pixel';
import { canonicalStringify, type Pxs2DSymbolDef, type RGBA } from '@pxs-gen/protocol';
import { encodePng } from '@pxs-gen/workspace';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLI_BIN = join(REPO_ROOT, 'packages/cli/src/bin.ts');
const EXAMPLES_ROOT = join(REPO_ROOT, 'examples/characters');
const ASSETS_DIR = join(REPO_ROOT, 'docs/assets');

interface CapeZone {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  /** Edge anchored to the body where displacement smoothly falls off to 0. */
  readonly attach: 'left' | 'right' | 'bottom';
}

interface WalkConfig {
  readonly id: string;
  readonly tier: CraftTier;
  readonly gifScale: number;
  readonly hipY: number;
  readonly footY: number;
  readonly splitX: number;
  readonly legBox: { readonly minX: number; readonly maxX: number; readonly midGap?: readonly [number, number] };
  readonly leftWeaponExcludeMaxX?: number;
  readonly rightClothExcludeMinX?: number;
  readonly capeZones: readonly CapeZone[];
  readonly shimmerSlots: readonly string[];
}

const WALK_CONFIGS: readonly WalkConfig[] = [
  {
    id: 'ember-knight-48',
    tier: 48,
    gifScale: 4,
    hipY: 36,
    footY: 45,
    splitX: 25,
    legBox: { minX: 14, maxX: 37 },
    capeZones: [
      { minX: 8, maxX: 21, minY: 2, maxY: 12, attach: 'bottom' }, // red helmet plume
      { minX: 29, maxX: 43, minY: 11, maxY: 25, attach: 'left' }, // back cape flutter
    ],
    shimmerSlots: ['ember'],
  },
  {
    id: 'moss-ranger-72',
    tier: 72,
    gifScale: 3,
    hipY: 54,
    footY: 69,
    splitX: 33,
    legBox: { minX: 22, maxX: 46 },
    capeZones: [
      { minX: 14, maxX: 25, minY: 25, maxY: 57, attach: 'right' }, // flowing green cloak left side
    ],
    shimmerSlots: ['gem'],
  },
  {
    id: 'astral-mage-128',
    tier: 128,
    gifScale: 2,
    hipY: 90,
    footY: 121,
    splitX: 71,
    legBox: { minX: 54, maxX: 90 },
    leftWeaponExcludeMaxX: 53,
    rightClothExcludeMinX: 91,
    capeZones: [
      { minX: 31, maxX: 42, minY: 60, maxY: 85, attach: 'right' }, // floating left cloak tip
      { minX: 90, maxX: 99, minY: 65, maxY: 102, attach: 'left' }, // floating right cloak tail
    ],
    shimmerSlots: ['arcane'],
  },
  {
    id: 'lantern-warden-256',
    tier: 256,
    gifScale: 1,
    hipY: 164,
    footY: 246,
    splitX: 126,
    // Leave middle gap [113..134] untouched so the axe handle stays aligned with the hand.
    legBox: { minX: 74, maxX: 178, midGap: [113, 134] },
    capeZones: [
      { minX: 27, maxX: 103, minY: 16, maxY: 118, attach: 'right' }, // flowing white ponytail
      { minX: 28, maxX: 96, minY: 119, maxY: 158, attach: 'right' }, // flowing red scarf tail
    ],
    shimmerSlots: ['trim'],
  },
];

type CharGrid = string[][];

function sha256(bytes: Uint8Array | string): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function listFiles(root: string, rel = ''): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(join(root, rel), { withFileTypes: true })) {
    if (entry.name === '.pxs-gen') continue;
    const p = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...listFiles(root, p));
    else if (entry.isFile()) out.push(p);
  }
  return out.sort();
}

function emptyGrid(w: number, h: number): CharGrid {
  return Array.from({ length: h }, () => Array<string>(w).fill('.'));
}

function gridToStrings(g: CharGrid): string[] {
  return g.map((row) => row.join(''));
}

function stringsToGrid(rows: readonly string[]): CharGrid {
  return rows.map((row) => row.split(''));
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function colorLuminance(rgba: RGBA): number {
  return 0.2126 * rgba[0] + 0.7152 * rgba[1] + 0.0722 * rgba[2];
}

function buildShadeShiftMap(
  symbols: Readonly<Record<string, Pxs2DSymbolDef>>,
  slots: readonly string[],
): Map<string, { brighter: string; darker: string }> {
  const map = new Map<string, { brighter: string; darker: string }>();
  for (const slot of slots) {
    const entries = Object.entries(symbols)
      .filter(([, def]) => def.kind === 'color' && def.slot === slot && def.rgba)
      .map(([sym, def]) => ({ sym, lum: colorLuminance(def.rgba!) }))
      .sort((a, b) => a.lum - b.lum);
    for (let i = 0; i < entries.length; i += 1) {
      map.set(entries[i].sym, {
        brighter: entries[Math.min(entries.length - 1, i + 1)].sym,
        darker: entries[Math.max(0, i - 1)].sym,
      });
    }
  }
  return map;
}

function normalizeGrid(
  rows: readonly string[],
  symbols: Readonly<Record<string, Pxs2DSymbolDef>>,
  maxRounds = 4,
): string[] {
  const normalized = normalizePixelCraft(rows, symbols, {
    spurPolicy: 'keep',
    smoothOrphanColorPixels: true,
    maxRounds,
    colorOf: (sym) => (sym.kind === 'color' ? sym.rgba : undefined),
  });
  return normalized.grid;
}

function setCellSafe(grid: CharGrid, x: number, y: number, sym: string, margin = 1): void {
  const h = grid.length;
  const w = grid[0].length;
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < margin || iy < margin || ix >= w - margin || iy >= h - margin) return;
  if (sym !== '.') grid[iy][ix] = sym;
}

/**
 * Ensures continuity across 1px horizontal or vertical seams caused by part offsets
 * by filling single-cell interior gaps between two opaque pixels.
 */
function bridgeSeams(grid: CharGrid): void {
  const h = grid.length;
  const w = grid[0].length;
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      if (grid[y][x] !== '.') continue;
      const above = grid[y - 1][x];
      const below = grid[y + 1][x];
      if (above !== '.' && below !== '.') {
        grid[y][x] = above;
        continue;
      }
      const left = grid[y][x - 1];
      const right = grid[y][x + 1];
      if (left !== '.' && right !== '.') {
        grid[y][x] = left;
      }
    }
  }
}

function capeFactor(x: number, y: number, zones: readonly CapeZone[]): number {
  for (const z of zones) {
    if (x < z.minX || x > z.maxX || y < z.minY || y > z.maxY) continue;
    if (z.attach === 'right') {
      return clamp((z.maxX - x) / Math.max(1, z.maxX - z.minX), 0, 1);
    }
    if (z.attach === 'left') {
      return clamp((x - z.minX) / Math.max(1, z.maxX - z.minX), 0, 1);
    }
    return clamp((z.maxY - y) / Math.max(1, z.maxY - z.minY), 0, 1);
  }
  return 0;
}

interface WalkPhase {
  readonly leftStrideX: number;
  readonly leftLiftY: number;
  readonly rightStrideX: number;
  readonly rightLiftY: number;
  readonly upperBobY: number;
  readonly upperLeanX: number;
  readonly capeLagX: number;
  readonly capeLagY: number;
  readonly shimmerDir: -1 | 0 | 1;
}

function walkPhasesForTier(tier: CraftTier): WalkPhase[] {
  const u = Math.max(1, Math.round(tier / 48));
  return [
    {
      // Frame 0: Left stride forward, right back push
      leftStrideX: -2 * u,
      leftLiftY: 0,
      rightStrideX: 2 * u,
      rightLiftY: Math.round(0.5 * u),
      upperBobY: 0,
      upperLeanX: 0,
      capeLagX: 0,
      capeLagY: 0,
      shimmerDir: 0,
    },
    {
      // Frame 1: Passing high — right leg lifts, torso rises
      leftStrideX: -Math.max(1, Math.round(0.6 * u)),
      leftLiftY: 0,
      rightStrideX: Math.max(1, Math.round(0.5 * u)),
      rightLiftY: Math.max(2, Math.round(2.4 * u)),
      upperBobY: -Math.max(1, u),
      upperLeanX: -Math.max(0, Math.round(0.4 * u)),
      capeLagX: Math.max(1, u),
      capeLagY: Math.max(1, Math.round(0.6 * u)),
      shimmerDir: 1,
    },
    {
      // Frame 2: Crossover / swinging right leg forward
      leftStrideX: Math.max(1, Math.round(0.8 * u)),
      leftLiftY: Math.round(0.5 * u),
      rightStrideX: -Math.max(1, Math.round(1.2 * u)),
      rightLiftY: Math.max(1, u),
      upperBobY: -Math.round(0.5 * u),
      upperLeanX: 0,
      capeLagX: Math.max(1, Math.round(1.4 * u)),
      capeLagY: 0,
      shimmerDir: 0,
    },
    {
      // Frame 3: Right stride forward, left back push
      leftStrideX: 2 * u,
      leftLiftY: Math.round(0.5 * u),
      rightStrideX: -2 * u,
      rightLiftY: 0,
      upperBobY: 0,
      upperLeanX: 0,
      capeLagX: Math.max(1, Math.round(0.6 * u)),
      capeLagY: Math.round(0.4 * u),
      shimmerDir: -1,
    },
    {
      // Frame 4: Passing high — left leg lifts, torso rises
      leftStrideX: -Math.max(1, Math.round(0.5 * u)),
      leftLiftY: Math.max(2, Math.round(2.4 * u)),
      rightStrideX: Math.max(1, Math.round(0.6 * u)),
      rightLiftY: 0,
      upperBobY: -Math.max(1, u),
      upperLeanX: -Math.max(0, Math.round(0.4 * u)),
      capeLagX: Math.max(1, u),
      capeLagY: Math.max(1, Math.round(0.6 * u)),
      shimmerDir: 1,
    },
    {
      // Frame 5: Crossover / swinging left leg forward
      leftStrideX: -Math.max(1, Math.round(1.2 * u)),
      leftLiftY: Math.max(1, u),
      rightStrideX: Math.max(1, Math.round(0.8 * u)),
      rightLiftY: Math.round(0.5 * u),
      upperBobY: -Math.round(0.5 * u),
      upperLeanX: 0,
      capeLagX: Math.max(1, Math.round(1.2 * u)),
      capeLagY: 0,
      shimmerDir: 0,
    },
  ];
}

function synthesizeWalkFrame(
  baseRows: readonly string[],
  symbols: Readonly<Record<string, Pxs2DSymbolDef>>,
  cfg: WalkConfig,
  phase: WalkPhase,
): string[] {
  const h = baseRows.length;
  const w = baseRows[0].length;
  const out = emptyGrid(w, h);
  const shimmerMap = buildShadeShiftMap(symbols, cfg.shimmerSlots);
  const legSpan = Math.max(1, cfg.footY - cfg.hipY);

  // Layer 1: Upper body, cape, and non-leg props (drawn first so striding legs sit crisply in front at the hip seam).
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let sym = baseRows[y][x];
      if (sym === '.') continue;

      const inLeftWeapon = cfg.leftWeaponExcludeMaxX !== undefined && x <= cfg.leftWeaponExcludeMaxX;
      const inRightCloth = cfg.rightClothExcludeMinX !== undefined && x >= cfg.rightClothExcludeMinX;
      const inMidGap =
        cfg.legBox.midGap !== undefined && x >= cfg.legBox.midGap[0] && x <= cfg.legBox.midGap[1];
      const isLeg =
        y >= cfg.hipY &&
        x >= cfg.legBox.minX &&
        x <= cfg.legBox.maxX &&
        !inLeftWeapon &&
        !inRightCloth &&
        !inMidGap;

      if (isLeg) continue;

      if (phase.shimmerDir !== 0) {
        const mapped = shimmerMap.get(sym);
        if (mapped) sym = phase.shimmerDir > 0 ? mapped.brighter : mapped.darker;
      }

      const capeT = capeFactor(x, y, cfg.capeZones);
      if (capeT > 0) {
        const dx = Math.round(phase.capeLagX * Math.pow(capeT, 1.1));
        const dy = Math.round(phase.capeLagY * Math.pow(capeT, 1.1));
        setCellSafe(out, x + dx, y + phase.upperBobY + dy, sym, 1);
      } else {
        const leanFactor = y < cfg.hipY ? Math.max(0, (cfg.hipY - y) / Math.max(1, cfg.hipY)) : 0;
        const dx = Math.round(phase.upperLeanX * leanFactor);
        setCellSafe(out, x + dx, y + phase.upperBobY, sym, 1);
      }
    }
  }

  // Layer 2: Articulated striding legs with smooth hip anchor blending (t=0 at hipY -> zero tear).
  for (let y = cfg.hipY; y < h; y += 1) {
    const t = clamp((y - cfg.hipY) / legSpan, 0, 1);
    for (let x = cfg.legBox.minX; x <= cfg.legBox.maxX; x += 1) {
      if (cfg.leftWeaponExcludeMaxX !== undefined && x <= cfg.leftWeaponExcludeMaxX) continue;
      if (cfg.rightClothExcludeMinX !== undefined && x >= cfg.rightClothExcludeMinX) continue;
      if (cfg.legBox.midGap && x >= cfg.legBox.midGap[0] && x <= cfg.legBox.midGap[1]) continue;

      const sym = baseRows[y][x];
      if (sym === '.') continue;

      const isLeft = x <= cfg.splitX;
      const stride = isLeft ? phase.leftStrideX : phase.rightStrideX;
      const lift = isLeft ? phase.leftLiftY : phase.rightLiftY;

      const dx = Math.round(stride * Math.pow(t, 0.72));
      const hipShift = phase.upperBobY * (1 - t);
      const liftShift = -lift * Math.pow(t, 1.15);
      const dy = Math.round(hipShift + liftShift);

      setCellSafe(out, x + dx, y + dy, sym, 1);
    }
  }

  bridgeSeams(out);
  return normalizeGrid(gridToStrings(out), symbols);
}

// ---------------------------------------------------------------------------
// Ember Knight 48x48 Full 6-Action Authoring (idle, walk, attack, slash, dash, roll)
// ---------------------------------------------------------------------------

function buildEmberPaletteLookups(symbols: Readonly<Record<string, Pxs2DSymbolDef>>) {
  const bySlot = (slot: string, minLum = 0) =>
    Object.entries(symbols)
      .filter(([, def]) => def.kind === 'color' && def.slot === slot && def.rgba && colorLuminance(def.rgba) >= minLum)
      .map(([sym, def]) => ({ sym, lum: colorLuminance(def.rgba!) }))
      .sort((a, b) => a.lum - b.lum);

  const ember = bySlot('ember');
  const gold = bySlot('gold');
  const cape = bySlot('cape');
  const armor = bySlot('armor');
  return {
    ink: armor[0]?.sym ?? 'M',
    emberDark: ember[0]?.sym ?? 'K',
    emberMid: ember[Math.floor(ember.length / 2)]?.sym ?? 'A',
    emberBright: ember[ember.length - 1]?.sym ?? 'I',
    goldBright: gold[gold.length - 1]?.sym ?? 'n',
    goldLight: gold[Math.max(0, gold.length - 2)]?.sym ?? 't',
    capeMid: cape[Math.floor(cape.length / 2)]?.sym ?? 'e',
    capeBright: cape[cape.length - 1]?.sym ?? 'g',
    capeDark: cape[0]?.sym ?? 'h',
  };
}

function paintSpot(
  grid: CharGrid,
  cx: number,
  cy: number,
  radius: number,
  coreSym: string,
  outerSym: string,
  inkSym?: string,
): void {
  const r2 = radius * radius;
  const rOut2 = (radius + 1) * (radius + 1);
  for (let y = Math.floor(cy - radius - 1); y <= Math.ceil(cy + radius + 1); y += 1) {
    for (let x = Math.floor(cx - radius - 1); x <= Math.ceil(cx + radius + 1); x += 1) {
      const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (d2 <= r2 * 0.45) {
        setCellSafe(grid, x, y, coreSym, 1);
      } else if (d2 <= r2) {
        setCellSafe(grid, x, y, outerSym, 1);
      } else if (inkSym && d2 <= rOut2) {
        const ix = Math.round(x);
        const iy = Math.round(y);
        if (ix >= 1 && iy >= 1 && ix < grid[0].length - 1 && iy < grid.length - 1 && grid[iy][ix] === '.') {
          grid[iy][ix] = inkSym;
        }
      }
    }
  }
}

function transformKnightPose(
  baseRows: readonly string[],
  symbols: Readonly<Record<string, Pxs2DSymbolDef>>,
  opts: {
    bodyDx: number;
    bodyDy: number;
    leanX?: number;
    swordDx?: number;
    swordDy?: number;
    shieldDx?: number;
    shieldDy?: number;
    capeDx?: number;
    capeDy?: number;
    crouchLegs?: number;
    strideX?: number;
    shimmerDir?: -1 | 0 | 1;
  },
): CharGrid {
  const h = baseRows.length;
  const w = baseRows[0].length;
  const out = emptyGrid(w, h);
  const shimmerMap = buildShadeShiftMap(symbols, ['ember']);
  const hipY = 36;
  const footY = 45;
  const legSpan = footY - hipY;
  const crouch = opts.crouchLegs ?? 0;
  const stride = opts.strideX ?? 0;

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let sym = baseRows[y][x];
      if (sym === '.') continue;
      if (opts.shimmerDir !== undefined && opts.shimmerDir !== 0) {
        const m = shimmerMap.get(sym);
        if (m) sym = opts.shimmerDir > 0 ? m.brighter : m.darker;
      }

      const isLeg = y >= hipY && x >= 14 && x <= 37;
      if (isLeg) {
        const t = clamp((y - hipY) / legSpan, 0, 1);
        const isLeft = x <= 25;
        const dx = opts.bodyDx + Math.round((isLeft ? -stride : stride) * Math.pow(t, 0.75));
        const dy = Math.round(opts.bodyDy + crouch * (1 - t) - crouch * 0.45 * t);
        setCellSafe(out, x + dx, y + dy, sym, 1);
        continue;
      }

      const isSwordZone = x <= 13 && y >= 11 && y <= 35;
      const isPlume = x >= 8 && x <= 18 && y <= 11;

      // Keep torso/helmet/shield core rigid horizontally so no vertical seam ever opens up.
      let dx = opts.bodyDx;
      let dy = opts.bodyDy + crouch;

      if (isSwordZone) {
        dx = opts.bodyDx + (opts.swordDx ?? 0);
        dy += opts.swordDy ?? 0;
      } else if (isPlume) {
        dx = opts.bodyDx + (opts.capeDx ?? 0);
        dy += opts.capeDy ?? 0;
      }

      setCellSafe(out, x + dx, y + dy, sym, 1);
    }
  }
  bridgeSeams(out);
  return out;
}

function generateEmberKnightActions(
  baseRows: readonly string[],
  symbols: Readonly<Record<string, Pxs2DSymbolDef>>,
): {
  variants: Record<string, { anchor: [number, number]; grid: string[] }>;
  clips: Record<string, { id: string; loop: boolean; frames: Array<{ durationMs: number; sockets: Record<string, { pose?: string; translate?: [number, number, number]; hidden?: boolean }> }> }>;
  actions: Record<string, { id: string; priority: number; loop: boolean; clipId: string; volumes: Array<{ id: string; kind: 'hurtbox'; startMs: number; endMs: number; socket: string; shape: { type: 'box'; center: [number, number, number]; size: [number, number, number] } }> }>;
} {
  const pal = buildEmberPaletteLookups(symbols);
  const ppu = 40;
  const variants: Record<string, { anchor: [number, number]; grid: string[] }> = {};
  const clips: Record<string, { id: string; loop: boolean; frames: Array<{ durationMs: number; sockets: Record<string, { pose?: string; translate?: [number, number, number]; hidden?: boolean }> }> }> = {};
  const actions: Record<string, { id: string; priority: number; loop: boolean; clipId: string; volumes: Array<{ id: string; kind: 'hurtbox'; startMs: number; endMs: number; socket: string; shape: { type: 'box'; center: [number, number, number]; size: [number, number, number] } }> }> = {};

  const registerPose = (
    poseId: string,
    grid: CharGrid,
    maxRounds = 4,
  ): void => {
    variants[poseId] = {
      anchor: [24, 44],
      grid: normalizeGrid(gridToStrings(grid), symbols, maxRounds),
    };
  };

  const makeFrame = (poseId: string, durationMs: number, dx = 0, dy = 0, hideEmblem = false) => ({
    durationMs,
    sockets: {
      body: { pose: poseId },
      emblem: hideEmblem
        ? { hidden: true }
        : dx === 0 && dy === 0
          ? {}
          : { translate: [dx / ppu, -dy / ppu, 0] as [number, number, number] },
    },
  });

  // 1. IDLE (4 frames @ 180ms)
  const idleOffsets = [
    { bob: 0, plumeDx: 0, shimmer: 0 as const, spark: false },
    { bob: -1, plumeDx: 1, shimmer: 1 as const, spark: true },
    { bob: -1, plumeDx: 1, shimmer: 1 as const, spark: false },
    { bob: 0, plumeDx: 0, shimmer: -1 as const, spark: true },
  ];
  const idleFrames = idleOffsets.map((step, i) => {
    const poseId = `idle_${i}`;
    const g = transformKnightPose(baseRows, symbols, {
      bodyDx: 0,
      bodyDy: 0,
      crouchLegs: step.bob,
      capeDx: step.plumeDx,
      shimmerDir: step.shimmer,
    });
    if (step.spark) {
      setCellSafe(g, 5, 11, pal.emberBright, 1);
      setCellSafe(g, 4, 10, pal.goldBright, 1);
    }
    registerPose(poseId, g);
    return makeFrame(poseId, 180, 0, step.bob);
  });
  clips.idle = { id: 'idle', loop: false, frames: idleFrames };
  actions.idle = {
    id: 'idle',
    priority: 0,
    loop: false,
    clipId: 'idle',
    volumes: [{ id: 'idle-hurtbox', kind: 'hurtbox', startMs: 0, endMs: 720, socket: 'body', shape: { type: 'box', center: [0, 0.45, 0], size: [0.5, 0.9, 0] } }],
  };

  // 2. WALK (6 frames @ 120ms)
  const walkCfg = WALK_CONFIGS[0];
  const walkPhases = walkPhasesForTier(48);
  const walkFrames = walkPhases.map((phase, i) => {
    const poseId = `walk_${i}`;
    variants[poseId] = {
      anchor: [24, 44],
      grid: synthesizeWalkFrame(baseRows, symbols, walkCfg, phase),
    };
    return makeFrame(poseId, 120, phase.upperLeanX, phase.upperBobY);
  });
  clips.walk = { id: 'walk', loop: false, frames: walkFrames };
  actions.walk = {
    id: 'walk',
    priority: 1,
    loop: false,
    clipId: 'walk',
    volumes: [{ id: 'walk-hurtbox', kind: 'hurtbox', startMs: 0, endMs: 720, socket: 'body', shape: { type: 'box', center: [0, 0.45, 0], size: [0.5, 0.9, 0] } }],
  };

  // 3. ATTACK (6 frames @ 95ms) — Wind-up + blazing fiery lunge thrust
  const attackSpecs = [
    { bodyDx: 1, crouch: 1, swordDx: 2, swordDy: -3, capeDx: 1, beam: 0 },
    { bodyDx: 2, crouch: 2, swordDx: 3, swordDy: -5, capeDx: 2, beam: 0 },
    { bodyDx: -3, crouch: 1, swordDx: -1, swordDy: 5, capeDx: 3, beam: 2 },
    { bodyDx: -3, crouch: 1, swordDx: -1, swordDy: 6, capeDx: 3, beam: 3 },
    { bodyDx: -1, crouch: 0, swordDx: 0, swordDy: 2, capeDx: 1, beam: 1 },
    { bodyDx: 0, crouch: 0, swordDx: 0, swordDy: 0, capeDx: 0, beam: 0 },
  ];
  const attackFrames = attackSpecs.map((spec, i) => {
    const poseId = `attack_${i}`;
    const g = transformKnightPose(baseRows, symbols, {
      bodyDx: spec.bodyDx,
      bodyDy: 0,
      crouchLegs: spec.crouch,
      swordDx: spec.swordDx,
      swordDy: spec.swordDy,
      capeDx: spec.capeDx,
      strideX: spec.bodyDx < 0 ? 2 : 0,
      shimmerDir: spec.beam > 0 ? 1 : 0,
    });
    if (i === 1) {
      paintSpot(g, 11, 10, 2, pal.goldBright, pal.emberBright);
    } else if (spec.beam >= 2) {
      const length = spec.beam === 3 ? 13 : 11;
      for (let bx = 2; bx < 2 + length; bx += 1) {
        const yMid = 26;
        setCellSafe(g, bx, yMid, pal.goldBright, 1);
        setCellSafe(g, bx, yMid - 1, bx < 9 ? pal.emberBright : pal.emberMid, 1);
        setCellSafe(g, bx, yMid + 1, bx < 9 ? pal.emberBright : pal.emberMid, 1);
        if (bx < 10) setCellSafe(g, bx, yMid - 2, pal.emberDark, 1);
      }
      paintSpot(g, 4, 26, 2, pal.goldBright, pal.emberBright, pal.ink);
      setCellSafe(g, 2, 22, pal.goldBright, 1);
      setCellSafe(g, 3, 22, pal.goldBright, 1);
      setCellSafe(g, 3, 30, pal.emberBright, 1);
      setCellSafe(g, 4, 30, pal.emberBright, 1);
    } else if (spec.beam === 1) {
      setCellSafe(g, 3, 24, pal.emberBright, 1);
      setCellSafe(g, 4, 24, pal.emberBright, 1);
      setCellSafe(g, 5, 28, pal.emberMid, 1);
      setCellSafe(g, 6, 28, pal.emberMid, 1);
      setCellSafe(g, 2, 27, pal.goldBright, 1);
      setCellSafe(g, 3, 27, pal.goldBright, 1);
    }
    registerPose(poseId, g, 6);
    // Avoid overlapping chest emblem onto raised sword hilt during wind-up frame 1.
    return makeFrame(poseId, 95, i === 1 ? 1 : spec.bodyDx, spec.crouch);
  });
  clips.attack = { id: 'attack', loop: false, frames: attackFrames };
  actions.attack = {
    id: 'attack',
    priority: 2,
    loop: false,
    clipId: 'attack',
    volumes: [{ id: 'attack-hurtbox', kind: 'hurtbox', startMs: 0, endMs: 570, socket: 'body', shape: { type: 'box', center: [0, 0.45, 0], size: [0.55, 0.9, 0] } }],
  };

  // 4. SLASH (6 frames @ 95ms) — Wide fiery crescent slash arc
  const slashSpecs = [
    { bodyDx: 2, crouch: 1, swordDx: 2, swordDy: -4, capeDx: 2, arcPhase: 0 },
    { bodyDx: 2, crouch: 2, swordDx: 3, swordDy: -5, capeDx: 2, arcPhase: 1 },
    { bodyDx: -3, crouch: 0, swordDx: -1, swordDy: 4, capeDx: 3, arcPhase: 2 },
    { bodyDx: -3, crouch: 1, swordDx: -1, swordDy: 6, capeDx: 4, arcPhase: 3 },
    { bodyDx: -1, crouch: 0, swordDx: 0, swordDy: 3, capeDx: 1, arcPhase: 4 },
    { bodyDx: 0, crouch: 0, swordDx: 0, swordDy: 0, capeDx: 0, arcPhase: 0 },
  ];
  const slashFrames = slashSpecs.map((spec, i) => {
    const poseId = `slash_${i}`;
    const g = transformKnightPose(baseRows, symbols, {
      bodyDx: spec.bodyDx,
      bodyDy: 0,
      crouchLegs: spec.crouch,
      swordDx: spec.swordDx,
      swordDy: spec.swordDy,
      capeDx: spec.capeDx,
      strideX: spec.bodyDx < 0 ? 2 : 0,
      shimmerDir: spec.arcPhase >= 2 ? 1 : 0,
    });
    if (spec.arcPhase === 1) {
      paintSpot(g, 13, 8, 2, pal.goldBright, pal.emberBright);
    } else if (spec.arcPhase === 2 || spec.arcPhase === 3) {
      const startDeg = spec.arcPhase === 2 ? -105 : -95;
      const endDeg = spec.arcPhase === 2 ? -250 : -260;
      const cx = 19;
      const cy = 23;
      const rxOuter = 16;
      const ryOuter = 18;
      for (let step = 0; step <= 60; step += 1) {
        const progress = step / 60;
        const deg = startDeg + (endDeg - startDeg) * progress;
        const rad = (deg * Math.PI) / 180;
        const thickness = progress > 0.25 && progress < 0.8 ? 3 : 2;
        for (let dr = 0; dr <= thickness; dr += 0.5) {
          const ax = cx + Math.cos(rad) * (rxOuter - dr);
          const ay = cy + Math.sin(rad) * (ryOuter - dr);
          const sym =
            dr < 1
              ? pal.goldBright
              : dr < 2
                ? pal.emberBright
                : progress < 0.35
                  ? pal.capeBright
                  : pal.emberMid;
          setCellSafe(g, ax, ay, sym, 1);
        }
      }
      setCellSafe(g, 2, 18, pal.goldBright, 1);
      setCellSafe(g, 3, 18, pal.goldBright, 1);
      setCellSafe(g, 3, 33, pal.emberBright, 1);
      setCellSafe(g, 4, 33, pal.emberBright, 1);
    } else if (spec.arcPhase === 4) {
      for (const [sx, sy, s] of [
        [3, 14, pal.emberBright],
        [4, 14, pal.emberBright],
        [2, 24, pal.goldBright],
        [3, 24, pal.goldBright],
        [4, 34, pal.emberMid],
        [5, 34, pal.emberMid],
      ] as const) {
        setCellSafe(g, sx, sy, s, 1);
      }
    }
    registerPose(poseId, g, 6);
    return makeFrame(poseId, 95, spec.bodyDx, spec.crouch);
  });
  clips.slash = { id: 'slash', loop: false, frames: slashFrames };
  actions.slash = {
    id: 'slash',
    priority: 3,
    loop: false,
    clipId: 'slash',
    volumes: [{ id: 'slash-hurtbox', kind: 'hurtbox', startMs: 0, endMs: 570, socket: 'body', shape: { type: 'box', center: [0, 0.45, 0], size: [0.55, 0.9, 0] } }],
  };

  // 5. DASH (6 frames @ 85ms) — Low forward dash with afterimage & speed lines
  const dashSpecs = [
    { bodyDx: 0, crouch: 2, leanX: -1, capeDx: 1, ghost: false, lines: 0 },
    { bodyDx: -3, crouch: 1, leanX: -3, capeDx: 4, ghost: true, lines: 2 },
    { bodyDx: -3, crouch: 0, leanX: -3, capeDx: 5, ghost: true, lines: 3 },
    { bodyDx: -2, crouch: 1, leanX: -2, capeDx: 3, ghost: false, lines: 2 },
    { bodyDx: 0, crouch: 2, leanX: 1, capeDx: -1, ghost: false, lines: 1 },
    { bodyDx: 0, crouch: 0, leanX: 0, capeDx: 0, ghost: false, lines: 0 },
  ];
  const dashFrames = dashSpecs.map((spec, i) => {
    const poseId = `dash_${i}`;
    const fg = transformKnightPose(baseRows, symbols, {
      bodyDx: spec.bodyDx,
      bodyDy: 0,
      leanX: spec.leanX,
      crouchLegs: spec.crouch,
      capeDx: spec.capeDx,
      strideX: spec.bodyDx < 0 ? 3 : 0,
      shimmerDir: spec.lines > 0 ? 1 : 0,
    });
    const out = emptyGrid(48, 48);
    if (spec.ghost) {
      // Draw crimson-ember afterimage 6px behind first so foreground hero sits cleanly over it.
      const ghostSrc = transformKnightPose(baseRows, symbols, {
        bodyDx: 4,
        bodyDy: 0,
        leanX: -2,
        crouchLegs: spec.crouch,
      });
      for (let y = 1; y < 47; y += 1) {
        for (let x = 1; x < 47; x += 1) {
          if (ghostSrc[y][x] !== '.' && ((x + y) % 2 === 0 || x > 32)) {
            out[y][x] = y < 22 ? pal.capeDark : pal.emberDark;
          }
        }
      }
    }
    for (let y = 0; y < 48; y += 1) {
      for (let x = 0; x < 48; x += 1) {
        if (fg[y][x] !== '.') out[y][x] = fg[y][x];
      }
    }
    if (spec.lines >= 2) {
      const len = spec.lines === 3 ? 11 : 8;
      for (const yLine of [14, 22, 31, 39]) {
        for (let lx = 46 - len; lx <= 46; lx += 1) {
          setCellSafe(out, lx, yLine, lx < 40 ? pal.goldBright : pal.emberBright, 1);
        }
      }
    } else if (spec.lines === 1) {
      for (const [dx, dy, s] of [
        [34, 42, pal.emberMid],
        [36, 41, pal.goldBright],
        [38, 43, pal.capeMid],
      ] as const) {
        setCellSafe(out, dx, dy, s, 1);
      }
    }
    registerPose(poseId, out);
    return makeFrame(poseId, 85, spec.bodyDx, spec.crouch);
  });
  clips.dash = { id: 'dash', loop: false, frames: dashFrames };
  actions.dash = {
    id: 'dash',
    priority: 4,
    loop: false,
    clipId: 'dash',
    volumes: [{ id: 'dash-hurtbox', kind: 'hurtbox', startMs: 0, endMs: 510, socket: 'body', shape: { type: 'box', center: [0, 0.45, 0], size: [0.55, 0.9, 0] } }],
  };

  // 6. ROLL (6 frames @ 90ms) — Compact armored somersault with ember wheel trail
  const rollFrames = [0, 1, 2, 3, 4, 5].map((i) => {
    const poseId = `roll_${i}`;
    let g: CharGrid;
    let hideEmblem = false;
    let dx = 0;
    let dy = 0;

    if (i === 0) {
      g = transformKnightPose(baseRows, symbols, { bodyDx: -1, bodyDy: 0, leanX: -2, crouchLegs: 3, capeDx: 1 });
      dx = -1;
      dy = 3;
    } else if (i === 5) {
      g = transformKnightPose(baseRows, symbols, { bodyDx: 0, bodyDy: -1, leanX: 0, crouchLegs: 0 });
      dy = -1;
    } else if (i === 4) {
      g = transformKnightPose(baseRows, symbols, { bodyDx: -1, bodyDy: 0, leanX: 1, crouchLegs: 3, capeDx: -1 });
      setCellSafe(g, 35, 43, pal.emberBright, 1);
      setCellSafe(g, 36, 43, pal.emberBright, 1);
      setCellSafe(g, 37, 42, pal.emberBright, 1);
      dx = -1;
      dy = 3;
    } else {
      // Frames 1, 2, 3: Compact 90 / 180 / 270 degree somersault wheel centered at (23, 30)
      hideEmblem = true;
      g = emptyGrid(48, 48);
      const srcCx = 24;
      const srcCy = 26;
      const dstCx = 23 + (i === 2 ? -1 : i === 3 ? -2 : 0);
      const dstCy = 30 + (i === 2 ? -2 : 0);
      const angle = (i * Math.PI) / 2;
      const cosA = Math.round(Math.cos(angle));
      const sinA = Math.round(Math.sin(angle));

      for (let ty = 15; ty <= 44; ty += 1) {
        for (let tx = 8; tx <= 39; tx += 1) {
          const rx = tx - dstCx;
          const ry = ty - dstCy;
          if (rx * rx + ry * ry > 13.5 * 13.5) continue;
          const sx = Math.round(srcCx + rx * cosA + ry * sinA);
          const sy = Math.round(srcCy - rx * sinA + ry * cosA);
          if (sx >= 0 && sx < 48 && sy >= 0 && sy < 48) {
            const sym = baseRows[sy][sx];
            if (sym !== '.') setCellSafe(g, tx, ty, sym, 1);
          }
        }
      }
      // Paint glowing ember & crimson spin trail around upper/trailing perimeter of wheel
      const startDeg = i === 1 ? -140 : i === 2 ? -40 : 40;
      for (let d = 0; d <= 150; d += 4) {
        const rad = ((startDeg + d) * Math.PI) / 180;
        const r = 13;
        const ax = dstCx + Math.cos(rad) * r;
        const ay = dstCy + Math.sin(rad) * r;
        const sym = d < 50 ? pal.goldBright : d < 100 ? pal.emberBright : pal.capeBright;
        setCellSafe(g, ax, ay, sym, 1);
        setCellSafe(g, ax + 1, ay, sym, 1);
      }
    }
    registerPose(poseId, g, 10);
    return makeFrame(poseId, 90, dx, dy, hideEmblem);
  });
  clips.roll = { id: 'roll', loop: false, frames: rollFrames };
  actions.roll = {
    id: 'roll',
    priority: 5,
    loop: false,
    clipId: 'roll',
    volumes: [{ id: 'roll-hurtbox', kind: 'hurtbox', startMs: 0, endMs: 540, socket: 'body', shape: { type: 'box', center: [0, 0.35, 0], size: [0.5, 0.7, 0] } }],
  };

  return { variants, clips, actions };
}

function updateLicenseManifest(dir: string, id: string): void {
  const manifestPath = join(dir, 'LICENSE-MANIFEST.json');
  const prev = existsSync(manifestPath)
    ? (JSON.parse(readFileSync(manifestPath, 'utf8')) as {
        generatedAt?: string;
        author?: string;
      })
    : {};
  const files = listFiles(dir)
    .filter((p) => p !== 'LICENSE-MANIFEST.json')
    .map((p) => ({
      path: p,
      source: 'fresh',
      license: 'MIT',
      sha256: sha256(readFileSync(join(dir, p))),
    }));
  const manifest = {
    schema: 'pxs-gen/license-manifest/1',
    packId: id,
    license: 'MIT',
    provenance: 'fresh',
    author: prev.author ?? 'PXS-Lab',
    generatedAt: prev.generatedAt ?? '2026-12-16T00:00:00Z',
    files,
  };
  writeFileSync(manifestPath, `${canonicalStringify(manifest)}\n`);
}

function rebuildExampleBundle(dir: string): void {
  const tempRoot = mkdtempSync(join(tmpdir(), 'pxs-anim-build-'));
  try {
    const wsCopy = join(tempRoot, 'ws');
    const outDir = join(tempRoot, 'out');
    cpSync(dir, wsCopy, { recursive: true, filter: (src) => !src.includes('.pxs-gen') });
    const res = spawnSync(process.execPath, [CLI_BIN, 'build', '--workspace', wsCopy, '--out', outDir], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    });
    if (res.status !== 0) {
      throw new Error(`CLI build failed for ${dir}:\n${res.stderr}\n${res.stdout}`);
    }
    mkdirSync(join(dir, 'dist'), { recursive: true });
    writeFileSync(join(dir, 'dist/character.source.json'), readFileSync(join(outDir, 'character.source.json')));
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
}

interface FrameRgba {
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8Array | Uint8ClampedArray;
}

function solidCanvas(width: number, height: number, color: RGBA): FrameRgba {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < rgba.length; i += 4) rgba.set(color, i);
  return { width, height, rgba };
}

function blitNearest(target: FrameRgba, src: FrameRgba, ox: number, oy: number, scale: number): void {
  for (let y = 0; y < src.height; y += 1) {
    for (let x = 0; x < src.width; x += 1) {
      const si = (y * src.width + x) * 4;
      const a = src.rgba[si + 3];
      if (a === 0) continue;
      for (let sy = 0; sy < scale; sy += 1) {
        for (let sx = 0; sx < scale; sx += 1) {
          const dx = ox + x * scale + sx;
          const dy = oy + y * scale + sy;
          if (dx < 0 || dy < 0 || dx >= target.width || dy >= target.height) continue;
          const di = (dy * target.width + dx) * 4;
          if (a === 255) {
            target.rgba[di] = src.rgba[si];
            target.rgba[di + 1] = src.rgba[si + 1];
            target.rgba[di + 2] = src.rgba[si + 2];
            target.rgba[di + 3] = 255;
          } else {
            const inv = 255 - a;
            target.rgba[di] = Math.round((src.rgba[si] * a + target.rgba[di] * inv) / 255);
            target.rgba[di + 1] = Math.round((src.rgba[si + 1] * a + target.rgba[di + 1] * inv) / 255);
            target.rgba[di + 2] = Math.round((src.rgba[si + 2] * a + target.rgba[di + 2] * inv) / 255);
            target.rgba[di + 3] = 255;
          }
        }
      }
    }
  }
}

const FONT_5X7: Readonly<Record<string, readonly string[]>> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
};

function drawLabel(target: FrameRgba, text: string, cx: number, y0: number, scale: number, color: RGBA): void {
  const upper = text.toUpperCase();
  const charW = 5 * scale;
  const gap = scale;
  const totalW = upper.length * charW + Math.max(0, upper.length - 1) * gap;
  let xCursor = Math.round(cx - totalW / 2);
  for (const ch of upper) {
    const glyph = FONT_5X7[ch];
    if (glyph) {
      for (let gy = 0; gy < glyph.length; gy += 1) {
        for (let gx = 0; gx < glyph[gy].length; gx += 1) {
          if (glyph[gy][gx] !== '#') continue;
          for (let sy = 0; sy < scale; sy += 1) {
            for (let sx = 0; sx < scale; sx += 1) {
              const px = xCursor + gx * scale + sx;
              const py = y0 + gy * scale + sy;
              if (px >= 0 && py >= 0 && px < target.width && py < target.height) {
                target.rgba.set(color, (py * target.width + px) * 4);
              }
            }
          }
        }
      }
    }
    xCursor += charW + gap;
  }
}

function fillRect(target: FrameRgba, x0: number, y0: number, w: number, h: number, color: RGBA): void {
  for (let y = Math.max(0, y0); y < Math.min(target.height, y0 + h); y += 1) {
    for (let x = Math.max(0, x0); x < Math.min(target.width, x0 + w); x += 1) {
      target.rgba.set(color, (y * target.width + x) * 4);
    }
  }
}

function encodeGifFromPngs(
  framePaths: readonly string[],
  outGifPath: string,
  opts: { scale: number; durationMs: number; transparent: boolean },
): void {
  const py = `
import json, sys
from PIL import Image

paths = json.loads(sys.argv[1])
out_path = sys.argv[2]
scale = int(sys.argv[3])
duration = int(sys.argv[4])
transparent = sys.argv[5] == "true"

frames = []
for p in paths:
    im = Image.open(p).convert("RGBA")
    if scale > 1:
        im = im.resize((im.width * scale, im.height * scale), Image.Resampling.NEAREST)
    if transparent:
        alpha = im.getchannel("A")
        rgb = im.convert("RGB")
        # Reserve palette index 255 for transparent pixels with zero dithering.
        pal = rgb.quantize(colors=255, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        mask = alpha.point(lambda v: 255 if v < 128 else 0)
        pal.paste(255, mask=mask)
        pal.info["transparency"] = 255
        frames.append(pal)
    else:
        rgb = im.convert("RGB")
        pal = rgb.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        frames.append(pal)

frames[0].save(
    out_path,
    save_all=True,
    append_images=frames[1:],
    duration=duration,
    loop=0,
    disposal=2,
    optimize=False,
)
`;
  const res = spawnSync(
    'python3',
    ['-c', py, JSON.stringify(framePaths), outGifPath, String(opts.scale), String(opts.durationMs), String(opts.transparent)],
    { cwd: REPO_ROOT, encoding: 'utf8' },
  );
  if (res.status !== 0) {
    throw new Error(`PIL GIF encode failed for ${outGifPath}:\n${res.stderr}\n${res.stdout}`);
  }
}

function frameToPixelRgba(frame: PixelFrame): FrameRgba {
  return { width: frame.width, height: frame.height, rgba: frame.rgba };
}

function run(): void {
  // 1. Author walk animations for all 4 characters + 6 full actions for ember-knight-48.
  for (const cfg of WALK_CONFIGS) {
    const dir = join(EXAMPLES_ROOT, cfg.id);
    const charPath = join(dir, 'character.json');
    const bodyPath = join(dir, 'parts/body.json');
    const btPath = join(dir, 'bt.json');

    const charJson = JSON.parse(readFileSync(charPath, 'utf8'));
    const bodyJson = JSON.parse(readFileSync(bodyPath, 'utf8'));
    const rep = bodyJson.representations['pxs-2d'];
    const baseRows: string[] = rep.grid;
    const symbols: Record<string, Pxs2DSymbolDef> = rep.symbols;
    const ppu: number = charJson.rig.extensions['pxs.rig2d'].defaultProjection.pixelsPerUnit;

    if (cfg.id === 'ember-knight-48') {
      const generated = generateEmberKnightActions(baseRows, symbols);
      rep.variants = generated.variants;
      charJson.clips = generated.clips;
      charJson.actions = generated.actions;
      const bt = {
        schema: 'pxs-gen/bt/1',
        id: 'ember-knight-48-tree',
        root: {
          id: 'root.sequence',
          type: 'sequence',
          children: [
            { id: 'action.idle', type: 'play_action', params: { action: 'idle' }, waitForCompletion: true },
            { id: 'action.walk', type: 'play_action', params: { action: 'walk' }, waitForCompletion: true },
            { id: 'action.attack', type: 'play_action', params: { action: 'attack' }, waitForCompletion: true },
            { id: 'action.slash', type: 'play_action', params: { action: 'slash' }, waitForCompletion: true },
            { id: 'action.dash', type: 'play_action', params: { action: 'dash' }, waitForCompletion: true },
            { id: 'action.roll', type: 'play_action', params: { action: 'roll' }, waitForCompletion: true },
          ],
        },
      };
      writeFileSync(btPath, canonicalStringify(bt));
    } else {
      const phases = walkPhasesForTier(cfg.tier);
      const variants: Record<string, { anchor: [number, number]; grid: string[] }> = {};
      const walkFrames = phases.map((phase, i) => {
        const poseId = `walk_${i}`;
        variants[poseId] = {
          anchor: [...rep.anchor] as [number, number],
          grid: synthesizeWalkFrame(baseRows, symbols, cfg, phase),
        };
        return {
          durationMs: 120,
          sockets: {
            body: { pose: poseId },
            emblem:
              phase.upperLeanX === 0 && phase.upperBobY === 0
                ? {}
                : { translate: [phase.upperLeanX / ppu, -phase.upperBobY / ppu, 0] },
          },
        };
      });
      rep.variants = variants;
      charJson.clips.walk = { id: 'walk', loop: false, frames: walkFrames };
      charJson.actions.walk = {
        id: 'walk',
        priority: 1,
        loop: false,
        clipId: 'walk',
        volumes: [
          {
            id: 'walk-hurtbox',
            kind: 'hurtbox',
            startMs: 0,
            endMs: 720,
            socket: 'body',
            shape: { type: 'box', center: [0, 0.45, 0], size: [0.5, 0.9, 0] },
          },
        ],
      };
      const bt = {
        schema: 'pxs-gen/bt/1',
        id: `${cfg.id}-tree`,
        root: {
          id: 'root.sequence',
          type: 'sequence',
          children: [
            { id: 'action.idle', type: 'play_action', params: { action: 'idle' }, waitForCompletion: true },
            { id: 'action.walk', type: 'play_action', params: { action: 'walk' }, waitForCompletion: true },
            { id: 'wait.rest', type: 'wait', params: { durationMs: 240 } },
          ],
        },
      };
      writeFileSync(btPath, canonicalStringify(bt));
    }

    writeFileSync(charPath, canonicalStringify(charJson));
    writeFileSync(bodyPath, canonicalStringify(bodyJson));
    rebuildExampleBundle(dir);
    updateLicenseManifest(dir, cfg.id);
  }

  // 2. Audit every updated bundle strictly and render GIFs + inspection contact sheets.
  mkdirSync(ASSETS_DIR, { recursive: true });
  const tempWork = mkdtempSync(join(tmpdir(), 'pxs-gif-frames-'));
  try {
    const walkSummarySheets: FrameRgba[] = [];
    const reports: Record<string, unknown> = {};

    for (const cfg of WALK_CONFIGS) {
      const dir = join(EXAMPLES_ROOT, cfg.id);
      const bundle = JSON.parse(readFileSync(join(dir, 'dist/character.source.json'), 'utf8'));
      const audit = auditBundleCraft(bundle);
      if (!audit.passed) {
        const failed = Object.entries(audit.actions).filter(([, a]) => !a.passed);
        throw new Error(`craft audit failed for ${cfg.id}: ${JSON.stringify(failed, null, 2)}`);
      }

      const compiled = compilePixelCharacter(bundle, { facing: 'e' });
      const walkFrames = compiled.frames.walk;
      const craftWalk = craftFramesFromBundle(bundle, { actions: ['walk'], facing: 'e' })[0].frames;
      for (let i = 0; i < craftWalk.length; i += 1) {
        const dd = measureDetailDensity(craftWalk[i], cfg.tier);
        if (!dd.meetsTierDetail) {
          throw new Error(`${cfg.id} walk frame ${i} failed meetsTierDetail: ${JSON.stringify(dd)}`);
        }
        for (const k of [2, 3, 4] as const) {
          if (detectNaiveUpscale(craftWalk[i], null, k)) {
            throw new Error(`${cfg.id} walk frame ${i} flagged as naive ${k}x upscale`);
          }
        }
      }

      const walkPngs: string[] = [];
      for (let i = 0; i < walkFrames.length; i += 1) {
        const p = join(tempWork, `${cfg.id}-walk-${i}.png`);
        writeFileSync(p, encodePng(walkFrames[i].width, walkFrames[i].height, walkFrames[i].rgba));
        walkPngs.push(p);
      }
      const outGif = join(ASSETS_DIR, `showcase-${cfg.id}-walk.gif`);
      encodeGifFromPngs(walkPngs, outGif, { scale: cfg.gifScale, durationMs: 120, transparent: true });
      reports[cfg.id] = {
        actions: Object.keys(compiled.frames),
        walkGif: `docs/assets/showcase-${cfg.id}-walk.gif`,
        gifBytes: readFileSync(outGif).byteLength,
        craftAuditPassed: audit.passed,
      };

      // Build debug contact strip for visual inspection (scaled to cell 144px)
      const scale = Math.max(1, Math.floor(144 / cfg.tier));
      const pad = 8;
      const tile = cfg.tier * scale + pad * 2;
      const strip = solidCanvas(tile * walkFrames.length, tile, [20, 22, 30, 255]);
      for (let i = 0; i < walkFrames.length; i += 1) {
        blitNearest(strip, frameToPixelRgba(walkFrames[i]), i * tile + pad, pad, scale);
      }
      walkSummarySheets.push(strip);
    }

    // Save combined 4-character walk inspection PNG to /tmp
    const maxW = Math.max(...walkSummarySheets.map((s) => s.width));
    const totalH = walkSummarySheets.reduce((acc, s) => acc + s.height + 6, 0);
    const walkInspect = solidCanvas(maxW, totalH, [12, 14, 20, 255]);
    let yOff = 0;
    for (const s of walkSummarySheets) {
      blitNearest(walkInspect, s, 0, yOff, 1);
      yOff += s.height + 6;
    }
    writeFileSync('/tmp/check-walk-sheets.png', encodePng(walkInspect.width, walkInspect.height, walkInspect.rgba));

    // 3. Build combined 48px 6-action GIF for ember-knight-48 + full sheet inspection PNG
    const knightBundle = JSON.parse(readFileSync(join(EXAMPLES_ROOT, 'ember-knight-48/dist/character.source.json'), 'utf8'));
    const knightCompiled = compilePixelCharacter(knightBundle, { facing: 'e' });
    const actionOrder = ['idle', 'walk', 'attack', 'slash', 'dash', 'roll'] as const;

    const scale = 3; // 48 * 3 = 144px
    const tileW = 160;
    const tileH = 184;
    const totalW = tileW * actionOrder.length;
    const bg: RGBA = [20, 22, 30, 255];
    const divider: RGBA = [64, 68, 84, 255];
    const labelColor: RGBA = [236, 236, 226, 255];

    const masterPngs: string[] = [];
    for (let tick = 0; tick < 12; tick += 1) {
      const canvas = solidCanvas(totalW, tileH, bg);
      for (let col = 0; col < actionOrder.length; col += 1) {
        const actId = actionOrder[col];
        const frames = knightCompiled.frames[actId];
        const frame = frames[tick % frames.length];
        const ox = col * tileW + Math.floor((tileW - 48 * scale) / 2);
        const oy = 8;
        blitNearest(canvas, frameToPixelRgba(frame), ox, oy, scale);
        drawLabel(canvas, actId, col * tileW + Math.floor(tileW / 2), 160, 2, labelColor);
        if (col > 0) {
          fillRect(canvas, col * tileW, 8, 1, tileH - 16, divider);
        }
      }
      const p = join(tempWork, `knight-actions-tick-${tick}.png`);
      writeFileSync(p, encodePng(canvas.width, canvas.height, canvas.rgba));
      masterPngs.push(p);
    }
    const actionsGifPath = join(ASSETS_DIR, 'showcase-ember-knight-48-actions.gif');
    encodeGifFromPngs(masterPngs, actionsGifPath, { scale: 1, durationMs: 110, transparent: false });

    // Inspection sheet: 6 rows (actions) x 6 cols (frames) of ember-knight-48 at 3x
    const sheet = solidCanvas(6 * 156, 6 * 156, bg);
    actionOrder.forEach((actId, row) => {
      const frames = knightCompiled.frames[actId];
      frames.forEach((f, col) => {
        blitNearest(sheet, frameToPixelRgba(f), col * 156 + 6, row * 156 + 6, 3);
      });
    });
    writeFileSync('/tmp/check-ember-actions-sheet.png', encodePng(sheet.width, sheet.height, sheet.rgba));
    cpSync(masterPngs[2], '/tmp/check-ember-actions-banner.png');

    process.stdout.write(
      `${JSON.stringify({
        ok: true,
        reports,
        actionsGif: {
          path: 'docs/assets/showcase-ember-knight-48-actions.gif',
          bytes: readFileSync(actionsGifPath).byteLength,
          dimensions: `${totalW}x${tileH}`,
        },
      })}\n`,
    );
  } finally {
    rmSync(tempWork, { recursive: true, force: true });
  }
}

run();
