/**
 * Hand-run authoring script for the committed synthetic golden snapshots.
 * Never runs under `npm test`; rewrites only `fixtures/synthetic/{golden,meta}`.
 */

import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { compilePixelCharacter } from '@pxs-gen/pixel';
import type { PxsShading2DExtension } from '@pxs-gen/protocol';

import { migrateLegacyCharacter } from '../src/migrate.ts';
import { legacyInputFor, loadLegacyAssets } from './legacy-assets.ts';
import { encodePng } from './png.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const SYNTHETIC_ROOT = resolve(HERE, '../fixtures/synthetic');
const LEGACY_ROOT = join(SYNTHETIC_ROOT, 'legacy');
const RECIPE_IDS = ['ember_scout', 'titan_golem', 'sticker_sprite', 'selout_dryad'];

function sha256(value: string | Uint8Array | Uint8ClampedArray): string {
  return createHash('sha256').update(value).digest('hex');
}

function listJsonFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listJsonFiles(full));
    else if (entry.name.endsWith('.json')) out.push(full);
  }
  return out.sort();
}

function assertContained(target: string): void {
  if (target !== SYNTHETIC_ROOT && !target.startsWith(SYNTHETIC_ROOT + sep)) {
    throw new Error(`refusing write outside ${SYNTHETIC_ROOT}: ${target}`);
  }
}

const assets = loadLegacyAssets(LEGACY_ROOT);
const sourceFiles = listJsonFiles(LEGACY_ROOT).map((path) => ({
  path: relative(SYNTHETIC_ROOT, path).split(sep).join('/'),
  sha256: sha256(readFileSync(path)),
}));

for (const recipeId of RECIPE_IDS) {
  const input = legacyInputFor(assets, recipeId);
  const { bundle } = migrateLegacyCharacter(input);
  const compiled = compilePixelCharacter(bundle);
  const shading = bundle.palette.extensions?.['pxs.shading2d'] as PxsShading2DExtension | undefined;
  const outlineStyle = shading?.defaultOutlineStyle ?? 'classic_ink';

  const animationIds = Object.keys(compiled.frames).sort();
  const animations = animationIds.map((id, row) => {
    const action = bundle.actions[id];
    return {
      id,
      name: action?.name ?? id,
      loop: action?.loop ?? false,
      row,
      frames: compiled.frames[id].map((frame) => ({
        width: frame.width,
        height: frame.height,
        durationMs: frame.durationMs,
        rgbaSha256: sha256(frame.rgba),
      })),
    };
  });

  const maxCols = Math.max(1, ...animations.map((animation) => animation.frames.length));
  const { cellWidth, cellHeight } = input.recipe;
  const sheetWidth = maxCols * cellWidth;
  const sheetHeight = Math.max(1, animations.length) * cellHeight;
  const sheetRgba = new Uint8ClampedArray(sheetWidth * sheetHeight * 4);
  animations.forEach((animation, row) => {
    animation.frames.forEach((frame, col) => {
      const source = compiled.frames[animation.id][col].rgba;
      for (let y = 0; y < frame.height; y += 1) {
        const dst = ((row * cellHeight + y) * sheetWidth + col * cellWidth) * 4;
        const src = y * frame.width * 4;
        sheetRgba.set(source.subarray(src, src + frame.width * 4), dst);
      }
    });
  });

  const meta = {
    legacyRevision: 'synthetic-original',
    legacyDirty: false as const,
    recipeId,
    paletteId: input.recipe.paletteId,
    outlineStyle,
    cellWidth,
    cellHeight,
    groundY: input.recipe.groundY,
    sheetWidth,
    sheetHeight,
    sourceFiles,
    animations,
  };
  const metaPath = resolve(SYNTHETIC_ROOT, 'meta', `${recipeId}.json`);
  const goldenPath = resolve(SYNTHETIC_ROOT, 'golden', `${recipeId}.png`);
  assertContained(metaPath);
  assertContained(goldenPath);
  mkdirSync(dirname(metaPath), { recursive: true });
  mkdirSync(dirname(goldenPath), { recursive: true });
  writeFileSync(goldenPath, encodePng(sheetWidth, sheetHeight, sheetRgba));
  writeFileSync(metaPath, `${JSON.stringify(meta, null, 2)}\n`);
  console.log(`wrote ${recipeId}: ${outlineStyle}, ${animations.length} actions, ${sheetWidth}x${sheetHeight}`);
}
