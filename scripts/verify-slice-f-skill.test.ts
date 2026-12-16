import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { loadBlindRatingFrom, loadRegistries, normalizedReportDigest, parseBlindRatingText, validateSkillDocument } from './verify-slice-f-skill.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SKILL_PATH = join(REPO_ROOT, 'skills/pxs-character-gen/SKILL.md');
const REPORT_PATH = join(REPO_ROOT, 'examples/slice-f/showcase-report.json');
const TRACKED_BLIND_RATING_PATH = join(REPO_ROOT, 'examples/slice-f/blind-rating.md');
const EXAMPLES = ['ember-knight-48', 'ember-knight-128', 'moss-ranger-72', 'lantern-warden-256'];
const EXAMPLE_TIERS: Record<string, number> = {
  'ember-knight-48': 48,
  'ember-knight-128': 128,
  'moss-ranger-72': 72,
  'lantern-warden-256': 256,
};

function listFiles(root: string, relative = ''): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(join(root, relative), { withFileTypes: true })) {
    if (entry.name === '.pxs-gen') continue;
    const path = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...listFiles(root, path));
    else if (entry.isFile()) out.push(path);
  }
  return out.sort();
}

test('SKILL.md documents only existing CLI commands/flags and MCP tools and removes retired wording', () => {
  const skill = readFileSync(SKILL_PATH, 'utf8');
  const registries = loadRegistries(REPO_ROOT);
  const result = validateSkillDocument(skill, registries);
  assert.deepEqual(result.failures, []);
  for (const command of ['init', 'import-png', 'bake-character', 'compose-motion', 'validate', 'simulate', 'audit-craft', 'render-preview', 'checkpoint', 'build', 'export-aseprite']) {
    assert.ok(result.documentedCommands.some((entry) => entry.command === command), `missing documented CLI command ${command}`);
  }
  for (const tool of ['pxs_import_png', 'pxs_bake_character', 'pxs_compose_motion', 'pxs_validate', 'pxs_simulate', 'pxs_audit_craft', 'pxs_render_preview', 'pxs_checkpoint', 'pxs_build', 'pxs_export_aseprite']) {
    assert.ok(result.documentedMcpTools.includes(tool), `missing documented MCP tool ${tool}`);
  }
  for (const heading of ['## Step 1', '## Step 2', '## Step 3', '## Step 4', '## Step 5', '## Step 6']) {
    assert.ok(skill.includes(heading), `missing ${heading}`);
  }
  assert.match(skill, /starter-humanoid[^\n]*legacy 16×16 template/i);
});

test('skill validator rejects retired wording, unknown commands, unknown flags and unknown MCP tools', () => {
  const skill = readFileSync(SKILL_PATH, 'utf8');
  const registries = loadRegistries(REPO_ROOT);
  const cases: Array<{ label: string; mutated: string; failure: RegExp }> = [
    { label: 'face-guard flag', mutated: `${skill}\npxs-gen validate --face-guard semantic\n`, failure: /retired wording.*face-guard/i },
    { label: 'template-only rule', mutated: `${skill}\nThe template-only rule applies.\n`, failure: /retired wording.*template-only/i },
    { label: 'unknown command', mutated: `${skill}\npxs-gen validate-everything --workspace <dir>\n`, failure: /unknown CLI command "validate-everything"/ },
    { label: 'unknown flag', mutated: `${skill}\npxs-gen validate --bogus --workspace <dir>\n`, failure: /unknown flag "--bogus" for CLI command "validate"/ },
    { label: 'unknown MCP tool', mutated: `${skill}\nUse \`pxs_unknown_tool\`.\n`, failure: /unknown MCP tool "pxs_unknown_tool"/ },
    { label: 'unknown MCP option', mutated: `${skill}\nUse \`pxs_validate { workspace, bogusOption: true }\`.\n`, failure: /unknown option "bogusOption" for MCP tool "pxs_validate"/ },
  ];
  for (const { label, mutated, failure } of cases) {
    const result = validateSkillDocument(mutated, registries);
    assert.ok(result.failures.some((entry) => failure.test(entry)), `${label}: ${result.failures.join('; ')}`);
  }
});

