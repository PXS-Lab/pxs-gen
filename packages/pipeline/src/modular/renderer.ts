import type {
  CharacterOutlineStyle,
  CharacterRecipe,
  ColorRamp,
  CompiledModularAnimation,
  CompiledModularCharacter,
  EquipSlotId,
  LayerFrameTransform,
  LayerGroupId,
  ModularAnimationSpec,
  ModularAssetRegistry,
  PaletteSpec,
  ParsedGrid,
  ParsedPart,
  PartCategory,
  PartSpec,
  PixelToken,
  Point2D,
  PoseVariant,
  RenderedFrame,
  ResolvedColorRamp,
  RGBA,
  SymbolMapping,
  WeaponClass,
} from './types.ts';

function clampByte(v: number): number {
  const n = Math.round(v);
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function mixRgba(a: RGBA, b: RGBA, t: number): RGBA {
  return [
    clampByte(a[0] + (b[0] - a[0]) * t),
    clampByte(a[1] + (b[1] - a[1]) * t),
    clampByte(a[2] + (b[2] - a[2]) * t),
    a[3],
  ];
}

export function resolveColorRamp(ramp: ColorRamp, ink: RGBA = [34, 28, 44, 255]): ResolvedColorRamp {
  const deep: RGBA = ramp.deep ?? [
    clampByte(ramp.dark[0] * 0.72 + ink[0] * 0.2),
    clampByte(ramp.dark[1] * 0.68 + ink[1] * 0.22),
    clampByte(ramp.dark[2] * 0.74 + ink[2] * 0.24),
    ramp.dark[3],
  ];
  const outline: RGBA = ramp.outline ?? mixRgba(deep, ink, 0.56);
  const highlight: RGBA = ramp.highlight ?? [
    clampByte(ramp.light[0] + (255 - ramp.light[0]) * 0.42),
    clampByte(ramp.light[1] + (250 - ramp.light[1]) * 0.36),
    clampByte(ramp.light[2] + (222 - ramp.light[2]) * 0.24),
    ramp.light[3],
  ];
  return {
    outline,
    deep,
    dark: ramp.dark,
    mid: ramp.mid,
    light: ramp.light,
    highlight,
  };
}

export function resolvePixelTokenRgba(palette: PaletteSpec, token: PixelToken): RGBA {
  if (token.rgba) return token.rgba;
  if (token.kind === 'ink') return palette.ink;
  const ramp =
    palette.slots[token.slot] ??
    palette.slots.armor ??
    Object.values(palette.slots)[0];
  if (!ramp) return [255, 0, 255, 255];
  if (token.shade === 1) return ramp.dark;
  if (token.shade === 2) return ramp.mid;
  if (token.shade === 3) return ramp.light;
  const resolved = resolveColorRamp(ramp, palette.ink);
  if (token.shade === 0) return resolved.outline;
  if (token.shade === 4) return resolved.highlight;
  return resolved.deep;
}

export function resolveSelOutColor(palette: PaletteSpec, slot: string): RGBA {
  const ramp = palette.slots[slot];
  if (!ramp) return palette.ink;
  return resolveColorRamp(ramp, palette.ink).outline;
}

const PRIMARY_SLOT: Record<PartCategory, string> = {
  body_head: 'skin',
  body_torso: 'undercloth',
  body_bust: 'skin',
  body_arms: 'skin',
  body_legs: 'skin',
  equip_hair: 'hair',
  equip_helmet: 'armor',
  equip_chest: 'armor',
  equip_arms_gear: 'armor',
  equip_legs_gear: 'boots',
  equip_cape: 'cloth',
  equip_weapon: 'metal',
  equip_offhand: 'wood',
  vfx: 'vfx',
};

const SECONDARY_SLOT: Record<PartCategory, string> = {
  body_head: 'hair',
  body_torso: 'undercloth',
  body_bust: 'skin',
  body_arms: 'undercloth',
  body_legs: 'undercloth',
  equip_hair: 'accent',
  equip_helmet: 'trim',
  equip_chest: 'trim',
  equip_arms_gear: 'trim',
  equip_legs_gear: 'trim',
  equip_cape: 'trim',
  equip_weapon: 'trim',
  equip_offhand: 'trim',
  vfx: 'vfx',
};

export function createDefaultSymbolMap(category: PartCategory): SymbolMapping {
  const primary = PRIMARY_SLOT[category];
  const secondary = SECONDARY_SLOT[category];

  return {
    '#': { kind: 'ink' },
    '1': { kind: 'color', slot: primary, shade: 1 },
    '2': { kind: 'color', slot: primary, shade: 2 },
    '3': { kind: 'color', slot: primary, shade: 3 },
    a: { kind: 'color', slot: secondary, shade: 1 },
    b: { kind: 'color', slot: secondary, shade: 2 },
    c: { kind: 'color', slot: secondary, shade: 3 },
    s: { kind: 'color', slot: 'skin', shade: 1 },
    S: { kind: 'color', slot: 'skin', shade: 2 },
    w: { kind: 'color', slot: 'skin', shade: 3 },
    e: { kind: 'ink' },
    E: { kind: 'color', slot: 'accent', shade: 3 },
    f: { kind: 'color', slot: 'hair', shade: 1 },
    F: { kind: 'color', slot: 'hair', shade: 2 },
    g: { kind: 'color', slot: 'hair', shade: 3 },
    r: { kind: 'color', slot: 'accent', shade: 1 },
    R: { kind: 'color', slot: 'accent', shade: 2 },
    Y: { kind: 'color', slot: 'accent', shade: 3 },
    m: { kind: 'color', slot: 'metal', shade: 1 },
    M: { kind: 'color', slot: 'metal', shade: 2 },
    W: { kind: 'color', slot: 'metal', shade: 3 },
    h: { kind: 'color', slot: 'wood', shade: 1 },
    H: { kind: 'color', slot: 'wood', shade: 2 },
    K: { kind: 'color', slot: 'wood', shade: 3 },
    l: { kind: 'color', slot: 'cloth', shade: 1 },
    L: { kind: 'color', slot: 'cloth', shade: 2 },
    p: { kind: 'color', slot: 'cloth', shade: 3 },
    u: { kind: 'color', slot: 'undercloth', shade: 1 },
    U: { kind: 'color', slot: 'undercloth', shade: 2 },
    v: { kind: 'color', slot: 'vfx', shade: 1 },
    V: { kind: 'color', slot: 'vfx', shade: 2 },
    Z: { kind: 'color', slot: 'vfx', shade: 3 },
  };
}

function parseGrid(
  partId: string,
  grid: string[],
  anchor: Point2D,
  symbolMap: SymbolMapping,
): ParsedGrid {
  const height = grid.length;
  const width = grid.reduce((max, row) => Math.max(max, row.length), 0);
  const pixels: (PixelToken | null)[] = new Array(width * height).fill(null);

  for (let y = 0; y < height; y++) {
    const row = grid[y] ?? '';
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]!;
      if (ch === '.' || ch === ' ') continue;
      const mapped = symbolMap[ch];
      if (!mapped) {
        throw new Error(`Unknown pixel symbol '${ch}' in part '${partId}' at (${x}, ${y})`);
      }
      pixels[y * width + x] = mapped;
    }
  }

  return { width, height, anchor: { ...anchor }, pixels };
}

