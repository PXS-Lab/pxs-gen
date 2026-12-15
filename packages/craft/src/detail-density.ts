import { CraftError, OUTLINE_MATERIAL, measureFrame, type CraftFrame } from './metrics.ts';

export type CraftTier = 48 | 72 | 128 | 256;

export interface TierDetailMinimum {
  readonly boundaryTurns: number;
  readonly headShadePairs: number;
  readonly foldSegments: number;
  readonly hardwareBlobs: number;
  readonly stairRunLengths: number;
  readonly maxUniformBlockRatioVs48: number | null;
}

export const TIER_DETAIL: Readonly<Record<CraftTier, Readonly<TierDetailMinimum>>> = {
  48: { boundaryTurns: 24, headShadePairs: 4, foldSegments: 1, hardwareBlobs: 1, stairRunLengths: 1, maxUniformBlockRatioVs48: null },
  72: { boundaryTurns: 36, headShadePairs: 6, foldSegments: 2, hardwareBlobs: 2, stairRunLengths: 2, maxUniformBlockRatioVs48: null },
  128: { boundaryTurns: 60, headShadePairs: 10, foldSegments: 3, hardwareBlobs: 3, stairRunLengths: 2, maxUniformBlockRatioVs48: null },
  256: { boundaryTurns: 120, headShadePairs: 16, foldSegments: 5, hardwareBlobs: 5, stairRunLengths: 2, maxUniformBlockRatioVs48: null },
};

export interface DetailDensityReport {
  tier: CraftTier;
  boundaryTurns: number;
  headShadePairs: number;
  foldSegments: number;
  hardwareBlobs: number;
  stairRunLengths: number;
  uniformBlockRatioVs48: number;
  meetsTierDetail: boolean;
}

export interface HeadBounds {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export interface DetailDensityOptions {
  /** Head bounding box in frame pixels; defaults to the top quarter of the frame. */
  readonly headBounds?: HeadBounds;
}

const GARMENT_MATERIAL = /cape|cloth|fabric|legs|pants|robe|sleeve|torso|tunic|arms|dress|skirt|coat|leather|suit/i;
const HARDWARE_MATERIAL = /metal|iron|steel|gold|silver|trim|buckle|gem|helmet|weapon|offhand|armor|plate|hardware|gear|chest/i;
const GARMENT_SLOTS: Readonly<Record<string, true>> = {
  cape: true,
  legs: true,
  legs_gear: true,
  torso: true,
  chest: true,
};

function isGarmentMaterial(material: string | null): boolean {
  if (material === null || material === OUTLINE_MATERIAL) return false;
  if (GARMENT_SLOTS[material]) return true;
  return !HARDWARE_MATERIAL.test(material) && GARMENT_MATERIAL.test(material);
}

function largestComponent(frame: CraftFrame): Uint8Array {
  const { width, height, rgba } = frame;
  const total = width * height;
  const opaque = new Uint8Array(total);
  for (let index = 0; index < total; index += 1) {
    if (rgba[index * 4 + 3] > 0) opaque[index] = 1;
  }
  const visited = new Uint8Array(total);
  let best: number[] = [];
  for (let start = 0; start < total; start += 1) {
    if (!opaque[start] || visited[start]) continue;
    const component: number[] = [];
    const stack = [start];
    visited[start] = 1;
    while (stack.length > 0) {
      const index = stack.pop() as number;
      component.push(index);
      const x = index % width;
      const y = Math.floor(index / width);
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const neighbour = ny * width + nx;
        if (visited[neighbour] || !opaque[neighbour]) continue;
        visited[neighbour] = 1;
        stack.push(neighbour);
      }
    }
    if (component.length > best.length) best = component;
  }
  const mask = new Uint8Array(total);
  for (const index of best) mask[index] = 1;
  return mask;
}

