import { canonicalHash } from '@pxs-gen/protocol';
import type { RuntimeEvent } from './index.ts';

export interface EventLog {
  readonly eventHash: string;
  readonly lastOrdinal: number;
  emit(record: Omit<RuntimeEvent, 'ordinal'>): RuntimeEvent;
  drain(): RuntimeEvent[];
}

/** Per-runtime event log: 1-based ordinals and an incremental chain digest independent of draining. */
export function createEventLog(): EventLog {
  let ordinal = 0;
  let eventHash = canonicalHash([]);
  const undrained: RuntimeEvent[] = [];
  return {
    get eventHash(): string {
      return eventHash;
    },
    get lastOrdinal(): number {
      return ordinal;
    },
    emit(record: Omit<RuntimeEvent, 'ordinal'>): RuntimeEvent {
      ordinal += 1;
      const event: RuntimeEvent = { ordinal, ...record };
      eventHash = canonicalHash([eventHash, event]);
      undrained.push(event);
      return event;
    },
    drain(): RuntimeEvent[] {
      return undrained.splice(0, undrained.length);
    },
  };
}
