/// <reference lib="dom" />

/**
 * Browser-native transparent animated GIF89a encoder (zero Node/external deps).
 * Excluded from coreUiBundle so preview-card.html pays 0 bytes.
 */

import { applyUnifiedOutline, documentCanvasFactory } from './player.ts';
import type { CanvasFactory, CanvasLike } from './player.ts';

export interface GifFrameInput {
  rgba: Uint8Array | Uint8ClampedArray;
  delayMs: number;
}

export interface GifEncodeOptions {
  loop?: 'infinite' | 'once';
}

export interface RenderGifOptions {
  scale?: number;
  frameDurationMs: number;
  loop?: 'infinite' | 'once';
  outlineHex?: string | null;
  flipped?: boolean;
  createCanvas?: CanvasFactory;
}

export interface RenderedGifResult {
  bytes: Uint8Array;
  width: number;
  height: number;
  delayMs: number;
  frameCount: number;
}

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof btoa === 'function') {
    let bin = '';
    for (let i = 0; i < bytes.length; i += 8192) {
      bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
    }
    return btoa(bin);
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = i + 1 < bytes.length ? bytes[i + 1]! : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2]! : 0;
    const n = (a << 16) | (b << 8) | c;
    out += B64_CHARS[(n >> 18) & 63]!
      + B64_CHARS[(n >> 12) & 63]!
      + (i + 1 < bytes.length ? B64_CHARS[(n >> 6) & 63]! : '=')
      + (i + 2 < bytes.length ? B64_CHARS[n & 63]! : '=');
  }
  return out;
}

export function gifBytesToDataUrl(bytes: Uint8Array): string {
  return `data:image/gif;base64,${bytesToBase64(bytes)}`;
}

function lzwEncode(indices: Uint8Array, minCodeSize: number): number[] {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  const dict = new Map<number, number>();
  const bytes: number[] = [];
  let acc = 0;
  let bits = 0;

  const emit = (code: number) => {
    acc |= code << bits;
    bits += codeSize;
    while (bits >= 8) {
      bytes.push(acc & 255);
      acc >>>= 8;
      bits -= 8;
    }
  };

  emit(clearCode);
  if (indices.length > 0) {
    let prefix = indices[0]!;
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i]!;
      const key = (prefix << 8) | k;
      const hit = dict.get(key);
      if (hit !== undefined) {
        prefix = hit;
      } else {
        emit(prefix);
        if (nextCode < 4096) {
          dict.set(key, nextCode++);
          if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
        } else {
          emit(clearCode);
          dict.clear();
          codeSize = minCodeSize + 1;
          nextCode = eoiCode + 1;
        }
        prefix = k;
      }
    }
    emit(prefix);
  }
  emit(eoiCode);
  if (bits > 0) bytes.push(acc & 255);
  return bytes;
}

