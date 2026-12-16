import type { CraftTier } from '@pxs-gen/craft';
import { ID_RE } from '@pxs-gen/protocol';
import type {
  ActionEvent,
  ClipRule,
  ClipSpec,
  PartAsset,
  PartVisibilityPredicate,
  Pxs2DRepresentation,
  Pxs2DSymbolDef,
  RGBA,
  SocketChannelTransform,
  Vec3,
} from '@pxs-gen/protocol';

import { BakeryError, TIER_PROJECTION } from './spec.ts';
import type { BakeryErrorCode } from './spec.ts';

export const MOTION_INPUT_INVALID = 'MOTION_INPUT_INVALID' as const;

export type MotionArc = 'anticipate_strike_follow' | 'idle_breath' | 'walk_cycle' | 'roll' | 'dash';

export interface MotionSpec {
  schema: 'pxs-gen/motion-spec/1';
  actionId: string;
  clipId: string;
  arc: MotionArc;
  frameCount: number;
  frameMs: number;
  primarySocket: string;
  secondary: ReadonlyArray<{ socket: string; lagFrames: 1 | 2; sag: readonly [number, number] }>;
  vfx?: { partId: string; socket: string; strikeFrames: readonly number[]; variants: readonly string[] };
  events?: ReadonlyArray<{
    id: string;
    atFrame: number;
    kind: 'hitstop' | 'camera_shake';
    durationMs: number;
    scale?: number;
    amplitude?: number;
    frequencyHz?: number;
  }>;
}

export interface MotionPatch {
  clip: ClipSpec;
  clipRules: ClipRule[];
  events: ActionEvent[];
  visibility: Readonly<Record<string, PartVisibilityPredicate>>;
  vfxPart?: PartAsset;
}

type Offset = readonly [number, number];

export const ARC_TABLE: Readonly<Record<MotionArc, ReadonlyArray<Offset>>> = Object.freeze({
  anticipate_strike_follow: Object.freeze([
    [0, 0],
    [-1, 1],
    [3, 0],
    [1, 0],
    [0, 0],
  ] as const),
  idle_breath: Object.freeze([
    [0, 0],
    [0, 0],
    [0, -1],
    [0, 0],
  ] as const),
  walk_cycle: Object.freeze([
    [0, 0],
    [1, -1],
    [0, 0],
    [-1, -1],
  ] as const),
  roll: Object.freeze([
    [-1, 0],
    [4, 0],
    [2, 0],
    [0, 0],
  ] as const),
  dash: Object.freeze([
    [-2, 1],
    [5, 0],
    [1, 0],
  ] as const),
});

interface ValidatedEvent {
  id: string;
  atFrame: number;
  kind: 'hitstop' | 'camera_shake';
  durationMs?: number;
  scale?: number;
  amplitude?: number;
  frequencyHz?: number;
}

interface ValidatedSpec {
  actionId: string;
  clipId: string;
  arc: MotionArc;
  frameCount: number;
  frameMs: number;
  primarySocket: string;
  secondary: Array<{ socket: string; lagFrames: 1 | 2; sag: readonly [number, number] }>;
  vfx?: { partId: string; socket: string; strikeFrames: number[]; variants: string[] };
  events: ValidatedEvent[];
}

const VFX_BODY: RGBA = [190, 235, 255, 255];
const VFX_HIGHLIGHT: RGBA = [255, 255, 255, 255];
const TIER_PPUS: ReadonlyArray<readonly [CraftTier, number]> = Object.freeze(
  (Object.entries(TIER_PROJECTION) as Array<[string, { readonly pixelsPerUnit: number }]>)
    .map(([tier, projection]) => [Number(tier) as CraftTier, projection.pixelsPerUnit] as const)
    .sort((left, right) => left[0] - right[0]),
);

function motionInvalid(message: string, details?: unknown): never {
  throw new BakeryError(MOTION_INPUT_INVALID as BakeryErrorCode, message, details);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && ID_RE.test(value);
}