export function parsePartSpec(spec: PartSpec): ParsedPart {
  const symbolMap: SymbolMapping = {
    ...createDefaultSymbolMap(spec.category),
    ...(spec.symbols ?? {}),
  };

  const defaultGrid = parseGrid(spec.id, spec.grid, spec.anchor, symbolMap);
  const variants: Partial<Record<PoseVariant, ParsedGrid>> = {};

  if (spec.variants) {
    for (const [variantName, def] of Object.entries(spec.variants)) {
      if (!def) continue;
      variants[variantName as PoseVariant] = parseGrid(
        `${spec.id}:${variantName}`,
        def.grid,
        def.anchor ?? spec.anchor,
        symbolMap,
      );
    }
  }

  return {
    id: spec.id,
    category: spec.category,
    role: spec.role,
    noOutline: Boolean(spec.noOutline || spec.category === 'vfx'),
    hidesHair: Boolean(spec.hidesHair),
    attackOnly: Boolean(spec.attackOnly),
    defaultGrid,
    variants,
  };
}

export function getVariantGrid(part: ParsedPart, variant?: PoseVariant): ParsedGrid {
  if (variant && variant !== 'default' && part.variants[variant]) {
    return part.variants[variant]!;
  }
  return part.defaultGrid;
}

function mergePaletteOverrides(
  base: PaletteSpec,
  overrides?: Partial<Record<string, ColorRamp>>,
): PaletteSpec {
  if (!overrides) return base;
  const entries = Object.entries(overrides).filter(([, ramp]) => Boolean(ramp)) as [
    string,
    ColorRamp,
  ][];
  if (entries.length === 0) return base;
  const mergedSlots: Record<string, ColorRamp> = { ...base.slots };
  for (const [slot, ramp] of entries) {
    mergedSlots[slot] = ramp;
  }
  return { ...base, slots: mergedSlots };
}

