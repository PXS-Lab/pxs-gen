/**
 * Bundle invariants.
 *
 * `validateBundle` reports one `Issue` per violation and never consults extensions:
 * a core object is checked against its own declared fields, so backend data is
 * rejected where it does not belong. Namespace payloads are the concern of
 * `validateExtensions`.
 */

import type { CharacterBundle } from './types.ts';
import { SCHEMA_VERSION } from './schema-version.ts';

export interface Issue {
  code: string;
  severity: 'error' | 'warning';
  path: string;
  message: string;
}

export interface ValidationResult {
  ok: boolean;
  issues: readonly Issue[];
}

export type ValidationMode = 'lenient' | 'strict';

/** Identity syntax shared by ids, record keys, socket names, slot names and namespaces. */
export const ID_RE = /^[a-z0-9][a-z0-9_.-]{0,63}$/;

type Json = Record<string, unknown>;

const asObject = (value: unknown): Json | undefined =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : undefined;

const hasOwn = (record: Json, key: string): boolean => Object.prototype.hasOwnProperty.call(record, key);

const asEntries = (value: unknown): Array<[string, unknown]> => {
  const object = asObject(value);
  return object ? Object.entries(object) : [];
};

const isString = (value: unknown): value is string => typeof value === 'string';

const pathOf = (base: string, segment: string): string => (base ? `${base}.${segment}` : segment);

const DIRECTIONS: readonly string[] = ['e', 'w', 'n', 's', 'ne', 'nw', 'se', 'sw'];

const DIRECTIONS_BY_MODE: Record<string, readonly string[]> = {
  '2dir': ['e', 'w'],
  '4dir': ['e', 'w', 'n', 's'],
  '8dir': DIRECTIONS,
  '3d': DIRECTIONS,
};

const BUNDLE_FIELDS = new Set([
  'schemaVersion',
  'id',
  'rig',
  'palette',
  'parts',
  'actions',
  'clips',
  'equipment',
  'actionMap',
]);
const RIG_FIELDS = new Set([
  'id',
  'referenceHeight',
  'facing',
  'motionScale',
  'sockets',
  'slots',
  'extensions',
]);
const FACING_FIELDS = new Set(['mode', 'canonicalDirection', 'fallbackMap']);
const FALLBACK_FIELDS = new Set(['source']);
const SOCKET_FIELDS = new Set(['parent', 'pivot', 'inheritTransform', 'inheritPose']);
const SLOT_FIELDS = new Set(['socket', 'group', 'required', 'allowedTags', 'actionOverridePriority']);
const PALETTE_FIELDS = new Set(['id', 'uid', 'name', 'slots', 'extensions']);
const MATERIAL_FIELDS = new Set(['baseColor', 'tags', 'extensions']);
const PART_FIELDS = new Set([
  'id',
  'uid',
  'name',
  'slot',
  'tags',
  'hidesSlots',
  'visibility',
  'asymmetric',
  'actionOverrides',
  'slotColorOverrides',
  'representations',
  'extensions',
]);
const VISIBILITY_FIELDS = new Set(['whenActionTags', 'poseIn', 'poseNotIn', 'hideWhenEquipmentHidden']);
const ASYMMETRIC_FIELDS = new Set(['mirrorPolicy']);
const ACTION_FIELDS = new Set([
  'id',
  'name',
  'tags',
  'priority',
  'loop',
  'durationMs',
  'maxDurationMs',
  'canInterrupt',
  'interruptibleBy',
  'clipId',
  'clipRules',
  'phases',
  'events',
  'volumes',
  'combo',
  'extensions',
]);
const CLIP_RULE_FIELDS = new Set(['whenPartTags', 'whenFacing', 'clipId']);
const PHASE_FIELDS = new Set(['name', 'startMs', 'endMs']);
const EVENT_FIELDS = new Set(['id', 'atMs', 'type', 'payload']);
const VOLUME_FIELDS = new Set(['id', 'kind', 'startMs', 'endMs', 'socket', 'shape']);
const SHAPE_FIELDS = new Set(['type', 'center', 'size', 'radius']);
const COMBO_FIELDS = new Set(['windowStartMs', 'windowEndMs', 'branches']);
const BRANCH_FIELDS = new Set(['inputTag', 'nextActionId']);
const CLIP_FIELDS = new Set(['id', 'uid', 'name', 'loop', 'frames', 'facingClips', 'extensions']);
const KEYFRAME_FIELDS = new Set(['durationMs', 'sockets']);
const TRANSFORM_FIELDS = new Set(['translate', 'rotate', 'scale', 'pose', 'partOverride', 'hidden', 'easing']);
const CAN_INTERRUPT_FIELDS = new Set(['targetTags', 'lowerPriorityOnly']);
const INTERRUPTIBLE_BY_FIELDS = new Set(['afterMs', 'tags', 'higherPriorityOnly']);

