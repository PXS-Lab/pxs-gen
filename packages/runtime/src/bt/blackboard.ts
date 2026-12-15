import { BtError } from './types.ts';
import type { Blackboard, BtJson } from './types.ts';

export type BtScope = 'persistent' | 'episode';

function cloneJsonValue(value: unknown, stack: Set<object>, path: string): BtJson {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return value;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new BtError('BT_BLACKBOARD_VALUE', `${path} must be a finite number`);
    return Object.is(value, -0) ? 0 : value;
  }
  if (Array.isArray(value)) {
    if (stack.has(value)) throw new BtError('BT_BLACKBOARD_VALUE', `${path} contains a cycle`);
    stack.add(value);
    const out: BtJson[] = [];
    for (let index = 0; index < value.length; index += 1) {
      if (!(index in value)) throw new BtError('BT_BLACKBOARD_VALUE', `${path}[${index}] is not JSON`);
      out.push(cloneJsonValue(value[index], stack, `${path}[${index}]`));
    }
    stack.delete(value);
    return out;
  }
  if (typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      throw new BtError('BT_BLACKBOARD_VALUE', `${path} must be a JSON value`);
    }
    if (stack.has(value)) throw new BtError('BT_BLACKBOARD_VALUE', `${path} contains a cycle`);
    stack.add(value);
    const record = value as Record<string, unknown>;
    const out: { [key: string]: BtJson } = {};
    for (const key of Object.keys(record)) {
      Object.defineProperty(out, key, {
        value: cloneJsonValue(record[key], stack, `${path}.${key}`),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    stack.delete(value);
    return out;
  }
  throw new BtError('BT_BLACKBOARD_VALUE', `${path} is not a JSON value`);
}

export function cloneBtJson(value: unknown, path = 'value'): BtJson {
  return cloneJsonValue(value, new Set(), path);
}

export function isBtJson(value: unknown): value is BtJson {
  try {
    cloneJsonValue(value, new Set(), 'value');
    return true;
  } catch {
    return false;
  }
}

function copyScope(scope: Map<string, BtJson>): Record<string, BtJson> {
  const record: Record<string, BtJson> = {};
  for (const key of [...scope.keys()].sort()) {
    Object.defineProperty(record, key, {
      value: cloneBtJson(scope.get(key)),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return record;
}

export function createBlackboard(): Blackboard {
  const persistent = new Map<string, BtJson>();
  const episode = new Map<string, BtJson>();
  const mapOf = (scope: BtScope): Map<string, BtJson> => (scope === 'persistent' ? persistent : episode);
  return {
    get(scope: BtScope, key: string): BtJson | undefined {
      const map = mapOf(scope);
      if (!map.has(key)) return undefined;
      return cloneBtJson(map.get(key));
    },
    set(scope: BtScope, key: string, value: BtJson): void {
      if (typeof key !== 'string') throw new BtError('BT_BLACKBOARD_VALUE', 'blackboard key must be a string');
      mapOf(scope).set(key, cloneBtJson(value, `blackboard.${scope}.${key}`));
    },
    snapshot(): { persistent: Record<string, BtJson>; episode: Record<string, BtJson> } {
      return { persistent: copyScope(persistent), episode: copyScope(episode) };
    },
    resetEpisode(): void {
      episode.clear();
    },
  };
}
