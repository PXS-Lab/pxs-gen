/** Shared runtime type guard for plain record values at JSON-RPC / DOM boundaries. */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
