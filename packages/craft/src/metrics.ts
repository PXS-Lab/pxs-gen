import type {
  CharacterBundle,
  ColorRamp,
  DirectionId,
  PartAsset,
  Pxs2DSymbolDef,
  RGBA,
} from '@pxs-gen/protocol';
import { compilePixelCharacter, type ResolvedRamp } from '@pxs-gen/pixel';

export const OUTLINE_MATERIAL = '__outline';

export interface CraftFrame {
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8Array | Uint8ClampedArray;
  readonly material: ReadonlyArray<string | null>;
  readonly shade: ReadonlyArray<number | null>;
}

export interface CraftThresholds {
  readonly maxOuter2pxPct: number;
  readonly maxLCornerDoubles: number;
  readonly maxOrphanColorPct: number;
  readonly maxFlatBlobPct: number;
  readonly minShadesPerPrimary: number;
  readonly requireNonStaticFrameDelta: boolean;
}

export const DEFAULT_CRAFT_THRESHOLDS: Readonly<CraftThresholds> = {
  maxOuter2pxPct: 5,
  maxLCornerDoubles: 0,
  maxOrphanColorPct: 2,
  maxFlatBlobPct: 35,
  minShadesPerPrimary: 3,
  requireNonStaticFrameDelta: true,
};

export type CraftGateId = 'outer2px' | 'lCorner' | 'orphanColor' | 'flatBlob' | 'shadesPerPrimary' | 'nonStaticFrameDelta';
export type GateVerdict = 'pass' | 'fail' | 'skipped';

export interface FrameMetrics {
  outer2pxCount: number;
  outer2pxPct: number;
  lCornerDoubles: number;
  orphanColorCount: number;
  orphanColorPct: number;
  flatBlobArea: number;
  flatBlobPct: number;
  opaqueCount: number;
  materialCount: number;
  primaries: string[];
  shadesByPrimary: Readonly<Record<string, number[]>>;
  minShadesPerPrimary: number;
}

export interface CraftFailure {
  code: CraftFailureCode;
  gate: CraftGateId;
  frameIndex: number | null;
  metric: string;
  value: number | boolean;
  threshold: number | boolean;
  operator: '<=' | '>=' | '==';
  message: string;
}

export interface CraftAudit {
  schema: 'pxs-gen/craft-audit/1';
  passed: boolean;
  thresholds: CraftThresholds;
  frames: ReadonlyArray<{ metrics: FrameMetrics; gates: Readonly<Record<CraftGateId, GateVerdict>> }>;
  sequence: { frameCount: number; deltas: number[]; nonStaticFrameDelta: boolean | null; gate: GateVerdict };
  worst: {
    outer2pxPct: number;
    lCornerDoubles: number;
    orphanColorPct: number;
    flatBlobPct: number;
    minShadesPerPrimary: number;
  };
  failures: CraftFailure[];
}

export type CraftErrorCode = 'CRAFT_INPUT_INVALID' | 'CRAFT_FRAME_EMPTY' | 'CRAFT_LUT_MISS' | 'CRAFT_GATE_FAILED';
export type CraftFailureCode =
  | 'CRAFT_OUTER_2PX'
  | 'CRAFT_L_CORNER'
  | 'CRAFT_ORPHAN_COLOR'
  | 'CRAFT_FLAT_BLOB'
  | 'CRAFT_SHADES_PRIMARY'
  | 'CRAFT_STATIC_FRAMES';

export class CraftError extends Error {
  readonly code: CraftErrorCode;
  readonly details?: unknown;

  constructor(code: CraftErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'CraftError';
    this.code = code;
    this.details = details;
  }
}

export interface CraftActionFrames {
  actionId: string;
  frames: CraftFrame[];
}

export interface BundleCraftAudit {
  schema: 'pxs-gen/craft-bundle-audit/1';
  passed: boolean;
  actions: Readonly<Record<string, CraftAudit>>;
}

function invalid(message: string, details?: unknown): never {
  throw new CraftError('CRAFT_INPUT_INVALID', message, details);
}

