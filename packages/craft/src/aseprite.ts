/**
 * MIT-native `.aseprite` binary reader/writer and semantic bridge.
 *
 * Implements the declared Aseprite subset: 32-bit RGBA, normal layers, raw /
 * linked / zlib cels, palette colour names, tags and JSON user data. Unknown
 * chunks are skipped; unsupported or malformed inputs throw `AsepriteError`.
 */
import { inflateSync } from 'node:zlib';

import { resolveClipId } from '@pxs-gen/protocol';
import type {
  ActionEvent,
  ActionSpec,
  CharacterBundle,
  ClipKeyframe,
  ClipSpec,
  ColorRamp,
  DirectionId,
  MaterialSlotDef,
  PartAsset,
  Pxs2DRepresentation,
  Pxs2DSymbolDef,
  PxsRig2DExtension,
  PxsShading2DExtension,
  RGBA,
  RigArchetype,
} from '@pxs-gen/protocol';
import { projectPoint, socketPosition } from '@pxs-gen/pixel';

import { SYMBOL_ALPHABET } from './import-png.ts';

export type AsepriteErrorCode = 'ASEPRITE_INVALID' | 'ASEPRITE_UNSUPPORTED' | 'ASEPRITE_MAPPING';

export class AsepriteError extends Error {
  readonly code: AsepriteErrorCode;
  readonly details?: unknown;

  constructor(code: AsepriteErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'AsepriteError';
    this.code = code;
    if (details !== undefined) this.details = details;
  }
}

function fail(code: AsepriteErrorCode, message: string, details?: unknown): never {
  throw new AsepriteError(code, message, details);
}

export interface AsepriteLayer {
  name: string;
  opacity?: number;
  blendMode?: number;
  visible?: boolean;
  userData?: unknown;
}

export interface AsepriteCel {
  layerIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  pixels: Uint8Array;
  opacity?: number;
}

export interface AsepriteFrame {
  durationMs: number;
  cels: AsepriteCel[];
}

export interface AsepriteTag {
  name: string;
  from: number;
  to: number;
  direction?: number;
  repeat?: number;
  color?: [number, number, number];
  userData?: unknown;
}

export interface AsepritePaletteEntry {
  index: number;
  rgba: RGBA;
  name?: string;
}

export interface AsepriteDocument {
  width: number;
  height: number;
  layers: AsepriteLayer[];
  frames: AsepriteFrame[];
  tags: AsepriteTag[];
  palette: AsepritePaletteEntry[];
}

export interface AsepriteImport {
  parts: PartAsset[];
  clips: ClipSpec[];
  actions: Partial<ActionSpec>[];
  paletteSlots: Record<string, MaterialSlotDef>;
  warnings: string[];
}

const HEADER_SIZE = 128;
const HEADER_MAGIC = 0xa5e0;
const FRAME_MAGIC = 0xf1fa;
const CHUNK_PALETTE = 0x2019;
const CHUNK_LAYER = 0x2004;
const CHUNK_CEL = 0x2005;
const CHUNK_TAGS = 0x2018;
const CHUNK_USER_DATA = 0x2038;
const MAX_IMAGE_DIMENSION = 16384;
const MAX_IMAGE_PIXELS = 4096 * 4096;

const utf8Decoder = new TextDecoder('utf-8', { fatal: true });

function sameRgba(left: readonly number[], right: readonly number[]): boolean {
  return left[0] === right[0] && left[1] === right[1] && left[2] === right[2] && left[3] === right[3];
}

