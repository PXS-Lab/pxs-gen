/**
 * MIT-native synthetic `.aseprite` fixture builder for tests.
 *
 * Produces original bytes only; no third-party assets or code are copied.
 */
import { deflateSync } from 'node:zlib';

export type Bytes = Uint8Array;
export type Rgba4 = readonly [number, number, number, number];

export const CHUNK_PALETTE = 0x2019;
export const CHUNK_LAYER = 0x2004;
export const CHUNK_CEL = 0x2005;
export const CHUNK_TAGS = 0x2018;
export const CHUNK_USER_DATA = 0x2038;

export function concatBytes(parts: readonly Bytes[]): Bytes {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function u8(value: number): Bytes {
  return Uint8Array.of(value & 0xff);
}

export function u16(value: number): Bytes {
  return Uint8Array.of(value & 0xff, (value >>> 8) & 0xff);
}

export function u32(value: number): Bytes {
  return Uint8Array.of(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff);
}

export function i16(value: number): Bytes {
  return u16(value < 0 ? value + 0x10000 : value);
}

export function zeros(count: number): Bytes {
  return new Uint8Array(count);
}

export function aseString(value: string): Bytes {
  const body = new TextEncoder().encode(value);
  return concatBytes([u16(body.length), body]);
}

export function rawStringBytes(body: Bytes): Bytes {
  return concatBytes([u16(body.length), body]);
}

export function chunk(type: number, data: Bytes, declaredSize?: number): Bytes {
  return concatBytes([u32(declaredSize ?? 6 + data.length), u16(type), data]);
}

export function solidPixels(width: number, height: number, rgba: Rgba4): Bytes {
  const pixels = new Uint8Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) pixels.set(rgba, index * 4);
  return pixels;
}

export interface FixturePaletteEntry {
  rgba: Rgba4;
  name?: string;
  flags?: number;
}

export interface PaletteChunkOptions {
  firstIndex?: number;
  lastIndex?: number;
  numColors?: number;
  name?: string;
}

export function paletteChunk(entries: readonly FixturePaletteEntry[], options: PaletteChunkOptions = {}): Bytes {
  const first = options.firstIndex ?? 0;
  const last = options.lastIndex ?? first + entries.length - 1;
  const data: Bytes[] = [u32(options.numColors ?? entries.length), u32(first), u32(last), zeros(8)];
  for (const entry of entries) {
    const flags = entry.flags ?? (entry.name !== undefined ? 1 : 0);
    const bytes: number[] = [flags & 0xff, (flags >>> 8) & 0xff, entry.rgba[0], entry.rgba[1], entry.rgba[2], entry.rgba[3]];
    data.push(Uint8Array.from(bytes));
    if ((flags & 1) !== 0) data.push(aseString(entry.name ?? ''));
    if ((flags & 2) !== 0) data.push(u8(255));
  }
  return chunk(CHUNK_PALETTE, concatBytes(data));
}

export interface FixtureLayer {
  name: string;
  flags?: number;
  type?: number;
  childLevel?: number;
  defaultWidth?: number;
  defaultHeight?: number;
  blendMode?: number;
  opacity?: number;
  userData?: unknown;
  userDataRaw?: string;
  userDataBytes?: Bytes;
}

export function layerChunk(layer: FixtureLayer): Bytes {
  const data = concatBytes([
    u16(layer.flags ?? 3),
    u16(layer.type ?? 0),
    u16(layer.childLevel ?? 0),
    u16(layer.defaultWidth ?? 0),
    u16(layer.defaultHeight ?? 0),
    u16(layer.blendMode ?? 0),
    u8(layer.opacity ?? 255),
    zeros(3),
    aseString(layer.name),
  ]);
  return chunk(CHUNK_LAYER, data);
}

export interface UserDataChunkOptions {
  flags?: number;
  rawText?: string;
  textBytes?: Bytes;
  color?: Rgba4;
}

export function userDataChunk(value: unknown, options: UserDataChunkOptions = {}): Bytes {
  const flags = options.flags ?? 1;
  const parts: Bytes[] = [u32(flags)];
  if (options.textBytes !== undefined) parts.push(rawStringBytes(options.textBytes));
  else if (options.rawText !== undefined) parts.push(aseString(options.rawText));
  else parts.push(aseString(JSON.stringify(value ?? {})));
  if ((flags & 2) !== 0) {
    const color = options.color ?? [0, 0, 0, 0];
    parts.push(Uint8Array.from(color));
  }
  return chunk(CHUNK_USER_DATA, concatBytes(parts));
}

