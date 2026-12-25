/**
 * 8-direction compass model and HTML partial.
 * Missing directions stay in the grid, translucent and disabled; hidden for <= 1 direction.
 */

import { DIRECTION_ORDER } from './player.ts';

export const COMPASS_SLOTS: readonly (string | null)[] = ['NW', 'N', 'NE', 'W', null, 'E', 'SW', 'S', 'SE'];

export interface CompassCell {
  key: string | null;
  center: boolean;
  available: boolean;
  disabled: boolean;
  selected: boolean;
  translucent: boolean;
}

export interface CompassModel {
  hidden: boolean;
  available: string[];
  missing: string[];
  cells: CompassCell[];
}

export function buildCompassModel(
  directions: readonly string[] | null | undefined,
  currentDirection?: string | null,
): CompassModel {
  const available: string[] = [];
  if (Array.isArray(directions)) {
    for (const dir of directions) {
      if (typeof dir === 'string' && dir.length > 0 && !available.includes(dir)) available.push(dir);
    }
  }
  const missing = DIRECTION_ORDER.filter((dir) => !available.includes(dir));
  const hidden = available.length <= 1;
  const cells: CompassCell[] = COMPASS_SLOTS.map((slot) => {
    if (slot === null) {
      return { key: null, center: true, available: false, disabled: false, selected: false, translucent: false };
    }
    const supported = available.includes(slot);
    return {
      key: slot,
      center: false,
      available: supported,
      disabled: !supported,
      selected: supported && slot === currentDirection,
      translucent: !supported,
    };
  });
  return { hidden, available, missing: [...missing], cells };
}

export function selectCompassDirection(model: CompassModel, direction: string): string | null {
  return model.available.includes(direction) ? direction : null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderCompassHtml(
  model: CompassModel,
  options: { label?: string; currentDirection?: string | null } = {},
): string {
  if (model.hidden) return '';
  const label = options.label || 'Direction';
  const current = options.currentDirection !== undefined ? options.currentDirection : undefined;
  const cells = model.cells.map((cell) => {
    if (cell.center || cell.key === null) return '<span class="pxs-compass-center" aria-hidden="true"></span>';
    const pressed = current !== undefined ? cell.available && cell.key === current : cell.selected;
    return (
      `<button type="button" class="pxs-compass-cell" data-dir="${escapeHtml(cell.key)}" ` +
      `${cell.disabled ? 'disabled ' : ''}aria-pressed="${pressed ? 'true' : 'false'}" ` +
      `data-available="${cell.available ? 'true' : 'false'}" translate="no">${escapeHtml(cell.key)}</button>`
    );
  }).join('');
  return `<div class="pxs-compass" role="group" aria-label="${escapeHtml(label)}">${cells}</div>`;
}
