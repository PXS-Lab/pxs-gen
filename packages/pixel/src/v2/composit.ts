/**
 * Fixed 10-pass 64x64 pxs-gen/2.0 compositor.
 *
 * Every pass rasterizes into an isolated buffer, runs the silhouette outline
 * on that buffer only, then blits it onto the final frame in the frozen
 * `COMPOSITOR_PASSES` order. Placement is integer-only:
 * `[32,50] + SLOT_ANCHORS[slot] + part(dx,dy) + (cell - partAnchor)`.
 */

import {
  COMPOSITOR_PASSES,
  HUMANOID_64_BASE,
  SLOT_ANCHORS,
  type CharacterSlot,
  type ColorRamp,
  type GenericVfxId,
  type LayerGroup,
  type PaletteMaterial,
  type PoseRaster,
  type PoseVariant,
  type RGBA,
  type RampTier,
  type V2Palette,
  type V2Part,
} from '@pxs-gen/protocol';

import { applySelOutAo, createFrameRgba, inkSilhouette, writeBuffer } from '../outline.ts';
import { createBuffer, type Cell, type PixelBuffer } from '../raster.ts';
import { resolveColorRamp, type ResolvedRamp } from '../ramp.ts';

export const CANVAS = 64;
const ORIGIN_X = 32;
const ORIGIN_Y = 50;

export type V2FallbackSource = 'exact' | 'part' | 'base' | 'library';

export interface V2LayerTransform {
  dx: number;
  dy: number;
  variant: PoseVariant;
  hidden: boolean;
  partOverride: string | null;
}

export type V2LayerTransforms = Readonly<Record<LayerGroup, V2LayerTransform>>;

export interface V2ScenePart {
  slot: CharacterSlot | 'vfx';
  part: V2Part;
  layer: LayerGroup;
  isBase: boolean;
  raster: PoseRaster;
  dx: number;
  dy: number;
  requestedPose: PoseVariant;
  resolvedPose: PoseVariant;
  fallbackSource: V2FallbackSource;
  sourcePath: string;
  noOutline: boolean;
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
  noOutline: boolean;
}

export interface ComposedFrame {
  readonly rgba: Uint8ClampedArray;
  readonly buffer: PixelBuffer;
  readonly placed: readonly V2PlacedCell[];
}

interface RampArt {
  readonly name: string;
  readonly ramp: ResolvedRamp;
}

interface PaletteArt {
  readonly ramps: Readonly<Record<string, ColorRamp>>;
  readonly slotRamps: Readonly<Record<string, string>>;
  readonly vfxRampNames: Readonly<Partial<Record<GenericVfxId, string>>>;
  readonly materials: Readonly<Record<string, string>>;
  readonly ink: RGBA;
  readonly outline: V2Palette['outline'];
  readonly art: Map<string, RampArt>;
}

interface RenderCell extends V2PlacedCell {
  readonly rgba: RGBA;
  readonly material: string | null;
  readonly tier: RampTier;
  readonly outlineable: boolean;
  readonly outline: RGBA | null;
  readonly deep: RGBA | null;
  readonly dark: RGBA | null;
  readonly vfx: boolean;
}

const DIGIT_TIER = {
  '1': 'dark',
  '2': 'mid',
  '3': 'light',
  '4': 'highlight',
  '5': 'deep',
  '6': 'outline',
} as const satisfies Readonly<Record<string, RampTier>>;

const LETTER_MATERIAL: Readonly<Record<string, PaletteMaterial>> = {
  s: 'skin', S: 'skin',
  h: 'hair', H: 'hair',
  m: 'metal', M: 'metal',
  w: 'wood', W: 'wood',
  c: 'cloth', C: 'cloth',
  u: 'under', U: 'under',
  t: 'trim', T: 'trim',
  a: 'accent', A: 'accent',
  g: 'gem', G: 'gem',
  o: 'glow', O: 'glow',
  v: 'vfx', V: 'vfx',
  b: 'beta', B: 'beta',
};

function hexToRgba(hex: string): RGBA {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
    255,
  ];
}

function buildPaletteArt(palette: V2Palette): PaletteArt {
  const materials: Record<string, string> = {};
  for (const [name, rampName] of Object.entries(palette.materials ?? {})) {
    if (typeof rampName === 'string') materials[name] = rampName;
  }
  const vfxRampNames: Partial<Record<GenericVfxId, string>> = { ...(palette.vfxRamps ?? {}) };
  return {
    ramps: { ...HUMANOID_64_BASE.defaultRamps, ...palette.ramps },
    slotRamps: { ...HUMANOID_64_BASE.defaultSlotRamps, ...palette.slotRamps },
    vfxRampNames,
    materials,
    ink: hexToRgba(palette.ink),
    outline: palette.outline,
    art: new Map(),
  };
}

