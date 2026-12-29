import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SIDE_CHIBI_64_ACTION_PRESETS } from './action-presets.ts';
import { canonicalStringify } from './canonical-json.ts';
import { emitAction } from './ik-emitter.ts';
import { decodePng, type DecodedPng } from './png.ts';
import {
  buildPrompt,
  composeActionCard,
  HEROIC_128_2X4_SLOTS,
  type ArchetypeId,
  type BuiltPrompt,
  type PromptRequest,
  type RgbaGrid,
} from './ref-card.ts';
import {
  PROFILE_ARCHETYPE,
  RIG_PROFILES,
  getRigProfile,
  type RigProfile,
  type RigProfileId,
} from './rig-profile.ts';

export const QUAD_PET_SPECIES = ['cat_chibi', 'dog_shiba', 'fox_spirit', 'teacup_piggy'] as const;
export type QuadPetSpecies = (typeof QUAD_PET_SPECIES)[number];

const DEFAULT_QUAD_SPECIES: QuadPetSpecies = 'dog_shiba';
const SIMPLE_ACTION_IDS = ['idle', 'walk', 'run'] as const;
const MANNEQUIN_PNG_LIMIT = 4096;
const MANNEQUIN_PROBE = join('side_chibi_64', 'side2', 'idle.png');

export interface RefProfileCatalog {
  profiles: RigProfileId[];
  actions: Record<string, string[]>;
  species: string[];
}

export interface RefSynthesisResult {
  files: string[];
}

export interface SynthesizeRef1Options {
  background?: 'magenta' | 'transparent';
}

export interface SynthesizeRefActionOptions {
  layout?: '1x2' | '1x4' | '2x4';
  background?: 'magenta' | 'transparent';
}

const HEROIC_2X4_GEOMETRY = {
  grid: HEROIC_128_2X4_SLOTS.grid,
  centers: HEROIC_128_2X4_SLOTS.centers,
  rowBaseY: HEROIC_128_2X4_SLOTS.rowBaseY,
  scale: 10,
};

const HEROIC_256_1X4_GEOMETRY = {
  grid: [512, 288] as const,
  centers: [66, 192, 320, 446] as const,
  baseY: 254,
  scale: 8,
};

/** Frozen profile, preset-action and species inventory for `ref --list-profiles`. */
export function listRefProfiles(): RefProfileCatalog {
  const profiles = Object.keys(RIG_PROFILES) as RigProfileId[];
  const actions: Record<string, string[]> = {};
  for (const profile of profiles) {
    actions[profile] = profile === 'side_chibi_64'
      ? Object.keys(SIDE_CHIBI_64_ACTION_PRESETS)
      : [...SIMPLE_ACTION_IDS];
  }
  return { profiles, actions, species: [...QUAD_PET_SPECIES] };
}

function resolveProfile(id: string): RigProfile {
  if (!Object.hasOwn(RIG_PROFILES, id)) {
    throw new Error(`unsupported rig profile: ${id} (supported: ${Object.keys(RIG_PROFILES).join(', ')})`);
  }
  return getRigProfile(id);
}

function validateSpecies(species: string | undefined): QuadPetSpecies | undefined {
  if (species === undefined) return undefined;
  if (!(QUAD_PET_SPECIES as readonly string[]).includes(species)) {
    throw new Error(`unknown quad species: ${species} (supported: ${QUAD_PET_SPECIES.join(', ')})`);
  }
  return species as QuadPetSpecies;
}

function resolveDirection(profile: RigProfile, direction: string): string {
  if (!profile.directions.codes.includes(direction)) {
    throw new Error(`unsupported direction "${direction}" for profile ${profile.id} (supported: ${profile.directions.codes.join(', ')})`);
  }
  return direction;
}

function buildDualPrompts(request: Omit<PromptRequest, 'channel'>): BuiltPrompt[] {
  return (['A', 'B'] as const).map((channel) => buildPrompt({ ...request, channel }));
}

