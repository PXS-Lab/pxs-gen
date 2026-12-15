import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

import { TIER_DETAIL, auditCraft, craftFrameFromRgba, detectNaiveUpscale, measureDetailDensity } from '@pxs-gen/craft';
import { decodePng } from '@pxs-gen/workspace';

import { CONCEPT_PALETTE, CONCEPT_SLOTS } from './concept/author-concept.ts';
import { importConceptPng } from '@pxs-gen/craft';
import { applyLegacyFaceGuard } from './lib/legacy-face-48.ts';
import { CONCEPT_DIRECTIONS, compileConceptResult, craftFrameFromCompiled } from './poc-b-concept-import.ts';
import { composeContact, composeSheet, encodePng, parseCliArgs, sha256, writeCanonicalJson, type RgbaImage } from './lib.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, '../..');
const TIERS = [48, 72, 128, 256] as const;
type Tier = (typeof TIERS)[number];
type FaceGuard = 'none' | 'semantic';
type ConceptKind = 'authored' | 'gemini';

interface CraftWorst {
  outer2pxPct: number;
  lCornerDoubles: number;
  orphanColorPct: number;
  flatBlobPct: number;
  minShadesPerPrimary: number;
}

interface CraftLike {
  passed: boolean;
  worst: CraftWorst;
  failures: { code: string; metric: string; value: number | boolean; threshold: number | boolean }[];
}

interface TierMetrics {
  craft: CraftLike;
  detail: { tier: number; meetsTierDetail: boolean; uniformBlockRatioVs48: number } & Record<string, unknown>;
  rejected?: boolean;
  rejectionReasons?: string[];
}

interface TierCraftSummary {
  passed: boolean;
  rejected: boolean;
  rejectionReasons: string[];
  worst: CraftWorst;
  failures: string[];
}

const BLIND_SEED = 20261216;

function roundMs(value: number): number {
  return Math.round(value * 100) / 100;
}

