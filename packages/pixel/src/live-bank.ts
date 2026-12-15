import type { ActionTimeline, CharacterBundle } from '@pxs-gen/protocol';

import { BankError, compileHashOf, contentHashOf, deepFreeze, sampleCompiled, timelineOf } from './bank.ts';
import type { BankStats, BankVariant, CompiledCharacterBank } from './bank.ts';
import { compilePixelCharacter, type PixelCharacter, type PixelFrame } from './compile.ts';

export class LiveCharacterBank implements CompiledCharacterBank {
  private readonly maxEntries: number;
  private readonly entries = new Map<string, PixelCharacter>();
  private bundle: CharacterBundle;
  private currentHash: string;
  private hits = 0;
  private misses = 0;
  private evictions = 0;

  constructor(bundle: CharacterBundle, options: { maxEntries: number }) {
    const { maxEntries } = options;
    if (!Number.isInteger(maxEntries) || maxEntries <= 0) {
      throw new BankError('MAX_ENTRIES', `maxEntries must be a positive integer, got ${String(maxEntries)}`);
    }
    this.maxEntries = maxEntries;
    this.bundle = deepFreeze(structuredClone(bundle));
    this.currentHash = contentHashOf(this.bundle);
  }

  get contentHash(): string {
    return this.currentHash;
  }

  // Live serves variants lazily; this is a sorted snapshot of the compiled entries, not all servable variants.
  get compileHashes(): readonly string[] {
    return [...this.entries.keys()].sort();
  }

  get stats(): BankStats {
    return {
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      size: this.entries.size,
      maxEntries: this.maxEntries,
    };
  }

  setBundle(bundle: CharacterBundle): void {
    this.bundle = deepFreeze(structuredClone(bundle));
    this.currentHash = contentHashOf(this.bundle);
    this.entries.clear();
  }

  // Map preserves insertion order; deleting and re-inserting refreshes recency.
  private resolve(variant: BankVariant | undefined): PixelCharacter {
    const compileHash = compileHashOf(this.contentHash, variant);
    const cached = this.entries.get(compileHash);
    if (cached) {
      this.entries.delete(compileHash);
      this.entries.set(compileHash, cached);
      this.hits += 1;
      return cached;
    }
    if (this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) {
        this.entries.delete(oldest);
        this.evictions += 1;
      }
    }
    this.misses += 1;
    const compiled = compilePixelCharacter(this.bundle, variant);
    this.entries.set(compileHash, compiled);
    return compiled;
  }

  getFrame(actionId: string, frameIndex: number, variant?: BankVariant): PixelFrame {
    return sampleCompiled(this.resolve(variant), actionId, frameIndex);
  }

  getTimeline(actionId: string, variant?: BankVariant): ActionTimeline {
    return timelineOf(this.bundle, actionId, variant);
  }
}
