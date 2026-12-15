/**
 * Namespaced extension boundary.
 *
 * Backend-specific data reaches the protocol only through `extensions[namespace]`.
 * A validator inspects shape and never executes behavior: core never calls into an
 * extension, so a payload can be dropped without changing core semantics.
 */

import type { DirectionId, RGBA } from './types.ts';
import { ID_RE } from './validate.ts';
import type { Issue, ValidationMode } from './validate.ts';

export type ExtensionHost = 'rig' | 'palette' | 'part' | 'action' | 'clip';

export interface ExtensionContext {
  host: ExtensionHost;
  hostId: string;
  hostObject: unknown;
  namespace: string;
}

export type ExtensionValidator = (payload: unknown, ctx: ExtensionContext) => Issue[];

/** 2D projection metrics and ordered draw batches; never meaningful to a voxel backend. */
export interface PxsRig2DExtension {
  defaultProjection: { cellWidth: number; cellHeight: number; groundY: number; pixelsPerUnit: number };
  batches: RenderBatch2DDef[];
  /** Horizontal visual mirror per facing; logical sockets are never flipped. */
  facingMirrors?: Partial<Record<DirectionId, boolean>>;
}

export interface RenderBatch2DDef {
  id: string;
  slots: string[];
  outlinePolicy?: 'inherit' | 'separate' | 'none';
  squareBottomCorners?: boolean;
  clipRule?: {
    targetSlot: string;
    edge: 'top' | 'bottom';
    disableWhenTargetOverridden?: boolean;
  };
}

/** 2D shading: explicit ink, outline style and optional authored ramps. */
export interface PxsShading2DExtension {
  ink?: RGBA;
  defaultOutlineStyle?: 'classic_ink' | 'sel_out_unified' | 'sticker_unified';
  slotRamps?: Record<string, ColorRamp>;
}

export interface ColorRamp {
  dark: RGBA;
  mid: RGBA;
  light: RGBA;
  outline?: RGBA;
  deep?: RGBA;
  highlight?: RGBA;
}

/** One grid symbol: either ink or a material slot at a ramp shade. */
export interface Pxs2DSymbolDef {
  kind?: 'ink' | 'color';
  slot?: string;
  shade?: number;
  rgba?: RGBA;
}

export interface Pxs2DVariant {
  anchor?: [number, number];
  grid: string[];
}

/** 2D part geometry payload stored under `PartAsset.representations['pxs-2d']`. */
export interface Pxs2DRepresentation {
  anchor?: [number, number];
  symbols?: Record<string, Pxs2DSymbolDef>;
  grid?: string[];
  noOutline?: boolean;
  /** Squares this part's bottom silhouette corners; the batch flag is the default. */
  squareBottomCorners?: boolean;
  variants?: Record<string, Pxs2DVariant>;
}

/** 3D PBR parameters; omitting them renders flat from `baseColor`. */
export interface PxsPbr3DExtension {
  defaultShading?: 'flat' | 'pbr';
  silhouetteOutline?: boolean;
  slotParams?: Record<string, { roughness?: number; metallic?: number; emissive?: RGBA }>;
}

export interface PxsRig3DExtension {
  transparentSortOrder?: string[];
}

export const BUILTIN_EXTENSION_NAMESPACES: readonly ['pxs.shading2d', 'pxs.rig2d', 'pxs.pbr', 'pxs.rig3d', 'pxs.matter'] =
  Object.freeze(['pxs.shading2d', 'pxs.rig2d', 'pxs.pbr', 'pxs.rig3d', 'pxs.matter'] as const);

const BUILTIN_NAMESPACES: ReadonlySet<string> = new Set(BUILTIN_EXTENSION_NAMESPACES);

const OUTLINE_STYLES = ['classic_ink', 'sel_out_unified', 'sticker_unified'];

type Json = Record<string, unknown>;

const asObject = (value: unknown): Json | undefined =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : undefined;

const isNumberArray = (value: unknown, length: number): boolean =>
  Array.isArray(value) &&
  value.length === length &&
  value.every((entry) => typeof entry === 'number' && Number.isFinite(entry));

const isRGBA = (value: unknown): boolean => isNumberArray(value, 4);

/** A payload issue is reported at `<namespace>.<path>`. */
function shapeIssue(namespace: string, path: string, message: string): Issue {
  return { code: 'EXT_SHAPE', severity: 'error', path: path ? `${namespace}.${path}` : namespace, message };
}

function requireProjection(payload: Json, issues: Issue[], namespace: string): void {
  const projection = asObject(payload.defaultProjection);
  if (!projection) {
    issues.push(shapeIssue(namespace, 'defaultProjection', 'pxs.rig2d requires defaultProjection'));
    return;
  }
  for (const field of ['cellWidth', 'cellHeight', 'groundY', 'pixelsPerUnit'] as const) {
    const value = projection[field];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      issues.push(shapeIssue(namespace, `defaultProjection.${field}`, `${field} must be a finite number`));
      continue;
    }
    if (field === 'cellWidth' || field === 'cellHeight') {
      if (!Number.isInteger(value) || value <= 0) {
        issues.push(shapeIssue(namespace, `defaultProjection.${field}`, `${field} must be a positive integer`));
      }
      continue;
    }
    if (field === 'groundY') {
      if (!Number.isInteger(value)) {
        issues.push(shapeIssue(namespace, `defaultProjection.${field}`, `${field} must be an integer`));
      }
      continue;
    }
    if (value <= 0) {
      issues.push(shapeIssue(namespace, `defaultProjection.${field}`, `${field} must be positive`));
    }
  }
}

