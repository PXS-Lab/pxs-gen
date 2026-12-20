/**
 * Zero-dependency synchronous pixel-index codec for `pxs-rig-character/1`.
 *
 * `raw-b64/1` (legacy default) is plain base64 of the index bytes.
 * `rle-b64/1` is base64 of `[run 1..255, value]` byte pairs.
 * Portable: no Buffer/fs/zlib/CompressionStream; works in browsers and Node.
 */

import type {
  RigCharacterBundle,
  RigIndicesCodec,
  SerializedAction,
  SerializedActionDirection,
  SerializedActionSingle,
  SerializedGear,
  SerializedHairFrame,
  SerializedLayerSet,
} from './rig-types.ts';

const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_DECODE = new Int16Array(128).fill(-1);
for (let i = 0; i < B64_ALPHABET.length; i++) B64_DECODE[B64_ALPHABET.charCodeAt(i)] = i;

function encodeBase64(bytes: Uint8Array): string {
  const n = bytes.length;
  const parts: string[] = [];
  for (let i = 0; i < n; i += 3) {
    const b0 = bytes[i]!;
    const hasB1 = i + 1 < n;
    const hasB2 = i + 2 < n;
    const b1 = hasB1 ? bytes[i + 1]! : 0;
    const b2 = hasB2 ? bytes[i + 2]! : 0;
    parts.push(
      B64_ALPHABET[b0 >> 2]!
        + B64_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)]!
        + (hasB1 ? B64_ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)]! : '=')
        + (hasB2 ? B64_ALPHABET[b2 & 0x3f]! : '='),
    );
  }
  return parts.join('');
}

function decodeBase64(input: string): Uint8Array {
  if (typeof input !== 'string') {
    throw new Error(`invalid base64: expected string, got ${typeof input}`);
  }
  const len = input.length;
  if (len % 4 !== 0) {
    throw new Error(`invalid base64: length ${len} is not a multiple of 4`);
  }
  let padding = 0;
  if (len > 0 && input.charCodeAt(len - 1) === 61) {
    padding = 1;
    if (len > 1 && input.charCodeAt(len - 2) === 61) padding = 2;
  } else if (len > 1 && input.charCodeAt(len - 2) === 61) {
    throw new Error(`invalid base64: misplaced padding at index ${len - 2} (length ${len})`);
  }
  const out = new Uint8Array((len / 4) * 3 - padding);
  let o = 0;
  for (let i = 0; i < len; i += 4) {
    const c: number[] = [0, 0, 0, 0];
    for (let j = 0; j < 4; j++) {
      const idx = i + j;
      const ch = input.charCodeAt(idx);
      if (ch === 61) {
        if (idx < len - padding) {
          throw new Error(`invalid base64: misplaced padding at index ${idx} (length ${len})`);
        }
        c[j] = 0;
        continue;
      }
      const value = ch < 128 ? B64_DECODE[ch]! : -1;
      if (value < 0) {
        throw new Error(`invalid base64 character "${input[idx]}" at index ${idx} (length ${len})`);
      }
      c[j] = value;
    }
    const b0 = (c[0]! << 2) | (c[1]! >> 4);
    const b1 = ((c[1]! & 0x0f) << 4) | (c[2]! >> 2);
    const b2 = ((c[2]! & 0x03) << 6) | c[3]!;
    if (o < out.length) out[o++] = b0;
    if (o < out.length) out[o++] = b1;
    if (o < out.length) out[o++] = b2;
  }
  return out;
}

function assertCodec(codec: RigIndicesCodec): void {
  if (codec !== 'raw-b64/1' && codec !== 'rle-b64/1') {
    throw new Error(`unsupported rig indices codec "${String(codec)}" (expected raw-b64/1 or rle-b64/1)`);
  }
}

/** Encodes palette index bytes with the requested codec; defaults to legacy `raw-b64/1`. */
export function encodeRigIndices(
  indices: Uint8Array,
  codec: RigIndicesCodec = 'raw-b64/1',
): { codec: RigIndicesCodec; data: string } {
  assertCodec(codec);
  if (codec === 'raw-b64/1') {
    return { codec, data: encodeBase64(indices) };
  }
  const pairs: number[] = [];
  let i = 0;
  while (i < indices.length) {
    const value = indices[i]!;
    let run = 1;
    while (i + run < indices.length && indices[i + run] === value && run < 255) run++;
    pairs.push(run, value);
    i += run;
  }
  return { codec, data: encodeBase64(Uint8Array.from(pairs)) };
}

