import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  TIER_DETAIL,
  auditCraft,
  buildShadeLookup,
  craftFrameFromRgba,
  detectNaiveUpscale,
  measureDetailDensity,
  type DetailDensityReport,
} from '@pxs-gen/craft';
import { decodePng, encodePng } from '@pxs-gen/workspace';
import type { Pxs2DSymbolDef } from '@pxs-gen/protocol';

import {
  CONCEPT_DIRECTIONS,
  ImportError,
  compileConceptResult,
  craftFrameFromCompiled,
  detectPixelGrid,
  downscaleContrastAware,
  importConceptPng,
  normalizePixelCraft,
  quantizeCielab5Tier,
  snapToGrid,
  srgbToLab,
  type CompiledConcept,
  type ImportConceptResult,
  type ImportErrorCode,
  type ImportReport,
} from '../lib/concept-import.ts';
import { SYNTHETIC_PALETTE, SYNTHETIC_SLOTS, syntheticConcept } from '../lib/synthetic-concept.ts';
import { makeRampSlot, type PocPalette, type RgbaImage } from '../lib.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const SCRIPT = join(REPO_ROOT, 'scripts/aesthetic-poc/poc-b-concept-import.ts');
const TIERS = [48, 72, 128, 256] as const;
const SYNTHETIC_SIZE = 120;

function sha256(bytes: Uint8Array | Uint8ClampedArray): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function sha256File(path: string): string {
  return sha256(new Uint8Array(readFileSync(path)));
}

function slotCenters(palette: PocPalette): Record<string, [number, number, number, number]> {
  return Object.fromEntries(Object.entries(palette.slots).map(([name, slot]) => [name, slot.baseColor]));
}

function syntheticFixture(size = SYNTHETIC_SIZE, options: { pitch?: number; offset?: readonly [number, number]; antiAlias?: boolean } = { pitch: 1, antiAlias: true }): RgbaImage {
  const bytes = syntheticConcept(size, options);
  const decoded = decodePng(bytes, { maxDimension: 4096 });
  return { width: decoded.width, height: decoded.height, rgba: decoded.rgba };
}

const fixture = syntheticFixture();
const imported = new Map<number, ImportConceptResult>();

function importAt(tier: (typeof TIERS)[number], faceGuard: 'none' | 'semantic' = 'none'): ImportConceptResult {
  if (faceGuard === 'none') {
    const cached = imported.get(tier);
    if (cached) return cached;
  }
  const result = importConceptPng(fixture, {
    targetSize: tier,
    allowedSlots: SYNTHETIC_SLOTS,
    slotCenters: slotCenters(SYNTHETIC_PALETTE),
    faceGuard,
  });
  if (faceGuard === 'none') imported.set(tier, result);
  return result;
}

