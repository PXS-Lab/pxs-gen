/**
 * `Refine…` co-pilot composer model: 1-line intent input + 4 quick tags.
 * Expanding or selecting a tag NEVER sends ui/message; submission requires user text.
 */

import { UI_MESSAGE_METHOD, buildUserMessagePayload, sanitizeIdentifier } from './bridge.ts';
import { translate } from './i18n.ts';
import type { Locale } from './i18n.ts';

export type RefineTagId = 'silhouette' | 'motion' | 'colors' | 'outfit';

export const REFINE_TAGS: readonly { id: RefineTagId; labelKey: string; tag: string }[] = [
  { id: 'silhouette', labelKey: 'chipSilhouette', tag: 'Silhouette' },
  { id: 'motion', labelKey: 'chipMotion', tag: 'Motion' },
  { id: 'colors', labelKey: 'chipColors', tag: 'Colors' },
  { id: 'outfit', labelKey: 'chipOutfit', tag: 'Outfit' },
];

export function isRefineTagId(value: unknown): value is RefineTagId {
  return REFINE_TAGS.some((entry) => entry.id === value);
}

export interface RefineContext {
  rigLabel?: string | null;
  rigId?: string | null;
  fileName?: string | null;
  action?: string | null;
  direction?: string | null;
  palette?: string | null;
  outfit?: string | null;
}

export function buildRefineMessage(text: string, tag?: RefineTagId | null, context: RefineContext = {}): string | null {
  const body = stripControlChars(String(text || '')).trim();
  if (!body) return null;
  const label = sanitizeIdentifier(context.fileName || context.rigLabel || context.rigId || 'character', 80) || 'character';
  const tagEntry = tag && isRefineTagId(tag) ? REFINE_TAGS.find((entry) => entry.id === tag) : undefined;
  const prefix = tagEntry ? `[${tagEntry.tag}] ` : '';
  const detailParts: string[] = [];
  if (context.action) detailParts.push(`action=${sanitizeIdentifier(context.action, 64)}`);
  if (context.direction) detailParts.push(`dir=${sanitizeIdentifier(context.direction, 16)}`);
  if (context.palette) detailParts.push(`palette=${sanitizeIdentifier(context.palette, 64)}`);
  if (context.outfit) detailParts.push(`outfit=${sanitizeIdentifier(context.outfit, 64)}`);
  const detail = detailParts.length > 0 ? ` (${detailParts.join(', ')})` : '';
  return `Refine ${label}${detail}: ${prefix}${body}`;
}

function stripControlChars(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if ((code >= 32 && code !== 127) || code === 10) out += value[i];
  }
  return out;
}

export interface RefineComposer {
  readonly isOpen: boolean;
  readonly text: string;
  readonly tag: RefineTagId | null;
  open(): void;
  close(): void;
  toggle(): boolean;
  setText(text: string): void;
  selectTag(tag: RefineTagId | null): void;
  toggleTag(tag: RefineTagId): RefineTagId | null;
  chips(locale?: 'en-US' | 'zh-CN'): Array<{ id: RefineTagId; label: string; selected: boolean; tag: string }>;
  buildMessage(context?: RefineContext): string | null;
  submit(context?: RefineContext): Promise<unknown | null>;
}

export function createRefineComposer(options: {
  sendMessage?: (text: string) => Promise<unknown> | unknown;
  bridge?: { request(method: string, params?: unknown): Promise<unknown> };
  onStateChange?: () => void;
} = {}): RefineComposer {
  let isOpen = false;
  let text = '';
  let tag: RefineTagId | null = null;
  const changed = () => {
    if (options.onStateChange) options.onStateChange();
  };

  return {
    get isOpen() {
      return isOpen;
    },
    get text() {
      return text;
    },
    get tag() {
      return tag;
    },
    open() {
      isOpen = true;
      changed();
    },
    close() {
      isOpen = false;
      changed();
    },
    toggle() {
      isOpen = !isOpen;
      changed();
      return isOpen;
    },
    setText(nextText) {
      text = String(nextText ?? '');
      changed();
    },
    selectTag(nextTag) {
      tag = nextTag !== null && isRefineTagId(nextTag) ? nextTag : null;
      changed();
    },
    toggleTag(nextTag) {
      tag = tag === nextTag ? null : nextTag;
      changed();
      return tag;
    },
    chips(locale: Locale = 'en-US') {
      return REFINE_TAGS.map((entry) => ({
        id: entry.id,
        tag: entry.tag,
        selected: tag === entry.id,
        label: translate(locale, entry.labelKey),
      }));
    },
    buildMessage(context = {}) {
      return buildRefineMessage(text, tag, context);
    },
    async submit(context = {}) {
      const message = buildRefineMessage(text, tag, context);
      if (!message) return null;
      let result: unknown;
      if (options.sendMessage) {
        result = await options.sendMessage(message);
      } else if (options.bridge) {
        result = await options.bridge.request(UI_MESSAGE_METHOD, buildUserMessagePayload(message));
      } else {
        throw new Error('Refine composer has no bridge configured');
      }
      text = '';
      tag = null;
      isOpen = false;
      changed();
      return result;
    },
  };
}