export interface FixtureTag {
  name: string;
  from: number;
  to: number;
  direction?: number;
  repeat?: number;
  color?: readonly [number, number, number];
  userData?: unknown;
  userDataRaw?: string;
  userDataBytes?: Bytes;
}

export function tagsChunk(tags: readonly FixtureTag[]): Bytes {
  const parts: Bytes[] = [u16(tags.length), zeros(8)];
  for (const tag of tags) {
    const color = tag.color ?? [0, 0, 0];
    parts.push(
      concatBytes([
        u16(tag.from),
        u16(tag.to),
        u8(tag.direction ?? 0),
        u16(tag.repeat ?? 1),
        zeros(6),
        Uint8Array.from(color),
        u8(0),
        aseString(tag.name),
      ]),
    );
  }
  return chunk(CHUNK_TAGS, concatBytes(parts));
}

export interface FixtureRawCel {
  layerIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  pixels: Bytes;
  opacity?: number;
  zIndex?: number;
}

function celHeader(layerIndex: number, x: number, y: number, opacity: number, type: number, zIndex: number): Bytes {
  return concatBytes([
    u16(layerIndex),
    i16(x),
    i16(y),
    u8(opacity),
    u16(type),
    i16(zIndex),
    zeros(5),
  ]);
}

export function rawCelChunk(cel: FixtureRawCel): Bytes {
  const data = concatBytes([
    celHeader(cel.layerIndex, cel.x, cel.y, cel.opacity ?? 255, 0, cel.zIndex ?? 0),
    u16(cel.width),
    u16(cel.height),
    cel.pixels,
  ]);
  return chunk(CHUNK_CEL, data);
}

export interface FixtureLinkedCel {
  layerIndex: number;
  x: number;
  y: number;
  linkedFrame: number;
  opacity?: number;
  zIndex?: number;
}

export function linkedCelChunk(cel: FixtureLinkedCel): Bytes {
  const data = concatBytes([
    celHeader(cel.layerIndex, cel.x, cel.y, cel.opacity ?? 255, 1, cel.zIndex ?? 0),
    u16(cel.linkedFrame),
  ]);
  return chunk(CHUNK_CEL, data);
}

export interface FixtureZlibCel extends FixtureRawCel {
  compressed?: Bytes;
}

export function zlibCelChunk(cel: FixtureZlibCel): Bytes {
  const compressed = cel.compressed ?? deflateSync(cel.pixels);
  const data = concatBytes([
    celHeader(cel.layerIndex, cel.x, cel.y, cel.opacity ?? 255, 2, cel.zIndex ?? 0),
    u16(cel.width),
    u16(cel.height),
    compressed,
  ]);
  return chunk(CHUNK_CEL, data);
}

export function tilemapCelChunk(cel: { layerIndex: number; x: number; y: number }): Bytes {
  const data = concatBytes([
    celHeader(cel.layerIndex, cel.x, cel.y, 255, 3, 0),
    u16(4),
    u16(4),
    zeros(4),
  ]);
  return chunk(CHUNK_CEL, data);
}

export interface FixtureFrame {
  durationMs?: number;
  cels?: readonly Bytes[];
  extraChunks?: readonly Bytes[];
  frameOptions?: {
    magic?: number;
    bytesOnFrame?: number;
    oldChunks?: number;
    newChunks?: number;
  };
}

export interface FrameOptions {
  magic?: number;
  bytesOnFrame?: number;
  oldChunks?: number;
  newChunks?: number;
}

export function frameBytes(chunks: readonly Bytes[], durationMs = 100, options: FrameOptions = {}): Bytes {
  const body = concatBytes(chunks);
  const size = options.bytesOnFrame ?? 16 + body.length;
  const header = concatBytes([
    u32(size),
    u16(options.magic ?? 0xf1fa),
    u16(options.oldChunks ?? chunks.length),
    u16(Math.max(0, Math.min(0xffff, durationMs))),
    zeros(2),
    u32(options.newChunks ?? chunks.length),
  ]);
  return concatBytes([header, body]);
}

export interface FixtureHeader {
  fileSize?: number;
  magic?: number;
  frames?: number;
  width?: number;
  height?: number;
  depth?: number;
  flags?: number;
  speed?: number;
  transparentIndex?: number;
  numberOfColors?: number;
  pixelWidth?: number;
  pixelHeight?: number;
}

