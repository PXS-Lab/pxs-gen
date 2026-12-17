/**
 * Total, closed-field validation for pxs-gen/2.0 bundles and extensions.
 */

import {
  ACTION_LIB_VERSION,
  BASE_ID,
  BODY_SLOTS,
  CANVAS_SIZE,
  EQUIPMENT_SLOTS,
  GENERIC_VFX_IDS,
  GROUND_Y,
  LAYER_GROUPS,
  POSE_VARIANTS,
  PRESET_ACTION_IDS,
} from './constants.ts';
import { HUMANOID_64_BASE } from './base.ts';
import type {
  CharacterSlot,
  GenericVfxId,
  Humanoid64Base,
  LayerGroup,
} from './types.ts';

export interface V2Issue {
  code: V2IssueCode;
  severity: 'error' | 'warning';
  path: string;
  message: string;
  details?: Readonly<Record<string, unknown>>;
}

export type V2IssueCode =
  | 'V2_SCHEMA_REQUIRED' | 'V2_SCHEMA_UNSUPPORTED' | 'V2_BASE_UNKNOWN'
  | 'V2_ACTIONLIB_UNSUPPORTED' | 'V2_FIELD_FORBIDDEN' | 'V2_FIELD_MISSING'
  | 'V2_ID_INVALID' | 'V2_LIMIT_EXCEEDED' | 'V2_SLOT_UNKNOWN'
  | 'V2_PART_SLOT_MISMATCH' | 'V2_PART_UNRESOLVED' | 'V2_PART_DUPLICATE'
  | 'V2_RASTER_INVALID' | 'V2_ANCHOR_INVALID' | 'V2_PALETTE_INVALID'
  | 'V2_HIDE_INVALID' | 'V2_VFX_UNKNOWN' | 'V2_POSE_UNKNOWN'
  | 'V2_ACTION_DUPLICATE' | 'V2_ACTION_INVALID' | 'V2_FRAME_INVALID'
  | 'V2_LAYER_UNKNOWN' | 'V2_POSE_MISSING';

export interface V2ValidationResult {
  ok: boolean;
  issues: readonly V2Issue[];
}

export interface ActionExtensionValidationContext {
  readonly presetIds?: readonly string[];
  readonly extensionIds?: readonly string[];
}

export class V2ValidationError extends Error {
  readonly issues: readonly V2Issue[];

  constructor(issues: readonly V2Issue[], message?: string) {
    const errors = issues.filter((issue) => issue.severity === 'error');
    super(message ?? `V2 validation failed: ${errors.length} error(s)`);
    this.name = 'V2ValidationError';
    this.issues = issues;
  }
}

type JsonRecord = Record<string, unknown>;

const ID_RE = /^[a-z0-9][a-z0-9_.-]{0,63}$/;
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

const BODY_SET = new Set<string>(BODY_SLOTS);
const EQUIPMENT_SET = new Set<string>(EQUIPMENT_SLOTS);
const CHARACTER_SET = new Set<string>([...BODY_SLOTS, ...EQUIPMENT_SLOTS]);
const LAYER_SET = new Set<string>(LAYER_GROUPS);
const POSE_SET = new Set<string>(POSE_VARIANTS);
const VFX_SET = new Set<string>(GENERIC_VFX_IDS);
const DIGIT_SET = new Set<string>(['1', '2', '3', '4', '5', '6']);
const RESERVED_RAMP_SET = new Set<string>([
  'body_primary', 'body_shadow', 'body_skin', 'body_skin_shadow', 'vfx',
]);
const MATERIAL_NAMES = new Set<string>([
  'skin', 'hair', 'metal', 'wood', 'cloth', 'under', 'trim', 'accent', 'gem', 'glow', 'vfx', 'beta',
]);
const LETTER_MATERIALS: Readonly<Record<string, string>> = {
  s: 'skin', S: 'skin',
  h: 'hair', H: 'hair',
  m: 'metal', M: 'metal',
  w: 'wood', W: 'wood',
  c: 'cloth', C: 'cloth',
  u: 'under', U: 'under',
  t: 'trim', T: 'trim',
  a: 'accent', A: 'accent',
  g: 'gem', G: 'gem',
  o: 'glow', O: 'glow',
  v: 'vfx', V: 'vfx',
  b: 'beta', B: 'beta',
};
export const FRAME_KEYS = new Set(['durationMs', 'layers']);
export const TRANSFORM_KEYS = new Set(['dx', 'dy', 'variant', 'hidden', 'partOverride']);
export const LAYER_VARIANT_WHITELIST: Readonly<Record<LayerGroup, readonly string[]>> = {
  head: ['default'],
  torso: ['default'],
  legs: ['default', 'walk_a', 'pass_a', 'walk_b', 'pass_b', 'strike'],
  arms: ['default', 'walk_a', 'walk_b', 'windup', 'strike', 'follow', 'thrust', 'guard_low', 'upward'],
  bust: ['default', 'follow', 'walk_a', 'walk_b', 'strike'],
  cape: POSE_VARIANTS,
  offhand: POSE_VARIANTS,
  weapon: POSE_VARIANTS,
  vfx: POSE_VARIANTS,
};
const JOINT_IDS = [
  'neck', 'shoulder_l', 'shoulder_r', 'elbow_l', 'elbow_r',
  'hip_l', 'hip_r', 'knee_l', 'knee_r',
] as const;

function hasOwn(record: JsonRecord, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pointer(base: string, segment: string | number): string {
  const escaped = String(segment).replace(/~/g, '~0').replace(/\//g, '~1');
  return `${base}/${escaped}`;
}

export function sortV2Issues(issues: readonly V2Issue[]): V2Issue[] {
  const unique = new Map<string, V2Issue>();
  for (const issue of issues) {
    const key = `${issue.severity}\u0000${issue.path}\u0000${issue.code}\u0000${issue.message}`;
    if (!unique.has(key)) unique.set(key, issue);
  }
  return [...unique.values()].sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'error' ? -1 : 1;
    if (a.path !== b.path) return a.path < b.path ? -1 : 1;
    if (a.code !== b.code) return a.code < b.code ? -1 : 1;
    if (a.message !== b.message) return a.message < b.message ? -1 : 1;
    return 0;
  });
}

