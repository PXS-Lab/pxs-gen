import { ID_RE } from '@pxs-gen/protocol';
import type { MaterialSlotDef, PartAsset, RGBA, Vec3 } from '@pxs-gen/protocol';

export type VoxErrorCode = 'VOX_INVALID' | 'VOX_UNSUPPORTED';

/** `name === 'VoxError'`; thrown only by `parseVox`/`importVoxAsPart`. */
export class VoxError extends Error {
  readonly code: VoxErrorCode;
  constructor(code: VoxErrorCode, message: string) {
    super(message);
    this.name = 'VoxError';
    this.code = code;
  }
}

export const VOX_VERSION = 150;
export const VOX_MAX_AXIS = 256;

export interface VoxVoxel {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly colorIndex: number;
  readonly color: RGBA;
}

/** `voxels` keeps first-seen input order after de-duplication; `palette` always has 256 entries, index 0 is `[0, 0, 0, 0]`. */
export interface VoxModel {
  readonly size: readonly [number, number, number];
  readonly voxels: readonly VoxVoxel[];
  readonly palette: readonly RGBA[];
}

export interface ParseVoxOptions {
  /** Used only when the file has no `RGBA` chunk; must hold exactly 256 RGBA entries. */
  fallbackPalette?: readonly RGBA[];
}

export interface VoxPartImportOptions extends ParseVoxOptions {
  id: string;
  name: string;
  slot: string;
  pivot?: Vec3;
  /** Positive finite number; default `1`. */
  voxelSize?: number;
  /** Exact color-index (1..255) to material name override. */
  materialByColorIndex?: Readonly<Record<number, string>>;
  /** Name for every color index without an override; default `vox_<rrggbbaa>` lowercase hex of the resolved color. */
  defaultMaterial?: string;
}

export interface VoxPartImport {
  readonly part: PartAsset;
  readonly paletteSlots: Readonly<Record<string, MaterialSlotDef>>;
}

const SCENE_GRAPH_CHUNKS: Record<string, true> = { PACK: true, nTRN: true, nGRP: true, nSHP: true };

function invalid(message: string): never {
  throw new VoxError('VOX_INVALID', message);
}

function unsupported(message: string): never {
  throw new VoxError('VOX_UNSUPPORTED', message);
}

const asciiAt = (bytes: Uint8Array, offset: number, length: number): string => {
  let out = '';
  for (let index = 0; index < length; index += 1) out += String.fromCharCode(bytes[offset + index] ?? 0);
  return out;
};

const u32At = (bytes: Uint8Array, offset: number): number =>
  ((bytes[offset] ?? 0) |
    ((bytes[offset + 1] ?? 0) << 8) |
    ((bytes[offset + 2] ?? 0) << 16) |
    ((bytes[offset + 3] ?? 0) << 24)) >>>
  0;

const isRgba = (value: unknown): value is RGBA => {
  if (!Array.isArray(value) || value.length !== 4) return false;
  return value.every((channel) => typeof channel === 'number' && Number.isInteger(channel) && channel >= 0 && channel <= 255);
};

const validPalette = (value: unknown): value is readonly RGBA[] =>
  Array.isArray(value) && value.length === 256 && value.every(isRgba);

