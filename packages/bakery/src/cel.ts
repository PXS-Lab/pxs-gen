import type { CraftTier } from '@pxs-gen/craft';
import { SHADE_BANDS, BakeryError } from './spec.ts';
import type { CelReport } from './spec.ts';

const LIGHT = (() => {
  const length = Math.hypot(-0.45, 0.75, -0.5);
  return [-0.45 / length, 0.75 / length, -0.5 / length] as const;
})();

export function celMinBandArea(tier: CraftTier): number {
  return Math.max(2, Math.round(tier / 12));
}

interface Region {
  slot: number;
  shade: number;
  cells: number[];
  first: number;
  neighbors: Map<number, number>;
}

function quantizeShade(t: number): number {
  if (t >= SHADE_BANDS[3]) return 4;
  if (t >= SHADE_BANDS[2]) return 3;
  if (t >= SHADE_BANDS[1]) return 2;
  if (t >= SHADE_BANDS[0]) return 1;
  return 5;
}

function labelRegions(width: number, height: number, slotIndex: Int32Array, shades: Uint8Array) {
  const total = width * height;
  const regionOf = new Int32Array(total).fill(-1);
  const regions: Region[] = [];
  for (let start = 0; start < total; start += 1) {
    if (shades[start] === 0 || regionOf[start] !== -1) continue;
    const slot = slotIndex[start];
    const shade = shades[start];
    const id = regions.length;
    const cells: number[] = [];
    const stack = [start];
    regionOf[start] = id;
    let first = start;
    while (stack.length > 0) {
      const cell = stack.pop() as number;
      cells.push(cell);
      if (cell < first) first = cell;
      const x = cell % width;
      const y = (cell - x) / width;
      if (x > 0) {
        const next = cell - 1;
        if (regionOf[next] === -1 && shades[next] === shade && slotIndex[next] === slot) {
          regionOf[next] = id;
          stack.push(next);
        }
      }
      if (x + 1 < width) {
        const next = cell + 1;
        if (regionOf[next] === -1 && shades[next] === shade && slotIndex[next] === slot) {
          regionOf[next] = id;
          stack.push(next);
        }
      }
      if (y > 0) {
        const next = cell - width;
        if (regionOf[next] === -1 && shades[next] === shade && slotIndex[next] === slot) {
          regionOf[next] = id;
          stack.push(next);
        }
      }
      if (y + 1 < height) {
        const next = cell + width;
        if (regionOf[next] === -1 && shades[next] === shade && slotIndex[next] === slot) {
          regionOf[next] = id;
          stack.push(next);
        }
      }
    }
    regions.push({ slot, shade, cells, first, neighbors: new Map() });
  }
  const addBoundary = (a: number, b: number): void => {
    if (regions[a].slot !== regions[b].slot) return;
    regions[a].neighbors.set(b, (regions[a].neighbors.get(b) ?? 0) + 1);
    regions[b].neighbors.set(a, (regions[b].neighbors.get(a) ?? 0) + 1);
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      const id = regionOf[index];
      if (id < 0) continue;
      if (x + 1 < width) {
        const other = regionOf[index + 1];
        if (other >= 0 && other !== id) addBoundary(id, other);
      }
      if (y + 1 < height) {
        const other = regionOf[index + width];
        if (other >= 0 && other !== id) addBoundary(id, other);
      }
    }
  }
  return regions;
}