function requireBatches(payload: Json, issues: Issue[], namespace: string): void {
  if (!Array.isArray(payload.batches)) {
    issues.push(shapeIssue(namespace, 'batches', 'pxs.rig2d requires a batches array'));
    return;
  }
  for (const [index, batch] of payload.batches.entries()) {
    const record = asObject(batch);
    if (!record || typeof record.id !== 'string' || record.id.length === 0) {
      issues.push(shapeIssue(namespace, `batches.${index}`, 'batch requires a non-empty string id'));
      continue;
    }
    if (!Array.isArray(record.slots) || !record.slots.every((slot) => typeof slot === 'string')) {
      issues.push(shapeIssue(namespace, `batches.${index}.slots`, 'batch slots must be a string array'));
    }
    if (
      record.outlinePolicy !== undefined &&
      (typeof record.outlinePolicy !== 'string' || !['inherit', 'separate', 'none'].includes(record.outlinePolicy))
    ) {
      issues.push(shapeIssue(namespace, `batches.${index}.outlinePolicy`, 'outlinePolicy must be inherit, separate or none'));
    }
    if (record.squareBottomCorners !== undefined && typeof record.squareBottomCorners !== 'boolean') {
      issues.push(shapeIssue(namespace, `batches.${index}.squareBottomCorners`, 'squareBottomCorners must be a boolean'));
    }
    const clipRule = asObject(record.clipRule);
    if (record.clipRule !== undefined) {
      if (
        !clipRule ||
        typeof clipRule.targetSlot !== 'string' ||
        clipRule.targetSlot.length === 0 ||
        typeof clipRule.edge !== 'string' ||
        !['top', 'bottom'].includes(clipRule.edge)
      ) {
        issues.push(shapeIssue(namespace, `batches.${index}.clipRule`, 'clipRule requires targetSlot and an edge of top|bottom'));
      }
      if (
        clipRule &&
        clipRule.disableWhenTargetOverridden !== undefined &&
        typeof clipRule.disableWhenTargetOverridden !== 'boolean'
      ) {
        issues.push(
          shapeIssue(
            namespace,
            `batches.${index}.clipRule.disableWhenTargetOverridden`,
            'disableWhenTargetOverridden must be a boolean',
          ),
        );
      }
    }
  }
}