export function encodeTransparentGif(
  frames: readonly GifFrameInput[],
  width: number,
  height: number,
  options: GifEncodeOptions = {},
): Uint8Array {
  if (frames.length === 0) throw new Error('No frames available to encode');
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  const pxCount = w * h;

  // Index 0 is reserved for transparency; slots 1..255 hold opaque RGB colors.
  const palR = [0];
  const palG = [0];
  const palB = [0];
  const colorMap = new Map<number, number>();
  const indexedFrames: Uint8Array[] = [];

  for (const frame of frames) {
    const rgba = frame.rgba;
    const idx = new Uint8Array(pxCount);
    for (let p = 0; p < pxCount; p++) {
      const o = p * 4;
      if ((rgba[o + 3] ?? 0) < 128) continue;
      const r = rgba[o] ?? 0;
      const g = rgba[o + 1] ?? 0;
      const b = rgba[o + 2] ?? 0;
      const key = (r << 16) | (g << 8) | b;
      let ci = colorMap.get(key);
      if (ci === undefined) {
        if (palR.length < 256) {
          ci = palR.length;
          palR.push(r);
          palG.push(g);
          palB.push(b);
        } else {
          let best = 1;
          let bestDist = Infinity;
          for (let j = 1; j < 256; j++) {
            const dr = r - palR[j]!;
            const dg = g - palG[j]!;
            const db = b - palB[j]!;
            const d = dr * dr + dg * dg + db * db;
            if (d < bestDist) {
              bestDist = d;
              best = j;
              if (d === 0) break;
            }
          }
          ci = best;
        }
        colorMap.set(key, ci);
      }
      idx[p] = ci;
    }
    indexedFrames.push(idx);
  }

  let palBits = 2;
  while ((1 << palBits) < palR.length && palBits < 8) palBits++;
  const palSize = 1 << palBits;
  const out: number[] = [
    0x47, 0x49, 0x46, 0x38, 0x39, 0x61, // GIF89a
    w & 255, (w >> 8) & 255,
    h & 255, (h >> 8) & 255,
    0xf0 | (palBits - 1), // GCT flag=1, color res=7, sort=0, size=palBits-1
    0x00, 0x00, // bg index 0, pixel aspect 0
  ];

  for (let i = 0; i < palSize; i++) {
    out.push(palR[i] ?? 0, palG[i] ?? 0, palB[i] ?? 0);
  }

  if (options.loop !== 'once') {
    // NETSCAPE2.0 application extension (omitted for single-play per Netscape spec).
    out.push(
      0x21, 0xff, 0x0b,
      0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
      0x03, 0x01, 0x00, 0x00, 0x00,
    );
  }

  for (let fi = 0; fi < frames.length; fi++) {
    const delayCs = Math.min(65535, Math.max(2, Math.round(frames[fi]!.delayMs / 10)));
    // GCE: disposal=2 (restore to background) | transparent flag=1 => 0x09, transparent index=0
    out.push(0x21, 0xf9, 0x04, 0x09, delayCs & 255, (delayCs >> 8) & 255, 0x00, 0x00);
    out.push(0x2c, 0, 0, 0, 0, w & 255, (w >> 8) & 255, h & 255, (h >> 8) & 255, 0x00);
    out.push(palBits);
    const lzw = lzwEncode(indexedFrames[fi]!, palBits);
    for (let i = 0; i < lzw.length; i += 255) {
      const end = Math.min(lzw.length, i + 255);
      out.push(end - i);
      for (let j = i; j < end; j++) out.push(lzw[j]!);
    }
    out.push(0x00);
  }

  out.push(0x3b); // Trailer
  return new Uint8Array(out);
}

export function renderAnimatedGifBytes(
  frames: readonly CanvasLike[],
  options: RenderGifOptions,
): RenderedGifResult {
  if (frames.length === 0) throw new Error('No frames available to export');
  const scale = Math.max(1, Math.min(4, Math.round(options.scale ?? 1)));
  const factory = options.createCanvas || documentCanvasFactory();
  const processed = options.outlineHex
    ? frames.map((frame) => applyUnifiedOutline(frame, options.outlineHex!, factory))
    : frames;
  const frameW = Math.max(...processed.map((f) => f.width));
  const frameH = Math.max(...processed.map((f) => f.height));
  if (frameW <= 0 || frameH <= 0) throw new Error('GIF frame dimensions must be positive');
  const outW = frameW * scale;
  const outH = frameH * scale;
  const delayMs = Math.max(20, Math.round(options.frameDurationMs));
  const flipped = Boolean(options.flipped);

  const gifFrames: GifFrameInput[] = processed.map((frame) => {
    const fw = frame.width;
    const fh = frame.height;
    const rgba = new Uint8Array(outW * outH * 4);
    if (fw <= 0 || fh <= 0) return { rgba, delayMs };
    const ctx = frame.getContext('2d');
    if (!ctx || typeof ctx.getImageData !== 'function') {
      throw new Error('2D canvas getImageData is unavailable for GIF export');
    }
    const src = ctx.getImageData(0, 0, fw, fh).data;
    for (let dy = 0; dy < outH; dy++) {
      const uy = Math.floor(dy / scale);
      if (uy >= fh) continue;
      for (let dx = 0; dx < outW; dx++) {
        const ux = Math.floor(dx / scale);
        const sx = flipped ? frameW - 1 - ux : ux;
        if (sx < 0 || sx >= fw) continue;
        const si = (uy * fw + sx) * 4;
        const di = (dy * outW + dx) * 4;
        rgba[di] = src[si]!;
        rgba[di + 1] = src[si + 1]!;
        rgba[di + 2] = src[si + 2]!;
        rgba[di + 3] = src[si + 3]!;
      }
    }
    return { rgba, delayMs };
  });

  return {
    bytes: encodeTransparentGif(gifFrames, outW, outH, { loop: options.loop }),
    width: outW,
    height: outH,
    delayMs,
    frameCount: gifFrames.length,
  };
}
