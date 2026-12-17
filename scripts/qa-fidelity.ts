/**
 * Deterministic fidelity QA report and proof-asset generator for pxs-gen/2.0.
 *
 * Compiles one or more bundles, summarizes structural diagnostics and distinct
 * frame hashes per action, and optionally emits contact-sheet PNGs and GIFs.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import {
  PRESET_ACTION_IDS,
  canonicalStringify,
  createHumanoid64WhiteboxBundle,
  hashBytes,
  type V2Bundle,
} from '../packages/protocol/src/index.ts';
import { compileV2Bundle } from '../packages/pixel/src/index.ts';
import type { StructuralDiagnostic, V2Character } from '../packages/pixel/src/index.ts';
import { encodePng } from '../packages/workspace/src/png.ts';
import { encodeGif } from '../packages/workspace/src/gif.ts';

export const QA_SCHEMA = 'pxs-gen/qa/1' as const;
const SCALE = 4;
const GUTTER = 4;
const SHEET_BACKGROUND = [0x14, 0x18, 0x24] as const;

const DIAGNOSTIC_CODES: readonly StructuralDiagnostic['code'][] = [
  'EDGE_OVERFLOW',
  'ANCHOR_DRIFT',
  'LAYER_CLIPPING',
  'DETACHED_LIMB',
  'POSE_MISSING',
  'EMPTY_FRAME',
];

export interface QaActionSummary {
  frameCount: number;
  uniqueFrameHashes: number;
  errors: number;
  warnings: number;
  codes: Record<string, number>;
}

export interface QaBundleSummary {
  bundleId: string;
  actionLib: string;
  contentHash: string;
  actionCount: number;
  frameCount: number;
  brokenActions: string[];
  errorCount: number;
  warningCount: number;
  poseMissingCount: number;
  overflowCount: number;
  perAction: Record<string, QaActionSummary>;
}

export interface QaReport {
  schema: typeof QA_SCHEMA;
  strict: boolean;
  ok: boolean;
  bundles: QaBundleSummary[];
}

export interface CompileSummaryOptions {
  facing?: 'e' | 'w';
}

export function summarizeCharacter(
  character: V2Character,
  bundleId: string,
  actionLib: string,
  contentHash: string = character.contentHash,
): QaBundleSummary {
  const perAction: Record<string, QaActionSummary> = {};
  const actionIds = Object.keys(character.frames);
  let totalFrames = 0;
  const brokenActions: string[] = [];

  for (const actionId of actionIds) {
    const frames = character.frames[actionId]!.frames;
    totalFrames += frames.length;
    const hashes = new Set<string>();
    for (const frame of frames) hashes.add(hashBytes(frame.rgba));
    const codes: Record<string, number> = {};
    for (const code of DIAGNOSTIC_CODES) codes[code] = 0;
    let errors = 0;
    let warnings = 0;
    for (const diagnostic of character.diagnostics) {
      if (diagnostic.actionId !== actionId) continue;
      codes[diagnostic.code] = (codes[diagnostic.code] ?? 0) + 1;
      if (diagnostic.severity === 'error') errors += 1;
      else warnings += 1;
    }
    if (errors > 0) brokenActions.push(actionId);
    perAction[actionId] = {
      frameCount: frames.length,
      uniqueFrameHashes: hashes.size,
      errors,
      warnings,
      codes,
    };
  }

  let errorCount = 0;
  let warningCount = 0;
  let poseMissingCount = 0;
  let overflowCount = 0;
  for (const diagnostic of character.diagnostics) {
    if (diagnostic.severity === 'error') errorCount += 1;
    else warningCount += 1;
    if (diagnostic.code === 'POSE_MISSING') poseMissingCount += 1;
    if (diagnostic.code === 'EDGE_OVERFLOW') overflowCount += 1;
  }

  return {
    bundleId,
    actionLib,
    contentHash,
    actionCount: actionIds.length,
    frameCount: totalFrames,
    brokenActions,
    errorCount,
    warningCount,
    poseMissingCount,
    overflowCount,
    perAction,
  };
}

export function summarizeBundle(bundle: V2Bundle, options: CompileSummaryOptions = {}): QaBundleSummary {
  const { character } = compileV2Bundle(bundle, {
    facing: options.facing === 'w' ? 'w' : 'e',
    hideEquipment: false,
  });
  return summarizeCharacter(character, bundle.id, character.actionLib, character.contentHash);
}

export function strictGatePasses(bundles: readonly QaBundleSummary[]): boolean {
  for (const bundle of bundles) {
    if (bundle.errorCount > 0 || bundle.poseMissingCount > 0 || bundle.overflowCount > 0) return false;
    for (const presetId of PRESET_ACTION_IDS) {
      const action = bundle.perAction[presetId];
      if (!action || action.uniqueFrameHashes < 2) return false;
    }
  }
  return true;
}

export function buildQaReport(
  bundles: readonly { bundle: V2Bundle }[],
  options: { strict?: boolean; facing?: 'e' | 'w' } = {},
): QaReport {
  const summaries = bundles.map(({ bundle }) => summarizeBundle(bundle, options));
  const strict = options.strict === true;
  return {
    schema: QA_SCHEMA,
    strict,
    ok: strictGatePasses(summaries),
    bundles: summaries,
  };
}

/** Compose frames left-to-right at `scale` on #141824 with a 4px gutter. */
export function contactSheetPixels(
  frames: readonly (Uint8Array | Uint8ClampedArray)[],
  scale: number = SCALE,
  gutter: number = GUTTER,
): { width: number; height: number; rgba: Uint8Array } {
  if (frames.length === 0) throw new Error('contact sheet requires at least one frame');
  const tile = 64 * scale;
  const width = frames.length * tile + (frames.length - 1) * gutter;
  const height = tile;
  const rgba = new Uint8Array(width * height * 4);
  for (let offset = 0; offset < rgba.length; offset += 4) {
    rgba[offset] = SHEET_BACKGROUND[0];
    rgba[offset + 1] = SHEET_BACKGROUND[1];
    rgba[offset + 2] = SHEET_BACKGROUND[2];
    rgba[offset + 3] = 255;
  }
  for (let index = 0; index < frames.length; index += 1) {
    const frame = frames[index]!;
    const originX = index * (tile + gutter);
    for (let sy = 0; sy < 64; sy += 1) {
      for (let sx = 0; sx < 64; sx += 1) {
        const source = (sy * 64 + sx) * 4;
        const alpha = frame[source + 3]!;
        if (alpha === 0) continue;
        for (let dy = 0; dy < scale; dy += 1) {
          for (let dx = 0; dx < scale; dx += 1) {
            const target = ((sy * scale + dy) * width + originX + sx * scale + dx) * 4;
            if (alpha === 255) {
              rgba[target] = frame[source]!;
              rgba[target + 1] = frame[source + 1]!;
              rgba[target + 2] = frame[source + 2]!;
            } else {
              const inverse = 255 - alpha;
              rgba[target] = Math.round((frame[source]! * alpha + rgba[target]! * inverse) / 255);
              rgba[target + 1] = Math.round((frame[source + 1]! * alpha + rgba[target + 1]! * inverse) / 255);
              rgba[target + 2] = Math.round((frame[source + 2]! * alpha + rgba[target + 2]! * inverse) / 255);
            }
            rgba[target + 3] = 255;
          }
        }
      }
    }
  }
  return { width, height, rgba };
}

