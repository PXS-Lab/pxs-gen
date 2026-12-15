import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import type {
  LegacyAnimation,
  LegacyCharacterInput,
  LegacyPalette,
  LegacyPart,
  LegacyRecipe,
} from '../src/migrate.ts';

export interface LegacyAssetFile<T> {
  path: string;
  text: string;
  parsed: T;
}

export type LegacyAssetMap<T extends { id: string }> = Record<string, LegacyAssetFile<T>>;

export interface LegacyAssets {
  root: string;
  palettes: LegacyAssetMap<LegacyPalette>;
  parts: LegacyAssetMap<LegacyPart>;
  animations: LegacyAssetMap<LegacyAnimation>;
  recipes: LegacyAssetMap<LegacyRecipe>;
}

export function readJsonDir<T extends { id: string }>(dir: string): LegacyAssetMap<T> {
  const out: LegacyAssetMap<T> = {};
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir).sort()) {
    if (!name.endsWith('.json')) continue;
    const path = join(dir, name);
    const text = readFileSync(path, 'utf8');
    const parsed = JSON.parse(text) as unknown;
    if (typeof parsed === 'object' && parsed !== null && 'id' in parsed) {
      const record = parsed as T;
      if (typeof record.id === 'string') out[record.id] = { path, text, parsed: record };
    }
  }
  return out;
}

export function loadLegacyAssets(assetsRoot: string): LegacyAssets {
  return {
    root: assetsRoot,
    palettes: readJsonDir<LegacyPalette>(join(assetsRoot, 'palettes')),
    parts: {
      ...readJsonDir<LegacyPart>(join(assetsRoot, 'parts', 'body')),
      ...readJsonDir<LegacyPart>(join(assetsRoot, 'parts', 'equipment')),
      ...readJsonDir<LegacyPart>(join(assetsRoot, 'parts', 'vfx')),
    },
    animations: readJsonDir<LegacyAnimation>(join(assetsRoot, 'animations')),
    recipes: readJsonDir<LegacyRecipe>(join(assetsRoot, 'recipes')),
  };
}

export function legacyInputFor(assets: LegacyAssets, recipeId: string): LegacyCharacterInput {
  const recipe = assets.recipes[recipeId]?.parsed;
  if (!recipe) throw new Error(`legacy recipe '${recipeId}' not found`);
  const palette = assets.palettes[recipe.paletteId]?.parsed;
  if (!palette) throw new Error(`legacy palette '${recipe.paletteId}' not found`);
  return {
    recipe,
    palette,
    parts: Object.fromEntries(Object.entries(assets.parts).map(([id, file]) => [id, file.parsed])),
    animations: Object.fromEntries(Object.entries(assets.animations).map(([id, file]) => [id, file.parsed])),
  };
}