function byString(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function pct(numerator: number, denominator: number): number {
  return denominator === 0 ? 100 : Math.floor((10000 * numerator) / denominator + 0.5) / 100;
}

function pixelKey(rgba: Uint8Array | Uint8ClampedArray, index: number): number {
  const offset = index * 4;
  return ((rgba[offset] << 24) | (rgba[offset + 1] << 16) | (rgba[offset + 2] << 8) | rgba[offset + 3]) >>> 0;
}

function assertFrame(frame: CraftFrame): void {
  if (!frame || !Number.isInteger(frame.width) || frame.width < 1 || !Number.isInteger(frame.height) || frame.height < 1) {
    invalid('craft frame width and height must be positive integers');
  }
  const total = frame.width * frame.height;
  if (!frame.rgba || frame.rgba.length !== total * 4) {
    invalid('craft frame rgba length must equal width * height * 4', { width: frame.width, height: frame.height });
  }
  if (!frame.material || frame.material.length !== total || !frame.shade || frame.shade.length !== total) {
    invalid('craft frame material and shade lengths must equal width * height');
  }
  for (let index = 0; index < total; index += 1) {
    const opaque = frame.rgba[index * 4 + 3] > 0;
    const material = frame.material[index];
    const shade = frame.shade[index];
    if (opaque) {
      if (material === null || shade === null) {
        invalid('an opaque craft pixel needs both material and shade', { index, material, shade });
      }
      if (typeof material !== 'string') {
        invalid('an opaque craft pixel material must be a string', { index, material });
      }
      if (!Number.isInteger(shade) || shade < 0 || shade > 5) {
        invalid('an opaque craft pixel shade must be an integer in 0..5', { index, shade });
      }
    } else if (material !== null || shade !== null) {
      invalid('a transparent craft pixel must have null material and shade', { index, material, shade });
    }
  }
}

function frameFromCompiled(
  width: number,
  height: number,
  rgba: Uint8ClampedArray,
  lookup: ReadonlyMap<number, { material: string; shade: number } | null>,
): CraftFrame {
  const total = width * height;
  const material = new Array<string | null>(total).fill(null);
  const shade = new Array<number | null>(total).fill(null);
  for (let index = 0; index < total; index += 1) {
    const offset = index * 4;
    if (rgba[offset + 3] === 0) continue;
    const key = ((rgba[offset] << 24) | (rgba[offset + 1] << 16) | (rgba[offset + 2] << 8) | rgba[offset + 3]) >>> 0;
    const entry = lookup.get(key);
    if (!entry) {
      throw new CraftError('CRAFT_LUT_MISS', 'compiled pixel colour has no material/shade lookup entry', {
        index,
        x: index % width,
        y: Math.floor(index / width),
        rgba: [rgba[offset], rgba[offset + 1], rgba[offset + 2], rgba[offset + 3]],
        key,
      });
    }
    material[index] = entry.material;
    shade[index] = entry.shade;
  }
  return { width, height, rgba, material, shade };
}

export function measureFrame(frame: CraftFrame): FrameMetrics {
  assertFrame(frame);
  const { width, height, rgba, material, shade } = frame;
  const total = width * height;
  const opaque = new Uint8Array(total);
  const materialCounts = new Map<string, number>();
  const materialShades = new Map<string, Set<number>>();
  let opaqueCount = 0;
  let materialCount = 0;

  for (let index = 0; index < total; index += 1) {
    if (rgba[index * 4 + 3] === 0) continue;
    opaque[index] = 1;
    opaqueCount += 1;
    const pixelMaterial = material[index];
    if (pixelMaterial === null || pixelMaterial === OUTLINE_MATERIAL) continue;
    materialCount += 1;
    materialCounts.set(pixelMaterial, (materialCounts.get(pixelMaterial) ?? 0) + 1);
    let shades = materialShades.get(pixelMaterial);
    if (!shades) {
      shades = new Set<number>();
      materialShades.set(pixelMaterial, shades);
    }
    shades.add(shade[index] as number);
  }
  if (opaqueCount === 0) {
    throw new CraftError('CRAFT_FRAME_EMPTY', 'craft frame has no opaque pixels', { width, height });
  }

  let outer2pxCount = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (opaque[y * width + x] && (x < 2 || x >= width - 2 || y < 2 || y >= height - 2)) outer2pxCount += 1;
    }
  }

  let lCornerDoubles = 0;
  for (let y = 0; y < height - 1; y += 1) {
    for (let x = 0; x < width - 1; x += 1) {
      const topLeft = opaque[y * width + x];
      const topRight = opaque[y * width + x + 1];
      const bottomLeft = opaque[(y + 1) * width + x];
      const bottomRight = opaque[(y + 1) * width + x + 1];
      if ((topLeft && bottomRight && !topRight && !bottomLeft) || (topRight && bottomLeft && !topLeft && !bottomRight)) {
        lCornerDoubles += 1;
      }
    }
  }

  let orphanColorCount = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      if (!opaque[index] || material[index] === OUTLINE_MATERIAL) continue;
      let hasSameMaterial = false;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const neighbour = ny * width + nx;
        if (opaque[neighbour] && material[neighbour] === material[index]) {
          hasSameMaterial = true;
          break;
        }
      }
      if (!hasSameMaterial) orphanColorCount += 1;
    }
  }

  const visited = new Uint8Array(total);
  let flatBlobArea = 0;
  for (let start = 0; start < total; start += 1) {
    if (visited[start] || !opaque[start] || material[start] === OUTLINE_MATERIAL) continue;
    const key = pixelKey(rgba, start);
    const stack = [start];
    visited[start] = 1;
    let area = 0;
    while (stack.length > 0) {
      const index = stack.pop() as number;
      area += 1;
      const x = index % width;
      const y = Math.floor(index / width);
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const neighbour = ny * width + nx;
        if (visited[neighbour] || !opaque[neighbour] || material[neighbour] === OUTLINE_MATERIAL) continue;
        if (pixelKey(rgba, neighbour) !== key) continue;
        visited[neighbour] = 1;
        stack.push(neighbour);
      }
    }
    if (area > flatBlobArea) flatBlobArea = area;
  }

  const counted = [...materialCounts.entries()].sort((a, b) => byString(a[0], b[0]));
  const threshold = 0.1 * materialCount;
  let primaries = counted.filter(([, count]) => count >= threshold).map(([name]) => name);
  if (primaries.length === 0 && counted.length > 0) {
    let largest = counted[0];
    for (const entry of counted) {
      if (entry[1] > largest[1] || (entry[1] === largest[1] && entry[0] < largest[0])) largest = entry;
    }
    primaries = [largest[0]];
  }
  primaries.sort(byString);

  const shadesByPrimary: Record<string, number[]> = {};
  let minShadesPerPrimary = materialCount === 0 ? 0 : Number.POSITIVE_INFINITY;
  for (const name of primaries) {
    const shades = [...(materialShades.get(name) ?? [])].filter((value) => value >= 1 && value <= 5).sort((a, b) => a - b);
    shadesByPrimary[name] = shades;
    minShadesPerPrimary = Math.min(minShadesPerPrimary, shades.length);
  }
  if (!Number.isFinite(minShadesPerPrimary)) minShadesPerPrimary = 0;

  return {
    outer2pxCount,
    outer2pxPct: pct(outer2pxCount, opaqueCount),
    lCornerDoubles,
    orphanColorCount,
    orphanColorPct: pct(orphanColorCount, materialCount),
    flatBlobArea,
    flatBlobPct: pct(flatBlobArea, materialCount),
    opaqueCount,
    materialCount,
    primaries,
    shadesByPrimary,
    minShadesPerPrimary,
  };
}