test('showcase report and MIT manifests match example files and carry no fabricated rating', () => {
  assert.ok(existsSync(REPORT_PATH), 'showcase-report.json exists');
  const report = JSON.parse(readFileSync(REPORT_PATH, 'utf8')) as {
    schema: string;
    skill: { sha256: string };
    examples: Array<{
      id: string; tier: number; timingMs: number; blindMean: number | null;
      files: Record<string, string>; license: { manifestSha256: string };
      bake: { timingMs: number; under5000ms: boolean } | null;
    }>;
    blindRating: {
      source: string; status: string; rater: string | null; date: string | null;
      overallMean: number | null; gate: string;
      sheets: Array<{ sheet: string; tier: string; mean: number; notes: string }>;
      scores?: unknown;
    };
  };
  assert.equal(report.schema, 'pxs-gen/showcase-report/1');
  assert.equal(report.skill.sha256, createHash('sha256').update(readFileSync(SKILL_PATH)).digest('hex'));
  assert.deepEqual(report.examples.map(({ id }) => id).sort(), [...EXAMPLES].sort());
  assert.ok(existsSync(TRACKED_BLIND_RATING_PATH), 'tracked blind-rating source exists');
  const trackedBlind = parseBlindRatingText(readFileSync(TRACKED_BLIND_RATING_PATH, 'utf8'));
  assert.ok(trackedBlind, 'tracked blind-rating source parses as rated');
  assert.equal(trackedBlind.status, 'rated');
  assert.equal(trackedBlind.overallMean, 4.51);
  assert.equal(trackedBlind.gate, 'pass');
  assert.equal(trackedBlind.sheets.length, 7);
  const trackedMeans = Object.fromEntries(trackedBlind.sheets.map((entry) => [entry.sheet, entry.mean]));
  assert.equal(trackedMeans['slice-f-lantern-warden-256.png'], 4.6);
  assert.equal(loadBlindRatingFrom(null).status, 'pending-independent-verifier');
  assert.equal(loadBlindRatingFrom('not a blind rating').status, 'pending-independent-verifier');
  assert.equal(loadBlindRatingFrom(readFileSync(TRACKED_BLIND_RATING_PATH, 'utf8')).overallMean, 4.51);
  assert.equal(report.blindRating.source, 'checkpoint2/blind-rating.md');
  assert.equal(report.blindRating.status, trackedBlind.status);
  assert.equal(report.blindRating.rater, trackedBlind.rater);
  assert.equal(report.blindRating.date, trackedBlind.date);
  assert.equal(report.blindRating.overallMean, trackedBlind.overallMean);
  assert.equal(report.blindRating.gate, trackedBlind.gate);
  assert.deepEqual(report.blindRating.sheets, trackedBlind.sheets);
  assert.equal('scores' in report.blindRating, false);
  const expectedBlindMean: Record<string, number> = {
    'ember-knight-48': trackedMeans['slice-f-ember-knight-48.png'],
    'ember-knight-128': trackedMeans['slice-f-ember-knight-128.png'],
    'moss-ranger-72': trackedMeans['slice-f-moss-ranger-72.png'],
    'lantern-warden-256': trackedMeans['slice-f-lantern-warden-256.png'],
  };

  for (const example of report.examples) {
    const root = join(REPO_ROOT, 'examples/slice-f/characters', example.id);
    assert.equal(example.tier, EXAMPLE_TIERS[example.id]);
    assert.equal(typeof example.timingMs, 'number');
    assert.ok(Number.isFinite(example.timingMs) && example.timingMs > 0, `${example.id} timingMs ${String(example.timingMs)}`);
    assert.equal(example.blindMean, expectedBlindMean[example.id]);
    if (example.bake !== null) {
      assert.ok(example.timingMs < 5000, `${example.id} bake timingMs ${String(example.timingMs)}`);
      assert.equal(typeof example.bake.timingMs, 'number');
      assert.equal(example.timingMs, example.bake.timingMs);
      assert.equal(example.bake.under5000ms, true);
    }
    const actualFiles = listFiles(root);
    assert.deepEqual(Object.keys(example.files).sort(), actualFiles);
    for (const [relative, hash] of Object.entries(example.files)) {
      assert.equal(createHash('sha256').update(readFileSync(join(root, relative))).digest('hex'), hash, `${example.id}/${relative}`);
    }
    const manifest = JSON.parse(readFileSync(join(root, 'LICENSE-MANIFEST.json'), 'utf8')) as {
      schema: string;
      packId: string;
      license: string;
      provenance: string;
      files: Array<{ path: string; source: string; license: string; sha256: string }>;
    };
    assert.equal(manifest.schema, 'pxs-gen/license-manifest/1');
    assert.equal(manifest.packId, example.id);
    assert.equal(manifest.license, 'MIT');
    assert.equal(manifest.provenance, 'fresh');
    assert.equal(createHash('sha256').update(readFileSync(join(root, 'LICENSE-MANIFEST.json'))).digest('hex'), example.license.manifestSha256);
    assert.deepEqual(manifest.files.map(({ path }) => path).sort(), actualFiles.filter((path) => path !== 'LICENSE-MANIFEST.json'));
    for (const entry of manifest.files) {
      assert.equal(entry.source, 'fresh');
      assert.equal(entry.license, 'MIT');
      assert.equal(createHash('sha256').update(readFileSync(join(root, entry.path))).digest('hex'), entry.sha256, `${example.id}/${entry.path}`);
    }
  }

  const baseline = normalizedReportDigest(report);
  const retimed = structuredClone(report);
  for (const example of retimed.examples) {
    example.timingMs += 123.45;
    if (example.bake !== null) example.bake.timingMs += 67.89;
  }
  assert.equal(normalizedReportDigest(retimed), baseline, 'normalized digest ignores wall-clock timing fields');
  const mutated = structuredClone(report);
  mutated.examples[0].files = { ...mutated.examples[0].files, mutated: '0'.repeat(64) };
  assert.notEqual(normalizedReportDigest(mutated), baseline, 'normalized digest still covers deterministic file hashes');
});
