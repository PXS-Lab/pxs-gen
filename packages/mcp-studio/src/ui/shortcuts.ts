/**
 * Shared keyboard shortcuts for PXS Studio views: Space / ArrowLeft / ArrowRight / F / B / Esc.
 * Shortcuts are ignored with Ctrl/Cmd/Alt modifiers and while focus is in a text field.
 */

export type ShortcutAction = 'play-pause' | 'step-prev' | 'step-next' | 'flip' | 'backdrop' | 'close';

export interface KeyEventLike {
  key?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  target?: unknown;
}

export function isTextInputTarget(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false;
  if ('isContentEditable' in target && target.isContentEditable) return true;
  const tag = 'tagName' in target && typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if ('getAttribute' in target && typeof target.getAttribute === 'function') {
    const mode = (target.getAttribute as (name: string) => string | null).call(target, 'contenteditable');
    if (mode === '' || mode === 'true' || mode === 'plaintext-only') return true;
  }
  return false;
}

export function resolveShortcutAction(event: KeyEventLike | null | undefined): ShortcutAction | null {
  if (!event || typeof event.key !== 'string') return null;
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.key === 'Escape') return 'close';
  if (isTextInputTarget(event.target)) return null;
  switch (event.key) {
    case ' ':
    case 'Spacebar':
      return 'play-pause';
    case 'ArrowLeft':
      return 'step-prev';
    case 'ArrowRight':
      return 'step-next';
    case 'f':
    case 'F':
      return 'flip';
    case 'b':
    case 'B':
      return 'backdrop';
    default:
      return null;
  }
}
