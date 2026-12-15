import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { encodePng } from '@pxs-gen/workspace';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const SCRIPT = join(REPO_ROOT, 'scripts/aesthetic-poc/run-checkpoint1.ts');
const AUTHOR_CONCEPT = join(REPO_ROOT, 'scripts/aesthetic-poc/concept/author-concept.ts');
const TIERS = [48, 72, 128, 256] as const;

function sha256File(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function run(script: string, args: readonly string[]) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
}

interface Summary {
  schema: string;
  blindOrder: {
    seed: number;
    entries: { label: string; source: string; tier: number; series: string }[];
  };
  critique: {
    pocA: {
      pose: string;
      shading: string;
      craftFailures: Record<string, { codes: string[]; orphanColorPct: number; lCornerDoubles: number }>;
      summary: string;
    };
  };
  hashes: Record<string, string>;
  timings: Record<string, unknown>;
  craft: {
    baseline: {
      starterHumanoid: { passed: boolean; worst: { minShadesPerPrimary: number } };
      starlightScout: { single: { worst: { minShadesPerPrimary: number } }; inspect: { worst: { minShadesPerPrimary: number } } };
    };
    pocA: Record<string, { passed: boolean; worst: { orphanColorPct: number; lCornerDoubles: number }; failures: string[] }>;
    pocB: {
      authored: Record<'none' | 'semantic', Record<string, { passed: boolean; rejected: boolean; rejectionReasons: string[]; worst: Record<string, number>; failures: string[] }>>;
      gemini: Record<'none' | 'semantic', Record<string, { passed: boolean; rejected: boolean; rejectionReasons: string[]; worst: Record<string, number>; failures: string[] }>>;
    };
  };
  rejectedOutputs: { source: string; concept: string; mode: string; tier: number; reasons: string[]; craftFailures: string[] }[];
  detail: {
    pocA: Record<string, { meetsTierDetail: boolean; tier: number }>;
    pocB: {
      authored: Record<'none' | 'semantic', Record<string, { meetsTierDetail: boolean; tier: number }>>;
      gemini: Record<'none' | 'semantic', Record<string, { meetsTierDetail: boolean; tier: number }>>;
    };
  };
  naiveUpscale: Record<string, boolean>;
}