function failure(
  code: CraftFailureCode,
  gate: CraftGateId,
  frameIndex: number | null,
  metric: string,
  value: number | boolean,
  threshold: number | boolean,
  operator: '<=' | '>=' | '==',
  message: string,
): CraftFailure {
  return { code, gate, frameIndex, metric, value, threshold, operator, message };
}

export function auditCraft(frames: readonly CraftFrame[], thresholds: Partial<CraftThresholds> = {}): CraftAudit {
  if (!Array.isArray(frames) || frames.length === 0) {
    throw new CraftError('CRAFT_INPUT_INVALID', 'auditCraft requires at least one frame', { frameCount: frames?.length });
  }
  const effective: CraftThresholds = { ...DEFAULT_CRAFT_THRESHOLDS, ...thresholds };
  const metrics = frames.map((frame) => measureFrame(frame));
  const { width, height } = frames[0];
  for (let index = 1; index < frames.length; index += 1) {
    if (frames[index].width !== width || frames[index].height !== height) {
      throw new CraftError('CRAFT_INPUT_INVALID', 'all audited frames must share dimensions', {
        first: { width, height },
        frame: { index, width: frames[index].width, height: frames[index].height },
      });
    }
  }

  const failures: CraftFailure[] = [];
  const reports = metrics.map((frameMetrics, frameIndex) => {
    const gates: Record<CraftGateId, GateVerdict> = {
      outer2px: 'pass',
      lCorner: 'pass',
      orphanColor: 'pass',
      flatBlob: 'pass',
      shadesPerPrimary: 'pass',
      nonStaticFrameDelta: 'skipped',
    };
    if (frameMetrics.outer2pxPct > effective.maxOuter2pxPct) {
      gates.outer2px = 'fail';
      failures.push(
        failure(
          'CRAFT_OUTER_2PX',
          'outer2px',
          frameIndex,
          'outer2pxPct',
          frameMetrics.outer2pxPct,
          effective.maxOuter2pxPct,
          '<=',
          `outer2pxPct ${frameMetrics.outer2pxPct} exceeds max ${effective.maxOuter2pxPct}`,
        ),
      );
    }
    if (frameMetrics.lCornerDoubles > effective.maxLCornerDoubles) {
      gates.lCorner = 'fail';
      failures.push(
        failure(
          'CRAFT_L_CORNER',
          'lCorner',
          frameIndex,
          'lCornerDoubles',
          frameMetrics.lCornerDoubles,
          effective.maxLCornerDoubles,
          '<=',
          `lCornerDoubles ${frameMetrics.lCornerDoubles} exceeds max ${effective.maxLCornerDoubles}`,
        ),
      );
    }
    if (frameMetrics.orphanColorPct > effective.maxOrphanColorPct) {
      gates.orphanColor = 'fail';
      failures.push(
        failure(
          'CRAFT_ORPHAN_COLOR',
          'orphanColor',
          frameIndex,
          'orphanColorPct',
          frameMetrics.orphanColorPct,
          effective.maxOrphanColorPct,
          '<=',
          `orphanColorPct ${frameMetrics.orphanColorPct} exceeds max ${effective.maxOrphanColorPct}`,
        ),
      );
    }
    if (frameMetrics.flatBlobPct > effective.maxFlatBlobPct) {
      gates.flatBlob = 'fail';
      failures.push(
        failure(
          'CRAFT_FLAT_BLOB',
          'flatBlob',
          frameIndex,
          'flatBlobPct',
          frameMetrics.flatBlobPct,
          effective.maxFlatBlobPct,
          '<=',
          `flatBlobPct ${frameMetrics.flatBlobPct} exceeds max ${effective.maxFlatBlobPct}`,
        ),
      );
    }
    if (frameMetrics.minShadesPerPrimary < effective.minShadesPerPrimary) {
      gates.shadesPerPrimary = 'fail';
      failures.push(
        failure(
          'CRAFT_SHADES_PRIMARY',
          'shadesPerPrimary',
          frameIndex,
          'minShadesPerPrimary',
          frameMetrics.minShadesPerPrimary,
          effective.minShadesPerPrimary,
          '>=',
          `minShadesPerPrimary ${frameMetrics.minShadesPerPrimary} below min ${effective.minShadesPerPrimary}`,
        ),
      );
    }
    return { metrics: frameMetrics, gates };
  });

  const deltas: number[] = [];
  for (let index = 0; index < frames.length - 1; index += 1) {
    const current = frames[index].rgba;
    const next = frames[index + 1].rgba;
    let delta = 0;
    for (let offset = 0; offset < current.length; offset += 4) {
      if (
        current[offset] !== next[offset]
        || current[offset + 1] !== next[offset + 1]
        || current[offset + 2] !== next[offset + 2]
        || current[offset + 3] !== next[offset + 3]
      ) {
        delta += 1;
      }
    }
    deltas.push(delta);
  }
  const nonStaticFrameDelta = frames.length < 2 ? null : deltas.every((delta) => delta > 0);
  const sequenceGate: GateVerdict = !effective.requireNonStaticFrameDelta
    ? 'skipped'
    : nonStaticFrameDelta === null
      ? 'skipped'
      : nonStaticFrameDelta
        ? 'pass'
        : 'fail';
  if (sequenceGate === 'fail') {
    failures.push(
      failure('CRAFT_STATIC_FRAMES', 'nonStaticFrameDelta', null, 'nonStaticFrameDelta', false, true, '==', 'nonStaticFrameDelta is false, expected true'),
    );
  }

  return {
    schema: 'pxs-gen/craft-audit/1',
    passed: failures.length === 0,
    thresholds: effective,
    frames: reports,
    sequence: { frameCount: frames.length, deltas, nonStaticFrameDelta, gate: sequenceGate },
    worst: {
      outer2pxPct: Math.max(...metrics.map((frame) => frame.outer2pxPct)),
      lCornerDoubles: Math.max(...metrics.map((frame) => frame.lCornerDoubles)),
      orphanColorPct: Math.max(...metrics.map((frame) => frame.orphanColorPct)),
      flatBlobPct: Math.max(...metrics.map((frame) => frame.flatBlobPct)),
      minShadesPerPrimary: Math.min(...metrics.map((frame) => frame.minShadesPerPrimary)),
    },
    failures,
  };
}

