import { WorkspaceError } from './transaction.ts';

export interface GifFrame {
  rgba: Uint8Array | Uint8ClampedArray;
  delayMs: number;
}

export interface GifOptions {
  loop?: 'infinite' | 'once';
  transparent?: boolean;
}

function lzwCompress(indices: Uint8Array, minCodeSize: number): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  const dictionary = new Map<number, number>();
  const bytes: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;
  const emit = (code: number): void => {
    bitBuffer |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      bytes.push(bitBuffer & 0xff);
      bitBuffer >>>= 8;
      bitCount -= 8;
    }
  };
  const flush = (): void => {
    if (bitCount > 0) {
      bytes.push(bitBuffer & 0xff);
      bitBuffer = 0;
      bitCount = 0;
    }
  };
  emit(clearCode);
  if (indices.length === 0) {
    emit(eoiCode);
    flush();
    return Uint8Array.from(bytes);
  }
  let prefix = indices[0]!;
  for (let index = 1; index < indices.length; index += 1) {
    const byte = indices[index]!;
    const key = (prefix << 8) | byte;
    const existing = dictionary.get(key);
    if (existing !== undefined) {
      prefix = existing;
      continue;
    }
    emit(prefix);
    if (nextCode < 4096) {
      dictionary.set(key, nextCode);
      nextCode += 1;
      if (nextCode > (1 << codeSize) && codeSize < 12) codeSize += 1;
    } else {
      emit(clearCode);
      dictionary.clear();
      codeSize = minCodeSize + 1;
      nextCode = eoiCode + 1;
    }
    prefix = byte;
  }
  emit(prefix);
  emit(eoiCode);
  flush();
  return Uint8Array.from(bytes);
}

export function encodeGif(
  frames: readonly GifFrame[],
  width: number,
  height: number,
  options: GifOptions = {},
): Uint8Array {
  const transparent = options.transparent ?? false;
  const loopCount = options.loop === 'once' ? 1 : 0;
  const maxColors = transparent ? 255 : 256;
  // With transparency, index 0 is reserved for transparent pixels.
  const palette: number[] = transparent ? [0] : [];
  const colorToIndex = new Map<number, number>();
  const indexedFrames: Uint8Array[] = [];
  for (const frame of frames) {
    const indices = new Uint8Array(width * height);
    for (let pixel = 0; pixel < width * height; pixel += 1) {
      const at = pixel * 4;
      if (frame.rgba[at + 3] === 0) {
        indices[pixel] = 0;
        continue;
      }
      const key = (frame.rgba[at]! << 16) | (frame.rgba[at + 1]! << 8) | frame.rgba[at + 2]!;
      let slot = colorToIndex.get(key);
      if (slot === undefined) {
        if (palette.length >= 256) {
          throw new WorkspaceError(
            'GIF_PALETTE_EXCEEDED',
            `GIF exceeds the ${maxColors}-color global palette`,
            { maxColors },
          );
        }
        slot = palette.length;
        palette.push(key);
        colorToIndex.set(key, slot);
      }
      indices[pixel] = slot;
    }
    indexedFrames.push(indices);
  }
  if (palette.length < 2) palette.push(0);
  let tableBits = 1;
  while ((1 << tableBits) < palette.length) tableBits += 1;
  const minCodeSize = Math.max(2, tableBits);
  const bytes: number[] = [];
  const pushWord = (value: number): void => {
    bytes.push(value & 0xff, (value >> 8) & 0xff);
  };
  bytes.push(...Buffer.from('GIF89a', 'ascii'));
  pushWord(width);
  pushWord(height);
  bytes.push(0x80 | ((tableBits - 1) << 4) | (tableBits - 1), 0, 0);
  const tableCount = 1 << tableBits;
  for (let index = 0; index < tableCount; index += 1) {
    const key = palette[index] ?? 0;
    bytes.push((key >> 16) & 0xff, (key >> 8) & 0xff, key & 0xff);
  }
  bytes.push(
    0x21, 0xff, 0x0b, ...Buffer.from('NETSCAPE2.0', 'ascii'),
    0x03, 0x01, loopCount & 0xff, (loopCount >> 8) & 0xff, 0x00,
  );
  // Transparent frames use disposal 2 (restore to background) so prior pixels clear.
  const graphicPacked = transparent ? 0x09 : 0x04;
  for (let frameIndex = 0; frameIndex < indexedFrames.length; frameIndex += 1) {
    const indices = indexedFrames[frameIndex]!;
    const delayCs = Math.max(1, Math.round(frames[frameIndex]!.delayMs / 10));
    bytes.push(0x21, 0xf9, 0x04, graphicPacked);
    pushWord(delayCs);
    bytes.push(0x00, 0x00);
    bytes.push(0x2c);
    pushWord(0);
    pushWord(0);
    pushWord(width);
    pushWord(height);
    bytes.push(0x00);
    bytes.push(minCodeSize);
    const compressed = lzwCompress(indices, minCodeSize);
    for (let offset = 0; offset < compressed.length; offset += 255) {
      const length = Math.min(255, compressed.length - offset);
      bytes.push(length);
      for (let index = 0; index < length; index += 1) bytes.push(compressed[offset + index]!);
    }
    bytes.push(0x00);
  }
  bytes.push(0x3b);
  return Uint8Array.from(bytes);
}