function rampArt(name: string, palette: PaletteArt): RampArt {
  const cached = palette.art.get(name);
  if (cached) return cached;
  const colors = palette.ramps[name];
  if (!colors) throw new Error(`v2 compositor: unknown ramp "${name}"`);
  const art: RampArt = { name, ramp: resolveColorRamp(colors, palette.ink) };
  palette.art.set(name, art);
  return art;
}

function primaryRampName(scene: V2ScenePart, palette: PaletteArt): string {
  if (scene.slot === 'vfx') {
    const vfxId = scene.part.vfxId;
    const byVfx = vfxId ? palette.vfxRampNames[vfxId] : undefined;
    return byVfx ?? palette.materials.vfx ?? 'vfx';
  }
  const name = palette.slotRamps[scene.slot];
  if (typeof name !== 'string') {
    throw new Error(`v2 compositor: slot "${scene.slot}" has no ramp binding`);
  }
  return name;
}

function materialRampName(
  material: PaletteMaterial,
  scene: V2ScenePart,
  palette: PaletteArt,
): string {
  if (material === 'primary') return primaryRampName(scene, palette);
  if (material === 'vfx' && scene.slot === 'vfx') return palette.materials.vfx ?? 'vfx';
  const name = palette.materials[material];
  if (typeof name !== 'string') {
    throw new Error(`v2 compositor: material "${material}" has no ramp binding`);
  }
  return name;
}

function placePart(scene: V2ScenePart, palette: PaletteArt): RenderCell[] {
  const slotAnchor = SLOT_ANCHORS[scene.slot];
  const originX = ORIGIN_X + slotAnchor[0] + scene.dx;
  const originY = ORIGIN_Y + slotAnchor[1] + scene.dy;
  const { grid, anchor } = scene.raster;
  const cells: RenderCell[] = [];

  for (let row = 0; row < grid.length; row += 1) {
    const line = grid[row];
    for (let col = 0; col < line.length; col += 1) {
      const symbol = line[col];
      if (symbol === '.' || symbol === ' ') continue;

      let rgba: RGBA;
      let material: string | null;
      let tier: RampTier;
      let outline: RGBA | null;
      let deep: RGBA | null;
      let dark: RGBA | null;
      let outlineable: boolean;
      const vfx = scene.slot === 'vfx';
      const noOutline = vfx ? true : scene.noOutline;

      if (symbol === '#') {
        rgba = palette.ink;
        material = null;
        tier = 'outline';
        outline = null;
        deep = null;
        dark = null;
        outlineable = false;
      } else {
        const digitTier = (DIGIT_TIER as Readonly<Record<string, RampTier | undefined>>)[symbol];
        let art: RampArt;
        if (digitTier) {
          const rebound = scene.part.symbols?.[symbol as '1' | '2' | '3' | '4' | '5' | '6'];
          art = rampArt(materialRampName(rebound ?? 'primary', scene, palette), palette);
          tier = digitTier;
        } else {
          const letterMaterial = LETTER_MATERIAL[symbol];
          if (!letterMaterial) {
            throw new Error(`v2 compositor: invalid raster symbol "${symbol}"`);
          }
          art = rampArt(materialRampName(letterMaterial, scene, palette), palette);
          tier = symbol === symbol.toLowerCase() ? 'dark' : 'light';
        }
        rgba = art.ramp[tier];
        material = art.name;
        outline = art.ramp.outline;
        deep = art.ramp.deep;
        dark = art.ramp.dark;
        outlineable = !noOutline;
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
        noOutline,
        rgba,
        outlineable,
        material,
        tier,
        outline,
        deep,
        dark,
        vfx,
      });
    }
  }
  return cells;
}

function toCell(cell: RenderCell, layerOrder: number, squareBottomCorners: boolean): Cell {
  return {
    rgba: cell.rgba,
    material: cell.material,
    tier: cell.tier,
    layerOrder,
    outlineable: cell.outlineable,
    noOutline: cell.noOutline,
    vfx: cell.vfx,
    squareBottomCorners,
    deep: cell.deep,
    dark: cell.dark,
    outline: cell.outline,
    generated: false,
  };
}

