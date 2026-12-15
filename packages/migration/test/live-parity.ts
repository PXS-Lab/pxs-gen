/**
 * Opt-in local live parity runner.
 *
 * Reads a local legacy source tree only when PIXELALCHEMIST_ROOT is explicitly
 * set, skips cleanly otherwise, and writes golden/report outputs only inside
 * the gitignored `.mstar/` directory of the control checkout.
 */

import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { compilePixelCharacter } from '@pxs-gen/pixel';
import { resolveActionId, validateBundle } from '@pxs-gen/protocol';
import type { PxsShading2DExtension } from '@pxs-gen/protocol';

import { importPxsDocument, migrateLegacyCharacter } from '../src/migrate.ts';
import type { LegacyAnimation, LegacyPalette, LegacyPart, LegacyRecipe } from '../src/migrate.ts';
import { legacyInputFor, loadLegacyAssets } from './legacy-assets.ts';
import { installLegacyOracleHooks } from './live-parity-hooks.ts';
import { encodePng } from './png.ts';

interface LegacyCompiledFrame {
  width: number;
  height: number;
  durationMs: number;
  rgba: Uint8ClampedArray;
}
interface LegacyCompiledAnimation {
  id: string;
  name: string;
  loop: boolean;
  frames: LegacyCompiledFrame[];
}
interface LegacyCompiledCharacter {
  sheetWidth: number;
  sheetHeight: number;
  sheetRgba: Uint8ClampedArray;
  animations: LegacyCompiledAnimation[];
}
interface RendererModule {
  compileCharacter(recipe: unknown, registry: unknown, options: Record<string, unknown>): LegacyCompiledCharacter;
}

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, '../../..');

function sha256(value: string | Uint8Array | Uint8ClampedArray): string {
  return createHash('sha256').update(value).digest('hex');
}

function findPxsFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...findPxsFiles(full));
    else if (entry.name.endsWith('.pxs.json')) out.push(full);
  }
  return out.sort();
}

function resolveOutputRoot(legacyRoot: string): { mainRoot: string; outputRoot: string } {
  const commonDir = execFileSync('git', ['-C', REPO_ROOT, 'rev-parse', '--git-common-dir'], {
    encoding: 'utf8',
  }).trim();
  const mainRoot = dirname(resolve(REPO_ROOT, commonDir));
  const mstarRoot = resolve(mainRoot, '.mstar');
  const outputRoot = process.env.PXS_LIVE_OUTPUT_DIR
    ? resolve(process.env.PXS_LIVE_OUTPUT_DIR)
    : resolve(mstarRoot, 'live-parity');
  if (outputRoot !== mstarRoot && !outputRoot.startsWith(mstarRoot + sep)) {
    throw new Error(`refusing output outside ${mstarRoot}: ${outputRoot}`);
  }
  if (outputRoot === legacyRoot || outputRoot.startsWith(legacyRoot + sep) || legacyRoot.startsWith(outputRoot + sep)) {
    throw new Error(`refusing output overlapping legacy root ${legacyRoot}: ${outputRoot}`);
  }
  const ignored = spawnSync('git', ['-C', mainRoot, 'check-ignore', '-q', '.mstar/']);
  if (ignored.status !== 0) throw new Error(`.mstar/ is not gitignored under ${mainRoot}`);
  return { mainRoot, outputRoot };
}

function effectiveOutlineStyle(recipe: LegacyRecipe, palette: LegacyPalette): string {
  return recipe.outlineStyle ?? (palette.stylePreset === 'sunlit_craft' ? 'sel_out_unified' : 'classic_ink');
}

function resolveLegacyAnimationSpec(
  recipe: LegacyRecipe,
  animationId: string,
  parts: Record<string, LegacyPart>,
  animations: Record<string, LegacyAnimation>,
): LegacyAnimation | undefined {
  const weapon = recipe.equipment.weapon ? parts[recipe.equipment.weapon] : undefined;
  const overrideId = weapon?.animationOverrides?.[animationId];
  if (overrideId && animations[overrideId]) return animations[overrideId];
  if (animationId === 'attack') {
    const weaponClass = weapon ? (weapon.weaponClass ?? 'sword') : 'unarmed';
    const specific = animations[`attack_${weaponClass}`];
    if (specific) return specific;
  }
  return animations[animationId];
}

