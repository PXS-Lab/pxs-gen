/**
 * Canonical JSON serialization with deterministic key ordering.
 * Stable across JS engines; not a security boundary.
 */

function stringify(value: unknown, inArray: boolean): string | undefined {
  if (value === null) return 'null';
  switch (typeof value) {
    case 'string':
      return JSON.stringify(value);
    case 'number':
      return JSON.stringify(value);
    case 'boolean':
      return value ? 'true' : 'false';
    case 'undefined':
    case 'function':
    case 'symbol':
      return inArray ? 'null' : undefined;
    case 'bigint':
      // Unquoted decimal with an `n` suffix cannot be produced by any JSON string, number, object or array.
      return `${value.toString()}n`;
    case 'object': {
      if (Array.isArray(value)) {
        const entries: string[] = [];
        for (let index = 0; index < value.length; index += 1) {
          entries.push(stringify(value[index], true) ?? 'null');
        }
        return `[${entries.join(',')}]`;
      }
      const record = value as Record<string, unknown>;
      const keys = Object.keys(record).sort();
      const parts: string[] = [];
      for (const key of keys) {
        const serialized = stringify(record[key], false);
        if (serialized === undefined) continue;
        parts.push(`${JSON.stringify(key)}:${serialized}`);
      }
      return `{${parts.join(',')}}`;
    }
    default:
      return inArray ? 'null' : undefined;
  }
}

export function canonicalStringify(value: unknown): string {
  return stringify(value, false) ?? 'null';
}