const HIGHLIGHT_TARGET: RGBA = [255, 250, 222, 255];
const DEFAULT_INK: RGBA = [0, 0, 0, 255];
const DEEP_DARK = [0.72, 0.68, 0.74] as const;
const DEEP_INK = [0.2, 0.22, 0.24] as const;
const OUTLINE_INK = 0.56;
const HIGHLIGHT_LIFT = [0.42, 0.36, 0.24] as const;
const FALLBACK_DARK = 0.4;
const FALLBACK_LIGHT = 0.3;

const quantize = (value: number): number => Math.max(0, Math.min(255, Math.round(value)));

function mix(from: RGBA, to: RGBA, ratio: number): RGBA {
  return [
    quantize(from[0] + (to[0] - from[0]) * ratio),
    quantize(from[1] + (to[1] - from[1]) * ratio),
    quantize(from[2] + (to[2] - from[2]) * ratio),
    from[3],
  ];
}

function mixChannels(from: RGBA, to: RGBA, ratios: readonly [number, number, number]): RGBA {
  return [
    quantize(from[0] + (to[0] - from[0]) * ratios[0]),
    quantize(from[1] + (to[1] - from[1]) * ratios[1]),
    quantize(from[2] + (to[2] - from[2]) * ratios[2]),
    from[3],
  ];
}

