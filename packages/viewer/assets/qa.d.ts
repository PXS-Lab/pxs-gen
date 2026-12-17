import type { V2Character } from '@pxs-gen/pixel';
import type { DeckState } from './deck.js';

export interface QaDiagnostic {
  code: string;
  severity: string;
  actionId: string;
  frameIndex: number;
  path: string;
  details?: unknown;
}
export interface QaActionRow {
  id: string;
  frameCount: number;
  checkedFrames: number;
  broken: boolean;
  diagnostics: QaDiagnostic[];
}
export interface QaPoseCoverageEntry {
  requested: string;
  resolved: string;
  source: string;
  partIds?: string[];
}
export interface QaReport {
  ok: boolean;
  actions: QaActionRow[];
  poseCoverage: Record<string, QaPoseCoverageEntry[]>;
  checkedFrames: number;
}
export function buildQaReport(character: V2Character): QaReport;
export function runAutoCycle(deck: DeckState, report: QaReport): void;