function isCraftTier(value: unknown): value is CraftTier {
  return value === 48 || value === 72 || value === 128 || value === 256;
}

function tierForPixelsPerUnit(pixelsPerUnit: number): CraftTier {
  let best = TIER_PPUS[0] as readonly [CraftTier, number];
  for (const entry of TIER_PPUS) {
    if (Math.abs(entry[1] - pixelsPerUnit) < Math.abs(best[1] - pixelsPerUnit)) best = entry;
  }
  return best[0];
}

function motionUnit(arc: MotionArc, tier: CraftTier): number {
  return arc === 'idle_breath' || arc === 'walk_cycle' ? 1 : Math.max(1, Math.round(tier / 48));
}

function phaseOffsets(arc: MotionArc, frameCount: number): Offset[] {
  const phases = ARC_TABLE[arc];
  let base: readonly Offset[] = phases;
  if (frameCount >= 6 && phases.length >= 4) {
    base = [...phases.slice(0, 3), phases[2] as Offset, ...phases.slice(3)];
  }
  const offsets: Offset[] = [];
  for (let index = 0; index < frameCount; index += 1) {
    offsets.push(index < base.length ? (base[index] as Offset) : (base[base.length - 1] as Offset));
  }
  return offsets;
}

function arcTagFor(actionId: string, arc: MotionArc): string {
  return arc === 'dash' || actionId === 'dash' ? 'dash' : 'slash';
}