interface CompositeCell {
  token: PixelToken;
  noOutline: boolean;
  squareBottomCorners: boolean;
  layerOrder?: number;
  palette: PaletteSpec;
}

export const STANDARD_LAYER_ANCHORS: Record<LayerGroupId, Point2D> = {
  cape: { x: 0, y: -12 },
  legs: { x: 0, y: -5 },
  torso: { x: 0, y: -10 },
  bust: { x: 0, y: -10 },
  arms: { x: 0, y: -10 },
  head: { x: 0, y: -15 },
  offhand: { x: -6, y: -9 },
  weapon: { x: 6, y: -9 },
  vfx: { x: 6, y: -11 },
};

export const LARGE_LAYER_ANCHORS: Record<LayerGroupId, Point2D> = {
  cape: { x: -1, y: -22 },
  legs: { x: 0, y: -10 },
  torso: { x: 0, y: -20 },
  bust: { x: 0, y: -20 },
  arms: { x: 0, y: -20 },
  head: { x: 0, y: -29 },
  offhand: { x: -8, y: -14 },
  weapon: { x: 7, y: -13 },
  vfx: { x: 9, y: -18 },
};

export function resolveRecipeLayerAnchors(
  recipe: Pick<CharacterRecipe, 'rigProfile' | 'layerAnchors'>,
): Record<LayerGroupId, Point2D> {
  const base = recipe.rigProfile === 'large' ? LARGE_LAYER_ANCHORS : STANDARD_LAYER_ANCHORS;
  if (!recipe.layerAnchors) return base;
  return {
    cape: recipe.layerAnchors.cape ?? base.cape,
    legs: recipe.layerAnchors.legs ?? base.legs,
    torso: recipe.layerAnchors.torso ?? base.torso,
    bust: recipe.layerAnchors.bust ?? base.bust,
    arms: recipe.layerAnchors.arms ?? base.arms,
    head: recipe.layerAnchors.head ?? base.head,
    offhand: recipe.layerAnchors.offhand ?? base.offhand,
    weapon: recipe.layerAnchors.weapon ?? base.weapon,
    vfx: recipe.layerAnchors.vfx ?? base.vfx,
  };
}

export interface ModularRenderOptions {
  flipX?: boolean;
  hideEquipment?: boolean;
  outlineStyleOverride?: CharacterOutlineStyle;
  isAttackAnim?: boolean;
}

interface DrawTask {
  part: ParsedPart;
  x: number;
  y: number;
  variant?: PoseVariant;
  squareBottomCorners?: boolean;
  maxDstY?: number;
  palette?: PaletteSpec;
}