function cleanupBands(width: number, height: number, slotIndex: Int32Array, shades: Uint8Array, minArea: number): void {
  for (let round = 0; round < 4; round += 1) {
    const regions = labelRegions(width, height, slotIndex, shades);
    if (regions.length === 0) return;
    const alive: boolean[] = regions.map(() => true);
    const mergedInto = new Int32Array(regions.length).fill(-1);
    const areas = regions.map((region) => region.cells.length);
    const regionShades = regions.map((region) => region.shade);
    const order = regions
      .map((_region, id) => id)
      .filter((id) => areas[id] < minArea)
      .sort((a, b) => regions[a].first - regions[b].first);
    let mergedAny = false;
    for (const id of order) {
      if (!alive[id] || areas[id] >= minArea) continue;
      let best = -1;
      let bestCount = 0;
      let bestDist = Infinity;
      let bestX = Infinity;
      let bestY = Infinity;
      for (const [neighbor, count] of regions[id].neighbors) {
        if (!alive[neighbor] || count <= 0) continue;
        const x = regions[neighbor].first % width;
        const y = Math.floor(regions[neighbor].first / width);
        const dist = Math.abs(regionShades[neighbor] - 2);
        if (
          count > bestCount
          || (count === bestCount
            && (dist < bestDist || (dist === bestDist && (x < bestX || (x === bestX && y < bestY)))))
        ) {
          best = neighbor;
          bestCount = count;
          bestDist = dist;
          bestX = x;
          bestY = y;
        }
      }
      if (best < 0) continue;
      alive[id] = false;
      mergedInto[id] = best;
      areas[best] += areas[id];
      for (const [neighbor, count] of Array.from(regions[id].neighbors.entries())) {
        regions[neighbor].neighbors.delete(id);
        if (neighbor === best || !alive[neighbor]) continue;
        regions[neighbor].neighbors.set(best, (regions[neighbor].neighbors.get(best) ?? 0) + count);
        regions[best].neighbors.set(neighbor, (regions[best].neighbors.get(neighbor) ?? 0) + count);
      }
      regions[best].neighbors.delete(id);
      regions[id].neighbors.clear();
      mergedAny = true;
    }
    if (!mergedAny) return;
    for (let id = 0; id < regions.length; id += 1) {
      if (alive[id]) continue;
      let root = id;
      while (mergedInto[root] >= 0) root = mergedInto[root];
      const shade = regionShades[root];
      for (const cell of regions[id].cells) shades[cell] = shade;
    }
  }
}

export interface CelShadeResult {
  shades: Uint8Array;
  cel: CelReport;
}

const LUMINANCE_ORDER: readonly number[] = [5, 1, 2, 3, 4];

/**
 * Primary materials need at least three shade bands. When fixed world-space
 * lighting only reaches two bands on a slot at low tiers, carve one minimum-area
 * region out of its largest band into the nearest unused shade so the band stays
 * above the speckle gate's grain size.
 */
function ensureMinimumShades(
  width: number,
  height: number,
  slotIndex: Int32Array,
  slotCount: number,
  shades: Uint8Array,
  minArea: number,
): void {
  const total = width * height;
  const slotPixels = new Int32Array(slotCount);
  const shadeMask = new Uint8Array(slotCount);
  for (let index = 0; index < total; index += 1) {
    const slot = slotIndex[index];
    const shade = shades[index];
    if (slot < 0 || shade === 0) continue;
    slotPixels[slot] += 1;
    shadeMask[slot] |= 1 << shade;
  }
  const take = (region: Region, shade: number, start: number, want: number): boolean => {
    const members = new Set<number>(region.cells);
    const queue = [start];
    const seen = new Set<number>([start]);
    const chosen: number[] = [];
    while (queue.length > 0 && chosen.length < want) {
      const cell = queue.shift() as number;
      chosen.push(cell);
      const x = cell % width;
      const y = (cell - x) / width;
      if (x > 0 && members.has(cell - 1) && !seen.has(cell - 1)) {
        seen.add(cell - 1);
        queue.push(cell - 1);
      }
      if (x + 1 < width && members.has(cell + 1) && !seen.has(cell + 1)) {
        seen.add(cell + 1);
        queue.push(cell + 1);
      }
      if (y > 0 && members.has(cell - width) && !seen.has(cell - width)) {
        seen.add(cell - width);
        queue.push(cell - width);
      }
      if (y + 1 < height && members.has(cell + width) && !seen.has(cell + width)) {
        seen.add(cell + width);
        queue.push(cell + width);
      }
    }
    if (chosen.length < want) return false;
    for (const cell of chosen) shades[cell] = shade;
    return true;
  };
  for (let slot = 0; slot < slotCount; slot += 1) {
    if (slotPixels[slot] < 2 * minArea) continue;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      let mask = 0;
      for (let index = 0; index < total; index += 1) {
        if (slotIndex[index] === slot && shades[index] !== 0) mask |= 1 << shades[index];
      }
      if (mask === shadeMask[slot] && attempt > 0) break;
      let count = 0;
      for (let shade = 1; shade <= 5; shade += 1) if (mask & (1 << shade)) count += 1;
      if (count >= 3) break;
      const target = labelRegions(width, height, slotIndex, shades)
        .filter((region) => region.slot === slot && region.cells.length >= 2 * minArea)
        .sort((a, b) => b.cells.length - a.cells.length || a.first - b.first)[0];
      if (!target) break;
      let newShade = 0;
      let bestDistance = Infinity;
      const targetIndex = LUMINANCE_ORDER.indexOf(target.shade);
      for (const candidate of LUMINANCE_ORDER) {
        if (mask & (1 << candidate)) continue;
        const distance = Math.abs(LUMINANCE_ORDER.indexOf(candidate) - (targetIndex < 0 ? 2 : targetIndex));
        if (distance < bestDistance) {
          bestDistance = distance;
          newShade = candidate;
        }
      }
      if (newShade === 0) break;
      let start = target.cells[0];
      for (const cell of target.cells) if (cell < start) start = cell;
      if (!take(target, newShade, start, minArea)) break;
    }
  }
}

