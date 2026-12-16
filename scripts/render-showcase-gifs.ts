/**
 * Authors deterministic 6-frame breathing/cloth-sway idle animations across all
 * four showcase characters, rebuilds dist/character.source.json and updates
 * MIT LICENSE-MANIFEST.json hashes while preserving pack provenance metadata,
 * validates strict craft/detail/anti-upscale gates, and exports four crisp
 * nearest-neighbor transparent animated GIFs under docs/assets/.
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

const CANONICAL_ATTESTATION =
  'Every file in this pack was authored for the pxs-gen repository and is not derived from any third-party asset.';
const IDLE_FRAME_DURATION_MS = 170;

interface PixelBox {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

interface SoftZone extends PixelBox {
  /** Edge anchored to the body where secondary sway falls off to 0. */
  readonly attach: 'left' | 'right' | 'bottom';
  readonly dirX: -1 | 0 | 1;
  readonly dirY: -1 | 0 | 1;
  /** Optional material slot filter so nearby rigid props/weapons stay untouched. */
  readonly slots?: readonly string[];
}

interface IdleConfig {
  readonly id: string;
  readonly tier: CraftTier;
  readonly gifScale: number;
  readonly breathPx: number;
  readonly breathCutY: number;
  readonly swayScale: number;
  readonly softZones: readonly SoftZone[];
  readonly shimmerSlots: readonly string[];
  readonly shimmerBox?: PixelBox;
}

const IDLE_CONFIGS: readonly IdleConfig[] = [
  {
    id: 'ember-knight-48',
    tier: 48,
    gifScale: 4,
    breathPx: 1,
    breathCutY: 36,
    swayScale: 0.5,
    softZones: [
      { minX: 8, maxX: 21, minY: 2, maxY: 12, attach: 'bottom', dirX: 1, dirY: -1, slots: ['cape', 'leather'] },
      { minX: 5, maxX: 16, minY: 24, maxY: 35, attach: 'right', dirX: -1, dirY: 0, slots: ['cape'] },
    ],
    shimmerSlots: ['ember'],
  },
  {
    id: 'moss-ranger-72',
    tier: 72,
    gifScale: 3,
    breathPx: 1,
    breathCutY: 56,
    swayScale: 0.55,
    softZones: [
      { minX: 16, maxX: 25, minY: 28, maxY: 55, attach: 'right', dirX: -1, dirY: 1 },
    ],
    shimmerSlots: ['gem', 'trim'],
  },
  {
    id: 'astral-mage-128',
    tier: 128,
    gifScale: 2,
    breathPx: 1,
    breathCutY: 102,
    swayScale: 0.9,
    softZones: [
      { minX: 30, maxX: 42, minY: 58, maxY: 88, attach: 'right', dirX: -1, dirY: 1 },
      { minX: 88, maxX: 97, minY: 62, maxY: 100, attach: 'left', dirX: 1, dirY: 1 },
    ],
    shimmerSlots: ['arcane'],
  },
  {
    id: 'lantern-warden-256',
    tier: 256,
    gifScale: 1,
    breathPx: 2,
    breathCutY: 210,
    swayScale: 1.4,
    softZones: [
      { minX: 29, maxX: 103, minY: 17, maxY: 118, attach: 'right', dirX: -1, dirY: 1 },
      { minX: 29, maxX: 96, minY: 118, maxY: 158, attach: 'right', dirX: -1, dirY: 1 },
    ],
    shimmerSlots: ['metal'],
    shimmerBox: { minX: 175, maxX: 237, minY: 55, maxY: 135 },
  },
];

interface IdlePhase {
  readonly breath: 0 | 1;
  readonly sway: 0 | 1 | 2;
  readonly swayY: 0 | 1;
  readonly shimmer: -1 | 0 | 1;
}