const OUTLINE_DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function compositeOutlineLayer(
  dstRgba: Uint8ClampedArray,
  w: number,
  h: number,
  tasks: DrawTask[],
  palette: PaletteSpec,
): void {
  if (tasks.length === 0) return;

  const cells: (CompositeCell | null)[] = new Array(w * h).fill(null);

  for (const task of tasks) {
    const grid = getVariantGrid(task.part, task.variant);
    const baseX = Math.round(task.x) - grid.anchor.x;
    const baseY = Math.round(task.y) - grid.anchor.y;

    for (let gy = 0; gy < grid.height; gy++) {
      const dstY = baseY + gy;
      if (dstY < 0 || dstY >= h) continue;
      if (task.maxDstY !== undefined && dstY > task.maxDstY) continue;
      for (let gx = 0; gx < grid.width; gx++) {
        const dstX = baseX + gx;
        if (dstX < 0 || dstX >= w) continue;
        const token = grid.pixels[gy * grid.width + gx];
        if (!token) continue;
        cells[dstY * w + dstX] = {
          token,
          noOutline: task.part.noOutline,
          squareBottomCorners: Boolean(task.squareBottomCorners),
          palette: task.palette ?? palette,
        };
      }
    }
  }

  const outlineMask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (cells[idx]) continue;
      for (const [dx, dy] of OUTLINE_DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const neighbor = cells[ny * w + nx];
        if (neighbor && !neighbor.noOutline && neighbor.token.kind === 'color') {
          outlineMask[idx] = 1;
          break;
        }
      }
    }
  }

  const cornerMask = new Uint8Array(w * h);
  for (let y = 1; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (cells[idx] || outlineMask[idx]) continue;
      if (!outlineMask[(y - 1) * w + x]) continue;
      for (const side of [-1, 1]) {
        const sx = x + side;
        if (sx < 0 || sx >= w) continue;
        const diag = cells[(y - 1) * w + sx];
        if (
          diag &&
          !diag.noOutline &&
          diag.token.kind === 'color' &&
          diag.squareBottomCorners &&
          outlineMask[y * w + sx]
        ) {
          cornerMask[idx] = 1;
          break;
        }
      }
    }
  }

  for (let idx = 0; idx < w * h; idx++) {
    const cell = cells[idx];
    const outOff = idx * 4;
    if (cell) {
      const [r, g, b, a] = resolvePixelTokenRgba(cell.palette, cell.token);
      dstRgba[outOff] = r;
      dstRgba[outOff + 1] = g;
      dstRgba[outOff + 2] = b;
      dstRgba[outOff + 3] = a;
    } else if (outlineMask[idx] || cornerMask[idx]) {
      dstRgba[outOff] = palette.ink[0];
      dstRgba[outOff + 1] = palette.ink[1];
      dstRgba[outOff + 2] = palette.ink[2];
      dstRgba[outOff + 3] = palette.ink[3];
    }
  }
}

