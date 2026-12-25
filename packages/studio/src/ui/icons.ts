/**
 * 16x16 linear inline SVG icons (stroke-width 1.5, aria-hidden, zero external URLs).
 */

export const ICON_PATHS = {
  play: '<polygon points="5 3 13 8 5 13 5 3" fill="currentColor" stroke="none"></polygon>',
  pause: '<rect x="4" y="3" width="3" height="10" rx="0.5" fill="currentColor" stroke="none"></rect><rect x="9" y="3" width="3" height="10" rx="0.5" fill="currentColor" stroke="none"></rect>',
  prev: '<polyline points="10 3 5 8 10 13"></polyline>',
  next: '<polyline points="6 3 11 8 6 13"></polyline>',
  flip: '<polyline points="6 4 2 8 6 12"></polyline><line x1="8" y1="2.5" x2="8" y2="13.5"></line><polyline points="10 4 14 8 10 12"></polyline>',
  info: '<circle cx="8" cy="8" r="6"></circle><line x1="8" y1="7.2" x2="8" y2="11"></line><circle cx="8" cy="4.9" r="0.6" fill="currentColor" stroke="none"></circle>',
  code: '<polyline points="5.5 5 2 8 5.5 11"></polyline><polyline points="10.5 5 14 8 10.5 11"></polyline><line x1="9" y1="3.5" x2="7" y2="12.5"></line>',
  refresh: '<path d="M13 8a5 5 0 1 1-1.3-3.4"></path><polyline points="13 2.5 13 5.5 10 5.5"></polyline>',
  chevronDown: '<polyline points="4 6 8 10 12 6"></polyline>',
  chevronRight: '<polyline points="6 4 10 8 6 12"></polyline>',
  x: '<line x1="4" y1="4" x2="12" y2="12"></line><line x1="12" y1="4" x2="4" y2="12"></line>',
  copy: '<rect x="5" y="5" width="8" height="8" rx="1.5"></rect><path d="M3 10.5V4a1 1 0 0 1 1-1h6.5"></path>',
  check: '<polyline points="3.5 8.5 6.5 11.5 12.5 4.5"></polyline>',
  alert: '<path d="M8 2.2 14 13H2L8 2.2Z"></path><line x1="8" y1="6.4" x2="8" y2="9.4"></line><circle cx="8" cy="11.3" r="0.55" fill="currentColor" stroke="none"></circle>',
  send: '<line x1="13.5" y1="2.5" x2="7" y2="9"></line><polygon points="13.5 2.5 9.2 13.5 7 9 2.5 6.8 13.5 2.5"></polygon>',
  sun: '<circle cx="8" cy="8" r="3"></circle><line x1="8" y1="1.8" x2="8" y2="3.2"></line><line x1="8" y1="12.8" x2="8" y2="14.2"></line><line x1="1.8" y1="8" x2="3.2" y2="8"></line><line x1="12.8" y1="8" x2="14.2" y2="8"></line>',
  moon: '<path d="M12.5 9.8A5.2 5.2 0 1 1 6.2 3.5a4.1 4.1 0 0 0 6.3 6.3Z"></path>',
  box: '<path d="M8 2 13.5 5v6L8 14 2.5 11V5L8 2Z"></path><polyline points="2.5 5 8 8 13.5 5"></polyline><line x1="8" y1="8" x2="8" y2="14"></line>',
  logo: '<rect x="3" y="3" width="4" height="4" rx="0.5"></rect><rect x="9" y="3" width="4" height="4" rx="0.5"></rect><rect x="3" y="9" width="4" height="4" rx="0.5"></rect><rect x="9" y="9" width="4" height="4" rx="0.5"></rect>',
  layers: '<polygon points="8 2 14 5.5 8 9 2 5.5 8 2"></polygon><polyline points="2 8.5 8 12 14 8.5"></polyline><polyline points="2 11.5 8 15 14 11.5"></polyline>',
  sliders: '<line x1="2.5" y1="4.5" x2="13.5" y2="4.5"></line><circle cx="6" cy="4.5" r="1.5" fill="var(--shell, currentColor)"></circle><line x1="2.5" y1="8" x2="13.5" y2="8"></line><circle cx="10.5" cy="8" r="1.5" fill="var(--shell, currentColor)"></circle><line x1="2.5" y1="11.5" x2="13.5" y2="11.5"></line><circle cx="5" cy="11.5" r="1.5" fill="var(--shell, currentColor)"></circle>',
  onion: '<circle cx="6.2" cy="8" r="4"></circle><circle cx="9.8" cy="8" r="4"></circle>',
  crosshair: '<circle cx="8" cy="8" r="4.5"></circle><line x1="8" y1="1.8" x2="8" y2="4"></line><line x1="8" y1="12" x2="8" y2="14.2"></line><line x1="1.8" y1="8" x2="4" y2="8"></line><line x1="12" y1="8" x2="14.2" y2="8"></line>',
  camera: '<path d="M2.5 5.5h2l1.2-2h4.6l1.2 2h2a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1Z"></path><circle cx="8" cy="9" r="2.2"></circle>',
  loop: '<polyline points="11.5 3.5 13.5 5.5 11.5 7.5"></polyline><path d="M2.5 8V7a1.5 1.5 0 0 1 1.5-1.5h9.5"></path><polyline points="4.5 12.5 2.5 10.5 4.5 8.5"></polyline><path d="M13.5 8v1a1.5 1.5 0 0 1-1.5 1.5H2.5"></path>',
  collapse: '<polyline points="10 4 6 8 10 12"></polyline>',
  expand: '<polyline points="6 4 10 8 6 12"></polyline>',
  sparkles: '<path d="M8 2.2 9.2 6.2 13.2 7.4 9.2 8.6 8 12.6 6.8 8.6 2.8 7.4 6.8 6.2Z"></path><circle cx="12.5" cy="3.5" r="0.7" fill="currentColor" stroke="none"></circle>',
  download: '<path d="M8 2.5v7.5"></path><polyline points="5 7.5 8 10.5 11 7.5"></polyline><path d="M2.5 12.5h11"></path>',
  rotateCcw: '<path d="M3 8a5 5 0 1 0 1.5-3.6"></path><polyline points="3 2.5 3 5.5 6 5.5"></polyline>',
  eye: '<path d="M1.8 8s2.4-4 6.2-4 6.2 4 6.2 4-2.4 4-6.2 4-6.2-4-6.2-4Z"></path><circle cx="8" cy="8" r="1.8"></circle>',
  minus: '<line x1="3.5" y1="8" x2="12.5" y2="8"></line>',
  plus: '<line x1="8" y1="3.5" x2="8" y2="12.5"></line><line x1="3.5" y1="8" x2="12.5" y2="8"></line>',
} as const;

export type IconName = keyof typeof ICON_PATHS;

export function iconSvg(name: string, options: { size?: number; className?: string } = {}): string {
  const size = typeof options.size === 'number' && options.size > 0 ? options.size : 16;
  const cls = options.className ? ` class="${options.className}"` : '';
  const body = Object.prototype.hasOwnProperty.call(ICON_PATHS, name) ? ICON_PATHS[name as IconName] : ICON_PATHS.box;
  return `<svg${cls} width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}
