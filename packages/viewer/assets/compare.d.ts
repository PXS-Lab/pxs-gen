import type { V2Bundle } from '@pxs-gen/protocol';
import type { V2Character, V2Frame } from '@pxs-gen/pixel';
import type { PixelDrawingContext } from '@pxs-gen/render-canvas2d';

export const COMPARE_MODES: readonly ['onion-skin', 'side-by-side'];
export interface ComparisonRect { x: number; y: number; width: number; height: number }
export interface ComparisonOptions { mode?: string; currentFrame: V2Frame; baseFrame: V2Frame }
export function buildWhiteboxCharacter(bundle: V2Bundle, options?: { facing?: 'e' | 'w' }): V2Character;
export function comparisonCanvasSize(mode: string): { width: number; height: number };
export function comparisonOverflowOutlines(mode: string, outline: readonly ComparisonRect[]): ComparisonRect[];
export function drawComparison(ctx: PixelDrawingContext, options: ComparisonOptions): void;