export function parseVox(bytes: Uint8Array, options: ParseVoxOptions = {}): VoxModel {
  if (bytes.length < 8) invalid('truncated header');
  if (asciiAt(bytes, 0, 4) !== 'VOX ') invalid('bad magic');
  const version = u32At(bytes, 4);
  if (version !== VOX_VERSION) {
    unsupported(`unsupported VOX version ${version}; only ${VOX_VERSION} is supported`);
  }

  if (bytes.length < 20) {
    if (bytes.length >= 12 && asciiAt(bytes, 8, 4) !== 'MAIN') {
      invalid('expected MAIN chunk at offset 8');
    }
    invalid('truncated chunk MAIN at offset 8');
  }
  const mainId = asciiAt(bytes, 8, 4);
  if (mainId !== 'MAIN') invalid(`expected MAIN chunk at offset 8; found ${mainId} at offset 8`);
  const mainContentSize = u32At(bytes, 12);
  const mainChildrenSize = u32At(bytes, 16);
  if (mainContentSize !== 0) invalid('MAIN contentSize must be 0');
  const childrenStart = 20 + mainContentSize;
  if (childrenStart > bytes.length || mainChildrenSize > bytes.length - childrenStart) {
    invalid('MAIN children exceed file');
  }
  const childrenEnd = childrenStart + mainChildrenSize;

  let size: readonly [number, number, number] | undefined;
  let rawVoxels: Array<{ x: number; y: number; z: number; colorIndex: number }> | undefined;
  let rawPalette: RGBA[] | undefined;

  let cursor = childrenStart;
  while (cursor < childrenEnd) {
    const remaining = childrenEnd - cursor;
    if (remaining < 12) {
      const available = Math.min(4, remaining);
      const partialId = asciiAt(bytes, cursor, available);
      invalid(`truncated chunk ${partialId} at offset ${cursor}`);
    }
    const id = asciiAt(bytes, cursor, 4);
    const contentSize = u32At(bytes, cursor + 4);
    const childrenSize = u32At(bytes, cursor + 8);
    if (contentSize > remaining - 12 || childrenSize > remaining - 12 - contentSize) {
      invalid(`chunk ${id} exceeds MAIN at offset ${cursor}`);
    }
    const contentStart = cursor + 12;
    const nextCursor = contentStart + contentSize + childrenSize;

    if (SCENE_GRAPH_CHUNKS[id]) {
      unsupported(`scene graph chunk ${id} is not supported`);
    }

    switch (id) {
      case 'SIZE': {
        if (size !== undefined) unsupported('multiple models are not supported');
        if (contentSize !== 12 || childrenSize !== 0) {
          invalid(`SIZE must have contentSize 12 and childrenSize 0 at offset ${cursor}`);
        }
        const x = u32At(bytes, contentStart);
        const y = u32At(bytes, contentStart + 4);
        const z = u32At(bytes, contentStart + 8);
        if (x < 1 || x > VOX_MAX_AXIS || y < 1 || y > VOX_MAX_AXIS || z < 1 || z > VOX_MAX_AXIS) {
          invalid('SIZE axis out of bounds');
        }
        size = [x, y, z];
        break;
      }
      case 'XYZI': {
        if (size === undefined) invalid(`XYZI must follow SIZE at offset ${cursor}`);
        if (rawVoxels !== undefined) invalid(`multiple XYZI chunks at offset ${cursor}`);
        if (childrenSize !== 0) invalid(`XYZI childrenSize must be 0 at offset ${cursor}`);
        if (contentSize < 4) invalid(`XYZI count out of bounds at offset ${cursor}`);
        const count = u32At(bytes, contentStart);
        const maxCount = size[0] * size[1] * size[2];
        if (count > maxCount || count > 1_048_576) invalid(`XYZI count out of bounds at offset ${cursor}`);
        if (contentSize !== 4 + 4 * count) {
          invalid(`XYZI contentSize does not match count at offset ${cursor}`);
        }
        const seen = new Map<string, number>();
        const voxels: Array<{ x: number; y: number; z: number; colorIndex: number }> = [];
        for (let index = 0; index < count; index += 1) {
          const offset = contentStart + 4 + index * 4;
          const x = bytes[offset] ?? 0;
          const y = bytes[offset + 1] ?? 0;
          const z = bytes[offset + 2] ?? 0;
          const colorIndex = bytes[offset + 3] ?? 0;
          if (x >= size[0] || y >= size[1] || z >= size[2]) invalid('voxel outside SIZE');
          if (colorIndex < 1 || colorIndex > 255) invalid('colorIndex 0 is not addressable');
          const key = `${x},${y},${z}`;
          const existing = seen.get(key);
          if (existing !== undefined) {
            voxels[existing]!.colorIndex = colorIndex;
          } else {
            seen.set(key, voxels.length);
            voxels.push({ x, y, z, colorIndex });
          }
        }
        rawVoxels = voxels;
        break;
      }
      case 'RGBA': {
        if (rawPalette !== undefined) invalid(`multiple RGBA chunks at offset ${cursor}`);
        if (contentSize !== 1024 || childrenSize !== 0) {
          invalid(`RGBA must have contentSize 1024 and childrenSize 0 at offset ${cursor}`);
        }
        const palette: RGBA[] = Array.from({ length: 256 }, () => [0, 0, 0, 0] as RGBA);
        // Stored RGBA entries 0..254 map to palette indices 1..255; stored entry 255 is ignored.
        for (let index = 1; index < 256; index += 1) {
          const offset = contentStart + (index - 1) * 4;
          palette[index] = [
            bytes[offset] ?? 0,
            bytes[offset + 1] ?? 0,
            bytes[offset + 2] ?? 0,
            bytes[offset + 3] ?? 0,
          ];
        }
        rawPalette = palette;
        break;
      }
      default:
        break;
    }

    cursor = nextCursor;
  }

  if (size === undefined) invalid('missing SIZE chunk');
  if (rawVoxels === undefined) invalid('missing XYZI chunk');

  let palette: RGBA[];
  if (rawPalette !== undefined) {
    palette = rawPalette;
  } else {
    if (!validPalette(options.fallbackPalette)) {
      invalid('no RGBA chunk and no valid fallbackPalette');
    }
    palette = options.fallbackPalette.map((rgba) => [rgba[0], rgba[1], rgba[2], rgba[3]] as RGBA);
  }
  palette[0] = [0, 0, 0, 0];

  const voxels: VoxVoxel[] = rawVoxels.map((voxel) => {
    const color = palette[voxel.colorIndex]!;
    return {
      x: voxel.x,
      y: voxel.y,
      z: voxel.z,
      colorIndex: voxel.colorIndex,
      color: [color[0], color[1], color[2], color[3]],
    };
  });

  return { size, voxels, palette };
}

