import type { BehaviorTreeSpec } from '@pxs-gen/runtime';

import { SHARED_BUNDLE } from './shared-character.ts';

export const SIMULATOR_BUNDLE = SHARED_BUNDLE;

export const SIMULATOR_TREE: BehaviorTreeSpec = {
  schema: 'pxs-gen/bt/1',
  id: 'simulator.default',
  root: {
    id: 'root.sequence',
    type: 'sequence',
    children: [
      {
        id: 'action.greet',
        type: 'play_action',
        params: { action: 'greet' },
        waitForCompletion: true,
      },
      {
        id: 'emit.done',
        type: 'emit',
        params: { event: 'action_end', payload: { source: 'simulator' } },
      },
    ],
  },
};
