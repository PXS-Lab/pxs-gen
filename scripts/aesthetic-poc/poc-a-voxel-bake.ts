import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

import { auditCraft, buildShadeLookup, measureDetailDensity, type CraftTier } from '@pxs-gen/craft';

import {
  DIRECTION_ORDER,
  POC_FRAME_ROWS,
  TIER_PROJECTION,
  bakePocRig,
  craftFrameForCompiled,
  validateBakeRigSpec,
  type BakeRigSpec,
  type PocBakeResult,
  type TuningId,
} from './lib/voxel-bake.ts';
import {
  composeContact,
  composeSheet,
  encodePng,
  parseCliArgs,
  sha256,
  writeCanonicalJson,
  type RgbaImage,
} from './lib.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURE = join(HERE, 'fixtures/rig-vanguard.json');
const TIERS: readonly CraftTier[] = [48, 72, 128, 256];

function bakeAllTiers(spec: BakeRigSpec, tuning: TuningId): Map<CraftTier, PocBakeResult> {
  const results = new Map<CraftTier, PocBakeResult>();
  for (const tier of TIERS) results.set(tier, bakePocRig({ ...spec, tier }, { tuning }));
  return results;
}

function parseTuning(raw: string | undefined): TuningId {
  if (raw === '0' || raw === '1' || raw === '2') return Number(raw) as TuningId;
  throw new Error('Usage: node scripts/aesthetic-poc/poc-a-voxel-bake.ts --research <dir> --tuning <0|1|2>');
}

function main(): void {
  const args = parseCliArgs(process.argv.slice(2));
  const researchArg = args.research;
  if (!researchArg) throw new Error('Usage: node scripts/aesthetic-poc/poc-a-voxel-bake.ts --research <dir> --tuning <0|1|2>');
  const tuning = parseTuning(args.tuning);
  const researchDir = resolve(researchArg);
  const spec = validateBakeRigSpec(JSON.parse(readFileSync(FIXTURE, 'utf8')) as unknown);

  const runsMs: number[] = [];
  let results: Map<CraftTier, PocBakeResult> | undefined;
  for (let run = 0; run < 3; run += 1) {
    const started = performance.now();
    results = bakeAllTiers(spec, tuning);
    runsMs.push(performance.now() - started);
  }
  if (!results) throw new Error('bake produced no results');
  const bakeMs = Math.min(...runsMs);

  const written: string[] = [];
  for (const tier of TIERS) {
    const result = results.get(tier);
    if (!result) throw new Error(`missing bake result for tier ${tier}`);
    const cellRows: RgbaImage[][] = POC_FRAME_ROWS.map((row) =>
      DIRECTION_ORDER.map((direction) => {
        const frames = result.frames[direction][row.actionId];
        const rgba = frames[row.frameIndex];
        if (!rgba) throw new Error(`missing frame ${row.actionId}.${row.frameIndex} for ${direction}`);
        const width = TIER_PROJECTION[tier].cellWidth;
        const height = TIER_PROJECTION[tier].cellHeight;
        return { width, height, rgba };
      }),
    );
    const sheet = composeSheet(cellRows);
    const labels = POC_FRAME_ROWS.map((row) => `POC-A t${tier} / ${row.label}`);
    const contact = composeContact(sheet, tier, labels);

    const pocDir = join(researchDir, 'poc-a');
    mkdirSync(pocDir, { recursive: true });
    const sheetPath = join(pocDir, `sheet-${tier}.png`);
    const contactPath = join(pocDir, `contact-${tier}.png`);
    writeFileSync(sheetPath, encodePng(sheet.width, sheet.height, sheet.rgba));
    writeFileSync(contactPath, encodePng(contact.width, contact.height, contact.rgba));
    written.push(sheetPath, contactPath);

    const lookup = buildShadeLookup(result.bundle);
    const craftFrames = [];
    for (const direction of DIRECTION_ORDER) {
      for (const row of POC_FRAME_ROWS) {
        craftFrames.push(
          craftFrameForCompiled(
            result.bundle,
            TIER_PROJECTION[tier].cellWidth,
            TIER_PROJECTION[tier].cellHeight,
            result.frames[direction][row.actionId][row.frameIndex],
            lookup,
          ),
        );
      }
    }
    const craft = auditCraft(craftFrames);
    const detailFrame = craftFrameForCompiled(
      result.bundle,
      TIER_PROJECTION[tier].cellWidth,
      TIER_PROJECTION[tier].cellHeight,
      result.frames.n.idle[0],
      lookup,
    );
    const detail = measureDetailDensity(detailFrame, tier, { headBounds: result.headBounds.n });

    const metricsPath = join(researchDir, 'metrics', `poc-a-${tier}.json`);
    writeCanonicalJson(metricsPath, {
      schema: 'pxs-gen/poc-a-metrics/1',
      rigId: spec.id,
      tier,
      tuning,
      cell: { width: TIER_PROJECTION[tier].cellWidth, height: TIER_PROJECTION[tier].cellHeight },
      detailDirection: 'n',
      detailFrame: 'idle.0',
      columns: DIRECTION_ORDER,
      rows: POC_FRAME_ROWS.map((row) => ({ actionId: row.actionId, frameIndex: row.frameIndex, label: row.label })),
      craft,
      detail,
    });
    written.push(metricsPath);
  }

  const timingPath = join(researchDir, 'metrics', 'bake-timing.json');
  writeCanonicalJson(timingPath, {
    schema: 'pxs-gen/bake-timing/1',
    rigId: spec.id,
    tuning,
    runsMs,
    bakeMs,
  });
  written.push(timingPath);

  for (const file of written) {
    console.log(`${sha256(new Uint8Array(readFileSync(file)))}  ${relative(researchDir, file)}`);
  }
  console.log(`bakeMs=${bakeMs.toFixed(2)} runsMs=${runsMs.map((value) => value.toFixed(2)).join(',')}`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
}
