import {
  ACTION_LIB_VERSION,
  PRESET_ACTION_IDS,
  V2ValidationError,
  validateActionExtension,
  validateV2Bundle,
} from '@pxs-gen/protocol';

const MAX_ZIP_COMPRESSED = 16 * 1024 * 1024;
const MAX_ZIP_EXPANDED = 64 * 1024 * 1024;
const MAX_EXTENSIONS = 8;
const BUNDLE_SCHEMA = 'pxs-gen/2.0';
const EXTENSION_SCHEMA = 'pxs-action-ext/2.0';
const ROOT_ENTRY_NAMES = new Set(['character.json', 'bundle.json']);
const NUMBER_RE = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;

let crcTable = null;

function computeCrc32(bytes) {
  if (crcTable === null) {
    crcTable = new Uint32Array(256);
    for (let value = 0; value < 256; value += 1) {
      let current = value;
      for (let bit = 0; bit < 8; bit += 1) {
        current = (current & 1) !== 0 ? (0xedb88320 ^ (current >>> 1)) : (current >>> 1);
      }
      crcTable[value] = current >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.byteLength; index += 1) {
    crc = crcTable[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function fail(code, path, message) {
  throw new V2ValidationError([{ code, severity: 'error', path, message }], message);
}

function escapePointerSegment(segment) {
  return segment.replace(/~/g, '~0').replace(/\//g, '~1');
}

function textMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Walks JSON tokens iteratively and reports the first repeated object key.
 * Syntax that is not valid JSON is left for JSON.parse to report.
 */
function findDuplicateJsonKey(text) {
  const length = text.length;
  let pos = 0;

  const syntaxError = () => new SyntaxError('invalid JSON');
  const skipWhitespace = () => {
    while (pos < length) {
      const code = text.charCodeAt(pos);
      if (code === 0x20 || code === 0x09 || code === 0x0a || code === 0x0d) pos += 1;
      else break;
    }
  };
  const readString = (collect) => {
    if (text[pos] !== '"') throw syntaxError();
    pos += 1;
    let out = '';
    while (pos < length) {
      const code = text.charCodeAt(pos);
      const ch = text[pos++];
      if (ch === '"') return out;
      if (ch === '\\') {
        if (pos >= length) throw syntaxError();
        const esc = text[pos++];
        if (esc === '"' || esc === '\\' || esc === '/') {
          if (collect) out += esc;
        } else if (esc === 'b') {
          if (collect) out += '\b';
        } else if (esc === 'f') {
          if (collect) out += '\f';
        } else if (esc === 'n') {
          if (collect) out += '\n';
        } else if (esc === 'r') {
          if (collect) out += '\r';
        } else if (esc === 't') {
          if (collect) out += '\t';
        } else if (esc === 'u') {
          const hex = text.slice(pos, pos + 4);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) throw syntaxError();
          if (collect) out += String.fromCharCode(Number.parseInt(hex, 16));
          pos += 4;
        } else {
          throw syntaxError();
        }
      } else {
        if (code < 0x20) throw syntaxError();
        if (collect) out += ch;
      }
    }
    throw syntaxError();
  };
  const expectLiteral = (literal) => {
    if (!text.startsWith(literal, pos)) throw syntaxError();
    pos += literal.length;
  };
  const readNumber = () => {
    NUMBER_RE.lastIndex = pos;
    const match = NUMBER_RE.exec(text);
    if (!match || match.index !== pos) throw syntaxError();
    pos += match[0].length;
  };

  const stack = [];
  let expectingValue = true;
  let valuePointer = '';

  const readValue = () => {
    skipWhitespace();
    if (pos >= length) throw syntaxError();
    const ch = text[pos];
    if (ch === '{') {
      pos += 1;
      stack.push({ kind: 'object', pointer: valuePointer, keys: new Set(), state: 'key', key: '' });
      return;
    }
    if (ch === '[') {
      pos += 1;
      stack.push({ kind: 'array', pointer: valuePointer, index: 0, state: 'valueOrEnd' });
      return;
    }
    if (ch === '"') {
      readString(false);
      return;
    }
    if (ch === '-' || (ch >= '0' && ch <= '9')) {
      readNumber();
      return;
    }
    if (ch === 't') {
      expectLiteral('true');
      return;
    }
    if (ch === 'f') {
      expectLiteral('false');
      return;
    }
    if (ch === 'n') {
      expectLiteral('null');
      return;
    }
    throw syntaxError();
  };

  try {
    while (true) {
      if (expectingValue) {
        readValue();
        expectingValue = false;
      }
      if (stack.length === 0) {
        skipWhitespace();
        return null;
      }
      const frame = stack[stack.length - 1];
      if (frame.kind === 'object') {
        if (frame.state === 'key') {
          skipWhitespace();
          if (pos >= length) throw syntaxError();
          if (text[pos] === '}') {
            pos += 1;
            stack.pop();
            continue;
          }
          frame.key = readString(true);
          frame.state = 'colon';
          continue;
        }
        if (frame.state === 'colon') {
          skipWhitespace();
          if (text[pos] !== ':') throw syntaxError();
          pos += 1;
          if (frame.keys.has(frame.key)) {
            return {
              key: frame.key,
              path: `${frame.pointer}/${escapePointerSegment(frame.key)}`,
            };
          }
          frame.keys.add(frame.key);
          frame.state = 'comma';
          valuePointer = `${frame.pointer}/${escapePointerSegment(frame.key)}`;
          expectingValue = true;
          continue;
        }
        if (frame.state === 'comma') {
          skipWhitespace();
          if (pos >= length) throw syntaxError();
          if (text[pos] === ',') {
            pos += 1;
            frame.state = 'key';
            continue;
          }
          if (text[pos] === '}') {
            pos += 1;
            stack.pop();
            continue;
          }
          throw syntaxError();
        }
      } else if (frame.state === 'valueOrEnd') {
        skipWhitespace();
        if (pos >= length) throw syntaxError();
        if (text[pos] === ']') {
          pos += 1;
          stack.pop();
          continue;
        }
        valuePointer = `${frame.pointer}/${frame.index}`;
        frame.index += 1;
        frame.state = 'comma';
        expectingValue = true;
      } else if (frame.state === 'comma') {
        skipWhitespace();
        if (pos >= length) throw syntaxError();
        if (text[pos] === ',') {
          pos += 1;
          frame.state = 'value';
          continue;
        }
        if (text[pos] === ']') {
          pos += 1;
          stack.pop();
          continue;
        }
        throw syntaxError();
      } else if (frame.state === 'value') {
        valuePointer = `${frame.pointer}/${frame.index}`;
        frame.index += 1;
        frame.state = 'comma';
        expectingValue = true;
      }
    }
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

function parseJsonBytes(bytes, label) {
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (error) {
    fail('V2_RASTER_INVALID', '/', `Invalid UTF-8 in "${label}": ${textMessage(error)}`);
  }
  const duplicate = findDuplicateJsonKey(text);
  if (duplicate) {
    fail(
      'V2_FIELD_FORBIDDEN',
      duplicate.path,
      `Duplicate JSON key "${duplicate.key}" in "${label}"`,
    );
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    fail('V2_RASTER_INVALID', '/', `Invalid JSON in "${label}": ${textMessage(error)}`);
  }
}

async function readFileBytes(file, label) {
  if (file && typeof file.size === 'number' && file.size > MAX_ZIP_COMPRESSED && label.toLowerCase().endsWith('.zip')) {
    fail('V2_LIMIT_EXCEEDED', '/', `ZIP "${label}" exceeds the 16 MiB compressed limit`);
  }
  let buffer;
  try {
    buffer = await file.arrayBuffer();
  } catch (error) {
    fail('V2_RASTER_INVALID', '/', `Could not read "${label}": ${textMessage(error)}`);
  }
  if (buffer instanceof ArrayBuffer) return new Uint8Array(buffer);
  if (ArrayBuffer.isView(buffer)) {
    return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  }
  fail('V2_RASTER_INVALID', '/', `Could not read "${label}": unsupported buffer type`);
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function compareStrings(left, right) {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function normalizeBundle(parsed, extraExtensions, label) {
  if (
    isRecord(parsed)
    && parsed.schemaVersion === BUNDLE_SCHEMA
    && Object.prototype.hasOwnProperty.call(parsed, 'actionLib')
    && parsed.actionLib !== ACTION_LIB_VERSION
  ) {
    fail('V2_ACTIONLIB_UNSUPPORTED', '/actionLib', `actionLib must be "${ACTION_LIB_VERSION}"`);
  }
  let normalized = parsed;
  if (isRecord(parsed)) {
    const hasExtensions = Object.prototype.hasOwnProperty.call(parsed, 'actionExtensions');
    if (hasExtensions && !Array.isArray(parsed.actionExtensions)) {
      fail('V2_ACTION_INVALID', '/actionExtensions', 'actionExtensions must be an array');
    }
    const embedded = hasExtensions ? parsed.actionExtensions : [];
    normalized = { ...parsed, actionExtensions: [...embedded, ...extraExtensions] };
  }
  const result = validateV2Bundle(normalized);
  if (!result.ok) throw new V2ValidationError(result.issues);
  return { bundle: normalized, diagnostics: result.issues };
}

function describeFiles(files) {
  const folderFiles = files.filter((file) =>
    typeof file.webkitRelativePath === 'string' && file.webkitRelativePath.length > 0);
  let rootPrefix = '';
  if (folderFiles.length > 0) {
    const paths = folderFiles.map((file) => file.webkitRelativePath);
    const firstSegments = paths.map((path) => path.split('/')[0]);
    if (
      paths.every((path) => path.includes('/'))
      && firstSegments.every((segment) => segment === firstSegments[0])
    ) {
      rootPrefix = `${firstSegments[0]}/`;
    }
  }
  return files.map((file) => {
    const raw = typeof file.webkitRelativePath === 'string' ? file.webkitRelativePath : '';
    if (raw.length > 0) {
      const path = rootPrefix && raw.startsWith(rootPrefix) ? raw.slice(rootPrefix.length) : raw;
      return { file, path, name: file.name, folder: true };
    }
    return { file, path: file.name, name: file.name, folder: false };
  });
}

async function parseExtensionEntries(entries, labelPrefix = '') {
  const sorted = [...entries].sort((a, b) =>
    compareStrings(a.path, b.path) || a.order - b.order);
  const values = [];
  for (const entry of sorted) {
    const label = labelPrefix ? `${labelPrefix}${entry.path}` : entry.path;
    const bytes = await readFileBytes(entry.file, label);
    const value = parseJsonBytes(bytes, label);
    values.push(value);
  }
  return values;
}

async function loadFolderWithDropped(folderEntries, plainEntries) {
  const plainZip = plainEntries.find((entry) => entry.path.toLowerCase().endsWith('.zip'));
  if (plainZip) {
    fail('V2_FIELD_FORBIDDEN', '/', `ZIP "${plainZip.path}" cannot be combined with a folder input`);
  }
  const rootMatches = folderEntries.filter((entry) =>
    !entry.path.includes('/') && ROOT_ENTRY_NAMES.has(entry.path));
  const rootNames = new Set(rootMatches.map((entry) => entry.path));
  if (rootNames.size > 1) {
    fail('V2_FIELD_FORBIDDEN', '/', 'Both character.json and bundle.json are present at the bundle root');
  }
  const unknownRootJson = folderEntries.find((entry) =>
    !entry.path.includes('/')
    && entry.path.toLowerCase().endsWith('.json')
    && !ROOT_ENTRY_NAMES.has(entry.path));
  if (unknownRootJson) {
    fail('V2_FIELD_FORBIDDEN', '/', `Unknown root JSON "${unknownRootJson.path}"`);
  }
  if (rootMatches.length === 0) {
    fail('V2_FIELD_MISSING', '/', 'Missing root entry character.json or bundle.json');
  }

  const droppedExtensionCandidates = [];
  const plainJson = plainEntries
    .filter((entry) => entry.path.toLowerCase().endsWith('.json'))
    .sort((a, b) => compareStrings(a.path, b.path) || a.order - b.order);
  for (const [index, entry] of plainJson.entries()) {
    const bytes = await readFileBytes(entry.file, entry.path);
    const value = parseJsonBytes(bytes, entry.path);
    if (!isRecord(value) || value.schemaVersion !== EXTENSION_SCHEMA) {
      fail('V2_FIELD_FORBIDDEN', '/', `Unknown root JSON "${entry.path}"`);
    }
    droppedExtensionCandidates.push({ ...entry, order: index, parsed: value });
  }
  const folderExtensionEntries = folderEntries
    .filter((entry) => /^extensions\/[^/]+\.json$/.test(entry.path))
    .map((entry, index) => ({ ...entry, order: index }));
  const folderExtensions = await parseExtensionEntries(folderExtensionEntries);

  const rootEntry = rootMatches[0];
  const rootBytes = await readFileBytes(rootEntry.file, rootEntry.path);
  const rootValue = parseJsonBytes(rootBytes, rootEntry.path);
  const extraExtensions = [
    ...droppedExtensionCandidates.map((entry) => entry.parsed),
    ...folderExtensions,
  ];
  return normalizeBundle(rootValue, extraExtensions, rootEntry.path);
}

async function readZipParts(file) {
  const name = file && typeof file.name === 'string' ? file.name : 'bundle.zip';
  if (typeof file.size === 'number' && file.size > MAX_ZIP_COMPRESSED) {
    fail('V2_LIMIT_EXCEEDED', '/', `ZIP "${name}" exceeds the 16 MiB compressed limit`);
  }
  const bytes = await readFileBytes(file, name);
  if (bytes.byteLength > MAX_ZIP_COMPRESSED) {
    fail('V2_LIMIT_EXCEEDED', '/', `ZIP "${name}" exceeds the 16 MiB compressed limit`);
  }
  const length = bytes.byteLength;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  let eocd = -1;
  const earliest = Math.max(0, length - 22 - 0xffff);
  for (let index = length - 22; index >= earliest; index -= 1) {
    if (
      bytes[index] === 0x50 && bytes[index + 1] === 0x4b
      && bytes[index + 2] === 0x05 && bytes[index + 3] === 0x06
    ) {
      const commentLength = view.getUint16(index + 20, true);
      if (index + 22 + commentLength === length) {
        eocd = index;
        break;
      }
    }
  }
  if (eocd < 0) {
    fail('V2_RASTER_INVALID', '/', `Truncated ZIP "${name}": end of central directory not found`);
  }

  const diskNumber = view.getUint16(eocd + 4, true);
  const centralDisk = view.getUint16(eocd + 6, true);
  const entriesOnDisk = view.getUint16(eocd + 8, true);
  const totalEntries = view.getUint16(eocd + 10, true);
  const centralSize = view.getUint32(eocd + 12, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  if (diskNumber !== 0 || centralDisk !== 0 || entriesOnDisk !== totalEntries) {
    fail('V2_RASTER_INVALID', '/', `Unsupported multi-disk ZIP "${name}"`);
  }
  if (totalEntries === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) {
    fail('V2_RASTER_INVALID', '/', `Unsupported ZIP64 archive "${name}"`);
  }
  if (centralOffset + centralSize > eocd) {
    fail('V2_RASTER_INVALID', '/', `Truncated ZIP "${name}": central directory is out of bounds`);
  }

  const decoder = new TextDecoder('utf-8', { fatal: true });
  const entries = [];
  const names = new Set();
  let declaredExpanded = 0;
  let cursor = centralOffset;
  const centralEnd = centralOffset + centralSize;

  for (let index = 0; index < totalEntries; index += 1) {
    if (cursor + 46 > centralEnd || view.getUint32(cursor, true) !== 0x02014b50) {
      fail('V2_RASTER_INVALID', '/', `Truncated ZIP "${name}": invalid central directory entry ${index}`);
    }
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const crc = view.getUint32(cursor + 16, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const externalAttributes = view.getUint32(cursor + 38, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const nameStart = cursor + 46;
    const nextCursor = nameStart + nameLength + extraLength + commentLength;
    if (nextCursor > centralEnd) {
      fail('V2_RASTER_INVALID', '/', `Truncated ZIP "${name}": central directory entry ${index} is out of bounds`);
    }
    let entryName;
    try {
      entryName = decoder.decode(bytes.subarray(nameStart, nameStart + nameLength));
    } catch (error) {
      fail('V2_RASTER_INVALID', '/', `Invalid UTF-8 in ZIP entry name at index ${index}: ${textMessage(error)}`);
    }

    if (entryName.length === 0 || entryName.includes('\0') || entryName.includes('\\')) {
      fail('V2_FIELD_FORBIDDEN', '/', `Unsafe ZIP entry name "${entryName}"`);
    }
    if (entryName.startsWith('/') || /^[A-Za-z]:/.test(entryName)) {
      fail('V2_FIELD_FORBIDDEN', '/', `Absolute ZIP entry path "${entryName}" is not allowed`);
    }
    const directory = entryName.endsWith('/');
    const pathForSegments = directory ? entryName.slice(0, -1) : entryName;
    const segments = pathForSegments.split('/');
    if (segments.some((segment) => segment.length === 0 || segment === '.' || segment === '..')) {
      fail('V2_FIELD_FORBIDDEN', '/', `Unsafe ZIP entry path "${entryName}"`);
    }
    if ((flags & 0x0001) !== 0 || (flags & 0x0040) !== 0 || (flags & 0x2000) !== 0) {
      fail('V2_FIELD_FORBIDDEN', '/', `Encrypted ZIP entry "${entryName}" is not allowed`);
    }
    if (method !== 0 && method !== 8) {
      fail(
        'V2_RASTER_INVALID',
        '/',
        `Unsupported ZIP compression method ${method} for entry "${entryName}"`,
      );
    }
    const unixMode = (externalAttributes >>> 16) & 0xffff;
    if ((unixMode & 0o170000) === 0o120000) {
      fail('V2_FIELD_FORBIDDEN', '/', `Symlink ZIP entry "${entryName}" is not allowed`);
    }
    if (names.has(entryName)) {
      fail('V2_FIELD_FORBIDDEN', '/', `Duplicate ZIP entry "${entryName}"`);
    }
    names.add(entryName);
    if (uncompressedSize > MAX_ZIP_EXPANDED) {
      fail('V2_LIMIT_EXCEEDED', '/', `ZIP entry "${entryName}" exceeds the 64 MiB expanded limit`);
    }
    declaredExpanded += uncompressedSize;
    if (declaredExpanded > MAX_ZIP_EXPANDED) {
      fail('V2_LIMIT_EXCEEDED', '/', `ZIP entry "${entryName}" exceeds the 64 MiB total expanded limit`);
    }

    if (localOffset + 30 > centralOffset || view.getUint32(localOffset, true) !== 0x04034b50) {
      fail('V2_RASTER_INVALID', '/', `Truncated ZIP entry "${entryName}": invalid local header`);
    }
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const localNameStart = localOffset + 30;
    const dataStart = localNameStart + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > centralOffset) {
      fail('V2_RASTER_INVALID', '/', `Truncated ZIP entry "${entryName}": compressed data is out of bounds`);
    }
    if (localNameLength !== nameLength) {
      fail('V2_RASTER_INVALID', '/', `ZIP entry "${entryName}" has a mismatched local header name`);
    }
    for (let offset = 0; offset < nameLength; offset += 1) {
      if (bytes[localNameStart + offset] !== bytes[nameStart + offset]) {
        fail('V2_RASTER_INVALID', '/', `ZIP entry "${entryName}" has a mismatched local header name`);
      }
    }
    const localFlags = view.getUint16(localOffset + 6, true);
    if ((localFlags & 0x0001) !== 0 || (localFlags & 0x0040) !== 0 || (localFlags & 0x2000) !== 0) {
      fail('V2_FIELD_FORBIDDEN', '/', `Encrypted ZIP entry "${entryName}" is not allowed`);
    }
    const localMethod = view.getUint16(localOffset + 8, true);
    if (localMethod !== method) {
      fail('V2_RASTER_INVALID', '/', `ZIP entry "${entryName}" has a mismatched local compression method`);
    }

    entries.push({
      name: entryName,
      directory,
      method,
      crc,
      compressedSize,
      uncompressedSize,
      dataStart,
      dataEnd,
    });
    cursor = nextCursor;
  }
  if (cursor !== centralEnd) {
    fail('V2_RASTER_INVALID', '/', `Truncated ZIP "${name}": trailing central directory bytes`);
  }

  const rootEntries = entries.filter((entry) =>
    !entry.name.includes('/') && ROOT_ENTRY_NAMES.has(entry.name));
  if (rootEntries.length > 1) {
    fail('V2_FIELD_FORBIDDEN', '/', 'Both character.json and bundle.json are present at the ZIP root');
  }
  const unknownRoot = entries.find((entry) =>
    !entry.name.includes('/')
    && entry.name.toLowerCase().endsWith('.json')
    && !ROOT_ENTRY_NAMES.has(entry.name));
  if (unknownRoot) {
    fail('V2_FIELD_FORBIDDEN', '/', `Unknown root JSON "${unknownRoot.name}"`);
  }
  if (rootEntries.length === 0) {
    fail('V2_FIELD_MISSING', '/', 'Missing root entry character.json or bundle.json');
  }
  const rootEntry = rootEntries[0];
  const extensionEntries = entries
    .filter((entry) => /^extensions\/[^/]+\.json$/.test(entry.name))
    .sort((a, b) => compareStrings(a.name, b.name));

  let totalExpanded = 0;
  const inflate = async (entry) => {
    if (entry.method !== 0 && entry.method !== 8) {
      fail(
        'V2_RASTER_INVALID',
        '/',
        `Unsupported ZIP compression method ${entry.method} for entry "${entry.name}"`,
      );
    }
    if (entry.directory) return null;
    if (entry.method === 0) {
      if (entry.compressedSize !== entry.uncompressedSize) {
        fail('V2_RASTER_INVALID', '/', `ZIP entry "${entry.name}" has inconsistent stored sizes`);
      }
      totalExpanded += entry.uncompressedSize;
      if (totalExpanded > MAX_ZIP_EXPANDED) {
        fail('V2_LIMIT_EXCEEDED', '/', `ZIP entry "${entry.name}" exceeds the 64 MiB total expanded limit`);
      }
      const payload = bytes.subarray(entry.dataStart, entry.dataEnd);
      if (computeCrc32(payload) !== (entry.crc >>> 0)) {
        fail('V2_RASTER_INVALID', '/', `ZIP entry "${entry.name}" failed CRC32 verification`);
      }
      return payload;
    }
    const source = new ReadableStream({
      start(controller) {
        controller.enqueue(bytes.subarray(entry.dataStart, entry.dataEnd));
        controller.close();
      },
    });
    const reader = source.pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const chunks = [];
    let produced = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const nextProduced = produced + value.byteLength;
        if (nextProduced > entry.uncompressedSize || totalExpanded + nextProduced > MAX_ZIP_EXPANDED) {
          await reader.cancel().catch(() => {});
          fail(
            'V2_LIMIT_EXCEEDED',
            '/',
            `ZIP entry "${entry.name}" exceeds its declared or total expanded size limit`,
          );
        }
        chunks.push(value);
        produced = nextProduced;
      }
    } catch (error) {
      if (error instanceof V2ValidationError) throw error;
      fail(
        'V2_RASTER_INVALID',
        '/',
        `Failed to decompress ZIP entry "${entry.name}": ${textMessage(error)}`,
      );
    } finally {
      reader.releaseLock();
    }
    if (produced !== entry.uncompressedSize) {
      fail(
        'V2_RASTER_INVALID',
        '/',
        `ZIP entry "${entry.name}" is truncated or has an invalid expanded size`,
      );
    }
    totalExpanded += produced;
    let payload;
    if (chunks.length === 1) {
      payload = chunks[0];
    } else {
      payload = new Uint8Array(produced);
      let offset = 0;
      for (const chunk of chunks) {
        payload.set(chunk, offset);
        offset += chunk.byteLength;
      }
    }
    if (computeCrc32(payload) !== (entry.crc >>> 0)) {
      fail('V2_RASTER_INVALID', '/', `ZIP entry "${entry.name}" failed CRC32 verification`);
    }
    return payload;
  };

  const contents = new Map();
  for (const entry of entries) {
    if (entry === rootEntry || extensionEntries.includes(entry)) {
      contents.set(entry.name, await inflate(entry));
    } else {
      await inflate(entry);
    }
  }
  const rootBytes = contents.get(rootEntry.name);
  const rootValue = parseJsonBytes(rootBytes, rootEntry.name);
  const extensions = [];
  for (const entry of extensionEntries) {
    extensions.push({
      name: entry.name,
      value: parseJsonBytes(contents.get(entry.name), entry.name),
    });
  }
  return { rootValue, rootName: rootEntry.name, extensions };
}

async function loadPlainFiles(plainEntries) {
  const ordered = plainEntries
    .map((entry, index) => ({ ...entry, order: index }))
    .sort((a, b) => compareStrings(a.path, b.path) || a.order - b.order);
  const zipEntries = ordered.filter((entry) => entry.path.toLowerCase().endsWith('.zip'));
  const jsonEntries = ordered.filter((entry) => entry.path.toLowerCase().endsWith('.json'));

  if (zipEntries.length > 1) {
    fail('V2_FIELD_FORBIDDEN', '/', 'Multiple ZIP inputs are ambiguous');
  }
  if (zipEntries.length === 1) {
    const droppedExtensions = [];
    for (const entry of jsonEntries) {
      const bytes = await readFileBytes(entry.file, entry.path);
      const value = parseJsonBytes(bytes, entry.path);
      if (!isRecord(value) || value.schemaVersion !== EXTENSION_SCHEMA) {
        fail('V2_FIELD_FORBIDDEN', '/', `Unknown root JSON "${entry.path}" alongside ZIP input`);
      }
      droppedExtensions.push(value);
    }
    const parts = await readZipParts(zipEntries[0].file);
    return normalizeBundle(
      parts.rootValue,
      [...droppedExtensions, ...parts.extensions.map((entry) => entry.value)],
      parts.rootName,
    );
  }

  if (jsonEntries.length === 0) {
    fail('V2_FIELD_MISSING', '/', 'No character JSON or ZIP input found');
  }
  const bundleCandidates = [];
  const extensionCandidates = [];
  for (const entry of jsonEntries) {
    const bytes = await readFileBytes(entry.file, entry.path);
    const value = parseJsonBytes(bytes, entry.path);
    if (isRecord(value) && value.schemaVersion === EXTENSION_SCHEMA) {
      extensionCandidates.push(value);
    } else {
      bundleCandidates.push({ entry, value });
    }
  }
  if (bundleCandidates.length > 1) {
    fail('V2_FIELD_FORBIDDEN', '/', 'Multiple root JSON character candidates are ambiguous');
  }
  if (bundleCandidates.length === 0) {
    fail('V2_FIELD_MISSING', '/', 'No character JSON found among dropped files');
  }
  const candidate = bundleCandidates[0];
  return normalizeBundle(candidate.value, extensionCandidates, candidate.entry.path);
}

export async function loadViewerFile(file) {
  const name = file && typeof file.name === 'string' ? file.name : 'input.json';
  if (name.toLowerCase().endsWith('.zip')) return loadViewerZip(file);
  const bytes = await readFileBytes(file, name);
  const value = parseJsonBytes(bytes, name);
  return normalizeBundle(value, [], name);
}

export async function loadViewerFiles(files) {
  const list = Array.from(files ?? []);
  if (list.length === 0) {
    fail('V2_FIELD_MISSING', '/', 'No files were provided');
  }
  const described = describeFiles(list);
  const folderEntries = described.filter((entry) => entry.folder);
  const plainEntries = described.filter((entry) => !entry.folder);
  if (folderEntries.length > 0) return loadFolderWithDropped(folderEntries, plainEntries);
  return loadPlainFiles(plainEntries);
}

export async function loadViewerZip(file) {
  const parts = await readZipParts(file);
  return normalizeBundle(parts.rootValue, parts.extensions.map((entry) => entry.value), parts.rootName);
}

export async function loadViewerExtensions(files) {
  const list = Array.from(files ?? []).filter((file) =>
    file && typeof file.name === 'string' && file.name.toLowerCase().endsWith('.json'));
  if (list.length === 0) {
    fail('V2_FIELD_MISSING', '/', 'No extension JSON files were provided');
  }
  if (list.length > MAX_EXTENSIONS) {
    fail('V2_LIMIT_EXCEEDED', '/actionExtensions', 'At most 8 action extensions are allowed per bundle');
  }
  const ordered = list
    .map((file, index) => {
      const path = typeof file.webkitRelativePath === 'string' && file.webkitRelativePath.length > 0
        ? file.webkitRelativePath
        : file.name;
      return { file, path, index };
    })
    .sort((a, b) => compareStrings(a.path, b.path) || a.index - b.index);
  const actionExtensions = [];
  const seenIds = [];
  for (const entry of ordered) {
    const bytes = await readFileBytes(entry.file, entry.path);
    const value = parseJsonBytes(bytes, entry.path);
    const result = validateActionExtension(value, {
      presetIds: PRESET_ACTION_IDS,
      extensionIds: seenIds,
    });
    if (!result.ok) throw new V2ValidationError(result.issues);
    if (isRecord(value) && typeof value.id === 'string') seenIds.push(value.id);
    actionExtensions.push(value);
  }
  return { bundlePatch: { actionExtensions }, diagnostics: [] };
}
