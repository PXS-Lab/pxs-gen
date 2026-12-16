/**
 * Fixed 10-pass 64x64 pxs-gen/2.0 compositor.
 *
 * Placement is always [32,50] + SLOT_ANCHORS[slot] + action[dx,dy] +
 * (cell - partAnchor). Pass order is frozen data in COMPOSITOR_PASSES and
 * outlines reuse the legacy raster/outline helpers.
 */

import {
  COMPOSITOR_PASSES,
  HUMANOID_64_BASE,
  SLOT_ANCHORS,
  type CharacterSlot,
  type GenericVfxId,
  type LayerGroup,
  type PoseRaster,
  type PoseVariant,
  type RGBA,
  type V2Palette,
  type V2Part,
} from '@pxs-gen/protocol';

import { applySelOutAo, createFrameRgba, inkSilhouette, writeBuffer } from '../outline.ts';
import { createBuffer, type Cell, type PixelBuffer } from '../raster.ts';
import { resolveRamp } from '../ramp.ts';

export const CANVAS = 64;
const ORIGIN_X = 32;
const ORIGIN_Y = 50;
const PELVIS_Y = HUMANOID_64_BASE.joints.hip_l[1];

export type V2FallbackSource = 'exact' | 'part' | 'base' | 'library';

export interface V2ScenePart {
  slot: CharacterSlot | 'vfx';
  part: V2Part;
  layer: LayerGroup;
  isBase: boolean;
  raster: PoseRaster;
  requestedPose: PoseVariant;
  resolvedPose: PoseVariant;
  fallbackSource: V2FallbackSource;
  sourcePath: string;
}

export interface V2PlacedCell {
  x: number;
  y: number;
  slot: CharacterSlot | 'vfx';
  partId: string;
  layer: LayerGroup;
  isBase: boolean;
  sourcePath: string;
  requestedPose: PoseVariant;
  resolvedPose: PoseVariant;
  fallbackSource: V2FallbackSource;
}

export interface ComposedFrame {
  readonly rgba: Uint8ClampedArray;
  readonly buffer: PixelBuffer;
  readonly placed: readonly V2PlacedCell[];
}

interface RampArt {
  readonly colors: readonly RGBA[];
  readonly outline: RGBA;
  readonly deep: RGBA;
  readonly dark: RGBA;
}

interface RenderCell extends V2PlacedCell {
  readonly rgba: RGBA;
  readonly material: string;
  readonly outline: RGBA;
  readonly deep: RGBA;
  readonly dark: RGBA;
  readonly vfx: boolean;
}

interface PaletteArt {
  readonly ramps: Readonly<Record<string, readonly string[]>>;
  readonly slotRamps: Readonly<Record<string, string>>;
  readonly vfxRampNames: Readonly<Partial<Record<GenericVfxId, string>>>;
  readonly ink: RGBA;
  readonly outline: V2Palette['outline'];
  readonly art: Map<string, RampArt>;
}

function hexToRgba(hex: string): RGBA {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
    255,
  ];
}

function buildPaletteArt(palette: V2Palette): PaletteArt {
  return {
    ramps: { ...HUMANOID_64_BASE.defaultRamps, ...palette.ramps },
    slotRamps: { ...HUMANOID_64_BASE.defaultSlotRamps, ...palette.slotRamps },
    vfxRampNames: palette.vfxRamps ?? {},
    ink: hexToRgba(palette.ink),
    outline: palette.outline,
    art: new Map(),
  };
}

function rampArtFor(slot: CharacterSlot | 'vfx', part: V2Part, palette: PaletteArt): { name: string; art: RampArt } {
  const name = slot === 'vfx'
    ? palette.vfxRampNames[part.vfxId as GenericVfxId]
    : palette.slotRamps[slot];
  if (typeof name !== 'string') {
    throw new Error(`v2 compositor: slot "${slot}" has no ramp binding`);
  }
  const cached = palette.art.get(name);
  if (cached) return { name, art: cached };
  const colors = palette.ramps[name];
  if (!colors || colors.length === 0) {
    throw new Error(`v2 compositor: unknown ramp "${name}"`);
  }
  const rgba = colors.map(hexToRgba);
  const derived = resolveRamp(rgba[0], undefined, palette.ink);
  const art: RampArt = {
    colors: rgba,
    outline: derived.outline,
    deep: derived.deep,
    dark: derived.dark,
  };
  palette.art.set(name, art);
  return { name, art };
}