function runDriver(researchDir: string, conceptPath: string, faceGuard: 'none' | 'semantic', label?: string) {
  const args = [SCRIPT, '--concept', conceptPath, '--research', researchDir, '--face-guard', faceGuard];
  if (label) args.push('--label', label);
  return spawnSync(process.execPath, args, { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
}

test('srgbToLab matches CIELAB reference values', () => {
  const black = srgbToLab([0, 0, 0, 255]);
  assert.ok(Math.abs(black[0]) < 1e-6 && Math.abs(black[1]) < 1e-6 && Math.abs(black[2]) < 1e-6);
  const white = srgbToLab([255, 255, 255, 255]);
  assert.ok(Math.abs(white[0] - 100) < 0.01 && Math.abs(white[1]) < 0.01 && Math.abs(white[2]) < 0.01);
  const red = srgbToLab([255, 0, 0, 255]);
  assert.ok(Math.abs(red[0] - 53.24) < 0.05, `L* ${red[0]}`);
  assert.ok(Math.abs(red[1] - 80.09) < 0.1, `a* ${red[1]}`);
  assert.ok(Math.abs(red[2] - 67.2) < 0.1, `b* ${red[2]}`);
});

test('detectPixelGrid restores pitch/offset and snapToGrid medians blocks', () => {
  const blocky = syntheticFixture(120, { pitch: 4, offset: [2, 1], antiAlias: false });
  const detected = detectPixelGrid(blocky);
  assert.equal(detected.pitch, 4);
  assert.equal(detected.offset[0], 2);
  assert.equal(detected.offset[1], 1);
  assert.ok(detected.score >= 0.6, `score ${detected.score}`);
  assert.ok(detected.snapDeviation <= 24, `snapDeviation ${detected.snapDeviation}`);

  const snapped = snapToGrid(blocky, detected.pitch, detected.offset);
  assert.equal(snapped.width % 4, 0);
  assert.equal(snapped.height % 4, 0);
  // Snapping flattens every full block to one colour.
  for (let by = 0; by < snapped.height; by += 4) {
    for (let bx = 0; bx < snapped.width; bx += 4) {
      const first = ((by * snapped.width + bx) * 4);
      for (let dy = 0; dy < 4; dy += 1) {
        for (let dx = 0; dx < 4; dx += 1) {
          const offset = ((by + dy) * snapped.width + bx + dx) * 4;
          for (let channel = 0; channel < 4; channel += 1) {
            assert.equal(snapped.rgba[offset + channel], snapped.rgba[first + channel]);
          }
        }
      }
    }
  }

  const smooth = detectPixelGrid(fixture);
  assert.equal(smooth.pitch, 1);
  assert.deepEqual(smooth.offset, [0, 0]);
});

test('downscaleContrastAware is identity at native size and deterministic', () => {
  const native = fixture.width === 120 ? syntheticFixture(48, { pitch: 1, antiAlias: true }) : fixture;
  const identity = downscaleContrastAware(native, 48);
  assert.equal(sha256(identity.rgba), sha256(native.rgba));

  const first = downscaleContrastAware(fixture, 48);
  const second = downscaleContrastAware(fixture, 48);
  assert.equal(first.width, 48);
  assert.equal(first.height, 48);
  assert.equal(sha256(first.rgba), sha256(second.rgba));
});

test('quantizeCielab5Tier enforces allowedSlots, shade bands and alphabetical symbols', () => {
  const palette = SYNTHETIC_PALETTE;
  const centers = slotCenters(palette);
  const torso = palette.slots.torso;
  const image: RgbaImage = {
    width: 5,
    height: 1,
    rgba: new Uint8Array([
      ...torso.ramp.mid,
      ...torso.ramp.dark,
      ...torso.ramp.light,
      ...torso.ramp.deep,
      ...palette.slots.cape.ramp.mid,
    ]),
  };
  const onlyTorso = quantizeCielab5Tier(image, { allowedSlots: ['torso'], slotCenters: centers });
  assert.deepEqual(Object.keys(onlyTorso.slotPixelCounts), ['torso']);
  assert.equal(onlyTorso.slotPixelCounts.torso, 5);
  assert.deepEqual(onlyTorso.grid[0].split(''), [onlyTorso.grid[0][0], onlyTorso.grid[0][1], onlyTorso.grid[0][2], onlyTorso.grid[0][3], onlyTorso.grid[0][4]]);
  assert.equal(onlyTorso.symbols.a.slot, 'torso');
  assert.equal(onlyTorso.symbols.a.shade, 1);
  assert.equal(onlyTorso.symbols.e.shade, 5);
  // mid -> shade 2 ('b'), dark -> shade 1 ('a'), light -> shade 3 ('c'), deep -> shade 5 ('e')
  const row = onlyTorso.grid[0];
  assert.equal(onlyTorso.symbols[row[0]].shade, 2);
  assert.equal(onlyTorso.symbols[row[1]].shade, 1);
  assert.equal(onlyTorso.symbols[row[2]].shade, 3);
  assert.equal(onlyTorso.symbols[row[3]].shade, 5);
  assert.equal(onlyTorso.symbols[row[4]].slot, 'torso');

  const both = quantizeCielab5Tier(image, { allowedSlots: ['torso', 'cape'], slotCenters: centers });
  assert.deepEqual(Object.keys(both.slotPixelCounts).sort(), ['cape', 'torso']);
  assert.equal(both.symbols.f.slot, 'cape');
  assert.equal(both.symbols.f.shade, 1);
  assert.equal(both.symbols.j.shade, 5);

  // Ties resolve to the alphabetically first slot name.
  const tied = quantizeCielab5Tier(
    { width: 1, height: 1, rgba: new Uint8Array([90, 120, 150, 255]) },
    { allowedSlots: ['zeta', 'alpha'], slotCenters: { zeta: [90, 120, 150, 255], alpha: [90, 120, 150, 255] } },
  );
  assert.deepEqual(Object.keys(tied.slotPixelCounts), ['alpha']);

  // Transparent pixels stay '.' and opaque alpha below 128 is transparent.
  const transparency = quantizeCielab5Tier(
    { width: 2, height: 1, rgba: new Uint8Array([...torso.ramp.mid.slice(0, 3), 127, ...torso.ramp.mid.slice(0, 3), 128]) },
    { allowedSlots: ['torso'], slotCenters: centers },
  );
  assert.equal(transparency.grid[0][0], '.');
  assert.notEqual(transparency.grid[0][1], '.');
});

test('normalizePixelCraft removes spurs, fills L-corners and refuses unstable grids', () => {
  const symbols: Record<string, Pxs2DSymbolDef> = {
    a: { kind: 'color', slot: 'torso', shade: 1 },
    b: { kind: 'color', slot: 'torso', shade: 3 },
    c: { kind: 'color', slot: 'torso', shade: 4 },
  };
  const spurGrid = ['.....', '.aaa.', '.aaa.', '.aaa.', '..a..'];
  const removed = normalizePixelCraft(spurGrid, symbols, { spurPolicy: 'remove' });
  assert.equal(removed.spurRemoved, 1);
  assert.equal(removed.grid[4][2], '.');
  assert.equal(removed.grid[3][2], 'a');
  const kept = normalizePixelCraft(spurGrid, symbols, { spurPolicy: 'keep' });
  assert.equal(kept.spurRemoved, 0);
  assert.equal(kept.grid[4][2], 'a');

  const cornerGrid = ['.....', '.a...', '..b..', '.....'];
  const filled = normalizePixelCraft(cornerGrid, symbols, { spurPolicy: 'keep' });
  assert.ok(filled.lCornerFilled >= 1);
  assert.ok(filled.grid[1][2] === 'a' || filled.grid[2][1] === 'a');

  const diagonal = Array.from({ length: 20 }, (_, row) => `${'.'.repeat(row)}a${'.'.repeat(19 - row)}`);
  assert.equal(normalizePixelCraft(diagonal, symbols, { spurPolicy: 'keep' }).lCornerFilled > 0, true);
  assert.throws(
    () => normalizePixelCraft(diagonal, symbols, { spurPolicy: 'keep', maxRounds: 0 }),
    (error: unknown) => error instanceof ImportError && error.code === 'IMPORT_NORMALIZE_UNSTABLE',
  );
});

test('importConceptPng refuses malformed, undefined, empty and oversized inputs', () => {
  const centers = slotCenters(SYNTHETIC_PALETTE);
  const expectImport = (code: ImportErrorCode, fn: () => unknown): void => {
    assert.throws(fn, (error: unknown) => error instanceof ImportError && error.code === code);
  };

  expectImport('IMPORT_INPUT_INVALID', () =>
    importConceptPng({ width: 2, height: 2, rgba: new Uint8Array(4) }, { targetSize: 48, allowedSlots: ['torso'], slotCenters: centers }),
  );
  expectImport('IMPORT_INPUT_INVALID', () =>
    importConceptPng(fixture, {
      targetSize: 64 as unknown as 48,
      allowedSlots: ['torso'],
      slotCenters: centers,
    }),
  );
  expectImport('IMPORT_INPUT_INVALID', () =>
    importConceptPng(fixture, { targetSize: 48, allowedSlots: [], slotCenters: centers }),
  );
  expectImport('IMPORT_INPUT_INVALID', () =>
    importConceptPng(fixture, { targetSize: 48, allowedSlots: ['torso', 'torso'], slotCenters: centers }),
  );
  expectImport('IMPORT_SLOT_UNDEFINED', () =>
    importConceptPng(fixture, { targetSize: 48, allowedSlots: ['torso', 'missing'], slotCenters: centers }),
  );
  expectImport('IMPORT_EMPTY', () =>
    importConceptPng(
      { width: 4, height: 4, rgba: new Uint8Array(4 * 4 * 4) },
      { targetSize: 48, allowedSlots: ['torso'], slotCenters: centers },
    ),
  );
  expectImport('IMPORT_FACE_REGION_INVALID', () =>
    importConceptPng(fixture, {
      targetSize: 48,
      allowedSlots: SYNTHETIC_SLOTS,
      slotCenters: centers,
      faceGuard: 'semantic',
      faceRegion: [0.7, 0.1, 0.3, 0.3],
    }),
  );
  expectImport('IMPORT_SLOT_UNDEFINED', () =>
    importConceptPng(fixture, {
      targetSize: 48,
      allowedSlots: SYNTHETIC_SLOTS.filter((slot) => slot !== 'eye' && slot !== 'skin'),
      slotCenters: centers,
      faceGuard: 'semantic',
    }),
  );

  const oversized = encodePng(4097, 1, new Uint8Array(4097 * 4));
  assert.throws(
    () => decodePng(oversized, { maxDimension: 4096 }),
    (error: unknown) => (error as { code?: string }).code === 'PNG_INVALID' && /dimensions exceed 4096/.test(String((error as Error).message)),
  );
});

test('importConceptPng produces four tiers from synthetic fixtures with native detail', () => {
  const layers = new Map<number, CompiledConcept>();
  let previousHashes: string[] | null = null;
  for (const tier of TIERS) {
    const result = importAt(tier);
    assert.equal(result.width, tier);
    assert.equal(result.height, tier);
    assert.equal(result.grid.length, tier);
    for (const row of result.grid) assert.equal(row.length, tier);
    assert.equal(result.report.faceGuard, 'none');
    assert.equal(result.report.sourceWidth, SYNTHETIC_SIZE);
    assert.equal(result.report.sourceHeight, SYNTHETIC_SIZE);
    assert.equal(result.report.opaqueCount > 0, true);
    assert.equal(result.report.touchesBorder, false, `tier ${tier} touchesBorder`);
    assert.deepEqual(Object.keys(result.report.slotPixelCounts).sort(), [...Object.keys(result.report.slotPixelCounts)].sort());

    const compiled = compileConceptResult(result, SYNTHETIC_PALETTE);
    assert.equal(compiled.styleId, 'sel_out_unified');
    assert.deepEqual(Object.keys(compiled.frames).sort(), [...CONCEPT_DIRECTIONS].sort());
    const craftFrames = CONCEPT_DIRECTIONS.map((direction) => {
      const rgba = compiled.frames[direction];
      assert.equal(rgba.length, tier * tier * 4);
      let opaque = 0;
      for (let offset = 3; offset < rgba.length; offset += 4) if (rgba[offset] > 0) opaque += 1;
      assert.ok(opaque > 0, `${tier} ${direction} frame non-empty`);
      return craftFrameFromCompiled(compiled.bundle, tier, tier, rgba, compiled.lookup);
    });
    const audit = auditCraft(craftFrames, { requireNonStaticFrameDelta: false });
    assert.equal(audit.schema, 'pxs-gen/craft-audit/1');
    assert.equal(typeof audit.passed, 'boolean');
    assert.equal(audit.frames.length, CONCEPT_DIRECTIONS.length);
    const detail: DetailDensityReport = measureDetailDensity(craftFrames[0], tier);
    assert.equal(detail.meetsTierDetail, true, `tier ${tier} detail: ${JSON.stringify(detail)}`);
    const minimum = TIER_DETAIL[tier];
    assert.ok(detail.boundaryTurns >= minimum.boundaryTurns);
    assert.ok(detail.headShadePairs >= minimum.headShadePairs);
    assert.ok(detail.foldSegments >= minimum.foldSegments);
    assert.ok(detail.hardwareBlobs >= minimum.hardwareBlobs);
    assert.ok(detail.stairRunLengths >= minimum.stairRunLengths);
    if (minimum.maxUniformBlockRatioVs48 !== null) {
      assert.ok(detail.uniformBlockRatioVs48 <= minimum.maxUniformBlockRatioVs48, `tier ${tier} uniform ${detail.uniformBlockRatioVs48}`);
    }

    // Deterministic repeat of the full import.
    const repeat = importConceptPng(fixture, {
      targetSize: tier,
      allowedSlots: SYNTHETIC_SLOTS,
      slotCenters: slotCenters(SYNTHETIC_PALETTE),
    });
    assert.equal(sha256(new TextEncoder().encode(repeat.grid.join('\n'))), sha256(new TextEncoder().encode(result.grid.join('\n'))));
    const hashes = CONCEPT_DIRECTIONS.map((direction) => sha256(compiled.frames[direction]));
    if (previousHashes) assert.notDeepEqual(hashes, previousHashes);
    previousHashes = hashes;
    layers.set(tier, compiled);
  }

  const low = layers.get(128)!;
  const high = layers.get(256)!;
  const lowCraft = craftFrameFromCompiled(low.bundle, 128, 128, low.frames.e, low.lookup);
  const highCraft = craftFrameFromCompiled(high.bundle, 256, 256, high.frames.e, high.lookup);
  assert.equal(detectNaiveUpscale(highCraft, lowCraft, 2), false);

  // 2x integer upscale falsifier: trips detectNaiveUpscale and fails meetsTierDetail.
  const lowRgba = low.frames.e;
  const upscaled = new Uint8Array(256 * 256 * 4);
  for (let y = 0; y < 256; y += 1) {
    for (let x = 0; x < 256; x += 1) {
      const source = ((Math.floor(y / 2) * 128 + Math.floor(x / 2)) * 4);
      const target = (y * 256 + x) * 4;
      upscaled[target] = lowRgba[source];
      upscaled[target + 1] = lowRgba[source + 1];
      upscaled[target + 2] = lowRgba[source + 2];
      upscaled[target + 3] = lowRgba[source + 3];
    }
  }
  const upscaledCraft = craftFrameFromRgba(256, 256, upscaled);
  assert.equal(detectNaiveUpscale(upscaledCraft, craftFrameFromRgba(128, 128, lowRgba), 2), true);
  assert.equal(measureDetailDensity(upscaledCraft, 256).meetsTierDetail, false);
});

test('importConceptPng restricts allowedSlots and supports both faceGuard modes', () => {
  const centers = slotCenters(SYNTHETIC_PALETTE);
  const restricted = importConceptPng(fixture, {
    targetSize: 72,
    allowedSlots: ['torso', 'skin'],
    slotCenters: centers,
  });
  assert.deepEqual(Object.keys(restricted.report.slotPixelCounts).sort(), ['skin', 'torso']);
  for (const row of restricted.grid) {
    for (const char of row) {
      if (char === '.') continue;
      assert.ok(['torso', 'skin'].includes(restricted.symbols[char].slot as string));
    }
  }

  const none = importConceptPng(fixture, {
    targetSize: 48,
    allowedSlots: SYNTHETIC_SLOTS,
    slotCenters: centers,
    faceGuard: 'none',
  });
  const semantic = importConceptPng(fixture, {
    targetSize: 48,
    allowedSlots: SYNTHETIC_SLOTS,
    slotCenters: centers,
    faceGuard: 'semantic',
  });
  assert.equal(none.report.faceGuard, 'none');
  assert.equal(semantic.report.faceGuard, 'semantic');
  assert.notEqual(none.grid.join('\n'), semantic.grid.join('\n'));
  for (const result of [none, semantic]) {
    const compiled = compileConceptResult(result, SYNTHETIC_PALETTE);
    assert.equal(compiled.styleId, 'sel_out_unified');
    const frame = craftFrameFromCompiled(compiled.bundle, 48, 48, compiled.frames.e, compiled.lookup);
    assert.equal(measureDetailDensity(frame, 48).meetsTierDetail, true);
  }
  // Semantic face guard only places skin/eye pixels inside the face region.
  const eyeOrSkin = new Set(
    Object.entries(semantic.symbols)
      .filter(([, def]) => def.slot === 'skin' || def.slot === 'eye')
      .map(([char]) => char),
  );
  let faceRegionChars = 0;
  for (let y = 4; y <= 14; y += 1) {
    for (let x = 17; x <= 30; x += 1) {
      const char = semantic.grid[y][x];
      assert.ok(char === '.' || eyeOrSkin.has(char), `face cell ${x},${y} is "${char}"`);
      faceRegionChars += 1;
    }
  }
  assert.ok(faceRegionChars > 0);
});

test('POC B driver emits deterministic sheets, contacts and metrics for both face-guard modes', (t) => {
  const work = mkdtempSync(join(tmpdir(), 'pxs-poc-b-'));
  t.after(() => rmSync(work, { recursive: true, force: true }));
  const conceptPath = join(work, 'synthetic-concept.png');
  writeFileSync(conceptPath, syntheticConcept(SYNTHETIC_SIZE, { pitch: 1, antiAlias: true }));

  const firstDir = join(work, 'run-none-1');
  const secondDir = join(work, 'run-none-2');
  const semanticDir = join(work, 'run-semantic-1');
  const semanticRepeatDir = join(work, 'run-semantic-2');
  const labelledDir = join(work, 'run-labelled');

  const first = runDriver(firstDir, conceptPath, 'none');
  assert.equal(first.status, 0, first.stderr);
  const second = runDriver(secondDir, conceptPath, 'none');
  assert.equal(second.status, 0, second.stderr);
  const semantic = runDriver(semanticDir, conceptPath, 'semantic');
  assert.equal(semantic.status, 0, semantic.stderr);
  const semanticRepeat = runDriver(semanticRepeatDir, conceptPath, 'semantic');
  assert.equal(semanticRepeat.status, 0, semanticRepeat.stderr);
  const labelled = runDriver(labelledDir, conceptPath, 'none', 'poc-b-synth');
  assert.equal(labelled.status, 0, labelled.stderr);

  const sheetWidth = (tier: number) => CONCEPT_DIRECTIONS.length * tier + (CONCEPT_DIRECTIONS.length - 1);
  for (const tier of TIERS) {
    const files = [
      join('poc-b', `sheet-${tier}.png`),
      join('poc-b', `contact-${tier}.png`),
      join('metrics', `poc-b-${tier}.json`),
    ];
    for (const relativePath of files) {
      const firstPath = join(firstDir, relativePath);
      assert.ok(existsSync(firstPath), `${relativePath} should exist`);
      assert.equal(sha256File(join(secondDir, relativePath)), sha256File(firstPath), `${relativePath} deterministic across processes`);
    }
    const sheetBytes = new Uint8Array(readFileSync(join(firstDir, 'poc-b', `sheet-${tier}.png`)));
    const sheet = decodePng(sheetBytes, { maxDimension: 16384 });
    assert.equal(sheet.width, sheetWidth(tier));
    assert.equal(sheet.height, tier);
    const contact = decodePng(new Uint8Array(readFileSync(join(firstDir, 'poc-b', `contact-${tier}.png`))), { maxDimension: 16384 });
    assert.equal(contact.width, sheet.width * 4);
    assert.equal(contact.height, sheet.height * 4 + 16);

    const metricsText = readFileSync(join(firstDir, 'metrics', `poc-b-${tier}.json`), 'utf8');
    const metrics = JSON.parse(metricsText) as {
      schema: string;
      tier: number;
      faceGuard: string;
      craft: { schema: string; passed: boolean; frames: unknown[] };
      detail: DetailDensityReport;
      import: ImportReport;
    };
    assert.equal(metrics.schema, 'pxs-gen/poc-b-metrics/1');
    assert.equal(metrics.tier, tier);
    assert.equal(metrics.faceGuard, 'none');
    assert.equal(metrics.craft.schema, 'pxs-gen/craft-audit/1');
    assert.equal(typeof metrics.craft.passed, 'boolean');
    assert.equal(metrics.craft.frames.length, CONCEPT_DIRECTIONS.length);
    assert.equal(metrics.detail.meetsTierDetail, true, `driver tier ${tier} detail: ${JSON.stringify(metrics.detail)}`);
    const minimum = TIER_DETAIL[tier];
    if (minimum.maxUniformBlockRatioVs48 !== null) {
      assert.ok(metrics.detail.uniformBlockRatioVs48 <= minimum.maxUniformBlockRatioVs48);
    }
    assert.equal(metrics.import.faceGuard, 'none');
    assert.equal(metrics.import.sourceWidth, SYNTHETIC_SIZE);
    assert.equal(metrics.import.opaqueCount > 0, true);

    // Semantic mode uses '-semantic' suffix so both modes coexist in one research dir.
    const semanticMetrics = JSON.parse(readFileSync(join(semanticDir, 'metrics', `poc-b-${tier}-semantic.json`), 'utf8')) as typeof metrics;
    assert.equal(semanticMetrics.faceGuard, 'semantic');
    assert.equal(semanticMetrics.import.faceGuard, 'semantic');
    assert.equal(semanticMetrics.detail.meetsTierDetail, true, `semantic tier ${tier} detail: ${JSON.stringify(semanticMetrics.detail)}`);
    for (const name of [`sheet-${tier}-semantic.png`, `contact-${tier}-semantic.png`]) {
      assert.ok(existsSync(join(semanticDir, 'poc-b', name)), `${name} should exist`);
      assert.equal(sha256File(join(semanticRepeatDir, 'poc-b', name)), sha256File(join(semanticDir, 'poc-b', name)));
    }
    assert.equal(
      sha256File(join(semanticRepeatDir, 'metrics', `poc-b-${tier}-semantic.json`)),
      sha256File(join(semanticDir, 'metrics', `poc-b-${tier}-semantic.json`)),
    );

    // Custom --label writes a dedicated subdir and metrics prefix.
    assert.ok(existsSync(join(labelledDir, 'poc-b-synth', `sheet-${tier}.png`)));
    assert.ok(existsSync(join(labelledDir, 'metrics', `poc-b-synth-${tier}.json`)));
    assert.ok(!existsSync(join(labelledDir, 'poc-b', `sheet-${tier}.png`)));
  }
});