/** Locates the bundled `packages/pipeline/mannequins` tree from source or built package layouts. */
function resolveMannequinRoot(): string {
  const start = dirname(fileURLToPath(import.meta.url));
  let dir = start;
  for (let depth = 0; depth < 8; depth += 1) {
    const candidate = join(dir, 'mannequins');
    if (existsSync(join(candidate, MANNEQUIN_PROBE))) return candidate;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error(`bundled mannequin assets not found near ${start} (expected mannequins/${MANNEQUIN_PROBE})`);
}

let mannequinRootCache: string | undefined;

function mannequinRoot(): string {
  mannequinRootCache ??= resolveMannequinRoot();
  return mannequinRootCache;
}

function stripRelativePath(profile: RigProfile, actionId: string, species: QuadPetSpecies | undefined): string {
  const dir = profile.id === 'quad_pet_64'
    ? join('quad_pet_64', species!, 'iso8')
    : join(PROFILE_ARCHETYPE[profile.id] ?? profile.id, profile.perspective.kind);
  return join(dir, `${actionId}.png`);
}

async function loadMannequinSheet(profile: RigProfile, actionId: string, species: QuadPetSpecies | undefined): Promise<DecodedPng> {
  const relative = stripRelativePath(profile, actionId, species);
  const path = join(mannequinRoot(), relative);
  let bytes: Uint8Array;
  try {
    bytes = await readFile(path);
  } catch (error) {
    throw new Error(`missing bundled mannequin strip mannequins/${relative}: ${error instanceof Error ? error.message : String(error)}`);
  }
  const sheet = decodePng(bytes, { maxDimension: MANNEQUIN_PNG_LIMIT });
  const cell = profile.cell;
  if (sheet.width !== cell * 8 || sheet.height < cell || sheet.height % cell !== 0) {
    throw new Error(
      `bundled mannequin strip mannequins/${relative} is ${sheet.width}x${sheet.height}, expected width ${cell * 8} and whole ${cell}px rows`,
    );
  }
  return sheet;
}

function createMagentaGrid(width: number, height: number): RgbaGrid {
  const rgba = new Uint8Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) {
    const offset = index * 4;
    rgba[offset] = 255;
    rgba[offset + 1] = 0;
    rgba[offset + 2] = 255;
    rgba[offset + 3] = 255;
  }
  return { width, height, rgba };
}

/**
 * Places one native-resolution cell frame into the FACE_BUDGET virtual grid.
 * Strip cells are already authored at virtual-pixel scale, so this maps pixels 1:1
 * (no resampling) using the same tight-bbox anchoring as the card exporter.
 */