function actionGifPixels(frames: readonly (Uint8Array | Uint8ClampedArray)[]): Uint8ClampedArray[] {
  return frames.map((frame) => {
    const { rgba } = contactSheetPixels([frame], SCALE, 0);
    return new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.byteLength);
  });
}

interface CliOptions {
  bundles: string[];
  facing: 'e' | 'w';
  out: string | null;
  json: string | null;
  sheets: string[];
  gifs: string[];
  strict: boolean;
}

class UsageError extends Error {}

function parseIdList(value: string | undefined, flag: string): string[] {
  if (value === undefined || value.startsWith('--')) throw new UsageError(`missing value for ${flag}`);
  const ids = value.split(',').map((entry) => entry.trim()).filter((entry) => entry.length > 0);
  if (ids.length === 0) throw new UsageError(`${flag} requires at least one action id`);
  return ids;
}

function parseArgs(argv: readonly string[]): CliOptions {
  const options: CliOptions = {
    bundles: [],
    facing: 'e',
    out: null,
    json: null,
    sheets: [],
    gifs: [],
    strict: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index]!;
    const next = (): string => {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith('--')) throw new UsageError(`missing value for ${flag}`);
      index += 1;
      return value;
    };
    switch (flag) {
      case '--bundle':
        options.bundles.push(next());
        break;
      case '--facing': {
        const value = next();
        if (value !== 'e' && value !== 'w') throw new UsageError('--facing must be "e" or "w"');
        options.facing = value;
        break;
      }
      case '--out':
        options.out = next();
        break;
      case '--json':
        options.json = next();
        break;
      case '--sheets':
        options.sheets = parseIdList(next(), '--sheets');
        break;
      case '--gifs':
        options.gifs = parseIdList(next(), '--gifs');
        break;
      case '--strict':
        options.strict = true;
        break;
      default:
        throw new UsageError(`unknown option "${flag}"`);
    }
  }
  if (options.bundles.length === 0) throw new UsageError('at least one --bundle is required');
  if ((options.sheets.length > 0 || options.gifs.length > 0) && options.out === null) {
    throw new UsageError('--sheets and --gifs require --out <dir>');
  }
  return options;
}