function placePart(scene: V2ScenePart, dx: number, dy: number, palette: PaletteArt): RenderCell[] {
  const { name, art } = rampArtFor(scene.slot, scene.part, palette);
  const slotAnchor = SLOT_ANCHORS[scene.slot];
  const originX = ORIGIN_X + slotAnchor[0] + dx;
  const originY = ORIGIN_Y + slotAnchor[1] + dy;
  const { grid, anchor } = scene.raster;
  const cells: RenderCell[] = [];
  for (let row = 0; row < grid.length; row += 1) {
    const line = grid[row];
    for (let col = 0; col < line.length; col += 1) {
      const symbol = line[col];
      if (symbol === '.' || symbol === ' ') continue;
      const color = art.colors[Number(symbol) - 1];
      if (!color) {
        throw new Error(`v2 compositor: symbol "${symbol}" has no color in ramp "${name}"`);
      }
      cells.push({
        x: originX + col - anchor[0],
        y: originY + row - anchor[1],
        slot: scene.slot,
        partId: scene.part.id,
        layer: scene.layer,
        isBase: scene.isBase,
        sourcePath: scene.sourcePath,
        requestedPose: scene.requestedPose,
        resolvedPose: scene.resolvedPose,
        fallbackSource: scene.fallbackSource,
        rgba: color,
        material: name,
        outline: art.outline,
        deep: art.deep,
        dark: art.dark,
        vfx: scene.slot === 'vfx',
      });
    }
  }
  if (scene.slot === 'torso' || scene.slot === 'bust') {
    const pelvisLine = PELVIS_Y + dy;
    return cells.filter((cell) => cell.y <= pelvisLine);
  }
  return cells;
}

function toCell(cell: RenderCell, layerOrder: number, squareBottomCorners: boolean): Cell {
  return {
    rgba: cell.rgba,
    material: cell.material,
    shade: 2,
    layerOrder,
    outlineable: true,
    noOutline: false,
    vfx: cell.vfx,
    squareBottomCorners,
    deep: cell.deep,
    dark: cell.dark,
    outline: cell.outline,
    generated: false,
  };
}

function renderGroup(
  cells: readonly RenderCell[],
  squares: ReadonlySet<RenderCell>,
  outline: V2Palette['outline'],
  ink: RGBA,
  layerOrder: number,
): PixelBuffer {
  const buffer = createBuffer(CANVAS, CANVAS);
  for (const cell of cells) {
    if (cell.x < 0 || cell.y < 0 || cell.x >= CANVAS || cell.y >= CANVAS) continue;
    buffer.cells[cell.y * CANVAS + cell.x] = toCell(cell, layerOrder, squares.has(cell));
  }
  if (cells.length > 0) {
    inkSilhouette(buffer, outline === 'sel_out_unified' ? 'sel_out_unified' : 'sticker_unified', ink);
  }
  return buffer;
}

const PASS_SLOTS: Readonly<Record<string, readonly string[]>> = {
  cape: ['cape'],
  body_merged: ['legs', 'torso', 'bust'],
  legs_gear: ['legs_gear'],
  chest: ['chest'],
  vfx: ['vfx'],
  weapon: ['weapon'],
  arms_merged: ['arms', 'arms_gear'],
  head_hair_merged: ['head', 'hair'],
  helmet: ['helmet'],
  offhand: ['offhand'],
};

