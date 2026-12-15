import type { ExtensionContext, Issue } from '@pxs-gen/protocol';
import { registerExtensionValidator } from '@pxs-gen/protocol';

export const MATTER_NAMESPACE = 'pxs.matter';

export interface MatterSubstanceDef {
  ref?: string;
  density?: number;
  hardness?: number;
  conductivity?: number;
  traits?: string[];
  [key: string]: unknown;
}

export interface PxsMatterSpec {
  materials?: Record<string, MatterSubstanceDef>;
  default?: string | MatterSubstanceDef;
  bySlot?: Record<string, string | MatterSubstanceDef>;
  /** Legacy opaque fields: validated as present-but-unread data. */
  zones?: unknown;
  note?: unknown;
  [key: string]: unknown;
}

type JsonObject = Record<string, unknown>;

const DEFAULT_CONTEXT: ExtensionContext = {
  host: 'part',
  hostId: '',
  hostObject: undefined,
  namespace: MATTER_NAMESPACE,
};

function asObject(value: unknown): JsonObject | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as JsonObject) : undefined;
}

function shapeIssue(namespace: string, path: string, message: string): Issue {
  return { code: 'EXT_SHAPE', severity: 'error', path: path ? `${namespace}.${path}` : namespace, message };
}

function validateSubstance(definition: JsonObject, path: string, namespace: string, issues: Issue[]): void {
  if (definition.ref !== undefined && typeof definition.ref !== 'string') {
    issues.push(shapeIssue(namespace, `${path}.ref`, 'ref must be a string'));
  }
  for (const field of ['density', 'hardness', 'conductivity'] as const) {
    const value = definition[field];
    if (value !== undefined && (typeof value !== 'number' || !Number.isFinite(value))) {
      issues.push(shapeIssue(namespace, `${path}.${field}`, `${field} must be a finite number`));
    }
  }
  if (
    definition.traits !== undefined &&
    (!Array.isArray(definition.traits) || !definition.traits.every((trait) => typeof trait === 'string'))
  ) {
    issues.push(shapeIssue(namespace, `${path}.traits`, 'traits must be a string array'));
  }
}

/** Returns only `EXT_SHAPE` errors at `${namespace}.<path>`; `ctx` defaults to a `part` host in `pxs.matter`. */
export function validateMatterPayload(payload: unknown, ctx: ExtensionContext = DEFAULT_CONTEXT): Issue[] {
  const namespace = ctx.namespace;
  const record = asObject(payload);
  if (!record) return [shapeIssue(namespace, '', `${namespace} must be an object`)];

  const issues: Issue[] = [];
  if (record.materials !== undefined) {
    const materials = asObject(record.materials);
    if (!materials) {
      issues.push(shapeIssue(namespace, 'materials', 'materials must be an object'));
    } else {
      for (const [key, raw] of Object.entries(materials)) {
        const definition = asObject(raw);
        if (!definition) {
          issues.push(shapeIssue(namespace, `materials.${key}`, 'materials entry must be an object'));
        } else {
          validateSubstance(definition, `materials.${key}`, namespace, issues);
        }
      }
    }
  }

  if (record.default !== undefined && typeof record.default !== 'string') {
    const definition = asObject(record.default);
    if (!definition) {
      issues.push(shapeIssue(namespace, 'default', 'default must be a string or an object'));
    } else {
      validateSubstance(definition, 'default', namespace, issues);
    }
  }

  if (record.bySlot !== undefined) {
    const bySlot = asObject(record.bySlot);
    if (!bySlot) {
      issues.push(shapeIssue(namespace, 'bySlot', 'bySlot must be an object'));
    } else {
      for (const [slot, raw] of Object.entries(bySlot)) {
        if (typeof raw === 'string') continue;
        const definition = asObject(raw);
        if (!definition) {
          issues.push(shapeIssue(namespace, `bySlot.${slot}`, 'bySlot entry must be a string or an object'));
        } else {
          validateSubstance(definition, `bySlot.${slot}`, namespace, issues);
        }
      }
    }
  }

  return issues;
}

/** Idempotent: registers the strict validator over the built-in opaque passthrough. */
export function registerMatterExtension(): void {
  registerExtensionValidator(MATTER_NAMESPACE, validateMatterPayload, { replace: true });
}