function runNode(script: string, args: readonly string[]): number {
  const started = performance.now();
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  if (result.status !== 0) {
    throw new Error(`${script} failed (status ${String(result.status)}): ${result.stderr || result.stdout}`);
  }
  return performance.now() - started;
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

function tierCraft(metrics: TierMetrics): TierCraftSummary {
  return {
    passed: metrics.craft.passed,
    rejected: metrics.rejected === true,
    rejectionReasons: metrics.rejectionReasons ?? [],
    worst: metrics.craft.worst,
    failures: [...new Set(metrics.craft.failures.map((failure) => failure.code))].sort(),
  };
}

// The POC B driver refuses to emit outputs that fail TIER_DETAIL. For the owner-provided Gemini
// concept those verdicts are themselves Checkpoint 1 evidence, so emit the same artifacts via the
// existing import/compile pipeline, flagged rejected but kept available for inspection and blind rating.
function writeRejectedConceptOutputs(researchDir: string, conceptPath: string, label: string, faceGuard: FaceGuard, tier: Tier): void {
  const conceptBytes = new Uint8Array(readFileSync(conceptPath));
  const decoded = decodePng(conceptBytes, { maxDimension: 4096 });
  const image: RgbaImage = { width: decoded.width, height: decoded.height, rgba: decoded.rgba };
  const centers = Object.fromEntries(
    CONCEPT_SLOTS.map((slot) => [slot, [...CONCEPT_PALETTE.slots[slot].baseColor] as [number, number, number, number]]),
  );
  const outputDir = join(researchDir, label);
  const metricsDir = join(researchDir, 'metrics');
  mkdirSync(outputDir, { recursive: true });
  mkdirSync(metricsDir, { recursive: true });
  const suffix = faceGuard === 'semantic' ? '-semantic' : '';
  const conceptHash = sha256(conceptBytes);
  const importedBase = importConceptPng(image, {
    targetSize: tier,
    allowedSlots: CONCEPT_SLOTS,
    slotCenters: centers,
    colorMode: 'palette',
    smoothOrphanColorPixels: false,
  });
  const imported = faceGuard === 'semantic' ? applyLegacyFaceGuard(importedBase) : importedBase;
  const compiled = compileConceptResult(imported, CONCEPT_PALETTE);
  if (compiled.styleId !== 'sel_out_unified') throw new Error(`expected sel_out_unified compiler style, got ${compiled.styleId}`);
  const craftFrames = CONCEPT_DIRECTIONS.map((direction) =>
    craftFrameFromCompiled(compiled.bundle, tier, tier, compiled.frames[direction], compiled.lookup),
  );
  const craft = auditCraft(craftFrames, { requireNonStaticFrameDelta: false });
  const detail = measureDetailDensity(craftFrames[0], tier);
  const minimum = TIER_DETAIL[tier];
  const rejectionReasons: string[] = [];
  if (detail.boundaryTurns < minimum.boundaryTurns) rejectionReasons.push(`boundaryTurns ${detail.boundaryTurns} < ${minimum.boundaryTurns}`);
  if (detail.headShadePairs < minimum.headShadePairs) rejectionReasons.push(`headShadePairs ${detail.headShadePairs} < ${minimum.headShadePairs}`);
  if (detail.foldSegments < minimum.foldSegments) rejectionReasons.push(`foldSegments ${detail.foldSegments} < ${minimum.foldSegments}`);
  if (detail.hardwareBlobs < minimum.hardwareBlobs) rejectionReasons.push(`hardwareBlobs ${detail.hardwareBlobs} < ${minimum.hardwareBlobs}`);
  if (detail.stairRunLengths < minimum.stairRunLengths) rejectionReasons.push(`stairRunLengths ${detail.stairRunLengths} < ${minimum.stairRunLengths}`);
  if (minimum.maxUniformBlockRatioVs48 !== null && detail.uniformBlockRatioVs48 > minimum.maxUniformBlockRatioVs48) {
    rejectionReasons.push(`uniformBlockRatioVs48 ${detail.uniformBlockRatioVs48.toFixed(4)} > ${minimum.maxUniformBlockRatioVs48.toFixed(2)}`);
  }
  const cells: RgbaImage[] = CONCEPT_DIRECTIONS.map((direction) => ({ width: tier, height: tier, rgba: compiled.frames[direction] }));
  const sheet = composeSheet([cells]);
  const contact = composeContact(sheet, tier, [`POC-B t${tier} / idle f0`]);
  writeFileSync(join(outputDir, `sheet-${tier}${suffix}.png`), encodePng(sheet.width, sheet.height, sheet.rgba));
  writeFileSync(join(outputDir, `contact-${tier}${suffix}.png`), encodePng(contact.width, contact.height, contact.rgba));
  writeCanonicalJson(join(metricsDir, `${label}-${tier}${suffix}.json`), {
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
    rejected: !detail.meetsTierDetail,
    rejectionReasons,
  });
}

function conceptMetricsPath(researchDir: string, concept: ConceptKind, mode: FaceGuard, tier: Tier): string {
  const label = concept === 'authored' ? 'poc-b' : 'poc-b-gemini';
  const suffix = mode === 'semantic' ? '-semantic' : '';
  return join(researchDir, 'metrics', `${label}-${tier}${suffix}.json`);
}

function conceptSheetPath(concept: ConceptKind, mode: FaceGuard, tier: Tier): string {
  const dir = concept === 'authored' ? 'poc-b' : 'poc-b-gemini';
  const suffix = mode === 'semantic' ? '-semantic' : '';
  return `${dir}/sheet-${tier}${suffix}.png`;
}

function firstCellFrame(researchDir: string, relativePath: string, tier: Tier) {
  const decoded = decodePng(new Uint8Array(readFileSync(join(researchDir, relativePath))), { maxDimension: 4096 });
  const cell = new Uint8Array(tier * tier * 4);
  for (let y = 0; y < tier; y += 1) {
    const sourceStart = y * decoded.width * 4;
    cell.set(decoded.rgba.subarray(sourceStart, sourceStart + tier * 4), y * tier * 4);
  }
  return craftFrameFromRgba(tier, tier, cell);
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], seed: number): T[] {
  const result = [...items];
  const random = seededRandom(seed);
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

function main(): void {
  const startedAll = performance.now();
  const args = parseCliArgs(process.argv.slice(2));
  const researchArg = args.research;
  if (!researchArg) {
    throw new Error('Usage: node scripts/aesthetic-poc/run-checkpoint1.ts --research <dir>');
  }
  const researchDir = resolve(researchArg);
  mkdirSync(join(researchDir, 'metrics'), { recursive: true });
  mkdirSync(join(researchDir, 'blind'), { recursive: true });

  const authoredConcept = join(researchDir, 'concept', 'concept-six-pillar-1024.png');
  const geminiConcept = join(researchDir, 'concept', 'concept-gemini-1024.png');
  if (!existsSync(authoredConcept)) {
    runNode(join(HERE, 'concept/author-concept.ts'), ['--out', authoredConcept]);
  }
  if (!existsSync(geminiConcept)) {
    throw new Error(`missing owner-provided Gemini concept: ${geminiConcept}`);
  }

  const baselineWallMs = runNode(join(HERE, 'measure-baselines.ts'), ['--research', researchDir]);
  const pocADriverWallMs = runNode(join(HERE, 'poc-a-voxel-bake.ts'), ['--research', researchDir, '--tuning', '2']);

  const pocBWallMs: Record<ConceptKind, Record<FaceGuard, number>> = {
    authored: { none: 0, semantic: 0 },
    gemini: { none: 0, semantic: 0 },
  };
  const concepts: Record<ConceptKind, { path: string; label: string }> = {
    authored: { path: authoredConcept, label: 'poc-b' },
    gemini: { path: geminiConcept, label: 'poc-b-gemini' },
  };
  for (const concept of ['authored', 'gemini'] as const) {
    for (const mode of ['none', 'semantic'] as const) {
      const driverStarted = performance.now();
      try {
        pocBWallMs[concept][mode] = runNode(join(HERE, 'poc-b-concept-import.ts'), [
          '--concept', concepts[concept].path,
          '--research', researchDir,
          '--face-guard', mode,
          '--label', concepts[concept].label,
        ]);
      } catch (error) {
        if (!(error instanceof Error) || !error.message.includes('fails TIER_DETAIL')) throw error;
        for (const tier of TIERS) {
          writeRejectedConceptOutputs(researchDir, concepts[concept].path, concepts[concept].label, mode, tier);
        }
        pocBWallMs[concept][mode] = performance.now() - driverStarted;
      }
    }
  }

  // Baselines.
  const starterMetrics = readJson<{ passed: boolean; actions: Record<string, { worst: CraftWorst }> }>(
    join(researchDir, 'baseline', 'starter-humanoid.metrics.json'),
  );
  const starterAudits = Object.values(starterMetrics.actions).map((action) => action.worst);
  const starterWorst: CraftWorst = {
    outer2pxPct: Math.max(...starterAudits.map((worst) => worst.outer2pxPct)),
    lCornerDoubles: Math.max(...starterAudits.map((worst) => worst.lCornerDoubles)),
    orphanColorPct: Math.max(...starterAudits.map((worst) => worst.orphanColorPct)),
    flatBlobPct: Math.max(...starterAudits.map((worst) => worst.flatBlobPct)),
    minShadesPerPrimary: Math.min(...starterAudits.map((worst) => worst.minShadesPerPrimary)),
  };
  const starlightMetrics = readJson<{
    images: Record<'single' | 'inspect', { width: number; height: number; audit: { worst: CraftWorst } }>;
  }>(join(researchDir, 'baseline', 'starlight-scout.metrics.json'));

  // POC A (tuning 2).
  const pocACraft: Record<string, TierCraftSummary> = {};
  const pocADetail: Record<string, TierMetrics['detail']> = {};
  for (const tier of TIERS) {
    const metrics = readJson<TierMetrics>(join(researchDir, 'metrics', `poc-a-${tier}.json`));
    pocACraft[String(tier)] = tierCraft(metrics);
    pocADetail[String(tier)] = metrics.detail;
  }

  // POC B on authored and Gemini concepts, both face-guard modes.
  const pocBCraft: Record<ConceptKind, Record<FaceGuard, Record<string, TierCraftSummary>>> = {
    authored: { none: {}, semantic: {} },
    gemini: { none: {}, semantic: {} },
  };
  const pocBDetail: Record<ConceptKind, Record<FaceGuard, Record<string, TierMetrics['detail']>>> = {
    authored: { none: {}, semantic: {} },
    gemini: { none: {}, semantic: {} },
  };
  for (const concept of ['authored', 'gemini'] as const) {
    for (const mode of ['none', 'semantic'] as const) {
      for (const tier of TIERS) {
        const metrics = readJson<TierMetrics>(conceptMetricsPath(researchDir, concept, mode, tier));
        pocBCraft[concept][mode][String(tier)] = tierCraft(metrics);
        pocBDetail[concept][mode][String(tier)] = metrics.detail;
      }
    }
  }

  const craft = {
    baseline: {
      starterHumanoid: { passed: starterMetrics.passed, worst: starterWorst },
      starlightScout: {
        single: { width: starlightMetrics.images.single.width, height: starlightMetrics.images.single.height, worst: starlightMetrics.images.single.audit.worst },
        inspect: { width: starlightMetrics.images.inspect.width, height: starlightMetrics.images.inspect.height, worst: starlightMetrics.images.inspect.audit.worst },
      },
    },
    pocA: pocACraft,
    pocB: pocBCraft,
  };
  const detail = { pocA: pocADetail, pocB: pocBDetail };

  // Native density falsifier: 256 must not be an exact 2x upscale of 128.
  const naiveUpscale: Record<string, boolean> = {
    pocA: detectNaiveUpscale(
      firstCellFrame(researchDir, 'poc-a/sheet-256.png', 256),
      firstCellFrame(researchDir, 'poc-a/sheet-128.png', 128),
      2,
    ),
  };
  for (const concept of ['authored', 'gemini'] as const) {
    for (const mode of ['none', 'semantic'] as const) {
      naiveUpscale[`pocB.${concept}.${mode}`] = detectNaiveUpscale(
        firstCellFrame(researchDir, conceptSheetPath(concept, mode, 256), 256),
        firstCellFrame(researchDir, conceptSheetPath(concept, mode, 128), 128),
        2,
      );
    }
  }

  // Deterministic blind shuffle (seed 20261216); identities live only in summary.json.blindOrder.
  const candidates: { source: string; tier: Tier; series: string }[] = [
    { source: 'baseline/starlight-scout.png', tier: 128, series: 'reference' },
  ];
  for (const tier of TIERS) {
    candidates.push({ source: `poc-a/sheet-${tier}.png`, tier, series: 'pocA' });
  }
  for (const concept of ['authored', 'gemini'] as const) {
    for (const mode of ['none', 'semantic'] as const) {
      for (const tier of TIERS) {
        candidates.push({
          source: conceptSheetPath(concept, mode, tier),
          tier,
          series: `pocB.${concept}.${mode}`,
        });
      }
    }
  }
  const blindOrderEntries = shuffle(candidates, BLIND_SEED).map((candidate, index) => ({
    label: `S${index + 1}`,
    ...candidate,
  }));
  for (const entry of blindOrderEntries) {
    writeFileSync(join(researchDir, 'blind', `${entry.label}.png`), readFileSync(join(researchDir, entry.source)));
  }

  const pocACritiqueFailures = Object.fromEntries(
    TIERS.map((tier) => {
      const entry = pocACraft[String(tier)];
      return [String(tier), {
        codes: entry.failures,
        orphanColorPct: entry.worst.orphanColorPct,
        lCornerDoubles: entry.worst.lCornerDoubles,
      }];
    }),
  );
  const lCornerList = ['72', '128', '256'].map((tier) => String(pocACraft[tier].worst.lCornerDoubles)).join('/');
  const pocACritique = {
    pose: 'stiff vertical mannequin pose',
    shading: 'procedural grain/speckle at 128/256 instead of clean cel-shaded clusters',
    craftFailures: pocACritiqueFailures,
    summary: `POC A honest critique: stiff vertical mannequin pose; procedural grain/speckle at 128/256 instead of clean cel-shaded clusters; tier 48 CRAFT_ORPHAN_COLOR (${pocACraft['48'].worst.orphanColorPct}%); tiers 72/128/256 CRAFT_L_CORNER (${lCornerList}).`,
  };

  const rejectedOutputs = (['authored', 'gemini'] as const).flatMap((concept) =>
    (['none', 'semantic'] as const).flatMap((mode) =>
      TIERS.filter((tier) => pocBCraft[concept][mode][String(tier)].rejected).map((tier) => {
        const detailEntry = pocBDetail[concept][mode][String(tier)];
        const craftEntry = pocBCraft[concept][mode][String(tier)];
        return {
          source: conceptSheetPath(concept, mode, tier),
          concept,
          mode,
          tier,
          reasons: craftEntry.rejectionReasons,
          detail: {
            boundaryTurns: detailEntry.boundaryTurns,
            headShadePairs: detailEntry.headShadePairs,
            foldSegments: detailEntry.foldSegments,
            hardwareBlobs: detailEntry.hardwareBlobs,
            stairRunLengths: detailEntry.stairRunLengths,
            uniformBlockRatioVs48: detailEntry.uniformBlockRatioVs48,
            meetsTierDetail: detailEntry.meetsTierDetail,
          },
          craftFailures: craftEntry.failures,
        };
      }),
    ),
  );

  const hashTargets = new Set<string>([
    'baseline/starter-humanoid.png',
    'baseline/starter-humanoid.metrics.json',
    'baseline/starlight-scout.png',
    'baseline/starlight-scout.metrics.json',
    'concept/concept-six-pillar-1024.png',
    'concept/concept-gemini-1024.png',
  ]);
  for (const tier of TIERS) {
    hashTargets.add(`poc-a/sheet-${tier}.png`);
    hashTargets.add(`poc-a/contact-${tier}.png`);
    hashTargets.add(`metrics/poc-a-${tier}.json`);
  }
  for (const concept of ['authored', 'gemini'] as const) {
    const dir = concept === 'authored' ? 'poc-b' : 'poc-b-gemini';
    const label = concept === 'authored' ? 'poc-b' : 'poc-b-gemini';
    for (const tier of TIERS) {
      hashTargets.add(`${dir}/sheet-${tier}.png`);
      hashTargets.add(`${dir}/contact-${tier}.png`);
      hashTargets.add(`metrics/${label}-${tier}.json`);
      hashTargets.add(`${dir}/sheet-${tier}-semantic.png`);
      hashTargets.add(`${dir}/contact-${tier}-semantic.png`);
      hashTargets.add(`metrics/${label}-${tier}-semantic.json`);
    }
  }
  for (const entry of blindOrderEntries) hashTargets.add(`blind/${entry.label}.png`);
  const hashes: Record<string, string> = {};
  for (const relativePath of [...hashTargets].sort()) {
    hashes[relativePath] = sha256(new Uint8Array(readFileSync(join(researchDir, relativePath))));
  }

  const bakeTiming = readJson<{ bakeMs: number }>(join(researchDir, 'metrics', 'bake-timing.json'));
  const timings = {
    baselineWallMs: roundMs(baselineWallMs),
    pocADriverWallMs: roundMs(pocADriverWallMs),
    pocABakeMs: roundMs(bakeTiming.bakeMs),
    pocB: {
      authored: {
        noneWallMs: roundMs(pocBWallMs.authored.none),
        semanticWallMs: roundMs(pocBWallMs.authored.semantic),
      },
      gemini: {
        noneWallMs: roundMs(pocBWallMs.gemini.none),
        semanticWallMs: roundMs(pocBWallMs.gemini.semantic),
      },
    },
    totalWallMs: roundMs(performance.now() - startedAll),
  };

  const summary = {
    schema: 'pxs-gen/aesthetic-poc-summary/1',
    critique: { pocA: pocACritique },
    blindOrder: { seed: BLIND_SEED, entries: blindOrderEntries },
    hashes,
    timings,
    craft,
    detail,
    naiveUpscale,
    rejectedOutputs,
  };
  writeCanonicalJson(join(researchDir, 'metrics', 'summary.json'), summary);

  // Blind rating template: labels S1..Sn only, no identity mapping.
  const lines: string[] = [
    '# Checkpoint 1 — Blind Rating Record',
    '',
    'Independent rater: score every blind sheet at every tier using R1–R5 (1–5). Do not infer sheet identities; the S-label mapping is recorded only in `metrics/summary.json.blindOrder`.',
    '',
    '## Honest POC A critique (front-and-center)',
    '',
    `- Pose: ${pocACritique.pose}.`,
    `- Shading/detail: ${pocACritique.shading}.`,
    `- Craft failures: tier 48 CRAFT_ORPHAN_COLOR (${pocACraft['48'].worst.orphanColorPct}% orphanColorPct vs max 2); tiers 72/128/256 CRAFT_L_CORNER (lCornerDoubles ${lCornerList} vs max 0).`,
    '',
    '## POC B craft/detail results (authored + Gemini)',
    '',
    'Outputs failing `TIER_DETAIL` or density gates are marked rejected (never faked or relaxed) and remain available for owner visual inspection and blind rating as diagnostic S1..Sn sheets.',
    '',
    '| Concept | Face guard | Tier | Rejected (reasons) | Craft passed | Failures | foldSegments | outer2pxPct | lCornerDoubles | orphanColorPct | flatBlobPct | minShadesPerPrimary | meetsTierDetail | uniformBlockRatioVs48 |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|',
  ];
  for (const concept of ['authored', 'gemini'] as const) {
    for (const mode of ['none', 'semantic'] as const) {
      for (const tier of TIERS) {
        const key = String(tier);
        const craftEntry = pocBCraft[concept][mode][key];
        const detailEntry = pocBDetail[concept][mode][key];
        lines.push(
          `| POC B ${concept} | ${mode} | ${tier} | ${craftEntry.rejected ? craftEntry.rejectionReasons.join('; ') : 'no'} | ${craftEntry.passed} | ${craftEntry.failures.join(', ') || 'none'} | ${detailEntry.foldSegments} | ${craftEntry.worst.outer2pxPct} | ${craftEntry.worst.lCornerDoubles} | ${craftEntry.worst.orphanColorPct} | ${craftEntry.worst.flatBlobPct} | ${craftEntry.worst.minShadesPerPrimary} | ${detailEntry.meetsTierDetail} | ${detailEntry.uniformBlockRatioVs48.toFixed(4)} |`,
        );
      }
    }
  }
  lines.push(
    '',
    '## Rubric (each 1–5)',
    '',
    '- R1: silhouette readability',
    '- R2: shading and hue-shift quality (no "3D-plastic" banding)',
    '- R3: facial readability at native zoom',
    '- R4: material separation / 60-30-10',
    '- R5: would-ship',
    '',
    'Reference sheet: Starlight Scout baseline render (hand-crafted 2D reference; also included anonymously among S1..Sn).',
    '',
    '## Blind sheets',
    '',
    '| Sheet | Tier | R1 | R2 | R3 | R4 | R5 | mean |',
    '|---|---|---|---|---|---|---|---|',
  );
  for (const entry of blindOrderEntries) {
    lines.push(`| ${entry.label} | ${entry.tier} |  |  |  |  |  |  |`);
  }
  lines.push(
    '',
    '`mean` = arithmetic mean of all R1–R5 cells (record per-sheet mean and overall sheet mean).',
    '',
    '## Mechanical Kill / Pivot rule (§3.2.5, compass D9)',
    '',
    '- If `mean(POC-A, best pass) < mean(reference) - 1.0` → **Kill** full-auto voxel-to-final-pixel; pivot voxel baking to structural under-drawing/rigging only and make templates + concept compiler + `.aseprite` primary.',
    '- If POC B `--face-guard none` at 48 scores `R3 < reference R3` → **Pivot** faces at 48 to semantic parametric faces and reserve the quantiser for `>= 72` silhouettes/outfits.',
    '- Any output failing determinism/timing or failing to compile through unmodified `compilePixelCharacter` is rejected before rating. Gemini outputs flagged rejected on `TIER_DETAIL`/density gates remain listed above for owner inspection and diagnostic blind rating.',
    '',
    '## Recorded decision (rater/owner)',
    '',
    'Pending owner confirmation (proceed vs Kill/Pivot).',
    '',
  );
  const blindRatingPath = join(researchDir, 'blind-rating.md');
  writeFileSync(blindRatingPath, lines.join('\n'));

  console.log(`summary=${join(researchDir, 'metrics', 'summary.json')}`);
  console.log(`blind-rating=${blindRatingPath}`);
  console.log(`artifacts=${Object.keys(hashes).length} blindSheets=${blindOrderEntries.length}`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
}
