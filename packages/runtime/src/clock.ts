import { RuntimeError } from './index.ts';

export interface AdvanceResult {
  ticks: number;
  pendingMs: number;
}

export interface FixedStepClock {
  readonly fixedDtMs: number;
  readonly maxSubsteps: number;
  readonly pendingMs: number;
  advance(deltaMs: number, tick: () => void): AdvanceResult;
}

export function createFixedStepClock(fixedDtMs: number, maxSubsteps = 8): FixedStepClock {
  if (!Number.isInteger(fixedDtMs) || fixedDtMs <= 0) {
    throw new RuntimeError('FIXED_DT', 'fixedDtMs must be a positive integer');
  }
  if (!Number.isInteger(maxSubsteps) || maxSubsteps <= 0) {
    throw new RuntimeError('FIXED_DT', 'maxSubsteps must be a positive integer');
  }
  let pendingMs = 0;
  return {
    fixedDtMs,
    maxSubsteps,
    get pendingMs(): number {
      return pendingMs;
    },
    advance(deltaMs: number, tick: () => void): AdvanceResult {
      if (typeof deltaMs !== 'number' || !Number.isFinite(deltaMs) || deltaMs < 0) {
        throw new RuntimeError('DELTA_INVALID', 'deltaMs must be a finite number >= 0');
      }
      pendingMs += deltaMs;
      let ticks = 0;
      while (pendingMs >= fixedDtMs && ticks < maxSubsteps) {
        pendingMs -= fixedDtMs;
        ticks += 1;
        tick();
      }
      return { ticks, pendingMs };
    },
  };
}
