import type { V2Bundle } from '@pxs-gen/protocol';

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
  }
  return value;
}

const sharedBundle: V2Bundle = {
  schemaVersion: 'pxs-gen/2.0',
  id: 'shared.hero',
  base: 'humanoid-64',
  actionLib: '2.0.0',
  palette: {
    ramps: {
      armor: ['#2f4e8a', '#4063a9', '#5078c8'],
    },
    slotRamps: {
      helmet: 'armor',
    },
    outline: 'classic_ink',
    ink: '#141414',
  },
  parts: {
    helmet: {
      id: 'shared-helmet',
      slot: 'helmet',
      raster: {
        default: {
          grid: ['3333', '.33.'],
          anchor: [1, 0],
        },
      },
    },
  },
  equipment: {
    helmet: 'shared-helmet',
  },
};

export const SHARED_BUNDLE: V2Bundle = deepFreeze(sharedBundle);