function hasCycle(root: unknown): boolean {
  if (typeof root !== 'object' || root === null) return false;
  const active = new WeakSet<object>();
  const done = new WeakSet<object>();
  const stack: Array<{ node: object; keys: string[]; index: number }> = [];
  const push = (node: object) => {
    active.add(node);
    stack.push({ node, keys: Object.keys(node), index: 0 });
  };
  push(root);
  while (stack.length > 0) {
    const top = stack[stack.length - 1];
    if (top.index >= top.keys.length) {
      active.delete(top.node);
      done.add(top.node);
      stack.pop();
      continue;
    }
    const key = top.keys[top.index];
    top.index += 1;
    const child = (top.node as JsonRecord)[key];
    if (typeof child !== 'object' || child === null) continue;
    if (active.has(child)) return true;
    if (done.has(child)) continue;
    push(child);
  }
  return false;
}

function issue(
  issues: V2Issue[],
  code: V2IssueCode,
  path: string,
  message: string,
  severity: V2Issue['severity'] = 'error',
): void {
  issues.push({ code, severity, path, message });
}

function checkObjectKeys(
  issues: V2Issue[],
  record: JsonRecord,
  allowed: ReadonlySet<string>,
  path: string,
): void {
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) {
      issue(issues, 'V2_FIELD_FORBIDDEN', pointer(path, key), `Field "${key}" is not allowed in pxs-gen/2.0`);
    }
  }
}

function requireField(
  issues: V2Issue[],
  record: JsonRecord,
  key: string,
  path: string,
): boolean {
  if (hasOwn(record, key)) return true;
  issue(issues, 'V2_FIELD_MISSING', pointer(path, key), `Required field "${key}" is missing`);
  return false;
}

function luma(hex: string): number {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return (299 * r + 587 * g + 114 * b) / 1000;
}

function validRampTuple(ramp: unknown): ramp is readonly string[] {
  return Array.isArray(ramp) &&
    (ramp.length === 3 || ramp.length === 6) &&
    ramp.every((color) => typeof color === 'string' && HEX_RE.test(color));
}

function baseIntegrityIssue(): V2Issue | null {
  try {
    const base = HUMANOID_64_BASE;
    const rampNames = ['body_primary', 'body_shadow', 'body_skin', 'body_skin_shadow', 'vfx'] as const;
    const protectedNames = ['shoulder_l', 'shoulder_r', 'hip_l', 'hip_r'] as const;
    const bodyPartsOk = BODY_SLOTS.every((slot) => {
      const part = base.bodyParts[slot];
      return isRecord(part) && part.slot === slot && isRecord(part.raster) &&
        isRecord(part.raster.default);
    });
    const jointsOk = JOINT_IDS.every((joint) => {
      const point = base.joints[joint];
      return Array.isArray(point) && point.length === 2 &&
        Number.isInteger(point[0]) && Number.isInteger(point[1]);
    });
    const rampsOk = rampNames.every((name) => {
      const ramp = base.defaultRamps[name];
      return validRampTuple(ramp) &&
        luma(ramp[0]) < luma(ramp[1]) && luma(ramp[1]) < luma(ramp[2]);
    });
    const slotRampsOk = BODY_SLOTS.every((slot) => {
      const rampName = base.defaultSlotRamps[slot];
      return typeof rampName === 'string' &&
        rampNames.includes(rampName as typeof rampNames[number]);
    });
    const anchorsOk = [...BODY_SLOTS, ...EQUIPMENT_SLOTS, 'vfx'].every((slot) =>
      Array.isArray(base.slotAnchors[slot as keyof typeof base.slotAnchors]));
    const protectedOk = protectedNames.every((name) => {
      const point = base.protectedJoints[name];
      const joint = base.joints[name];
      return Array.isArray(point) && Array.isArray(joint) &&
        point[0] === joint[0] && point[1] === joint[1];
    });
    const adjacencyOk = Array.isArray(base.jointAdjacency) &&
      base.jointAdjacency.length >= 8 &&
      base.jointAdjacency.every((edge) => Array.isArray(edge) && edge.length === 2 &&
        edge.every((joint) => typeof joint === 'string' &&
          (JOINT_IDS as readonly string[]).includes(joint)));
    const valid =
      base.id === BASE_ID &&
      base.version === 2 &&
      base.canvas === CANVAS_SIZE &&
      base.groundY === GROUND_Y &&
      bodyPartsOk &&
      Array.isArray(base.poses) && POSE_VARIANTS.every((pose) => base.poses.includes(pose)) &&
      Array.isArray(base.layers) && LAYER_GROUPS.every((layer) => base.layers.includes(layer)) &&
      anchorsOk &&
      jointsOk &&
      rampsOk &&
      slotRampsOk &&
      protectedOk &&
      adjacencyOk;
    if (valid) return null;
  } catch {
    // Fall through to the stable base diagnostic.
  }
  return {
    code: 'V2_BASE_UNKNOWN',
    severity: 'error',
    path: '/base',
    message: 'Frozen humanoid-64 base is missing or inconsistent',
  };
}

interface PaletteContext {
  readonly effectiveRamps: Map<string, readonly string[]>;
  readonly slotRampNames: Map<string, string>;
  readonly vfxRampNames: Map<string, string>;
  readonly declaredMaterials: Set<string>;
}

function emptyPaletteContext(): PaletteContext {
  const effectiveRamps = new Map<string, readonly string[]>();
  for (const [name, ramp] of Object.entries(HUMANOID_64_BASE.defaultRamps)) {
    effectiveRamps.set(name, ramp);
  }
  return {
    effectiveRamps,
    slotRampNames: new Map(),
    vfxRampNames: new Map(),
    declaredMaterials: new Set(),
  };
}