export function headerBytes(options: FixtureHeader = {}): Bytes {
  return concatBytes([
    u32(options.fileSize ?? 0),
    u16(options.magic ?? 0xa5e0),
    u16(options.frames ?? 0),
    u16(options.width ?? 4),
    u16(options.height ?? 4),
    u16(options.depth ?? 32),
    u32(options.flags ?? 0),
    u16(options.speed ?? 100),
    u32(0),
    u32(0),
    u8(options.transparentIndex ?? 0),
    zeros(3),
    u16(options.numberOfColors ?? 0),
    u8(options.pixelWidth ?? 1),
    u8(options.pixelHeight ?? 1),
    zeros(92),
  ]);
}

export interface FixtureDocumentSpec {
  width?: number;
  height?: number;
  depth?: number;
  flags?: number;
  magic?: number;
  header?: FixtureHeader;
  layers?: readonly FixtureLayer[];
  palette?: readonly FixturePaletteEntry[];
  paletteOptions?: PaletteChunkOptions;
  includePalette?: boolean;
  frames?: readonly FixtureFrame[];
  frameOptions?: readonly (FrameOptions | undefined)[];
  tags?: readonly FixtureTag[];
  frame0ExtraChunks?: readonly Bytes[];
}

export function buildAseprite(spec: FixtureDocumentSpec = {}): Bytes {
  const width = spec.width ?? 4;
  const height = spec.height ?? 4;
  const layers = spec.layers ?? [{ name: 'body' }];
  const framesSpec = spec.frames ?? [{ durationMs: 100, cels: [] }];

  const frame0Chunks: Bytes[] = [];
  if (spec.includePalette !== false) {
    frame0Chunks.push(paletteChunk(spec.palette ?? [{ rgba: [0, 0, 0, 0] }], spec.paletteOptions));
  }
  for (const layer of layers) {
    frame0Chunks.push(layerChunk(layer));
    if (layer.userDataBytes !== undefined) {
      frame0Chunks.push(userDataChunk(undefined, { textBytes: layer.userDataBytes }));
    } else if (layer.userDataRaw !== undefined) {
      frame0Chunks.push(userDataChunk(undefined, { rawText: layer.userDataRaw }));
    } else if (layer.userData !== undefined) {
      frame0Chunks.push(userDataChunk(layer.userData));
    }
  }
  frame0Chunks.push(...(framesSpec[0]?.cels ?? []));
  frame0Chunks.push(...(spec.frame0ExtraChunks ?? []));
  if (spec.tags !== undefined && spec.tags.length > 0) {
    frame0Chunks.push(tagsChunk(spec.tags));
    for (const tag of spec.tags) {
      if (tag.userDataBytes !== undefined) {
        frame0Chunks.push(userDataChunk(undefined, { textBytes: tag.userDataBytes }));
      } else if (tag.userDataRaw !== undefined) {
        frame0Chunks.push(userDataChunk(undefined, { rawText: tag.userDataRaw }));
      } else if (tag.userData !== undefined) {
        frame0Chunks.push(userDataChunk(tag.userData));
      }
    }
  }
  frame0Chunks.push(...(framesSpec[0]?.extraChunks ?? []));

  const frameBytesList: Bytes[] = framesSpec.map((frame, index) => {
    const chunks = index === 0 ? frame0Chunks : [...(frame.cels ?? []), ...(frame.extraChunks ?? [])];
    const options = spec.frameOptions?.[index] ?? frame.frameOptions;
    return frameBytes(chunks, frame.durationMs ?? 100, options);
  });
  const framesLength = frameBytesList.reduce((sum, frame) => sum + frame.length, 0);
  const header = headerBytes({
    ...spec.header,
    frames: spec.header?.frames ?? framesSpec.length,
    width: spec.header?.width ?? width,
    height: spec.header?.height ?? height,
    depth: spec.header?.depth ?? spec.depth ?? 32,
    flags: spec.header?.flags ?? spec.flags ?? 0,
    magic: spec.header?.magic ?? spec.magic ?? 0xa5e0,
    fileSize: spec.header?.fileSize ?? 128 + framesLength,
    numberOfColors: spec.header?.numberOfColors ?? (spec.palette?.length ?? 1),
  });
  return concatBytes([header, ...frameBytesList]);
}