function deepTone(dark: RGBA, ink: RGBA): RGBA {
  return [
    quantize(dark[0] * DEEP_DARK[0] + ink[0] * DEEP_INK[0]),
    quantize(dark[1] * DEEP_DARK[1] + ink[1] * DEEP_INK[1]),
    quantize(dark[2] * DEEP_DARK[2] + ink[2] * DEEP_INK[2]),
    dark[3],
  ];
}

function resolveRamp(base: RGBA, authored: ColorRamp | undefined, ink: RGBA): ResolvedRamp {
  const dark = authored?.dark ?? mix(base, ink, FALLBACK_DARK);
  const mid = authored?.mid ?? base;
  const light = authored?.light ?? mix(base, HIGHLIGHT_TARGET, FALLBACK_LIGHT);
  const deep = authored?.deep ?? deepTone(dark, ink);
  const outline = authored?.outline ?? mix(deep, ink, OUTLINE_INK);
  const highlight = authored?.highlight ?? mixChannels(light, HIGHLIGHT_TARGET, HIGHLIGHT_LIFT);
  return { dark, mid, light, outline, deep, highlight };
}

function shadeColor(ramp: ResolvedRamp, shade: number): RGBA {
  switch (shade) {
    case 0:
      return ramp.outline;
    case 1:
      return ramp.dark;
    case 3:
      return ramp.light;
    case 4:
      return ramp.highlight;
    case 5:
      return ramp.deep;
    default:
      return ramp.mid;
  }
}