function loadBundle(spec: string): V2Bundle {
  if (spec === 'whitebox') return createHumanoid64WhiteboxBundle();
  const path = spec.endsWith('.json') ? resolve(spec) : join(resolve(spec), 'character.json');
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    throw new UsageError(`cannot read bundle "${spec}" (${path}): ${error instanceof Error ? error.message : String(error)}`);
  }
  try {
    return JSON.parse(text) as V2Bundle;
  } catch (error) {
    throw new UsageError(`bundle "${spec}" is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function writeFile(path: string, bytes: Uint8Array | string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
}

export function runQaCli(argv: readonly string[]): number {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    if (error instanceof UsageError) {
      process.stderr.write(`qa-fidelity: ${error.message}\n`);
      return 2;
    }
    throw error;
  }

  const entries: Array<{ bundle: V2Bundle; character: V2Character }> = [];
  try {
    for (const spec of options.bundles) {
      const bundle = loadBundle(spec);
      const { character } = compileV2Bundle(bundle, {
        facing: options.facing,
        hideEquipment: false,
      });
      entries.push({ bundle, character });
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    process.stderr.write(`qa-fidelity: ${detail}\n`);
    return 2;
  }

  for (const { bundle, character } of entries) {
    for (const actionId of [...options.sheets, ...options.gifs]) {
      if (!Object.hasOwn(character.frames, actionId)) {
        process.stderr.write(`qa-fidelity: unknown action "${actionId}" for bundle "${bundle.id}"\n`);
        return 2;
      }
    }
  }

  if (options.out !== null) {
    const outputs = new Set<string>();
    for (const { bundle } of entries) {
      for (const actionId of options.sheets) {
        const target = resolve(options.out, `contact-sheet-${bundle.id}-${actionId}.png`);
        if (outputs.has(target)) {
          process.stderr.write(`qa-fidelity: duplicate output path "${target}"\n`);
          return 2;
        }
        outputs.add(target);
      }
      for (const actionId of options.gifs) {
        const target = resolve(options.out, `${bundle.id}-${actionId}.gif`);
        if (outputs.has(target)) {
          process.stderr.write(`qa-fidelity: duplicate output path "${target}"\n`);
          return 2;
        }
        outputs.add(target);
      }
    }
  }

  const summaries = entries.map(({ bundle, character }) =>
    summarizeCharacter(character, bundle.id, character.actionLib, character.contentHash));
  const report: QaReport = {
    schema: QA_SCHEMA,
    strict: options.strict,
    ok: strictGatePasses(summaries),
    bundles: summaries,
  };

  if (options.out !== null) {
    for (const [entryIndex, { character }] of entries.entries()) {
      const summary = report.bundles[entryIndex]!;
      for (const actionId of options.sheets) {
        const frames = character.frames[actionId]!.frames;
        const sheet = contactSheetPixels(frames.map((frame) => frame.rgba));
        const png = encodePng(sheet.width, sheet.height, sheet.rgba);
        writeFile(join(options.out, `contact-sheet-${summary.bundleId}-${actionId}.png`), png);
      }
      for (const actionId of options.gifs) {
        const frames = character.frames[actionId]!.frames;
        const tiles = actionGifPixels(frames.map((frame) => frame.rgba));
        const gif = encodeGif(
          tiles.map((rgba, index) => ({ rgba, delayMs: frames[index]!.durationMs })),
          64 * SCALE,
          64 * SCALE,
        );
        writeFile(join(options.out, `${summary.bundleId}-${actionId}.gif`), gif);
      }
    }
  }

  const text = `${canonicalStringify(report)}\n`;
  if (options.json !== null) writeFile(options.json, text);
  process.stdout.write(text);
  if (options.strict && !report.ok) return 1;
  return 0;
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : '';
if (invokedPath !== '' && import.meta.url === pathToFileURL(invokedPath).href) {
  process.exitCode = runQaCli(process.argv.slice(2));
}
