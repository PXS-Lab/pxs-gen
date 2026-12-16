import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { bakeCharacter, validateBakeSpec, type BakeActionId, type BakeRigSpec } from '@pxs-gen/bakery';
import { auditCraft, craftFrameFromGrid, detectNaiveUpscale, importConceptPng, measureDetailDensity } from '@pxs-gen/craft';
import { compilePixelCharacter } from '@pxs-gen/pixel';
import type { RGBA } from '@pxs-gen/protocol';
import { decodePng, encodePng } from '@pxs-gen/workspace';

import { composeContact, composeSheet, makePocPalette, parseCliArgs } from './aesthetic-poc/lib.ts';
import { compileConceptResult } from './aesthetic-poc/poc-b-concept-import.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLI_BIN = join(REPO_ROOT, 'packages/cli/src/bin.ts');
const EXAMPLES_ROOT = join(REPO_ROOT, 'examples/slice-f/characters');
const TIERS = [48, 72, 128, 256] as const;

type Tier = (typeof TIERS)[number];

interface RgbaImage {
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8Array | Uint8ClampedArray;
}

const EXAMPLES: ReadonlyArray<{ id: string; tier: Tier }> = [
  { id: 'ember-knight-48', tier: 48 },
  { id: 'moss-ranger-72', tier: 72 },
  { id: 'ember-knight-128', tier: 128 },
  { id: 'lantern-warden-256', tier: 256 },
];

const PORTRAIT_SCALES: Readonly<Record<string, number>> = {
  'ember-knight-48': 10,
  'ember-knight-128': 4,
  'moss-ranger-72': 7,
  'lantern-warden-256': 2,
};

const SHEET_CELL = 256;
const SHEET_LABEL_HEIGHT = 36;
const BACKGROUND: RGBA = [20, 22, 30, 255];
const LABEL_BACKGROUND: RGBA = [24, 26, 34, 255];
const LABEL_FOREGROUND: RGBA = [236, 236, 226, 255];
const PANEL_SEPARATOR: RGBA = [64, 68, 84, 255];

// Semantic material centres for the owner-supplied Gemini illustration, same as verify-gemini-import.
const GEMINI_SLOTS: readonly string[] = ['torso', 'cape', 'head', 'hair', 'eye', 'metal'];
const GEMINI_CENTERS: Readonly<Record<string, RGBA>> = {
  torso: [92, 88, 102, 255],
  cape: [160, 62, 46, 255],
  head: [210, 160, 120, 255],
  hair: [190, 190, 205, 255],
  eye: [55, 170, 175, 255],
  metal: [160, 160, 160, 255],
};