function validatePalette(
  value: unknown,
  path: string,
  issues: V2Issue[],
): PaletteContext {
  const context = emptyPaletteContext();
  if (!isRecord(value)) {
    issue(issues, 'V2_PALETTE_INVALID', path, 'palette must be an object');
    return context;
  }
  checkObjectKeys(
    issues,
    value,
    new Set(['ramps', 'materials', 'slotRamps', 'vfxRamps', 'outline', 'ink']),
    path,
  );

  if (requireField(issues, value, 'ramps', path)) {
    const ramps = value.ramps;
    const rampsPath = pointer(path, 'ramps');
    if (!isRecord(ramps)) {
      issue(issues, 'V2_PALETTE_INVALID', rampsPath, 'palette.ramps must be an object');
    } else {
      const names = Object.keys(ramps);
      if (names.length > 16) {
        issue(issues, 'V2_LIMIT_EXCEEDED', rampsPath, 'At most 16 user palette ramps are allowed');
      }
      for (const name of names) {
        const rampPath = pointer(rampsPath, name);
        if (!ID_RE.test(name)) {
          issue(issues, 'V2_ID_INVALID', rampPath, `Ramp name "${name}" is invalid`);
        }
        if (RESERVED_RAMP_SET.has(name)) {
          issue(issues, 'V2_PALETTE_INVALID', rampPath, `Reserved base ramp "${name}" cannot be replaced`);
        }
        const ramp = ramps[name];
        if (!Array.isArray(ramp)) {
          issue(issues, 'V2_PALETTE_INVALID', rampPath, 'Ramp must be an array of 3 or 6 colors');
          continue;
        }
        if (ramp.length !== 3 && ramp.length !== 6) {
          issue(issues, 'V2_PALETTE_INVALID', rampPath, 'Ramp must contain exactly 3 or 6 colors');
        }
        let colorsValid = true;
        ramp.forEach((color, index) => {
          if (typeof color !== 'string' || !HEX_RE.test(color)) {
            colorsValid = false;
            issue(
              issues,
              'V2_PALETTE_INVALID',
              rampPath,
              `Color at index ${index} must be exactly #rrggbb with no alpha`,
            );
          }
        });
        if (colorsValid && (ramp.length === 3 || ramp.length === 6)) {
          const colors = ramp as readonly string[];
          const dark = colors.length === 3 ? colors[0] : colors[2];
          const mid = colors.length === 3 ? colors[1] : colors[3];
          const light = colors.length === 3 ? colors[2] : colors[4];
          if (!(luma(dark) < luma(mid) && luma(mid) < luma(light))) {
            issue(
              issues,
              'V2_PALETTE_INVALID',
              rampPath,
              'Ramp luma must strictly increase dark < mid < light',
            );
          }
        }
        if (ID_RE.test(name) && !RESERVED_RAMP_SET.has(name) && ramp.length > 0) {
          context.effectiveRamps.set(name, ramp as readonly string[]);
        }
      }
    }
  }

  if (hasOwn(value, 'materials')) {
    const materials = value.materials;
    const materialsPath = pointer(path, 'materials');
    if (!isRecord(materials)) {
      issue(issues, 'V2_PALETTE_INVALID', materialsPath, 'palette.materials must be an object');
    } else {
      const names = Object.keys(materials);
      if (names.length > 12) {
        issue(issues, 'V2_LIMIT_EXCEEDED', materialsPath, 'At most 12 palette materials are allowed');
      }
      for (const name of names) {
        const entryPath = pointer(materialsPath, name);
        if (name === 'primary') {
          issue(issues, 'V2_FIELD_FORBIDDEN', entryPath, 'palette.materials.primary cannot be declared');
          continue;
        }
        if (!MATERIAL_NAMES.has(name)) {
          issue(issues, 'V2_PALETTE_INVALID', entryPath, `Unknown palette material "${name}"`);
          continue;
        }
        const rampName = materials[name];
        if (typeof rampName !== 'string') {
          issue(issues, 'V2_PALETTE_INVALID', entryPath, 'Material ramp name must be a string');
          continue;
        }
        context.declaredMaterials.add(name);
        if (!context.effectiveRamps.has(rampName)) {
          issue(issues, 'V2_PALETTE_INVALID', entryPath, `Unknown ramp "${rampName}"`);
        }
      }
    }
  }

  if (requireField(issues, value, 'slotRamps', path)) {
    const slotRamps = value.slotRamps;
    const slotRampsPath = pointer(path, 'slotRamps');
    if (!isRecord(slotRamps)) {
      issue(issues, 'V2_PALETTE_INVALID', slotRampsPath, 'palette.slotRamps must be an object');
    } else {
      for (const [slot, rampName] of Object.entries(slotRamps)) {
        const entryPath = pointer(slotRampsPath, slot);
        if (!CHARACTER_SET.has(slot)) {
          issue(issues, 'V2_SLOT_UNKNOWN', entryPath, `Unknown character slot "${slot}"`);
          continue;
        }
        if (typeof rampName !== 'string') {
          issue(issues, 'V2_PALETTE_INVALID', entryPath, 'Slot ramp name must be a string');
          continue;
        }
        context.slotRampNames.set(slot, rampName);
        if (!ID_RE.test(rampName)) {
          issue(issues, 'V2_ID_INVALID', entryPath, `Ramp name "${rampName}" is invalid`);
        } else if (!context.effectiveRamps.has(rampName)) {
          issue(issues, 'V2_PALETTE_INVALID', entryPath, `Unknown ramp "${rampName}"`);
        }
      }
    }
  }

  if (hasOwn(value, 'vfxRamps')) {
    const vfxRamps = value.vfxRamps;
    const vfxRampsPath = pointer(path, 'vfxRamps');
    if (!isRecord(vfxRamps)) {
      issue(issues, 'V2_PALETTE_INVALID', vfxRampsPath, 'palette.vfxRamps must be an object');
    } else {
      for (const [vfxId, rampName] of Object.entries(vfxRamps)) {
        const entryPath = pointer(vfxRampsPath, vfxId);
        if (!VFX_SET.has(vfxId)) {
          issue(issues, 'V2_VFX_UNKNOWN', entryPath, `Unknown generic VFX id "${vfxId}"`);
          continue;
        }
        if (typeof rampName !== 'string') {
          issue(issues, 'V2_PALETTE_INVALID', entryPath, 'VFX ramp name must be a string');
          continue;
        }
        context.vfxRampNames.set(vfxId, rampName);
        if (!ID_RE.test(rampName)) {
          issue(issues, 'V2_ID_INVALID', entryPath, `Ramp name "${rampName}" is invalid`);
        } else if (!context.effectiveRamps.has(rampName)) {
          issue(issues, 'V2_PALETTE_INVALID', entryPath, `Unknown ramp "${rampName}"`);
        }
      }
    }
  }

  if (requireField(issues, value, 'outline', path)) {
    if (value.outline !== 'classic_ink' && value.outline !== 'sel_out_unified') {
      issue(
        issues,
        'V2_PALETTE_INVALID',
        pointer(path, 'outline'),
        'outline must be "classic_ink" or "sel_out_unified"',
      );
    }
  }
  if (requireField(issues, value, 'ink', path)) {
    if (typeof value.ink !== 'string' || !HEX_RE.test(value.ink)) {
      issue(
        issues,
        'V2_PALETTE_INVALID',
        pointer(path, 'ink'),
        'ink must be exactly #rrggbb with no alpha',
      );
    }
  }
  return context;
}

