import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { compilePixelCharacter } from '@pxs-gen/pixel';
import type { CharacterBundle, DirectionId } from '@pxs-gen/protocol';
import { SCHEMA_VERSION } from '@pxs-gen/protocol';
import {
  CraftError,
  auditCraft,
  buildShadeLookup,
  importConceptPng,
  measureDetailDensity,
  type CraftFrame,
  type DetailDensityReport,
  type ImportConceptResult,
} from '@pxs-gen/craft';
import { decodePng } from '@pxs-gen/workspace';

import { applyLegacyFaceGuard } from './lib/legacy-face-48.ts';
import {
  composeContact,
  composeSheet,
  encodePng,
  parseCliArgs,
  sha256,
  writeCanonicalJson,
  type PocPalette,
  type RgbaImage,
} from './lib.ts';
import { CONCEPT_PALETTE, CONCEPT_SLOTS } from './concept/author-concept.ts';

const TIERS = [48, 72, 128, 256] as const;
const LABEL_RE = /^[a-z0-9][a-z0-9-]*$/;

export const CONCEPT_DIRECTIONS: readonly DirectionId[] = ['e', 'ne', 'n', 's', 'se', 'w', 'sw', 'nw'];

export interface CompiledConcept {
  readonly bundle: CharacterBundle;
  readonly styleId: string;
  readonly frames: Readonly<Record<DirectionId, Uint8ClampedArray>>;
  readonly lookup: ReadonlyMap<number, { material: string; shade: number } | null>;
}

function slotCenters(): Record<string, [number, number, number, number]> {
  return Object.fromEntries(
    CONCEPT_SLOTS.map((slot) => [slot, [...CONCEPT_PALETTE.slots[slot].baseColor] as [number, number, number, number]]),
  );
}

function parseFaceGuard(raw: string | undefined): 'none' | 'semantic' {
  if (raw === undefined || raw === 'none') return 'none';
  if (raw === 'semantic') return 'semantic';
  throw new Error('Usage: node scripts/aesthetic-poc/poc-b-concept-import.ts --concept <png> --research <dir> [--face-guard none|semantic] [--label <name>]');
}

export function compileConceptResult(result: ImportConceptResult, palette: PocPalette): CompiledConcept {
  const tier = result.width;
  const symbols = result.symbols;
  for (const symbol of Object.values(symbols)) {
    if (symbol.slot !== undefined && !palette.slots[symbol.slot]) {
      throw new CraftError('CRAFT_INPUT_INVALID', `palette has no slot "${symbol.slot}"`);
    }
  }
  const paletteSlots = Object.fromEntries(
    Object.entries(palette.slots).map(([slot, entry]) => [slot, { baseColor: entry.baseColor }]),
  );
  const shading = {
    ink: palette.ink ?? [18, 20, 30, 255],
    defaultOutlineStyle: 'sel_out_unified',
    slotRamps: Object.fromEntries(Object.entries(palette.slots).map(([slot, entry]) => [slot, entry.ramp])),
  };
  const socket = 'concept';
  const slot = 'concept';
  const partId = 'concept-part';
  const clipId = 'idle.all';
  const bundle: CharacterBundle = {
    schemaVersion: SCHEMA_VERSION,
    id: 'poc-b-import',
    rig: {
      id: 'poc-b-import.rig',
      referenceHeight: 1,
      facing: { mode: '8dir', canonicalDirection: 'e' },
      sockets: {
        root: { pivot: [0, 0, 0] },
        [socket]: { parent: 'root', pivot: [0, 0, 0] },
      },
      slots: {
        [slot]: { socket, group: 'body' },
      },
      extensions: {
        'pxs.rig2d': {
          defaultProjection: { cellWidth: tier, cellHeight: tier, groundY: 0, pixelsPerUnit: 1 },
          facingMirrors: { w: true, sw: true, nw: true },
          batches: [{ id: slot, slots: [slot] }],
        },
      },
    },
    palette: {
      id: palette.id,
      name: palette.name,
      slots: paletteSlots,
      extensions: { 'pxs.shading2d': shading },
    },
    parts: {
      [partId]: {
        id: partId,
        name: 'Concept Import',
        slot,
        representations: {
          'pxs-2d': {
            anchor: [Math.floor(tier / 2), 0],
            symbols,
            grid: result.grid,
          },
        },
      },
    },
    actions: {
      idle: {
        id: 'idle',
        name: 'Idle',
        priority: 0,
        loop: false,
        clipId,
        clipRules: CONCEPT_DIRECTIONS.map((direction) => ({ whenFacing: direction, clipId })),
      },
    },
    clips: {
      [clipId]: {
        id: clipId,
        loop: false,
        frames: [{ durationMs: 400, sockets: { [socket]: {} } }],
      },
    },
    equipment: { [slot]: partId },
  };
  const lookup = buildShadeLookup(bundle);
  const frames = {} as Record<DirectionId, Uint8ClampedArray>;
  let styleId = 'sel_out_unified';
  for (const direction of CONCEPT_DIRECTIONS) {
    const compiled = compilePixelCharacter(bundle, { facing: direction });
    styleId = compiled.styleId;
    frames[direction] = compiled.frames.idle[0].rgba;
  }
  return { bundle, styleId, frames, lookup };
}