function add(issues: Issue[], code: string, path: string, message: string): void {
  issues.push({ code, severity: 'error', path, message });
}

function checkFields(value: unknown, fields: ReadonlySet<string>, base: string, issues: Issue[]): void {
  const object = asObject(value);
  if (!object) return;
  for (const key of Object.keys(object)) {
    if (fields.has(key)) continue;
    add(
      issues,
      'KEY_UNKNOWN',
      pathOf(base, key),
      `unknown core field "${key}"; backend data belongs under representations or extensions`,
    );
  }
}

function checkId(value: unknown, path: string, issues: Issue[]): void {
  if (isString(value) && ID_RE.test(value)) return;
  add(issues, 'ID_SYNTAX', path, `"${String(value)}" does not match ${String(ID_RE)}`);
}

function requireObject(value: unknown, path: string, issues: Issue[]): Json | undefined {
  const object = asObject(value);
  if (!object) add(issues, 'CONTAINER_SHAPE', path, `${path} must be an object`);
  return object;
}

/** Ragged rows are errors and are never padded. */
function checkGridRect(value: unknown, path: string, issues: Issue[]): void {
  if (value === undefined) return;
  if (!Array.isArray(value)) {
    add(issues, 'GRID_RECT', path, 'grid must be a string array');
    return;
  }
  const rows: string[] = [];
  for (const row of value) {
    if (!isString(row)) {
      add(issues, 'GRID_RECT', path, 'grid rows must be strings');
      return;
    }
    rows.push(row);
  }
  const width = rows[0]?.length ?? 0;
  for (const row of rows) {
    if (row.length === width) continue;
    add(issues, 'GRID_RECT', path, `grid rows must have equal length; found ${row.length} and ${width}`);
    return;
  }
}

const isFiniteVec3 = (value: unknown): boolean =>
  Array.isArray(value) && value.length === 3 && value.every((entry) => typeof entry === 'number' && Number.isFinite(entry));

const isFiniteRGBA = (value: unknown): boolean =>
  Array.isArray(value) && value.length === 4 && value.every((entry) => typeof entry === 'number' && Number.isFinite(entry));

function checkMaterial(value: unknown, path: string, issues: Issue[], requireBaseColor: boolean): void {
  const material = asObject(value);
  if (!material) {
    add(issues, 'MATERIAL_SHAPE', path, 'material must be an object');
    return;
  }
  if (material.baseColor === undefined) {
    if (requireBaseColor) add(issues, 'MATERIAL_SHAPE', pathOf(path, 'baseColor'), 'material baseColor must be an RGBA tuple');
    return;
  }
  if (!isFiniteRGBA(material.baseColor)) {
    add(issues, 'MATERIAL_SHAPE', pathOf(path, 'baseColor'), 'material baseColor must be an RGBA tuple');
  }
}

function checkVisibility(value: unknown, path: string, issues: Issue[]): void {
  if (value === undefined) return;
  const predicate = asObject(value);
  if (!predicate) {
    add(issues, 'VISIBILITY_SHAPE', path, 'visibility must be an object');
    return;
  }
  checkFields(predicate, VISIBILITY_FIELDS, path, issues);
  for (const field of ['whenActionTags', 'poseIn', 'poseNotIn'] as const) {
    const tags = predicate[field];
    if (tags === undefined || (Array.isArray(tags) && tags.every(isString))) continue;
    add(issues, 'VISIBILITY_SHAPE', pathOf(path, field), `${field} must be a string array`);
  }
  if (predicate.hideWhenEquipmentHidden !== undefined && typeof predicate.hideWhenEquipmentHidden !== 'boolean') {
    add(issues, 'VISIBILITY_SHAPE', pathOf(path, 'hideWhenEquipmentHidden'), 'hideWhenEquipmentHidden must be a boolean');
  }
}