function countBoundaryTurns(frame: CraftFrame, mask: Uint8Array): number {
  const { width, height, rgba } = frame;
  const total = width * height;
  const borderConnected = new Uint8Array(total);
  const queue: number[] = [];
  const visitBorder = (x: number, y: number): void => {
    const index = y * width + x;
    if (rgba[index * 4 + 3] !== 0 || mask[index] || borderConnected[index]) return;
    borderConnected[index] = 1;
    queue.push(index);
  };
  for (let x = 0; x < width; x += 1) {
    visitBorder(x, 0);
    visitBorder(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    visitBorder(0, y);
    visitBorder(width - 1, y);
  }
  while (queue.length > 0) {
    const index = queue.pop() as number;
    const x = index % width;
    const y = Math.floor(index / width);
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      visitBorder(nx, ny);
    }
  }

  const isOutside = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= width || y >= height) return true;
    const index = y * width + x;
    return rgba[index * 4 + 3] === 0 && borderConnected[index] === 1;
  };

  let turns = 0;
  for (let y = 0; y <= height; y += 1) {
    for (let x = 0; x <= width; x += 1) {
      const cells = [
        { x: x - 1, y: y - 1 },
        { x, y: y - 1 },
        { x: x - 1, y },
        { x, y },
      ];
      const opaqueCells: Array<{ x: number; y: number }> = [];
      const emptyCells: Array<{ x: number; y: number }> = [];
      for (const cell of cells) {
        if (cell.x >= 0 && cell.y >= 0 && cell.x < width && cell.y < height && mask[cell.y * width + cell.x]) {
          opaqueCells.push(cell);
        } else {
          emptyCells.push(cell);
        }
      }
      if (opaqueCells.length === 1 || opaqueCells.length === 3) {
        if (emptyCells.some((cell) => isOutside(cell.x, cell.y))) turns += 1;
      } else if (opaqueCells.length === 2) {
        const [first, second] = opaqueCells;
        const diagonal = Math.abs(first.x - second.x) === 1 && Math.abs(first.y - second.y) === 1;
        if (diagonal && emptyCells.some((cell) => isOutside(cell.x, cell.y))) turns += 2;
      }
    }
  }
  return turns;
}

function countStairRunLengths(frame: CraftFrame, mask: Uint8Array): number {
  const { width, height } = frame;
  const lengths = new Set<number>();
  for (let y = 0; y < height; y += 1) {
    let run = 0;
    for (let x = 0; x < width; x += 1) {
      if (mask[y * width + x]) {
        run += 1;
      } else if (run > 0) {
        lengths.add(run);
        run = 0;
      }
    }
    if (run > 0) lengths.add(run);
  }
  for (let x = 0; x < width; x += 1) {
    let run = 0;
    for (let y = 0; y < height; y += 1) {
      if (mask[y * width + x]) {
        run += 1;
      } else if (run > 0) {
        lengths.add(run);
        run = 0;
      }
    }
    if (run > 0) lengths.add(run);
  }
  return lengths.size;
}

function interiorComponent(
  frame: CraftFrame,
  mask: Uint8Array,
  component: readonly number[],
): boolean {
  const { width, height, material } = frame;
  for (const index of component) {
    const x = index % width;
    const y = Math.floor(index / width);
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) return false;
      const neighbour = ny * width + nx;
      if (!mask[neighbour] || material[neighbour] === OUTLINE_MATERIAL) return false;
    }
  }
  return true;
}

