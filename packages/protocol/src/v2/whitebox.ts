/** QA and Viewer "Whitebox" bundle using the base body and base ramps. */

import { ACTION_LIB_VERSION, BASE_ID, deepFreeze } from './constants.ts';
import type { V2Bundle } from './types.ts';

export function createHumanoid64WhiteboxBundle(): V2Bundle {
  return deepFreeze({
    schemaVersion: 'pxs-gen/2.0',
    id: BASE_ID,
    base: BASE_ID,
    actionLib: ACTION_LIB_VERSION,
    palette: {
      ramps: {},
      slotRamps: {},
      outline: 'classic_ink',
      ink: '#1c1a22',
    },
    parts: {},
    equipment: {},
  });
}