function optionError(field: string, reason: string): never {
  throw new VoxError('VOX_INVALID', `import option ${field} ${reason}`);
}

const hexByte = (value: number): string => value.toString(16).padStart(2, '0');

const materialName = (color: RGBA): string =>
  `vox_${hexByte(color[0])}${hexByte(color[1])}${hexByte(color[2])}${hexByte(color[3])}`;

export function importVoxAsPart(bytes: Uint8Array, options: VoxPartImportOptions): VoxPartImport {
  const model = parseVox(bytes, { fallbackPalette: options.fallbackPalette });

  if (typeof options.id !== 'string' || !ID_RE.test(options.id)) optionError('id', 'must match protocol ID_RE');
  if (typeof options.name !== 'string' || options.name.length === 0) {
    optionError('name', 'must be a non-empty string');
  }
  if (typeof options.slot !== 'string' || !ID_RE.test(options.slot)) optionError('slot', 'must match protocol ID_RE');
  if (options.pivot !== undefined) {
    const pivot = options.pivot;
    if (
      !Array.isArray(pivot) ||
      pivot.length !== 3 ||
      pivot.some((value) => typeof value !== 'number' || !Number.isFinite(value))
    ) {
      optionError('pivot', 'must be three finite numbers');
    }
  }
  if (options.voxelSize !== undefined) {
    if (typeof options.voxelSize !== 'number' || !Number.isFinite(options.voxelSize) || options.voxelSize <= 0) {
      optionError('voxelSize', 'must be a positive finite number');
    }
  }
  if (options.materialByColorIndex !== undefined) {
    const overrides: unknown = options.materialByColorIndex;
    if (typeof overrides !== 'object' || overrides === null || Array.isArray(overrides)) {
      optionError('materialByColorIndex', 'must be an object');
    }
    for (const [key, value] of Object.entries(overrides as Record<string, unknown>)) {
      const parsed = /^\d+$/.test(key) ? Number(key) : Number.NaN;
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 255 || String(parsed) !== key) {
        optionError('materialByColorIndex', `key "${key}" must be an integer in 1..255`);
      }
      if (typeof value !== 'string' || !ID_RE.test(value)) {
        optionError('materialByColorIndex', `value for key "${key}" must match protocol ID_RE`);
      }
    }
  }
  if (options.defaultMaterial !== undefined) {
    if (typeof options.defaultMaterial !== 'string' || !ID_RE.test(options.defaultMaterial)) {
      optionError('defaultMaterial', 'must match protocol ID_RE');
    }
  }

  const paletteSlots: Record<string, MaterialSlotDef> = {};
  const voxels: Array<[number, number, number, string]> = [];
  for (const voxel of model.voxels) {
    const override = options.materialByColorIndex?.[voxel.colorIndex];
    const name =
      override !== undefined
        ? override
        : options.defaultMaterial !== undefined
          ? options.defaultMaterial
          : materialName(voxel.color);
    const existing = Object.hasOwn(paletteSlots, name) ? paletteSlots[name] : undefined;
    if (existing) {
      const base = existing.baseColor;
      if (
        base[0] !== voxel.color[0] ||
        base[1] !== voxel.color[1] ||
        base[2] !== voxel.color[2] ||
        base[3] !== voxel.color[3]
      ) {
        invalid(`material "${name}" maps to conflicting colors`);
      }
    } else {
      paletteSlots[name] = { baseColor: [voxel.color[0], voxel.color[1], voxel.color[2], voxel.color[3]] };
    }
    voxels.push([voxel.x, voxel.y, voxel.z, name]);
  }

  const pivot: Vec3 = options.pivot ? [options.pivot[0], options.pivot[1], options.pivot[2]] : [0, 0, 0];
  const part: PartAsset = {
    id: options.id,
    name: options.name,
    slot: options.slot,
    representations: {
      'vox-3d': {
        pivot,
        voxelSize: options.voxelSize ?? 1,
        voxels,
      },
    },
  };
  return { part, paletteSlots };
}