function validatePoseRaster(
  value: unknown,
  path: string,
  limit: number,
  containingSlot: CharacterSlot | 'vfx',
  palette: PaletteContext,
  issues: V2Issue[],
): void {
  if (!isRecord(value)) {
    issue(issues, 'V2_RASTER_INVALID', path, 'Pose raster must be an object');
    return;
  }
  checkObjectKeys(issues, value, new Set(['grid', 'anchor']), path);
  let gridWidth: number | null = null;
  let gridHeight: number | null = null;
  let gridUsable = false;

  if (requireField(issues, value, 'grid', path)) {
    const grid = value.grid;
    const gridPath = pointer(path, 'grid');
    if (!Array.isArray(grid)) {
      issue(issues, 'V2_RASTER_INVALID', gridPath, 'grid must be an array of rows');
    } else if (grid.length === 0) {
      issue(issues, 'V2_RASTER_INVALID', gridPath, 'grid must contain at least one row');
    } else {
      const height = grid.length;
      if (height > 64 || height > limit) {
        issue(
          issues,
          'V2_LIMIT_EXCEEDED',
          gridPath,
          `grid height ${height} exceeds the slot limit ${Math.min(64, limit)}`,
        );
      }
      let validRows = true;
      let width: number | null = null;
      grid.forEach((row, rowIndex) => {
        const rowPath = pointer(gridPath, rowIndex);
        if (typeof row !== 'string') {
          issue(issues, 'V2_RASTER_INVALID', rowPath, 'grid row must be a string');
          validRows = false;
          return;
        }
        if (width === null) width = row.length;
        if (row.length === 0 || row.length !== width) {
          issue(issues, 'V2_RASTER_INVALID', rowPath, 'grid must be rectangular');
          validRows = false;
          return;
        }
        for (let column = 0; column < row.length; column += 1) {
          const symbol = row[column];
          if (symbol === '.' || symbol === ' ' || symbol === '#' || DIGIT_SET.has(symbol)) continue;
          const material = LETTER_MATERIALS[symbol];
          if (material === undefined) {
            issue(
              issues,
              'V2_RASTER_INVALID',
              rowPath,
              `Invalid raster symbol "${symbol}" at column ${column}`,
            );
            validRows = false;
            break;
          }
          if (!palette.declaredMaterials.has(material)) {
            issue(
              issues,
              'V2_PALETTE_INVALID',
              `/palette/materials/${material}`,
              `Letter symbol "${symbol}" requires palette.materials.${material}`,
            );
          }
        }
      });
      if (width !== null) {
        gridWidth = width;
        gridHeight = height;
        if (width === 0) {
          issue(issues, 'V2_RASTER_INVALID', gridPath, 'grid width must be at least 1');
        } else if (width > 64 || width > limit) {
          issue(
            issues,
            'V2_LIMIT_EXCEEDED',
            gridPath,
            `grid width ${width} exceeds the slot limit ${Math.min(64, limit)}`,
          );
        }
        gridUsable = validRows && width > 0 && width <= limit && height <= limit;
      }
    }
  }

  if (requireField(issues, value, 'anchor', path)) {
    const anchor = value.anchor;
    const anchorPath = pointer(path, 'anchor');
    if (
      !Array.isArray(anchor) ||
      anchor.length !== 2 ||
      !Number.isInteger(anchor[0]) ||
      !Number.isInteger(anchor[1])
    ) {
      issue(issues, 'V2_ANCHOR_INVALID', anchorPath, 'anchor must be two integers [x, y]');
    } else if (
      gridUsable &&
      gridWidth !== null &&
      gridHeight !== null &&
      (anchor[0] < 0 || anchor[0] >= gridWidth || anchor[1] < 0 || anchor[1] >= gridHeight)
    ) {
      issue(
        issues,
        'V2_ANCHOR_INVALID',
        anchorPath,
        `anchor must satisfy 0 <= x < ${gridWidth} and 0 <= y < ${gridHeight}`,
      );
    }
  }
}

function validatePartRaster(
  value: unknown,
  path: string,
  containingSlot: CharacterSlot | 'vfx',
  vfxId: GenericVfxId | undefined,
  palette: PaletteContext,
  issues: V2Issue[],
): void {
  if (!isRecord(value)) {
    issue(issues, 'V2_RASTER_INVALID', path, 'raster must be an object');
    return;
  }
  checkObjectKeys(issues, value, new Set(['default', 'poses']), path);
  const limit = containingSlot === 'vfx' || containingSlot === 'cape' ||
    containingSlot === 'weapon' || containingSlot === 'offhand' ? 64 : 32;
  if (containingSlot !== 'vfx' && !palette.slotRampNames.has(containingSlot)) {
    issue(
      issues,
      'V2_PALETTE_INVALID',
      `/palette/slotRamps/${containingSlot}`,
      `Supplied part slot "${containingSlot}" requires palette.slotRamps["${containingSlot}"]`,
    );
  }
  if (containingSlot === 'vfx' && vfxId === undefined) {
    issue(issues, 'V2_VFX_UNKNOWN', path, 'VFX part requires a valid vfxId');
  }

  if (requireField(issues, value, 'default', path)) {
    validatePoseRaster(value.default, pointer(path, 'default'), limit, containingSlot, palette, issues);
  }
  if (hasOwn(value, 'poses')) {
    const poses = value.poses;
    const posesPath = pointer(path, 'poses');
    if (!isRecord(poses)) {
      issue(issues, 'V2_RASTER_INVALID', posesPath, 'raster.poses must be an object');
    } else {
      for (const [pose, raster] of Object.entries(poses)) {
        const posePath = pointer(posesPath, pose);
        if (!POSE_SET.has(pose)) {
          issue(issues, 'V2_POSE_UNKNOWN', posePath, `Unknown pose variant "${pose}"`);
          continue;
        }
        validatePoseRaster(raster, posePath, limit, containingSlot, palette, issues);
      }
    }
  }
}

