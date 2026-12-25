import { deflateSync, inflateSync } from 'node:zlib';

import { WorkspaceError } from './errors.ts';

type RGBA = readonly [number, number, number, number];

const SIGNATURE = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);

export interface DecodedPng {
  width: number;
  height: number;
  rgba: Uint8Array;
}

export interface DecodePngOptions {
  maxDimension?: number;
}

function invalid(reason: string, details?: unknown): never {
  throw new WorkspaceError('PNG_INVALID', `invalid PNG: ${reason}`, details ?? { reason });
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const name = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

function paeth(left: number, above: number, upperLeft: number): number {
  const estimate = left + above - upperLeft;
  const leftDistance = Math.abs(estimate - left);
  const aboveDistance = Math.abs(estimate - above);
  const cornerDistance = Math.abs(estimate - upperLeft);
  if (leftDistance <= aboveDistance && leftDistance <= cornerDistance) return left;
  return aboveDistance <= cornerDistance ? above : upperLeft;
}

export function encodePng(width: number, height: number, rgba: Uint8Array | Uint8ClampedArray): Uint8Array {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || !Number.isSafeInteger(width * height * 4)) {
    invalid('width and height must be positive safe integers');
  }
  if (rgba.length !== width * height * 4) invalid('RGBA byte length does not match dimensions');
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Uint8Array.from(Buffer.concat([
    SIGNATURE,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', new Uint8Array()),
  ]));
}

export function decodePng(bytes: Uint8Array, options: DecodePngOptions = {}): DecodedPng {
  const maxDimension = options.maxDimension ?? 256;
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(SIGNATURE)) invalid('bad signature');
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = -1;
  let interlace = -1;
  let sawHeader = false;
  let sawEnd = false;
  const idat: Buffer[] = [];

  while (offset < buffer.length) {
    if (buffer.length - offset < 12) invalid('truncated chunk');
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const end = offset + 12 + length;
    if (end > buffer.length) invalid('truncated chunk data');
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    const expectedCrc = buffer.readUInt32BE(offset + 8 + length);
    if (crc32(buffer.subarray(offset + 4, offset + 8 + length)) !== expectedCrc) invalid(`bad ${type} CRC`);
    if (type === 'IHDR') {
      if (sawHeader || length !== 13) invalid('invalid IHDR');
      sawHeader = true;
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8) invalid('unsupported bit depth');
      colorType = data[9];
      if (colorType !== 6 && colorType !== 2) invalid('unsupported color type');
      if (data[10] !== 0 || data[11] !== 0) invalid('unsupported compression or filter method');
      interlace = data[12];
      if (interlace !== 0) invalid('interlaced PNG is unsupported');
      if (width < 1 || height < 1 || width > maxDimension || height > maxDimension) {
        invalid(`dimensions exceed ${maxDimension}`);
      }
    } else if (type === 'IDAT') {
      idat.push(Buffer.from(data));
    } else if (type === 'IEND') {
      if (length !== 0) invalid('invalid IEND');
      sawEnd = true;
      offset = end;
      break;
    }
    offset = end;
  }
  if (!sawHeader || !sawEnd || idat.length === 0) invalid('missing IHDR, IDAT or IEND');
  if (offset !== buffer.length) invalid('trailing bytes after IEND');

  let raw: Buffer;
  try {
    raw = inflateSync(Buffer.concat(idat));
  } catch (error) {
    invalid('invalid compressed image data', { reason: 'inflate', cause: error });
  }
  const channels = colorType === 6 ? 4 : 3;
  const stride = width * channels;
  if (raw.length !== (stride + 1) * height) invalid('unexpected scanline length');
  const rgba = new Uint8Array(width * height * 4);
  let previous = Buffer.alloc(stride);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    if (filter > 5) invalid('unsupported scanline filter');
    const row = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let x = 0; x < stride; x += 1) {
      const left = x >= channels ? row[x - channels] : 0;
      const above = previous[x];
      const upperLeft = x >= channels ? previous[x - channels] : 0;
      let predictor = 0;
      if (filter === 1) predictor = left;
      else if (filter === 2) predictor = above;
      else if (filter === 3) predictor = Math.floor((left + above) / 2);
      else if (filter === 4) predictor = paeth(left, above, upperLeft);
      row[x] = (row[x] + predictor) & 255;
    }
    for (let x = 0; x < width; x += 1) {
      const source = x * channels;
      const target = (y * width + x) * 4;
      rgba[target] = row[source];
      rgba[target + 1] = row[source + 1];
      rgba[target + 2] = row[source + 2];
      rgba[target + 3] = channels === 4 ? row[source + 3] : 255;
    }
    previous = row;
  }
  return { width, height, rgba };
}

export function decodeGridFromPng(
  bytes: Uint8Array,
  options: { symbols: Record<string, RGBA> },
): { width: number; height: number; grid: string[] } {
  const { width, height, rgba } = decodePng(bytes);
  const byColor = new Map<string, string>();
  for (const [symbol, color] of Object.entries(options.symbols)) byColor.set(color.join(','), symbol);
  const grid: string[] = [];
  for (let y = 0; y < height; y += 1) {
    let row = '';
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const color: RGBA = [rgba[offset], rgba[offset + 1], rgba[offset + 2], rgba[offset + 3]];
      if (color[3] === 0) {
        row += '.';
        continue;
      }
      const symbol = byColor.get(color.join(','));
      if (symbol === undefined) invalid('unmapped color', { x, y, rgba: color });
      row += symbol;
    }
    grid.push(row);
  }
  return { width, height, grid };
}