export function composeV2Frame(
  sceneParts: readonly V2ScenePart[],
  palette: V2Palette,
  dx: number,
  dy: number,
): ComposedFrame {
  const paletteArt = buildPaletteArt(palette);
  const bySlot = new Map<string, RenderCell[]>();
  const placed: V2PlacedCell[] = [];
  for (const scene of sceneParts) {
    const cells = placePart(scene, dx, dy, paletteArt);
    const existing = bySlot.get(scene.slot);
    if (existing) existing.push(...cells);
    else bySlot.set(scene.slot, cells);
    for (const cell of cells) {
      placed.push({
        x: cell.x,
        y: cell.y,
        slot: cell.slot,
        partId: cell.partId,
        layer: cell.layer,
        isBase: cell.isBase,
        sourcePath: cell.sourcePath,
        requestedPose: cell.requestedPose,
        resolvedPose: cell.resolvedPose,
        fallbackSource: cell.fallbackSource,
      });
    }
  }

  const finalBuffer = createBuffer(CANVAS, CANVAS);
  const owner: Array<string | null> = new Array<string | null>(CANVAS * CANVAS).fill(null);

  const blitGroup = (group: PixelBuffer, cells: readonly RenderCell[]): void => {
    const cellOwner = new Map<number, string>();
    for (const cell of cells) {
      if (cell.x < 0 || cell.y < 0 || cell.x >= CANVAS || cell.y >= CANVAS) continue;
      cellOwner.set(cell.y * CANVAS + cell.x, cell.slot);
    }
    for (let index = 0; index < finalBuffer.cells.length; index += 1) {
      const next = group.cells[index];
      if (!next) continue;
      finalBuffer.cells[index] = next;
      owner[index] = next.generated ? '__outline__' : (cellOwner.get(index) ?? null);
    }
  };

  for (const pass of COMPOSITOR_PASSES) {
    const layerOrder = COMPOSITOR_PASSES.indexOf(pass);
    if (pass === 'legs_gear') {
      const gearCells = bySlot.get('legs_gear') ?? [];
      if (gearCells.length === 0) continue;
      const legCells = bySlot.get('legs') ?? [];
      const squares = new Set<RenderCell>([...legCells, ...gearCells]);
      const temp = renderGroup([...legCells, ...gearCells], squares, palette.outline, paletteArt.ink, layerOrder);
      const tempOwner = new Map<number, string>();
      for (const cell of legCells) {
        if (cell.x < 0 || cell.y < 0 || cell.x >= CANVAS || cell.y >= CANVAS) continue;
        tempOwner.set(cell.y * CANVAS + cell.x, 'legs');
      }
      for (const cell of gearCells) {
        if (cell.x < 0 || cell.y < 0 || cell.x >= CANVAS || cell.y >= CANVAS) continue;
        tempOwner.set(cell.y * CANVAS + cell.x, 'legs_gear');
      }
      for (let index = 0; index < temp.cells.length; index += 1) {
        const next = temp.cells[index];
        if (!next) continue;
        const current = finalBuffer.cells[index];
        if (!next.generated) {
          const sourceSlot = tempOwner.get(index) ?? 'legs_gear';
          if (sourceSlot === 'legs' && current && !current.generated
            && (owner[index] === 'torso' || owner[index] === 'bust')) {
            continue;
          }
          finalBuffer.cells[index] = next;
          owner[index] = sourceSlot;
        } else {
          const currentProtected = current && !current.generated
            && (owner[index] === 'torso' || owner[index] === 'bust');
          if (currentProtected) continue;
          finalBuffer.cells[index] = next;
          owner[index] = '__outline__';
        }
      }
      continue;
    }

    const slots = PASS_SLOTS[pass] ?? [];
    const cells: RenderCell[] = [];
    for (const slot of slots) cells.push(...(bySlot.get(slot) ?? []));
    if (cells.length === 0) continue;
    const squares = new Set<RenderCell>(pass === 'body_merged' ? cells : []);
    const group = renderGroup(cells, squares, palette.outline, paletteArt.ink, layerOrder);
    blitGroup(group, cells);
  }

  if (palette.outline === 'sel_out_unified') applySelOutAo(finalBuffer);
  const rgba = createFrameRgba(CANVAS, CANVAS);
  writeBuffer(finalBuffer, rgba);
  return { rgba, buffer: finalBuffer, placed };
}
