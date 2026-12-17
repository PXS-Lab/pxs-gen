import { resolveColorRamp, type ResolvedRamp } from '@pxs-gen/pixel';
import { BODY_SLOTS, HUMANOID_64_BASE, type BodySlot, type CharacterSlot, type ColorRamp, type GenericVfxId, type PaletteMaterial, type PoseVariant, type RGBA, type V2Bundle, type V2Part } from '@pxs-gen/protocol';

import { decodePng } from './png.ts';
import { WorkspaceError } from './transaction.ts';

export interface RegionPatch {
  row: number;
  col: number;
  rows: string[];
  variant?: PoseVariant;
  boundsMode: 'strict' | 'truncate';
  anchorDelta?: { x: number; y: number };
}

export interface ExactPngImportResult {
  width: number;
  height: number;
  grid: string[];
}

export type WorkspaceOperation =
  | { kind: 'upsert_part'; part: V2Part }
  | { kind: 'patch_part_region'; partId: string; patch: RegionPatch }
  | { kind: 'patch_part_anchor'; partId: string; delta: { x: number; y: number }; variant?: PoseVariant }
  | { kind: 'import_png'; partId: string; bytes: Uint8Array };

interface MutableRaster {
  grid: string[];
  anchor: [number, number];
}

interface MutablePart {
  id: string;
  slot: CharacterSlot | 'vfx';
  raster: {
    default: MutableRaster;
    poses?: Record<string, MutableRaster>;
  };
  hidesHair?: boolean;
  noOutline?: boolean;
  attackOnly?: boolean;
  vfxId?: GenericVfxId;
  symbols?: Readonly<Partial<Record<'1' | '2' | '3' | '4' | '5' | '6', PaletteMaterial>>>;
}

interface MutablePalette {
  ramps: Record<string, ColorRamp>;
  materials?: Readonly<Partial<Record<Exclude<PaletteMaterial, 'primary'>, string>>>;
  slotRamps: Record<string, string>;
  vfxRamps?: Record<string, string>;
  outline: V2Bundle['palette']['outline'];
  ink: string;
}

interface MutableBundle {
  schemaVersion: V2Bundle['schemaVersion'];
  id: string;
  base: V2Bundle['base'];
  actionLib: V2Bundle['actionLib'];
  palette: MutablePalette;
  parts: Record<string, MutablePart>;
  vfxParts?: Record<string, MutablePart>;
  equipment: Record<string, string>;
  vfx?: Record<string, string>;
  actionExtensions?: V2Bundle['actionExtensions'];
}

export interface AppliedOperation {
  bundle: V2Bundle;
  result: unknown;
}

function findPart(bundle: Pick<MutableBundle, 'parts' | 'vfxParts'>, partId: string): MutablePart {
  for (const part of Object.values(bundle.parts)) {
    if (part?.id === partId) return part;
  }
  for (const part of Object.values(bundle.vfxParts ?? {})) {
    if (part?.id === partId) return part;
  }
  throw new WorkspaceError('PART_MISSING', `part "${partId}" is not declared`);
}

function integerDelta(delta: { x: number; y: number }): void {
  if (!Number.isSafeInteger(delta.x) || !Number.isSafeInteger(delta.y)) {
    throw new WorkspaceError('PATCH_SHAPE', 'anchor delta must contain safe integers');
  }
}

function targetRaster(part: MutablePart, variant: PoseVariant | undefined): MutableRaster {
  if (variant === undefined) return part.raster.default;
  const raster = part.raster.poses?.[variant];
  if (!raster) throw new WorkspaceError('PATCH_SHAPE', `pose raster "${variant}" is not declared`);
  return raster;
}