function u16le(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function u32le(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
}

function i16le(bytes: Uint8Array, offset: number): number {
  const value = u16le(bytes, offset);
  return value >= 0x8000 ? value - 0x10000 : value;
}

function decodeUtf8(bytes: Uint8Array, start: number, length: number, what: string): string {
  try {
    return utf8Decoder.decode(bytes.subarray(start, start + length));
  } catch {
    return fail('ASEPRITE_INVALID', `invalid UTF-8 in ${what}`);
  }
}

function readString(bytes: Uint8Array, offset: number, what: string): { value: string; next: number } {
  if (offset + 2 > bytes.length) fail('ASEPRITE_INVALID', `truncated ${what} string length`);
  const length = u16le(bytes, offset);
  if (offset + 2 + length > bytes.length) fail('ASEPRITE_INVALID', `truncated ${what} string`);
  return { value: decodeUtf8(bytes, offset + 2, length, what), next: offset + 2 + length };
}

function checkBounds(
  width: number,
  height: number,
  x: number,
  y: number,
  celWidth: number,
  celHeight: number,
): void {
  if (x < 0 || y < 0 || celWidth < 0 || celHeight < 0 || x + celWidth > width || y + celHeight > height) {
    fail('ASEPRITE_INVALID', `cel (${x},${y} ${celWidth}x${celHeight}) is outside the ${width}x${height} canvas`);
  }
}

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

interface PendingCel {
  layerIndex: number;
  x: number;
  y: number;
  opacity: number;
  width: number;
  height: number;
  pixels: Uint8Array;
  linkedFrame?: number;
}

interface ParsedPaletteEntry {
  index: number;
  rgba: RGBA;
  name?: string;
}

function parsePaletteChunk(data: Uint8Array): ParsedPaletteEntry[] {
  if (data.length < 20) fail('ASEPRITE_INVALID', 'truncated palette chunk');
  const numColors = u32le(data, 0);
  const first = u32le(data, 4);
  const last = u32le(data, 8);
  if (numColors > 0) {
    if (last < first) fail('ASEPRITE_INVALID', 'palette last index precedes first index');
    if (numColors > 256 || first > 255 || last > 255) {
      fail('ASEPRITE_INVALID', `palette index out of range (${first}..${last}, ${numColors} colours)`);
    }
    if (last - first + 1 !== numColors) {
      fail('ASEPRITE_INVALID', `palette range ${first}..${last} does not match ${numColors} colours`);
    }
  }
  const entries: ParsedPaletteEntry[] = [];
  let pos = 20;
  for (let i = 0; i < numColors; i += 1) {
    if (pos + 2 > data.length) fail('ASEPRITE_INVALID', 'truncated palette entry flags');
    const flags = u16le(data, pos);
    pos += 2;
    if (pos + 4 > data.length) fail('ASEPRITE_INVALID', 'truncated palette entry colour');
    const rgba: RGBA = [data[pos], data[pos + 1], data[pos + 2], data[pos + 3]];
    pos += 4;
    let name: string | undefined;
    if ((flags & 1) !== 0) {
      const parsed = readString(data, pos, 'palette colour name');
      name = parsed.value;
      pos = parsed.next;
    }
    if ((flags & 2) !== 0) {
      if (pos + 1 > data.length) fail('ASEPRITE_INVALID', 'truncated palette entry opacity');
      pos += 1;
    }
    const entry: ParsedPaletteEntry = { index: first + i, rgba };
    if (name !== undefined) entry.name = name;
    entries.push(entry);
  }
  return entries;
}

function parseLayerChunk(data: Uint8Array): { layer: AsepriteLayer; layerType: number } {
  if (data.length < 16) fail('ASEPRITE_INVALID', 'truncated layer chunk');
  const flags = u16le(data, 0);
  const layerType = u16le(data, 2);
  if (layerType !== 0) fail('ASEPRITE_UNSUPPORTED', `unsupported layer type ${layerType}`);
  const blendMode = u16le(data, 10);
  const opacity = data[12];
  const name = readString(data, 16, 'layer name').value;
  return {
    layer: { name, opacity, blendMode, visible: (flags & 1) !== 0 },
    layerType,
  };
}

function parseTagsChunk(data: Uint8Array, frameCount: number): AsepriteTag[] {
  if (data.length < 10) fail('ASEPRITE_INVALID', 'truncated tags chunk');
  const count = u16le(data, 0);
  let pos = 10;
  const tags: AsepriteTag[] = [];
  for (let i = 0; i < count; i += 1) {
    if (pos + 17 > data.length) fail('ASEPRITE_INVALID', 'truncated tag entry');
    const from = u16le(data, pos);
    const to = u16le(data, pos + 2);
    const direction = data[pos + 4];
    const repeat = u16le(data, pos + 5);
    const color: [number, number, number] = [data[pos + 13], data[pos + 14], data[pos + 15]];
    const name = readString(data, pos + 17, 'tag name');
    pos = name.next;
    if (from > to) fail('ASEPRITE_INVALID', `tag "${name.value}" has from > to`);
    if (frameCount > 0 && to >= frameCount) {
      fail('ASEPRITE_INVALID', `tag "${name.value}" ends beyond frame count ${frameCount}`);
    }
    const tag: AsepriteTag = { name: name.value, from, to, direction, repeat };
    if (color[0] !== 0 || color[1] !== 0 || color[2] !== 0) tag.color = color;
    tags.push(tag);
  }
  return tags;
}

function parseUserDataChunk(data: Uint8Array): unknown {
  if (data.length < 4) fail('ASEPRITE_INVALID', 'truncated user data chunk');
  const flags = u32le(data, 0);
  let pos = 4;
  let text: string | undefined;
  if ((flags & 1) !== 0) {
    const parsed = readString(data, pos, 'user data text');
    text = parsed.value;
    pos = parsed.next;
  }
  if ((flags & 2) !== 0) {
    if (pos + 4 > data.length) fail('ASEPRITE_INVALID', 'truncated user data colour');
    pos += 4;
  }
  if (flags === 0) return undefined;
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function parseCelChunk(data: Uint8Array): PendingCel {
  if (data.length < 16) fail('ASEPRITE_INVALID', 'truncated cel chunk');
  const layerIndex = u16le(data, 0);
  const x = i16le(data, 2);
  const y = i16le(data, 4);
  const opacity = data[6];
  const celType = u16le(data, 7);
  let pos = 16;
  if (celType === 3) fail('ASEPRITE_UNSUPPORTED', 'tilemap cel type 3 is unsupported');
  if (celType !== 0 && celType !== 1 && celType !== 2) {
    fail('ASEPRITE_UNSUPPORTED', `unsupported cel type ${celType}`);
  }
  if (celType === 1) {
    if (pos + 2 > data.length) fail('ASEPRITE_INVALID', 'truncated linked cel');
    const linkedFrame = u16le(data, pos);
    return { layerIndex, x, y, opacity, width: 0, height: 0, pixels: new Uint8Array(0), linkedFrame };
  }
  if (pos + 4 > data.length) fail('ASEPRITE_INVALID', 'truncated cel dimensions');
  const width = u16le(data, pos);
  const height = u16le(data, pos + 2);
  pos += 4;
  if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION || width * height > MAX_IMAGE_PIXELS) {
    fail('ASEPRITE_INVALID', `cel dimensions ${width}x${height} exceed supported bounds`);
  }
  const byteLength = width * height * 4;
  let pixels: Uint8Array;
  if (celType === 0) {
    if (pos + byteLength > data.length) fail('ASEPRITE_INVALID', 'truncated raw cel pixels');
    pixels = new Uint8Array(data.subarray(pos, pos + byteLength));
  } else {
    let inflated: Uint8Array;
    try {
      inflated = new Uint8Array(inflateSync(data.subarray(pos), { maxOutputLength: byteLength > 0 ? byteLength : 1 }));
    } catch {
      return fail('ASEPRITE_INVALID', 'zlib cel inflate failed');
    }
    if (inflated.length !== byteLength) {
      fail('ASEPRITE_INVALID', `zlib cel produces ${inflated.length} bytes, expected ${byteLength}`);
    }
    pixels = inflated;
  }
  return { layerIndex, x, y, opacity, width, height, pixels };
}

export function parseAseprite(bytes: Uint8Array): AsepriteDocument {
  if (!(bytes instanceof Uint8Array) || bytes.length < HEADER_SIZE) {
    fail('ASEPRITE_INVALID', 'truncated Aseprite header');
  }
  const fileSize = u32le(bytes, 0);
  const magic = u16le(bytes, 4);
  if (magic !== HEADER_MAGIC) fail('ASEPRITE_INVALID', `bad Aseprite magic 0x${magic.toString(16)}`);
  if (fileSize > bytes.length) fail('ASEPRITE_INVALID', `truncated file: header declares ${fileSize} bytes, got ${bytes.length}`);
  const frameCount = u16le(bytes, 6);
  const width = u16le(bytes, 8);
  const height = u16le(bytes, 10);
  const depth = u16le(bytes, 12);
  if (depth !== 32) fail('ASEPRITE_UNSUPPORTED', `unsupported colour depth ${depth}`);
  const flags = u32le(bytes, 14);
  if (flags !== 0) fail('ASEPRITE_UNSUPPORTED', `unsupported header flags 0x${flags.toString(16)}`);
  if (width === 0 || height === 0) fail('ASEPRITE_INVALID', 'canvas dimensions must be positive');
  if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION || width * height > MAX_IMAGE_PIXELS) {
    fail('ASEPRITE_INVALID', `canvas dimensions ${width}x${height} exceed supported bounds`);
  }

  const layers: AsepriteLayer[] = [];
  const frames: Array<{ durationMs: number; cels: PendingCel[] }> = [];
  const tags: AsepriteTag[] = [];
  const paletteByIndex = new Map<number, ParsedPaletteEntry>();
  let userDataTarget:
    | { kind: 'layer'; layer: AsepriteLayer }
    | { kind: 'tag'; index: number }
    | null = null;

  let offset = HEADER_SIZE;
  for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
    if (offset + 16 > bytes.length) fail('ASEPRITE_INVALID', `truncated frame ${frameIndex} header`);
    const bytesOnFrame = u32le(bytes, offset);
    const frameMagic = u16le(bytes, offset + 4);
    if (frameMagic !== FRAME_MAGIC) fail('ASEPRITE_INVALID', `bad frame magic in frame ${frameIndex}`);
    const oldChunks = u16le(bytes, offset + 6);
    const durationMs = u16le(bytes, offset + 8);
    const newChunks = u32le(bytes, offset + 12);
    const chunkCount = newChunks !== 0 ? newChunks : oldChunks;
    if (bytesOnFrame < 16) fail('ASEPRITE_INVALID', 'frame header size is less than 16');
    if (offset + bytesOnFrame > bytes.length) {
      fail('ASEPRITE_INVALID', `frame ${frameIndex} overruns file bytes`);
    }
    const frameEnd = offset + bytesOnFrame;
    let pos = offset + 16;
    const cels: PendingCel[] = [];
    for (let chunkIndex = 0; chunkIndex < chunkCount; chunkIndex += 1) {
      if (pos + 6 > frameEnd) fail('ASEPRITE_INVALID', `chunk ${chunkIndex} in frame ${frameIndex} overruns bytesOnFrame`);
      const chunkSize = u32le(bytes, pos);
      const chunkType = u16le(bytes, pos + 4);
      if (chunkSize < 6) fail('ASEPRITE_INVALID', `chunk size ${chunkSize} is less than 6`);
      if (pos + chunkSize > frameEnd) {
        fail('ASEPRITE_INVALID', `chunk 0x${chunkType.toString(16)} overruns bytesOnFrame`);
      }
      const data = bytes.subarray(pos + 6, pos + chunkSize);
      pos += chunkSize;
      switch (chunkType) {
        case CHUNK_PALETTE: {
          for (const entry of parsePaletteChunk(data)) paletteByIndex.set(entry.index, entry);
          userDataTarget = null;
          break;
        }
        case CHUNK_LAYER: {
          const parsed = parseLayerChunk(data);
          layers.push(parsed.layer);
          userDataTarget = { kind: 'layer', layer: parsed.layer };
          break;
        }
        case CHUNK_CEL: {
          cels.push(parseCelChunk(data));
          userDataTarget = null;
          break;
        }
        case CHUNK_TAGS: {
          const start = tags.length;
          const parsed = parseTagsChunk(data, frameCount);
          tags.push(...parsed);
          userDataTarget = parsed.length > 0 ? { kind: 'tag', index: start } : null;
          break;
        }
        case CHUNK_USER_DATA: {
          const value = parseUserDataChunk(data);
          if (userDataTarget?.kind === 'layer') {
            userDataTarget.layer.userData = value;
          } else if (userDataTarget?.kind === 'tag') {
            const tag = tags[userDataTarget.index];
            if (tag) {
              tag.userData = value;
              userDataTarget = { kind: 'tag', index: userDataTarget.index + 1 };
            }
          }
          break;
        }
        default:
          userDataTarget = null;
          break;
      }
    }
    frames.push({ durationMs, cels });
    offset = frameEnd;
  }

  for (const frame of frames) {
    for (const cel of frame.cels) {
      if (cel.layerIndex >= layers.length) {
        fail('ASEPRITE_INVALID', `cel references missing layer ${cel.layerIndex}`);
      }
    }
  }

  const findCel = (frameIndex: number, layerIndex: number): PendingCel | undefined =>
    frames[frameIndex]?.cels.find((cel) => cel.layerIndex === layerIndex);

  const resolving = new Set<string>();
  const resolveCel = (frameIndex: number, cel: PendingCel): PendingCel => {
    if (cel.linkedFrame === undefined) return cel;
    const key = `${frameIndex}:${cel.layerIndex}`;
    if (resolving.has(key)) fail('ASEPRITE_INVALID', 'linked cel cycle');
    resolving.add(key);
    const source = findCel(cel.linkedFrame, cel.layerIndex);
    if (!source) fail('ASEPRITE_INVALID', `linked cel references missing frame ${cel.linkedFrame}`);
    if (cel.linkedFrame >= frames.length) fail('ASEPRITE_INVALID', `linked cel frame ${cel.linkedFrame} out of range`);
    const resolved = resolveCel(cel.linkedFrame, source);
    resolving.delete(key);
    return {
      layerIndex: cel.layerIndex,
      x: resolved.x,
      y: resolved.y,
      opacity: cel.opacity,
      width: resolved.width,
      height: resolved.height,
      pixels: new Uint8Array(resolved.pixels),
    };
  };

  const resolvedFrames: AsepriteFrame[] = frames.map((frame, frameIndex) => {
    const cels = frame.cels.map((cel) => {
      const resolved = resolveCel(frameIndex, cel);
      checkBounds(width, height, resolved.x, resolved.y, resolved.width, resolved.height);
      return {
        layerIndex: resolved.layerIndex,
        x: resolved.x,
        y: resolved.y,
        width: resolved.width,
        height: resolved.height,
        pixels: resolved.pixels,
        opacity: resolved.opacity,
      };
    });
    return { durationMs: frame.durationMs, cels };
  });

  const palette = [...paletteByIndex.values()].sort((left, right) => left.index - right.index);
  return { width, height, layers, frames: resolvedFrames, tags, palette };
}

