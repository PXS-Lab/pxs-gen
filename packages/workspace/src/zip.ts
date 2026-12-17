import { WorkspaceError } from './transaction.ts';

const MAX_ZIP_COMPRESSED = 16 * 1024 * 1024;
const MAX_ZIP_EXPANDED = 64 * 1024 * 1024;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = (value & 1) !== 0 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) {
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ bytes[index]!) & 0xff]!;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// DOS date 0x0021 (1980-01-01) and time 0x0000 keep archives byte-deterministic.
const DOS_TIME = 0x0000;
const DOS_DATE = 0x0021;
const VERSION = 20;

export function encodeZip(entries: readonly { name: string; data: Uint8Array }[]): Uint8Array {
  let expandedBytes = 0;
  let compressedBytes = 22; // EOCD
  for (const entry of entries) {
    const nameLength = Buffer.byteLength(entry.name, 'ascii');
    expandedBytes += entry.data.byteLength;
    compressedBytes += 30 + nameLength + entry.data.byteLength + 46 + nameLength;
  }
  if (compressedBytes > MAX_ZIP_COMPRESSED || expandedBytes > MAX_ZIP_EXPANDED) {
    throw new WorkspaceError('ZIP_TOO_LARGE', 'ZIP archive exceeds the Viewer size limits', {
      compressedBytes,
      expandedBytes,
      maxCompressedBytes: MAX_ZIP_COMPRESSED,
      maxExpandedBytes: MAX_ZIP_EXPANDED,
    });
  }
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let localOffset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'ascii');
    const data = Buffer.from(entry.data.buffer, entry.data.byteOffset, entry.data.byteLength);
    const checksum = crc32(data);
    const size = data.byteLength;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(VERSION, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(size, 18);
    local.writeUInt32LE(size, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(VERSION, 4);
    central.writeUInt16LE(VERSION, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(size, 20);
    central.writeUInt32LE(size, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(localOffset, 42);
    centrals.push(central, name);

    localOffset += local.length + name.length + size;
  }

  const centralBytes = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBytes.length, 12);
  eocd.writeUInt32LE(localOffset, 16);
  eocd.writeUInt16LE(0, 20);
  return Uint8Array.from(Buffer.concat([...locals, centralBytes, eocd]));
}