/** Decodes a serialized indexed sprite/layer and validates its exact byte length. */
export function decodeRigIndices(
  sprite: { indices: string; codec?: RigIndicesCodec },
  expectedLength: number,
): Uint8Array {
  if (!Number.isInteger(expectedLength) || expectedLength < 0) {
    throw new Error(`invalid expected length ${String(expectedLength)} (expected a non-negative integer)`);
  }
  const codec = sprite.codec ?? 'raw-b64/1';
  assertCodec(codec);
  const raw = decodeBase64(sprite.indices);
  if (codec === 'raw-b64/1') {
    if (raw.length !== expectedLength) {
      throw new Error(`raw-b64/1 decoded length ${raw.length} does not match expected length ${expectedLength}`);
    }
    return raw;
  }
  if (raw.length % 2 !== 0) {
    throw new Error(`rle-b64/1 truncated run/value pair: decoded length ${raw.length} is odd (expected even, expected length ${expectedLength})`);
  }
  let total = 0;
  for (let i = 0; i < raw.length; i += 2) {
    const run = raw[i]!;
    if (run === 0) {
      throw new Error(`rle-b64/1 invalid run length 0 at byte offset ${i} (decoded length ${raw.length}, expected length ${expectedLength})`);
    }
    total += run;
  }
  if (total !== expectedLength) {
    throw new Error(`rle-b64/1 decoded length ${total} does not match expected length ${expectedLength}`);
  }
  const out = new Uint8Array(expectedLength);
  let o = 0;
  for (let i = 0; i < raw.length; i += 2) {
    const run = raw[i]!;
    const value = raw[i + 1]!;
    out.fill(value, o, o + run);
    o += run;
  }
  return out;
}

function transcodeSprite<T extends { width: number; height: number; indices: string; codec?: RigIndicesCodec }>(
  sprite: T,
  codec: RigIndicesCodec,
): T {
  const bytes = decodeRigIndices(sprite, sprite.width * sprite.height);
  const encoded = encodeRigIndices(bytes, codec);
  const { codec: _previous, ...rest } = sprite;
  // Omit codec for raw-b64/1 so raw -> rle -> raw reproduces the legacy payload exactly.
  const next = codec === 'raw-b64/1' ? { ...rest, indices: encoded.data } : { ...rest, indices: encoded.data, codec };
  return next as T;
}

function transcodeDirection(view: SerializedActionDirection, codec: RigIndicesCodec): SerializedActionDirection {
  const next: SerializedActionDirection = {
    ...view,
    strip: transcodeSprite(view.strip, codec),
  };
  if (view.hairLayers !== undefined) {
    next.hairLayers = {
      ...view.hairLayers,
      frames: view.hairLayers.frames.map((frame: SerializedHairFrame) => ({
        ...frame,
        hair_bangs: transcodeSprite(frame.hair_bangs, codec),
        hair_back: transcodeSprite(frame.hair_back, codec),
        hair_top: transcodeSprite(frame.hair_top, codec),
      })),
    };
  }
  if (view.outfits !== undefined) {
    const outfits: Record<string, SerializedLayerSet> = {};
    for (const [outfitId, set] of Object.entries(view.outfits)) {
      outfits[outfitId] = {
        ...set,
        frames: set.frames.map((frame) => transcodeSprite(frame, codec)),
      };
    }
    next.outfits = outfits;
  }
  return next;
}

function transcodeGearMap(
  gears: Record<string, SerializedGear>,
  codec: RigIndicesCodec,
): Record<string, SerializedGear> {
  const next: Record<string, SerializedGear> = {};
  for (const [id, gear] of Object.entries(gears)) {
    next[id] = { ...gear, sprite: transcodeSprite(gear.sprite, codec) };
  }
  return next;
}

/** Returns a new bundle with every indexed sprite/layer converted to `codec`; input stays untouched. */
export function transcodeRigBundle<T extends RigCharacterBundle>(bundle: T, codec: RigIndicesCodec): T {
  assertCodec(codec);
  const actions: Record<string, SerializedAction> = {};
  for (const [actionId, action] of Object.entries(bundle.actions)) {
    if (action.directions !== undefined) {
      const directions: Record<string, SerializedActionDirection> = {};
      for (const [direction, view] of Object.entries(action.directions)) {
        directions[direction] = transcodeDirection(view, codec);
      }
      actions[actionId] = { ...action, directions };
    } else {
      actions[actionId] = { ...action, ...transcodeDirection(action as SerializedActionSingle, codec) };
    }
  }
  return {
    ...bundle,
    actions,
    weapons: transcodeGearMap(bundle.weapons, codec),
    hats: transcodeGearMap(bundle.hats, codec),
  };
}
