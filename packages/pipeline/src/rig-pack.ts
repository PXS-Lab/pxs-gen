/**
 * One-command rig pack compiler.
 *
 * Parses the four frozen `<actionId>...` spec forms used by `pxs-gen rig pack`,
 * compiles a complete 24-color zero-ghosting rig bundle (no hair layers,
 * `rle-b64/1` payloads), writes canonical JSON, and returns summary metrics.
 */

import { existsSync, readFileSync, statSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import { SIDE_CHIBI_64_ACTION_PRESETS } from './action-presets.ts';
import { canonicalStringify } from './canonical-json.ts';
import type { ActionSpec } from './ik-emitter.ts';
import {
  compileRigCharacter,
  type RawActionDirectionInput,
  type RawActionInput,
  type RawOutfitInput,
  type RigCharacterBundle,
  type RigTelemetry,
  type SerializedActionDirection,
  type SerializedLayerSet,
} from './rig-pipeline.ts';
import { maxPaletteColorsForProfile, RIG_PROFILES, getRigProfile, type RigProfile, type RigProfileId } from './rig-profile.ts';

export interface RigPackSummary {
  id: string;
  profile: RigProfileId;
  out: string;
  bytes: number;
  layerCount: number;
  actions: string[];
  directions: string[];
  maxLeakPct: number;
  floatingFootAlerts: number;
}

export interface RigPackOptions {
  /** Character id; required unless `base` supplies it. */
  id?: string;
  /** Profile id; required unless `base` supplies it. */
  profile?: string;
  /** Parsed action inputs, typically from `parseRigPackSpecs`. */
  actions: readonly RawActionInput[];
  out: string;
  outfitId?: string;
  outfitLabel?: string;
  /** Existing complete bundle to extend incrementally; untouched actions and outfits stay byte-identical. */
  base?: RigCharacterBundle;
}

export type RigPackPathResolver = (path: string) => string;

interface SingleDraft {
  kind: 'single';
  input: RawActionInput;
}

interface MultiDirectionDraft {
  kind: 'multi';
  cardCount: number;
  directions: Map<string, readonly string[]>;
}

type ActionDraft = SingleDraft | MultiDirectionDraft;

function fail(message: string): never {
  throw new Error(`rig pack: ${message}`);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function resolveProfile(profileId: string): RigProfile {
  if (typeof profileId !== 'string' || !Object.hasOwn(RIG_PROFILES, profileId)) {
    fail(`unsupported rig profile: ${String(profileId)} (supported: ${Object.keys(RIG_PROFILES).join(', ')})`);
  }
  return getRigProfile(profileId);
}

function resolveFile(path: string, resolved: string, kind: 'raw sheet' | 'action spec'): string {
  if (!existsSync(resolved)) {
    fail(`missing ${kind} "${path}" (resolved to "${resolved}")`);
  }
  let isFile = false;
  try {
    isFile = statSync(resolved).isFile();
  } catch (error) {
    fail(`cannot access ${kind} "${path}" (resolved to "${resolved}"): ${errorMessage(error)}`);
  }
  if (!isFile) fail(`${kind} "${path}" is not a file (resolved to "${resolved}")`);
  return resolved;
}

function validateActionId(actionId: string, spec: string): void {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(actionId)) {
    fail(`malformed action id "${actionId}" in spec "${spec}"`);
  }
}

function loadCustomActionSpec(path: string, resolved: string, profile: RigProfile): ActionSpec {
  let text: string;
  try {
    text = readFileSync(resolved, 'utf8');
  } catch (error) {
    fail(`cannot read action spec "${path}" (resolved to "${resolved}"): ${errorMessage(error)}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch (error) {
    fail(`invalid action spec "${path}": not valid JSON: ${errorMessage(error)}`);
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    fail(`invalid action spec "${path}": expected a JSON object`);
  }
  const record = parsed as Record<string, unknown>;
  if (record.schemaVersion !== 'pxs-action/1') {
    fail(`invalid action spec "${path}": schemaVersion must be "pxs-action/1" (got ${JSON.stringify(record.schemaVersion)})`);
  }
  if (typeof record.id !== 'string' || record.id.length === 0) {
    fail(`invalid action spec "${path}": id must be a non-empty string`);
  }
  if (record.profile !== profile.id) {
    fail(`invalid action spec "${path}": profile must be "${profile.id}" (got ${JSON.stringify(record.profile)})`);
  }
  if (
    typeof record.frameDurationMs !== 'number'
    || !Number.isFinite(record.frameDurationMs)
    || record.frameDurationMs <= 0
  ) {
    fail(`invalid action spec "${path}": frameDurationMs must be a positive number`);
  }
  if (record.loop !== undefined && typeof record.loop !== 'boolean') {
    fail(`invalid action spec "${path}": loop must be a boolean`);
  }
  if (!Array.isArray(record.frames) || record.frames.length === 0) {
    fail(`invalid action spec "${path}": frames must be a non-empty array`);
  }
  if (record.frames.length !== 4) {
    fail(`invalid action spec "${path}": expected 4 frames for profile ${profile.id} (got ${record.frames.length})`);
  }
  for (let index = 0; index < record.frames.length; index += 1) {
    const frame = record.frames[index];
    if (frame === null || typeof frame !== 'object' || Array.isArray(frame)) {
      fail(`invalid action spec "${path}": frames[${index}] must be an object`);
    }
  }
  return parsed as ActionSpec;
}

function parseSingleSpec(
  actionId: string,
  right: string,
  spec: string,
  profile: RigProfile,
  resolvePath: RigPackPathResolver,
): RawActionInput {
  if (profile.id !== 'side_chibi_64') {
    fail(
      `single-direction action spec "${spec}" is only supported for side_chibi_64 `
      + `(got profile ${profile.id}; use "<actionId>:<DIR>=<rawPath>")`,
    );
  }
  const atIndex = right.lastIndexOf('@');
  if (atIndex !== -1) {
    if (atIndex === 0 || atIndex === right.length - 1) {
      fail(`malformed action spec "${spec}": expected <rawPath>@<action.json>`);
    }
    const rawPath = right.slice(0, atIndex);
    const actionPath = right.slice(atIndex + 1);
    const resolvedRaw = resolveFile(rawPath, resolvePath(rawPath), 'raw sheet');
    const resolvedAction = resolveFile(actionPath, resolvePath(actionPath), 'action spec');
    const keyframes = loadCustomActionSpec(actionPath, resolvedAction, profile);
    return {
      id: actionId,
      baseRawPath: resolvedRaw,
      keyframes,
      ...(keyframes.preserveAirLift === undefined ? {} : { preserveAirLift: keyframes.preserveAirLift }),
    };
  }

  if (!Object.hasOwn(SIDE_CHIBI_64_ACTION_PRESETS, actionId)) {
    fail(
      `unknown action "${actionId}" for profile side_chibi_64 `
      + `(supported presets: ${Object.keys(SIDE_CHIBI_64_ACTION_PRESETS).join(', ')}; `
      + 'use "<actionId>=<rawPath>@<action.json>" for a custom spec)',
    );
  }
  const preset = SIDE_CHIBI_64_ACTION_PRESETS[actionId]!;
  const resolvedRaw = resolveFile(right, resolvePath(right), 'raw sheet');
  return {
    id: actionId,
    baseRawPath: resolvedRaw,
    keyframes: preset,
    ...(preset.preserveAirLift === undefined ? {} : { preserveAirLift: preset.preserveAirLift }),
  };
}

function parseDirectionalSpec(
  actionId: string,
  direction: string,
  right: string,
  spec: string,
  profile: RigProfile,
  resolvePath: RigPackPathResolver,
): { paths: readonly string[]; cardCount: number } {
  const canonical = profile.directions.canonical;
  if (!canonical.includes(direction)) {
    if (profile.directions.codes.includes(direction)) {
      fail(
        `direction "${direction}" is not canonical for profile ${profile.id} `
        + `(canonical directions: ${canonical.join(', ')})`,
      );
    }
    fail(
      `unsupported direction "${direction}" for profile ${profile.id} `
      + `(supported canonical directions: ${canonical.join(', ')})`,
    );
  }

  const isHeroic128 = profile.id === 'heroic_128' || profile.id === 'heroic_128_iso8';
  const isHeroic256 = profile.id === 'heroic_256' || profile.id === 'heroic_256_iso8';
  const cards = right.split(',');
  if (cards.length > 4 || cards.length === 3 || cards.some((card) => card.length === 0)) {
    fail(`malformed action spec "${spec}": expected <rawPath>, <h0.png>,<h1.png>, or <h0.png>,<h1.png>,<h2.png>,<h3.png>`);
  }
  if (cards.length === 4) {
    if (!isHeroic256) {
      fail(
        `quad-card action spec "${spec}" is only supported for heroic_256 and heroic_256_iso8 `
        + `(got profile ${profile.id})`,
      );
    }
    const paths = cards.map((card) => resolveFile(card, resolvePath(card), 'raw sheet'));
    return { paths, cardCount: 4 };
  }
  if (cards.length === 2) {
    if (!isHeroic128 && !isHeroic256) {
      fail(
        `dual-card action spec "${spec}" is only supported for heroic_128, heroic_128_iso8, heroic_256, and heroic_256_iso8 `
        + `(got profile ${profile.id})`,
      );
    }
    const paths = cards.map((card) => resolveFile(card, resolvePath(card), 'raw sheet'));
    return { paths, cardCount: 2 };
  }

  if (isHeroic256) {
    fail(
      `single-card action spec "${spec}" is unsupported for profile ${profile.id} `
      + '(use dual-card 1x4 "<h0.png>,<h1.png>" or quad-card 1x2 "<h0.png>,<h1.png>,<h2.png>,<h3.png>")',
    );
  }
  if (!isHeroic128 && (profile.virtualGrid.layout !== '2x4' || canonical.length <= 1)) {
    fail(
      `directional action spec "${spec}" requires a multi-direction 2x4 profile `
      + `(got ${profile.id}; heroic_128 and heroic_128_iso8 accept single-card 2x4 or dual-card "<h0.png>,<h1.png>" specs)`,
    );
  }
  const resolved = resolveFile(right, resolvePath(right), 'raw sheet');
  return { paths: [resolved], cardCount: 1 };
}

/**
 * Parses `rig pack --action` specs into `RawActionInput[]`.
 *
 * Supported forms:
 * - `<actionId>=<rawPath>` (side_chibi_64 preset action)
 * - `<actionId>=<rawPath>@<action.json>` (side_chibi_64 custom pxs-action/1 spec)
 * - `<actionId>:<DIR>=<rawPath>` (multi-direction 2x4 profile)
 * - `<actionId>:<DIR>=<h0.png>,<h1.png>` (heroic_128* dual-card 1x4 or heroic_256* dual-card 1x4/1x2)
 * - `<actionId>:<DIR>=<h0.png>,<h1.png>,<h2.png>,<h3.png>` (heroic_256* quad-card 1x2 cycle)
 */
export function parseRigPackSpecs(
  specs: readonly string[],
  profileId: string,
  resolvePath: RigPackPathResolver,
): RawActionInput[] {
  if (!Array.isArray(specs) || specs.length === 0) {
    fail('at least one --action spec is required');
  }
  const profile = resolveProfile(profileId);
  const drafts = new Map<string, ActionDraft>();

  for (const rawSpec of specs) {
    if (typeof rawSpec !== 'string' || rawSpec.length === 0) {
      fail('malformed action spec: expected a non-empty spec string');
    }
    const eqIndex = rawSpec.indexOf('=');
    if (eqIndex <= 0 || eqIndex === rawSpec.length - 1) {
      fail(
        `malformed action spec "${rawSpec}" (expected <actionId>=<rawPath>, `
        + '<actionId>=<rawPath>@<action.json>, <actionId>:<DIR>=<rawPath>, '
        + 'or <actionId>:<DIR>=<h0.png>,<h1.png>)',
      );
    }
    const left = rawSpec.slice(0, eqIndex);
    const right = rawSpec.slice(eqIndex + 1);
    const colonIndex = left.indexOf(':');

    if (colonIndex === -1) {
      validateActionId(left, rawSpec);
      const existing = drafts.get(left);
      if (existing !== undefined) {
        fail(`duplicate action spec for action "${left}"`);
      }
      drafts.set(left, {
        kind: 'single',
        input: parseSingleSpec(left, right, rawSpec, profile, resolvePath),
      });
      continue;
    }

    if (colonIndex === 0 || colonIndex === left.length - 1 || left.indexOf(':', colonIndex + 1) !== -1) {
      fail(`malformed action spec "${rawSpec}": expected <actionId>:<DIR>=<rawPath>`);
    }
    const actionId = left.slice(0, colonIndex);
    const direction = left.slice(colonIndex + 1);
    validateActionId(actionId, rawSpec);
    const parsed = parseDirectionalSpec(actionId, direction, right, rawSpec, profile, resolvePath);
    const existing = drafts.get(actionId);
    if (existing !== undefined && existing.kind === 'single') {
      fail(`action "${actionId}" mixes single-direction and directional specs`);
    }
    const draft: MultiDirectionDraft = existing ?? { kind: 'multi', cardCount: parsed.cardCount, directions: new Map() };
    if (draft.directions.has(direction)) {
      fail(`duplicate action spec for action "${actionId}" direction "${direction}"`);
    }
    if (draft.cardCount !== parsed.cardCount) {
      if ((draft.cardCount === 1 && parsed.cardCount === 2) || (draft.cardCount === 2 && parsed.cardCount === 1)) {
        fail(`action "${actionId}" mixes single-card and dual-card specs`);
      }
      fail(`action "${actionId}" mixes ${draft.cardCount}-card and ${parsed.cardCount}-card specs`);
    }
    draft.directions.set(direction, parsed.paths);
    if (existing === undefined) drafts.set(actionId, draft);
  }

  const canonical = profile.directions.canonical;
  const actions: RawActionInput[] = [];
  for (const actionId of [...drafts.keys()].sort()) {
    const draft = drafts.get(actionId)!;
    if (draft.kind === 'single') {
      actions.push(draft.input);
      continue;
    }
    const missing = canonical.filter((direction) => !draft.directions.has(direction));
    if (missing.length > 0) {
      fail(
        `action "${actionId}" is missing canonical direction(s) ${missing.join(', ')} for profile ${profile.id} `
        + `(required: ${canonical.join(', ')})`,
      );
    }
    const directions: Record<string, RawActionDirectionInput> = {};
    for (const direction of canonical) {
      const paths = draft.directions.get(direction)!;
      directions[direction] = draft.cardCount > 1
        ? { baseRawPaths: [...paths] }
        : { baseRawPath: paths[0] };
    }
    actions.push({ id: actionId, directions });
  }
  return actions;
}

function buildPackOutfit(id: string, label: string, actions: readonly RawActionInput[], profileId: string): RawOutfitInput {
  const rawPaths: Record<string, string> = {};
  const directionRawPaths: Record<string, Record<string, string | readonly string[]>> = {};

  for (const action of actions) {
    if (action.directions !== undefined) {
      const perDirection: Record<string, string | readonly string[]> = {};
      for (const [direction, input] of Object.entries(action.directions)) {
        if (input.baseRawPaths !== undefined) {
          perDirection[direction] = [...input.baseRawPaths];
        } else if (input.baseRawPath !== undefined) {
          perDirection[direction] = input.baseRawPath;
        } else {
          fail(`action "${action.id}" direction "${direction}" is missing baseRawPath for outfit mapping`);
        }
      }
      directionRawPaths[action.id] = perDirection;
    } else {
      const path = action.baseRawPath;
      if (path === undefined) fail(`action "${action.id}" is missing baseRawPath for outfit mapping`);
      rawPaths[action.id] = path;
    }
  }

  return {
    id,
    label,
    composition: 'complete',
    paletteColors: maxPaletteColorsForProfile(profileId),
    ...(Object.keys(rawPaths).length === 0 ? {} : { rawPaths }),
    ...(Object.keys(directionRawPaths).length === 0 ? {} : { directionRawPaths }),
  };
}

interface PackOutfitPlan {
  /** Target outfit only; base outfits not targeted stay untouched in the merged bundle. */
  outfits: RawOutfitInput[];
  targetId?: string;
}

const RESERVED_OUTFIT_IDS: Record<string, boolean> = { ['__proto__']: true, constructor: true, prototype: true };

function buildPackOutfits(options: RigPackOptions, profileId: string): PackOutfitPlan {
  if (options.outfitId !== undefined && (typeof options.outfitId !== 'string' || options.outfitId.length === 0)) {
    fail('outfit id must be a non-empty string');
  }
  if (options.outfitId !== undefined && Object.hasOwn(RESERVED_OUTFIT_IDS, options.outfitId)) {
    fail(`outfit id "${options.outfitId}" is reserved`);
  }
  if (options.outfitLabel !== undefined && (typeof options.outfitLabel !== 'string' || options.outfitLabel.length === 0)) {
    fail('outfit label must be a non-empty string');
  }
  if (options.base === undefined) {
    if (options.outfitId === undefined && options.outfitLabel === undefined) return { outfits: [] };
    const id = options.outfitId ?? 'outfit';
    const label = options.outfitLabel ?? id;
    return { outfits: [buildPackOutfit(id, label, options.actions, profileId)], targetId: id };
  }

  const baseOutfits = options.base.outfits;
  const baseOutfitIds = Object.keys(baseOutfits);
  let targetId: string | undefined;
  if (options.outfitId !== undefined) targetId = options.outfitId;
  else if (options.outfitLabel !== undefined) targetId = 'outfit';
  else if (baseOutfitIds.length === 1) targetId = baseOutfitIds[0];
  else if (baseOutfitIds.length > 1) {
    fail(`base bundle has multiple outfits (${[...baseOutfitIds].sort().join(', ')}); pass --outfit-id to select the target outfit`);
  }
  if (targetId === undefined) return { outfits: [] };

  const existing = Object.hasOwn(baseOutfits, targetId) ? baseOutfits[targetId] : undefined;
  if (existing === undefined) {
    const supplied = new Set(options.actions.map((action) => action.id));
    const missing = Object.keys(options.base.actions).filter((actionId) => !supplied.has(actionId)).sort();
    if (missing.length > 0) {
      fail(
        `cannot add complete outfit "${targetId}": no art supplied for bundle action(s) ${missing.join(', ')}; `
        + 'pass --action for every action in the bundle',
      );
    }
  }
  const label = options.outfitLabel ?? existing?.label ?? targetId;
  const built = buildPackOutfit(targetId, label, options.actions, profileId);
  return { outfits: [existing === undefined ? built : { ...existing, ...built }], targetId };
}

/** Replaces only the target outfit's layer set inside a compiled action's outfit map. */
function mergePackActionOutfits(
  baseOutfits: NonNullable<SerializedActionDirection['outfits']>,
  compiledOutfits: NonNullable<SerializedActionDirection['outfits']> | undefined,
  targetOutfitId: string,
): { outfits: Record<string, SerializedLayerSet>; changed: boolean } {
  const outfits: Record<string, SerializedLayerSet> = { ...baseOutfits };
  const targetSet = compiledOutfits?.[targetOutfitId];
  if (targetSet === undefined) return { outfits, changed: false };
  outfits[targetOutfitId] = targetSet;
  return { outfits, changed: true };
}

function mergePackAction(
  baseAction: RigCharacterBundle['actions'][string],
  compiledAction: RigCharacterBundle['actions'][string],
  targetOutfitId: string,
): RigCharacterBundle['actions'][string] {
  if (compiledAction.directions !== undefined) {
    const directions: Record<string, SerializedActionDirection> = { ...compiledAction.directions };
    for (const [direction, view] of Object.entries(compiledAction.directions)) {
      const merged = mergePackActionOutfits(
        baseAction.directions?.[direction]?.outfits ?? {},
        view.outfits,
        targetOutfitId,
      );
      const { outfits: _compiledOutfits, ...rest } = view;
      directions[direction] = merged.changed ? { ...rest, outfits: merged.outfits } : rest;
    }
    return { ...compiledAction, directions };
  }
  const merged = mergePackActionOutfits(baseAction.outfits ?? {}, compiledAction.outfits, targetOutfitId);
  const { outfits: _compiledOutfits, ...rest } = compiledAction;
  return merged.changed ? { ...rest, outfits: merged.outfits } : rest;
}

function validatePackBase(base: RigCharacterBundle): void {
  if (base === null || typeof base !== 'object' || Array.isArray(base) || base.schemaVersion !== 'pxs-rig-character/1') {
    fail('base bundle must be a pxs-rig-character/1 document');
  }
  if (typeof base.profile !== 'string' || base.profile.length === 0) {
    fail('base bundle profile must be a non-empty string');
  }
  if (!Number.isInteger(base.cell) || base.cell <= 0) {
    fail('base bundle cell must be a positive integer');
  }
  for (const field of ['viewport', 'actions', 'weapons', 'hats', 'outfits', 'telemetry'] as const) {
    const value: unknown = base[field];
    if (value === null || typeof value !== 'object' || Array.isArray(value)) fail(`base bundle ${field} must be an object`);
  }
  for (const [actionId, action] of Object.entries(base.actions as Record<string, unknown>)) {
    if (action === null || typeof action !== 'object' || Array.isArray(action)) {
      fail(`base bundle action "${actionId}" must be an object`);
    }
    const actionRecord = action as Record<string, unknown>;
    if (actionRecord.hairLayers !== undefined) {
      fail(`base action "${actionId}" contains hairLayers; rig pack --base requires zero hairLayers`);
    }
    if (actionRecord.directions !== undefined) {
      const directions = actionRecord.directions;
      if (directions === null || typeof directions !== 'object' || Array.isArray(directions)) {
        fail(`base bundle action "${actionId}" directions must be an object`);
      }
      for (const [direction, view] of Object.entries(directions as Record<string, unknown>)) {
        if (view === null || typeof view !== 'object' || Array.isArray(view)) {
          fail(`base bundle action "${actionId}" direction "${direction}" must be an object`);
        }
        if ((view as Record<string, unknown>).hairLayers !== undefined) {
          fail(`base action "${actionId}" direction "${direction}" contains hairLayers; rig pack --base requires zero hairLayers`);
        }
      }
    }
  }
  for (const [outfitId, info] of Object.entries(base.outfits as Record<string, unknown>)) {
    if (Object.hasOwn(RESERVED_OUTFIT_IDS, outfitId)) {
      fail(`base bundle outfit "${outfitId}" uses a reserved outfit id`);
    }
    if (info === null || typeof info !== 'object' || Array.isArray(info)) {
      fail(`base bundle outfit "${outfitId}" must be an object`);
    }
    if (((info as Record<string, unknown>).composition ?? 'layered') !== 'complete') {
      fail(`base outfit "${outfitId}" must have composition "complete"`);
    }
  }
}

function mergeLayerAlign(
  baseAlign: RigTelemetry['layerAlign'],
  compiledAlign: RigTelemetry['layerAlign'],
): RigTelemetry['layerAlign'] {
  if (baseAlign === undefined && compiledAlign === undefined) return undefined;
  const hair = { ...(baseAlign?.hair ?? {}) };
  for (const [key, shifts] of Object.entries(compiledAlign?.hair ?? {})) hair[key] = shifts;
  const outfits: NonNullable<RigTelemetry['layerAlign']>['outfits'] = {};
  for (const [outfitId, byKey] of Object.entries(baseAlign?.outfits ?? {})) outfits[outfitId] = { ...byKey };
  for (const [outfitId, byKey] of Object.entries(compiledAlign?.outfits ?? {})) outfits[outfitId] = { ...outfits[outfitId], ...byKey };
  return { hair, outfits };
}

function countSerializedLayers(value: unknown): number {
  if (Array.isArray(value)) {
    let count = 0;
    for (const item of value) count += countSerializedLayers(item);
    return count;
  }
  if (value === null || typeof value !== 'object') return 0;
  const record = value as Record<string, unknown>;
  if (typeof record.indices === 'string') return 1;
  let count = 0;
  for (const child of Object.values(record)) count += countSerializedLayers(child);
  return count;
}

function summarizeRigPack(
  bundle: RigCharacterBundle,
  profile: RigProfile,
  out: string,
  bytes: number,
): RigPackSummary {
  const actions = Object.keys(bundle.actions).sort();
  const directions = new Set<string>();
  for (const action of Object.values(bundle.actions)) {
    if (action.directions !== undefined) {
      for (const direction of Object.keys(action.directions)) directions.add(direction);
    } else {
      for (const direction of profile.directions.canonical) directions.add(direction);
    }
  }

  const extraction = Object.values(bundle.telemetry.extraction);
  let maxLeakPct = 0;
  for (const entry of extraction) {
    if (Number.isFinite(entry.leak_pct)) maxLeakPct = Math.max(maxLeakPct, entry.leak_pct);
  }
  for (const entry of Object.values(bundle.telemetry.gear)) {
    if (Number.isFinite(entry.leak_pct)) maxLeakPct = Math.max(maxLeakPct, entry.leak_pct);
  }
  const floatingFootAlerts = extraction.reduce((count, entry) => count + (entry.floatingFootAlert ? 1 : 0), 0);

  return {
    id: bundle.id,
    profile: bundle.profile,
    out,
    bytes,
    layerCount: countSerializedLayers(bundle),
    actions,
    directions: [...directions].sort(),
    maxLeakPct,
    floatingFootAlerts,
  };
}

/**
 * Compiles parsed actions into a complete 24-color no-hair rig bundle,
 * writes canonical JSON to `options.out`, and returns the bundle plus summary.
 */
export async function buildRigPack(
  options: RigPackOptions,
): Promise<{ bundle: RigCharacterBundle; summary: RigPackSummary }> {
  if (options === null || typeof options !== 'object') {
    fail('buildRigPack options must be an object');
  }
  if (typeof options.out !== 'string' || options.out.length === 0) {
    fail('output path must be a non-empty string');
  }
  if (options.base !== undefined) validatePackBase(options.base);
  const id = options.id ?? options.base?.id;
  if (typeof id !== 'string' || id.length === 0) {
    fail('character id must be a non-empty string');
  }
  const profileId = options.profile ?? options.base?.profile;
  if (typeof profileId !== 'string' || profileId.length === 0) {
    fail('rig profile must be a non-empty string');
  }
  const profile = resolveProfile(profileId);
  if (options.base !== undefined) {
    if (options.base.profile !== profile.id) {
      fail(`base profile "${options.base.profile}" does not match profile "${profile.id}"`);
    }
    if (options.base.cell !== profile.cell) {
      fail(`base cell ${String(options.base.cell)} does not match profile ${profile.id} cell ${profile.cell}`);
    }
  }
  if (!Array.isArray(options.actions) || options.actions.length === 0) {
    fail('at least one action is required');
  }
  const plan = buildPackOutfits(options, profile.id);
  const compileDefaultOutfit = options.base === undefined
    ? plan.outfits[0]?.id
    : options.base.defaultOutfit ?? Object.keys(options.base.outfits)[0] ?? plan.outfits[0]?.id;
  const compiled = await compileRigCharacter({
    id,
    profile,
    actions: options.actions,
    gear: [],
    baseComposition: 'complete',
    omitHairLayers: true,
    ...(plan.outfits.length === 0 ? {} : { outfits: plan.outfits }),
    ...(compileDefaultOutfit === undefined ? {} : { defaultOutfit: compileDefaultOutfit }),
  });
  let bundle = compiled;
  if (options.base !== undefined) {
    const base = options.base;
    const mergedOutfits: RigCharacterBundle['outfits'] = { ...base.outfits };
    for (const outfit of plan.outfits) {
      const info = compiled.outfits[outfit.id];
      if (info !== undefined) mergedOutfits[outfit.id] = info;
    }
    const mergedActions: RigCharacterBundle['actions'] = { ...base.actions };
    for (const [actionId, action] of Object.entries(compiled.actions)) {
      const baseAction = base.actions[actionId];
      mergedActions[actionId] = baseAction === undefined || plan.targetId === undefined
        ? action
        : mergePackAction(baseAction, action, plan.targetId);
    }
    const layerAlign = mergeLayerAlign(base.telemetry.layerAlign, compiled.telemetry.layerAlign);
    const defaultOutfit = base.defaultOutfit ?? compiled.defaultOutfit;
    bundle = {
      ...base,
      id,
      profile: profile.id,
      cell: profile.cell,
      actions: mergedActions,
      outfits: mergedOutfits,
      ...(defaultOutfit === undefined ? {} : { defaultOutfit }),
      telemetry: {
        ...base.telemetry,
        extraction: { ...base.telemetry.extraction, ...compiled.telemetry.extraction },
        gear: base.telemetry.gear,
        palette: base.telemetry.palette,
        ...(layerAlign === undefined ? {} : { layerAlign }),
      },
      ...(base.slotSchema === undefined && compiled.slotSchema !== undefined ? { slotSchema: compiled.slotSchema } : {}),
    };
  }
  const serialized = canonicalStringify(bundle);
  const bytes = Buffer.byteLength(serialized, 'utf8');
  await mkdir(dirname(options.out), { recursive: true });
  await writeFile(options.out, serialized, 'utf8');
  return {
    bundle,
    summary: summarizeRigPack(bundle, profile, options.out, bytes),
  };
}