const IDLE_PHASES: readonly IdlePhase[] = [
  { breath: 0, sway: 0, swayY: 0, shimmer: 0 },
  { breath: 0, sway: 1, swayY: 0, shimmer: 1 },
  { breath: 1, sway: 1, swayY: 1, shimmer: 1 },
  { breath: 1, sway: 2, swayY: 1, shimmer: 1 },
  { breath: 1, sway: 1, swayY: 0, shimmer: 0 },
  { breath: 0, sway: 0, swayY: 0, shimmer: -1 },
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

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function inBox(x: number, y: number, box: PixelBox): boolean {
  return x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY;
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
 * Fills isolated 1px interior gaps introduced by fractional soft-zone offsets
 * in the upper/swaying region without altering the planted lower silhouette.
 */
function bridgeUpperSeams(grid: CharGrid, maxY: number): void {
  const h = grid.length;
  const w = grid[0].length;
  const yLimit = Math.min(h - 2, maxY);
  for (let y = 1; y <= yLimit; y += 1) {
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

function softZoneOffset(
  x: number,
  y: number,
  symDef: Pxs2DSymbolDef | undefined,
  zones: readonly SoftZone[],
  sway: number,
  swayY: number,
  swayScale: number,
): { dx: number; dy: number } | null {
  for (const z of zones) {
    if (!inBox(x, y, z)) continue;
    if (z.slots && (!symDef || !symDef.slot || !z.slots.includes(symDef.slot))) continue;
    let factor = 0;
    if (z.attach === 'right') {
      factor = clamp((z.maxX - x) / Math.max(1, z.maxX - z.minX), 0, 1);
    } else if (z.attach === 'left') {
      factor = clamp((x - z.minX) / Math.max(1, z.maxX - z.minX), 0, 1);
    } else {
      factor = clamp((z.maxY - y) / Math.max(1, z.maxY - z.minY), 0, 1);
    }
    const weight = Math.pow(factor, 1.15);
    return {
      dx: Math.round(z.dirX * sway * swayScale * weight),
      dy: Math.round(z.dirY * swayY * swayScale * weight),
    };
  }
  return null;
}

function synthesizeIdleFrame(
  baseRows: readonly string[],
  symbols: Readonly<Record<string, Pxs2DSymbolDef>>,
  cfg: IdleConfig,
  phase: IdlePhase,
): string[] {
  if (phase.breath === 0 && phase.sway === 0 && phase.swayY === 0 && phase.shimmer === 0) {
    return [...baseRows];
  }

  const h = baseRows.length;
  const w = baseRows[0].length;
  const out = emptyGrid(w, h);
  const shimmerMap = buildShadeShiftMap(symbols, cfg.shimmerSlots);
  const breathDy = phase.breath * cfg.breathPx;

  const resolveSym = (x: number, y: number, rawSym: string): string => {
    if (phase.shimmer === 0) return rawSym;
    if (cfg.shimmerBox && !inBox(x, y, cfg.shimmerBox)) return rawSym;
    const mapped = shimmerMap.get(rawSym);
    if (!mapped) return rawSym;
    return phase.shimmer > 0 ? mapped.brighter : mapped.darker;
  };

  // Layer 1: Planted lower body (feet/boots) drawn untouched first so ground contact stays rock-solid.
  for (let y = cfg.breathCutY; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const rawSym = baseRows[y][x];
      if (rawSym === '.') continue;
      out[y][x] = resolveSym(x, y, rawSym);
    }
  }

  // Layer 2: Upper torso, head, held weapons, and soft flowing hair/cape with anchored falloff.
  for (let y = 0; y < cfg.breathCutY; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const rawSym = baseRows[y][x];
      if (rawSym === '.') continue;
      const sym = resolveSym(x, y, rawSym);
      const swayOffset = softZoneOffset(
        x,
        y,
        symbols[rawSym],
        cfg.softZones,
        phase.sway,
        phase.swayY,
        cfg.swayScale,
      );
      const dx = swayOffset?.dx ?? 0;
      const dy = breathDy + (swayOffset?.dy ?? 0);
      setCellSafe(out, x + dx, y + dy, sym, 1);
    }
  }

  bridgeUpperSeams(out, cfg.breathCutY + breathDy + 2);
  return normalizeGrid(gridToStrings(out), symbols);
}

interface ExistingManifestEntry {
  path: string;
  assetId?: string;
  source?: string;
  license?: string;
  sha256?: string;
  notes?: string;
}

interface ExistingManifest {
  schema?: string;
  packId?: string;
  license?: string;
  author?: string;
  provenance?: string;
  attestation?: string;
  generatedAt?: string;
  files?: ExistingManifestEntry[];
}

function updateLicenseManifest(dir: string, id: string): void {
  const manifestPath = join(dir, 'LICENSE-MANIFEST.json');
  const prev: ExistingManifest = existsSync(manifestPath)
    ? (JSON.parse(readFileSync(manifestPath, 'utf8')) as ExistingManifest)
    : {};

  const prevFilesByPath = new Map<string, ExistingManifestEntry>();
  for (const entry of prev.files ?? []) {
    prevFilesByPath.set(entry.path, entry);
  }

  const files = listFiles(dir)
    .filter((p) => p !== 'LICENSE-MANIFEST.json')
    .map((p) => {
      const existing = prevFilesByPath.get(p);
      const record: Record<string, string> = { path: p };
      if (existing?.assetId) record.assetId = existing.assetId;
      record.source = 'fresh';
      record.license = 'MIT';
      record.sha256 = sha256(readFileSync(join(dir, p)));
      if (existing?.notes) record.notes = existing.notes;
      return record;
    });

  const manifest: Record<string, unknown> = {
    schema: 'pxs-gen/license-manifest/1',
    packId: id,
    license: 'MIT',
    author: prev.author ?? 'pxs-gen contributors',
    provenance: 'fresh',
    attestation: prev.attestation ?? CANONICAL_ATTESTATION,
  };
  if (prev.generatedAt !== undefined) {
    manifest.generatedAt = prev.generatedAt;
  }
  manifest.files = files;

  writeFileSync(manifestPath, `${canonicalStringify(manifest)}\n`);
}

function rebuildExampleBundle(dir: string): void {
  const tempRoot = mkdtempSync(join(tmpdir(), 'pxs-idle-build-'));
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

function encodeGifFromPngs(
  framePaths: readonly string[],
  outGifPath: string,
  opts: { scale: number; durationMs: number },
): void {
  const py = `
import json, sys
from PIL import Image

paths = json.loads(sys.argv[1])
out_path = sys.argv[2]
scale = int(sys.argv[3])
duration = int(sys.argv[4])

frames = []
for p in paths:
    im = Image.open(p).convert("RGBA")
    if scale > 1:
        im = im.resize((im.width * scale, im.height * scale), Image.Resampling.NEAREST)
    alpha = im.getchannel("A")
    rgb = im.convert("RGB")
    # Reserve palette index 255 for transparent pixels with zero dithering.
    pal = rgb.quantize(colors=255, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    mask = alpha.point(lambda v: 255 if v < 128 else 0)
    pal.paste(255, mask=mask)
    pal.info["transparency"] = 255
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
    ['-c', py, JSON.stringify(framePaths), outGifPath, String(opts.scale), String(opts.durationMs)],
    { cwd: REPO_ROOT, encoding: 'utf8' },
  );
  if (res.status !== 0) {
    throw new Error(`PIL GIF encode failed for ${outGifPath}:\n${res.stderr}\n${res.stdout}`);
  }
}

function frameToPixelRgba(frame: PixelFrame): FrameRgba {
  return { width: frame.width, height: frame.height, rgba: frame.rgba };
}

function parseInspectSheetArg(argv: readonly string[]): string | null {
  const idx = argv.indexOf('--inspect-sheet');
  if (idx === -1) return null;
  const value = argv[idx + 1];
  if (!value || value.startsWith('--')) {
    throw new Error('--inspect-sheet requires an output PNG file path');
  }
  return resolve(value);
}

function run(): void {
  const inspectSheetPath = parseInspectSheetArg(process.argv.slice(2));

  // 1. Author clean 6-frame Idle animations across all 4 characters.
  for (const cfg of IDLE_CONFIGS) {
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

    const variants: Record<string, { anchor: [number, number]; grid: string[] }> = {};
    const idleFrames = IDLE_PHASES.map((phase, i) => {
      const poseId = `idle_${i}`;
      variants[poseId] = {
        anchor: [...rep.anchor] as [number, number],
        grid: synthesizeIdleFrame(baseRows, symbols, cfg, phase),
      };
      const breathDy = phase.breath * cfg.breathPx;
      return {
        durationMs: IDLE_FRAME_DURATION_MS,
        sockets: {
          body: { pose: poseId },
          emblem: breathDy === 0 ? {} : { translate: [0, -breathDy / ppu, 0] },
        },
      };
    });

    rep.variants = variants;
    charJson.clips = {
      idle: {
        id: 'idle',
        loop: false,
        frames: idleFrames,
      },
    };
    const totalDurationMs = IDLE_PHASES.length * IDLE_FRAME_DURATION_MS;
    charJson.actions = {
      idle: {
        id: 'idle',
        priority: 0,
        loop: false,
        clipId: 'idle',
        volumes: [
          {
            id: 'idle-hurtbox',
            kind: 'hurtbox',
            startMs: 0,
            endMs: totalDurationMs,
            socket: 'body',
            shape: { type: 'box', center: [0, 0.45, 0], size: [0.5, 0.9, 0] },
          },
        ],
      },
    };

    const bt = {
      schema: 'pxs-gen/bt/1',
      id: `${cfg.id}-tree`,
      root: {
        id: 'root.sequence',
        type: 'sequence',
        children: [
          { id: 'action.idle', type: 'play_action', params: { action: 'idle' }, waitForCompletion: true },
          { id: 'wait.rest', type: 'wait', params: { durationMs: 320 } },
        ],
      },
    };

    writeFileSync(btPath, canonicalStringify(bt));
    writeFileSync(charPath, canonicalStringify(charJson));
    writeFileSync(bodyPath, canonicalStringify(bodyJson));
    rebuildExampleBundle(dir);
    updateLicenseManifest(dir, cfg.id);
  }

  // 2. Audit every updated bundle strictly and export transparent Idle GIFs.
  mkdirSync(ASSETS_DIR, { recursive: true });
  const tempWork = mkdtempSync(join(tmpdir(), 'pxs-idle-gif-frames-'));
  try {
    const inspectStrips: FrameRgba[] = [];
    const reports: Record<string, unknown> = {};

    for (const cfg of IDLE_CONFIGS) {
      const dir = join(EXAMPLES_ROOT, cfg.id);
      const bundle = JSON.parse(readFileSync(join(dir, 'dist/character.source.json'), 'utf8'));
      const audit = auditBundleCraft(bundle);
      if (!audit.passed) {
        const failed = Object.entries(audit.actions).filter(([, a]) => !a.passed);
        throw new Error(`craft audit failed for ${cfg.id}: ${JSON.stringify(failed, null, 2)}`);
      }

      const compiled = compilePixelCharacter(bundle, { facing: 'e' });
      const idleFrames = compiled.frames.idle;
      const craftIdle = craftFramesFromBundle(bundle, { actions: ['idle'], facing: 'e' })[0].frames;
      for (let i = 0; i < craftIdle.length; i += 1) {
        const dd = measureDetailDensity(craftIdle[i], cfg.tier);
        if (!dd.meetsTierDetail) {
          throw new Error(`${cfg.id} idle frame ${i} failed meetsTierDetail: ${JSON.stringify(dd)}`);
        }
        for (const k of [2, 3, 4] as const) {
          if (detectNaiveUpscale(craftIdle[i], null, k)) {
            throw new Error(`${cfg.id} idle frame ${i} flagged as naive ${k}x upscale`);
          }
        }
      }

      const idlePngs: string[] = [];
      for (let i = 0; i < idleFrames.length; i += 1) {
        const p = join(tempWork, `${cfg.id}-idle-${i}.png`);
        writeFileSync(p, encodePng(idleFrames[i].width, idleFrames[i].height, idleFrames[i].rgba));
        idlePngs.push(p);
      }
      const outGif = join(ASSETS_DIR, `showcase-${cfg.id}-idle.gif`);
      encodeGifFromPngs(idlePngs, outGif, { scale: cfg.gifScale, durationMs: IDLE_FRAME_DURATION_MS });
      reports[cfg.id] = {
        actions: Object.keys(compiled.frames),
        idleGif: `docs/assets/showcase-${cfg.id}-idle.gif`,
        gifBytes: readFileSync(outGif).byteLength,
        craftAuditPassed: audit.passed,
      };

      if (inspectSheetPath) {
        const scale = Math.max(1, Math.floor(144 / cfg.tier));
        const pad = 8;
        const tile = cfg.tier * scale + pad * 2;
        const strip = solidCanvas(tile * idleFrames.length, tile, [20, 22, 30, 255]);
        for (let i = 0; i < idleFrames.length; i += 1) {
          blitNearest(strip, frameToPixelRgba(idleFrames[i]), i * tile + pad, pad, scale);
        }
        inspectStrips.push(strip);
      }
    }

    if (inspectSheetPath && inspectStrips.length > 0) {
      const maxW = Math.max(...inspectStrips.map((s) => s.width));
      const totalH = inspectStrips.reduce((acc, s) => acc + s.height + 6, 0);
      const inspectCanvas = solidCanvas(maxW, totalH, [12, 14, 20, 255]);
      let yOff = 0;
      for (const s of inspectStrips) {
        blitNearest(inspectCanvas, s, 0, yOff, 1);
        yOff += s.height + 6;
      }
      mkdirSync(dirname(inspectSheetPath), { recursive: true });
      writeFileSync(inspectSheetPath, encodePng(inspectCanvas.width, inspectCanvas.height, inspectCanvas.rgba));
    }

    process.stdout.write(`${JSON.stringify({ ok: true, reports })}\n`);
  } finally {
    rmSync(tempWork, { recursive: true, force: true });
  }
}

run();