function rampFor(palette: CharacterBundle['palette'], part: PartAsset, slot: string): ResolvedRamp {
  const shading = palette.extensions?.['pxs.shading2d'] as
    | { ink?: RGBA; slotRamps?: Record<string, ColorRamp> }
    | undefined;
  const ink = shading?.ink ?? DEFAULT_INK;
  const overrideBase = part.slotColorOverrides?.[slot]?.baseColor;
  if (overrideBase) return resolveRamp(overrideBase, undefined, ink);
  const authored = shading?.slotRamps?.[slot];
  const base = palette.slots[slot]?.baseColor ?? [255, 255, 255, 255];
  return resolveRamp(base, authored, ink);
}

function packRgba(rgba: RGBA): number {
  return ((rgba[0] << 24) | (rgba[1] << 16) | (rgba[2] << 8) | rgba[3]) >>> 0;
}

function unpackRgba(key: number): RGBA {
  return [(key >>> 24) & 255, (key >>> 16) & 255, (key >>> 8) & 255, key & 255];
}

export function buildShadeLookup(
  bundle: CharacterBundle,
): ReadonlyMap<number, { material: string; shade: number } | null> {
  const lookup = new Map<number, { material: string; shade: number } | null>();
  lookup.set(packRgba([0, 0, 0, 0]), null);
  const shading = bundle.palette.extensions?.['pxs.shading2d'] as { ink?: RGBA } | undefined;
  lookup.set(packRgba(shading?.ink ?? DEFAULT_INK), { material: OUTLINE_MATERIAL, shade: 0 });

  const parts = Object.values(bundle.parts ?? {}).sort((a, b) => byString(a.id, b.id));
  for (const part of parts) {
    const payload = part.representations?.['pxs-2d'] as { symbols?: Record<string, Pxs2DSymbolDef> } | undefined;
    for (const symbol of Object.values(payload?.symbols ?? {})) {
      if (!symbol.rgba) continue;
      if (symbol.kind === 'ink') {
        lookup.set(packRgba(symbol.rgba), { material: OUTLINE_MATERIAL, shade: 0 });
      } else if (symbol.slot !== undefined) {
        lookup.set(packRgba(symbol.rgba), { material: symbol.slot, shade: symbol.shade ?? 2 });
      }
    }
  }

  for (const slot of Object.keys(bundle.palette.slots ?? {}).sort()) {
    for (const part of parts) {
      const ramp = rampFor(bundle.palette, part, slot);
      for (let shade = 0; shade <= 5; shade += 1) {
        const key = packRgba(shadeColor(ramp, shade));
        if (!lookup.has(key)) {
          lookup.set(key, shade === 0 ? { material: OUTLINE_MATERIAL, shade: 0 } : { material: slot, shade });
        }
      }
    }
  }
  return lookup;
}

export function craftFramesFromBundle(
  bundle: CharacterBundle,
  options: { actions?: readonly string[]; facing?: DirectionId; hideEquipment?: boolean } = {},
): CraftActionFrames[] {
  const character = compilePixelCharacter(bundle, { facing: options.facing, hideEquipment: options.hideEquipment });
  const lookup = buildShadeLookup(bundle);
  const result: CraftActionFrames[] = [];
  for (const actionId of Object.keys(character.frames).sort()) {
    if (options.actions && !options.actions.includes(actionId)) continue;
    result.push({
      actionId,
      frames: character.frames[actionId].map((frame) => frameFromCompiled(frame.width, frame.height, frame.rgba, lookup)),
    });
  }
  return result;
}