// ---------------------------------------------------------------------------
// Encoding
// ---------------------------------------------------------------------------

class Writer {
  private buffer = new Uint8Array(1024);
  private view = new DataView(this.buffer.buffer);
  private length = 0;

  private ensure(extra: number): void {
    if (this.length + extra <= this.buffer.length) return;
    let next = this.buffer.length * 2;
    while (next < this.length + extra) next *= 2;
    const grown = new Uint8Array(next);
    grown.set(this.buffer.subarray(0, this.length));
    this.buffer = grown;
    this.view = new DataView(this.buffer.buffer);
  }

  u8(value: number): void {
    this.ensure(1);
    this.buffer[this.length] = value & 0xff;
    this.length += 1;
  }

  u16(value: number): void {
    this.ensure(2);
    this.view.setUint16(this.length, value & 0xffff, true);
    this.length += 2;
  }

  u32(value: number): void {
    this.ensure(4);
    this.view.setUint32(this.length, value >>> 0, true);
    this.length += 4;
  }

  i16(value: number): void {
    this.ensure(2);
    this.view.setInt16(this.length, value, true);
    this.length += 2;
  }

  bytes(data: Uint8Array): void {
    this.ensure(data.length);
    this.buffer.set(data, this.length);
    this.length += data.length;
  }

  zeros(count: number): void {
    this.ensure(count);
    this.length += count;
  }

  string(value: string): void {
    const encoded = new TextEncoder().encode(value);
    if (encoded.length > 0xffff) fail('ASEPRITE_INVALID', 'string exceeds 65535 bytes');
    this.u16(encoded.length);
    this.bytes(encoded);
  }

  toBytes(): Uint8Array {
    return this.buffer.slice(0, this.length);
  }
}

function assertU16(name: string, value: number): void {
  if (!Number.isInteger(value) || value < 0 || value > 0xffff) fail('ASEPRITE_INVALID', `${name} out of range: ${value}`);
}

function assertI16(name: string, value: number): void {
  if (!Number.isInteger(value) || value < -0x8000 || value > 0x7fff) fail('ASEPRITE_INVALID', `${name} out of range: ${value}`);
}

function encodeChunk(type: number, data: Uint8Array): Uint8Array {
  const out = new Writer();
  out.u32(6 + data.length);
  out.u16(type);
  out.bytes(data);
  return out.toBytes();
}

function encodePaletteChunk(palette: readonly AsepritePaletteEntry[]): Uint8Array {
  const sorted = [...palette].sort((left, right) => left.index - right.index);
  const data = new Writer();
  if (sorted.length === 0) {
    data.u32(0);
    data.u32(0);
    data.u32(0);
    data.zeros(8);
    return encodeChunk(CHUNK_PALETTE, data.toBytes());
  }
  const byIndex = new Map(sorted.map((entry) => [entry.index, entry]));
  const first = sorted[0].index;
  const last = sorted[sorted.length - 1].index;
  const count = last - first + 1;
  if (count > 256 || first < 0 || last > 255) fail('ASEPRITE_INVALID', 'palette index out of range');
  data.u32(count);
  data.u32(first);
  data.u32(last);
  data.zeros(8);
  for (let index = first; index <= last; index += 1) {
    const entry = byIndex.get(index);
    const rgba = entry?.rgba ?? ([0, 0, 0, 0] as RGBA);
    const flags = entry?.name !== undefined ? 1 : 0;
    data.u16(flags);
    data.u8(rgba[0]);
    data.u8(rgba[1]);
    data.u8(rgba[2]);
    data.u8(rgba[3]);
    if (flags === 1) data.string(entry?.name ?? '');
  }
  return encodeChunk(CHUNK_PALETTE, data.toBytes());
}