const LABEL_FONT: Readonly<Record<string, readonly string[]>> = {
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
};

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function pngDimension(path: string): { width: number; height: number } {
  const bytes = readFileSync(path);
  if (bytes.toString('ascii', 1, 4) !== 'PNG') throw new Error(`${path} is not a PNG`);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function newCanvas(width: number, height: number, color: RGBA): RgbaImage {
  const rgba = new Uint8Array(width * height * 4);
  for (let offset = 0; offset < rgba.length; offset += 4) rgba.set(color, offset);
  return { width, height, rgba };
}

function fillRect(canvas: RgbaImage, x0: number, y0: number, width: number, height: number, color: RGBA): void {
  for (let y = Math.max(0, y0); y < Math.min(canvas.height, y0 + height); y += 1) {
    for (let x = Math.max(0, x0); x < Math.min(canvas.width, x0 + width); x += 1) {
      canvas.rgba.set(color, (y * canvas.width + x) * 4);
    }
  }
}

function blitNearest(target: RgbaImage, source: RgbaImage, offsetX: number, offsetY: number, scale: number): void {
  for (let y = 0; y < source.height; y += 1) {
    for (let x = 0; x < source.width; x += 1) {
      const sourceOffset = (y * source.width + x) * 4;
      const alpha = source.rgba[sourceOffset + 3];
      if (alpha === 0) continue;
      for (let oy = 0; oy < scale; oy += 1) {
        for (let ox = 0; ox < scale; ox += 1) {
          const targetX = offsetX + x * scale + ox;
          const targetY = offsetY + y * scale + oy;
          if (targetX < 0 || targetY < 0 || targetX >= target.width || targetY >= target.height) continue;
          const targetOffset = (targetY * target.width + targetX) * 4;
          if (alpha === 255) {
            target.rgba[targetOffset] = source.rgba[sourceOffset];
            target.rgba[targetOffset + 1] = source.rgba[sourceOffset + 1];
            target.rgba[targetOffset + 2] = source.rgba[sourceOffset + 2];
            target.rgba[targetOffset + 3] = 255;
            continue;
          }
          const inverse = 255 - alpha;
          for (let channel = 0; channel < 3; channel += 1) {
            target.rgba[targetOffset + channel] = Math.round(
              (source.rgba[sourceOffset + channel] * alpha + target.rgba[targetOffset + channel] * inverse) / 255,
            );
          }
          target.rgba[targetOffset + 3] = Math.max(alpha, target.rgba[targetOffset + 3]);
        }
      }
    }
  }
}

function drawCenteredLabel(canvas: RgbaImage, text: string, panelX: number, panelWidth: number, stripY: number, stripHeight: number, scale: number): void {
  fillRect(canvas, panelX, stripY, panelWidth, stripHeight, LABEL_BACKGROUND);
  const glyphWidth = 5 * scale;
  const glyphHeight = 7 * scale;
  const gap = 2 * scale;
  const textWidth = text.length * glyphWidth + (text.length - 1) * gap;
  let cursorX = panelX + Math.floor((panelWidth - textWidth) / 2);
  const textY = stripY + Math.floor((stripHeight - glyphHeight) / 2);
  for (const character of text) {
    const glyph = LABEL_FONT[character];
    if (!glyph) throw new Error(`showcase label font has no glyph for "${character}"`);
    for (let row = 0; row < 7; row += 1) {
      for (let column = 0; column < 5; column += 1) {
        if (glyph[row][column] !== '#') continue;
        fillRect(canvas, cursorX + column * scale, textY + row * scale, scale, scale, LABEL_FOREGROUND);
      }
    }
    cursorX += glyphWidth + gap;
  }
}

function resolveConceptPath(name: string): string {
  const candidates = [
    process.env.PXS_CONCEPT_DIR ? join(process.env.PXS_CONCEPT_DIR, name) : undefined,
    join(REPO_ROOT, '.mstar/projects/_default/research/aesthetic-poc/concept', name),
    join(REPO_ROOT, '..', '..', 'pxs-gen', '.mstar/projects/_default/research/aesthetic-poc/concept', name),
    join(REPO_ROOT, '..', 'pxs-gen', '.mstar/projects/_default/research/aesthetic-poc/concept', name),
  ].filter((entry): entry is string => entry !== undefined);
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) throw new Error(`concept source "${name}" was not found; set PXS_CONCEPT_DIR`);
  return found;
}

