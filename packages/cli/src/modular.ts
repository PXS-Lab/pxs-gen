import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import {
  canonicalStringify,
  compileModularToRigBundle,
  loadModularAssetDatabase,
  type CharacterRecipe,
  type ModularAnimationSpec,
  type ModularAssetDatabase,
  type PaletteSpec,
  type PartSpec,
} from '@pxs-gen/pipeline';

import { CliError, type WorkspaceCommandResult } from './workspace-commands.ts';

const MODULAR_USAGE = [
  'Usage: pxs-gen modular list [--assets-dir <dir>]',
  '       pxs-gen modular compile --recipe <id|path.json> [--assets-dir <dir>] [--id <charId>] [--palette <id>] [--actions <a,b,c>] [--outfit-id <id>] [--outfit-label <label>] [--hide-equipment] --out <file.pxsrig>',
].join('\n');

interface RecipeBundleInput {
  recipe: CharacterRecipe;
  palettes?: Record<string, PaletteSpec>;
  parts?: Record<string, PartSpec>;
  animations?: Record<string, ModularAnimationSpec>;
}

function nextValue(args: readonly string[], index: number, flag: string): string {
  const value = args[index + 1];
  if (value === undefined || value.startsWith('--')) {
    throw new CliError('USAGE', `${flag} requires a value\n${MODULAR_USAGE}`, null, 1);
  }
  return value;
}

function runModularList(args: readonly string[]): WorkspaceCommandResult {
  let assetsDir: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const token = args[i]!;
    if (token === '--assets-dir') {
      assetsDir = nextValue(args, i, token);
      i++;
    } else {
      throw new CliError('USAGE', `unknown flag "${token}"\n${MODULAR_USAGE}`, null, 1);
    }
  }
  const db = loadModularAssetDatabase(assetsDir);
  const bodyParts = Object.values(db.parts).filter((p) => p.role === 'body').map((p) => p.id).sort();
  const equipParts = Object.values(db.parts).filter((p) => p.role === 'equipment').map((p) => p.id).sort();
  const vfxParts = Object.values(db.parts).filter((p) => p.role === 'vfx').map((p) => p.id).sort();
  return {
    exitCode: 0,
    result: {
      pipeline: 'modular-64',
      recipes: Object.values(db.recipes)
        .map((r) => ({
          id: r.id,
          name: r.name,
          cell: r.cellWidth,
          groundY: r.groundY,
          paletteId: r.paletteId,
          animations: r.animations,
        }))
        .sort((a, b) => a.id.localeCompare(b.id)),
      animations: Object.keys(db.animations).sort(),
      palettes: Object.keys(db.palettes).sort(),
      parts: {
        body: bodyParts,
        equipment: equipParts,
        vfx: vfxParts,
      },
    },
  };
}