export function craftFrameFromRgba(width: number, height: number, rgba: Uint8Array | Uint8ClampedArray): CraftFrame {
  if (!Number.isInteger(width) || width < 1 || !Number.isInteger(height) || height < 1) {
    invalid('craft frame width and height must be positive integers');
  }
  if (!rgba || rgba.length !== width * height * 4) {
    invalid('craft frame rgba length must equal width * height * 4', { width, height });
  }
  const total = width * height;
  const material = new Array<string | null>(total).fill(null);
  const shade = new Array<number | null>(total).fill(null);
  for (let index = 0; index < total; index += 1) {
    const offset = index * 4;
    if (rgba[offset + 3] === 0) continue;
    const hex = [rgba[offset], rgba[offset + 1], rgba[offset + 2]]
      .map((value) => value.toString(16).padStart(2, '0'))
      .join('');
    material[index] = `__color_${hex}`;
    shade[index] = 0;
  }
  return { width, height, rgba, material, shade };
}

export function craftFrameFromGrid(
  grid: readonly string[],
  symbols: Readonly<Record<string, Pxs2DSymbolDef>>,
  lookup: ReadonlyMap<number, { material: string; shade: number } | null>,
): CraftFrame {
  if (!Array.isArray(grid) || grid.length === 0 || grid.some((row) => typeof row !== 'string')) {
    invalid('craft grid must be a non-empty array of strings');
  }
  const height = grid.length;
  const width = Math.max(...grid.map((row) => row.length));
  if (width < 1) invalid('craft grid must have at least one column');

  const byMaterialShade = new Map<string, number>();
  for (const [key, entry] of lookup) {
    if (!entry) continue;
    const id = `${entry.material}\u0000${entry.shade}`;
    if (!byMaterialShade.has(id)) byMaterialShade.set(id, key);
  }

  const rgba = new Uint8Array(width * height * 4);
  const material = new Array<string | null>(width * height).fill(null);
  const shade = new Array<number | null>(width * height).fill(null);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const char = grid[y][x] ?? '.';
      if (char === '.' || char === ' ') continue;
      const symbol = symbols[char];
      if (!symbol) {
        throw new CraftError('CRAFT_LUT_MISS', `grid symbol "${char}" is not defined`, { x, y, symbol: char });
      }
      let color: RGBA;
      if (symbol.kind === 'ink') {
        color = symbol.rgba ?? DEFAULT_INK;
      } else if (symbol.rgba) {
        color = symbol.rgba;
      } else {
        const targetShade = symbol.shade ?? 2;
        const targetMaterial = targetShade === 0 ? OUTLINE_MATERIAL : symbol.slot;
        if (targetMaterial === undefined) {
          throw new CraftError('CRAFT_LUT_MISS', `grid symbol "${char}" has no material slot`, { x, y, symbol: char });
        }
        const key = byMaterialShade.get(`${targetMaterial}\u0000${targetShade}`);
        if (key === undefined) {
          throw new CraftError('CRAFT_LUT_MISS', `grid symbol "${char}" has no rgba for material/shade`, {
            x,
            y,
            symbol: char,
            material: targetMaterial,
            shade: targetShade,
          });
        }
        color = unpackRgba(key);
      }
      const key = packRgba(color);
      const entry = lookup.get(key);
      if (!entry) {
        throw new CraftError('CRAFT_LUT_MISS', `grid symbol "${char}" rgba is absent from the shade lookup`, {
          x,
          y,
          symbol: char,
          rgba: color,
        });
      }
      const index = y * width + x;
      rgba[index * 4] = color[0];
      rgba[index * 4 + 1] = color[1];
      rgba[index * 4 + 2] = color[2];
      rgba[index * 4 + 3] = color[3];
      material[index] = entry.material;
      shade[index] = entry.shade;
    }
  }
  return { width, height, rgba, material, shade };
}

export function auditBundleCraft(
  bundle: CharacterBundle,
  thresholds: Partial<CraftThresholds> = {},
  options: { actions?: readonly string[]; facing?: DirectionId } = {},
): BundleCraftAudit {
  const actions: Record<string, CraftAudit> = {};
  for (const action of craftFramesFromBundle(bundle, options)) {
    actions[action.actionId] = auditCraft(action.frames, thresholds);
  }
  const passed = Object.values(actions).every((audit) => audit.passed);
  return { schema: 'pxs-gen/craft-bundle-audit/1', passed, actions };
}