function placeSheetFrame(
  sheet: DecodedPng,
  cell: number,
  sheetRow: number,
  sheetFrame: number,
  grid: RgbaGrid,
  centerX: number,
  baseY: number,
  footY: number,
): void {
  const originX = sheetFrame * cell;
  const originY = sheetRow * cell;
  let minX = cell;
  let minY = cell;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < cell; y += 1) {
    const rowOffset = (originY + y) * sheet.width;
    for (let x = 0; x < cell; x += 1) {
      if (sheet.rgba[(rowOffset + originX + x) * 4 + 3]! >= 180) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return;
  const frameWidth = maxX - minX + 1;
  const frameHeight = maxY - minY + 1;
  const tx = Math.min(Math.max(1, grid.width - 1 - frameWidth), Math.max(1, Math.round(centerX - cell / 2 + minX)));
  const ty = Math.min(Math.max(1, grid.height - 1 - frameHeight), Math.max(1, Math.round(baseY - footY + minY)));
  for (let y = 0; y < frameHeight; y += 1) {
    for (let x = 0; x < frameWidth; x += 1) {
      const source = ((originY + minY + y) * sheet.width + originX + minX + x) * 4;
      if (sheet.rgba[source + 3] === 0) continue;
      const target = ((ty + y) * grid.width + tx + x) * 4;
      grid.rgba.set(sheet.rgba.subarray(source, source + 4), target);
    }
  }
}

/** Composes all 8 strip frames (two same-stride rows) into a 2x4 virtual grid. */
function compose2x4Grid(
  profile: RigProfile,
  sheet: DecodedPng,
  sheetRow: number,
  geometry?: { grid: readonly [number, number]; centers: readonly number[]; rowBaseY: readonly number[] },
): RgbaGrid {
  const virtualGrid = geometry ?? (profile.virtualGrid.layout === '2x4' && profile.virtualGrid.rowBaseY !== undefined
    ? { grid: [profile.virtualGrid.width, profile.virtualGrid.height] as const, centers: profile.virtualGrid.centers, rowBaseY: profile.virtualGrid.rowBaseY }
    : undefined);
  if (virtualGrid === undefined) {
    throw new Error(`profile ${profile.id} does not declare a 2x4 virtual grid with rowBaseY`);
  }
  const grid = createMagentaGrid(virtualGrid.grid[0], virtualGrid.grid[1]);
  for (let frame = 0; frame < 8; frame += 1) {
    const column = frame % 4;
    const row = Math.floor(frame / 4);
    placeSheetFrame(
      sheet,
      profile.cell,
      sheetRow,
      frame,
      grid,
      virtualGrid.centers[column]!,
      virtualGrid.rowBaseY[row]!,
      profile.footY,
    );
  }
  return grid;
}

/** Composes 2 selected strip frames (h0 = 0..1, h1 = 2..3, h2 = 4..5, h3 = 6..7) into the profile 1x2 virtual grid. */
function compose1x2Grid(profile: RigProfile, sheet: DecodedPng, sheetRow: number, sheetFrameOffset: number): RgbaGrid {
  const virtualGrid = profile.virtualGrid;
  if (virtualGrid.layout !== '1x2' || virtualGrid.baseY === undefined) {
    throw new Error(`profile ${profile.id} does not declare a 1x2 virtual grid with baseY`);
  }
  const grid = createMagentaGrid(virtualGrid.width, virtualGrid.height);
  for (let slot = 0; slot < 2; slot += 1) {
    placeSheetFrame(
      sheet,
      profile.cell,
      sheetRow,
      sheetFrameOffset + slot,
      grid,
      virtualGrid.centers[slot]!,
      virtualGrid.baseY,
      profile.footY,
    );
  }
  return grid;
}

/** Composes 4 selected strip frames (h0 = 0..3, h1 = 4..7) into the profile 1x4 virtual grid (or explicit geometry). */
function compose1x4Grid(
  profile: RigProfile,
  sheet: DecodedPng,
  sheetRow: number,
  sheetFrameOffset: number,
  geometry?: { grid: readonly [number, number]; centers: readonly number[]; baseY: number },
): RgbaGrid {
  const virtualGrid = geometry ?? (profile.virtualGrid.layout === '1x4' && profile.virtualGrid.baseY !== undefined
    ? { grid: [profile.virtualGrid.width, profile.virtualGrid.height] as const, centers: profile.virtualGrid.centers, baseY: profile.virtualGrid.baseY }
    : undefined);
  if (virtualGrid === undefined) {
    throw new Error(`profile ${profile.id} does not declare a 1x4 virtual grid with baseY`);
  }
  const grid = createMagentaGrid(virtualGrid.grid[0], virtualGrid.grid[1]);
  for (let slot = 0; slot < 4; slot += 1) {
    placeSheetFrame(
      sheet,
      profile.cell,
      sheetRow,
      sheetFrameOffset + slot,
      grid,
      virtualGrid.centers[slot]!,
      virtualGrid.baseY,
      profile.footY,
    );
  }
  return grid;
}

async function writeRef1(
  profile: RigProfile,
  species: QuadPetSpecies | undefined,
  outDir: string,
  background: 'magenta' | 'transparent',
): Promise<RefSynthesisResult> {
  const prompts = buildDualPrompts({
    kind: 'ref1',
    archetype: (PROFILE_ARCHETYPE[profile.id] ?? profile.id) as ArchetypeId,
    background,
  });
  await mkdir(outDir, { recursive: true });
  const files = ['prompts.json'];
  const writes = [writeFile(join(outDir, 'prompts.json'), canonicalStringify(prompts))];
  if (profile.id === 'quad_pet_64') {
    const relative = join('quad_pet_64', species ?? DEFAULT_QUAD_SPECIES, 'iso8', 'ref1_pose_SE.png');
    const posePath = join(mannequinRoot(), relative);
    if (existsSync(posePath)) {
      writes.push(writeFile(join(outDir, 'ref1_pose.png'), await readFile(posePath)));
      files.push('ref1_pose.png');
    }
  }
  await Promise.all(writes);
  return { files };
}

/**
 * Synthesizes the ref1 prompt bundle for any profile and writes the bundled pose
 * template when one exists (`quad_pet_64/<species>/iso8/ref1_pose_SE.png`).
 */
export async function synthesizeRef1(
  profileId: string,
  species: string | undefined,
  outDir: string,
  options?: SynthesizeRef1Options,
): Promise<RefSynthesisResult> {
  const profile = resolveProfile(profileId);
  const requestedSpecies = validateSpecies(species);
  const background = options?.background ?? 'transparent';
  return writeRef1(profile, requestedSpecies, outDir, background);
}

/**
 * Synthesizes the ref2 action card(s) and dual-channel prompts for any profile.
 * `side_chibi_64` emits the full IK socket contract from presets; every other
 * profile composes the card from bundled native mannequin strips.
 */
export async function synthesizeRefAction(
  profileId: string,
  actionId: string,
  direction: string,
  species: string | undefined,
  outDir: string,
  options?: SynthesizeRefActionOptions,
): Promise<RefSynthesisResult> {
  const profile = resolveProfile(profileId);
  const resolvedDirection = resolveDirection(profile, direction);
  const requestedSpecies = validateSpecies(species);
  const archetype = (PROFILE_ARCHETYPE[profile.id] ?? profile.id) as ArchetypeId;
  const isHeroic128 = profile.id === 'heroic_128' || profile.id === 'heroic_128_iso8';
  const isHeroic256 = profile.id === 'heroic_256' || profile.id === 'heroic_256_iso8';
  const background = options?.background ?? 'transparent';
  if (options?.layout !== undefined) {
    if (isHeroic128) {
      if (options.layout !== '1x4' && options.layout !== '2x4') {
        throw new Error(`layout ${options.layout} is unsupported for profile ${profile.id}; expected 1x4 or 2x4`);
      }
    } else if (isHeroic256) {
      if (options.layout !== '1x2' && options.layout !== '1x4') {
        throw new Error(`layout ${options.layout} is unsupported for profile ${profile.id}; expected 1x2 or 1x4`);
      }
    } else if (options.layout !== profile.virtualGrid.layout) {
      throw new Error(`layout ${options.layout} is unsupported for profile ${profile.id}; expected ${profile.virtualGrid.layout}`);
    }
  }
  const layout = isHeroic128
    ? (options?.layout ?? '1x4')
    : isHeroic256
      ? (options?.layout ?? '1x2')
      : profile.virtualGrid.layout;

  if (profile.id === 'side_chibi_64') {
    if (!Object.hasOwn(SIDE_CHIBI_64_ACTION_PRESETS, actionId)) {
      throw new Error(
        `unknown action "${actionId}" for profile side_chibi_64 (supported: ${Object.keys(SIDE_CHIBI_64_ACTION_PRESETS).join(', ')})`,
      );
    }
    const emitted = emitAction({ action: SIDE_CHIBI_64_ACTION_PRESETS[actionId]!, profile });
    const prompts = buildDualPrompts({
      kind: 'action',
      archetype,
      actionId: emitted.actionId,
      layout: emitted.sockets.layout,
      direction: resolvedDirection,
      background,
    });
    await mkdir(outDir, { recursive: true });
    await Promise.all([
      writeFile(join(outDir, 'ref2.png'), emitted.card.png),
      writeFile(join(outDir, 'partIdMask.png'), emitted.partMask.png),
      writeFile(join(outDir, 'sockets.json'), canonicalStringify(emitted.sockets)),
      writeFile(join(outDir, 'prompts.json'), canonicalStringify(prompts)),
    ]);
    return { files: ['ref2.png', 'partIdMask.png', 'sockets.json', 'prompts.json'] };
  }

  if (!(SIMPLE_ACTION_IDS as readonly string[]).includes(actionId)) {
    throw new Error(`unsupported action "${actionId}" for profile ${profile.id} (supported: ${SIMPLE_ACTION_IDS.join(', ')})`);
  }
  const sheetSpecies = profile.id === 'quad_pet_64' ? requestedSpecies ?? DEFAULT_QUAD_SPECIES : undefined;
  const sheet = await loadMannequinSheet(profile, actionId, sheetSpecies);
  const sheetRow = profile.directions.codes.indexOf(resolvedDirection);
  const prompts = buildDualPrompts({ kind: 'action', archetype, actionId, layout, direction: resolvedDirection, background });
  await mkdir(outDir, { recursive: true });

  if (isHeroic128) {
    if (layout === '2x4') {
      const card = composeActionCard({
        archetype,
        actionId,
        layout: '2x4',
        grid: compose2x4Grid(profile, sheet, sheetRow, HEROIC_2X4_GEOMETRY),
        scale: HEROIC_2X4_GEOMETRY.scale,
      });
      await Promise.all([
        writeFile(join(outDir, 'ref2.png'), card.png),
        writeFile(join(outDir, 'prompts.json'), canonicalStringify(prompts)),
      ]);
      return { files: ['ref2.png', 'prompts.json'] };
    }
    const h0 = composeActionCard({ archetype, actionId, layout: '1x4', grid: compose1x4Grid(profile, sheet, sheetRow, 0) });
    const h1 = composeActionCard({ archetype, actionId, layout: '1x4', grid: compose1x4Grid(profile, sheet, sheetRow, 4) });
    await Promise.all([
      writeFile(join(outDir, 'ref2_h0.png'), h0.png),
      writeFile(join(outDir, 'ref2_h1.png'), h1.png),
      writeFile(join(outDir, 'prompts.json'), canonicalStringify(prompts)),
    ]);
    return { files: ['ref2_h0.png', 'ref2_h1.png', 'prompts.json'] };
  }

  if (isHeroic256) {
    if (layout === '1x4') {
      const h0 = composeActionCard({
        archetype, actionId, layout: '1x4',
        grid: compose1x4Grid(profile, sheet, sheetRow, 0, HEROIC_256_1X4_GEOMETRY),
        scale: HEROIC_256_1X4_GEOMETRY.scale,
      });
      const h1 = composeActionCard({
        archetype, actionId, layout: '1x4',
        grid: compose1x4Grid(profile, sheet, sheetRow, 4, HEROIC_256_1X4_GEOMETRY),
        scale: HEROIC_256_1X4_GEOMETRY.scale,
      });
      await Promise.all([
        writeFile(join(outDir, 'ref2_h0.png'), h0.png),
        writeFile(join(outDir, 'ref2_h1.png'), h1.png),
        writeFile(join(outDir, 'prompts.json'), canonicalStringify(prompts)),
      ]);
      return { files: ['ref2_h0.png', 'ref2_h1.png', 'prompts.json'] };
    }
    const cards = [0, 2, 4, 6].map((offset) => composeActionCard({
      archetype, actionId, layout: '1x2',
      grid: compose1x2Grid(profile, sheet, sheetRow, offset),
    }));
    await Promise.all([
      ...cards.map((card, idx) => writeFile(join(outDir, `ref2_h${idx}.png`), card.png)),
      writeFile(join(outDir, 'prompts.json'), canonicalStringify(prompts)),
    ]);
    return { files: ['ref2_h0.png', 'ref2_h1.png', 'ref2_h2.png', 'ref2_h3.png', 'prompts.json'] };
  }

  if (layout !== '2x4') {
    throw new Error(`unsupported virtual grid layout ${layout} for profile ${profile.id}`);
  }
  const card = composeActionCard({ archetype, actionId, layout: '2x4', grid: compose2x4Grid(profile, sheet, sheetRow) });
  await Promise.all([
    writeFile(join(outDir, 'ref2.png'), card.png),
    writeFile(join(outDir, 'prompts.json'), canonicalStringify(prompts)),
  ]);
  return { files: ['ref2.png', 'prompts.json'] };
}