export function craftFrameFromCompiled(
  bundle: CharacterBundle,
  width: number,
  height: number,
  rgba: Uint8Array | Uint8ClampedArray,
  lookup: ReadonlyMap<number, { material: string; shade: number } | null> = buildShadeLookup(bundle),
): CraftFrame {
  if (rgba.length !== width * height * 4) throw new CraftError('CRAFT_INPUT_INVALID', 'rgba length does not match frame dimensions');
  const total = width * height;
  const material = new Array<string | null>(total).fill(null);
  const shade = new Array<number | null>(total).fill(null);
  for (let index = 0; index < total; index += 1) {
    const offset = index * 4;
    if (rgba[offset + 3] === 0) continue;
    const key = ((rgba[offset] << 24) | (rgba[offset + 1] << 16) | (rgba[offset + 2] << 8) | rgba[offset + 3]) >>> 0;
    const entry = lookup.get(key);
    if (!entry) {
      throw new CraftError('CRAFT_LUT_MISS', 'compiled pixel colour has no material/shade lookup entry', { index });
    }
    material[index] = entry.material;
    shade[index] = entry.shade;
  }
  return { width, height, rgba, material, shade };
}

function main(): void {
  const args = parseCliArgs(process.argv.slice(2));
  const conceptPath = args.concept;
  const researchDir = args.research;
  if (!conceptPath || !researchDir) {
    throw new Error('Usage: node scripts/aesthetic-poc/poc-b-concept-import.ts --concept <png> --research <dir> [--face-guard none|semantic] [--label <name>]');
  }
  const faceGuard = parseFaceGuard(args['face-guard']);
  const label = args.label ?? 'poc-b';
  if (!LABEL_RE.test(label)) throw new Error(`invalid --label "${label}"`);

  const conceptBytes = new Uint8Array(readFileSync(conceptPath));
  const decoded = decodePng(conceptBytes, { maxDimension: 4096 });
  const image: RgbaImage = { width: decoded.width, height: decoded.height, rgba: decoded.rgba };
  const centers = slotCenters();
  const outputDir = join(researchDir, label);
  const metricsDir = join(researchDir, 'metrics');
  mkdirSync(outputDir, { recursive: true });
  mkdirSync(metricsDir, { recursive: true });
  const suffix = faceGuard === 'semantic' ? '-semantic' : '';
  const conceptHash = sha256(conceptBytes);
  const written: string[] = [];

  for (const tier of TIERS) {
    const importedBase = importConceptPng(image, {
      targetSize: tier,
      allowedSlots: CONCEPT_SLOTS,
      slotCenters: centers,
      colorMode: 'palette',
      smoothOrphanColorPixels: false,
    });
    const imported: ImportConceptResult = faceGuard === 'semantic' ? applyLegacyFaceGuard(importedBase) : importedBase;
    const compiled = compileConceptResult(imported, CONCEPT_PALETTE);
    if (compiled.styleId !== 'sel_out_unified') {
      throw new Error(`expected sel_out_unified compiler style, got ${compiled.styleId}`);
    }
    const craftFrames = CONCEPT_DIRECTIONS.map((direction) =>
      craftFrameFromCompiled(compiled.bundle, tier, tier, compiled.frames[direction], compiled.lookup),
    );
    const craft = auditCraft(craftFrames, { requireNonStaticFrameDelta: false });
    const detail: DetailDensityReport = measureDetailDensity(craftFrames[0], tier);
    if (!detail.meetsTierDetail) {
      throw new Error(`tier ${tier} ${faceGuard} fails TIER_DETAIL: ${JSON.stringify(detail)}`);
    }

    const cells: RgbaImage[] = CONCEPT_DIRECTIONS.map((direction) => ({
      width: tier,
      height: tier,
      rgba: compiled.frames[direction],
    }));
    const sheet = composeSheet([cells]);
    const contact = composeContact(sheet, tier, [`POC-B t${tier} / idle f0`]);

    const sheetPath = join(outputDir, `sheet-${tier}${suffix}.png`);
    const contactPath = join(outputDir, `contact-${tier}${suffix}.png`);
    writeFileSync(sheetPath, encodePng(sheet.width, sheet.height, sheet.rgba));
    writeFileSync(contactPath, encodePng(contact.width, contact.height, contact.rgba));
    const metricsPath = join(metricsDir, `${label}-${tier}${suffix}.json`);
    writeCanonicalJson(metricsPath, {
      schema: 'pxs-gen/poc-b-metrics/1',
      label,
      tier,
      faceGuard,
      conceptSha256: conceptHash,
      source: { width: image.width, height: image.height },
      cell: { width: tier, height: tier },
      columns: CONCEPT_DIRECTIONS,
      detailDirection: 'e',
      detailFrame: 'idle.0',
      craft,
      detail,
      import: imported.report,
    });
    written.push(sheetPath, contactPath, metricsPath);
  }

  for (const file of written) {
    console.log(`${sha256(new Uint8Array(readFileSync(file)))}  ${relative(researchDir, file)}`);
  }
}

const isMain = process.argv[1] !== undefined && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 2;
  }
}
