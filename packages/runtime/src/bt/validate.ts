import { ID_RE, resolveActionId } from '@pxs-gen/protocol';
import type { CharacterBundle, Issue } from '@pxs-gen/protocol';
import { isBtJson } from './blackboard.ts';
import type { BtValidationOptions, BtValidationResult, BtVocabularyVerdict } from './types.ts';

const DIRECTIONS = new Set(['e', 'w', 'n', 's', 'ne', 'nw', 'se', 'sw']);
const CHECK_OPS = new Set(['lt', 'lte', 'gt', 'gte', 'eq', 'ne', 'exists']);
const CHECK_SOURCES = new Set(['sensor', 'persistent', 'episode']);
const SCOPES = new Set(['persistent', 'episode']);
const POLICIES = new Set(['require_all', 'require_one']);
const RUNTIME_EVENT_NAMES = new Set(['action_start', 'action_end', 'action_interrupted', 'custom_action']);

const COMPOSITE_TYPES = new Set(['sequence', 'selector', 'parallel']);
const DECORATOR_TYPES = new Set(['cooldown', 'timeout']);
const KNOWN_LEAF_TYPES = new Set(['play_action', 'move_to', 'face', 'equip', 'wait', 'check', 'set_bb', 'emit']);

const LEAF_PARAM_KEYS: Record<string, readonly string[]> = {
  play_action: ['action', 'inputTag', 'restart'],
  move_to: ['target'],
  face: ['direction'],
  equip: ['slot', 'part'],
  wait: ['durationMs'],
  check: ['key', 'op', 'value', 'from'],
  set_bb: ['key', 'value', 'scope'],
  emit: ['event', 'payload'],
};

type Json = Record<string, unknown>;

function asPlainObject(value: unknown): Json | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return undefined;
  return value as Json;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isVec3(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((entry) => typeof entry === 'number' && Number.isFinite(entry))
  );
}

