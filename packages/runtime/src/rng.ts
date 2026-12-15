import { canonicalHash } from '@pxs-gen/protocol';
import { RuntimeError } from './index.ts';

export interface Rng {
  readonly state: number;
  random(): number;
}

const UINT32 = 0x100000000;

function seedToState(seed: number | string): number {
  if (typeof seed === 'number' && Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff) {
    return seed >>> 0;
  }
  return Number.parseInt(canonicalHash(seed).slice(0, 8), 16) >>> 0;
}

/**
 * mulberry32 over a 32-bit state. `gate`, when supplied, refuses draws outside
 * a permitted window (the runtime passes a tick gate).
 */
export function createRng(seed: number | string, gate?: () => boolean): Rng {
  let state = seedToState(seed);
  return {
    get state(): number {
      return state;
    },
    random(): number {
      if (gate && !gate()) throw new RuntimeError('RNG_OUTSIDE_TICK', 'random() is only allowed during step()');
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / UINT32;
    },
  };
}