interface PartMeta {
  readonly id: string | undefined;
  readonly vfxId: string | undefined;
}

function validatePartRecord(
  value: unknown,
  key: string,
  path: string,
  containingSlot: CharacterSlot | 'vfx',
  palette: PaletteContext,
  issues: V2Issue[],
): PartMeta {
  const meta: { id: string | undefined; vfxId: string | undefined } = { id: undefined, vfxId: undefined };
  if (!isRecord(value)) {
    issue(issues, 'V2_PART_UNRESOLVED', path, 'Part record must be an object');
    return meta;
  }
  checkObjectKeys(
    issues,
    value,
    new Set(['id', 'slot', 'raster', 'hidesHair', 'noOutline', 'attackOnly', 'vfxId', 'symbols']),
    path,
  );

  if (requireField(issues, value, 'id', path)) {
    if (typeof value.id !== 'string' || !ID_RE.test(value.id)) {
      issue(issues, 'V2_ID_INVALID', pointer(path, 'id'), 'Part id must match ^[a-z0-9][a-z0-9_.-]{0,63}$');
    } else {
      meta.id = value.id;
      if (containingSlot === 'vfx' && value.id !== key) {
        issue(
          issues,
          'V2_PART_UNRESOLVED',
          pointer(path, 'id'),
          `VFX part record key "${key}" must equal part.id "${value.id}"`,
        );
      }
    }
  }

  if (requireField(issues, value, 'slot', path)) {
    if (typeof value.slot !== 'string' || (!CHARACTER_SET.has(value.slot) && value.slot !== 'vfx')) {
      issue(issues, 'V2_SLOT_UNKNOWN', pointer(path, 'slot'), 'slot must be a known character or vfx slot');
    } else if (value.slot !== containingSlot) {
      issue(
        issues,
        'V2_PART_SLOT_MISMATCH',
        pointer(path, 'slot'),
        `part.slot "${value.slot}" must equal containing slot "${containingSlot}"`,
      );
    }
  }

  if (hasOwn(value, 'hidesHair')) {
    if (containingSlot !== 'helmet' || typeof value.hidesHair !== 'boolean') {
      issue(
        issues,
        'V2_HIDE_INVALID',
        pointer(path, 'hidesHair'),
        'hidesHair is only valid as a boolean on helmet parts',
      );
    }
  }

  if (containingSlot === 'vfx') {
    if (value.noOutline !== true) {
      issue(
        issues,
        'V2_RASTER_INVALID',
        pointer(path, 'noOutline'),
        'VFX parts must declare noOutline: true',
      );
    }
  } else if (hasOwn(value, 'noOutline') && typeof value.noOutline !== 'boolean') {
    issue(issues, 'V2_RASTER_INVALID', pointer(path, 'noOutline'), 'noOutline must be a boolean');
  }

  if (hasOwn(value, 'attackOnly')) {
    if (containingSlot !== 'weapon') {
      issue(
        issues,
        'V2_FIELD_FORBIDDEN',
        pointer(path, 'attackOnly'),
        'attackOnly is only allowed on weapon parts',
      );
    } else if (typeof value.attackOnly !== 'boolean') {
      issue(issues, 'V2_FIELD_FORBIDDEN', pointer(path, 'attackOnly'), 'attackOnly must be a boolean');
    }
  }

  if (containingSlot === 'vfx') {
    if (requireField(issues, value, 'vfxId', path)) {
      if (typeof value.vfxId !== 'string' || !VFX_SET.has(value.vfxId)) {
        issue(issues, 'V2_VFX_UNKNOWN', pointer(path, 'vfxId'), 'vfxId must be one of GENERIC_VFX_IDS');
      } else {
        meta.vfxId = value.vfxId;
      }
    }
  } else if (hasOwn(value, 'vfxId')) {
    issue(
      issues,
      'V2_FIELD_FORBIDDEN',
      pointer(path, 'vfxId'),
      'vfxId is only allowed on vfx parts',
    );
  }

  if (hasOwn(value, 'symbols')) {
    const symbolPath = `${path}/raster/symbols`;
    const symbols = value.symbols;
    if (!isRecord(symbols)) {
      issue(issues, 'V2_RASTER_INVALID', symbolPath, 'part.symbols must be an object');
    } else {
      for (const [digit, material] of Object.entries(symbols)) {
        const entryPath = pointer(symbolPath, digit);
        if (!DIGIT_SET.has(digit)) {
          issue(issues, 'V2_RASTER_INVALID', entryPath, `Symbol "${digit}" must be one of 1..6`);
          continue;
        }
        if (
          typeof material !== 'string' ||
          (material !== 'primary' && !palette.declaredMaterials.has(material))
        ) {
          issue(
            issues,
            'V2_RASTER_INVALID',
            entryPath,
            'part.symbols values must be "primary" or a declared palette material',
          );
        }
      }
    }
  }

  if (requireField(issues, value, 'raster', path)) {
    validatePartRaster(
      value.raster,
      pointer(path, 'raster'),
      containingSlot,
      meta.vfxId as GenericVfxId | undefined,
      palette,
      issues,
    );
  }
  return meta;
}