function validateSpec(value: unknown): ValidatedSpec {
  if (!isRecord(value)) motionInvalid('motion spec must be an object');
  if (value['schema'] !== 'pxs-gen/motion-spec/1') motionInvalid('motion spec schema must be pxs-gen/motion-spec/1');
  const actionId = value['actionId'];
  const clipId = value['clipId'];
  if (!isId(actionId)) motionInvalid('actionId must match ID_RE');
  if (!isId(clipId)) motionInvalid('clipId must match ID_RE');
  const arc = value['arc'];
  if (typeof arc !== 'string' || !Object.prototype.hasOwnProperty.call(ARC_TABLE, arc)) {
    motionInvalid(`arc "${String(arc)}" is unknown`);
  }
  const frameCount = value['frameCount'];
  if (!Number.isInteger(frameCount) || (frameCount as number) < 1) {
    motionInvalid('frameCount must be a positive integer');
  }
  const frames = frameCount as number;
  const frameMs = value['frameMs'];
  if (!isFiniteNumber(frameMs) || frameMs <= 0) motionInvalid('frameMs must be a positive finite number');
  const primarySocket = value['primarySocket'];
  if (!isId(primarySocket)) motionInvalid('primarySocket must match ID_RE');

  const rawSecondary = value['secondary'];
  if (!Array.isArray(rawSecondary)) motionInvalid('secondary must be an array');
  const sockets = new Set<string>([primarySocket]);
  const secondary: ValidatedSpec['secondary'] = [];
  for (const [index, entry] of rawSecondary.entries()) {
    if (!isRecord(entry)) motionInvalid(`secondary[${String(index)}] must be an object`);
    const socket = entry['socket'];
    if (!isId(socket)) motionInvalid(`secondary[${String(index)}].socket must match ID_RE`);
    if (sockets.has(socket)) motionInvalid(`secondary socket "${socket}" is duplicated or equals primarySocket`);
    sockets.add(socket);
    const lagFrames = entry['lagFrames'];
    if (lagFrames !== 1 && lagFrames !== 2) motionInvalid(`secondary[${String(index)}].lagFrames must be 1 or 2`);
    const sag = entry['sag'];
    if (!Array.isArray(sag) || sag.length !== 2 || !sag.every(isFiniteNumber)) {
      motionInvalid(`secondary[${String(index)}].sag must be a pair of finite numbers`);
    }
    secondary.push({ socket, lagFrames, sag: [sag[0] as number, sag[1] as number] });
  }

  let vfx: ValidatedSpec['vfx'];
  const rawVfx = value['vfx'];
  if (rawVfx !== undefined) {
    if (!isRecord(rawVfx)) motionInvalid('vfx must be an object');
    const partId = rawVfx['partId'];
    const socket = rawVfx['socket'];
    if (!isId(partId)) motionInvalid('vfx.partId must match ID_RE');
    if (!isId(socket)) motionInvalid('vfx.socket must match ID_RE');
    if (sockets.has(socket)) motionInvalid('vfx.socket is duplicated or equals a motion socket');
    const rawStrikes = rawVfx['strikeFrames'];
    if (!Array.isArray(rawStrikes) || rawStrikes.length === 0) {
      motionInvalid('vfx.strikeFrames must be a non-empty array');
    }
    const strikeFrames: number[] = [];
    for (const [index, strike] of rawStrikes.entries()) {
      if (!Number.isInteger(strike) || (strike as number) < 0 || (strike as number) >= frames) {
        motionInvalid(`vfx.strikeFrames[${String(index)}] must be an integer within [0, frameCount)`);
      }
      const frame = strike as number;
      if (index > 0 && frame <= (strikeFrames[index - 1] as number)) {
        motionInvalid('vfx.strikeFrames must be strictly increasing and unique');
      }
      strikeFrames.push(frame);
    }
    const rawVariants = rawVfx['variants'];
    if (!Array.isArray(rawVariants) || rawVariants.length === 0) {
      motionInvalid('vfx.variants must be a non-empty array');
    }
    const variants: string[] = [];
    for (const [index, variant] of rawVariants.entries()) {
      if (variant !== `f${String(index)}`) motionInvalid(`vfx.variants[${String(index)}] must be "f${String(index)}"`);
      variants.push(variant as string);
    }
    if (variants.length < strikeFrames.length) {
      motionInvalid('vfx.variants must cover every strike frame');
    }
    vfx = { partId, socket, strikeFrames, variants };
  }

  const events: ValidatedEvent[] = [];
  const rawEvents = value['events'];
  if (rawEvents !== undefined) {
    if (!Array.isArray(rawEvents)) motionInvalid('events must be an array');
    const ids = new Set<string>();
    for (const [index, entry] of rawEvents.entries()) {
      if (!isRecord(entry)) motionInvalid(`events[${String(index)}] must be an object`);
      const id = entry['id'];
      if (!isId(id)) motionInvalid(`events[${String(index)}].id must match ID_RE`);
      if (ids.has(id)) motionInvalid(`duplicate event id "${id}"`);
      ids.add(id);
      const atFrame = entry['atFrame'];
      if (!Number.isInteger(atFrame) || (atFrame as number) < 0 || (atFrame as number) >= frames) {
        motionInvalid(`events[${String(index)}].atFrame must be an integer within [0, frameCount)`);
      }
      const kind = entry['kind'];
      if (kind !== 'hitstop' && kind !== 'camera_shake') {
        motionInvalid(`events[${String(index)}].kind must be hitstop or camera_shake`);
      }
      const durationMs = entry['durationMs'];
      if (durationMs !== undefined && (!isFiniteNumber(durationMs) || durationMs <= 0)) {
        motionInvalid(`events[${String(index)}].durationMs must be positive when present`);
      }
      const scale = entry['scale'];
      if (scale !== undefined && !isFiniteNumber(scale)) motionInvalid(`events[${String(index)}].scale must be finite`);
      const amplitude = entry['amplitude'];
      if (amplitude !== undefined && !isFiniteNumber(amplitude)) {
        motionInvalid(`events[${String(index)}].amplitude must be finite`);
      }
      const frequencyHz = entry['frequencyHz'];
      if (frequencyHz !== undefined && (!isFiniteNumber(frequencyHz) || frequencyHz <= 0)) {
        motionInvalid(`events[${String(index)}].frequencyHz must be positive when present`);
      }
      const event: ValidatedEvent = { id, atFrame: atFrame as number, kind };
      if (durationMs !== undefined) event.durationMs = durationMs;
      if (scale !== undefined) event.scale = scale;
      if (amplitude !== undefined) event.amplitude = amplitude;
      if (frequencyHz !== undefined) event.frequencyHz = frequencyHz;
      events.push(event);
    }
  }

  return {
    actionId,
    clipId,
    arc: arc as MotionArc,
    frameCount: frames,
    frameMs,
    primarySocket,
    secondary,
    ...(vfx ? { vfx } : {}),
    events,
  };
}

