import type { V2Character, PoseCoverage, StructuralDiagnostic } from '@pxs-gen/pixel';

export interface GuideModel {
  gridSize: number;
  strongEvery: number;
  bodyGuide: { x: number; y: number; size: number };
}
export interface GuideLine { position: number; strong: boolean }
export interface GuideGeometry {
  frame: { x: number; y: number; width: number; height: number };
  grid: { vertical: GuideLine[]; horizontal: GuideLine[] };
  bodyGuide: { x: number; y: number; width: number; height: number };
}
export interface ViewerDiagnosticRow {
  code: string;
  severity: string;
  actionId: string;
  frameIndex: number;
  path: string;
  details?: unknown;
}
export interface OverflowCell {
  x: number;
  y: number;
  edge: 'inside' | 'left' | 'right' | 'top' | 'bottom';
  slot?: string;
  partId?: string;
  layer?: string;
  actionId: string;
  frameIndex: number;
  path: string;
}
export interface OverflowModel {
  frame: { x: number; y: number; width: number; height: number };
  overflow: boolean;
  cells: OverflowCell[];
  outline: Array<{ x: number; y: number; width: number; height: number }>;
  badge: { visible: boolean; persistent: boolean; count: number; text: string } | null;
  rows: ViewerDiagnosticRow[];
}
export interface DiagnosticsModel {
  rows: ViewerDiagnosticRow[];
  poseCoverage: Array<{ actionId: string; coverage: PoseCoverage[] }>;
  hasError: boolean;
  errorBanner: { role: string; text: string } | null;
}
export interface DiagnosticFilter { actionId?: string; frameIndex?: number }
export function buildGuideModel(): GuideModel;
export function buildGuideGeometry(model?: GuideModel): GuideGeometry;
export function buildOverflowModel(character: V2Character, filter?: DiagnosticFilter): OverflowModel;
export function buildDiagnosticsModel(character: V2Character, filter?: DiagnosticFilter): DiagnosticsModel;
