/**
 * Committed synthetic fixture access for parity tests and reports. Never reads
 * local legacy source trees.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface GoldenMetaFrame {
  width: number;
  height: number;
  durationMs: number;
  rgbaSha256: string;
}

export interface GoldenMetaAnimation {
  id: string;
  name: string;
  loop: boolean;
  row: number;
  frames: GoldenMetaFrame[];
}

export interface GoldenSourceFile {
  path: string;
  sha256: string;
}

export interface GoldenMeta {
  legacyRevision: string;
  legacyDirty: false;
  recipeId: string;
  paletteId: string;
  outlineStyle: 'classic_ink' | 'sel_out_unified' | 'sticker_unified';
  cellWidth: number;
  cellHeight: number;
  groundY: number;
  sheetWidth: number;
  sheetHeight: number;
  sourceFiles: GoldenSourceFile[];
  animations: GoldenMetaAnimation[];
}

export interface GoldenFixture {
  meta: GoldenMeta;
  goldenPath: string;
  metaPath: string;
}

const FIXTURE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../fixtures/synthetic');

export function loadGolden(recipeId: string): GoldenFixture {
  if (!/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(recipeId)) {
    throw new Error(`invalid recipe id "${recipeId}"`);
  }
  const metaPath = resolve(FIXTURE_ROOT, 'meta', `${recipeId}.json`);
  const goldenPath = resolve(FIXTURE_ROOT, 'golden', `${recipeId}.png`);
  if (!metaPath.startsWith(FIXTURE_ROOT + sep) || !goldenPath.startsWith(FIXTURE_ROOT + sep)) {
    throw new Error(`fixture path escapes ${FIXTURE_ROOT}`);
  }
  const meta = JSON.parse(readFileSync(metaPath, 'utf8')) as GoldenMeta;
  return { meta, goldenPath, metaPath };
}