function validateRig(value: unknown): { pixelsPerUnit: number; motionScale: number } {
  if (!isRecord(value)) motionInvalid('rig must be an object');
  const pixelsPerUnit = value['pixelsPerUnit'];
  if (!isFiniteNumber(pixelsPerUnit) || pixelsPerUnit <= 0) {
    motionInvalid('rig.pixelsPerUnit must be a positive finite number');
  }
  const motionScale = value['motionScale'];
  if (motionScale !== undefined && (!isFiniteNumber(motionScale) || motionScale <= 0)) {
    motionInvalid('rig.motionScale must be a positive finite number when present');
  }
  return { pixelsPerUnit, motionScale: motionScale === undefined ? 1 : motionScale };
}

function translateOf(offset: Offset, unit: number, pixelsPerUnit: number, motionScale: number): Vec3 {
  return [
    offset[0] * unit / pixelsPerUnit / motionScale,
    offset[1] * unit / pixelsPerUnit / motionScale,
    0,
  ];
}

function slashRadius(tier: CraftTier): number {
  return Math.round(0.35 * tier);
}

export function slashArc(
  tier: CraftTier,
  variantIndex: number,
  variantCount: number,
): { grid: string[]; symbols: Record<string, Pxs2DSymbolDef> } {
  if (!isCraftTier(tier)) motionInvalid(`tier ${String(tier)} is not a supported craft tier`);
  if (!Number.isInteger(variantCount) || variantCount < 1) {
    motionInvalid('variantCount must be a positive integer');
  }
  if (!Number.isInteger(variantIndex) || variantIndex < 0 || variantIndex >= variantCount) {
    motionInvalid('variantIndex must be an integer within [0, variantCount)');
  }
  const radius = slashRadius(tier);
  const side = radius * 2 + 1;
  const a0 = (variantIndex * (Math.PI / 2)) / variantCount;
  const a1 = ((variantIndex + 1) * (Math.PI / 2)) / variantCount;
  const highlight = tier === 128 || tier === 256;
  const grid: string[] = [];
  for (let row = 0; row < side; row += 1) {
    let line = '';
    for (let col = 0; col < side; col += 1) {
      const dx = col - radius;
      const dy = radius - row;
      if (dx < 0 || dy < 0) {
        line += '.';
        continue;
      }
      const dist = Math.hypot(dx, dy);
      if (dist > radius + 1e-9 || dist <= radius - 2 - 1e-9) {
        line += '.';
        continue;
      }
      const angle = Math.atan2(dy, dx);
      if (angle < a0 - 1e-9 || angle > a1 + 1e-9) {
        line += '.';
        continue;
      }
      const leading = highlight && dist * Math.sin(Math.max(0, a1 - angle)) <= 1 + 1e-9;
      line += leading ? '^' : '=';
    }
    grid.push(line);
  }
  const symbols: Record<string, Pxs2DSymbolDef> = {
    '=': { kind: 'color', slot: 'vfx', shade: 2, rgba: [...VFX_BODY] as RGBA },
  };
  if (highlight) symbols['^'] = { kind: 'color', slot: 'vfx', shade: 4, rgba: [...VFX_HIGHLIGHT] as RGBA };
  return { grid, symbols };
}