export function validateBehaviorTree(
  tree: unknown,
  bundle: CharacterBundle,
  options: BtValidationOptions = {},
): BtValidationResult {
  const mode = options.mode === 'strict' ? 'strict' : 'lenient';
  const issues: Issue[] = [];
  const vocabulary: BtVocabularyVerdict[] = [];
  const pluginActions = new Set<string>();
  for (const plugin of options.plugins ?? []) {
    for (const action of plugin.vocabulary?.actions ?? []) pluginActions.add(action);
  }
  const authoredEventTypes = new Set<string>();
  for (const action of Object.values(bundle.actions ?? {})) {
    for (const event of action?.events ?? []) {
      if (typeof event?.type === 'string') authoredEventTypes.add(event.type);
    }
  }

  const structural = (path: string, message: string): void => {
    issues.push({ code: 'BT_TREE_INVALID', severity: 'error', path, message });
  };
  const unknownVocab = (path: string, kind: BtVocabularyVerdict['kind'], name: string, message: string): void => {
    vocabulary.push({ path, kind, name, verdict: 'unknown_preserved' });
    issues.push({
      code: 'unknown_preserved',
      severity: mode === 'strict' ? 'error' : 'warning',
      path,
      message,
    });
  };

  const root = asPlainObject(tree);
  if (!root) {
    structural('root', 'tree must be a JSON object');
    return { ok: false, issues, vocabulary };
  }
  if (root.schema !== 'pxs-gen/bt/1') structural('schema', 'tree schema must be "pxs-gen/bt/1"');
  if (typeof root.id !== 'string' || !ID_RE.test(root.id)) structural('id', 'tree id must match ID_RE');
  if (!('root' in root)) {
    structural('root', 'tree requires a root node');
    return { ok: false, issues, vocabulary };
  }

  const seenIds = new Set<string>();
  let nodeCount = 0;

  const checkParamsJson = (path: string, params: Json): void => {
    for (const key of Object.keys(params)) {
      if (params[key] === undefined) {
        structural(`${path}.${key}`, 'param value must be JSON');
      }
    }
  };

  const walkLeaf = (node: Json, path: string): void => {
    const type = node.type as string;
    if (node.waitForCompletion !== undefined && typeof node.waitForCompletion !== 'boolean') {
      structural(`${path}.waitForCompletion`, 'waitForCompletion must be a boolean');
    }
    const rawParams = node.params;
    let params: Json = {};
    if (rawParams !== undefined) {
      const parsed = asPlainObject(rawParams);
      if (!parsed) {
        structural(`${path}.params`, 'params must be a JSON object');
      } else {
        params = parsed;
      }
    }
    if (KNOWN_LEAF_TYPES.has(type)) {
      vocabulary.push({ path, kind: 'intent', name: type, verdict: 'valid_builtin' });
      const allowed = LEAF_PARAM_KEYS[type];
      for (const key of Object.keys(params)) {
        if (!allowed.includes(key)) structural(`${path}.params.${key}`, `unknown param "${key}" for ${type}`);
      }
      const requireParam = (key: string, check: (value: unknown) => boolean, message: string): void => {
        if (!(key in params)) {
          structural(`${path}.params.${key}`, `missing required param "${key}"`);
          return;
        }
        if (!check(params[key])) structural(`${path}.params.${key}`, message);
      };
      switch (type) {
        case 'play_action': {
          requireParam('action', isNonEmptyString, 'action must be a non-empty string');
          if ('inputTag' in params && typeof params.inputTag !== 'string') {
            structural(`${path}.params.inputTag`, 'inputTag must be a string');
          }
          if ('restart' in params && typeof params.restart !== 'boolean') {
            structural(`${path}.params.restart`, 'restart must be a boolean');
          }
          const action = params.action;
          if (isNonEmptyString(action)) {
            const actionPath = `${path}.params.action`;
            if (resolveActionId(bundle, action) !== null) {
              vocabulary.push({ path: actionPath, kind: 'action', name: action, verdict: 'valid_builtin' });
            } else if (pluginActions.has(action)) {
              vocabulary.push({ path: actionPath, kind: 'action', name: action, verdict: 'valid_registered' });
            } else {
              unknownVocab(actionPath, 'action', action, `action "${action}" does not resolve`);
            }
          }
          break;
        }
        case 'move_to':
          requireParam('target', isVec3, 'target must be a [number, number, number]');
          break;
        case 'face':
          requireParam('direction', (value) => typeof value === 'string' && DIRECTIONS.has(value), 'direction must be a DirectionId');
          break;
        case 'equip':
          requireParam('slot', isNonEmptyString, 'slot must be a non-empty string');
          requireParam('part', isNonEmptyString, 'part must be a non-empty string');
          break;
        case 'wait':
          requireParam('durationMs', (value) => isFiniteNumber(value) && value > 0, 'durationMs must be a positive finite number');
          break;
        case 'check': {
          requireParam('key', isNonEmptyString, 'key must be a non-empty string');
          requireParam('op', (value) => typeof value === 'string' && CHECK_OPS.has(value), 'op must be one of lt lte gt gte eq ne exists');
          if ('value' in params && !isBtJson(params.value)) structural(`${path}.params.value`, 'value must be JSON');
          if ('from' in params && (typeof params.from !== 'string' || !CHECK_SOURCES.has(params.from))) {
            structural(`${path}.params.from`, 'from must be sensor, persistent or episode');
          }
          break;
        }
        case 'set_bb':
          requireParam('key', isNonEmptyString, 'key must be a non-empty string');
          if (!('value' in params)) structural(`${path}.params.value`, 'missing required param "value"');
          else if (!isBtJson(params.value)) structural(`${path}.params.value`, 'value must be JSON');
          if ('scope' in params && (typeof params.scope !== 'string' || !SCOPES.has(params.scope))) {
            structural(`${path}.params.scope`, 'scope must be persistent or episode');
          }
          break;
        case 'emit': {
          requireParam('event', isNonEmptyString, 'event must be a non-empty string');
          if ('payload' in params && !isBtJson(params.payload)) structural(`${path}.params.payload`, 'payload must be JSON');
          const eventName = params.event;
          if (isNonEmptyString(eventName)) {
            const eventPath = `${path}.params.event`;
            if (RUNTIME_EVENT_NAMES.has(eventName) || authoredEventTypes.has(eventName)) {
              vocabulary.push({ path: eventPath, kind: 'event', name: eventName, verdict: 'valid_builtin' });
            } else {
              unknownVocab(eventPath, 'event', eventName, `emit event "${eventName}" is not a known event type`);
            }
          }
          break;
        }
        default:
          break;
      }
    } else {
      checkParamsJson(`${path}.params`, params);
      for (const [key, value] of Object.entries(params)) {
        if (!isBtJson(value)) structural(`${path}.params.${key}`, 'param value must be JSON');
      }
      unknownVocab(path, 'intent', type, `unknown leaf node type "${type}"`);
    }
  };

  const walk = (candidate: unknown, path: string, depth: number): void => {
    if (depth > 64) {
      structural(path, 'tree depth exceeds 64');
      return;
    }
    nodeCount += 1;
    if (nodeCount > 4096) {
      structural(path, 'tree exceeds 4096 nodes');
      return;
    }
    const node = asPlainObject(candidate);
    if (!node) {
      structural(path, 'node must be a JSON object');
      return;
    }
    if (typeof node.id !== 'string' || !ID_RE.test(node.id)) {
      structural(`${path}.id`, 'node id must match ID_RE');
    } else if (seenIds.has(node.id)) {
      structural(`${path}.id`, `duplicate node id "${node.id}"`);
    } else {
      seenIds.add(node.id);
    }
    if (typeof node.type !== 'string' || node.type.length === 0) {
      structural(`${path}.type`, 'node type must be a non-empty string');
      return;
    }
    const type = node.type;
    if (COMPOSITE_TYPES.has(type)) {
      vocabulary.push({ path, kind: 'intent', name: type, verdict: 'valid_builtin' });
      const children = node.children;
      if (!Array.isArray(children) || children.length === 0) {
        structural(`${path}.children`, `${type} requires at least one child`);
      } else {
        for (let index = 0; index < children.length; index += 1) {
          walk(children[index], `${path}.children[${index}]`, depth + 1);
        }
      }
      if (type === 'parallel') {
        if (typeof node.policy !== 'string' || !POLICIES.has(node.policy)) {
          structural(`${path}.policy`, 'parallel requires policy require_all or require_one');
        }
      }
      return;
    }
    if (DECORATOR_TYPES.has(type)) {
      vocabulary.push({ path, kind: 'intent', name: type, verdict: 'valid_builtin' });
      if (!isFiniteNumber(node.durationMs) || node.durationMs <= 0) {
        structural(`${path}.durationMs`, 'durationMs must be a positive finite number');
      }
      const child = node.child;
      if (child === undefined) {
        structural(`${path}.child`, `${type} requires exactly one child`);
      } else if (!asPlainObject(child)) {
        structural(`${path}.child`, `${type} child must be a single node object`);
      } else {
        walk(child, `${path}.child`, depth + 1);
      }
      return;
    }
    walkLeaf(node, path);
  };

  walk(root.root, 'root', 1);
  const ok = !issues.some((issue) => issue.severity === 'error');
  return { ok, issues, vocabulary };
}
