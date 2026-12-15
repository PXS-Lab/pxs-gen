import { canonicalHash, resolveActionTimeline } from '@pxs-gen/protocol';
import type { ActionTimeline, CharacterBundle, DirectionId } from '@pxs-gen/protocol';

import { compilePixelCharacter, type PixelCharacter, type PixelFrame } from './compile.ts';

export interface BankVariant {
  facing?: DirectionId;
  hideEquipment?: boolean;
}

export interface CompiledCharacterBank {
  readonly contentHash: string;
  /** Compiled variant hashes: all baked variants, or a sorted snapshot of cached entries for lazy banks. */
  readonly compileHashes: readonly string[];
  getFrame(actionId: string, frameIndex: number, variant?: BankVariant): PixelFrame;
  getTimeline(actionId: string, variant?: BankVariant): ActionTimeline;
}

export interface BakedVariant {
  facing: DirectionId | null;
  hideEquipment: boolean;
  compileHash: string;
  character: PixelCharacter;
}

export interface BakedCharacter {
  schema: 'pxs-gen/baked/1';
  contentHash: string;
  bundle: CharacterBundle;
  variants: readonly BakedVariant[];
}

export interface BankStats {
  hits: number;
  misses: number;
  evictions: number;
  size: number;
  maxEntries: number;
}

export type BankErrorCode = 'VARIANT_MISSING' | 'FRAME_MISSING' | 'BAKED_MISMATCH' | 'MAX_ENTRIES';

export class BankError extends Error {
  readonly code: BankErrorCode;

  constructor(code: BankErrorCode, message: string) {
    super(message);
    this.name = 'BankError';
    this.code = code;
  }
}

export function contentHashOf(bundle: CharacterBundle): string {
  return canonicalHash(bundle);
}

export function compileHashOf(contentHash: string, variant: BankVariant = {}): string {
  return canonicalHash([contentHash, variant.facing ?? null, variant.hideEquipment === true]);
}

export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    if (!Object.isFrozen(value)) Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
  }
  return value;
}

export function bakeCharacter(bundle: CharacterBundle, variants: readonly BankVariant[]): BakedCharacter {
  const frozen = deepFreeze(structuredClone(bundle));
  const contentHash = contentHashOf(frozen);
  const bakedVariants: BakedVariant[] = variants.map((variant) => {
    const facing = variant.facing ?? null;
    const hideEquipment = variant.hideEquipment === true;
    return {
      facing,
      hideEquipment,
      compileHash: compileHashOf(contentHash, { facing: facing ?? undefined, hideEquipment }),
      character: compilePixelCharacter(frozen, variant),
    };
  });
  return { schema: 'pxs-gen/baked/1', contentHash, bundle: frozen, variants: bakedVariants };
}

/** The single frame lookup shared by Baked and Live banks. */
export function sampleCompiled(character: PixelCharacter, actionId: string, frameIndex: number): PixelFrame {
  if (!Object.hasOwn(character.frames, actionId)) {
    throw new BankError('FRAME_MISSING', `action "${actionId}" has no compiled frames`);
  }
  const frames = character.frames[actionId];
  if (!Number.isInteger(frameIndex) || frameIndex < 0 || frameIndex >= frames.length) {
    throw new BankError('FRAME_MISSING', `action "${actionId}" has no frame at index ${String(frameIndex)}`);
  }
  return frames[frameIndex];
}

export function timelineOf(bundle: CharacterBundle, actionId: string, variant?: BankVariant): ActionTimeline {
  return resolveActionTimeline(bundle, actionId, variant?.facing);
}

export class BakedCharacterBank implements CompiledCharacterBank {
  readonly contentHash: string;
  readonly compileHashes: readonly string[];
  private readonly bundle: CharacterBundle;
  private readonly entries: ReadonlyMap<string, BakedVariant>;

  constructor(baked: BakedCharacter) {
    if (baked.schema !== 'pxs-gen/baked/1') {
      throw new BankError('BAKED_MISMATCH', `unsupported baked schema "${String(baked.schema)}"`);
    }
    const actualContentHash = contentHashOf(baked.bundle);
    if (actualContentHash !== baked.contentHash) {
      throw new BankError('BAKED_MISMATCH', 'baked contentHash does not match its bundle');
    }
    const entries = new Map<string, BakedVariant>();
    for (const variant of baked.variants) {
      const expected = compileHashOf(baked.contentHash, {
        facing: variant.facing ?? undefined,
        hideEquipment: variant.hideEquipment,
      });
      if (variant.compileHash !== expected) {
        throw new BankError('BAKED_MISMATCH', 'baked variant compileHash does not match its content and variant');
      }
      entries.set(variant.compileHash, variant);
    }
    this.contentHash = baked.contentHash;
    this.compileHashes = [...entries.keys()];
    this.bundle = baked.bundle;
    this.entries = entries;
  }

  private resolve(variant?: BankVariant): BakedVariant {
    const compileHash = compileHashOf(this.contentHash, variant);
    const entry = this.entries.get(compileHash);
    if (!entry) {
      throw new BankError('VARIANT_MISSING', `variant ${compileHash} is not baked`);
    }
    return entry;
  }

  getFrame(actionId: string, frameIndex: number, variant?: BankVariant): PixelFrame {
    return sampleCompiled(this.resolve(variant).character, actionId, frameIndex);
  }

  getTimeline(actionId: string, variant?: BankVariant): ActionTimeline {
    this.resolve(variant);
    return timelineOf(this.bundle, actionId, variant);
  }
}
