import type { RgbaSprite } from './rig-compositor.ts';

function copyPixel(dest: Uint8Array, destOffset: number, src: Uint8Array, srcOffset: number): void {
  dest[destOffset] = src[srcOffset]!;
  dest[destOffset + 1] = src[srcOffset + 1]!;
  dest[destOffset + 2] = src[srcOffset + 2]!;
  dest[destOffset + 3] = src[srcOffset + 3]!;
}

/** Close interior full_head collar holes within a four-column base-supported envelope. */
export function closeFullHeadSeam(out: RgbaSprite, baseFrame: RgbaSprite, neckCut: number, cell: number): void {
  if (neckCut <= 0 || neckCut >= cell) return;
  const seamSource = new Uint8Array(out.rgba);
  const rowSpans = (y: number): Array<[number, number]> => {
    const spans: Array<[number, number]> = [];
    let start = -1;
    for (let x = 0; x <= cell; x += 1) {
      const opaque = x < cell && seamSource[(y * cell + x) * 4 + 3]! >= 128;
      if (opaque && start < 0) start = x;
      if (!opaque && start >= 0) { spans.push([start, x - 1]); start = -1; }
    }
    return spans;
  };
  const cutSpans = rowSpans(neckCut);
  const cutSpan = cutSpans.find(([a, b]) => cell / 2 >= a && cell / 2 <= b)
    ?? [...cutSpans].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0];
  if (!cutSpan) return;
  let sx0 = cutSpan[0], sx1 = cutSpan[1];
  const minSx0 = Math.max(0, cutSpan[0] - 4);
  const maxSx1 = Math.min(cell - 1, cutSpan[1] + 4);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (let y = Math.max(0, neckCut - 1); y <= Math.min(cell - 1, neckCut + 1); y += 1) {
      const left = (y * cell + sx0 - 1) * 4;
      const right = (y * cell + sx1 + 1) * 4;
      if (sx0 > minSx0 && (seamSource[left + 3]! >= 128 || baseFrame.rgba[left + 3]! >= 128)) { sx0 -= 1; expanded = true; }
      if (sx1 < maxSx1 && (seamSource[right + 3]! >= 128 || baseFrame.rgba[right + 3]! >= 128)) { sx1 += 1; expanded = true; }
    }
  }
  for (let y = Math.max(0, neckCut - 1); y <= Math.min(cell - 1, neckCut + 1); y += 1) {
    for (let x = sx0; x <= sx1; x += 1) {
      const p = (y * cell + x) * 4;
      if (out.rgba[p + 3]! >= 128) continue;
      let q = -1, bestDist = Infinity;
      for (let sy = Math.max(0, neckCut - 1); sy <= Math.min(cell - 1, neckCut + 1); sy += 1) {
        for (let sx = sx0; sx <= sx1; sx += 1) {
          const candidate = (sy * cell + sx) * 4;
          if (seamSource[candidate + 3]! < 128) continue;
          const dist = (sx - x) ** 2 + (sy - y) ** 2;
          if (dist < bestDist) { bestDist = dist; q = candidate; }
        }
      }
      if (q >= 0) copyPixel(out.rgba, p, seamSource, q);
    }
  }
}

/** Occlude base-body head pixels above the neck with the nearest full_head outfit pixel. */
export function occludeFullHeadBase(out: RgbaSprite, baseFrame: RgbaSprite, neckCut: number, cell: number): void {
  if (neckCut <= 0) return;
  const queue = new Int32Array(cell * neckCut);
  let head = 0, tail = 0;
  for (let y = 0; y < neckCut; y += 1) for (let x = 0; x < cell; x += 1) {
    const p = (y * cell + x) * 4;
    if (out.rgba[p + 3]! >= 128) queue[tail++] = p;
  }
  while (head < tail) {
    const p = queue[head++]!;
    const x = (p / 4) % cell, y = Math.floor(p / 4 / cell);
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
      if (nx < 0 || nx >= cell || ny < 0 || ny >= neckCut) continue;
      const np = (ny * cell + nx) * 4;
      if (out.rgba[np + 3]! >= 128 || baseFrame.rgba[np + 3]! < 128) continue;
      copyPixel(out.rgba, np, out.rgba, p);
      queue[tail++] = np;
    }
  }
}