function encodeUserDataChunk(userData: unknown): Uint8Array {
  const data = new Writer();
  data.u32(1);
  data.string(JSON.stringify(userData));
  return encodeChunk(CHUNK_USER_DATA, data.toBytes());
}

function encodeLayerChunk(layer: AsepriteLayer, width: number, height: number): Uint8Array {
  const data = new Writer();
  const flags = layer.visible === false ? 2 : 3;
  data.u16(flags);
  data.u16(0);
  data.u16(0);
  assertU16('layer defaultWidth', width);
  assertU16('layer defaultHeight', height);
  data.u16(width);
  data.u16(height);
  const blend = layer.blendMode ?? 0;
  assertU16('layer blendMode', blend);
  data.u16(blend);
  data.u8(layer.opacity ?? 255);
  data.zeros(3);
  data.string(layer.name);
  return encodeChunk(CHUNK_LAYER, data.toBytes());
}

function encodeCelChunk(cel: AsepriteCel, width: number, height: number): Uint8Array {
  assertU16('cel layerIndex', cel.layerIndex);
  assertI16('cel x', cel.x);
  assertI16('cel y', cel.y);
  assertU16('cel width', cel.width);
  assertU16('cel height', cel.height);
  checkBounds(width, height, cel.x, cel.y, cel.width, cel.height);
  const byteLength = cel.width * cel.height * 4;
  if (!(cel.pixels instanceof Uint8Array) || cel.pixels.length < byteLength) {
    fail('ASEPRITE_INVALID', 'cel pixels are shorter than width*height*4');
  }
  const data = new Writer();
  data.u16(cel.layerIndex);
  data.i16(cel.x);
  data.i16(cel.y);
  data.u8(cel.opacity ?? 255);
  data.u16(0);
  data.i16(0);
  data.zeros(5);
  data.u16(cel.width);
  data.u16(cel.height);
  data.bytes(cel.pixels.subarray(0, byteLength));
  return encodeChunk(CHUNK_CEL, data.toBytes());
}

function encodeTagsChunk(tags: readonly AsepriteTag[]): Uint8Array {
  const data = new Writer();
  data.u16(tags.length);
  data.zeros(8);
  for (const tag of tags) {
    assertU16('tag from', tag.from);
    assertU16('tag to', tag.to);
    data.u16(tag.from);
    data.u16(tag.to);
    data.u8(tag.direction ?? 0);
    data.u16(tag.repeat ?? 1);
    data.zeros(6);
    const color = tag.color ?? [0, 0, 0];
    data.u8(color[0]);
    data.u8(color[1]);
    data.u8(color[2]);
    data.u8(0);
    data.string(tag.name);
  }
  return encodeChunk(CHUNK_TAGS, data.toBytes());
}

function encodeFrame(durationMs: number, chunks: readonly Uint8Array[]): Uint8Array {
  assertU16('frame durationMs', durationMs);
  const body = new Writer();
  for (const chunk of chunks) body.bytes(chunk);
  const bodyBytes = body.toBytes();
  const out = new Writer();
  out.u32(16 + bodyBytes.length);
  out.u16(FRAME_MAGIC);
  out.u16(chunks.length);
  out.u16(durationMs);
  out.zeros(2);
  out.u32(chunks.length);
  out.bytes(bodyBytes);
  return out.toBytes();
}

export function encodeAseprite(doc: AsepriteDocument): Uint8Array {
  if (!doc || !Number.isInteger(doc.width) || !Number.isInteger(doc.height) || doc.width <= 0 || doc.height <= 0) {
    fail('ASEPRITE_INVALID', 'document width and height must be positive integers');
  }
  assertU16('document width', doc.width);
  assertU16('document height', doc.height);
  const layers = Array.isArray(doc.layers) ? doc.layers : [];
  const frames = Array.isArray(doc.frames) ? doc.frames : [];
  const tags = Array.isArray(doc.tags) ? doc.tags : [];
  if (frames.length > 0xffff) fail('ASEPRITE_INVALID', 'too many frames');
  if (tags.length > 0xffff) fail('ASEPRITE_INVALID', 'too many tags');

  const encodeCels = (cels: readonly AsepriteCel[]): Uint8Array[] =>
    [...cels]
      .sort((left, right) => left.layerIndex - right.layerIndex)
      .map((cel) => encodeCelChunk(cel, doc.width, doc.height));

  const frameBuffers: Uint8Array[] = [];
  frames.forEach((frame, frameIndex) => {
    const chunks: Uint8Array[] = [];
    if (frameIndex === 0) {
      chunks.push(encodePaletteChunk(doc.palette ?? []));
      for (const layer of layers) {
        chunks.push(encodeLayerChunk(layer, doc.width, doc.height));
        if (layer.userData !== undefined) chunks.push(encodeUserDataChunk(layer.userData));
      }
    }
    chunks.push(...encodeCels(frame.cels ?? []));
    if (frameIndex === 0 && tags.length > 0) {
      chunks.push(encodeTagsChunk(tags));
      for (const tag of tags) {
        if (tag.userData !== undefined) chunks.push(encodeUserDataChunk(tag.userData));
      }
    }
    frameBuffers.push(encodeFrame(frame.durationMs ?? 0, chunks));
  });

  const total = HEADER_SIZE + frameBuffers.reduce((sum, frame) => sum + frame.length, 0);
  const header = new Writer();
  header.u32(total);
  header.u16(HEADER_MAGIC);
  header.u16(frames.length);
  header.u16(doc.width);
  header.u16(doc.height);
  header.u16(32);
  header.u32(0);
  header.u16(100);
  header.u32(0);
  header.u32(0);
  header.u8(0);
  header.zeros(3);
  const colorCount = Math.min(0xffff, (doc.palette ?? []).length);
  header.u16(colorCount);
  header.u8(1);
  header.u8(1);
  header.zeros(92);
  const out = new Writer();
  out.bytes(header.toBytes());
  for (const frame of frameBuffers) out.bytes(frame);
  return out.toBytes();
}

// ---------------------------------------------------------------------------
// Semantic bundle bridge
// ---------------------------------------------------------------------------

interface ResolvedRampLike {
  outline: RGBA;
  dark: RGBA;
  mid: RGBA;
  light: RGBA;
  highlight: RGBA;
  deep: RGBA;
}

const DEFAULT_INK: RGBA = [0, 0, 0, 255];
const HIGHLIGHT_TARGET: RGBA = [255, 250, 222, 255];
const DEEP_DARK = [0.72, 0.68, 0.74] as const;
const DEEP_INK = [0.2, 0.22, 0.24] as const;
const OUTLINE_INK = 0.56;
const HIGHLIGHT_LIFT = [0.42, 0.36, 0.24] as const;