function renderPreviews(scaleFor: (tier: Tier) => number): Map<string, RgbaImage> {
  const tempRoot = mkdtempSync(join(tmpdir(), 'pxs-slice-f-showcase-'));
  const previews = new Map<string, RgbaImage>();
  try {
    for (const example of EXAMPLES) {
      const workspace = join(tempRoot, example.id);
      cpSync(join(EXAMPLES_ROOT, example.id), workspace, {
        recursive: true,
        filter: (source) => !source.split(sep).includes('.pxs-gen'),
      });
      const out = join(tempRoot, `${example.id}.png`);
      const scale = scaleFor(example.tier);
      const child = spawnSync(process.execPath, [
        CLI_BIN, 'render-preview', '--mode', 'single', '--action', 'idle', '--facing', 'e',
        '--scale', String(scale), '--workspace', workspace, '--out', out,
      ], { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
      if (child.status !== 0) {
        throw new Error(`render-preview failed for ${example.id} (status ${String(child.status)}): ${child.stderr || child.stdout}`);
      }
      const decoded = decodePng(new Uint8Array(readFileSync(out)), { maxDimension: 4096 });
      previews.set(example.id, { width: decoded.width, height: decoded.height, rgba: decoded.rgba });
    }
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
  return previews;
}

function composeShowcaseSheet(previews: ReadonlyMap<string, RgbaImage>): RgbaImage {
  const width = SHEET_CELL * EXAMPLES.length;
  const canvas = newCanvas(width, 512, BACKGROUND);
  for (let index = 1; index < EXAMPLES.length; index += 1) {
    fillRect(canvas, index * SHEET_CELL - 1, 0, 1, 512, PANEL_SEPARATOR);
  }
  for (const [index, example] of EXAMPLES.entries()) {
    const preview = previews.get(example.id);
    if (!preview) throw new Error(`missing preview for ${example.id}`);
    const scale = Math.floor(SHEET_CELL / example.tier);
    const blockWidth = example.tier * scale;
    const blockHeight = example.tier * scale;
    const offsetX = index * SHEET_CELL + Math.floor((SHEET_CELL - blockWidth) / 2);
    const offsetY = Math.floor((512 - SHEET_LABEL_HEIGHT - blockHeight) / 2);
    blitNearest(canvas, preview, offsetX, offsetY, 1);
    drawCenteredLabel(canvas, String(example.tier), index * SHEET_CELL, SHEET_CELL, 512 - SHEET_LABEL_HEIGHT, SHEET_LABEL_HEIGHT, 3);
  }
  return canvas;
}

function renderConceptImportTiers(): { canvas: RgbaImage; evidence: Array<Record<string, unknown>> } {
  const conceptPath = resolveConceptPath('concept-gemini-1024.png');
  const conceptBytes = new Uint8Array(readFileSync(conceptPath));
  const decoded = decodePng(conceptBytes, { maxDimension: 4096 });
  if (decoded.width !== 1024 || decoded.height !== 1024) throw new Error('concept-gemini-1024.png must be 1024x1024');
  const image: RgbaImage = { width: decoded.width, height: decoded.height, rgba: decoded.rgba };
  const palette = makePocPalette('gemini-adaptive', 'Gemini Adaptive', GEMINI_CENTERS);
  const width = SHEET_CELL * TIERS.length;
  const height = SHEET_CELL + 32;
  const canvas = newCanvas(width, height, BACKGROUND);
  const evidence: Array<Record<string, unknown>> = [];
  for (const [index, tier] of TIERS.entries()) {
    const imported = importConceptPng(image, {
      targetSize: tier,
      allowedSlots: GEMINI_SLOTS,
      slotCenters: GEMINI_CENTERS,
      colorMode: 'adaptive',
    });
    if (imported.report.colorMode !== 'adaptive') throw new Error(`tier ${tier}: concept import was not adaptive`);
    const lookup = new Map<number, { material: string; shade: number } | null>();
    for (const symbol of Object.values(imported.symbols)) {
      if (!symbol.rgba || symbol.slot === undefined) continue;
      const key = ((symbol.rgba[0] << 24) | (symbol.rgba[1] << 16) | (symbol.rgba[2] << 8) | symbol.rgba[3]) >>> 0;
      lookup.set(key, { material: symbol.slot, shade: symbol.shade ?? 2 });
    }
    const craftFrame = craftFrameFromGrid(imported.grid, imported.symbols, lookup);
    const audit = auditCraft([craftFrame]);
    const detail = measureDetailDensity(craftFrame, tier);
    const naive = {
      2: detectNaiveUpscale(craftFrame, null, 2),
      3: detectNaiveUpscale(craftFrame, null, 3),
      4: detectNaiveUpscale(craftFrame, null, 4),
    };
    if (!audit.passed) throw new Error(`tier ${tier}: auditCraft failed ${JSON.stringify(audit.failures)}`);
    if (!detail.meetsTierDetail) throw new Error(`tier ${tier}: meetsTierDetail false ${JSON.stringify(detail)}`);
    if (naive[2] || naive[3] || naive[4]) throw new Error(`tier ${tier}: naive upscale detected ${JSON.stringify(naive)}`);
    const compiled = compileConceptResult(imported, palette);
    const frame = compiled.frames.e;
    const scale = Math.floor(SHEET_CELL / tier);
    const blockWidth = tier * scale;
    const offsetX = index * SHEET_CELL + Math.floor((SHEET_CELL - blockWidth) / 2);
    const offsetY = Math.floor((SHEET_CELL - tier * scale) / 2);
    blitNearest(canvas, { width: tier, height: tier, rgba: frame }, offsetX, offsetY, scale);
    drawCenteredLabel(canvas, String(tier), index * SHEET_CELL, SHEET_CELL, SHEET_CELL, 32, 3);
    evidence.push({
      tier,
      colorMode: imported.report.colorMode,
      auditCraftPassed: audit.passed,
      meetsTierDetail: detail.meetsTierDetail,
      naiveUpscale: naive,
      worst: audit.worst,
    });
  }
  return { canvas, evidence };
}

function renderBakerySheet(outPath: string): { width: number; height: number; speckleMax: number; timingMs: number } {
  const specPath = join(EXAMPLES_ROOT, 'ember-knight-128/rig.spec.json');
  const raw = JSON.parse(readFileSync(specPath, 'utf8')) as BakeRigSpec;
  const spec = validateBakeSpec({ ...raw, tier: 128, facing: '8dir', actions: ['idle', 'attack', 'slash'] });
  const baked = bakeCharacter(spec);
  if (!baked.craft.passed) throw new Error(`bakery craft gate failed: ${JSON.stringify(baked.craft)}`);
  if (!(baked.timingMs < 5000)) throw new Error(`bakery took ${baked.timingMs.toFixed(1)} ms (>= 5000 ms)`);
  const speckleMax = Math.max(...baked.cel.map((cel) => cel.specklePct));
  if (baked.cel.length === 0 || baked.cel.some((cel) => cel.specklePct > 1)) throw new Error(`bakery speckle ${speckleMax} > 1`);
  const directions = ['e', 'ne', 'n', 's', 'se', 'w', 'sw', 'nw'] as const;
  const rows: Array<{ action: BakeActionId; frameIndex: number; label: string }> = [
    { action: 'idle', frameIndex: 0, label: 'idle 0' },
    { action: 'attack', frameIndex: 1, label: 'attack 1' },
    { action: 'attack', frameIndex: 2, label: 'attack 2' },
    { action: 'attack', frameIndex: 3, label: 'attack 3' },
    { action: 'slash', frameIndex: 1, label: 'l1' },
    { action: 'slash', frameIndex: 2, label: 'l2' },
    { action: 'slash', frameIndex: 3, label: 'l3' },
  ];
  const cells: RgbaImage[][] = rows.map((row) =>
    directions.map((direction) => {
      const compiled = compilePixelCharacter(baked.bundle, { facing: direction });
      const frame = compiled.frames[row.action][row.frameIndex];
      if (!frame) throw new Error(`missing bakery frame ${row.action}.${row.frameIndex}@${direction}`);
      return { width: frame.width, height: frame.height, rgba: frame.rgba };
    }),
  );
  const sheet = composeSheet(cells);
  const contact = composeContact(sheet, 128, rows.map((row) => `t128 / ${row.label}`));
  writeFileSync(outPath, encodePng(contact.width, contact.height, contact.rgba));
  return { width: contact.width, height: contact.height, speckleMax, timingMs: baked.timingMs };
}

function main(): void {
  const args = parseCliArgs(process.argv.slice(2));
  const outDir = resolve(args.out ?? join(REPO_ROOT, 'docs/assets'));
  mkdirSync(outDir, { recursive: true });

  // Render each portrait at its own integer nearest-neighbour scale (~512 px).
  const tempRoot = mkdtempSync(join(tmpdir(), 'pxs-slice-f-portraits-'));
  try {
    for (const example of EXAMPLES) {
      const workspace = join(tempRoot, example.id);
      cpSync(join(EXAMPLES_ROOT, example.id), workspace, {
        recursive: true,
        filter: (source) => !source.split(sep).includes('.pxs-gen'),
      });
      const out = join(tempRoot, `${example.id}.png`);
      const scale = PORTRAIT_SCALES[example.id];
      if (!scale) throw new Error(`missing portrait scale for ${example.id}`);
      const child = spawnSync(process.execPath, [
        CLI_BIN, 'render-preview', '--mode', 'single', '--action', 'idle', '--facing', 'e',
        '--scale', String(scale), '--workspace', workspace, '--out', out,
      ], { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
      if (child.status !== 0) {
        throw new Error(`render-preview failed for ${example.id} (status ${String(child.status)}): ${child.stderr || child.stdout}`);
      }
      const bytes = readFileSync(out);
      decodePng(new Uint8Array(bytes), { maxDimension: 4096 });
      writeFileSync(join(outDir, `slice-f-${example.id}.png`), bytes);
    }
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }

  const sheetPreviews = renderPreviews((tier) => Math.floor(SHEET_CELL / tier));
  const showcase = composeShowcaseSheet(sheetPreviews);
  writeFileSync(join(outDir, 'slice-f-showcase-sheet.png'), encodePng(showcase.width, showcase.height, showcase.rgba));

  const tiers = renderConceptImportTiers();
  writeFileSync(join(outDir, 'slice-f-concept-import-tiers.png'), encodePng(tiers.canvas.width, tiers.canvas.height, tiers.canvas.rgba));

  const bakery = renderBakerySheet(join(outDir, 'slice-f-bakery-under-drawing.png'));

  const written = [
    ...EXAMPLES.map((example) => `slice-f-${example.id}.png`),
    'slice-f-showcase-sheet.png',
    'slice-f-concept-import-tiers.png',
    'slice-f-bakery-under-drawing.png',
  ].map((name) => {
    const path = join(outDir, name);
    return { name, ...pngDimension(path), sha256: sha256(new Uint8Array(readFileSync(path))) };
  });
  process.stdout.write(`${JSON.stringify({
    outDir,
    written,
    showcaseSheet: { width: showcase.width, height: showcase.height },
    conceptTiers: tiers.evidence,
    bakery: { width: bakery.width, height: bakery.height, speckleMax: bakery.speckleMax, timingMs: bakery.timingMs },
  }, null, 2)}\n`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.stack ?? error.message : String(error));
  process.exitCode = 2;
}