test('run-checkpoint1 composes the deterministic Checkpoint 1 bundle with blind sheets and honest critique', (t) => {
  const researchDir = mkdtempSync(join(tmpdir(), 'pxs-checkpoint1-'));
  t.after(() => rmSync(researchDir, { recursive: true, force: true }));
  mkdirSync(join(researchDir, 'concept'), { recursive: true });

  const authored = join(researchDir, 'concept', 'concept-six-pillar-1024.png');
  const gemini = join(researchDir, 'concept', 'concept-gemini-1024.png');
  const authoredRun = run(AUTHOR_CONCEPT, ['--out', authored]);
  assert.equal(authoredRun.status, 0, authoredRun.stderr);
  // Deliberately dense-detail-poor owner stand-in: import succeeds but TIER_DETAIL fails at every tier.
  const badRgba = new Uint8Array(1024 * 1024 * 4);
  for (let y = 0; y < 1024; y += 1) {
    for (let x = 0; x < 1024; x += 1) {
      const dx = x - 512;
      const dy = y - 500;
      const offset = (y * 1024 + x) * 4;
      if (dx * dx + dy * dy <= 230 * 230) badRgba.set([90, 110, 170, 255], offset);
      const hx = x - 512;
      const hy = y - 300;
      if (hx * hx + hy * hy <= 80 * 80) badRgba.set([235, 195, 165, 255], offset);
    }
  }
  writeFileSync(gemini, encodePng(1024, 1024, badRgba));

  const firstRun = run(SCRIPT, ['--research', researchDir]);
  assert.equal(firstRun.status, 0, firstRun.stderr);

  const summaryPath = join(researchDir, 'metrics', 'summary.json');
  const blindRatingPath = join(researchDir, 'blind-rating.md');
  assert.ok(existsSync(summaryPath), 'metrics/summary.json should exist');
  assert.ok(existsSync(blindRatingPath), 'blind-rating.md should exist');

  const summary = JSON.parse(readFileSync(summaryPath, 'utf8')) as Summary;
  assert.equal(summary.schema, 'pxs-gen/aesthetic-poc-summary/1');

  const required = [
    'baseline/starter-humanoid.png',
    'baseline/starter-humanoid.metrics.json',
    'baseline/starlight-scout.png',
    'baseline/starlight-scout.metrics.json',
    'metrics/bake-timing.json',
    'blind-rating.md',
  ];
  for (const tier of TIERS) {
    required.push(
      `poc-a/sheet-${tier}.png`,
      `poc-a/contact-${tier}.png`,
      `metrics/poc-a-${tier}.json`,
      `poc-b/sheet-${tier}.png`,
      `poc-b/contact-${tier}.png`,
      `poc-b/sheet-${tier}-semantic.png`,
      `poc-b/contact-${tier}-semantic.png`,
      `metrics/poc-b-${tier}.json`,
      `metrics/poc-b-${tier}-semantic.json`,
      `poc-b-gemini/sheet-${tier}.png`,
      `poc-b-gemini/contact-${tier}.png`,
      `poc-b-gemini/sheet-${tier}-semantic.png`,
      `poc-b-gemini/contact-${tier}-semantic.png`,
      `metrics/poc-b-gemini-${tier}.json`,
      `metrics/poc-b-gemini-${tier}-semantic.json`,
    );
  }
  for (const relative of required) {
    assert.ok(existsSync(join(researchDir, relative)), `${relative} should exist`);
  }

  assert.equal(summary.blindOrder.seed, 20261216);
  assert.equal(summary.blindOrder.entries.length, 21);
  const labels = summary.blindOrder.entries.map((entry) => entry.label);
  assert.deepEqual(labels, Array.from({ length: 21 }, (_, index) => `S${index + 1}`));
  const sources = new Set(summary.blindOrder.entries.map((entry) => entry.source));
  assert.ok(sources.has('baseline/starlight-scout.png'));
  for (const tier of TIERS) {
    assert.ok(sources.has(`poc-a/sheet-${tier}.png`));
    assert.ok(sources.has(`poc-b/sheet-${tier}.png`));
    assert.ok(sources.has(`poc-b/sheet-${tier}-semantic.png`));
    assert.ok(sources.has(`poc-b-gemini/sheet-${tier}.png`));
    assert.ok(sources.has(`poc-b-gemini/sheet-${tier}-semantic.png`));
  }
  for (const entry of summary.blindOrder.entries) {
    const blindPath = join(researchDir, 'blind', `${entry.label}.png`);
    assert.ok(existsSync(blindPath), `${entry.label}.png should exist`);
    assert.equal(sha256File(blindPath), sha256File(join(researchDir, entry.source)), `${entry.label} should copy ${entry.source}`);
    assert.equal(summary.hashes[`blind/${entry.label}.png`], sha256File(blindPath));
  }

  // Craft failures and honest POC A critique are recorded with measured values.
  assert.equal(summary.craft.baseline.starterHumanoid.passed, false);
  assert.ok(summary.craft.baseline.starterHumanoid.worst.minShadesPerPrimary < 3);
  assert.ok(summary.craft.baseline.starlightScout.single.worst.minShadesPerPrimary < 3);
  assert.ok(summary.craft.baseline.starlightScout.inspect.worst.minShadesPerPrimary < 3);

  assert.ok(summary.craft.pocA['48'].failures.includes('CRAFT_ORPHAN_COLOR'));
  assert.equal(summary.craft.pocA['48'].worst.orphanColorPct, 2.45);
  for (const [tier, expected] of [['72', 3], ['128', 3], ['256', 1]] as const) {
    assert.ok(summary.craft.pocA[tier].failures.includes('CRAFT_L_CORNER'), `tier ${tier} l-corner failure`);
    assert.equal(summary.craft.pocA[tier].worst.lCornerDoubles, expected, `tier ${tier} lCornerDoubles`);
  }
  const critique = summary.critique.pocA;
  assert.match(critique.pose, /stiff vertical mannequin pose/i);
  assert.match(critique.shading, /procedural grain\/speckle at 128\/256 instead of clean cel-shaded clusters/i);
  assert.ok(critique.craftFailures['48'].codes.includes('CRAFT_ORPHAN_COLOR'));
  assert.equal(critique.craftFailures['48'].orphanColorPct, 2.45);
  assert.equal(critique.craftFailures['72'].lCornerDoubles, 3);
  assert.equal(critique.craftFailures['128'].lCornerDoubles, 3);
  assert.equal(critique.craftFailures['256'].lCornerDoubles, 1);
  assert.match(critique.summary, /2\.45%/);
  assert.match(critique.summary, /3\/3\/1/);

  // POC B results exist for authored (passes) and Gemini (rejected but emitted, both modes/tiers).
  for (const concept of ['authored', 'gemini'] as const) {
    for (const mode of ['none', 'semantic'] as const) {
      for (const tier of TIERS) {
        const craft = summary.craft.pocB[concept][mode][String(tier)];
        const detail = summary.detail.pocB[concept][mode][String(tier)];
        assert.ok(craft, `${concept}/${mode}/tier ${tier} craft`);
        assert.equal(detail.tier, tier);
        assert.equal(detail.meetsTierDetail, concept === 'authored');
        assert.equal(craft.rejected, concept === 'gemini');
        assert.ok(Array.isArray(craft.failures));
        if (concept === 'gemini') {
          assert.ok(craft.rejectionReasons.length > 0, `${mode}/${tier} rejection reasons`);
          const metric = JSON.parse(readFileSync(join(researchDir, 'metrics', `poc-b-gemini-${tier}${mode === 'semantic' ? '-semantic' : ''}.json`), 'utf8')) as {
            rejected: boolean;
            rejectionReasons: string[];
            detail: { meetsTierDetail: boolean; foldSegments: number };
          };
          assert.equal(metric.rejected, true);
          assert.equal(metric.detail.meetsTierDetail, false);
          assert.deepEqual(metric.rejectionReasons, craft.rejectionReasons);
        }
      }
    }
  }
  assert.equal(summary.rejectedOutputs.length, 8);
  for (const entry of summary.rejectedOutputs) {
    assert.equal(entry.concept, 'gemini');
    assert.ok(entry.reasons.some((reason) => reason.startsWith('foldSegments ')), 'foldSegments reason recorded');
    assert.ok(Array.isArray(entry.craftFailures));
  }
  for (const tier of TIERS) {
    assert.equal(summary.detail.pocA[String(tier)].tier, tier);
    assert.equal(summary.detail.pocA[String(tier)].meetsTierDetail, true);
  }
  assert.deepEqual(Object.keys(summary.naiveUpscale).sort(), [
    'pocA',
    'pocB.authored.none',
    'pocB.authored.semantic',
    'pocB.gemini.none',
    'pocB.gemini.semantic',
  ]);
  for (const [key, value] of Object.entries(summary.naiveUpscale)) {
    assert.equal(value, false, `${key} should not be a naive upscale`);
  }

  // Hashes cover deterministic outputs, not timing-bearing files, and match disk.
  assert.ok(!('metrics/summary.json' in summary.hashes));
  assert.ok(!('metrics/bake-timing.json' in summary.hashes));
  for (const tier of TIERS) {
    for (const relative of [
      `poc-a/sheet-${tier}.png`,
      `poc-a/contact-${tier}.png`,
      `metrics/poc-a-${tier}.json`,
      `poc-b/sheet-${tier}.png`,
      `poc-b/contact-${tier}.png`,
      `metrics/poc-b-${tier}.json`,
      `poc-b/sheet-${tier}-semantic.png`,
      `metrics/poc-b-${tier}-semantic.json`,
      `poc-b-gemini/sheet-${tier}.png`,
      `poc-b-gemini/contact-${tier}.png`,
      `metrics/poc-b-gemini-${tier}.json`,
      `poc-b-gemini/sheet-${tier}-semantic.png`,
      `metrics/poc-b-gemini-${tier}-semantic.json`,
    ]) {
      assert.equal(summary.hashes[relative], sha256File(join(researchDir, relative)), `${relative} hash`);
    }
  }
  assert.equal(summary.hashes['concept/concept-gemini-1024.png'], sha256File(gemini));
  assert.equal(typeof summary.timings.pocABakeMs, 'number');
  assert.ok((summary.timings.pocABakeMs as number) > 0);
  assert.ok((summary.timings.pocABakeMs as number) < 5000);

  const blindRating = readFileSync(blindRatingPath, 'utf8');
  for (let index = 1; index <= 21; index += 1) {
    assert.match(blindRating, new RegExp(`\\| S${index} \\|`), `blind-rating row S${index}`);
  }
  assert.match(blindRating, /R1/);
  assert.match(blindRating, /R5/);
  assert.match(blindRating, /stiff vertical mannequin pose/i);
  assert.match(blindRating, /grain\/speckle at 128\/256/i);
  assert.match(blindRating, /CRAFT_ORPHAN_COLOR/);
  assert.match(blindRating, /2\.45%/);
  assert.match(blindRating, /CRAFT_L_CORNER/);
  assert.match(blindRating, /3\/3\/1/);
  assert.match(blindRating, /Gemini/i);
  assert.match(blindRating, /foldSegments/);
  assert.match(blindRating, /TIER_DETAIL/);
  assert.doesNotMatch(blindRating, /poc-a\/sheet-|poc-b\/sheet-|poc-b-gemini\/sheet-/, 'blind rating must not reveal sheet identities');

  // Determinism: a second run reproduces every hashed artefact and the rater template.
  const secondRun = run(SCRIPT, ['--research', researchDir]);
  assert.equal(secondRun.status, 0, secondRun.stderr);
  const secondSummary = JSON.parse(readFileSync(summaryPath, 'utf8')) as Summary;
  assert.deepEqual(secondSummary.hashes, summary.hashes);
  assert.deepEqual(secondSummary.blindOrder, summary.blindOrder);
  assert.deepEqual(secondSummary.craft, summary.craft);
  assert.deepEqual(secondSummary.detail, summary.detail);
  assert.deepEqual(secondSummary.naiveUpscale, summary.naiveUpscale);
  assert.deepEqual(secondSummary.critique, summary.critique);
  assert.deepEqual(secondSummary.rejectedOutputs, summary.rejectedOutputs);
  assert.equal(readFileSync(blindRatingPath, 'utf8'), blindRating);
  for (const [relative, hash] of Object.entries(summary.hashes)) {
    assert.equal(sha256File(join(researchDir, relative)), hash, `${relative} deterministic`);
  }
  assert.equal(summary.hashes['concept/concept-six-pillar-1024.png'], secondSummary.hashes['concept/concept-six-pillar-1024.png']);
});