function quantize(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function mixRgba(from: RGBA, to: RGBA, ratio: number): RGBA {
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

function resolveRamp(base: RGBA, authored: ColorRamp | undefined, ink: RGBA): ResolvedRampLike {
  const dark = authored?.dark ?? mixRgba(base, ink, 0.4);
  const mid = authored?.mid ?? base;
  const light = authored?.light ?? mixRgba(base, HIGHLIGHT_TARGET, 0.3);
  const deep = authored?.deep ?? [
    quantize(dark[0] * DEEP_DARK[0] + ink[0] * DEEP_INK[0]),
    quantize(dark[1] * DEEP_DARK[1] + ink[1] * DEEP_INK[1]),
    quantize(dark[2] * DEEP_DARK[2] + ink[2] * DEEP_INK[2]),
    dark[3],
  ];
  const outline = authored?.outline ?? mixRgba(deep, ink, OUTLINE_INK);
  const highlight = authored?.highlight ?? mixChannels(light, HIGHLIGHT_TARGET, HIGHLIGHT_LIFT);
  return { outline, dark, mid, light, highlight, deep };
}

function shadeOf(ramp: ResolvedRampLike, shade: number | undefined): RGBA {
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

function inkOf(palette: CharacterBundle['palette']): RGBA {
  const shading = palette.extensions?.['pxs.shading2d'] as PxsShading2DExtension | undefined;
  return shading?.ink ?? DEFAULT_INK;
}

function rampForPart(
  palette: CharacterBundle['palette'],
  part: PartAsset | undefined,
  slot: string,
): ResolvedRampLike {
  const shading = palette.extensions?.['pxs.shading2d'] as PxsShading2DExtension | undefined;
  const ink = shading?.ink ?? DEFAULT_INK;
  const overrideBase = part?.slotColorOverrides?.[slot]?.baseColor;
  if (overrideBase) return resolveRamp(overrideBase, undefined, ink);
  const authored = shading?.slotRamps?.[slot];
  const base = palette.slots[slot]?.baseColor ?? [255, 255, 255, 255];
  return resolveRamp(base, authored, ink);
}

function rgbaHex(rgba: readonly number[]): string {
  const hex = (value: number): string => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0');
  return `${hex(rgba[0])}${hex(rgba[1])}${hex(rgba[2])}`;
}

function isPartVisible(part: PartAsset, pose: string, actionTags: readonly string[], hideEquipment: boolean): boolean {
  const predicate = part.visibility;
  if (!predicate) return true;
  if (predicate.hideWhenEquipmentHidden === true && hideEquipment) return false;
  if (predicate.whenActionTags && predicate.whenActionTags.length > 0) {
    if (!predicate.whenActionTags.some((tag) => actionTags.includes(tag))) return false;
  }
  if (predicate.poseIn && !predicate.poseIn.includes(pose)) return false;
  if (predicate.poseNotIn && predicate.poseNotIn.includes(pose)) return false;
  return true;
}

function variantFor(
  payload: Pxs2DRepresentation,
  pose: string,
): { anchor: [number, number]; grid: string[] } {
  const variant = pose === 'default' ? undefined : payload.variants?.[pose];
  return {
    anchor: variant?.anchor ?? payload.anchor ?? [0, 0],
    grid: variant?.grid ?? payload.grid ?? [],
  };
}

function rasterizeGrid(
  payload: Pxs2DRepresentation,
  pose: string,
  part: PartAsset,
  palette: CharacterBundle['palette'],
): { width: number; height: number; pixels: Uint8Array } | undefined {
  const { grid } = variantFor(payload, pose);
  if (!Array.isArray(grid) || grid.length === 0) return undefined;
  let width = 0;
  for (const row of grid) if (typeof row === 'string' && row.length > width) width = row.length;
  const height = grid.length;
  if (width === 0 || height === 0) return undefined;
  const pixels = new Uint8Array(width * height * 4);
  const ink = inkOf(palette);
  for (let y = 0; y < height; y += 1) {
    const row = grid[y];
    if (typeof row !== 'string') continue;
    for (let x = 0; x < row.length; x += 1) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const symbol = payload.symbols?.[ch];
      if (!symbol) fail('ASEPRITE_MAPPING', `unknown pixel symbol "${ch}" in part "${part.id}"`);
      let rgba: RGBA;
      if (symbol.kind === 'ink') {
        rgba = symbol.rgba ?? ink;
      } else {
        if (symbol.slot === undefined) {
          fail('ASEPRITE_MAPPING', `symbol "${ch}" in part "${part.id}" has no slot`);
        }
        rgba = symbol.rgba ?? shadeOf(rampForPart(palette, part, symbol.slot), symbol.shade ?? 2);
      }
      pixels.set(rgba, (y * width + x) * 4);
    }
  }
  return { width, height, pixels };
}

function mirrorBitmap(pixels: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(pixels.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const source = (y * width + x) * 4;
      const target = (y * width + (width - 1 - x)) * 4;
      out.set(pixels.subarray(source, source + 4), target);
    }
  }
  return out;
}

function cropCel(
  pixels: Uint8Array,
  width: number,
  height: number,
  x: number,
  y: number,
  canvasWidth: number,
  canvasHeight: number,
): { x: number; y: number; width: number; height: number; pixels: Uint8Array } | undefined {
  const left = Math.max(0, -x);
  const top = Math.max(0, -y);
  const right = Math.min(width, canvasWidth - x);
  const bottom = Math.min(height, canvasHeight - y);
  if (right <= left || bottom <= top) return undefined;
  const croppedWidth = right - left;
  const croppedHeight = bottom - top;
  const out = new Uint8Array(croppedWidth * croppedHeight * 4);
  for (let row = 0; row < croppedHeight; row += 1) {
    const source = ((top + row) * width + left) * 4;
    out.set(pixels.subarray(source, source + croppedWidth * 4), row * croppedWidth * 4);
  }
  return { x: x + left, y: y + top, width: croppedWidth, height: croppedHeight, pixels: out };
}

function layerAnchor(part: PartAsset | undefined): [number, number] {
  const payload = part?.representations['pxs-2d'] as Pxs2DRepresentation | undefined;
  return payload?.anchor ? [payload.anchor[0], payload.anchor[1]] : [0, 0];
}

export function exportBundleAseprite(
  bundle: CharacterBundle,
  options: { actionId: string; facing?: DirectionId; hideEquipment?: boolean },
): Uint8Array {
  const action = Object.hasOwn(bundle.actions, options.actionId) ? bundle.actions[options.actionId] : undefined;
  if (!action) fail('ASEPRITE_MAPPING', `action "${options.actionId}" is not declared in the bundle`);
  const clipId = resolveClipId(bundle, action, options.facing);
  const clip = Object.hasOwn(bundle.clips, clipId) ? bundle.clips[clipId] : undefined;
  if (!clip) fail('ASEPRITE_MAPPING', `clip "${clipId}" is not declared in the bundle`);
  const rig2d = bundle.rig.extensions?.['pxs.rig2d'] as PxsRig2DExtension | undefined;
  if (!rig2d || !rig2d.defaultProjection || !Array.isArray(rig2d.batches)) {
    fail('ASEPRITE_MAPPING', 'bundle.rig.extensions["pxs.rig2d"] must declare defaultProjection and batches');
  }
  const projection = rig2d.defaultProjection;
  const width = Math.floor(projection.cellWidth);
  const height = Math.floor(projection.cellHeight);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    fail('ASEPRITE_MAPPING', 'projection cell width and height must be positive integers');
  }
  const hideEquipment = options.hideEquipment === true;
  const facing = options.facing;
  const mirrors = facing !== undefined && rig2d.facingMirrors?.[facing] === true;
  const clipFrames = (facing !== undefined ? clip.facingClips?.[facing] ?? clip.frames : clip.frames) ?? [];
  if (!Array.isArray(clipFrames) || clipFrames.length === 0) {
    fail('ASEPRITE_MAPPING', `clip "${clipId}" has no frames to export`);
  }
  const motionScale = bundle.rig.motionScale ?? 1;

  const slots: string[] = [];
  for (const batch of rig2d.batches) {
    for (const slot of batch.slots ?? []) {
      if (slots.includes(slot)) continue;
      const slotDef = bundle.rig.slots[slot];
      if (!slotDef) continue;
      if (hideEquipment && slotDef.group !== 'body') continue;
      slots.push(slot);
    }
  }

  const layerKey = (slot: string, partId: string): string => `${slot}\0${partId}`;
  const layers: AsepriteLayer[] = [];
  const layerIndexBySlotPart = new Map<string, number>();
  for (const slot of slots) {
    const slotDef = bundle.rig.slots[slot];
    const equippedId = hideEquipment && slotDef.group !== 'body' ? undefined : bundle.equipment[slot];
    const part = equippedId !== undefined ? bundle.parts[equippedId] : undefined;
    const partId = equippedId ?? slot;
    layerIndexBySlotPart.set(layerKey(slot, partId), layers.length);
    layers.push({
      name: slot,
      opacity: 255,
      blendMode: 0,
      visible: true,
      userData: {
        'pxs.anchor': layerAnchor(part),
        'pxs.socket': slotDef.socket,
        'pxs.part': partId,
      },
    });
  }

  const equipped = new Map<string, string>();
  for (const [slot, partId] of Object.entries(bundle.equipment)) {
    if (hideEquipment && bundle.rig.slots[slot]?.group !== 'body') continue;
    equipped.set(slot, partId);
  }
  const hiddenSlots = new Set<string>();
  for (const partId of equipped.values()) {
    for (const hidden of bundle.parts[partId]?.hidesSlots ?? []) hiddenSlots.add(hidden);
  }

  const frames: AsepriteFrame[] = clipFrames.map((frameDef) => {
    const cels: AsepriteCel[] = [];
    const transforms = frameDef.sockets ?? {};
    slots.forEach((slot) => {
      if (hiddenSlots.has(slot)) return;
      const slotDef = bundle.rig.slots[slot];
      const transform = transforms[slotDef.socket];
      if (transform?.hidden === true) return;
      if (transform?.partOverride === null) return;
      const partId = typeof transform?.partOverride === 'string' ? transform.partOverride : equipped.get(slot);
      if (!partId) return;
      const part = bundle.parts[partId];
      if (!part) return;
      const pose = transform?.pose ?? 'default';
      if (!isPartVisible(part, pose, action.tags ?? [], hideEquipment)) return;
      const payload = part.representations['pxs-2d'] as Pxs2DRepresentation | undefined;
      if (!payload) return;
      const bitmap = rasterizeGrid(payload, pose, part, bundle.palette);
      if (!bitmap) return;
      const { anchor } = variantFor(payload, pose);
      const pivot = socketPosition(bundle.rig, slotDef.socket);
      const projected = projectPoint(projection, pivot, transform?.translate, motionScale);
      let x = projected.px - anchor[0];
      let y = projected.py - anchor[1];
      let pixels = bitmap.pixels;
      if (mirrors) {
        pixels = mirrorBitmap(pixels, bitmap.width, bitmap.height);
        x = width - x - bitmap.width;
      }
      const cropped = cropCel(pixels, bitmap.width, bitmap.height, x, y, width, height);
      if (!cropped) return;
      const key = layerKey(slot, partId);
      let layerIndex = layerIndexBySlotPart.get(key);
      if (layerIndex === undefined) {
        layerIndex = layers.length;
        layerIndexBySlotPart.set(key, layerIndex);
        layers.push({
          name: `${slot}.${partId}`,
          opacity: 255,
          blendMode: 0,
          visible: true,
          userData: {
            'pxs.anchor': layerAnchor(part),
            'pxs.socket': slotDef.socket,
            'pxs.part': partId,
            'pxs.slot': slot,
          },
        });
      }
      cels.push({
        layerIndex,
        x: cropped.x,
        y: cropped.y,
        width: cropped.width,
        height: cropped.height,
        pixels: cropped.pixels,
      });
    });
    return { durationMs: frameDef.durationMs, cels };
  });

  // Palette: every slot ramp shade, the ink entry, then adaptive explicit-rgba symbols.
  const paletteEntries: AsepritePaletteEntry[] = [];
  const shippedSlots = new Set<string>();
  for (const key of Object.keys(bundle.palette.slots)) shippedSlots.add(key);
  for (const slot of [...shippedSlots].sort()) {
    const ramp = rampForPart(bundle.palette, undefined, slot);
    for (let shade = 0; shade <= 5; shade += 1) {
      paletteEntries.push({ index: paletteEntries.length, rgba: shadeOf(ramp, shade), name: `${slot}.${shade}` });
    }
  }
  paletteEntries.push({ index: paletteEntries.length, rgba: inkOf(bundle.palette), name: '__outline.0' });

  const adaptive = new Map<string, AsepritePaletteEntry>();
  for (const partId of new Set(equipped.values())) {
    const part = bundle.parts[partId];
    const payload = part?.representations['pxs-2d'] as Pxs2DRepresentation | undefined;
    for (const symbol of Object.values(payload?.symbols ?? {})) {
      if (symbol.kind === 'ink' || symbol.rgba === undefined || symbol.slot === undefined) continue;
      const shade = symbol.shade ?? 2;
      const name = `${symbol.slot}.${shade}#${rgbaHex(symbol.rgba)}`;
      const key = `${name}|${symbol.rgba.join(',')}`;
      if (!adaptive.has(key)) adaptive.set(key, { index: -1, rgba: [...symbol.rgba] as RGBA, name });
    }
  }
  const adaptiveEntries = [...adaptive.entries()].sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  for (const [, entry] of adaptiveEntries) {
    entry.index = paletteEntries.length;
    paletteEntries.push(entry);
  }

  const events: ActionEvent[] = Array.isArray(action.events) ? structuredClone(action.events) : [];
  const tagUserData: Record<string, unknown> = { 'pxs.events': events };
  if (facing !== undefined) tagUserData['pxs.facing'] = facing;
  const tags: AsepriteTag[] = [
    {
      name: action.id ?? options.actionId,
      from: 0,
      to: frames.length - 1,
      direction: 0,
      repeat: action.loop === true ? 1 : 0,
      userData: tagUserData,
    },
  ];

  return encodeAseprite({ width, height, layers, frames, tags, palette: paletteEntries });
}