function checkTransforms(frame: unknown, path: string, issues: Issue[]): void {
  const keyframe = asObject(frame);
  if (!keyframe) {
    add(issues, 'KEYFRAME_SHAPE', path, 'keyframe must be an object');
    return;
  }
  checkFields(keyframe, KEYFRAME_FIELDS, path, issues);
  if (typeof keyframe.durationMs !== 'number' || !Number.isFinite(keyframe.durationMs) || keyframe.durationMs <= 0) {
    add(issues, 'KEYFRAME_SHAPE', pathOf(path, 'durationMs'), 'keyframe durationMs must be a positive finite number');
  }
  const sockets = asObject(keyframe.sockets);
  if (!sockets) {
    add(issues, 'KEYFRAME_SHAPE', pathOf(path, 'sockets'), 'keyframe sockets must be an object');
    return;
  }
  for (const [socket, transform] of Object.entries(sockets)) {
    const transformPath = pathOf(pathOf(path, 'sockets'), socket);
    const record = asObject(transform);
    if (!record) {
      add(issues, 'KEYFRAME_SHAPE', transformPath, 'socket transform must be an object');
      continue;
    }
    checkFields(record, TRANSFORM_FIELDS, transformPath, issues);
    for (const channel of ['translate', 'rotate', 'scale'] as const) {
      if (record[channel] === undefined || isFiniteVec3(record[channel])) continue;
      add(
        issues,
        'KEYFRAME_SHAPE',
        pathOf(transformPath, channel),
        `${channel} must be a Vec3 of finite numbers`,
      );
    }
    if (record.pose !== undefined && !isString(record.pose)) {
      add(issues, 'KEYFRAME_SHAPE', pathOf(transformPath, 'pose'), 'pose must be a string');
    }
    if (record.partOverride !== undefined && record.partOverride !== null && !isString(record.partOverride)) {
      add(issues, 'KEYFRAME_SHAPE', pathOf(transformPath, 'partOverride'), 'partOverride must be a string or null');
    }
    if (record.hidden !== undefined && typeof record.hidden !== 'boolean') {
      add(issues, 'KEYFRAME_SHAPE', pathOf(transformPath, 'hidden'), 'hidden must be a boolean');
    }
    const easing = record.easing;
    if (easing !== undefined && easing !== 'step') {
      add(issues, 'EASING_UNSUPPORTED', pathOf(transformPath, 'easing'), `easing "${String(easing)}" is not supported`);
    }
  }
}