export function renderPoseFrame(
  recipe: CharacterRecipe,
  registry: ModularAssetRegistry,
  layerPoses: Partial<Record<LayerGroupId, LayerFrameTransform>>,
  durationMs: number,
  options: ModularRenderOptions = {},
  partCache: Map<string, ParsedPart> = new Map(),
): RenderedFrame {
  const palette = registry.palettes[recipe.paletteId];
  if (!palette) {
    throw new Error(`Palette '${recipe.paletteId}' not found`);
  }

  const getPart = (partId: string | null | undefined): ParsedPart | null => {
    if (!partId) return null;
    const cached = partCache.get(partId);
    if (cached) return cached;
    const spec = registry.parts[partId];
    if (!spec) {
      throw new Error(`Part '${partId}' not found`);
    }
    const parsed = parsePartSpec(spec);
    partCache.set(partId, parsed);
    return parsed;
  };

  const originX = Math.floor(recipe.cellWidth / 2);
  const originY = recipe.groundY;
  const outlineStyle: CharacterOutlineStyle =
    options.outlineStyleOverride ??
    recipe.outlineStyle ??
    (palette.stylePreset === 'sunlit_craft' ? 'sel_out_unified' : 'classic_ink');

  const anchors = resolveRecipeLayerAnchors(recipe);
  const motionScale = recipe.animationMotionScale ?? (recipe.rigProfile === 'large' ? 1.5 : 1);

  const getLayerState = (group: LayerGroupId) => {
    const base = anchors[group];
    const t = layerPoses[group];
    return {
      x: originX + base.x + Math.round((t?.dx ?? 0) * motionScale),
      y: originY + base.y + Math.round((t?.dy ?? 0) * motionScale),
      variant: t?.variant,
      partOverride: t?.partOverride,
      hidden: Boolean(t?.hidden),
    };
  };

  const capeSt = getLayerState('cape');
  const legsSt = getLayerState('legs');
  const torsoSt = getLayerState('torso');
  const bustRaw = layerPoses.bust;
  const bustBase = anchors.bust;
  const bustSt = bustRaw
    ? {
        x: originX + bustBase.x + Math.round((bustRaw.dx ?? layerPoses.torso?.dx ?? 0) * motionScale),
        y: originY + bustBase.y + Math.round((bustRaw.dy ?? layerPoses.torso?.dy ?? 0) * motionScale),
        variant: bustRaw.variant,
        hidden: Boolean(bustRaw.hidden),
      }
    : {
        x: torsoSt.x,
        y: torsoSt.y,
        variant: torsoSt.variant,
        hidden: torsoSt.hidden,
      };
  const headSt = getLayerState('head');
  const armsSt = getLayerState('arms');
  const offhandSt = getLayerState('offhand');
  const weaponSt = getLayerState('weapon');
  const vfxSt = getLayerState('vfx');

  const w = recipe.cellWidth;
  const h = recipe.cellHeight;
  const rgba = new Uint8ClampedArray(w * h * 4);

  const slotPalettes = new Map<EquipSlotId, PaletteSpec>();
  const getSlotPalette = (slot: EquipSlotId): PaletteSpec => {
    const cached = slotPalettes.get(slot);
    if (cached) return cached;
    const merged = mergePaletteOverrides(palette, recipe.slotPaletteOverrides?.[slot]);
    slotPalettes.set(slot, merged);
    return merged;
  };

  const makeTask = (
    part: ParsedPart | null,
    x: number,
    y: number,
    variant?: PoseVariant,
    squareBottomCorners = false,
    maxDstY?: number,
    partPalette?: PaletteSpec,
  ): DrawTask | null =>
    part ? { part, x, y, variant, squareBottomCorners, maxDstY, palette: partPalette } : null;

  const unifiedCells: (CompositeCell | null)[] | null =
    outlineStyle === 'sel_out_unified' || outlineStyle === 'sticker_unified'
      ? new Array(w * h).fill(null)
      : null;
  let layerSeq = 0;

  const drawLayer = (tasks: (DrawTask | null)[]) => {
    const valid = tasks.filter((t): t is DrawTask => t !== null);
    if (valid.length === 0) return;
    if (unifiedCells) {
      const order = ++layerSeq;
      for (const task of valid) {
        const grid = getVariantGrid(task.part, task.variant);
        const baseX = Math.round(task.x) - grid.anchor.x;
        const baseY = Math.round(task.y) - grid.anchor.y;
        const taskPalette = task.palette ?? palette;
        for (let gy = 0; gy < grid.height; gy++) {
          const dstY = baseY + gy;
          if (dstY < 0 || dstY >= h) continue;
          if (task.maxDstY !== undefined && dstY > task.maxDstY) continue;
          for (let gx = 0; gx < grid.width; gx++) {
            const dstX = baseX + gx;
            if (dstX < 0 || dstX >= w) continue;
            const token = grid.pixels[gy * grid.width + gx];
            if (!token) continue;
            unifiedCells[dstY * w + dstX] = {
              token,
              noOutline: task.part.noOutline,
              squareBottomCorners: Boolean(task.squareBottomCorners),
              layerOrder: order,
              palette: taskPalette,
            };
          }
        }
      }
      return;
    }
    compositeOutlineLayer(rgba, w, h, valid, palette);
  };

  if (!options.hideEquipment && !capeSt.hidden) {
    drawLayer([
      makeTask(getPart(recipe.equipment.cape), capeSt.x, capeSt.y, capeSt.variant, false, undefined, getSlotPalette('cape')),
    ]);
  }

  const hasLegsOverride = legsSt.partOverride !== undefined;
  const legsPart = !legsSt.hidden
    ? getPart(hasLegsOverride ? legsSt.partOverride : recipe.body.legs)
    : null;
  const legsTopY =
    legsPart && !hasLegsOverride
      ? Math.round(legsSt.y) - getVariantGrid(legsPart, legsSt.variant).anchor.y
      : undefined;

  const coreTasks: (DrawTask | null)[] = [];
  if (!torsoSt.hidden) {
    coreTasks.push(makeTask(getPart(recipe.body.torso), torsoSt.x, torsoSt.y, torsoSt.variant, false, legsTopY));
  }
  if (!bustSt.hidden && recipe.body.bust) {
    coreTasks.push(makeTask(getPart(recipe.body.bust), bustSt.x, bustSt.y, bustSt.variant, false, legsTopY));
  }
  if (legsPart && !hasLegsOverride) {
    coreTasks.push(makeTask(legsPart, legsSt.x, legsSt.y, legsSt.variant, true));
  }
  drawLayer(coreTasks);
  if (legsPart && hasLegsOverride) {
    drawLayer([makeTask(legsPart, legsSt.x, legsSt.y, legsSt.variant, false)]);
  }

  if (!options.hideEquipment && !legsSt.hidden && !hasLegsOverride) {
    drawLayer([
      makeTask(getPart(recipe.equipment.legs_gear), legsSt.x, legsSt.y, legsSt.variant, true, undefined, getSlotPalette('legs_gear')),
    ]);
  }

  if (!options.hideEquipment && !torsoSt.hidden) {
    drawLayer([
      makeTask(getPart(recipe.equipment.chest), torsoSt.x, torsoSt.y, torsoSt.variant, false, undefined, getSlotPalette('chest')),
    ]);
  }

  if (!vfxSt.hidden && vfxSt.partOverride) {
    drawLayer([
      makeTask(getPart(vfxSt.partOverride), vfxSt.x, vfxSt.y, vfxSt.variant, false, undefined, getSlotPalette('weapon')),
    ]);
  }

  if (!options.hideEquipment && !weaponSt.hidden) {
    const wpnPart =
      weaponSt.partOverride !== undefined
        ? getPart(weaponSt.partOverride)
        : getPart(recipe.equipment.weapon);
    const skipAttackOnly =
      wpnPart?.attackOnly &&
      (!options.isAttackAnim || !weaponSt.variant || weaponSt.variant === 'default');
    if (!skipAttackOnly) {
      drawLayer([
        makeTask(wpnPart, weaponSt.x, weaponSt.y, weaponSt.variant, false, undefined, getSlotPalette('weapon')),
      ]);
    }
  }

  if (!armsSt.hidden) {
    drawLayer([
      makeTask(getPart(recipe.body.arms), armsSt.x, armsSt.y, armsSt.variant),
      options.hideEquipment
        ? null
        : makeTask(getPart(recipe.equipment.arms_gear), armsSt.x, armsSt.y, armsSt.variant, false, undefined, getSlotPalette('arms_gear')),
    ]);
  }

  if (!headSt.hidden) {
    const helmet = options.hideEquipment ? null : getPart(recipe.equipment.helmet);
    const hair = options.hideEquipment ? null : getPart(recipe.equipment.hair);
    drawLayer([
      makeTask(getPart(recipe.body.head), headSt.x, headSt.y, headSt.variant),
      hair && !(helmet && helmet.hidesHair) ? makeTask(hair, headSt.x, headSt.y, headSt.variant) : null,
    ]);
    if (helmet) {
      drawLayer([
        makeTask(helmet, headSt.x, headSt.y, headSt.variant, false, undefined, getSlotPalette('helmet')),
      ]);
    }
  }

  if (!options.hideEquipment && !offhandSt.hidden) {
    const offPart =
      offhandSt.partOverride !== undefined
        ? getPart(offhandSt.partOverride)
        : getPart(recipe.equipment.offhand);
    drawLayer([
      makeTask(offPart, offhandSt.x, offhandSt.y, offhandSt.variant, false, undefined, getSlotPalette('offhand')),
    ]);
  }

  if (unifiedCells) {
    const outlineSlot: (string | null)[] = new Array(w * h).fill(null);
    const outlinePalette: (PaletteSpec | null)[] = new Array(w * h).fill(null);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (unifiedCells[idx]) continue;
        for (const [dx, dy] of OUTLINE_DIRS) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const neighbor = unifiedCells[ny * w + nx];
          if (neighbor && !neighbor.noOutline && neighbor.token.kind === 'color') {
            outlineSlot[idx] = neighbor.token.slot;
            outlinePalette[idx] = neighbor.palette;
            break;
          }
        }
      }
    }

    for (let y = 1; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (unifiedCells[idx] || outlineSlot[idx]) continue;
        if (!outlineSlot[(y - 1) * w + x]) continue;
        for (const side of [-1, 1]) {
          const sx = x + side;
          if (sx < 0 || sx >= w) continue;
          const diag = unifiedCells[(y - 1) * w + sx];
          if (
            diag &&
            !diag.noOutline &&
            diag.token.kind === 'color' &&
            diag.squareBottomCorners &&
            outlineSlot[y * w + sx]
          ) {
            outlineSlot[idx] = diag.token.slot;
            outlinePalette[idx] = diag.palette;
            break;
          }
        }
      }
    }

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const outOff = idx * 4;
        const cell = unifiedCells[idx];
        if (cell) {
          let color = resolvePixelTokenRgba(cell.palette, cell.token);
          if (
            outlineStyle === 'sel_out_unified' &&
            y > 0 &&
            !cell.noOutline &&
            cell.token.kind === 'color' &&
            cell.token.shade !== 0 &&
            cell.token.slot !== 'vfx'
          ) {
            const above = unifiedCells[(y - 1) * w + x];
            if (
              above &&
              !above.noOutline &&
              above.token.kind === 'color' &&
              (above.layerOrder ?? 0) > (cell.layerOrder ?? 0) &&
              above.token.slot !== cell.token.slot
            ) {
              const ramp = cell.palette.slots[cell.token.slot];
              if (ramp) {
                const resolved = resolveColorRamp(ramp, cell.palette.ink);
                color = cell.token.shade <= 1 ? resolved.deep : ramp.dark;
              }
            }
          }
          rgba[outOff] = color[0];
          rgba[outOff + 1] = color[1];
          rgba[outOff + 2] = color[2];
          rgba[outOff + 3] = color[3];
        } else if (outlineSlot[idx]) {
          const outCol =
            outlineStyle === 'sticker_unified'
              ? palette.ink
              : resolveSelOutColor(outlinePalette[idx] ?? palette, outlineSlot[idx]!);
          rgba[outOff] = outCol[0];
          rgba[outOff + 1] = outCol[1];
          rgba[outOff + 2] = outCol[2];
          rgba[outOff + 3] = outCol[3];
        }
      }
    }
  }

  if (options.flipX) {
    const flipped = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const srcOff = (y * w + (w - 1 - x)) * 4;
        const dstOff = (y * w + x) * 4;
        flipped[dstOff] = rgba[srcOff];
        flipped[dstOff + 1] = rgba[srcOff + 1];
        flipped[dstOff + 2] = rgba[srcOff + 2];
        flipped[dstOff + 3] = rgba[srcOff + 3];
      }
    }
    return { width: w, height: h, durationMs, rgba: flipped };
  }

  return { width: w, height: h, durationMs, rgba };
}

