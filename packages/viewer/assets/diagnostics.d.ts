import type { V2Bundle } from '@pxs-gen/protocol';
import type { V2Character } from '@pxs-gen/pixel';

export const VIEWER_DIAGNOSTICS_SCHEMA: 'pxs-gen/viewer-diagnostics/1';
export type ViewerDiagnosticsSource = 'showcase' | 'file' | 'folder' | 'zip' | null;
export interface PxsViewerDiagnosticEntry {
  frameCount: number;
  uniqueFrameHashes: number;
  errors: number;
  warnings: number;
  codes: Readonly<Record<string, number>>;
}
export interface PxsViewerDiagnostics {
  schema: 'pxs-gen/viewer-diagnostics/1';
  bundleId: string | null;
  contentHash: string | null;
  actionLib: string | null;
  source: ViewerDiagnosticsSource;
  extensions: readonly string[];
  actionCount: number;
  frameCount: number;
  brokenActions: readonly string[];
  errorCount: number;
  warningCount: number;
  poseMissingCount: number;
  overflowCount: number;
  loadMs: number;
  perAction: Readonly<Record<string, PxsViewerDiagnosticEntry>>;
}
export interface ViewerDiagnosticsInput {
  character?: V2Character | null;
  bundle?: V2Bundle | null;
  source?: ViewerDiagnosticsSource;
  extensions?: readonly string[];
  loadMs?: number;
}
export function buildViewerDiagnostics(input?: ViewerDiagnosticsInput): PxsViewerDiagnostics;
export function publishViewerDiagnostics(doc: unknown, report: PxsViewerDiagnostics): PxsViewerDiagnostics;
export function viewerErrorMessage(error: unknown, kind?: 'character' | 'extension'): string;