export function validateBundle(bundle: CharacterBundle, mode: ValidationMode = 'lenient'): ValidationResult {
  // `mode` gates the unknown-vocabulary checks signed with capabilities and extensions;
  // this task's invariant table is error-only, so it does not change severity here.
  void mode;
  const issues: Issue[] = [];
  const root = asObject(bundle);
  if (!root) {
    add(issues, 'CONTAINER_SHAPE', '', 'bundle must be an object');
    return { ok: false, issues };
  }

  const rig = requireObject(root.rig, 'rig', issues);
  const palette = requireObject(root.palette, 'palette', issues);
  const parts = requireObject(root.parts, 'parts', issues) ?? {};
  const actions = requireObject(root.actions, 'actions', issues) ?? {};
  const clips = requireObject(root.clips, 'clips', issues) ?? {};
  const equipment = requireObject(root.equipment, 'equipment', issues) ?? {};
  const actionMap = root.actionMap === undefined ? {} : requireObject(root.actionMap, 'actionMap', issues) ?? {};
  const sockets = rig ? requireObject(rig.sockets, 'rig.sockets', issues) ?? {} : {};
  const slots = rig ? requireObject(rig.slots, 'rig.slots', issues) ?? {} : {};
  const paletteSlots = palette ? requireObject(palette.slots, 'palette.slots', issues) ?? {} : {};
  const facing = asObject(rig?.facing);

  // SCHEMA_VERSION
  if (root.schemaVersion !== SCHEMA_VERSION) {
    add(issues, 'SCHEMA_VERSION', 'schemaVersion', `expected "${SCHEMA_VERSION}"`);
  }

  // ID_SYNTAX
  checkId(root.id, 'id', issues);
  checkId(rig?.id, 'rig.id', issues);
  checkId(palette?.id, 'palette.id', issues);
  for (const [name, value] of asEntries(sockets)) {
    checkId(name, pathOf('rig.sockets', name), issues);
    const parent = asObject(value)?.parent;
    if (parent !== undefined) checkId(parent, pathOf(pathOf('rig.sockets', name), 'parent'), issues);
  }
  for (const [name] of asEntries(slots)) checkId(name, pathOf('rig.slots', name), issues);
  for (const [name] of asEntries(paletteSlots)) checkId(name, pathOf('palette.slots', name), issues);
  for (const [kind, record] of [
    ['parts', parts],
    ['actions', actions],
    ['clips', clips],
  ] as const) {
    for (const [name, value] of asEntries(record)) {
      checkId(name, pathOf(kind, name), issues);
      checkId(asObject(value)?.id, pathOf(pathOf(kind, name), 'id'), issues);
    }
  }
  for (const [name] of asEntries(equipment)) checkId(name, pathOf('equipment', name), issues);
  for (const [name] of asEntries(actionMap)) checkId(name, pathOf('actionMap', name), issues);

  // RECORD_KEY_MISMATCH
  for (const [kind, record] of [
    ['parts', parts],
    ['actions', actions],
    ['clips', clips],
  ] as const) {
    for (const [name, value] of asEntries(record)) {
      const id = asObject(value)?.id;
      if (id === name) continue;
      add(issues, 'RECORD_KEY_MISMATCH', pathOf(pathOf(kind, name), 'id'), `record key "${name}" !== id "${String(id)}"`);
    }
  }

  // KEY_UNKNOWN — every core object rejects fields it does not declare.
  checkFields(root, BUNDLE_FIELDS, '', issues);
  checkFields(rig, RIG_FIELDS, 'rig', issues);
  checkFields(facing, FACING_FIELDS, 'rig.facing', issues);
  for (const [direction, fallback] of asEntries(facing?.fallbackMap)) {
    checkFields(fallback, FALLBACK_FIELDS, pathOf('rig.facing.fallbackMap', direction), issues);
  }
  for (const [name, socket] of asEntries(sockets)) {
    const socketPath = pathOf('rig.sockets', name);
    checkFields(socket, SOCKET_FIELDS, socketPath, issues);
    if (!isFiniteVec3(asObject(socket)?.pivot)) {
      add(issues, 'SOCKET_SHAPE', pathOf(socketPath, 'pivot'), 'socket pivot must be a Vec3 of finite numbers');
    }
  }
  for (const [name, slot] of asEntries(slots)) {
    checkFields(slot, SLOT_FIELDS, pathOf('rig.slots', name), issues);
  }
  checkFields(palette, PALETTE_FIELDS, 'palette', issues);
  for (const [name, material] of asEntries(paletteSlots)) {
    const materialPath = pathOf('palette.slots', name);
    checkFields(material, MATERIAL_FIELDS, materialPath, issues);
    checkMaterial(material, materialPath, issues, true);
  }
  for (const [name, part] of asEntries(parts)) {
    const partPath = pathOf('parts', name);
    checkFields(part, PART_FIELDS, partPath, issues);
    checkVisibility(asObject(part)?.visibility, pathOf(partPath, 'visibility'), issues);
    checkFields(asObject(part)?.asymmetric, ASYMMETRIC_FIELDS, pathOf(partPath, 'asymmetric'), issues);
    for (const [slot, override] of asEntries(asObject(part)?.slotColorOverrides)) {
      const overridePath = pathOf(pathOf(partPath, 'slotColorOverrides'), slot);
      checkFields(override, MATERIAL_FIELDS, overridePath, issues);
      checkMaterial(override, overridePath, issues, false);
    }
  }
  for (const [name, action] of asEntries(actions)) {
    const actionPath = pathOf('actions', name);
    checkFields(action, ACTION_FIELDS, actionPath, issues);
    const record = asObject(action) ?? {};
    if (record.clipRules !== undefined && !Array.isArray(record.clipRules)) {
      add(issues, 'CLIP_RULE_SHAPE', pathOf(actionPath, 'clipRules'), 'clipRules must be an array');
    }
    for (const [index, rule] of (Array.isArray(record.clipRules) ? record.clipRules : []).entries()) {
      const rulePath = pathOf(pathOf(actionPath, 'clipRules'), String(index));
      const ruleRecord = asObject(rule);
      if (!ruleRecord) {
        add(issues, 'CLIP_RULE_SHAPE', rulePath, 'clipRule must be an object');
        continue;
      }
      checkFields(ruleRecord, CLIP_RULE_FIELDS, rulePath, issues);
      if (
        ruleRecord.whenPartTags !== undefined &&
        (!Array.isArray(ruleRecord.whenPartTags) || !ruleRecord.whenPartTags.every(isString))
      ) {
        add(issues, 'CLIP_RULE_SHAPE', pathOf(rulePath, 'whenPartTags'), 'whenPartTags must be an array of strings');
      }
      if (
        ruleRecord.whenFacing !== undefined &&
        (!isString(ruleRecord.whenFacing) || !DIRECTIONS.includes(ruleRecord.whenFacing))
      ) {
        add(issues, 'CLIP_RULE_SHAPE', pathOf(rulePath, 'whenFacing'), `whenFacing must be one of ${DIRECTIONS.join(', ')}`);
      }
      if (!isString(ruleRecord.clipId) || ruleRecord.clipId.length === 0) {
        add(issues, 'CLIP_RULE_SHAPE', pathOf(rulePath, 'clipId'), 'clipId must be a non-empty string');
      }
    }
    for (const [index, phase] of (Array.isArray(record.phases) ? record.phases : []).entries()) {
      checkFields(phase, PHASE_FIELDS, pathOf(pathOf(actionPath, 'phases'), String(index)), issues);
    }
    for (const [index, event] of (Array.isArray(record.events) ? record.events : []).entries()) {
      checkFields(event, EVENT_FIELDS, pathOf(pathOf(actionPath, 'events'), String(index)), issues);
    }
    for (const [index, volume] of (Array.isArray(record.volumes) ? record.volumes : []).entries()) {
      const volumePath = pathOf(pathOf(actionPath, 'volumes'), String(index));
      checkFields(volume, VOLUME_FIELDS, volumePath, issues);
      checkFields(asObject(volume)?.shape, SHAPE_FIELDS, pathOf(volumePath, 'shape'), issues);
    }
    if (record.combo !== undefined) {
      checkFields(record.combo, COMBO_FIELDS, pathOf(actionPath, 'combo'), issues);
      const branches = asObject(record.combo)?.branches;
      for (const [index, branch] of (Array.isArray(branches) ? branches : []).entries()) {
        checkFields(branch, BRANCH_FIELDS, pathOf(pathOf(actionPath, 'combo.branches'), String(index)), issues);
      }
    }
    checkFields(record.canInterrupt, CAN_INTERRUPT_FIELDS, pathOf(actionPath, 'canInterrupt'), issues);
    checkFields(record.interruptibleBy, INTERRUPTIBLE_BY_FIELDS, pathOf(actionPath, 'interruptibleBy'), issues);
  }
  for (const [name, clip] of asEntries(clips)) {
    const clipPath = pathOf('clips', name);
    checkFields(clip, CLIP_FIELDS, clipPath, issues);
    const record = asObject(clip) ?? {};
    if (!Array.isArray(record.frames) || record.frames.length === 0) {
      add(issues, 'CLIP_SHAPE', pathOf(clipPath, 'frames'), 'clip frames must be a non-empty array');
    } else {
      for (const [index, frame] of record.frames.entries()) {
        checkTransforms(frame, pathOf(pathOf(clipPath, 'frames'), String(index)), issues);
      }
    }
    if (record.facingClips !== undefined && !asObject(record.facingClips)) {
      add(issues, 'CLIP_SHAPE', pathOf(clipPath, 'facingClips'), 'facingClips must be an object');
    }
    for (const [direction, frames] of asEntries(record.facingClips)) {
      if (!Array.isArray(frames) || frames.length === 0) {
        add(
          issues,
          'CLIP_SHAPE',
          pathOf(pathOf(clipPath, 'facingClips'), direction),
          'facing clip frames must be a non-empty array',
        );
        continue;
      }
      for (const [index, frame] of frames.entries()) {
        checkTransforms(frame, pathOf(pathOf(pathOf(clipPath, 'facingClips'), direction), String(index)), issues);
      }
    }
  }

  // REF_UNKNOWN
  for (const [name, socket] of asEntries(sockets)) {
    const parent = asObject(socket)?.parent;
    const parentPath = pathOf(pathOf('rig.sockets', name), 'parent');
    if (isString(parent) && !hasOwn(sockets, parent)) {
      add(issues, 'REF_UNKNOWN', parentPath, `socket parent "${parent}" is not declared`);
      continue;
    }
    const seen = new Set<string>([name]);
    let current: unknown = parent;
    while (isString(current) && hasOwn(sockets, current) && !seen.has(current)) {
      seen.add(current);
      current = asObject(sockets[current])?.parent;
    }
    if (isString(current) && seen.has(current)) {
      add(issues, 'SOCKET_CYCLE', parentPath, `socket parent chain cycles through "${current}"`);
    }
  }
  for (const [name, slot] of asEntries(slots)) {
    const socket = asObject(slot)?.socket;
    if (isString(socket) && !hasOwn(sockets, socket)) {
      add(issues, 'REF_UNKNOWN', pathOf(pathOf('rig.slots', name), 'socket'), `socket "${socket}" is not declared`);
    }
  }
  const checkClipSockets = (clipPath: string, frame: unknown): void => {
    for (const [socket, transform] of asEntries(asObject(frame)?.sockets)) {
      if (!hasOwn(sockets, socket)) {
        add(issues, 'REF_UNKNOWN', pathOf(pathOf(clipPath, 'sockets'), socket), `socket "${socket}" is not declared`);
      }
      const override = asObject(transform)?.partOverride;
      if (isString(override) && !hasOwn(parts, override)) {
        add(
          issues,
          'REF_UNKNOWN',
          pathOf(pathOf(pathOf(clipPath, 'sockets'), socket), 'partOverride'),
          `part "${override}" does not exist`,
        );
      }
    }
  };
  for (const [name, clip] of asEntries(clips)) {
    const clipPath = pathOf('clips', name);
    const record = asObject(clip) ?? {};
    for (const [index, frame] of (Array.isArray(record.frames) ? record.frames : []).entries()) {
      checkClipSockets(pathOf(pathOf(clipPath, 'frames'), String(index)), frame);
    }
    for (const [direction, frames] of asEntries(record.facingClips)) {
      for (const [index, frame] of (Array.isArray(frames) ? frames : []).entries()) {
        checkClipSockets(pathOf(pathOf(pathOf(clipPath, 'facingClips'), direction), String(index)), frame);
      }
    }
  }
  for (const [name, part] of asEntries(parts)) {
    const record = asObject(part) ?? {};
    const partPath = pathOf('parts', name);
    const slot = record.slot;
    if (isString(slot) && !hasOwn(slots, slot)) {
      add(issues, 'REF_UNKNOWN', pathOf(partPath, 'slot'), `slot "${slot}" is not declared`);
    }
    for (const hidden of Array.isArray(record.hidesSlots) ? record.hidesSlots : []) {
      if (!isString(hidden) || hasOwn(slots, hidden)) continue;
      add(issues, 'REF_UNKNOWN', pathOf(partPath, 'hidesSlots'), `slot "${hidden}" is not declared`);
    }
  }
  for (const [slot, partId] of asEntries(equipment)) {
    const partPath = pathOf('equipment', slot);
    if (!hasOwn(slots, slot)) {
      add(issues, 'REF_UNKNOWN', partPath, `slot "${slot}" is not declared`);
    }
    if (!isString(partId) || !hasOwn(parts, partId)) {
      add(issues, 'REF_UNKNOWN', partPath, `part "${String(partId)}" does not exist`);
      continue;
    }
    const partSlot = asObject(parts[partId])?.slot;
    if (partSlot !== slot) {
      add(issues, 'REF_UNKNOWN', partPath, `part "${partId}" is bound to slot "${String(partSlot)}"`);
    }
  }
  const requireAction = (value: unknown, path: string): void => {
    if (isString(value) && hasOwn(actions, value)) return;
    add(issues, 'REF_UNKNOWN', path, `action "${String(value)}" is not declared`);
  };
  const requireClip = (value: unknown, path: string): void => {
    if (isString(value) && hasOwn(clips, value)) return;
    add(issues, 'REF_UNKNOWN', path, `clip "${String(value)}" is not declared`);
  };
  for (const [name, action] of asEntries(actions)) {
    const actionPath = pathOf('actions', name);
    const record = asObject(action) ?? {};
    if (!isString(record.clipId) || record.clipId.length === 0) {
      add(issues, 'CLIP_SHAPE', pathOf(actionPath, 'clipId'), 'action clipId must be a non-empty string');
    } else {
      requireClip(record.clipId, pathOf(actionPath, 'clipId'));
    }
    for (const [index, rule] of (Array.isArray(record.clipRules) ? record.clipRules : []).entries()) {
      requireClip(asObject(rule)?.clipId, pathOf(pathOf(pathOf(actionPath, 'clipRules'), String(index)), 'clipId'));
    }
    for (const [index, branch] of (Array.isArray(asObject(record.combo)?.branches) ? (asObject(record.combo)?.branches as unknown[]) : []).entries()) {
      requireAction(
        asObject(branch)?.nextActionId,
        pathOf(pathOf(pathOf(actionPath, 'combo.branches'), String(index)), 'nextActionId'),
      );
    }
    for (const [index, volume] of (Array.isArray(record.volumes) ? record.volumes : []).entries()) {
      const socket = asObject(volume)?.socket;
      if (socket === undefined) continue;
      if (isString(socket) && hasOwn(sockets, socket)) continue;
      add(
        issues,
        'REF_UNKNOWN',
        pathOf(pathOf(pathOf(actionPath, 'volumes'), String(index)), 'socket'),
        `socket "${String(socket)}" is not declared`,
      );
    }
  }
  for (const [logicalId, actionId] of asEntries(actionMap)) {
    if (isString(actionId) && actionId.length > 0 && hasOwn(actions, actionId)) continue;
    add(issues, 'REF_UNKNOWN', pathOf('actionMap', logicalId), `action "${String(actionId)}" is not declared`);
  }
  for (const [name, part] of asEntries(parts)) {
    for (const [logicalId, actionId] of asEntries(asObject(part)?.actionOverrides)) {
      if (isString(actionId) && actionId.length > 0 && hasOwn(actions, actionId)) continue;
      add(
        issues,
        'REF_UNKNOWN',
        pathOf(pathOf(pathOf('parts', name), 'actionOverrides'), logicalId),
        `action "${String(actionId)}" is not declared`,
      );
    }
  }

  // REF_MATERIAL — symbols and voxels name a material slot on the palette or the part.
  for (const [name, part] of asEntries(parts)) {
    const record = asObject(part) ?? {};
    const partPath = pathOf('parts', name);
    const overrides = asObject(record.slotColorOverrides) ?? {};
    const known = (material: unknown): boolean =>
      isString(material) && (hasOwn(paletteSlots, material) || hasOwn(overrides, material));
    const representations = asObject(record.representations) ?? {};
    for (const [symbol, symbolDef] of asEntries(asObject(representations['pxs-2d'])?.symbols)) {
      const material = asObject(symbolDef)?.slot;
      if (material === undefined || known(material)) continue;
      add(
        issues,
        'REF_MATERIAL',
        pathOf(pathOf(pathOf(pathOf(partPath, 'representations.pxs-2d'), 'symbols'), symbol), 'slot'),
        `material "${String(material)}" is not declared`,
      );
    }
    const voxels = asObject(representations['vox-3d'])?.voxels;
    for (const [index, voxel] of (Array.isArray(voxels) ? voxels : []).entries()) {
      const material = Array.isArray(voxel) ? voxel[3] : undefined;
      if (known(material)) continue;
      add(
        issues,
        'REF_MATERIAL',
        pathOf(pathOf(pathOf(partPath, 'representations.vox-3d'), 'voxels'), String(index)),
        `material "${String(material)}" is not declared`,
      );
    }
  }

  // REF_FACING — every used direction is admitted by `facing.mode`.
  const admitted = DIRECTIONS_BY_MODE[String(facing?.mode)] ?? [];
  for (const [name, clip] of asEntries(clips)) {
    for (const [direction] of asEntries(asObject(clip)?.facingClips)) {
      if (admitted.includes(direction)) continue;
      add(
        issues,
        'REF_FACING',
        pathOf(pathOf('clips', name), 'facingClips'),
        `facing "${direction}" is not admitted by mode "${String(facing?.mode)}"`,
      );
    }
  }
  for (const [name, action] of asEntries(actions)) {
    for (const [index, rule] of (Array.isArray(asObject(action)?.clipRules) ? (asObject(action)?.clipRules as unknown[]) : []).entries()) {
      const direction = asObject(rule)?.whenFacing;
      if (direction === undefined) continue;
      if (!isString(direction) || !DIRECTIONS.includes(direction)) continue;
      if (admitted.includes(direction)) continue;
      add(
        issues,
        'REF_FACING',
        pathOf(pathOf(pathOf('actions', name), 'clipRules'), `${index}.whenFacing`),
        `facing "${String(direction)}" is not admitted by mode "${String(facing?.mode)}"`,
      );
    }
  }

  // SLOT_REQUIRED
  for (const [name, slot] of asEntries(slots)) {
    if (asObject(slot)?.required !== true || hasOwn(equipment, name)) continue;
    add(issues, 'SLOT_REQUIRED', pathOf('rig.slots', name), `required slot "${name}" has no equipment entry`);
  }

  // ROUTE_AMBIGUOUS_OVERRIDE
  const overridesByAction = new Map<string, Array<{ slot: string; priority: number }>>();
  for (const [slotName, partId] of asEntries(equipment)) {
    if (!isString(partId) || !hasOwn(parts, partId)) continue;
    const override = asObject(asObject(parts[partId])?.actionOverrides);
    if (!override) continue;
    const priority = asObject(slots[slotName])?.actionOverridePriority;
    const rank = typeof priority === 'number' ? priority : 0;
    for (const logicalId of Object.keys(override)) {
      const previous = overridesByAction.get(logicalId) ?? [];
      if (previous.some((entry) => entry.priority === rank && entry.slot !== slotName)) {
        add(
          issues,
          'ROUTE_AMBIGUOUS_OVERRIDE',
          pathOf(pathOf('parts', partId), 'actionOverrides'),
          `logical action "${logicalId}" is overridden by two slots at priority ${rank}`,
        );
      }
      previous.push({ slot: slotName, priority: rank });
      overridesByAction.set(logicalId, previous);
    }
  }

  // GRID_RECT
  for (const [name, part] of asEntries(parts)) {
    const representationPath = pathOf(pathOf(pathOf('parts', name), 'representations'), 'pxs-2d');
    const representation = asObject(asObject(asObject(part)?.representations)?.['pxs-2d']);
    checkGridRect(representation?.grid, pathOf(representationPath, 'grid'), issues);
    const anchor = representation?.anchor;
    if (
      anchor !== undefined &&
      (!Array.isArray(anchor) ||
        anchor.length !== 2 ||
        !anchor.every((entry) => typeof entry === 'number' && Number.isInteger(entry)))
    ) {
      add(issues, 'ANCHOR_SHAPE', pathOf(representationPath, 'anchor'), 'anchor must be a pair of integers');
    }
    if (representation?.variants !== undefined && !asObject(representation.variants)) {
      add(issues, 'GRID_RECT', pathOf(representationPath, 'variants'), 'variants must be an object');
    }
    for (const [variant, payload] of asEntries(representation?.variants)) {
      const variantRecord = asObject(payload);
      const variantPath = pathOf(pathOf(representationPath, 'variants'), variant);
      if (!variantRecord) {
        add(issues, 'GRID_RECT', variantPath, 'variant must be an object');
        continue;
      }
      checkGridRect(variantRecord.grid, pathOf(variantPath, 'grid'), issues);
      const variantAnchor = variantRecord.anchor;
      if (
        variantAnchor !== undefined &&
        (!Array.isArray(variantAnchor) ||
          variantAnchor.length !== 2 ||
          !variantAnchor.every((entry) => typeof entry === 'number' && Number.isInteger(entry)))
      ) {
        add(issues, 'ANCHOR_SHAPE', pathOf(variantPath, 'anchor'), 'variant anchor must be a pair of integers');
      }
    }
  }

  return { ok: !issues.some((issue) => issue.severity === 'error'), issues };
}
