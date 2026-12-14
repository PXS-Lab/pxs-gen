/**
 * Deterministic frame atlas: frames are placed row-major in a near-square grid
 * derived only from the frame count, so equal inputs always yield equal bytes.
 */

export interface RgbaFrame {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

export interface RgbaAtlas {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

export function packAtlas(frames: readonly RgbaFrame[], cellWidth: number, cellHeight: number): RgbaAtlas {
  if (frames.length === 0) return { width: 0, height: 0, rgba: new Uint8ClampedArray(0) };
  const columns = Math.ceil(Math.sqrt(frames.length));
  const rows = Math.ceil(frames.length / columns);
  const width = columns * cellWidth;
  const height = rows * cellHeight;
  const rgba = new Uint8ClampedArray(width * height * 4);
  frames.forEach((frame, index) => {
    const left = (index % columns) * cellWidth;
    const top = Math.floor(index / columns) * cellHeight;
    for (let y = 0; y < frame.height; y += 1) {
      const from = y * frame.width * 4;
      const to = ((top + y) * width + left) * 4;
      rgba.set(frame.rgba.subarray(from, from + frame.width * 4), to);
    }
  });
  return { width, height, rgba };
}