function renderPass(
  cells: readonly RenderCell[],
  squareSlots: ReadonlySet<string>,
  layerOrder: number,
  outline: V2Palette['outline'],
  ink: RGBA,
  skipOutline: boolean,
  placed: V2PlacedCell[],
): PixelBuffer {
  const buffer = createBuffer(CANVAS, CANVAS);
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
      noOutline: cell.noOutline,
    });
    if (cell.x < 0 || cell.y < 0 || cell.x >= CANVAS || cell.y >= CANVAS) continue;
    buffer.cells[cell.y * CANVAS + cell.x] = toCell(
      cell,
      layerOrder,
      squareSlots.has(cell.slot),
    );
  }
  if (!skipOutline) inkSilhouette(buffer, outline, ink);
  return buffer;
}

function blit(target: PixelBuffer, source: PixelBuffer): void {
  for (let index = 0; index < target.cells.length; index += 1) {
    const cell = source.cells[index];
    if (cell) target.cells[index] = cell;
  }
}

export function composeV2Frame(
  sceneParts: readonly V2ScenePart[],
  layers: V2LayerTransforms,
  palette: V2Palette,
): ComposedFrame {
  const paletteArt = buildPaletteArt(palette);
  const bySlot = new Map<string, RenderCell[]>();
  const placed: V2PlacedCell[] = [];

  const hideHair = sceneParts.some((scene) =>
    scene.slot === 'helmet'
    && scene.part.hidesHair === true
    && !layers.head.hidden);
  const vfxOverride = layers.vfx.partOverride;

  for (const scene of sceneParts) {
    if (layers[scene.layer].hidden) continue;
    if (scene.slot === 'hair' && hideHair) continue;
    if (scene.slot === 'weapon' && scene.part.attackOnly === true && layers.weapon.variant === 'default') continue;
    if (scene.slot === 'vfx' && (typeof vfxOverride !== 'string' || vfxOverride.length === 0)) continue;

    const cells = placePart(scene, paletteArt);
    const bucket = bySlot.get(scene.slot);
    if (bucket) bucket.push(...cells);
    else bySlot.set(scene.slot, cells);
  }

  const legsScene = sceneParts.find((scene) =>
    scene.slot === 'legs' && !layers.legs.hidden);
  const hasLegsPart = legsScene !== undefined;
  const legsTopY = legsScene
    ? ORIGIN_Y + SLOT_ANCHORS.legs[1] + layers.legs.dy - legsScene.raster.anchor[1]
    : null;

  const torsoCells = legsTopY === null
    ? bySlot.get('torso') ?? []
    : (bySlot.get('torso') ?? []).filter((cell) => cell.y <= legsTopY);
  const bustCells = legsTopY === null
    ? bySlot.get('bust') ?? []
    : (bySlot.get('bust') ?? []).filter((cell) => cell.y <= legsTopY);
  const legCells = bySlot.get('legs') ?? [];

  const finalBuffer = createBuffer(CANVAS, CANVAS);

  for (const pass of COMPOSITOR_PASSES) {
    const layerOrder = COMPOSITOR_PASSES.indexOf(pass);
    let cells: RenderCell[] = [];
    const squareSlots = new Set<string>();
    let skipOutline = false;

    switch (pass) {
      case 'cape':
        cells = bySlot.get('cape') ?? [];
        break;
      case 'body_merged':
        cells = [...torsoCells, ...bustCells, ...legCells];
        squareSlots.add('legs');
        break;
      case 'legs_gear':
        if (layers.legs.hidden || !hasLegsPart) break;
        cells = bySlot.get('legs_gear') ?? [];
        squareSlots.add('legs_gear');
        break;
      case 'chest':
        cells = bySlot.get('chest') ?? [];
        break;
      case 'vfx':
        cells = bySlot.get('vfx') ?? [];
        skipOutline = true;
        break;
      case 'weapon':
        cells = bySlot.get('weapon') ?? [];
        break;
      case 'arms_merged':
        cells = [...(bySlot.get('arms') ?? []), ...(bySlot.get('arms_gear') ?? [])];
        break;
      case 'head_hair_merged':
        cells = [
          ...(bySlot.get('head') ?? []),
          ...(hideHair ? [] : bySlot.get('hair') ?? []),
        ];
        break;
      case 'helmet':
        cells = bySlot.get('helmet') ?? [];
        break;
      case 'offhand':
        cells = bySlot.get('offhand') ?? [];
        break;
    }

    if (cells.length === 0) continue;
    const group = renderPass(
      cells,
      squareSlots,
      layerOrder,
      palette.outline,
      paletteArt.ink,
      skipOutline,
      placed,
    );
    blit(finalBuffer, group);
  }

  if (palette.outline === 'sel_out_unified') applySelOutAo(finalBuffer);
  const rgba = createFrameRgba(CANVAS, CANVAS);
  writeBuffer(finalBuffer, rgba);
  return { rgba, buffer: finalBuffer, placed };
}