async function runLiveParity(): Promise<void> {
  const legacyRoot = resolve(process.env.PIXELALCHEMIST_ROOT ?? '');
  const rendererPath = join(legacyRoot, 'packages/protocol/src/core/renderer.ts');
  const pngPath = join(legacyRoot, 'packages/asset-io/src/png.ts');
  if (!existsSync(rendererPath)) throw new Error(`PIXELALCHEMIST_ROOT "${legacyRoot}" lacks renderer.ts`);
  if (!existsSync(pngPath)) throw new Error(`PIXELALCHEMIST_ROOT "${legacyRoot}" lacks png.ts`);

  const { mainRoot, outputRoot } = resolveOutputRoot(legacyRoot);
  const gitStatus = (): string =>
    execFileSync('git', ['-C', legacyRoot, 'status', '--porcelain'], { encoding: 'utf8' }).trim();
  if (gitStatus() !== '') throw new Error(`legacy worktree is dirty at ${legacyRoot}`);
  const legacyRevision = execFileSync('git', ['-C', legacyRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();

  const hooks = installLegacyOracleHooks(legacyRoot);
  // Dynamic import is required so the resolve hook is installed before legacy modules load.
  const renderer = (await import(pathToFileURL(rendererPath).href)) as RendererModule;
  const encodeLegacyPng = (await import(pathToFileURL(pngPath).href)) as {
    encodePng(width: number, height: number, rgba: Uint8Array | Uint8ClampedArray): Buffer;
  };

  const assetsRoot = join(legacyRoot, 'assets');
  const assets = loadLegacyAssets(assetsRoot);
  const parts = Object.fromEntries(Object.entries(assets.parts).map(([id, file]) => [id, file.parsed]));
  const animations = Object.fromEntries(Object.entries(assets.animations).map(([id, file]) => [id, file.parsed]));
  const registry = {
    palettes: Object.fromEntries(Object.entries(assets.palettes).map(([id, file]) => [id, file.parsed])),
    parts,
    animations,
  };

  const requested = process.env.PXS_LIVE_RECIPES?.split(',').map((id) => id.trim()).filter(Boolean);
  const recipeIds = requested && requested.length > 0 ? requested : Object.keys(assets.recipes).sort();
  if (recipeIds.length === 0) throw new Error('no legacy recipes found');
  for (const id of recipeIds) {
    if (!assets.recipes[id]) throw new Error(`legacy recipe '${id}' not found`);
  }

  const outputs = new Map<string, string | Uint8Array>();
  const addOutput = (relPath: string, content: string | Uint8Array): void => {
    const target = resolve(outputRoot, relPath);
    if (target !== outputRoot && !target.startsWith(outputRoot + sep)) {
      throw new Error(`refusing write outside ${outputRoot}: ${target}`);
    }
    outputs.set(relPath, content);
  };

  const paletteStyles = new Map<string, string>();
  const failures: string[] = [];
  const recipeReports: Array<Record<string, unknown>> = [];

  for (const recipeId of recipeIds) {
    try {
      const input = legacyInputFor(assets, recipeId);
      const palette = input.palette;
      const outlineStyle = effectiveOutlineStyle(input.recipe, palette);
      const previousStyle = paletteStyles.get(palette.id);
      if (previousStyle !== undefined && previousStyle !== outlineStyle) {
        throw new Error(`palette '${palette.id}' resolves to conflicting outline styles`);
      }
      paletteStyles.set(palette.id, outlineStyle);

      const legacy = renderer.compileCharacter(input.recipe, registry, {});
      const { bundle, log } = migrateLegacyCharacter(input);
      const validation = validateBundle(bundle);
      if (!validation.ok) throw new Error(`bundle validation failed: ${JSON.stringify(validation.issues)}`);
      const shading = bundle.palette.extensions?.['pxs.shading2d'] as PxsShading2DExtension | undefined;
      if (shading?.defaultOutlineStyle !== outlineStyle) {
        throw new Error(`effective outline style mismatch: legacy=${outlineStyle} migrated=${String(shading?.defaultOutlineStyle)}`);
      }
      const migrated = compilePixelCharacter(bundle);
      if (migrated.styleId !== outlineStyle) {
        throw new Error(`compiled style mismatch: legacy=${outlineStyle} migrated=${migrated.styleId}`);
      }

      const resolvedIds = new Set<string>();
      for (const animation of legacy.animations) {
        const resolved = resolveActionId(bundle, animation.id);
        const actionId = resolved?.actionId ?? animation.id;
        resolvedIds.add(actionId);
        const frames = migrated.frames[actionId];
        if (!frames) throw new Error(`${recipeId}: migrated action '${actionId}' missing`);
        if (frames.length !== animation.frames.length) {
          throw new Error(`${recipeId}: action '${animation.id}' frame count ${frames.length} != ${animation.frames.length}`);
        }
        for (const [index, legacyFrame] of animation.frames.entries()) {
          const frame = frames[index];
          if (frame.width !== legacyFrame.width || frame.height !== legacyFrame.height) {
            throw new Error(`${recipeId}: '${animation.id}' frame ${index} size mismatch`);
          }
          if (frame.durationMs !== legacyFrame.durationMs) {
            throw new Error(`${recipeId}: '${animation.id}' frame ${index} duration mismatch`);
          }
          const left = Buffer.from(frame.rgba.buffer, frame.rgba.byteOffset, frame.rgba.byteLength);
          const right = Buffer.from(
            legacyFrame.rgba.buffer,
            legacyFrame.rgba.byteOffset,
            legacyFrame.rgba.byteLength,
          );
          if (!left.equals(right)) {
            throw new Error(`${recipeId}: '${animation.id}' frame ${index} RGBA mismatch`);
          }
        }
      }
      const migratedIds = Object.keys(migrated.frames).sort();
      if (JSON.stringify([...resolvedIds].sort()) !== JSON.stringify(migratedIds)) {
        throw new Error(`${recipeId}: resolved action set differs from compiled actions`);
      }

      const usedPartIds = new Set<string>(
        [...Object.values(input.recipe.body), ...Object.values(input.recipe.equipment)].filter(
          (value): value is string => typeof value === 'string',
        ),
      );
      const logicalIds = new Set<string>(input.recipe.animations);
      const expanded = [...input.recipe.animations];
      if (input.recipe.animations.includes('attack')) {
        const weapon = input.recipe.equipment.weapon ? parts[input.recipe.equipment.weapon] : undefined;
        const weaponClass = weapon ? (weapon.weaponClass ?? 'sword') : 'unarmed';
        const prefix = `attack_${weaponClass}_`;
        for (const key of Object.keys(animations).sort()) {
          if (!key.startsWith(prefix) || logicalIds.has(key)) continue;
          logicalIds.add(key);
          expanded.push(key);
        }
      }
      if (input.recipe.animations.includes('attack') || input.recipe.animations.includes('hit')) {
        for (const extra of ['guard', 'parry_recoil']) {
          if (logicalIds.has(extra) || !animations[extra]) continue;
          logicalIds.add(extra);
          expanded.push(extra);
        }
      }
      for (const animId of expanded) {
        const spec = resolveLegacyAnimationSpec(input.recipe, animId, parts, animations);
        if (!spec) continue;
        for (const frame of spec.frames) {
          for (const transform of Object.values(frame.layers ?? {})) {
            if (typeof transform.partOverride === 'string') usedPartIds.add(transform.partOverride);
          }
        }
      }
      const sourcePaths = new Set<string>();
      const addAssetSource = (file: { path: string } | undefined): void => {
        if (file) sourcePaths.add(relative(legacyRoot, file.path).split(sep).join('/'));
      };
      addAssetSource(assets.recipes[recipeId]);
      addAssetSource(assets.palettes[input.recipe.paletteId]);
      for (const id of usedPartIds) addAssetSource(assets.parts[id]);
      for (const id of logicalIds) addAssetSource(assets.animations[id]);
      for (const id of expanded) {
        const spec = resolveLegacyAnimationSpec(input.recipe, id, parts, animations);
        if (spec) addAssetSource(assets.animations[spec.id]);
      }
      const sourceFiles = [...sourcePaths]
        .sort()
        .map((path) => ({ path, sha256: sha256(readFileSync(join(legacyRoot, path))) }));

      const meta = {
        legacyRevision,
        legacyDirty: false,
        recipeId,
        paletteId: palette.id,
        outlineStyle,
        cellWidth: input.recipe.cellWidth,
        cellHeight: input.recipe.cellHeight,
        groundY: input.recipe.groundY,
        sheetWidth: legacy.sheetWidth,
        sheetHeight: legacy.sheetHeight,
        sourceFiles,
        animations: legacy.animations.map((animation, row) => ({
          id: animation.id,
          name: animation.name,
          loop: animation.loop,
          row,
          frames: animation.frames.map((frame) => ({
            width: frame.width,
            height: frame.height,
            durationMs: frame.durationMs,
            rgbaSha256: sha256(frame.rgba),
          })),
        })),
      };
      addOutput(
        `golden/${recipeId}.png`,
        new Uint8Array(encodeLegacyPng.encodePng(legacy.sheetWidth, legacy.sheetHeight, legacy.sheetRgba)),
      );
      addOutput(`meta/${recipeId}.json`, `${JSON.stringify(meta, null, 2)}\n`);
      recipeReports.push({
        id: recipeId,
        status: 'pass',
        outlineStyle,
        animations: legacy.animations.length,
        frames: legacy.animations.reduce((sum, animation) => sum + animation.frames.length, 0),
        sheetWidth: legacy.sheetWidth,
        sheetHeight: legacy.sheetHeight,
        logEntries: log.length,
      });
    } catch (error) {
      failures.push(`${recipeId}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  const requestedProps = process.env.PXS_LIVE_PROPS?.split(',').map((entry) => entry.trim()).filter(Boolean);
  const pxsFiles = requestedProps && requestedProps.length > 0
    ? requestedProps.map((entry) => resolve(legacyRoot, entry))
    : findPxsFiles(join(assetsRoot, 'pxs'));
  const propReports: Array<Record<string, unknown>> = [];
  for (const file of pxsFiles) {
    try {
      if (!existsSync(file)) throw new Error('PXS document not found');
      const doc = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
      const result = importPxsDocument(doc);
      if (result.kind !== 'part') {
        if (result.part !== null) throw new Error('non-part PXS document must return part:null');
        if ('matter' in doc) {
          const sourceSha = sha256(JSON.stringify(doc.matter));
          const outputSha = sha256(JSON.stringify(result.extensions['pxs.matter']));
          if (sourceSha !== outputSha) throw new Error('matter bytes changed through importPxsDocument');
          propReports.push({ file: relative(legacyRoot, file), status: 'pass', kind: result.kind, part: null, matterSha256: outputSha });
        } else {
          propReports.push({ file: relative(legacyRoot, file), status: 'pass', kind: result.kind, part: null });
        }
      } else if (result.part) {
        propReports.push({ file: relative(legacyRoot, file), status: 'pass', kind: result.kind, part: result.part.id });
      }
    } catch (error) {
      failures.push(`${relative(legacyRoot, file)}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  const forbidden = hooks.resolutions.filter(
    (entry) =>
      entry.specifier.includes('chemistry') ||
      entry.url.includes('/chemistry/') ||
      entry.url.includes('/node_modules/') ||
      entry.specifier.includes('node_modules'),
  );
  const forbiddenSpecifiers = hooks.resolutions.filter(
    (entry) => entry.specifier.startsWith('@pixel-engine/') && entry.specifier !== '@pixel-engine/pxs',
  );
  if (forbidden.length > 0) {
    failures.push(`forbidden oracle resolutions: ${JSON.stringify(forbidden)}`);
  }
  if (forbiddenSpecifiers.length > 0) {
    failures.push(`forbidden legacy specifiers: ${JSON.stringify(forbiddenSpecifiers)}`);
  }
  if (gitStatus() !== '') failures.push('legacy worktree changed during the oracle run');

  const report = {
    status: failures.length === 0 ? 'ok' : 'failed',
    legacyRevision,
    legacyDirty: gitStatus() !== '',
    outputRoot: relative(mainRoot, outputRoot).split(sep).join('/'),
    recipes: recipeReports,
    props: propReports,
    oracleResolutions: hooks.resolutions.length,
    forbiddenResolutions: forbidden.length + forbiddenSpecifiers.length,
    failures,
  };
  addOutput('report.json', `${JSON.stringify(report, null, 2)}\n`);

  if (gitStatus() !== '') throw new Error('legacy worktree changed before writes');
  const staged: Array<{ target: string; temp: string }> = [];
  try {
    for (const [relPath, content] of [...outputs.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const target = resolve(outputRoot, relPath);
      if (target !== outputRoot && !target.startsWith(outputRoot + sep)) {
        throw new Error(`refusing write outside ${outputRoot}: ${target}`);
      }
      mkdirSync(dirname(target), { recursive: true });
      const temp = `${target}.tmp-${process.pid}`;
      staged.push({ target, temp });
      writeFileSync(temp, content);
    }
    for (const { temp, target } of staged) renameSync(temp, target);
  } finally {
    for (const { temp } of staged) {
      if (existsSync(temp)) rmSync(temp, { force: true });
    }
  }
  if (gitStatus() !== '') throw new Error('legacy worktree changed during writes');
  if (failures.length > 0) throw new Error(`live parity failed: ${failures.join('; ')}`);
  console.log(JSON.stringify(report, null, 2));
}

if (!process.env.PIXELALCHEMIST_ROOT?.trim()) {
  console.log(JSON.stringify({ status: 'skipped', reason: 'PIXELALCHEMIST_ROOT not set' }));
} else {
  await runLiveParity();
}