/**
 * Refuse a shaded frame whose single/double-pixel shade regions exceed 1% of
 * material pixels. Regions that are an entire standalone slot fragment (a tiny
 * eye or strap) are detail, not grain, and are not counted.
 */
export function checkCelSpeckleGate(
  width: number,
  height: number,
  slotIndex: Int32Array,
  slotNames: readonly string[],
  shades: Uint8Array,
  tier: CraftTier,
): { specklePct: number; bandsPerSlot: Record<string, number> } {
  const total = width * height;
  const slotCount = slotNames.length;
  const compOf = new Int32Array(total).fill(-1);
  const compSizes: number[] = [];
  const totalPixels = new Int32Array(slotCount);
  const bandMask = new Int32Array(slotCount);
  for (let start = 0; start < total; start += 1) {
    const slot = slotIndex[start];
    if (slot < 0 || compOf[start] !== -1) continue;
    const id = compSizes.length;
    const stack = [start];
    compOf[start] = id;
    let size = 0;
    while (stack.length > 0) {
      const cell = stack.pop() as number;
      size += 1;
      totalPixels[slot] += 1;
      bandMask[slot] |= 1 << shades[cell];
      const x = cell % width;
      const y = (cell - x) / width;
      if (x > 0 && compOf[cell - 1] === -1 && slotIndex[cell - 1] === slot) {
        compOf[cell - 1] = id;
        stack.push(cell - 1);
      }
      if (x + 1 < width && compOf[cell + 1] === -1 && slotIndex[cell + 1] === slot) {
        compOf[cell + 1] = id;
        stack.push(cell + 1);
      }
      if (y > 0 && compOf[cell - width] === -1 && slotIndex[cell - width] === slot) {
        compOf[cell - width] = id;
        stack.push(cell - width);
      }
      if (y + 1 < height && compOf[cell + width] === -1 && slotIndex[cell + width] === slot) {
        compOf[cell + width] = id;
        stack.push(cell + width);
      }
    }
    compSizes.push(size);
  }

  const specklePixels = new Int32Array(slotCount);
  const sameNeighbors = (x: number, y: number, slot: number, shade: number, skip: number): number => {
    let count = 0;
    if (x > 0) {
      const next = y * width + x - 1;
      if (next !== skip && slotIndex[next] === slot && shades[next] === shade) count += 1;
    }
    if (x + 1 < width) {
      const next = y * width + x + 1;
      if (next !== skip && slotIndex[next] === slot && shades[next] === shade) count += 1;
    }
    if (y > 0) {
      const next = (y - 1) * width + x;
      if (next !== skip && slotIndex[next] === slot && shades[next] === shade) count += 1;
    }
    if (y + 1 < height) {
      const next = (y + 1) * width + x;
      if (next !== skip && slotIndex[next] === slot && shades[next] === shade) count += 1;
    }
    return count;
  };
  for (let index = 0; index < total; index += 1) {
    const slot = slotIndex[index];
    if (slot < 0) continue;
    const shade = shades[index];
    if (shade === 0) continue;
    const x = index % width;
    const y = (index - x) / width;
    let regionSize = 0;
    let onlyNeighbor = -1;
    let neighbors = 0;
    if (x > 0) {
      const next = index - 1;
      if (slotIndex[next] === slot && shades[next] === shade) {
        neighbors += 1;
        onlyNeighbor = next;
      }
    }
    if (x + 1 < width) {
      const next = index + 1;
      if (slotIndex[next] === slot && shades[next] === shade) {
        neighbors += 1;
        onlyNeighbor = next;
      }
    }
    if (y > 0) {
      const next = index - width;
      if (slotIndex[next] === slot && shades[next] === shade) {
        neighbors += 1;
        onlyNeighbor = next;
      }
    }
    if (y + 1 < height) {
      const next = index + width;
      if (slotIndex[next] === slot && shades[next] === shade) {
        neighbors += 1;
        onlyNeighbor = next;
      }
    }
    if (neighbors === 0) {
      regionSize = 1;
    } else if (neighbors === 1 && index < onlyNeighbor) {
      const nx = onlyNeighbor % width;
      const ny = (onlyNeighbor - nx) / width;
      if (sameNeighbors(nx, ny, slot, shade, index) !== 0) continue;
      regionSize = 2;
    } else {
      continue;
    }
    const component = compOf[index];
    if (component < 0 || (compSizes[component] as number) <= 2) continue;
    specklePixels[slot] += regionSize;
  }
  const bandsPerSlot: Record<string, number> = {};
  let materialPixels = 0;
  for (let slot = 0; slot < slotCount; slot += 1) {
    let bands = 0;
    for (let shade = 0; shade <= 5; shade += 1) {
      if ((bandMask[slot] as number) & (1 << shade)) bands += 1;
    }
    bandsPerSlot[slotNames[slot]] = totalPixels[slot] === 0 ? 0 : bands;
    materialPixels += totalPixels[slot];
  }
  let specklePct = 0;
  for (let slot = 0; slot < slotCount; slot += 1) {
    if (totalPixels[slot] === 0 || materialPixels === 0) continue;
    const pct = Math.floor((10000 * specklePixels[slot]) / materialPixels + 0.5) / 100;
    if (pct > specklePct) specklePct = pct;
  }
  if (specklePct > 1) {
    throw new BakeryError('BAKE_CEL_SPECKLE', `cel specklePct ${specklePct} exceeds 1`, { tier, specklePct });
  }
  return { specklePct, bandsPerSlot };
}