function buildVfxPart(spec: ValidatedSpec, tier: CraftTier, tag: string): PartAsset {
  const vfx = spec.vfx as NonNullable<ValidatedSpec['vfx']>;
  const radius = slashRadius(tier);
  const first = slashArc(tier, 0, vfx.variants.length);
  const variants: NonNullable<Pxs2DRepresentation['variants']> = {};
  for (const [index, name] of vfx.variants.entries()) {
    variants[name] = { grid: index === 0 ? first.grid : slashArc(tier, index, vfx.variants.length).grid };
  }
  const payload: Pxs2DRepresentation = {
    anchor: [radius, radius],
    symbols: first.symbols,
    grid: first.grid,
    variants,
  };
  return {
    id: vfx.partId,
    name: `Procedural slash arc (${vfx.partId})`,
    slot: 'vfx',
    visibility: { whenActionTags: [tag] },
    representations: { 'pxs-2d': payload },
  };
}

function buildEvents(spec: ValidatedSpec): ActionEvent[] {
  return spec.events.map((event) => {
    const atMs = event.atFrame * spec.frameMs;
    if (event.kind === 'hitstop') {
      return {
        id: event.id,
        atMs,
        type: 'custom_action',
        payload: {
          kind: 'hitstop',
          durationMs: event.durationMs ?? 60,
          scale: event.scale ?? 0,
        },
      };
    }
    return {
      id: event.id,
      atMs,
      type: 'custom_action',
      payload: {
        kind: 'camera_shake',
        durationMs: event.durationMs ?? 160,
        amplitude: event.amplitude ?? 0.25,
        frequencyHz: event.frequencyHz ?? 30,
      },
    };
  });
}

export function composeProceduralMotion(
  spec: MotionSpec,
  rig: { pixelsPerUnit: number; motionScale?: number },
): MotionPatch {
  const validated = validateSpec(spec);
  const { pixelsPerUnit, motionScale } = validateRig(rig);
  const tier = tierForPixelsPerUnit(pixelsPerUnit);
  const unit = motionUnit(validated.arc, tier);
  const offsets = phaseOffsets(validated.arc, validated.frameCount);

  const frames = offsets.map((primaryOffset, frameIndex) => {
    const sockets: Record<string, SocketChannelTransform> = {
      [validated.primarySocket]: { translate: translateOf(primaryOffset, unit, pixelsPerUnit, motionScale) },
    };
    for (const entry of validated.secondary) {
      const delayed = offsets[Math.max(0, frameIndex - entry.lagFrames)] as Offset;
      const combined: Offset = [delayed[0] + entry.sag[0], delayed[1] + entry.sag[1]];
      sockets[entry.socket] = { translate: translateOf(combined, unit, pixelsPerUnit, motionScale) };
    }
    if (validated.vfx) {
      const strikeOrder = validated.vfx.strikeFrames.indexOf(frameIndex);
      sockets[validated.vfx.socket] = strikeOrder >= 0
        ? { pose: validated.vfx.variants[strikeOrder] as string }
        : { hidden: true };
    }
    return { durationMs: validated.frameMs, sockets };
  });

  const tag = arcTagFor(validated.actionId, validated.arc);
  const visibility: Record<string, PartVisibilityPredicate> = {};
  let vfxPart: PartAsset | undefined;
  if (validated.vfx) {
    visibility[validated.vfx.partId] = { whenActionTags: [tag] };
    vfxPart = buildVfxPart(validated, tier, tag);
  }

  const clip: ClipSpec = {
    id: validated.clipId,
    loop: validated.arc === 'idle_breath' || validated.arc === 'walk_cycle',
    frames,
  };

  return {
    clip,
    clipRules: [{ clipId: validated.clipId }],
    events: buildEvents(validated),
    visibility,
    ...(vfxPart ? { vfxPart } : {}),
  };
}