// ---------------------------------------------------------------------------
// Import mapping
// ---------------------------------------------------------------------------

interface LayerImportState {
  layer: AsepriteLayer;
  layerIndex: number;
  slot: string;
  socket: string;
  partId: string;
  part: PartAsset;
  payload: Pxs2DRepresentation;
  symbols: Record<string, Pxs2DSymbolDef>;
  symbolIndex: Map<string, string>;
  metaAnchor: [number, number];
  hadMetadata: boolean;
  baseGridSet: boolean;
  sawCel: boolean;
}

function parseAnchor(value: unknown, layerName: string): [number, number] | undefined {
  if (value === undefined) return undefined;
  if (
    !Array.isArray(value) ||
    value.length !== 2 ||
    !value.every((entry) => typeof entry === 'number' && Number.isFinite(entry))
  ) {
    return fail('ASEPRITE_MAPPING', `layer "${layerName}" has malformed pxs.anchor metadata`);
  }
  return [value[0], value[1]];
}

function normalizeSymbolKey(def: Pxs2DSymbolDef): string {
  const kind = def.kind === 'ink' ? 'ink' : 'color';
  const rgba = def.rgba ? def.rgba.join(',') : '';
  return `${kind}|${def.slot ?? ''}|${def.shade ?? ''}|${rgba}`;
}