export function measureDetailDensity(
  frame: CraftFrame,
  tier: CraftTier,
  options: DetailDensityOptions = {},
): DetailDensityReport {
  if (!(tier in TIER_DETAIL)) {
    throw new CraftError('CRAFT_INPUT_INVALID', `unsupported craft tier ${String(tier)}`, { tier });
  }
  measureFrame(frame);
  const { width, height, rgba, material, shade } = frame;
  const total = width * height;
  const mask = largestComponent(frame);

  const headBounds = options.headBounds ?? {
    x0: 0,
    y0: 0,
    x1: width,
    y1: Math.max(1, Math.floor(height / 4)),
  };
  const headPairs = new Set<string>();
  for (let y = headBounds.y0; y < headBounds.y1 && y < height; y += 1) {
    for (let x = headBounds.x0; x < headBounds.x1 && x < width; x += 1) {
      const index = y * width + x;
      if (!mask[index] || material[index] === OUTLINE_MATERIAL) continue;
      headPairs.add(`${material[index]}\u0000${shade[index]}`);
    }
  }

  let foldSegments = 0;
  const foldVisited = new Uint8Array(total);
  for (let start = 0; start < total; start += 1) {
    if (!mask[start] || foldVisited[start] || !isGarmentMaterial(material[start] as string)) continue;
    if (shade[start] !== 1 && shade[start] !== 5) continue;
    const component: number[] = [];
    const stack = [start];
    foldVisited[start] = 1;
    while (stack.length > 0) {
      const index = stack.pop() as number;
      component.push(index);
      const x = index % width;
      const y = Math.floor(index / width);
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const neighbour = ny * width + nx;
        if (foldVisited[neighbour] || !mask[neighbour] || material[neighbour] !== material[start]) continue;
        if (shade[neighbour] !== 1 && shade[neighbour] !== 5) continue;
        if (!isGarmentMaterial(material[neighbour] as string)) continue;
        foldVisited[neighbour] = 1;
        stack.push(neighbour);
      }
    }
    if (component.length >= 3 && component.length <= 24 && interiorComponent(frame, mask, component)) foldSegments += 1;
  }

  let hardwareBlobs = 0;
  const hardwareVisited = new Uint8Array(total);
  for (let start = 0; start < total; start += 1) {
    const startMaterial = material[start];
    if (
      !mask[start]
      || hardwareVisited[start]
      || startMaterial === null
      || startMaterial === OUTLINE_MATERIAL
      || isGarmentMaterial(startMaterial)
      || !HARDWARE_MATERIAL.test(startMaterial)
    ) {
      continue;
    }
    const component: number[] = [];
    const stack = [start];
    hardwareVisited[start] = 1;
    while (stack.length > 0) {
      const index = stack.pop() as number;
      component.push(index);
      const x = index % width;
      const y = Math.floor(index / width);
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const neighbour = ny * width + nx;
        if (hardwareVisited[neighbour] || !mask[neighbour] || material[neighbour] !== startMaterial) continue;
        hardwareVisited[neighbour] = 1;
        stack.push(neighbour);
      }
    }
    if (component.length >= 2 && component.length <= 16 && interiorComponent(frame, mask, component)) hardwareBlobs += 1;
  }

  let uniformBlockRatioVs48 = 1;
  if (tier !== 48) {
    let uniformBlocks = 0;
    let nonEmptyBlocks = 0;
    for (let y = 0; y + 2 <= height; y += 2) {
      for (let x = 0; x + 2 <= width; x += 2) {
        let key: number | null = null;
        let nonEmpty = false;
        let uniform = true;
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
          const index = (y + dy) * width + (x + dx);
          const offset = index * 4;
          if (rgba[offset + 3] === 0) continue;
          nonEmpty = true;
          const current = ((rgba[offset] << 24) | (rgba[offset + 1] << 16) | (rgba[offset + 2] << 8) | rgba[offset + 3]) >>> 0;
          if (key === null) key = current;
          else if (current !== key) uniform = false;
        }
        if (!nonEmpty) continue;
        nonEmptyBlocks += 1;
        if (uniform) uniformBlocks += 1;
      }
    }
    uniformBlockRatioVs48 = nonEmptyBlocks === 0 ? 0 : uniformBlocks / nonEmptyBlocks;
  }

  const boundaryTurns = countBoundaryTurns(frame, mask);
  const stairRunLengths = countStairRunLengths(frame, mask);
  const minimum = TIER_DETAIL[tier];
  const meetsTierDetail = boundaryTurns >= minimum.boundaryTurns
    && headPairs.size >= minimum.headShadePairs
    && foldSegments >= minimum.foldSegments
    && hardwareBlobs >= minimum.hardwareBlobs
    && stairRunLengths >= minimum.stairRunLengths
    && (minimum.maxUniformBlockRatioVs48 === null || uniformBlockRatioVs48 <= minimum.maxUniformBlockRatioVs48);

  return {
    tier,
    boundaryTurns,
    headShadePairs: headPairs.size,
    foldSegments,
    hardwareBlobs,
    stairRunLengths,
    uniformBlockRatioVs48,
    meetsTierDetail,
  };
}

export function detectNaiveUpscale(high: CraftFrame, low: CraftFrame | null, k: number): boolean {
  if (!Number.isInteger(k) || k < 1) return false;
  if (high.rgba.length !== high.width * high.height * 4) return false;
  if (low === null) {
    if (high.width < k || high.height < k) return false;
    for (let y = 0; y + k <= high.height; y += k) {
      for (let x = 0; x + k <= high.width; x += k) {
        const first = (y * high.width + x) * 4;
        const r = high.rgba[first];
        const g = high.rgba[first + 1];
        const b = high.rgba[first + 2];
        const a = high.rgba[first + 3];
        for (let dy = 0; dy < k; dy += 1) {
          for (let dx = 0; dx < k; dx += 1) {
            const offset = ((y + dy) * high.width + (x + dx)) * 4;
            if (
              high.rgba[offset] !== r
              || high.rgba[offset + 1] !== g
              || high.rgba[offset + 2] !== b
              || high.rgba[offset + 3] !== a
            ) {
              return false;
            }
          }
        }
      }
    }
    return true;
  }
  if (high.width !== low.width * k || high.height !== low.height * k) return false;
  if (low.rgba.length !== low.width * low.height * 4) return false;
  for (let y = 0; y < low.height; y += 1) {
    for (let x = 0; x < low.width; x += 1) {
      const lowOffset = (y * low.width + x) * 4;
      for (let dy = 0; dy < k; dy += 1) {
        for (let dx = 0; dx < k; dx += 1) {
          const highOffset = ((y * k + dy) * high.width + (x * k + dx)) * 4;
          if (
            high.rgba[highOffset] !== low.rgba[lowOffset]
            || high.rgba[highOffset + 1] !== low.rgba[lowOffset + 1]
            || high.rgba[highOffset + 2] !== low.rgba[lowOffset + 2]
            || high.rgba[highOffset + 3] !== low.rgba[lowOffset + 3]
          ) {
            return false;
          }
        }
      }
    }
  }
  return true;
}
