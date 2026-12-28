/**
 * `ⓘ Details` popover model: technical specs (two-column monospace values) and shortcut hints,
 * kept off the first screen behind a single click.
 */

import { computeViewport, directionKeys, resolveView } from './player.ts';
import type { RigBundle } from './player.ts';
import type { Locale } from './i18n.ts';
import { translate } from './i18n.ts';
import { sanitizeIdentifier } from './bridge.ts';
import { buildRigSourceRef } from './code-drawer.ts';
import type { RelativePathInput } from './code-drawer.ts';

export interface SpecEntry {
  key: string;
  label: string;
  value: string;
  translate: 'no';
}

export interface ShortcutHint {
  keys: string[];
  label: string;
}

export interface DetailsModel {
  title: string;
  open: boolean;
  specs: SpecEntry[];
  shortcuts: ShortcutHint[];
}

export interface DetailsInput extends RelativePathInput {
  rig?: RigBundle | null;
  bytes?: number | null;
  locale?: Locale;
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function buildShortcutHints(locale: Locale = 'en-US'): ShortcutHint[] {
  return [
    { keys: ['Space'], label: translate(locale, 'kbSpace') },
    { keys: ['←', '→'], label: translate(locale, 'kbArrows') },
    { keys: ['F'], label: translate(locale, 'kbFlip') },
    { keys: ['B'], label: translate(locale, 'kbBg') },
    { keys: ['Esc'], label: translate(locale, 'kbEsc') },
  ];
}

export function buildDetailsSpecs(input: DetailsInput): SpecEntry[] {
  const locale = input.locale || 'en-US';
  const rig = input.rig;
  const specs: SpecEntry[] = [];
  const push = (key: string, label: string, value: unknown) => {
    if (value === undefined || value === null || value === '') return;
    specs.push({ key, label, value: String(value), translate: 'no' });
  };
  const view = rig ? resolveView(rig, null, null) : null;
  const dirs = directionKeys(view?.action || null);
  push('id', translate(locale, 'specId'), sanitizeIdentifier(rig?.id || input.source?.id || input.rigId || 'rig', 80));
  const isModular = [input.rigId, input.source?.id, rig?.id].some((v) => typeof v === 'string' && v.startsWith('modular:'));
  push('pipeline', translate(locale, 'specPipeline'), translate(locale, isModular ? 'pipelineModular' : 'pipelineNb3'));
  push('profile', translate(locale, 'specProfile'), sanitizeIdentifier(rig?.profile || '', 64));
  push('cell', translate(locale, 'specCell'), rig?.cell ? `${rig.cell}×${rig.cell}` : '');
  if (rig) {
    const vp = computeViewport(rig);
    push('viewport', translate(locale, 'specViewport'), `${vp.viewportW}×${vp.viewportH}`);
    push('actions', translate(locale, 'specActions'), rig.actions ? Object.keys(rig.actions).length : 0);
    push('outfits', translate(locale, 'specOutfits'), rig.outfits ? Object.keys(rig.outfits).length : 0);
    const duration = view?.action.frameDurationMs;
    if (typeof duration === 'number' && duration > 0) push('frameDuration', translate(locale, 'specFrameDuration'), `${duration} ms`);
  }
  if (dirs.length > 1) push('directions', translate(locale, 'direction'), dirs.join(' '));
  push('schema', translate(locale, 'specSchema'), sanitizeIdentifier(rig?.schemaVersion || 'pxs-rig-character/1', 64));
  if (typeof input.bytes === 'number' && input.bytes > 0) push('bytes', translate(locale, 'specSize'), formatByteSize(input.bytes));
  push('path', translate(locale, 'specPath'), buildRigSourceRef({ ...input, rigId: input.rigId || input.rig?.id }));
  return specs;
}

export function buildDetailsModel(input: DetailsInput): DetailsModel {
  const locale = input.locale || 'en-US';
  return {
    title: translate(locale, 'details'),
    open: false,
    specs: buildDetailsSpecs(input),
    shortcuts: buildShortcutHints(locale),
  };
}

export function createDetailsPopover() {
  let isOpen = false;
  return {
    get isOpen() {
      return isOpen;
    },
    openPopover() {
      isOpen = true;
    },
    close() {
      isOpen = false;
    },
    toggle() {
      isOpen = !isOpen;
      return isOpen;
    },
  };
}
