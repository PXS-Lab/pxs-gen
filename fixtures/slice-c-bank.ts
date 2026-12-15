import { bakeCharacter, type BankVariant } from '../packages/pixel/src/bank.ts';
import { SHARED_BUNDLE } from './shared-character.ts';

export const SLICE_C_BANK_VARIANTS: readonly BankVariant[] = [
  {},
  { facing: 'e' },
  { facing: 'w' },
  { hideEquipment: true },
];

export const SLICE_C_BAKED = bakeCharacter(SHARED_BUNDLE, SLICE_C_BANK_VARIANTS);