export function resolveRecipeWeaponClass(
  recipe: CharacterRecipe,
  registry: ModularAssetRegistry,
  hideEquipment = false,
): WeaponClass {
  if (hideEquipment || !recipe.equipment.weapon) return 'unarmed';
  const weaponPart = registry.parts[recipe.equipment.weapon];
  if (!weaponPart) return 'unarmed';
  return weaponPart.weaponClass ?? 'sword';
}

export function resolveAnimationSpec(
  recipe: CharacterRecipe,
  animId: string,
  registry: ModularAssetRegistry,
  hideEquipment = false,
): ModularAnimationSpec {
  if (!hideEquipment && recipe.equipment.weapon) {
    const weaponPart = registry.parts[recipe.equipment.weapon];
    const overrideId = weaponPart?.animationOverrides?.[animId];
    if (overrideId) {
      const overrideSpec = registry.animations[overrideId];
      if (overrideSpec) return overrideSpec;
    }
  }
  if (animId === 'attack') {
    const weaponClass = resolveRecipeWeaponClass(recipe, registry, hideEquipment);
    const specific = registry.animations[`attack_${weaponClass}`];
    if (specific) return specific;
  }
  const spec = registry.animations[animId];
  if (!spec) {
    throw new Error(`Animation '${animId}' not found`);
  }
  return spec;
}