function validateLayerTransform(
  value: unknown,
  path: string,
  layer: string,
  issues: V2Issue[],
): void {
  if (!isRecord(value)) {
    issue(issues, 'V2_FRAME_INVALID', path, 'Layer transform must be an object');
    return;
  }
  checkObjectKeys(issues, value, TRANSFORM_KEYS, path);
  if (hasOwn(value, 'dx')) {
    if (!Number.isInteger(value.dx) || (value.dx as number) < -20 || (value.dx as number) > 9) {
      issue(issues, 'V2_FRAME_INVALID', pointer(path, 'dx'), 'dx must be an integer in -20..9');
    }
  }
  if (hasOwn(value, 'dy')) {
    if (!Number.isInteger(value.dy) || (value.dy as number) < -6 || (value.dy as number) > 10) {
      issue(issues, 'V2_FRAME_INVALID', pointer(path, 'dy'), 'dy must be an integer in -6..10');
    }
  }
  if (hasOwn(value, 'variant')) {
    if (typeof value.variant !== 'string' || !POSE_SET.has(value.variant)) {
      issue(
        issues,
        'V2_POSE_UNKNOWN',
        pointer(path, 'variant'),
        'variant must be one of the 14 closed PoseVariant values',
      );
    } else if (layer === 'head' || layer === 'torso') {
      issue(
        issues,
        'V2_ACTION_INVALID',
        pointer(path, 'variant'),
        `Layer "${layer}" must not declare variant`,
      );
    } else if (!LAYER_VARIANT_WHITELIST[layer as LayerGroup].includes(value.variant)) {
      issue(
        issues,
        'V2_ACTION_INVALID',
        pointer(path, 'variant'),
        `Layer "${layer}" variant "${value.variant}" is outside the layer whitelist`,
      );
    }
  }
  if (hasOwn(value, 'hidden') && typeof value.hidden !== 'boolean') {
    issue(issues, 'V2_FRAME_INVALID', pointer(path, 'hidden'), 'hidden must be a boolean');
  }
  if (hasOwn(value, 'partOverride')) {
    if (layer !== 'vfx') {
      issue(
        issues,
        'V2_FRAME_INVALID',
        pointer(path, 'partOverride'),
        'partOverride is only legal on the vfx layer',
      );
    } else if (value.partOverride !== null) {
      if (typeof value.partOverride !== 'string') {
        issue(
          issues,
          'V2_FRAME_INVALID',
          pointer(path, 'partOverride'),
          'partOverride must be a string or null',
        );
      } else if (!ID_RE.test(value.partOverride)) {
        issue(
          issues,
          'V2_ID_INVALID',
          pointer(path, 'partOverride'),
          'partOverride must match ^[a-z0-9][a-z0-9_.-]{0,63}$',
        );
      }
    }
  }
}

function validateFramesArray(
  frames: unknown,
  framesPath: string,
  scope: ReadonlySet<string> | null,
  issues: V2Issue[],
): void {
  if (!Array.isArray(frames) || frames.length === 0) {
    issue(issues, 'V2_ACTION_INVALID', framesPath, 'frames must be a non-empty array');
    return;
  }
  if (frames.length > 256) {
    issue(issues, 'V2_LIMIT_EXCEEDED', framesPath, 'At most 256 frames are allowed');
  }
  frames.forEach((frame, index) => {
    const framePath = pointer(framesPath, index);
    if (!isRecord(frame)) {
      issue(issues, 'V2_FRAME_INVALID', framePath, 'Frame must be an object');
      return;
    }
    checkObjectKeys(issues, frame, FRAME_KEYS, framePath);
    if (
      !Number.isInteger(frame.durationMs) ||
      (frame.durationMs as number) < 1 ||
      (frame.durationMs as number) > 1000
    ) {
      issue(
        issues,
        'V2_FRAME_INVALID',
        pointer(framePath, 'durationMs'),
        'durationMs must be an integer in 1..1000',
      );
    }
    const layersPath = pointer(framePath, 'layers');
    if (!isRecord(frame.layers)) {
      issue(issues, 'V2_LAYER_UNKNOWN', layersPath, 'layers must be an object');
      return;
    }
    const keys = Object.keys(frame.layers);
    if (keys.length > LAYER_GROUPS.length) {
      issue(issues, 'V2_LAYER_UNKNOWN', layersPath, 'layers may contain at most 9 layer groups');
    }
    for (const layer of keys) {
      if (!LAYER_SET.has(layer)) {
        issue(issues, 'V2_LAYER_UNKNOWN', layersPath, `Unknown layer group "${layer}"`);
        continue;
      }
      const layerPath = pointer(layersPath, layer);
      if (scope && !scope.has(layer)) {
        issue(
          issues,
          'V2_LAYER_UNKNOWN',
          layerPath,
          `Layer "${layer}" is outside the extension layers scope`,
        );
        continue;
      }
      validateLayerTransform(frame.layers[layer], layerPath, layer, issues);
    }
  });
}

function validateExtensionsArray(
  value: unknown,
  path: string,
  issues: V2Issue[],
): void {
  if (!Array.isArray(value)) {
    issue(issues, 'V2_ACTION_INVALID', path, 'actionExtensions must be an array');
    return;
  }
  if (value.length > 8) {
    issue(issues, 'V2_LIMIT_EXCEEDED', path, 'At most 8 action extensions are allowed per bundle');
  }
  const seenIds: string[] = [];
  value.forEach((extension, index) => {
    const extensionPath = pointer(path, index);
    const result = validateActionExtension(extension, {
      presetIds: PRESET_ACTION_IDS,
      extensionIds: seenIds,
    });
    for (const extensionIssue of result.issues) {
      issue(
        issues,
        extensionIssue.code,
        extensionIssue.path ? `${extensionPath}${extensionIssue.path}` : extensionPath,
        extensionIssue.message,
        extensionIssue.severity,
      );
    }
    if (isRecord(extension) && typeof extension.id === 'string') {
      seenIds.push(extension.id);
    }
  });
}

