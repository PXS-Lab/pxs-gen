/**
 * Shared Spatial Canvas Atelier v2 layout/export/clipboard helpers.
 * Reused across studio.html and file-viewer.html to avoid duplicating logic.
 */

import type { CanvasLike, VfxOverlaySpec } from './player.ts';
import { buildVfxBindJson } from './player.ts';
import { gifBytesToDataUrl } from './gif-export.ts';

export const NARROW_PANE_BREAKPOINT = 520;

export function shouldAutoCollapseAppearance(viewportWidth: number, drawerOpen: boolean): boolean {
  return viewportWidth < NARROW_PANE_BREAKPOINT || drawerOpen;
}

export function resolveAtelierDrawerMode(viewportWidth: number): 'docked' | 'floating' {
  return viewportWidth < NARROW_PANE_BREAKPOINT ? 'floating' : 'docked';
}

export function formatJsonCompact(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

export function formatVfxBindMessage(spec: VfxOverlaySpec, rigLabel?: string): string {
  const payload = JSON.stringify(buildVfxBindJson(spec));
  return rigLabel
    ? `Bind VFX for ${rigLabel}: ${payload}`
    : `Bind VFX: ${payload}`;
}

export function formatTweakDeltaMessage(delta: Record<string, unknown>, rigLabel?: string): string {
  const payload = JSON.stringify(delta);
  return rigLabel
    ? `Apply socket/layer tweak for ${rigLabel}: ${payload}`
    : `Apply socket/layer tweak: ${payload}`;
}

export async function copyTextWithFallback(text: string): Promise<'clipboard' | 'execCommand' | 'unavailable'> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return 'clipboard';
    } catch {
      // Fall through to execCommand fallback inside sandboxed iframes.
    }
  }
  if (typeof document !== 'undefined' && document.body && typeof document.execCommand === 'function') {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    try {
      const ok = document.execCommand('copy');
      return ok ? 'execCommand' : 'unavailable';
    } finally {
      area.remove();
    }
  }
  return 'unavailable';
}

export function triggerCanvasPngDownload(canvas: CanvasLike, filename: string): boolean {
  if (typeof document === 'undefined' || typeof canvas.toDataURL !== 'function') return false;
  const href = canvas.toDataURL('image/png');
  if (!href) return false;
  const link = document.createElement('a');
  link.href = href;
  link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  link.style.display = 'none';
  if (document.body) {
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  }
  return false;
}

export function triggerGifDownload(bytes: Uint8Array, filename: string): boolean {
  if (typeof document === 'undefined' || !bytes.length) return false;
  const href = gifBytesToDataUrl(bytes);
  if (!href) return false;
  const link = document.createElement('a');
  link.href = href;
  link.download = filename.endsWith('.gif') ? filename : `${filename}.gif`;
  link.style.display = 'none';
  if (document.body) {
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  }
  return false;
}
