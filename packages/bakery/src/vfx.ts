import type { CraftTier } from '@pxs-gen/craft';
import type {
  PartAsset,
  Pxs2DRepresentation,
  Pxs2DSymbolDef,
  RGBA,
  SocketChannelTransform,
} from '@pxs-gen/protocol';

import { BakeryError } from './spec.ts';

export const MOTION_INPUT_INVALID = 'MOTION_INPUT_INVALID' as const;

export type SlashVfxTag = 'slash' | 'dash';

const VFX_BODY: RGBA = [190, 235, 255, 255];
const VFX_HIGHLIGHT: RGBA = [255, 255, 255, 255];

function motionInvalid(message: string, details?: unknown): never {
  throw new BakeryError(MOTION_INPUT_INVALID, message, details);
}

function isCraftTier(value: unknown): value is CraftTier {
  return value === 48 || value === 72 || value === 128 || value === 256;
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

export function buildVfxPart(
  tier: CraftTier,
  partId: string,
  variants: readonly string[],
  tag: SlashVfxTag,
): PartAsset {
  if (tag !== 'slash' && tag !== 'dash') motionInvalid(`vfx tag "${String(tag)}" must be slash or dash`);
  if (variants.length === 0) motionInvalid('vfx.variants must be a non-empty array');
  const radius = slashRadius(tier);
  const first = slashArc(tier, 0, variants.length);
  const variantPayloads: NonNullable<Pxs2DRepresentation['variants']> = {};
  for (const [index, name] of variants.entries()) {
    variantPayloads[name] = { grid: index === 0 ? first.grid : slashArc(tier, index, variants.length).grid };
  }
  const payload: Pxs2DRepresentation = {
    anchor: [radius, radius],
    symbols: first.symbols,
    grid: first.grid,
    variants: variantPayloads,
  };
  return {
    id: partId,
    name: `Procedural slash arc (${partId})`,
    slot: 'vfx',
    visibility: { whenActionTags: [tag] },
    representations: { 'pxs-2d': payload },
  };
}

export function vfxFrameTransform(
  frameIndex: number,
  strikeFrames: readonly number[],
  variants: readonly string[],
): SocketChannelTransform {
  const strikeOrder = strikeFrames.indexOf(frameIndex);
  if (strikeOrder < 0) return { hidden: true };
  const variant = variants[strikeOrder];
  if (variant === undefined) motionInvalid('vfx.variants must cover every strike frame');
  return { pose: variant };
}