function validateBundleInner(input: unknown, issues: V2Issue[]): void {
  if (!isRecord(input)) {
    issue(issues, 'V2_SCHEMA_UNSUPPORTED', '', 'Bundle must be a JSON object');
    return;
  }
  if (hasCycle(input)) {
    issue(issues, 'V2_FIELD_FORBIDDEN', '', 'Bundle must not contain object cycles');
    return;
  }

  const rootPath = '';
  checkObjectKeys(
    issues,
    input,
    new Set([
      'schemaVersion', 'id', 'base', 'actionLib', 'palette', 'parts',
      'vfxParts', 'equipment', 'vfx', 'actionExtensions',
    ]),
    rootPath,
  );

  if (!hasOwn(input, 'schemaVersion')) {
    issue(issues, 'V2_SCHEMA_REQUIRED', '/schemaVersion', 'schemaVersion is required');
  } else if (input.schemaVersion !== 'pxs-gen/2.0') {
    issue(
      issues,
      'V2_SCHEMA_UNSUPPORTED',
      '/schemaVersion',
      'schemaVersion must be "pxs-gen/2.0"',
    );
  }

  if (requireField(issues, input, 'id', rootPath)) {
    if (typeof input.id !== 'string' || !ID_RE.test(input.id)) {
      issue(issues, 'V2_ID_INVALID', '/id', 'Bundle id must match ^[a-z0-9][a-z0-9_.-]{0,63}$');
    }
  }

  if (requireField(issues, input, 'base', rootPath)) {
    if (input.base !== BASE_ID) {
      issue(issues, 'V2_BASE_UNKNOWN', '/base', `base must be "${BASE_ID}"`);
    }
  }

  if (requireField(issues, input, 'actionLib', rootPath)) {
    if (input.actionLib !== ACTION_LIB_VERSION) {
      issue(
        issues,
        'V2_ACTIONLIB_UNSUPPORTED',
        '/actionLib',
        `actionLib must be "${ACTION_LIB_VERSION}"`,
      );
    }
  }

  const baseIssue = baseIntegrityIssue();
  if (baseIssue) issues.push(baseIssue);

  let palette = emptyPaletteContext();
  if (requireField(issues, input, 'palette', rootPath)) {
    palette = validatePalette(input.palette, '/palette', issues);
  }

  const partIds = new Map<string, string>();
  const vfxPartMeta = new Map<string, string>();
  let partsRecord: JsonRecord | null = null;

  if (requireField(issues, input, 'parts', rootPath)) {
    const parts = input.parts;
    if (!isRecord(parts)) {
      issue(issues, 'V2_FIELD_FORBIDDEN', '/parts', 'parts must be an object');
    } else {
      partsRecord = parts;
      const keys = Object.keys(parts);
      if (keys.length > 32) {
        issue(issues, 'V2_LIMIT_EXCEEDED', '/parts', 'At most 32 character parts are allowed');
      }
      for (const key of keys) {
        const partPath = pointer('/parts', key);
        if (!CHARACTER_SET.has(key)) {
          issue(issues, 'V2_SLOT_UNKNOWN', partPath, `Unknown character slot "${key}"`);
          continue;
        }
        const meta = validatePartRecord(
          parts[key],
          key,
          partPath,
          key as CharacterSlot,
          palette,
          issues,
        );
        if (meta.id !== undefined) {
          const previous = partIds.get(meta.id);
          if (previous !== undefined) {
            issue(
              issues,
              'V2_PART_DUPLICATE',
              pointer(partPath, 'id'),
              `Duplicate part id "${meta.id}" (first at ${previous})`,
            );
          } else {
            partIds.set(meta.id, pointer(partPath, 'id'));
          }
        }
      }
    }
  }

  let vfxPartsRecord: JsonRecord | null = null;
  const vfxIdParts = new Map<string, string>();
  if (hasOwn(input, 'vfxParts')) {
    const vfxParts = input.vfxParts;
    if (!isRecord(vfxParts)) {
      issue(issues, 'V2_FIELD_FORBIDDEN', '/vfxParts', 'vfxParts must be an object');
    } else {
      vfxPartsRecord = vfxParts;
      const keys = Object.keys(vfxParts);
      if (keys.length > 14) {
        issue(issues, 'V2_LIMIT_EXCEEDED', '/vfxParts', 'At most 14 VFX parts are allowed');
      }
      for (const key of keys) {
        const partPath = pointer('/vfxParts', key);
        if (!ID_RE.test(key)) {
          issue(issues, 'V2_ID_INVALID', partPath, `VFX part key "${key}" is not a valid id`);
        }
        const meta = validatePartRecord(vfxParts[key], key, partPath, 'vfx', palette, issues);
        if (meta.id !== undefined) {
          const previous = partIds.get(meta.id);
          if (previous !== undefined) {
            issue(
              issues,
              'V2_PART_DUPLICATE',
              pointer(partPath, 'id'),
              `Duplicate part id "${meta.id}" (first at ${previous})`,
            );
          } else {
            partIds.set(meta.id, pointer(partPath, 'id'));
          }
          if (meta.vfxId !== undefined) {
            const previousVfx = vfxIdParts.get(meta.vfxId);
            if (previousVfx !== undefined) {
              issue(
                issues,
                'V2_PART_DUPLICATE',
                pointer(partPath, 'vfxId'),
                `Generic VFX id "${meta.vfxId}" is already mapped by ${previousVfx}`,
              );
            } else {
              vfxIdParts.set(meta.vfxId, meta.id);
            }
            vfxPartMeta.set(meta.id, meta.vfxId);
          }
        }
      }
    }
  }

  let equipmentRecord: JsonRecord | null = null;
  if (requireField(issues, input, 'equipment', rootPath)) {
    const equipment = input.equipment;
    if (!isRecord(equipment)) {
      issue(issues, 'V2_PART_UNRESOLVED', '/equipment', 'equipment must be an object');
    } else {
      equipmentRecord = equipment;
      for (const [slot, partId] of Object.entries(equipment)) {
        const entryPath = pointer('/equipment', slot);
        if (!EQUIPMENT_SET.has(slot)) {
          issue(issues, 'V2_SLOT_UNKNOWN', entryPath, `Unknown equipment slot "${slot}"`);
          continue;
        }
        const part = partsRecord?.[slot];
        const resolved = isRecord(part) && part.id === partId && part.slot === slot;
        if (typeof partId !== 'string' || !resolved) {
          issue(
            issues,
            'V2_PART_UNRESOLVED',
            entryPath,
            `Equipment slot "${slot}" must resolve to a part in parts.${slot} with the same id`,
          );
        }
      }
    }
  }

  let vfxMapRecord: JsonRecord | null = null;
  if (hasOwn(input, 'vfx')) {
    const vfx = input.vfx;
    if (!isRecord(vfx)) {
      issue(issues, 'V2_FIELD_FORBIDDEN', '/vfx', 'vfx must be an object');
    } else {
      vfxMapRecord = vfx;
      for (const [vfxId, partId] of Object.entries(vfx)) {
        const entryPath = pointer('/vfx', vfxId);
        if (!VFX_SET.has(vfxId)) {
          issue(issues, 'V2_VFX_UNKNOWN', entryPath, `Unknown generic VFX id "${vfxId}"`);
          continue;
        }
        const metaVfxId = typeof partId === 'string' ? vfxPartMeta.get(partId) : undefined;
        if (typeof partId !== 'string' || metaVfxId !== vfxId) {
          issue(
            issues,
            'V2_PART_UNRESOLVED',
            entryPath,
            `vfx["${vfxId}"] must resolve to a vfxParts entry whose vfxId is "${vfxId}"`,
          );
        }
      }
    }
  }

  for (const [partId, vfxId] of vfxPartMeta) {
    if (!vfxPartsRecord || !vfxMapRecord || vfxMapRecord[vfxId] !== partId) {
      issue(
        issues,
        'V2_PART_UNRESOLVED',
        pointer('/vfxParts', partId),
        `VFX part "${partId}" must be mapped by vfx["${vfxId}"]`,
      );
    }
  }

  if ((equipmentRecord ? Object.keys(equipmentRecord).length : 0) +
    (vfxMapRecord ? Object.keys(vfxMapRecord).length : 0) > 64) {
    issue(issues, 'V2_LIMIT_EXCEEDED', '/equipment', 'At most 64 equipment entries are allowed across maps');
  }

  if (hasOwn(input, 'actionExtensions')) {
    validateExtensionsArray(input.actionExtensions, '/actionExtensions', issues);
  }
}