function patchRegion(bundle: MutableBundle, operation: Extract<WorkspaceOperation, { kind: 'patch_part_region' }>): void {
  const { partId, patch } = operation;
  const part = findPart(bundle, partId);
  if (
    !Number.isSafeInteger(patch.row) ||
    !Number.isSafeInteger(patch.col) ||
    !Array.isArray(patch.rows) ||
    patch.rows.length === 0 ||
    !patch.rows.every((row) => typeof row === 'string') ||
    patch.rows[0].length === 0 ||
    !patch.rows.every((row) => row.length === patch.rows[0].length)
  ) {
    throw new WorkspaceError('PATCH_SHAPE', 'patch rows must be a non-empty array of non-empty equal-length strings');
  }
  if (patch.boundsMode !== 'strict' && patch.boundsMode !== 'truncate') {
    throw new WorkspaceError('PATCH_SHAPE', 'boundsMode must be strict or truncate');
  }
  if (patch.anchorDelta) integerDelta(patch.anchorDelta);
  const raster = targetRaster(part, patch.variant);
  const grid = raster.grid;
  const height = grid.length;
  const width = grid[0]?.length ?? 0;
  if (patch.boundsMode === 'strict') {
    for (let row = 0; row < patch.rows.length; row += 1) {
      for (let col = 0; col < patch.rows[row].length; col += 1) {
        const y = patch.row + row;
        const x = patch.col + col;
        if (x >= 0 && y >= 0 && x < width && y < height) continue;
        throw new WorkspaceError('PATCH_BOUNDS', `patch cell (${String(y)}, ${String(x)}) is outside the grid`, { row: y, col: x });
      }
    }
  }
  const next = [...grid];
  for (let row = 0; row < patch.rows.length; row += 1) {
    const y = patch.row + row;
    if (y < 0 || y >= height) continue;
    let line = next[y];
    for (let col = 0; col < patch.rows[row].length; col += 1) {
      const x = patch.col + col;
      if (x < 0 || x >= width) continue;
      const symbol = patch.rows[row][col];
      if (symbol === ' ') continue;
      line = `${line.slice(0, x)}${symbol === '!' ? '.' : symbol}${line.slice(x + 1)}`;
    }
    next[y] = line;
  }
  raster.grid = next;
  if (patch.anchorDelta) {
    raster.anchor = [raster.anchor[0] + patch.anchorDelta.x, raster.anchor[1] + patch.anchorDelta.y];
  }
}

function applyAnchor(bundle: MutableBundle, partId: string, delta: { x: number; y: number }, variant: PoseVariant | undefined): void {
  integerDelta(delta);
  const raster = targetRaster(findPart(bundle, partId), variant);
  raster.anchor = [raster.anchor[0] + delta.x, raster.anchor[1] + delta.y];
}

function upsertPart(bundle: MutableBundle, part: V2Part): void {
  const copy = structuredClone(part) as unknown as MutablePart;
  if (copy.slot === 'vfx') {
    bundle.vfxParts = bundle.vfxParts ?? {};
    bundle.vfxParts[copy.id] = copy;
    if (bundle.vfx) {
      for (const [vfxId, partId] of Object.entries(bundle.vfx)) {
        if (partId === copy.id && vfxId !== copy.vfxId) delete bundle.vfx[vfxId];
      }
    }
    if (copy.vfxId) {
      bundle.vfx = bundle.vfx ?? {};
      bundle.vfx[copy.vfxId] = copy.id;
    }
    return;
  }
  bundle.parts[copy.slot] = copy;
  if (!(BODY_SLOTS as readonly string[]).includes(copy.slot)) {
    bundle.equipment[copy.slot] = copy.id;
  }
}

const DIGIT_TIER: Readonly<Record<'1' | '2' | '3' | '4' | '5' | '6', keyof ResolvedRamp>> = {
  '1': 'dark',
  '2': 'mid',
  '3': 'light',
  '4': 'highlight',
  '5': 'deep',
  '6': 'outline',
};

function hexToRgba(hex: string): RGBA {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
    255,
  ];
}

