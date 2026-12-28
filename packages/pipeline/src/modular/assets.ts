import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type {
  CharacterRecipe,
  ModularAnimationSpec,
  ModularAssetDatabase,
  PaletteSpec,
  PartSpec,
} from './types.ts';

function readJsonDir<T extends { id: string }>(dirPath: string): Record<string, T> {
  const out: Record<string, T> = {};
  if (!existsSync(dirPath)) return out;
  const entries = readdirSync(dirPath, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
    const full = join(dirPath, entry.name);
    const parsed = JSON.parse(readFileSync(full, 'utf8')) as T;
    if (parsed && typeof parsed.id === 'string' && parsed.id.length > 0) {
      out[parsed.id] = parsed;
    }
  }
  return out;
}

/** Resolves the bundled small-scale modular-assets directory in both repo checkout and dist-packages/cli. */
export function resolveBuiltinModularAssetsDir(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(here, '..', '..', 'modular-assets'),
    resolve(here, '..', '..', '..', 'modular-assets'),
    resolve(here, '..', 'modular-assets'),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(`modular-assets directory not found (checked: ${candidates.join(', ')})`);
}

export function loadModularAssetDir(assetsDir: string): ModularAssetDatabase {
  const root = resolve(assetsDir);
  return {
    palettes: readJsonDir<PaletteSpec>(join(root, 'palettes')),
    animations: readJsonDir<ModularAnimationSpec>(join(root, 'animations')),
    recipes: readJsonDir<CharacterRecipe>(join(root, 'recipes')),
    parts: {
      ...readJsonDir<PartSpec>(join(root, 'parts', 'body')),
      ...readJsonDir<PartSpec>(join(root, 'parts', 'equipment')),
      ...readJsonDir<PartSpec>(join(root, 'parts', 'vfx')),
    },
  };
}

/** Loads built-in small-scale base models + animation system, optionally overlaid with an external assets dir. */
export function loadModularAssetDatabase(extraAssetsDir?: string): ModularAssetDatabase {
  const builtin = loadModularAssetDir(resolveBuiltinModularAssetsDir());
  if (!extraAssetsDir) return builtin;
  const extra = loadModularAssetDir(extraAssetsDir);
  return {
    palettes: { ...builtin.palettes, ...extra.palettes },
    parts: { ...builtin.parts, ...extra.parts },
    animations: { ...builtin.animations, ...extra.animations },
    recipes: { ...builtin.recipes, ...extra.recipes },
  };
}
