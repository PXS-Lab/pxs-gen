import { decodeRigIndices } from './rig-codec.ts';
import type { PaletteLutSet, Rgb } from './rig-types.ts';
import type {
  ResolvedVfxFrame,
  VfxAsset,
  VfxBank,
  VfxRef,
  VfxSemanticGroup,
} from './vfx-types.ts';

const VFX_GROUPS: Readonly<Record<VfxSemanticGroup, true>> = {
  glow: true,
  core: true,
  accent: true,
  outline: true,
};
const LUT_PRESETS = ['original', 'ember', 'frost', 'forest'] as const;

const validatedBanks = new WeakMap<VfxBank, Map<string, VfxAsset>>();
const decodedAssetIndices = new WeakMap<VfxAsset, Uint8Array>();

export function getCachedVfxIndices(asset: VfxAsset): Uint8Array | undefined {
  return decodedAssetIndices.get(asset);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function invalid(path: string, message: string): never {
  throw new Error(`invalid VFX ${path}: ${message}`);
}

function readColors(value: unknown, path: string, expectedLength?: number): readonly Rgb[] {
  if (!Array.isArray(value) || value.length === 0 || (expectedLength !== undefined && value.length !== expectedLength)) {
    invalid(path, expectedLength === undefined ? 'must be a non-empty color array' : `must contain ${expectedLength} colors`);
  }
  for (let index = 0; index < value.length; index += 1) {
    const color = value[index];
    if (!Array.isArray(color) || color.length !== 3 || color.some((channel) =>
      typeof channel !== 'number' || !Number.isInteger(channel) || channel < 0 || channel > 255)) {
      invalid(`${path}[${index}]`, 'must be an RGB byte triple');
    }
  }
  return value as readonly Rgb[];
}

function readLuts(value: unknown, paletteLength: number): PaletteLutSet {
  if (!isRecord(value)) invalid('asset.strip.luts', 'must be an object');
  for (const preset of LUT_PRESETS) {
    if (!Object.hasOwn(value, preset)) invalid(`asset.strip.luts.${preset}`, 'is required');
  }
  for (const [preset, lut] of Object.entries(value)) {
    readColors(lut, `asset.strip.luts.${preset}`, paletteLength);
  }
  return value as PaletteLutSet;
}

function validateAsset(value: unknown): VfxAsset {
  if (!isRecord(value)) invalid('asset', 'must be an object');
  if (value.schemaVersion !== 'vfx-asset/1') invalid('asset.schemaVersion', 'must equal "vfx-asset/1"');
  if (typeof value.id !== 'string' || value.id.length === 0) invalid('asset.id', 'must be a non-empty string');
  if (typeof value.label !== 'string' || value.label.length === 0) invalid('asset.label', 'must be a non-empty string');
  if (typeof value.frameDurationMs !== 'number' || !Number.isFinite(value.frameDurationMs) || value.frameDurationMs <= 0) {
    invalid('asset.frameDurationMs', 'must be a positive finite number');
  }
  if (typeof value.loop !== 'boolean') invalid('asset.loop', 'must be a boolean');
  if (typeof value.cell !== 'number' || !Number.isInteger(value.cell) || value.cell <= 0) {
    invalid('asset.cell', 'must be a positive integer');
  }
  const strip = value.strip;
  if (!isRecord(strip)) invalid('asset.strip', 'must be an object');
  if (strip.codec !== 'rle-b64/1') invalid('asset.strip.codec', 'must equal "rle-b64/1"');
  if (typeof strip.width !== 'number' || !Number.isInteger(strip.width) || strip.width <= 0 || strip.width % value.cell !== 0) {
    invalid('asset.strip.width', 'must be a positive multiple of asset.cell');
  }
  if (strip.height !== value.cell) invalid('asset.strip.height', 'must equal asset.cell');
  const palette = readColors(strip.palette, 'asset.strip.palette');
  if (typeof strip.transparentIndex !== 'number' || !Number.isInteger(strip.transparentIndex)
    || strip.transparentIndex < 0 || strip.transparentIndex >= palette.length) {
    invalid('asset.strip.transparentIndex', 'must index the palette');
  }
  if (!Array.isArray(strip.groups) || strip.groups.some((group) =>
    typeof group !== 'string' || VFX_GROUPS[group as VfxSemanticGroup] !== true)) {
    invalid('asset.strip.groups', 'contains an unknown semantic group');
  }
  readLuts(strip.luts, palette.length);
  if (typeof strip.indices !== 'string') invalid('asset.strip.indices', 'must be a string');
  const indices = decodeRigIndices({ indices: strip.indices, codec: 'rle-b64/1' }, strip.width * strip.height);
  for (const index of indices) {
    if (index >= palette.length) invalid('asset.strip.indices', 'contains an index outside the palette');
  }
  const asset = value as unknown as VfxAsset;
  decodedAssetIndices.set(asset, indices);
  return asset;
}

function readPoint(value: unknown, path: string): { x: number; y: number } {
  if (!isRecord(value) || typeof value.x !== 'number' || !Number.isFinite(value.x)
    || typeof value.y !== 'number' || !Number.isFinite(value.y)) {
    invalid(path, 'must contain finite x/y numbers');
  }
  return value as { x: number; y: number };
}

function validateRef(value: unknown): VfxRef {
  if (!isRecord(value)) invalid('ref', 'must be an object');
  if (typeof value.vfxId !== 'string' || value.vfxId.length === 0) invalid('ref.vfxId', 'must be a non-empty string');
  if (value.layer !== 'back' && value.layer !== 'front') invalid('ref.layer', 'must be "back" or "front"');
  if (typeof value.triggerFrame !== 'number' || !Number.isInteger(value.triggerFrame) || value.triggerFrame < 0) {
    invalid('ref.triggerFrame', 'must be a non-negative integer');
  }
  if (value.endFrame !== undefined && (typeof value.endFrame !== 'number' || !Number.isInteger(value.endFrame)
    || value.endFrame < value.triggerFrame)) {
    invalid('ref.endFrame', 'must be an integer greater than or equal to triggerFrame');
  }
  if (value.offset !== undefined) readPoint(value.offset, 'ref.offset');
  if (value.anchor !== undefined && typeof value.anchor !== 'string') readPoint(value.anchor, 'ref.anchor');
  return value as unknown as VfxRef;
}

export function resolveActiveVfx(
  vfxBank: VfxBank | undefined,
  _actionId: string,
  frameIndex: number,
  direction: string,
  vfxRefs: readonly VfxRef[] = [],
): ResolvedVfxFrame[] {
  if (vfxBank === undefined || vfxRefs.length === 0) return [];
  if (!isRecord(vfxBank) || vfxBank.schemaVersion !== 'vfx-bank/1' || !isRecord(vfxBank.assets)) {
    invalid('bank', 'must use schemaVersion "vfx-bank/1" with an assets object');
  }
  let assets = validatedBanks.get(vfxBank);
  if (assets === undefined) {
    const validated = new Map<string, VfxAsset>();
    for (const [id, asset] of Object.entries(vfxBank.assets)) validated.set(id, validateAsset(asset));
    validatedBanks.set(vfxBank, validated);
    assets = validated;
  }
  const refs = vfxRefs.map(validateRef);
  const resolved: ResolvedVfxFrame[] = [];
  for (const ref of refs) {
    if (frameIndex < ref.triggerFrame || (ref.endFrame !== undefined && frameIndex > ref.endFrame)) continue;
    const asset = assets.get(ref.vfxId);
    if (asset === undefined) continue;
    const frameCount = asset.strip.width / asset.cell;
    const localFrame = frameIndex - ref.triggerFrame;
    const assetFrame = asset.loop ? localFrame % frameCount : Math.min(localFrame, frameCount - 1);
    resolved.push({
      asset,
      frameIndex: assetFrame,
      layer: ref.layer,
      offset: ref.offset ?? { x: 0, y: 0 },
      ...(ref.anchor === undefined ? {} : { anchor: ref.anchor }),
      mirrored: direction === 'L' || direction === 'W' || direction === 'SW' || direction === 'NW',
    });
  }
  return resolved;
}