async function runModularCompile(args: readonly string[]): Promise<WorkspaceCommandResult> {
  let recipeArg: string | undefined;
  let assetsDir: string | undefined;
  let outPath: string | undefined;
  let idOverride: string | undefined;
  let paletteOverride: string | undefined;
  let actionsOverride: string[] | undefined;
  let outfitId: string | undefined;
  let outfitLabel: string | undefined;
  let hideEquipment = false;

  for (let i = 0; i < args.length; i++) {
    const token = args[i]!;
    if (token === '--recipe') {
      recipeArg = nextValue(args, i, token);
      i++;
    } else if (token === '--assets-dir') {
      assetsDir = nextValue(args, i, token);
      i++;
    } else if (token === '--out') {
      outPath = nextValue(args, i, token);
      i++;
    } else if (token === '--id') {
      idOverride = nextValue(args, i, token);
      i++;
    } else if (token === '--palette') {
      paletteOverride = nextValue(args, i, token);
      i++;
    } else if (token === '--actions') {
      actionsOverride = nextValue(args, i, token)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      i++;
    } else if (token === '--outfit-id') {
      outfitId = nextValue(args, i, token);
      i++;
    } else if (token === '--outfit-label') {
      outfitLabel = nextValue(args, i, token);
      i++;
    } else if (token === '--hide-equipment') {
      hideEquipment = true;
    } else {
      throw new CliError('USAGE', `unknown flag "${token}"\n${MODULAR_USAGE}`, null, 1);
    }
  }

  if (!recipeArg) {
    throw new CliError('USAGE', `modular compile requires --recipe <id|path.json>\n${MODULAR_USAGE}`, null, 1);
  }
  if (!outPath) {
    throw new CliError('USAGE', `modular compile requires --out <file.pxsrig>\n${MODULAR_USAGE}`, null, 1);
  }

  const db: ModularAssetDatabase = loadModularAssetDatabase(assetsDir);
  let recipe: CharacterRecipe;
  let mergedRegistry: ModularAssetDatabase = db;

  const resolvedFile = resolve(recipeArg);
  if (existsSync(resolvedFile)) {
    const parsed = JSON.parse(readFileSync(resolvedFile, 'utf8')) as RecipeBundleInput | CharacterRecipe;
    if ('recipe' in parsed && parsed.recipe) {
      recipe = parsed.recipe;
      mergedRegistry = {
        ...db,
        palettes: { ...db.palettes, ...(parsed.palettes ?? {}) },
        parts: { ...db.parts, ...(parsed.parts ?? {}) },
        animations: { ...db.animations, ...(parsed.animations ?? {}) },
      };
    } else {
      recipe = parsed as CharacterRecipe;
    }
  } else if (db.recipes[recipeArg]) {
    recipe = db.recipes[recipeArg]!;
  } else {
    throw new CliError(
      'INPUT_INVALID',
      `modular compile: recipe "${recipeArg}" not found as file or built-in recipe (available: ${Object.keys(db.recipes).sort().join(', ')})`,
      null,
      2,
    );
  }

  if (paletteOverride) {
    if (!mergedRegistry.palettes[paletteOverride]) {
      throw new CliError(
        'INPUT_INVALID',
        `modular compile: palette "${paletteOverride}" not found`,
        null,
        2,
      );
    }
    recipe = { ...recipe, paletteId: paletteOverride };
  }

  const bundle = compileModularToRigBundle(recipe, mergedRegistry, {
    ...(idOverride ? { id: idOverride } : {}),
    ...(actionsOverride ? { actions: actionsOverride } : {}),
    ...(outfitId ? { outfitId } : {}),
    ...(outfitLabel ? { outfitLabel } : {}),
    hideEquipment,
  });

  const payload = `${canonicalStringify(bundle)}\n`;
  const resolvedOut = resolve(outPath);
  await mkdir(dirname(resolvedOut), { recursive: true });
  await writeFile(resolvedOut, payload, 'utf8');

  const actionIds = Object.keys(bundle.actions).sort();
  return {
    exitCode: 0,
    result: {
      pipeline: 'modular-64',
      id: bundle.id,
      profile: bundle.profile,
      out: outPath,
      bytes: Buffer.byteLength(payload, 'utf8'),
      actions: actionIds,
      directions: ['R'],
      paletteId: recipe.paletteId,
      defaultOutfit: bundle.defaultOutfit ?? null,
      maxLeakPct: 0,
      floatingFootAlerts: 0,
    },
  };
}

export async function runModular(args: readonly string[]): Promise<WorkspaceCommandResult> {
  const sub = args[0];
  if (sub === undefined) {
    throw new CliError('USAGE', `missing modular subcommand\n${MODULAR_USAGE}`, null, 1);
  }
  if (sub === 'list') {
    return runModularList(args.slice(1));
  }
  if (sub === 'compile') {
    return await runModularCompile(args.slice(1));
  }
  throw new CliError('USAGE', `unknown modular subcommand "${sub}"\n${MODULAR_USAGE}`, null, 1);
}
