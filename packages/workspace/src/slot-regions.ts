import type { EquipmentSlot } from '@pxs-gen/protocol';

/** Inclusive canvas-pixel rectangle: x0/y0 through x1/y1. */
export interface SlotRegion {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Fixed inclusive slot regions for the closed equipment vocabulary. */
export const SLOT_REGIONS: Readonly<Record<EquipmentSlot, SlotRegion>> = Object.freeze({
  hair: Object.freeze({ x0: 21, y0: 14, x1: 43, y1: 39 }),
  helmet: Object.freeze({ x0: 20, y0: 12, x1: 44, y1: 39 }),
  chest: Object.freeze({ x0: 23, y0: 32, x1: 40, y1: 42 }),
  arms_gear: Object.freeze({ x0: 18, y0: 36, x1: 46, y1: 45 }),
  legs_gear: Object.freeze({ x0: 23, y0: 41, x1: 40, y1: 49 }),
  cape: Object.freeze({ x0: 8, y0: 24, x1: 25, y1: 49 }),
  weapon: Object.freeze({ x0: 40, y0: 12, x1: 63, y1: 49 }),
  offhand: Object.freeze({ x0: 0, y0: 22, x1: 21, y1: 48 }),
});