interface PaletteNameInfo {
  kind: 'ink' | 'color';
  slot?: string;
  shade?: number;
  adaptive?: boolean;
}

function parsePaletteName(name: string | undefined): PaletteNameInfo | undefined {
  if (name === undefined) return undefined;
  if (name.startsWith('__outline')) return { kind: 'ink' };
  const match = /^(.*)\.(\d+?)(?:#([0-9a-fA-F]{6}))?$/.exec(name);
  if (!match) return undefined;
  const info: PaletteNameInfo = { kind: 'color', slot: match[1], shade: Number(match[2]) };
  if (match[3] !== undefined) info.adaptive = true;
  return info;
}

function allocateSymbol(symbols: Record<string, Pxs2DSymbolDef>, def: Pxs2DSymbolDef): string {
  for (const ch of SYMBOL_ALPHABET) {
    if (!Object.hasOwn(symbols, ch)) {
      symbols[ch] = def;
      return ch;
    }
  }
  return fail('ASEPRITE_MAPPING', 'no free symbol characters remain');
}

function buildSymbolIndex(symbols: Record<string, Pxs2DSymbolDef>): Map<string, string> {
  const index = new Map<string, string>();
  for (const [ch, def] of Object.entries(symbols)) {
    const key = normalizeSymbolKey(def);
    if (!index.has(key)) index.set(key, ch);
  }
  return index;
}

function bitmapToGrid(
  pixels: Uint8Array,
  width: number,
  height: number,
  layerSlot: string,
  palette: readonly AsepritePaletteEntry[],
  paletteByColor: ReadonlyMap<string, readonly AsepritePaletteEntry[]>,
  symbols: Record<string, Pxs2DSymbolDef>,
  symbolIndex: Map<string, string>,
  baseInk: RGBA,
): string[] {
  const symbolFor = (def: Pxs2DSymbolDef): string => {
    const key = normalizeSymbolKey(def);
    const existing = symbolIndex.get(key);
    if (existing !== undefined) return existing;
    const ch = allocateSymbol(symbols, def);
    symbolIndex.set(key, ch);
    return ch;
  };
  const findExistingInk = (rgba: RGBA): string | undefined => {
    for (const [ch, def] of Object.entries(symbols)) {
      if (def.kind !== 'ink') continue;
      const rendered = def.rgba ?? baseInk;
      if (sameRgba(rendered, rgba)) return ch;
    }
    return undefined;
  };
  const rows: string[] = [];
  for (let y = 0; y < height; y += 1) {
    let row = '';
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const rgba: RGBA = [pixels[offset], pixels[offset + 1], pixels[offset + 2], pixels[offset + 3]];
      if (rgba[3] === 0) {
        row += '.';
        continue;
      }
      const candidates = paletteByColor.get(rgba.join(',')) ?? [];
      let chosen: AsepritePaletteEntry | undefined;
      let chosenInfo: PaletteNameInfo | undefined;
      const rank = (entry: AsepritePaletteEntry): number => {
        const info = parsePaletteName(entry.name);
        if (!info) return 8;
        if (info.kind === 'ink') return 6;
        if (info.adaptive) return info.slot === layerSlot ? 0 : 1;
        return info.slot === layerSlot ? 2 : 3;
      };
      for (const entry of candidates) {
        const info = parsePaletteName(entry.name);
        if (!chosen || rank(entry) < rank(chosen)) {
          chosen = entry;
          chosenInfo = info;
        }
      }
      if (chosen && chosenInfo?.kind === 'ink') {
        const existing = findExistingInk(rgba);
        if (existing !== undefined) {
          row += existing;
          continue;
        }
        const def: Pxs2DSymbolDef = sameRgba(baseInk, rgba) ? { kind: 'ink' } : { kind: 'ink', rgba };
        row += symbolFor(def);
        continue;
      }
      if (chosen && chosenInfo?.kind === 'color' && chosenInfo.slot !== undefined && chosenInfo.shade !== undefined) {
        const def: Pxs2DSymbolDef = chosenInfo.adaptive
          ? { kind: 'color', slot: chosenInfo.slot, shade: chosenInfo.shade, rgba }
          : { kind: 'color', slot: chosenInfo.slot, shade: chosenInfo.shade };
        row += symbolFor(def);
        continue;
      }
      row += symbolFor({ kind: 'color', slot: layerSlot, shade: 2, rgba });
    }
    rows.push(row);
  }
  return rows;
}

function buildPaletteSlots(palette: readonly AsepritePaletteEntry[]): Record<string, MaterialSlotDef> {
  const slots: Record<string, MaterialSlotDef> = {};
  for (const entry of [...palette].sort((left, right) => left.index - right.index)) {
    const info = parsePaletteName(entry.name);
    if (!info || info.kind !== 'color' || info.adaptive || info.slot === undefined) continue;
    if (info.shade !== 2) continue;
    if (slots[info.slot]) continue;
    slots[info.slot] = { baseColor: [...entry.rgba] as RGBA };
  }
  return slots;
}