export function validateV2Bundle(input: unknown): V2ValidationResult {
  const issues: V2Issue[] = [];
  try {
    validateBundleInner(input, issues);
  } catch (error) {
    issue(
      issues,
      'V2_FIELD_FORBIDDEN',
      '',
      `Malformed input could not be inspected: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  const sorted = sortV2Issues(issues);
  return { ok: sorted.every((entry) => entry.severity !== 'error'), issues: sorted };
}

function validateExtensionInner(
  input: unknown,
  context: ActionExtensionValidationContext,
  issues: V2Issue[],
): void {
  if (!isRecord(input)) {
    issue(issues, 'V2_SCHEMA_UNSUPPORTED', '', 'Action extension must be a JSON object');
    return;
  }
  if (hasCycle(input)) {
    issue(issues, 'V2_FIELD_FORBIDDEN', '', 'Action extension must not contain object cycles');
    return;
  }
  checkObjectKeys(
    issues,
    input,
    new Set(['schemaVersion', 'id', 'name', 'loop', 'frames', 'layers']),
    '',
  );

  if (!hasOwn(input, 'schemaVersion')) {
    issue(issues, 'V2_SCHEMA_REQUIRED', '/schemaVersion', 'schemaVersion is required');
  } else if (input.schemaVersion !== 'pxs-action-ext/2.0') {
    issue(
      issues,
      'V2_SCHEMA_UNSUPPORTED',
      '/schemaVersion',
      'schemaVersion must be "pxs-action-ext/2.0"',
    );
  }

  const presetIds = context.presetIds ?? PRESET_ACTION_IDS;
  const extensionIds = context.extensionIds ?? [];
  if (requireField(issues, input, 'id', '')) {
    if (typeof input.id !== 'string' || !ID_RE.test(input.id)) {
      issue(issues, 'V2_ID_INVALID', '/id', 'Action extension id must match ^[a-z0-9][a-z0-9_.-]{0,63}$');
    } else if (presetIds.includes(input.id) || extensionIds.includes(input.id)) {
      issue(
        issues,
        'V2_ACTION_DUPLICATE',
        '/id',
        `Action extension id "${input.id}" duplicates a preset or earlier extension`,
      );
    }
  }

  if (requireField(issues, input, 'name', '')) {
    if (typeof input.name !== 'string') {
      issue(issues, 'V2_ACTION_INVALID', '/name', 'Action extension name must be a string');
    }
  }
  if (requireField(issues, input, 'loop', '')) {
    if (typeof input.loop !== 'boolean') {
      issue(issues, 'V2_ACTION_INVALID', '/loop', 'Action extension loop must be a boolean');
    }
  }

  let scope: ReadonlySet<string> | null = null;
  if (hasOwn(input, 'layers')) {
    const layers = input.layers;
    if (!Array.isArray(layers)) {
      issue(issues, 'V2_ACTION_INVALID', '/layers', 'layers must be an array');
    } else {
      const seen = new Set<string>();
      layers.forEach((layer, index) => {
        const layerPath = pointer('/layers', index);
        if (typeof layer !== 'string' || !LAYER_SET.has(layer)) {
          issue(issues, 'V2_LAYER_UNKNOWN', layerPath, 'layers entries must be known LayerGroup values');
        } else if (seen.has(layer)) {
          issue(issues, 'V2_LAYER_UNKNOWN', layerPath, `Duplicate layer "${layer}"`);
        } else {
          seen.add(layer);
        }
      });
      scope = seen;
    }
  }

  if (!hasOwn(input, 'frames')) {
    issue(issues, 'V2_FIELD_MISSING', '/frames', 'Required field "frames" is missing');
  } else {
    validateFramesArray(input.frames, '/frames', scope, issues);
  }
}

export function validateActionExtension(
  input: unknown,
  context: ActionExtensionValidationContext = {},
): V2ValidationResult {
  const issues: V2Issue[] = [];
  try {
    validateExtensionInner(input, context, issues);
  } catch (error) {
    issue(
      issues,
      'V2_FIELD_FORBIDDEN',
      '',
      `Malformed input could not be inspected: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  const sorted = sortV2Issues(issues);
  return { ok: sorted.every((entry) => entry.severity !== 'error'), issues: sorted };
}