export function compileModularAnimation(
  recipe: CharacterRecipe,
  animSpec: ModularAnimationSpec,
  registry: ModularAssetRegistry,
  options: ModularRenderOptions = {},
  partCache: Map<string, ParsedPart> = new Map(),
): CompiledModularAnimation {
  const frameOptions: ModularRenderOptions = {
    ...options,
    isAttackAnim: options.isAttackAnim ?? animSpec.id.startsWith('attack'),
  };
  const frames = animSpec.frames.map((frame) =>
    renderPoseFrame(recipe, registry, frame.layers, frame.durationMs, frameOptions, partCache),
  );
  return {
    id: animSpec.id,
    name: animSpec.name,
    loop: animSpec.loop,
    frames,
    spec: animSpec,
  };
}

export function compileModularCharacter(
  recipe: CharacterRecipe,
  registry: ModularAssetRegistry,
  options: ModularRenderOptions = {},
): CompiledModularCharacter {
  const partCache = new Map<string, ParsedPart>();
  const hideEquipment = Boolean(options.hideEquipment);
  const animations: CompiledModularAnimation[] = recipe.animations.map((animId) => {
    const spec = resolveAnimationSpec(recipe, animId, registry, hideEquipment);
    const compiled = compileModularAnimation(recipe, spec, registry, options, partCache);
    return compiled.id === animId ? compiled : { ...compiled, id: animId };
  });

  if (recipe.animations.includes('attack')) {
    const weaponClass = resolveRecipeWeaponClass(recipe, registry, hideEquipment);
    const prefix = `attack_${weaponClass}_`;
    const compiledIds = new Set(animations.map((a) => a.id));
    for (const animKey of Object.keys(registry.animations).sort()) {
      if (!animKey.startsWith(prefix) || compiledIds.has(animKey)) continue;
      const spec = resolveAnimationSpec(recipe, animKey, registry, hideEquipment);
      const compiled = compileModularAnimation(recipe, spec, registry, options, partCache);
      animations.push(compiled.id === animKey ? compiled : { ...compiled, id: animKey });
      compiledIds.add(animKey);
    }
  }

  if (recipe.animations.includes('attack') || recipe.animations.includes('hit')) {
    const compiledIds = new Set(animations.map((a) => a.id));
    for (const extraAnimId of ['guard', 'parry_recoil'] as const) {
      if (compiledIds.has(extraAnimId) || !registry.animations[extraAnimId]) continue;
      const spec = resolveAnimationSpec(recipe, extraAnimId, registry, hideEquipment);
      const compiled = compileModularAnimation(recipe, spec, registry, options, partCache);
      animations.push(compiled.id === extraAnimId ? compiled : { ...compiled, id: extraAnimId });
      compiledIds.add(extraAnimId);
    }
  }

  const maxCols = Math.max(1, ...animations.map((a) => a.frames.length));
  const sheetWidth = maxCols * recipe.cellWidth;
  const sheetHeight = Math.max(1, animations.length) * recipe.cellHeight;
  const sheetRgba = new Uint8ClampedArray(sheetWidth * sheetHeight * 4);

  animations.forEach((anim, rowIdx) => {
    anim.frames.forEach((frame, colIdx) => {
      const dstX0 = colIdx * recipe.cellWidth;
      const dstY0 = rowIdx * recipe.cellHeight;
      for (let y = 0; y < frame.height; y++) {
        for (let x = 0; x < frame.width; x++) {
          const srcOff = (y * frame.width + x) * 4;
          const dstOff = ((dstY0 + y) * sheetWidth + (dstX0 + x)) * 4;
          sheetRgba[dstOff] = frame.rgba[srcOff]!;
          sheetRgba[dstOff + 1] = frame.rgba[srcOff + 1]!;
          sheetRgba[dstOff + 2] = frame.rgba[srcOff + 2]!;
          sheetRgba[dstOff + 3] = frame.rgba[srcOff + 3]!;
        }
      }
    });
  });

  return {
    recipe,
    animations,
    sheetWidth,
    sheetHeight,
    sheetRgba,
  };
}