function rgbaHex(rgba: RGBA): string {
  return `#${[rgba[0], rgba[1], rgba[2]].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

/** Mirrors the compositor's material-to-ramp bindings, including VFX fallbacks. */
function rampFor(part: MutablePart, palette: MutablePalette, material: PaletteMaterial): ColorRamp {
  let rampName: string | undefined;
  if (material === 'primary') {
    if (part.slot === 'vfx') {
      rampName = (part.vfxId ? palette.vfxRamps?.[part.vfxId] : undefined)
        ?? palette.materials?.vfx
        ?? 'vfx';
    } else {
      rampName = palette.slotRamps[part.slot] ?? HUMANOID_64_BASE.defaultSlotRamps[part.slot as BodySlot];
    }
  } else if (material === 'vfx' && part.slot === 'vfx') {
    rampName = palette.materials?.vfx ?? 'vfx';
  } else {
    rampName = palette.materials?.[material];
  }
  const ramp = rampName
    ? palette.ramps[rampName]
      ?? HUMANOID_64_BASE.defaultRamps[rampName as keyof typeof HUMANOID_64_BASE.defaultRamps]
    : undefined;
  if (!ramp) {
    throw new WorkspaceError('PATCH_SHAPE', `part "${part.id}" has no palette ramp for material "${material}"`);
  }
  return ramp;
}

/** Reverse lookup from the effective resolved tiers of every digit symbol. */
function symbolColors(part: MutablePart, palette: MutablePalette): Map<string, string> {
  const ink = hexToRgba(palette.ink);
  const symbols = new Map<string, string>();
  for (const digit of ['1', '2', '3', '4', '5', '6'] as const) {
    const material = part.symbols?.[digit] ?? 'primary';
    const resolved = resolveColorRamp(rampFor(part, palette, material), ink);
    symbols.set(rgbaHex(resolved[DIGIT_TIER[digit]]), digit);
  }
  return symbols;
}

function importPng(bundle: MutableBundle, operation: Extract<WorkspaceOperation, { kind: 'import_png' }>): ExactPngImportResult {
  const part = findPart(bundle, operation.partId);
  const symbols = symbolColors(part, bundle.palette);
  const decoded = decodePng(operation.bytes);
  const grid: string[] = [];
  for (let y = 0; y < decoded.height; y += 1) {
    let row = '';
    for (let x = 0; x < decoded.width; x += 1) {
      const offset = (y * decoded.width + x) * 4;
      const rgba: RGBA = [
        decoded.rgba[offset],
        decoded.rgba[offset + 1],
        decoded.rgba[offset + 2],
        decoded.rgba[offset + 3],
      ];
      if (rgba[3] === 0) {
        row += '.';
        continue;
      }
      if (rgba[3] !== 255) {
        throw new WorkspaceError('IMPORT_INPUT_INVALID', 'PNG pixels must be fully transparent or opaque', { x, y, rgba });
      }
      const hex = `#${[rgba[0], rgba[1], rgba[2]].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
      const symbol = symbols.get(hex);
      if (symbol === undefined) {
        throw new WorkspaceError('IMPORT_INPUT_INVALID', `PNG pixel color ${hex} is not in the part palette ramp`, { x, y, rgba, color: hex });
      }
      row += symbol;
    }
    grid.push(row);
  }
  part.raster.default.grid = grid;
  return { width: decoded.width, height: decoded.height, grid };
}

export function applyWorkspaceOperation(
  current: V2Bundle,
  operation: WorkspaceOperation,
): AppliedOperation {
  const bundle = structuredClone(current) as unknown as MutableBundle;
  let result: unknown;
  switch (operation.kind) {
    case 'upsert_part':
      upsertPart(bundle, operation.part);
      result = operation.part;
      break;
    case 'patch_part_region':
      patchRegion(bundle, operation);
      result = findPart(bundle, operation.partId);
      break;
    case 'patch_part_anchor':
      applyAnchor(bundle, operation.partId, operation.delta, operation.variant);
      result = findPart(bundle, operation.partId);
      break;
    case 'import_png':
      result = importPng(bundle, operation);
      break;
  }
  return { bundle: bundle as unknown as V2Bundle, result };
}
