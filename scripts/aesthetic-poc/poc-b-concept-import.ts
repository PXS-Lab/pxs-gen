import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

import { auditCraft, measureDetailDensity, type DetailDensityReport } from '@pxs-gen/craft';
import { decodePng } from '@pxs-gen/workspace';

import {
  CONCEPT_DIRECTIONS,
  compileConceptResult,
  craftFrameFromCompiled,
  importConceptPng,
  type ImportConceptResult,
} from './lib/concept-import.ts';
import {
  composeContact,
  composeSheet,
  encodePng,
  parseCliArgs,
  sha256,
  writeCanonicalJson,
  type RgbaImage,
} from './lib.ts';
import { CONCEPT_PALETTE, CONCEPT_SLOTS } from './concept/author-concept.ts';

const TIERS = [48, 72, 128, 256] as const;
const LABEL_RE = /^[a-z0-9][a-z0-9-]*$/;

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
    const imported: ImportConceptResult = importConceptPng(image, {
      targetSize: tier,
      allowedSlots: CONCEPT_SLOTS,
      slotCenters: centers,
      faceGuard,
    });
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

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
}