const BUILTIN_VALIDATORS: Record<string, ExtensionValidator> = {
  'pxs.rig2d': (payload, ctx) => {
    const issues: Issue[] = [];
    const record = asObject(payload);
    if (!record) return [shapeIssue(ctx.namespace, '', 'pxs.rig2d must be an object')];
    requireProjection(record, issues, ctx.namespace);
    requireBatches(record, issues, ctx.namespace);
    if (record.facingMirrors !== undefined && !asObject(record.facingMirrors)) {
      issues.push(shapeIssue(ctx.namespace, 'facingMirrors', 'facingMirrors must be an object'));
    }
    for (const [direction, mirror] of Object.entries(asObject(record.facingMirrors) ?? {})) {
      if (typeof mirror === 'boolean') continue;
      issues.push(shapeIssue(ctx.namespace, `facingMirrors.${direction}`, 'facingMirrors values must be booleans'));
    }
    return issues;
  },
  'pxs.shading2d': (payload, ctx) => {
    const issues: Issue[] = [];
    const record = asObject(payload);
    if (!record) return [shapeIssue(ctx.namespace, '', 'pxs.shading2d must be an object')];
    if (record.ink !== undefined && !isRGBA(record.ink)) {
      issues.push(shapeIssue(ctx.namespace, 'ink', 'ink must be an RGBA tuple'));
    }
    if (
      record.defaultOutlineStyle !== undefined &&
      (typeof record.defaultOutlineStyle !== 'string' || !OUTLINE_STYLES.includes(record.defaultOutlineStyle))
    ) {
      issues.push(
        shapeIssue(ctx.namespace, 'defaultOutlineStyle', `defaultOutlineStyle must be one of ${OUTLINE_STYLES.join(', ')}`),
      );
    }
    if (record.slotRamps !== undefined && !asObject(record.slotRamps)) {
      issues.push(shapeIssue(ctx.namespace, 'slotRamps', 'slotRamps must be an object'));
    }
    for (const [slot, ramp] of Object.entries(asObject(record.slotRamps) ?? {})) {
      const tiers = asObject(ramp) ?? {};
      for (const tier of ['dark', 'mid', 'light'] as const) {
        if (!isRGBA(tiers[tier])) issues.push(shapeIssue(ctx.namespace, `slotRamps.${slot}.${tier}`, `${tier} must be an RGBA tuple`));
      }
      for (const tier of ['outline', 'deep', 'highlight'] as const) {
        if (tiers[tier] === undefined || isRGBA(tiers[tier])) continue;
        issues.push(shapeIssue(ctx.namespace, `slotRamps.${slot}.${tier}`, `${tier} must be an RGBA tuple`));
      }
    }
    return issues;
  },
  'pxs.pbr': (payload, ctx) => {
    const record = asObject(payload);
    if (!record) return [shapeIssue(ctx.namespace, '', 'pxs.pbr must be an object')];
    const issues: Issue[] = [];
    if (
      record.defaultShading !== undefined &&
      (typeof record.defaultShading !== 'string' || !['flat', 'pbr'].includes(record.defaultShading))
    ) {
      issues.push(shapeIssue(ctx.namespace, 'defaultShading', 'defaultShading must be flat or pbr'));
    }
    if (record.silhouetteOutline !== undefined && typeof record.silhouetteOutline !== 'boolean') {
      issues.push(shapeIssue(ctx.namespace, 'silhouetteOutline', 'silhouetteOutline must be a boolean'));
    }
    if (record.slotParams !== undefined) {
      const slotParams = asObject(record.slotParams);
      if (!slotParams) {
        issues.push(shapeIssue(ctx.namespace, 'slotParams', 'slotParams must be an object'));
      } else {
        for (const [slot, rawParams] of Object.entries(slotParams)) {
          const params = asObject(rawParams);
          if (!params) {
            issues.push(shapeIssue(ctx.namespace, `slotParams.${slot}`, 'slotParams entry must be an object'));
            continue;
          }
          for (const field of ['roughness', 'metallic'] as const) {
            const value = params[field];
            if (value !== undefined && (typeof value !== 'number' || !Number.isFinite(value))) {
              issues.push(shapeIssue(ctx.namespace, `slotParams.${slot}.${field}`, `${field} must be a finite number`));
            }
          }
          if (params.emissive !== undefined && !isRGBA(params.emissive)) {
            issues.push(shapeIssue(ctx.namespace, `slotParams.${slot}.emissive`, 'emissive must be an RGBA tuple'));
          }
        }
      }
    }
    return issues;
  },
  'pxs.rig3d': (payload, ctx) => {
    const record = asObject(payload);
    if (!record) return [shapeIssue(ctx.namespace, '', 'pxs.rig3d must be an object')];
    const order = record.transparentSortOrder;
    if (order === undefined) return [];
    if (!Array.isArray(order) || !order.every((entry) => typeof entry === 'string')) {
      return [shapeIssue(ctx.namespace, 'transparentSortOrder', 'transparentSortOrder must be a string array')];
    }
    return [];
  },
  // Matter is opaque: anything JSON-serializable passes, and nothing reads it back.
  'pxs.matter': () => [],
};

const validators = new Map<string, ExtensionValidator>(Object.entries(BUILTIN_VALIDATORS));

export interface RegisterExtensionValidatorOptions {
  replace?: boolean;
}

export function registerExtensionValidator(
  namespace: string,
  validator: ExtensionValidator,
  options?: RegisterExtensionValidatorOptions,
): void {
  if (!ID_RE.test(namespace)) throw new Error(`extension namespace "${namespace}" does not match ${String(ID_RE)}`);
  if (!options?.replace && validators.has(namespace)) {
    throw new Error(`duplicate extension validator for namespace "${namespace}"`);
  }
  validators.set(namespace, validator);
}

export function verdictOf(namespace: string): 'valid_builtin' | 'valid_registered' | 'unknown_preserved' {
  if (BUILTIN_NAMESPACES.has(namespace)) return 'valid_builtin';
  if (validators.has(namespace)) return 'valid_registered';
  return 'unknown_preserved';
}

export interface ExtensionValidation {
  issues: Issue[];
  valid: boolean;
}

export function validateExtensionNamespace(
  host: { id: string; extensions?: Record<string, unknown> },
  kind: ExtensionHost,
  namespace: string,
  mode: ValidationMode = 'lenient',
): ExtensionValidation {
  const extensions = asObject(host.extensions) ?? {};
  if (!Object.prototype.hasOwnProperty.call(extensions, namespace)) return { issues: [], valid: false };
  const validator = validators.get(namespace);
  if (!validator) {
    return {
      valid: false,
      issues: [
        {
          code: 'unknown_preserved',
          severity: mode === 'strict' ? 'error' : 'warning',
          path: `${kind}.extensions["${namespace}"]`,
          message: `extension namespace "${namespace}" is preserved but not validated`,
        },
      ],
    };
  }
  const issues = validator(extensions[namespace], { host: kind, hostId: host.id, hostObject: host, namespace });
  return { issues, valid: !issues.some((issue) => issue.severity === 'error') };
}

export function validateExtensions(
  host: { id: string; extensions?: Record<string, unknown> },
  kind: ExtensionHost,
  mode: ValidationMode = 'lenient',
): Issue[] {
  const issues: Issue[] = [];
  for (const namespace of Object.keys(asObject(host.extensions) ?? {})) {
    issues.push(...validateExtensionNamespace(host, kind, namespace, mode).issues);
  }
  return issues;
}
