import type { PresetActionId, V2Bundle } from '@pxs-gen/protocol';
import type { V2Character, V2Frame } from '@pxs-gen/pixel';
import type { V2PlaybackSample } from '@pxs-gen/runtime';
import type { FrameScheduler, PixelDrawingContext } from '@pxs-gen/render-canvas2d';

export type DeckSpeed = 0.25 | 0.5 | 1 | 2;
export type DeckZoom = 4 | 6 | 8;
export type DeckFacing = 'e' | 'w';
export const DECK_SPEEDS: readonly DeckSpeed[];
export const DECK_ZOOMS: readonly DeckZoom[];
export interface DeckGroup {
  label: 'Locomotion' | 'Combat' | 'Reactions' | 'Extensions';
  actionIds: readonly string[];
}
export const DECK_GROUPS: readonly DeckGroup[];
export interface DeckState {
  presetIds: readonly PresetActionId[];
  extensionIds: readonly string[];
  selectedActionId: string;
  playing: boolean;
  speed: DeckSpeed;
  frameIndex: number;
  zoom: DeckZoom;
  facing: DeckFacing;
}
export interface DeckOptions {
  scheduler?: FrameScheduler;
  onFrame?: (sample: V2PlaybackSample, frame: V2Frame | null) => void;
  onEnable?: () => void;
  facing?: DeckFacing;
  hideEquipment?: boolean;
  [key: string]: unknown;
}
export interface Deck {
  readonly state: DeckState;
  readonly groups: readonly DeckGroup[];
  readonly character: V2Character;
  readonly actionIds: readonly string[];
  readonly enabled: boolean;
  readonly currentFrame: V2Frame;
  readonly currentSample: V2PlaybackSample;
  readonly frameCount: number;
  selectAction(actionId: string): void;
  play(): void;
  pause(): void;
  step(): V2PlaybackSample;
  restart(): void;
  setSpeed(speed: number): void;
  setZoom(zoom: number): void;
  setFacing(facing: string): void;
  draw(context: PixelDrawingContext): V2Frame;
  tick(timestamp: number): void;
}
export function createDeck(bundle: V2Bundle, options?: DeckOptions): Deck;