/**
 * Screen-space cel shading: smooth normals within a slot, quantise by SHADE_BANDS,
 * merge small shade regions, then refuse frames that still carry speckle grain.
 */
export function celShadeFrame(
  width: number,
  height: number,
  slotIndex: Int32Array,
  slotNames: readonly string[],
  nx: Float64Array,
  ny: Float64Array,
  nz: Float64Array,
  tier: CraftTier,
): CelShadeResult {
  const total = width * height;
  const shades = new Uint8Array(total);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      const slot = slotIndex[index];
      if (slot < 0) continue;
      let mx = 0;
      let my = 0;
      let mz = 0;
      let count = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          const neighbour = yy * width + xx;
          if (slotIndex[neighbour] !== slot) continue;
          const weight = dx === 0 && dy === 0 ? 2 : 1;
          mx += nx[neighbour] * weight;
          my += ny[neighbour] * weight;
          mz += nz[neighbour] * weight;
          count += 1;
        }
      }
      let vx = nx[index];
      let vy = ny[index];
      let vz = nz[index];
      if (count >= 5) {
        const length = Math.hypot(mx, my, mz);
        if (length > 1e-9) {
          vx = mx / length;
          vy = my / length;
          vz = mz / length;
        }
      }
      const t = Math.max(0, vx * LIGHT[0] + vy * LIGHT[1] + vz * LIGHT[2]);
      shades[index] = quantizeShade(t);
    }
  }

  const minArea = celMinBandArea(tier);
  cleanupBands(width, height, slotIndex, shades, minArea);
  ensureMinimumShades(width, height, slotIndex, slotNames.length, shades, minArea);
  cleanupBands(width, height, slotIndex, shades, minArea);
  const gate = checkCelSpeckleGate(width, height, slotIndex, slotNames, shades, tier);
  return { shades, cel: { tier, specklePct: gate.specklePct, bandsPerSlot: gate.bandsPerSlot } };
}
