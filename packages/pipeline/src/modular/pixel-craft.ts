/**
 * Pixel-Perfect Organic Drawing & Non-Destructive Base-Body Dressing Utilities.
 *
 * Enforces pixel-art craft invariants for dressing untouched base rigs
 * (e.g. `side_chibi_64_mvp` 64x64 bare base body):
 *  - Smooth Bezier tapered ribbons/clumps for organic hair, bangs, wings & cloth (NO raw triangle/ellipse pasting)
 *  - Pixel-perfect 1px continuous lines (L-corner elimination)
 *  - Orphan-pixel & jagged-corner cleanup
 *  - Selective colored outer outline (`sel-out`) preserving untouched base pixels
 */

export interface PixelSurface {
  readonly width: number;
  readonly height: number;
  readonly data: Int16Array;
  get(x: number, y: number): number;
  set(x: number, y: number, val: number): void;
}

export function createPixelSurface(width = 64, height = 64, emptyValue = -1): PixelSurface {
  const data = new Int16Array(width * height).fill(emptyValue);
  return {
    width,
    height,
    data,
    get(x: number, y: number): number {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix < 0 || ix >= width || iy < 0 || iy >= height) return emptyValue;
      return data[iy * width + ix]!;
    },
    set(x: number, y: number, val: number): void {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix < 0 || ix >= width || iy < 0 || iy >= height) return;
      data[iy * width + ix] = val;
    },
  };
}

/**
 * Computes pixel-perfect 1px line coordinates (eliminates L-shaped double-pixel corners).
 */
export function tracePixelPerfectLine(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): Array<[number, number]> {
  const raw: Array<[number, number]> = [];
  let cx = Math.round(x0);
  let cy = Math.round(y0);
  const tx = Math.round(x1);
  const ty = Math.round(y1);
  const dx = Math.abs(tx - cx);
  const dy = Math.abs(ty - cy);
  const sx = cx < tx ? 1 : -1;
  const sy = cy < ty ? 1 : -1;
  let err = dx - dy;

  while (true) {
    raw.push([cx, cy]);
    if (cx === tx && cy === ty) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }

  return stripLCorners(raw);
}

/**
 * Strips L-shaped corner pixels from a 1px path so diagonals remain crisp single-pixel runs.
 */
export function stripLCorners(pts: ReadonlyArray<[number, number]>): Array<[number, number]> {
  if (pts.length <= 2) return pts.slice();
  const out: Array<[number, number]> = [pts[0]!];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = out[out.length - 1]!;
    const curr = pts[i]!;
    const next = pts[i + 1]!;
    const isLCorner =
      Math.abs(prev[0] - next[0]) === 1 &&
      Math.abs(prev[1] - next[1]) === 1 &&
      ((prev[0] === curr[0] && curr[1] === next[1]) ||
        (prev[1] === curr[1] && curr[0] === next[0]));
    if (!isLCorner) {
      out.push(curr);
    }
  }
  out.push(pts[pts.length - 1]!);
  return out;
}

/**
 * Evaluates a quadratic Bezier point at t in [0, 1].
 */
function evalQuadBezier(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  t: number,
): [number, number] {
  const u = 1 - t;
  return [
    u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
    u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
  ];
}

/**
 * Draws a continuous organic tapered hair clump / feather / cloth ribbon along a quadratic Bezier curve.
 * Eliminates harsh geometric polygon seams by smoothly interpolating radius and directional shading along t.
 */
