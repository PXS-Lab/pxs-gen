import type { PaletteLutSet, Rgb } from './rig-types.ts';

export type VfxLayer = 'back' | 'front';
export type VfxSemanticGroup = 'glow' | 'core' | 'accent' | 'outline';

export interface VfxIndexedSprite {
  width: number;
  height: number;
  transparentIndex: number;
  palette: readonly Rgb[];
  indices: string;
  codec: 'rle-b64/1';
  groups: readonly VfxSemanticGroup[];
  luts: PaletteLutSet;
}

export interface VfxAsset {
  schemaVersion: 'vfx-asset/1';
  id: string;
  label: string;
  frameDurationMs: number;
  loop: boolean;
  cell: number;
  strip: VfxIndexedSprite;
}

export interface VfxBank {
  schemaVersion: 'vfx-bank/1';
  assets: Record<string, VfxAsset>;
}

export interface VfxRef {
  vfxId: string;
  layer: VfxLayer;
  triggerFrame: number;
  endFrame?: number;
  offset?: { x: number; y: number };
  anchor?: string | { x: number; y: number };
}

export interface ResolvedVfxFrame {
  asset: VfxAsset;
  frameIndex: number;
  layer: VfxLayer;
  offset: { x: number; y: number };
  anchor?: string | { x: number; y: number };
  mirrored: boolean;
}
