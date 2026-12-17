import type { V2Bundle } from '@pxs-gen/protocol';

export interface ViewerSlotState {
  source: V2Bundle;
  derived: V2Bundle;
  disabled: Set<string>;
}
export function setSlotEnabled(state: ViewerSlotState, slot: string, enabled: boolean): ViewerSlotState;