export function drawOrganicClump(
  surface: PixelSurface,
  p0: [number, number],
  ctrl: [number, number],
  p2: [number, number],
  radiusStart: number,
  radiusEnd: number,
  shadeFn: (t: number, normalOffset: number, x: number, y: number) => number,
  steps = 48,
): void {
  const centerPath: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [bx, by] = evalQuadBezier(p0, ctrl, p2, t);
    const radius = radiusStart + (radiusEnd - radiusStart) * t;
    if (radius <= 0.55) {
      const ix = Math.round(bx);
      const iy = Math.round(by);
      if (
        centerPath.length === 0 ||
        centerPath[centerPath.length - 1]![0] !== ix ||
        centerPath[centerPath.length - 1]![1] !== iy
      ) {
        centerPath.push([ix, iy]);
      }
      continue;
    }

    const minX = Math.floor(bx - radius - 0.5);
    const maxX = Math.ceil(bx + radius + 0.5);
    const minY = Math.floor(by - radius - 0.5);
    const maxY = Math.ceil(by + radius + 0.5);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dx = x - bx;
        const dy = y - by;
        const dist = Math.hypot(dx, dy);
        if (dist <= radius) {
          const normOff = radius > 0 ? (dx * 0.45 - dy * 0.75) / radius : 0;
          const val = shadeFn(t, normOff, x, y);
          if (val >= 0) surface.set(x, y, val);
        }
      }
    }
  }

  // Render tapered 1px tip cleanly with L-corner stripping (zero blocky tip clumps)
  const cleanTip = stripLCorners(centerPath);
  for (let i = 0; i < cleanTip.length; i++) {
    const [tx, ty] = cleanTip[i]!;
    const t = cleanTip.length > 1 ? 0.75 + 0.25 * (i / (cleanTip.length - 1)) : 1;
    const val = shadeFn(t, 0, tx, ty);
    if (val >= 0) surface.set(tx, ty, val);
  }
}

/**
 * Draws a crisp 1px pixel-perfect curved contour along a quadratic Bezier path.
 */
export function drawPixelPerfectArc(
  surface: PixelSurface,
  p0: [number, number],
  ctrl: [number, number],
  p2: [number, number],
  valFn: (t: number, x: number, y: number) => number,
  steps = 48,
): void {
  const raw: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [bx, by] = evalQuadBezier(p0, ctrl, p2, t);
    const ix = Math.round(bx);
    const iy = Math.round(by);
    if (raw.length === 0 || raw[raw.length - 1]![0] !== ix || raw[raw.length - 1]![1] !== iy) {
      raw.push([ix, iy]);
    }
  }
  const clean = stripLCorners(raw);
  for (let i = 0; i < clean.length; i++) {
    const [x, y] = clean[i]!;
    const t = clean.length > 1 ? i / (clean.length - 1) : 0;
    const val = valFn(t, x, y);
    if (val >= 0) surface.set(x, y, val);
  }
}

/**
 * Removes isolated 1px orphan pixels (zero orthogonal neighbors) to enforce clean pixel clusters.
 */
export function pruneOrphanPixels(surface: PixelSurface, emptyValue = -1): number {
  const { width, height, data } = surface;
  const toClear: number[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (data[idx] === emptyValue) continue;
      let ortho = 0;
      if (x > 0 && data[idx - 1] !== emptyValue) ortho++;
      if (x + 1 < width && data[idx + 1] !== emptyValue) ortho++;
      if (y > 0 && data[idx - width] !== emptyValue) ortho++;
      if (y + 1 < height && data[idx + width] !== emptyValue) ortho++;
      if (ortho === 0) toClear.push(idx);
    }
  }
  for (const idx of toClear) data[idx] = emptyValue;
  return toClear.length;
}

/**
 * Applies a 1px selective colored outline (`sel-out`) around newly drawn overlay pixels
 * without altering untouched base-body silhouette pixels.
 */
export function compositeWithSelectiveOutline(
  baseFrame: Uint8Array,
  overlay: PixelSurface,
  transparentIndex: number,
  outlineForOverlayIndex: (overlayIdx: number) => number,
  emptyValue = -1,
): Uint8Array {
  const { width, height, data } = overlay;
  const merged = new Uint8Array(baseFrame);

  for (let i = 0; i < width * height; i++) {
    if (data[i]! !== emptyValue) {
      merged[i] = data[i]!;
    }
  }

  const finalOut = new Uint8Array(merged);
  const dirs: ReadonlyArray<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (merged[idx] !== transparentIndex) continue;
      for (const [dx, dy] of dirs) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          const ovVal = data[ny * width + nx]!;
          if (ovVal !== emptyValue) {
            finalOut[idx] = outlineForOverlayIndex(ovVal);
            break;
          }
        }
      }
    }
  }

  return finalOut;
}