export function importAsepriteParts(
  doc: AsepriteDocument,
  options: { base: CharacterBundle; mode: 'append' | 'replace' },
): AsepriteImport {
  const base = options.base;
  const mode = options.mode;
  if (mode !== 'append' && mode !== 'replace') fail('ASEPRITE_MAPPING', `unknown import mode "${String(mode)}"`);
  const warnings: string[] = [];
  const palette = Array.isArray(doc.palette) ? doc.palette : [];
  const baseInk = inkOf(base.palette);
  const paletteByColor = new Map<string, AsepritePaletteEntry[]>();
  for (const entry of palette) {
    const key = entry.rgba.join(',');
    const list = paletteByColor.get(key);
    if (list) list.push(entry);
    else paletteByColor.set(key, [entry]);
  }
  const baseRig2d = base.rig.extensions?.['pxs.rig2d'] as PxsRig2DExtension | undefined;
  const projection = baseRig2d?.defaultProjection;
  const motionScale = base.rig.motionScale ?? 1;

  const states: LayerImportState[] = doc.layers.map((layer, layerIndex) => {
    let hadMetadata = false;
    let metaObject: Record<string, unknown> | undefined;
    if (layer.userData === undefined) {
      warnings.push(`ASEPRITE_NO_METADATA:${layer.name}`);
    } else if (typeof layer.userData === 'object' && layer.userData !== null && !Array.isArray(layer.userData)) {
      hadMetadata = true;
      metaObject = layer.userData as Record<string, unknown>;
    } else {
      fail('ASEPRITE_MAPPING', `layer "${layer.name}" user data must be a JSON object`);
    }
    const parsedAnchor = metaObject ? parseAnchor(metaObject['pxs.anchor'], layer.name) : undefined;
    const metaAnchor: [number, number] = parsedAnchor ?? [0, 0];
    const socketMeta = metaObject?.['pxs.socket'];
    if (socketMeta !== undefined && typeof socketMeta !== 'string') {
      fail('ASEPRITE_MAPPING', `layer "${layer.name}" has malformed pxs.socket metadata`);
    }
    const partMeta = metaObject?.['pxs.part'];
    if (partMeta !== undefined && typeof partMeta !== 'string') {
      fail('ASEPRITE_MAPPING', `layer "${layer.name}" has malformed pxs.part metadata`);
    }
    const slotMeta = metaObject?.['pxs.slot'];
    if (slotMeta !== undefined && typeof slotMeta !== 'string') {
      fail('ASEPRITE_MAPPING', `layer "${layer.name}" has malformed pxs.slot metadata`);
    }
    const slot = (slotMeta as string | undefined) ?? layer.name;
    const socket = (socketMeta as string | undefined) ?? base.rig.slots[slot]?.socket ?? slot;
    const equippedId = Object.entries(base.equipment).find(([entrySlot]) => entrySlot === slot)?.[1];
    const partId = (partMeta as string | undefined) ?? equippedId ?? slot;
    const existingPart = Object.hasOwn(base.parts, partId) ? base.parts[partId] : undefined;
    const part: PartAsset = existingPart
      ? structuredClone(existingPart)
      : { id: partId, name: layer.name, slot, representations: {} };
    if (!part.representations || typeof part.representations !== 'object') part.representations = {};
    let payload = part.representations['pxs-2d'] as Pxs2DRepresentation | undefined;
    if (!payload || typeof payload !== 'object') {
      payload = {};
      part.representations['pxs-2d'] = payload;
    }
    const symbols: Record<string, Pxs2DSymbolDef> = payload.symbols ? { ...payload.symbols } : {};
    return {
      symbols,
      symbolIndex: buildSymbolIndex(symbols),
      layer,
      layerIndex,
      slot,
      socket,
      partId,
      part,
      payload,
      metaAnchor,
      hadMetadata,
      baseGridSet: false,
      sawCel: false,
    };
  });

  const stateByLayer = new Map(states.map((state) => [state.layerIndex, state]));
  const clips: ClipSpec[] = [];
  const actions: Partial<ActionSpec>[] = [];

  const processFrame = (
    frameIndex: number,
    actionId: string | undefined,
    frameOffset: number,
    facing: DirectionId | undefined,
    baseFrame: ClipKeyframe | undefined,
    mirrors: boolean,
  ): void => {
    const frame = doc.frames[frameIndex];
    if (!frame) return;
    for (const cel of frame.cels ?? []) {
      const state = stateByLayer.get(cel.layerIndex);
      if (!state) continue;
      state.sawCel = true;
      const transform = baseFrame?.sockets?.[state.socket];
      const pose = transform?.pose ?? 'default';
      let variantKey: string | undefined;
      if (actionId !== undefined && pose !== 'default') {
        if (mirrors && facing !== undefined) variantKey = `${actionId}.${frameOffset}@${facing}`;
        else variantKey = pose;
      }
      let celX = cel.x;
      let pixels = cel.pixels;
      if (mirrors) {
        celX = doc.width - cel.x - cel.width;
        pixels = mirrorBitmap(cel.pixels, cel.width, cel.height);
      }
      const grid = bitmapToGrid(
        pixels,
        cel.width,
        cel.height,
        state.slot,
        palette,
        paletteByColor,
        state.symbols,
        state.symbolIndex,
        baseInk,
      );
      let anchor: [number, number] = state.metaAnchor;
      if (state.hadMetadata && projection) {
        const pivot = socketPosition(base.rig, state.socket);
        const projected = projectPoint(projection, pivot, transform?.translate, motionScale);
        anchor = [projected.px - celX, projected.py - cel.y];
      } else if (!state.hadMetadata) {
        anchor = [0, 0];
      }
      if (variantKey !== undefined) {
        state.payload.variants = state.payload.variants ?? {};
        const existingVariant = state.payload.variants[variantKey];
        if (mode === 'replace' || !existingVariant) {
          state.payload.variants[variantKey] = { anchor, grid };
        }
      } else {
        if (mode === 'replace' || (state.payload.grid === undefined && state.payload.anchor === undefined)) {
          state.payload.grid = grid;
          state.payload.anchor = anchor;
          state.baseGridSet = true;
        }
      }
    }
  };

  const tags = Array.isArray(doc.tags) ? doc.tags : [];
  if (tags.length === 0) {
    const firstFrame = doc.frames[0];
    if (firstFrame) processFrame(0, undefined, 0, undefined, undefined, false);
  }
  for (const tag of tags) {
    const actionId = tag.name;
    const baseAction = Object.hasOwn(base.actions, actionId) ? base.actions[actionId] : undefined;
    const facingValue = (tag.userData && typeof tag.userData === 'object' && !Array.isArray(tag.userData)
      ? (tag.userData as Record<string, unknown>)['pxs.facing']
      : undefined) as DirectionId | undefined;
    if (facingValue !== undefined && typeof facingValue !== 'string') {
      fail('ASEPRITE_MAPPING', `tag "${tag.name}" has malformed pxs.facing metadata`);
    }
    const clipId = baseAction ? resolveClipId(base, baseAction, facingValue) : actionId;
    const baseClip = Object.hasOwn(base.clips, clipId) ? base.clips[clipId] : undefined;
    const baseFrames =
      facingValue !== undefined && baseClip?.facingClips?.[facingValue]
        ? baseClip.facingClips[facingValue]
        : baseClip?.frames;
    const mirrors = facingValue !== undefined && baseRig2d?.facingMirrors?.[facingValue] === true;
    const from = Math.min(tag.from, doc.frames.length - 1);
    const to = Math.min(tag.to, doc.frames.length - 1);
    const count = Math.max(0, to - from + 1);
    const frames: ClipKeyframe[] = [];
    for (let k = 0; k < count; k += 1) {
      const frame = doc.frames[from + k];
      const baseFrame = baseFrames?.[k];
      const sockets = baseFrame ? structuredClone(baseFrame.sockets) : {};
      frames.push({ durationMs: frame?.durationMs ?? 0, sockets });
    }
    const clip: ClipSpec = baseClip
      ? structuredClone(baseClip)
      : { id: clipId, loop: (tag.repeat ?? 1) !== 0, frames };
    clip.id = clipId;
    if (baseClip && facingValue !== undefined && baseClip.facingClips?.[facingValue] !== undefined) {
      clip.facingClips = clip.facingClips ?? {};
      clip.facingClips[facingValue] = frames;
    } else {
      clip.frames = frames;
    }
    clips.push(clip);

    const eventsValue = tag.userData && typeof tag.userData === 'object' && !Array.isArray(tag.userData)
      ? (tag.userData as Record<string, unknown>)['pxs.events']
      : undefined;
    if (eventsValue !== undefined && !Array.isArray(eventsValue)) {
      fail('ASEPRITE_MAPPING', `tag "${tag.name}" has malformed pxs.events metadata`);
    }
    const partial: Partial<ActionSpec> = { id: actionId };
    if (Array.isArray(eventsValue) && eventsValue.length > 0) partial.events = structuredClone(eventsValue) as ActionEvent[];
    actions.push(partial);

    for (let k = 0; k < count; k += 1) {
      processFrame(from + k, actionId, k, facingValue, baseFrames?.[k], mirrors);
    }
  }

  const parts: PartAsset[] = [];
  for (const state of states) {
    if (state.sawCel || state.payload.grid === undefined) {
      if (state.payload.anchor === undefined && !state.sawCel) state.payload.anchor = state.metaAnchor;
    }
    state.payload.symbols = state.symbols;
    if (!state.payload.anchor) state.payload.anchor = state.metaAnchor;
    parts.push(state.part);
  }

  return {
    parts,
    clips,
    actions,
    paletteSlots: buildPaletteSlots(palette),
    warnings,
  };
}
