import type { V2Bundle } from '@pxs-gen/protocol';
import type { V2Character } from '@pxs-gen/pixel';
import type { Deck } from './deck.js';
import type { PxsViewerDiagnostics, ViewerDiagnosticsSource } from './diagnostics.js';
import type { ViewerSlotState } from './slots.js';
import type { ViewerInput } from './loaders.js';

export interface ViewerAppOptions {
  onPhase?: (phase: 'compiled' | 'drawn' | 'enabled') => void;
  now?: () => number;
  doc?: unknown;
  [key: string]: unknown;
}
export interface ViewerLoadOptions {
  source?: ViewerDiagnosticsSource;
  loadMs?: number;
  autoPlay?: boolean;
}
export interface ViewerApp {
  readonly element: unknown;
  load(nextInput: ViewerInput | V2Bundle, options?: ViewerLoadOptions): Deck;
  getDeck(): Deck | null;
  getDiagnostics(): PxsViewerDiagnostics | null;
  getSlotState(): ViewerSlotState | null;
  getWhitebox(): V2Character | null;
}
export interface MountedViewerApp extends ViewerApp {
  getDeck(): Deck;
  getDiagnostics(): PxsViewerDiagnostics;
  getSlotState(): ViewerSlotState;
  getWhitebox(): V2Character;
}
export function mountViewerApp(root: unknown, input: ViewerInput | V2Bundle, options?: ViewerAppOptions): MountedViewerApp;
export function mountViewerApp(root: unknown, input?: null, options?: ViewerAppOptions): ViewerApp;
export function startViewer(doc?: unknown): ViewerApp;
