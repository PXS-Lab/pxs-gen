/**
 * Canonical JSON serialization and deterministic non-cryptographic digest.
 * Stable across JS engines; not a security boundary.
 */

function stringify(value: unknown, inArray: boolean): string | undefined {
  if (value === null) return 'null';
  switch (typeof value) {
    case 'string':
      return JSON.stringify(value);
    case 'number':
      return JSON.stringify(value);
    case 'boolean':
      return value ? 'true' : 'false';
    case 'undefined':
    case 'function':
    case 'symbol':
      return inArray ? 'null' : undefined;
    case 'bigint':
      // Unquoted decimal with an `n` suffix cannot be produced by any JSON string, number, object or array.
      return `${value.toString()}n`;
    case 'object': {
      if (Array.isArray(value)) {
        const entries: string[] = [];
        for (let index = 0; index < value.length; index += 1) {
          entries.push(stringify(value[index], true) ?? 'null');
        }
        return `[${entries.join(',')}]`;
      }
      const record = value as Record<string, unknown>;
      const keys = Object.keys(record).sort();
      const parts: string[] = [];
      for (const key of keys) {
        const serialized = stringify(record[key], false);
        if (serialized === undefined) continue;
        parts.push(`${JSON.stringify(key)}:${serialized}`);
      }
      return `{${parts.join(',')}}`;
    }
    default:
      return inArray ? 'null' : undefined;
  }
}

export function canonicalStringify(value: unknown): string {
  return stringify(value, false) ?? 'null';
}

function fnv1a32(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function murmur3x8632(text: string): number {
  const bytes = new Uint8Array(text.length * 2);
  for (let index = 0; index < text.length; index += 1) {
    const unit = text.charCodeAt(index);
    bytes[index * 2] = unit & 0xff;
    bytes[index * 2 + 1] = (unit >>> 8) & 0xff;
  }
  const length = bytes.length;
  const c1 = 0xcc9e2d51;
  const c2 = 0x1b873593;
  const blocks = Math.floor(length / 4);
  let hash = 0;
  for (let block = 0; block < blocks; block += 1) {
    const offset = block * 4;
    let k = (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
    k = Math.imul(k, c1);
    k = ((k << 15) | (k >>> 17)) >>> 0;
    k = Math.imul(k, c2);
    hash ^= k;
    hash = ((hash << 13) | (hash >>> 19)) >>> 0;
    hash = (Math.imul(hash, 5) + 0xe6546b64) >>> 0;
  }
  const tail = blocks * 4;
  let k1 = 0;
  switch (length & 3) {
    case 3:
      k1 ^= bytes[tail + 2] << 16;
    // falls through
    case 2:
      k1 ^= bytes[tail + 1] << 8;
    // falls through
    case 1:
      k1 ^= bytes[tail];
      k1 = Math.imul(k1, c1);
      k1 = ((k1 << 15) | (k1 >>> 17)) >>> 0;
      k1 = Math.imul(k1, c2);
      hash ^= k1;
      break;
    default:
      break;
  }
  hash ^= length;
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

export function canonicalHash(value: unknown): string {
  const text = canonicalStringify(value);
  return `${fnv1a32(text).toString(16).padStart(8, '0')}${murmur3x8632(text).toString(16).padStart(8, '0')}`;
}

const FNV64_OFFSET = 0xcbf29ce484222325n;
const FNV64_PRIME = 0x100000001b3n;
const FNV64_MASK = 0xffffffffffffffffn;

/** FNV-1a 64-bit over raw bytes, lowercase 16-hex. */
export function hashBytes(bytes: Uint8Array | Uint8ClampedArray): string {
  let hash = FNV64_OFFSET;
  for (let index = 0; index < bytes.length; index += 1) {
    hash ^= BigInt(bytes[index]);
    hash = (hash * FNV64_PRIME) & FNV64_MASK;
  }
  return hash.toString(16).padStart(16, '0');
}
