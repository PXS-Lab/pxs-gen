import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { auditCraft, craftFrameFromGrid, detectNaiveUpscale, importConceptPng, measureDetailDensity } from '@pxs-gen/craft';
import type { RGBA } from '@pxs-gen/protocol';
import { decodePng } from '@pxs-gen/workspace';

import { CONCEPT_DIRECTIONS, compileConceptResult } from './poc-b-concept-import.ts';
import {
  composeContact,
  composeSheet,
  encodePng,
  makePocPalette,
  parseCliArgs,
  sha256,
  writeCanonicalJson,
  type RgbaImage,
} from './lib.ts';

const TIERS = [48, 72, 128, 256] as const;

// Semantic material centres for the owner-supplied Gemini illustration (dark cloth, crimson
// scarf/cape, skin, silver hair, teal eyes/accents, steel halberd blade/buckles); the import tags nearest slot per pixel.
const GEMINI_SLOTS: readonly string[] = ['torso', 'cape', 'head', 'hair', 'eye', 'metal'];
const GEMINI_CENTERS: Readonly<Record<string, RGBA>> = {
  torso: [92, 88, 102, 255],
  cape: [160, 62, 46, 255],
  head: [210, 160, 120, 255],
  hair: [190, 190, 205, 255],
  eye: [55, 170, 175, 255],
  metal: [160, 160, 160, 255],
};
const GEMINI_PALETTE = makePocPalette('gemini-adaptive', 'Gemini Adaptive', Object.fromEntries(
  GEMINI_SLOTS.map((slot) => [slot, GEMINI_CENTERS[slot]]),
));

function main(): void {
  const args = parseCliArgs(process.argv.slice(2));
  const researchArg = args.research;
  if (!researchArg) {
    throw new Error('Usage: node scripts/aesthetic-poc/verify-gemini-import.ts --research <dir>');
  }
  const researchDir = resolve(researchArg);
  const conceptPath = join(researchDir, 'concept', 'concept-gemini-1024.png');
  const conceptBytes = new Uint8Array(readFileSync(conceptPath));
  const decoded = decodePng(conceptBytes, { maxDimension: 4096 });
  const image: RgbaImage = { width: decoded.width, height: decoded.height, rgba: decoded.rgba };
  const centers = GEMINI_CENTERS;
  const conceptHash = sha256(conceptBytes);
  const metricsDir = join(researchDir, 'metrics');
  const sheetDir = join(researchDir, 'poc-b-gemini-adaptive');
  mkdirSync(metricsDir, { recursive: true });
  mkdirSync(sheetDir, { recursive: true });

  let failed = false;
  for (const tier of TIERS) {
    const imported = importConceptPng(image, {
      targetSize: tier,
      allowedSlots: GEMINI_SLOTS,
      slotCenters: centers,
      colorMode: 'adaptive',
    });
    const lookup = new Map<number, { material: string; shade: number } | null>();
    for (const symbol of Object.values(imported.symbols)) {
      if (!symbol.rgba || symbol.slot === undefined) continue;
      const key = ((symbol.rgba[0] << 24) | (symbol.rgba[1] << 16) | (symbol.rgba[2] << 8) | symbol.rgba[3]) >>> 0;
      lookup.set(key, { material: symbol.slot, shade: symbol.shade ?? 2 });
    }
    const frame = craftFrameFromGrid(imported.grid, imported.symbols, lookup);
    const compiled = compileConceptResult(imported, GEMINI_PALETTE);
    const cells: RgbaImage[] = CONCEPT_DIRECTIONS.map((direction) => ({
      width: tier,
      height: tier,
      rgba: compiled.frames[direction],
    }));
    const sheet = composeSheet([cells]);
    const contact = composeContact(sheet, tier, [`POC-B t${tier} / idle f0`]);
    const sheetPath = join(sheetDir, `sheet-${tier}.png`);
    const contactPath = join(sheetDir, `contact-${tier}.png`);
    writeFileSync(sheetPath, encodePng(sheet.width, sheet.height, sheet.rgba));
    writeFileSync(contactPath, encodePng(contact.width, contact.height, contact.rgba));
    const auditCraftResult = auditCraft([frame]);
    const detail = measureDetailDensity(frame, tier);
    const naiveUpscale = {
      2: detectNaiveUpscale(frame, null, 2),
      3: detectNaiveUpscale(frame, null, 3),
      4: detectNaiveUpscale(frame, null, 4),
    };
    const passed = auditCraftResult.passed
      && detail.meetsTierDetail
      && imported.report.colorMode === 'adaptive'
      && !naiveUpscale[2]
      && !naiveUpscale[3]
      && !naiveUpscale[4];
    if (!passed) failed = true;
    const metricsPath = join(metricsDir, `poc-b-gemini-adaptive-${tier}.json`);
    writeCanonicalJson(metricsPath, {
      schema: 'pxs-gen/poc-b-gemini-adaptive-metrics/1',
      tier,
      colorMode: 'adaptive',
      conceptSha256: conceptHash,
      source: { width: image.width, height: image.height },
      cell: { width: tier, height: tier },
      auditCraft: auditCraftResult,
      detail,
      import: imported.report,
      naiveUpscale,
      sheet: `poc-b-gemini-adaptive/sheet-${tier}.png`,
      contact: `poc-b-gemini-adaptive/contact-${tier}.png`,
      passed,
    });
    const craft = auditCraftResult.worst;
    console.log(
      `tier ${tier} passed=${passed} auditCraft=${auditCraftResult.passed} meetsTierDetail=${detail.meetsTierDetail} `
      + `orphan=${craft.orphanColorPct} lCorner=${craft.lCornerDoubles} outer=${craft.outer2pxPct} `
      + `flatBlob=${craft.flatBlobPct} minShades=${craft.minShadesPerPrimary} metrics=${metricsPath}`,
    );
    if (!auditCraftResult.passed) {
      console.error(`tier ${tier} craft failures: ${auditCraftResult.failures.map((failure) => failure.message).join('; ')}`);
    }
    if (!detail.meetsTierDetail) console.error(`tier ${tier} detail: ${JSON.stringify(detail)}`);
  }
  if (failed) process.exitCode = 1;
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.stack ?? error.message : String(error));
  process.exitCode = 2;
}
