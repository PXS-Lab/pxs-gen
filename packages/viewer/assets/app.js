// PXS-Rig Character Studio Viewer (browser-only, zero framework dependencies).
// Composes layered (base_body + hair + outfit) and complete-skin (composition: 'complete')
// Z0–Z8 rigs with independent palette LUTs, nearest-neighbor rotation, mirror and an
// interactive Slot Editor.

const PALETTES = ['original', 'ember', 'frost', 'forest'];
const PALETTE_COPY = {
  original: 'base palette',
  ember: 'copper + crimson',
  frost: 'arctic steel + ice',
  forest: 'moss + brass',
};
export const RIGS_MANIFEST_SCHEMA = 'pxs-rigs-manifest/1';
export const TOPDOWN_DIRECTIONS = ['S', 'E', 'N', 'W'];
export const TOPDOWN_MIRRORS = { W: { from: 'E', flipX: true } };
export const ISO8_DIRECTIONS = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];
export const ISO8_MIRRORS = {
  NW: { from: 'NE', flipX: true },
  W: { from: 'E', flipX: true },
  SW: { from: 'SE', flipX: true },
};
const ISO8_KEYS = new Set(['SE', 'NE', 'NW', 'SW']);
const directionsForMode = (mode) => (mode === 'iso8' ? ISO8_DIRECTIONS : mode === 'topdown4' ? TOPDOWN_DIRECTIONS : []);
const mirrorsForMode = (mode) => (mode === 'iso8' ? ISO8_MIRRORS : TOPDOWN_MIRRORS);
const hasIso8Keys = (directions) => Boolean(directions) && Object.keys(directions).some((key) => ISO8_KEYS.has(key));
export const DEFAULT_LAYER_ORDER = ['back', 'hair_back', 'base_body', 'outfit', 'hair_bangs', 'hair_top', 'front', 'outline'];
export const ZOOM_PRESETS = {
  32: [10, 12, 16],
  48: [8, 10, 12],
  64: [6, 8, 10],
  128: [3, 4, 6],
};
const DEFAULT_ZOOM_PRESETS = [6, 8, 10];
export function zoomPresetsForCell(cell) {
  return [...(ZOOM_PRESETS[cell] ?? DEFAULT_ZOOM_PRESETS)];
}
export function defaultZoomForCell(cell) {
  const presets = zoomPresetsForCell(cell);
  return presets.includes(8) ? 8 : presets[0];
}
export const SHEET_SCALES = [1, 2, 4, 8];
export const DEFAULT_SHEET_SCALE = 4;
export function stageCanvasSize(viewport, zoom) {
  return { width: viewport.width * zoom, height: viewport.height * zoom };
}
export function sheetExportSize(frames, viewport, scale) {
  const resolved = SHEET_SCALES.includes(scale) ? scale : DEFAULT_SHEET_SCALE;
  return { width: frames * viewport.width * resolved, height: viewport.height * resolved };
}
export function sheetScaleLabels(frames, scale) {
  const resolved = SHEET_SCALES.includes(scale) ? scale : DEFAULT_SHEET_SCALE;
  return { meta: `${frames} frames at ${resolved}×`, download: `Download PNG · ${resolved}×` };
}
export function focusableSheetControls(modal) {
  if (!modal) return [];
  return [...modal.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')];
}
export function trapFocusTarget(controls, active, backwards) {
  if (controls.length === 0) return null;
  const current = controls.indexOf(active);
  if (current === -1) return backwards ? controls[controls.length - 1] : controls[0];
  return controls[(current + (backwards ? -1 : 1) + controls.length) % controls.length];
}
export function directionModeForAction(action) {
  if (!action?.directions || typeof action.directions !== 'object') return 'side2';
  return hasIso8Keys(action.directions) ? 'iso8' : 'topdown4';
}
export function directionModeForBundle(bundle) {
  const actions = Object.values(bundle?.actions ?? {});
  const multi = actions.filter((action) => action && action.directions && typeof action.directions === 'object');
  if (multi.some((action) => hasIso8Keys(action.directions))) return 'iso8';
  return multi.length > 0 ? 'topdown4' : 'side2';
}
export function resolveActionDirection(action, direction = 'S') {
  if (action && action.directions && typeof action.directions === 'object') {
    const mode = directionModeForAction(action);
    const directions = directionsForMode(mode);
    if (!directions.includes(direction)) {
      throw new Error(`unknown direction "${direction}" (expected ${directions.join('/')})`);
    }
    if (Object.hasOwn(action.directions, direction)) {
      return { key: direction, mirrored: false, view: action.directions[direction] };
    }
    const mirror = mirrorsForMode(mode)[direction];
    if (mirror && Object.hasOwn(action.directions, mirror.from)) {
      return { key: mirror.from, mirrored: mirror.flipX, view: action.directions[mirror.from] };
    }
    throw new Error(`action "${action.id}" has no direction "${direction}"`);
  }
  return { key: direction, mirrored: false, view: action };
}
export function resolveDirectionChange(action, requested, currentDir = 'S') {
  if (!action?.directions || typeof action.directions !== 'object') {
    return { accepted: false, dir: currentDir, resolved: null };
  }
  try {
    return { accepted: true, dir: requested, resolved: resolveActionDirection(action, requested) };
  } catch {
    return { accepted: false, dir: currentDir, resolved: null };
  }
}
export function defaultDirectionForAction(action, fallback = 'S') {
  if (!action?.directions || typeof action.directions !== 'object') return fallback;
  const directions = directionsForMode(directionModeForAction(action));
  return directions.find((dir) => Object.hasOwn(action.directions, dir))
    ?? Object.keys(action.directions)[0]
    ?? fallback;
}
export function layersForView(view) {
  return view?.zOrder ?? DEFAULT_LAYER_ORDER;
}
export const RIGS_MANIFEST_URL = './assets/rigs-manifest.json';
const RIG_ID_RE = /^[a-z0-9_]{1,64}$/;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
export function isValidRigId(rigId) {
  return typeof rigId === 'string'
    && RIG_ID_RE.test(rigId)
    && !FORBIDDEN_KEYS.has(rigId)
    && !Object.hasOwn(Object.prototype, rigId);
}
const LEGACY_RIG_ENTRY = { id: 'legacy', profile: '', label: 'Legacy rig', data: './assets/mvp-data.json', default: true };
export function parseRigsManifest(data) {
  if (data?.schemaVersion !== RIGS_MANIFEST_SCHEMA || !Array.isArray(data.rigs) || data.rigs.length === 0) {
    throw new Error('invalid rigs manifest');
  }
  const seen = new Set();
  for (const rig of data.rigs) {
    if (!rig || !isValidRigId(rig.id) || seen.has(rig.id)) throw new Error('invalid rigs manifest');
    seen.add(rig.id);
  }
  return data.rigs;
}
export async function fetchRigsManifest(fetchImpl = fetch, url = RIGS_MANIFEST_URL) {
  try {
    const response = await fetchImpl(url, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return parseRigsManifest(await response.json());
  } catch {
    // Legacy deployments without a manifest keep serving the single bundled rig.
    return [{ ...LEGACY_RIG_ENTRY }];
  }
}
export const RIGS_API_URL = '/api/rigs';
export async function fetchStudioRigs(fetchImpl = fetch, apiUrl = RIGS_API_URL, fallbackUrl = RIGS_MANIFEST_URL) {
  for (const url of [apiUrl, fallbackUrl]) {
    try {
      const response = await fetchImpl(url, { cache: 'no-store' });
      if (!response.ok) continue;
      return parseRigsManifest(await response.json());
    } catch {
      // Try the static manifest next when /api/rigs is unavailable or invalid.
    }
  }
  return [{ ...LEGACY_RIG_ENTRY }];
}

export const LOCAL_RIG_SCHEMA = 'pxs-rig-character/1';
export function validateLocalRigBundle(data) {
  if (data === null || typeof data !== 'object' || Array.isArray(data) || data.schemaVersion !== LOCAL_RIG_SCHEMA) {
    throw new Error(`Rig must have schemaVersion "${LOCAL_RIG_SCHEMA}"`);
  }
  if (data.actions === null || typeof data.actions !== 'object' || Array.isArray(data.actions) || Object.keys(data.actions).length === 0) {
    throw new Error('Rig bundle has no actions to preview');
  }
  return data;
}

export function parseLocalRigBundle(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Selected file is not valid JSON');
  }
  return validateLocalRigBundle(parsed);
}

const escapeSnippetAttribute = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/"/g, '&quot;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

export function buildIntegrationSnippet({ id, action, direction, palette, outfit, scale, src }) {
  const rigId = String(id ?? 'rig');
  const source = src || `/api/rigs/${encodeURIComponent(rigId)}`;
  const domId = `pxs-rig-${rigId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const scaleValue = Number.isFinite(Number(scale)) && Number(scale) > 0 ? Number(scale) : 4;
  const htmlAttrs = [
    `id="${escapeSnippetAttribute(domId)}"`,
    `src="${escapeSnippetAttribute(source)}"`,
    `action="${escapeSnippetAttribute(action)}"`,
    `direction="${escapeSnippetAttribute(direction)}"`,
    `palette="${escapeSnippetAttribute(palette)}"`,
    `outfit="${escapeSnippetAttribute(outfit)}"`,
    `scale="${escapeSnippetAttribute(scaleValue)}"`,
  ].join(' ');
  const mountOptions = [
    `action: ${JSON.stringify(String(action))}`,
    `direction: ${JSON.stringify(String(direction))}`,
    `palette: ${JSON.stringify(String(palette))}`,
    `outfit: ${JSON.stringify(String(outfit))}`,
    `scale: ${scaleValue}`,
  ].join(', ');
  const js = [
    "import { loadRig, mountRig } from 'pxs-gen';",
    `const bundle = await loadRig(${JSON.stringify(source)});`,
    "const canvas = document.createElement('canvas');",
    `canvas.id = ${JSON.stringify(`${domId}-canvas`)};`,
    'document.body.append(canvas);',
    `mountRig(canvas, bundle, { ${mountOptions} });`,
  ].join('\n');
  return { html: `<pxs-rig ${htmlAttrs}></pxs-rig>`, js };
}
export const VFX_BANK_URL = './assets/vfx-bank.json';
const VFX_BANK_UNAVAILABLE_PREFIX = 'VFX bank unavailable: ';
export function parseVfxBank(data) {
  const assets = data?.assets;
  if (data?.schemaVersion !== 'vfx-bank/1' || !assets || typeof assets !== 'object' || Array.isArray(assets) || Object.keys(assets).length === 0) {
    throw new Error('invalid VFX bank');
  }
  for (const [id, asset] of Object.entries(assets)) {
    const strip = asset?.strip;
    if (
      asset?.schemaVersion !== 'vfx-asset/1' || asset.id !== id
      || typeof asset.label !== 'string' || asset.label.length === 0
      || !Number.isFinite(asset.frameDurationMs) || asset.frameDurationMs <= 0
      || typeof asset.loop !== 'boolean'
      || !Number.isInteger(asset.cell) || asset.cell <= 0
      || !strip || strip.codec !== 'rle-b64/1'
      || !Number.isInteger(strip.width) || strip.width <= 0 || strip.width % asset.cell !== 0
      || strip.height !== asset.cell
    ) {
      throw new Error('invalid VFX bank');
    }
  }
  return data;
}
export async function fetchVfxBank(fetchImpl = fetch, url = VFX_BANK_URL) {
  try {
    const response = await fetchImpl(url, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return parseVfxBank(await response.json());
  } catch (error) {
    if (error instanceof Error && /VFX bank/.test(error.message)) throw error;
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`VFX bank unavailable: ${message}`);
  }
}
export function vfxGalleryItems(bank) {
  return Object.values(bank.assets).map(({ id, label }) => ({ id, label }));
}
export function vfxToggleState(enabled) {
  return { ariaPressed: enabled ? 'true' : 'false', label: enabled ? 'VFX on' : 'VFX off' };
}
export function vfxCountLabel(count) {
  return count === 1 ? '1 asset' : `${count} assets`;
}
export function applyVfxUnavailableState(controls, error) {
  if (controls.rafId !== null && controls.rafId !== undefined) {
    (controls.cancelAnimationFrame ?? globalThis.cancelAnimationFrame)?.(controls.rafId);
  }
  const rawMessage = error instanceof Error ? error.message : String(error);
  const message = rawMessage.startsWith(VFX_BANK_UNAVAILABLE_PREFIX) ? rawMessage : `${VFX_BANK_UNAVAILABLE_PREFIX}${rawMessage}`;
  controls.toggle.disabled = true;
  controls.toggle.setAttribute('aria-pressed', 'false');
  controls.toggle.textContent = 'VFX unavailable';
  for (const button of controls.gallery?.querySelectorAll('button') ?? []) {
    button.disabled = true;
    button.setAttribute('aria-pressed', 'false');
  }
  controls.previewRig?.setAttribute('paused', 'true');
  controls.previewRig?.setAttribute('show-vfx', 'false');
  controls.previewToggle.disabled = true;
  controls.previewToggle.setAttribute('aria-pressed', 'false');
  controls.previewToggle.textContent = 'Unavailable';
  controls.preview?.setAttribute('aria-label', 'VFX preview unavailable');
  controls.previewMeta.textContent = 'VFX unavailable';
  if (controls.badge) controls.badge.textContent = 'Unavailable';
  controls.status.textContent = message;
  return { rafId: null, playing: false, enabled: false, selectedId: null, bank: null };
}
export function vfxActionFrameIndex(asset, actionFrame, triggerFrame = 0) {
  const frameCount = Math.max(1, Math.floor(asset.strip.width / asset.cell));
  const localFrame = Math.max(0, Math.trunc(actionFrame) - Math.trunc(triggerFrame));
  return asset.loop ? localFrame % frameCount : Math.min(localFrame, frameCount - 1);
}
export function vfxPreviewFrameIndex(asset, elapsedMs) {
  const actionFrame = Math.floor(Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0) / asset.frameDurationMs);
  return vfxActionFrameIndex(asset, actionFrame);
}
export function vfxStageAnchorPosition(anchor, cell, viewport, sockets) {
  if (anchor === undefined) return { x: cell / 2, y: cell / 2 + viewport.baseOffsetY };
  if (typeof anchor === 'string') {
    const socket = sockets[anchor];
    return socket ? { x: socket.x, y: socket.y } : null;
  }
  return { x: anchor.x, y: anchor.y + viewport.baseOffsetY };
}
const clonePlain = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));
const VFX_ACTION_ID_RE = /^[a-zA-Z0-9_-]{1,32}$/;
const VFX_SOCKET_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const isVfxFinitePoint = (value) => value && typeof value === 'object'
  && Number.isFinite(value.x) && Number.isFinite(value.y);
function normalizeVfxRef(ref) {
  if (!ref || typeof ref !== 'object') return null;
  const vfxId = typeof ref.vfxId === 'string' && ref.vfxId.length > 0 ? ref.vfxId : null;
  const layer = ref.layer === 'back' || ref.layer === 'front' ? ref.layer : null;
  const triggerFrame = typeof ref.triggerFrame === 'number' && Number.isInteger(ref.triggerFrame) && ref.triggerFrame >= 0
    ? ref.triggerFrame : null;
  if (vfxId === null || layer === null || triggerFrame === null) return null;
  const clean = { vfxId, layer, triggerFrame };
  if (ref.endFrame !== undefined) {
    if (typeof ref.endFrame !== 'number' || !Number.isInteger(ref.endFrame) || ref.endFrame < triggerFrame) return null;
    clean.endFrame = ref.endFrame;
  }
  if (ref.offset !== undefined) {
    if (!isVfxFinitePoint(ref.offset)) return null;
    if (ref.offset.x !== 0 || ref.offset.y !== 0) clean.offset = { x: ref.offset.x, y: ref.offset.y };
  }
  if (ref.anchor !== undefined) {
    if (typeof ref.anchor === 'string' && ref.anchor.length > 0) clean.anchor = ref.anchor;
    else if (isVfxFinitePoint(ref.anchor)) clean.anchor = { x: ref.anchor.x, y: ref.anchor.y };
    else return null;
  }
  return clean;
}
export function effectiveVfxRefs(overrides, actionId, baselineRefs = []) {
  const vfx = overrides?.vfx;
  if (vfx && typeof vfx === 'object' && Object.hasOwn(vfx, actionId) && Array.isArray(vfx[actionId])) {
    return vfx[actionId];
  }
  return Array.isArray(baselineRefs) ? baselineRefs : [];
}
export function vfxBinderModel(overrides, actionId, baselineRefs = []) {
  const vfx = overrides?.vfx;
  const hasOverride = Boolean(vfx && typeof vfx === 'object' && Object.hasOwn(vfx, actionId) && Array.isArray(vfx[actionId]));
  const refs = effectiveVfxRefs(overrides, actionId, baselineRefs);
  const source = hasOverride ? 'override' : 'baseline';
  return {
    source,
    hasOverride,
    baselineCount: Array.isArray(baselineRefs) ? baselineRefs.length : 0,
    rows: refs.map((ref, index) => ({ ...ref, index, source })),
  };
}
function cloneOverrides(source) {
  const base = source && typeof source === 'object' ? clonePlain(source) : {};
  if (!base.schemaVersion) base.schemaVersion = SLOT_SCHEMA;
  if (!base.slots || typeof base.slots !== 'object') base.slots = {};
  return base;
}
export function bindVfxRef(overrides, actionId, ref, baselineRefs = []) {
  const next = cloneOverrides(overrides);
  const clean = normalizeVfxRef(ref);
  if (!clean) return next;
  next.vfx ??= {};
  const current = effectiveVfxRefs(next, actionId, baselineRefs).map((entry) => clonePlain(entry));
  current.push(clean);
  next.vfx[actionId] = current;
  return next;
}
export function updateVfxRef(overrides, actionId, index, patch, baselineRefs = []) {
  const next = cloneOverrides(overrides);
  const current = effectiveVfxRefs(next, actionId, baselineRefs).map((entry) => clonePlain(entry));
  if (!Number.isInteger(index) || index < 0 || index >= current.length) return next;
  const target = current[index];
  for (const [key, value] of Object.entries(patch ?? {})) {
    if (key === 'offset') {
      if (isVfxFinitePoint(value) && (value.x !== 0 || value.y !== 0)) target.offset = { x: value.x, y: value.y };
      else delete target.offset;
    } else if (key === 'anchor') {
      if (value === undefined || value === null || value === '') delete target.anchor;
      else if (typeof value === 'string') target.anchor = value;
      else if (isVfxFinitePoint(value)) target.anchor = { x: value.x, y: value.y };
    } else if (key === 'endFrame') {
      if (value === undefined || value === null) delete target.endFrame;
      else target.endFrame = value;
    } else if (key === 'triggerFrame') {
      if (typeof value === 'number' && Number.isInteger(value) && value >= 0) {
        target.triggerFrame = value;
        if (target.endFrame !== undefined && target.endFrame < value) target.endFrame = value;
      }
    } else if (key === 'layer') {
      if (value === 'back' || value === 'front') target.layer = value;
    } else if (key === 'vfxId') {
      if (typeof value === 'string' && value.length > 0) target.vfxId = value;
    }
  }
  next.vfx ??= {};
  next.vfx[actionId] = current;
  return next;
}
export function removeVfxRef(overrides, actionId, index, baselineRefs = []) {
  const next = cloneOverrides(overrides);
  const current = effectiveVfxRefs(next, actionId, baselineRefs).map((entry) => clonePlain(entry));
  if (!Number.isInteger(index) || index < 0 || index >= current.length) return next;
  current.splice(index, 1);
  next.vfx ??= {};
  next.vfx[actionId] = current;
  return next;
}
export function resetVfxOverride(overrides, actionId) {
  const next = cloneOverrides(overrides);
  if (next.vfx && typeof next.vfx === 'object') {
    delete next.vfx[actionId];
    if (Object.keys(next.vfx).length === 0) delete next.vfx;
  }
  return next;
}
export function formatVfxAnchor(anchor) {
  if (anchor === undefined || anchor === null) return '';
  if (typeof anchor === 'string') return anchor;
  if (isVfxFinitePoint(anchor)) return `${anchor.x},${anchor.y}`;
  return '';
}
export function parseVfxAnchor(text) {
  if (typeof text !== 'string') return null;
  const value = text.trim();
  if (value === '' || value === 'center') return undefined;
  const coords = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(value);
  if (coords) {
    const x = Number(coords[1]);
    const y = Number(coords[2]);
    return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
  }
  return VFX_SOCKET_RE.test(value) ? value : null;
}
export function vfxPreviewBundle(asset) {
  const frameCount = asset.strip.width / asset.cell;
  const palette = [[0, 0, 0], [255, 255, 255]];
  const strip = {
    width: frameCount * asset.cell,
    height: asset.cell,
    transparentIndex: 0,
    indices: btoa('\0'.repeat(frameCount * asset.cell * asset.cell)),
    codec: 'raw-b64/1',
    palette,
    groups: [],
    luts: { original: palette, ember: palette, frost: palette, forest: palette },
  };
  return {
    schemaVersion: 'pxs-rig-character/1',
    id: 'vfx_preview',
    profile: 'side_chibi_64',
    cell: asset.cell,
    viewport: { width: asset.cell, height: asset.cell, baseOffsetY: 0 },
    actions: {
      preview: {
        id: 'preview',
        frameDurationMs: asset.frameDurationMs,
        loop: asset.loop,
        weaponSocket: 'weapon_float',
        strip,
        sockets: Array.from({ length: frameCount }, (_, index) => ({ frame: index + 1, sockets: {} })),
        taxonomy: { vfxRefs: [{ vfxId: asset.id, layer: 'front', triggerFrame: 0 }] },
      },
    },
    weapons: {},
    hats: {},
    outfits: {},
    telemetry: {},
  };
}
export function selectInitialRig(rigs, requestedId) {
  return rigs.find((rig) => rig.id === requestedId) ?? rigs.find((rig) => rig.default === true) ?? rigs[0];
}
export function slotsApiUrl(rigId, multiRig = true) {
  return multiRig ? `/api/slots?rig=${encodeURIComponent(rigId)}` : '/api/slots';
}
export function scopeNoteCopy(scope, context = {}) {
  const { actionCount = 0, actionId = '', frameIndex = 0, frameTotal = 1, frameDurationMs = 0 } = context;
  if (scope === 'frame') {
    return `Frame applies to the current action/frame in every direction · ${actionId} · ${frameIndex + 1}/${frameTotal} · ${frameDurationMs} ms`;
  }
  return `All applies across actions/frames/directions · all ${actionCount} actions · every frame`;
}
export function cycleWeaponChoice(currentWeapon, weaponIds, backwards = false) {
  const ids = Array.isArray(weaponIds) ? weaponIds : [];
  if (ids.length === 0) return null;
  const choices = [null, ...ids];
  const index = choices.indexOf(currentWeapon);
  const next = (index + (backwards ? -1 : 1) + choices.length) % choices.length;
  return choices[next] ?? null;
}
export function syncHeadgearPicker(select, bundle) {
  const picker = select?.closest('.equipment-pick');
  if (!picker) return;
  const hasSlot = resolveSlotSchema(bundle).equipmentSlots.some((spec) => spec.id === 'headgear');
  const hats = slotGearPool(bundle, { id: 'headgear', kind: 'hat' });
  picker.hidden = !hasSlot || hats.length === 0;
}
export function equipmentStatusCopy({ slotId, gearLabel, target, socketId, bareLabel, noGearLabel }) {
  const bare = bareLabel ?? (slotId === 'headgear' ? 'Bare head' : 'Bare hand');
  if (target === 'hair') return `Hair top · ${socketId}`;
  if (gearLabel) return target === 'item' ? `${gearLabel} · ${socketId}` : `${gearLabel} · Slot Base (${socketId})`;
  const noGear = noGearLabel ?? (slotId === 'headgear' ? 'no headgear equipped' : 'no weapon equipped');
  return `${bare} · ${noGear} · Slot Base (${socketId})`;
}
function viewForDirection(action, direction) {
  if (!action?.directions || typeof action.directions !== 'object') return action;
  if (direction !== undefined && direction !== null) {
    try {
      return resolveActionDirection(action, direction).view;
    } catch {
      // Unknown direction falls back to the first stored view, matching legacy stats behavior.
    }
  }
  return Object.values(action.directions)[0];
}
export function palettePresetsForBundle(rb, actionId = Object.keys(rb?.actions ?? {})[0], direction) {
  const action = rb?.actions?.[actionId];
  const view = viewForDirection(action, direction);
  const keys = Object.keys(view?.strip?.luts ?? {});
  const ordered = [...PALETTES.filter((preset) => keys.includes(preset)), ...keys.filter((preset) => !PALETTES.includes(preset))];
  return ordered.length ? ordered : [...PALETTES];
}
export function filterPalettePresets(presets, query = '') {
  const list = Array.isArray(presets) ? presets : [];
  const needle = String(query ?? '').trim().toLowerCase();
  if (!needle) return [...list];
  return list.filter((preset) => preset.toLowerCase().includes(needle)
    || (PALETTE_COPY[preset] ?? 'lut preset').toLowerCase().includes(needle));
}
export function clampPalettePreset(presets, current) {
  const list = Array.isArray(presets) ? presets : [];
  const palette = list.includes(current) ? current : (list[0] ?? 'original');
  return { palette, clamped: palette !== current };
}
export function headerStatsForBundle(bundle, actionId = Object.keys(bundle?.actions ?? {})[0], direction) {
  const action = bundle.actions?.[actionId];
  const view = viewForDirection(action, direction);
  const presets = palettePresetsForBundle(bundle, actionId, direction);
  return {
    profile: bundle.profile ?? '',
    cell: `${bundle.cell} × ${bundle.viewport?.height ?? 0}`,
    dirs: (() => {
      const mode = directionModeForBundle(bundle);
      if (mode === 'side2') return '2 (R/L)';
      const directions = directionsForMode(mode);
      return `${directions.length} (${directions.join('/')})`;
    })(),
    sockets: String(resolveSlotSchema(bundle).sockets.length),
    palettes: `${presets.length} LUT`,
    baseColors: view?.strip?.palette?.length ?? 0,
  };
}
const ACTION_CATEGORIES = ['locomotion', 'combat', 'defense', 'reaction', 'social'];
const SOCIAL_GROUPS = {
  greet: { uni_bow_greet: 'bow', uni_wave_beckon: 'wave', uni_chat: 'chat', uni_argue: 'argue' },
  expression: { uni_happy: 'happy', uni_clap_cheer: 'clap', uni_sad_sigh: 'sad', uni_surprised: 'surprised' },
  activity: { uni_eat_bowl: 'eat', uni_snack: 'snack', uni_toast_tea: 'toast' },
  rest: { uni_stretch_yawn: 'stretch', uni_nap_desk: 'nap', uni_sleep_bed: 'sleep' },
};
const SOCIAL_BY_ACTION = Object.fromEntries(Object.entries(SOCIAL_GROUPS).flatMap(([group, actions]) => (
  Object.entries(actions).flatMap(([alias, canonical]) => [[alias, group], [canonical, group]])
)));
const ACTION_ALIASES = {
  attack_vera_lantern: 'lantern_swing',
  attack_vera_rapier: 'rapier_thrust',
  attack_vera_scythe: 'scythe_cleave',
  attack_vera_whip: 'whip_arc',
  idle_stk: 'idle',
  walk_stk: 'walk',
  attack_stk: 'attack',
  ...Object.fromEntries(Object.values(SOCIAL_GROUPS).flatMap((actions) => Object.entries(actions))),
};
const CATEGORY_BY_CANONICAL = {
  idle: 'locomotion', walk: 'locomotion', run: 'locomotion', walk_exhausted: 'locomotion',
  skid: 'locomotion', jump: 'locomotion', fall: 'locomotion', roll: 'locomotion',
  guard: 'defense', parry_recoil: 'defense', hit: 'reaction', death: 'reaction', cast: 'combat',
  lantern_swing: 'combat', rapier_thrust: 'combat', scythe_cleave: 'combat', whip_arc: 'combat',
};
const WEAPON_CLASS_BY_ACTION = {
  attack_unarmed: 'unarmed', attack_staff: 'staff', attack_polearm: 'polearm', attack_dual: 'dual',
  attack_vera_lantern: 'lantern', attack_vera_rapier: 'rapier', attack_vera_scythe: 'scythe', attack_vera_whip: 'whip',
  lantern_swing: 'lantern', rapier_thrust: 'rapier', scythe_cleave: 'scythe', whip_arc: 'whip',
};
const COMBO_CHAINS = {
  sword: ['attack_sword_1', 'attack_sword_2', 'attack_sword_3'],
  heavy: ['attack_heavy', 'attack_heavy_1', 'attack_heavy_2', 'attack_heavy_spin'],
  bow: ['attack_bow', 'attack_bow_1', 'attack_bow_2', 'attack_bow_3'],
};
const COMBO_BY_ACTION = Object.fromEntries(Object.entries(COMBO_CHAINS).flatMap(([group, ids]) => (
  ids.map((id, index) => [id, { group, step: index + 1 }])
)));
const WEAPON_CLASSES = new Set(['any', 'unarmed', 'sword', 'heavy', 'dual', 'polearm', 'bow', 'staff', 'rapier', 'scythe', 'whip', 'lantern']);
const titleCase = (id) => id.split(/[_\s-]+/).map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`).join(' ');
const ownValue = (object, key) => Object.hasOwn(object, key) ? object[key] : undefined;

function inferViewerActionTaxonomy(id, action) {
  const spec = action?.taxonomy;
  const canonicalId = spec?.canonicalId ?? ownValue(ACTION_ALIASES, id) ?? id;
  const socialGroup = ownValue(SOCIAL_BY_ACTION, canonicalId);
  const category = spec?.category ?? (socialGroup !== undefined
    ? 'social'
    : ownValue(CATEGORY_BY_CANONICAL, canonicalId) ?? (canonicalId.startsWith('attack') || id.startsWith('attack') ? 'combat' : 'locomotion'));
  const explicitWeaponClass = ownValue(WEAPON_CLASS_BY_ACTION, canonicalId) ?? ownValue(WEAPON_CLASS_BY_ACTION, id);
  let weaponClass = explicitWeaponClass ?? 'any';
  if (explicitWeaponClass === undefined) {
    if (/^attack_sword(?:_|$)/.test(canonicalId) || /^attack_sword(?:_|$)/.test(id)) weaponClass = 'sword';
    else if (/^attack_heavy/.test(canonicalId) || /^attack_heavy/.test(id)) weaponClass = 'heavy';
    else if (/^attack_bow(?:_|$)/.test(canonicalId) || /^attack_bow(?:_|$)/.test(id)) weaponClass = 'bow';
  }
  return {
    canonicalId,
    category,
    weaponClass: spec?.weaponClass ?? weaponClass,
    combo: spec?.combo ?? ownValue(COMBO_BY_ACTION, canonicalId) ?? ownValue(COMBO_BY_ACTION, id),
    socialGroup: category === 'social' ? spec?.socialGroup ?? socialGroup : undefined,
  };
}
const actionLabel = (id, action) => action?.label ?? titleCase(inferViewerActionTaxonomy(id, action).canonicalId);

function viewerWeaponClass(bundle, weaponId) {
  const weapon = weaponId ? bundle?.weapons?.[weaponId] : null;
  if (!weapon) return 'any';
  if (weapon.weaponClass !== undefined) return weapon.weaponClass;
  const tokens = String(weapon.id ?? weaponId).toLowerCase().split(/[^a-z0-9]+/);
  for (let index = tokens.length - 1; index >= 0; index -= 1) {
    if (WEAPON_CLASSES.has(tokens[index])) return tokens[index];
  }
  return 'any';
}

export function combatActionsForWeapon(bundle, weaponId) {
  const weaponClass = viewerWeaponClass(bundle, weaponId);
  return Object.entries(bundle?.actions ?? {})
    .map(([id, action], index) => ({ id, index, taxonomy: inferViewerActionTaxonomy(id, action) }))
    .filter(({ taxonomy }) => taxonomy.category === 'combat')
    .sort((left, right) => {
      const rank = ({ taxonomy }) => taxonomy.weaponClass === weaponClass ? 0 : taxonomy.weaponClass === 'any' ? 1 : 2;
      return rank(left) - rank(right) || left.index - right.index;
    })
    .map(({ id }) => id);
}
export function weaponActionAffordance(bundle, weaponId, currentActionId = null) {
  if (!weaponId || !bundle?.weapons?.[weaponId]) return { matchingActionIds: [], quickJump: null };
  const weaponClass = viewerWeaponClass(bundle, weaponId);
  if (weaponClass === 'any') return { matchingActionIds: [], quickJump: null };
  const taxonomies = new Map(Object.entries(bundle.actions ?? {}).map(([id, action]) => [id, inferViewerActionTaxonomy(id, action)]));
  const matchingActionIds = combatActionsForWeapon(bundle, weaponId)
    .filter((id) => taxonomies.get(id)?.weaponClass === weaponClass);
  const targetId = matchingActionIds[0];
  const label = targetId ? actionLabel(targetId, bundle.actions[targetId]) : null;
  return {
    matchingActionIds,
    quickJump: targetId && targetId !== currentActionId ? { id: targetId, label, text: `Try ${label} →` } : null,
  };
}

export function buildActionDeckModel(bundle) {
  const entries = Object.entries(bundle?.actions ?? {}).map(([id, action]) => ({
    id,
    label: actionLabel(id, action),
    taxonomy: inferViewerActionTaxonomy(id, action),
  }));
  const categories = ACTION_CATEGORIES.map((id) => ({
    id,
    actions: entries.filter(({ taxonomy }) => taxonomy.category === id).map(({ id, label }) => ({ id, label })),
  })).filter(({ actions }) => actions.length > 0);
  const groups = [];
  for (const [id, actions] of Object.entries(SOCIAL_GROUPS)) {
    const members = entries.filter(({ taxonomy }) => taxonomy.socialGroup === id);
    if (members.length) groups.push({ id, kind: 'social', folded: true, actions: members.map(({ id, label }) => ({ id, label })) });
  }
  const customComboGroups = entries.map(({ taxonomy }) => taxonomy.combo?.group).filter((id) => id && !Object.hasOwn(COMBO_CHAINS, id));
  for (const id of [...Object.keys(COMBO_CHAINS), ...new Set(customComboGroups)]) {
    const members = entries.filter(({ taxonomy }) => taxonomy.combo?.group === id)
      .sort((left, right) => (left.taxonomy.combo?.step ?? 0) - (right.taxonomy.combo?.step ?? 0));
    if (members.length) groups.push({ id, kind: 'combo', folded: true, actions: members.map(({ id, label }) => ({ id, label })) });
  }
  const foldedIds = new Set(groups.flatMap(({ actions }) => actions.map(({ id }) => id)));
  return {
    categories,
    primaryCount: categories.length,
    groups,
    visibleActionIds: categories.flatMap(({ actions }) => actions).filter(({ id }) => !foldedIds.has(id)).map(({ id }) => id),
  };
}
export function buildCombatActionTree(bundle) {
  const model = buildActionDeckModel(bundle);
  const combat = model.categories.find((category) => category.id === 'combat');
  if (!combat) return [];
  const combatIds = new Set(combat.actions.map(({ id }) => id));
  const taxonomies = new Map(Object.entries(bundle?.actions ?? {}).map(([id, action]) => [id, inferViewerActionTaxonomy(id, action)]));
  const comboGroups = model.groups
    .filter((group) => group.kind === 'combo')
    .map((group) => ({ ...group, actions: group.actions.filter(({ id }) => combatIds.has(id)) }))
    .filter((group) => group.actions.length > 0);
  const comboOwner = new Map();
  const familyByCombo = new Map();
  for (const group of comboGroups) {
    const sample = group.actions[0] ? taxonomies.get(group.actions[0].id) : null;
    const familyId = sample && sample.weaponClass !== 'any' ? sample.weaponClass : group.id;
    familyByCombo.set(group.id, familyId);
    for (const { id } of group.actions) comboOwner.set(id, familyId);
  }
  const directActions = combat.actions.filter(({ id }) => !comboOwner.has(id));
  const families = new Map();
  const ensureFamily = (id) => {
    if (!families.has(id)) {
      families.set(id, { id, label: id === 'any' ? 'Intent' : titleCase(id), combos: [], actions: [] });
    }
    return families.get(id);
  };
  if (directActions.some(({ id }) => (taxonomies.get(id)?.weaponClass ?? 'any') === 'any')) ensureFamily('any');
  for (const group of comboGroups) {
    const family = ensureFamily(familyByCombo.get(group.id));
    family.combos.push({ id: group.id, kind: 'combo', folded: group.folded, actions: group.actions.map((action) => ({ ...action })) });
  }
  for (const { id, label } of directActions) {
    ensureFamily(taxonomies.get(id)?.weaponClass ?? 'any').actions.push({ id, label });
  }
  return [...families.values()];
}

const LEGACY_VIEWER_SLOT_SCHEMA = {
  sockets: ['hand_R', 'hand_L', 'weapon_float', 'back', 'head_top'],
  equipmentSlots: [
    { id: 'hand_R', label: 'Main Hand', socket: 'hand_R', kind: 'weapon', acceptsGrip: ['1h', '2h'], defaultLayer: 'front' },
    { id: 'hand_L', label: 'Off Hand', socket: 'hand_L', kind: 'weapon', acceptsGrip: ['1h', 'offhand'], reservedByTwoHand: true, defaultLayer: 'back' },
    { id: 'weapon_float', label: 'Float Weapon', socket: 'weapon_float', kind: 'weapon', acceptsGrip: ['float'], defaultLayer: 'back' },
    { id: 'headgear', label: 'Headgear', socket: 'head_top', kind: 'hat', defaultLayer: 'front' },
    { id: 'back', label: 'Back', socket: 'back', kind: 'back', defaultLayer: 'back' },
  ],
  primaryWeaponSlot: 'hand_R',
  supportsSwappableHead: false,
};

export function resolveSlotSchema(bundle) {
  return bundle?.slotSchema ?? LEGACY_VIEWER_SLOT_SCHEMA;
}

const CANONICAL_SOCIAL_IDS = new Set(Object.values(SOCIAL_GROUPS).flatMap((actions) => Object.values(actions)));

function taxonomyForRequirements(actionId, spec) {
  const canonicalId = spec?.canonicalId ?? ownValue(ACTION_ALIASES, actionId) ?? actionId;
  const category = spec?.category ?? (CANONICAL_SOCIAL_IDS.has(canonicalId)
    ? 'social'
    : ownValue(CATEGORY_BY_CANONICAL, canonicalId) ?? (canonicalId.startsWith('attack') || actionId.startsWith('attack') ? 'combat' : 'locomotion'));
  const aliases = spec?.aliases ?? (actionId === canonicalId ? [actionId] : [actionId, canonicalId]);
  return { canonicalId, category, aliases, requirements: spec?.requirements };
}

export function inferActionRequirements(actionId, taxonomy) {
  const resolved = taxonomyForRequirements(actionId, taxonomy);
  if (resolved.requirements !== undefined) return resolved.requirements;
  if (resolved.category !== 'combat') return undefined;
  const ids = new Set([actionId, resolved.canonicalId, ...resolved.aliases]);
  const hasId = (...candidates) => candidates.some((candidate) => ids.has(candidate));
  const matches = (pattern) => [...ids].some((candidate) => pattern.test(candidate));

  if (hasId('attack_unarmed')) {
    return [[{ slot: 'hand_R', state: 'empty' }, { slot: 'hand_L', state: 'empty' }]];
  }
  if (hasId('attack_dual')) {
    return [[{ slot: 'hand_R', state: 'dual' }, { slot: 'hand_L', state: 'dual' }]];
  }
  if (hasId('cast')) {
    return [
      [{ slot: 'weapon_float', state: 'any_equipped' }],
      [{ slot: 'hand_R', state: ['staff', 'lantern'] }],
      [{ slot: 'hand_L', state: 'lantern' }],
    ];
  }
  if (hasId('lantern_swing', 'attack_lantern_swing', 'attack_vera_lantern')) {
    return [[{ slot: 'hand_R', state: 'lantern' }], [{ slot: 'hand_L', state: 'lantern' }]];
  }
  if (matches(/^attack_sword(?:_|$)/)) return [[{ slot: 'hand_R', state: 'sword' }]];
  if (matches(/^attack_heavy/)) return [[{ slot: 'hand_R', state: 'heavy' }]];
  if (matches(/^attack_bow(?:_|$)/)) return [[{ slot: 'hand_R', state: 'bow' }]];
  if (hasId('attack_polearm')) return [[{ slot: 'hand_R', state: 'polearm' }]];
  if (hasId('attack_staff')) return [[{ slot: 'hand_R', state: 'staff' }]];
  if (hasId('attack_rapier_thrust', 'rapier_thrust', 'attack_vera_rapier')) return [[{ slot: 'hand_R', state: 'rapier' }]];
  if (hasId('attack_scythe_cleave', 'scythe_cleave', 'attack_vera_scythe')) return [[{ slot: 'hand_R', state: 'scythe' }]];
  if (hasId('attack_whip_arc', 'whip_arc', 'attack_vera_whip')) return [[{ slot: 'hand_R', state: 'whip' }]];
  if (hasId('attack')) return [[{ slot: 'hand_R', state: 'any_equipped' }]];
  return undefined;
}

function findBundleGear(bundle, itemId) {
  if (Object.hasOwn(bundle?.weapons ?? {}, itemId)) return bundle.weapons[itemId];
  if (Object.hasOwn(bundle?.hats ?? {}, itemId)) return bundle.hats[itemId];
  return undefined;
}

function viewerGearClass(gear) {
  if (gear.weaponClass !== undefined) return gear.weaponClass;
  const tokens = gear.id.toLowerCase().split(/[^a-z0-9]+/);
  for (let index = tokens.length - 1; index >= 0; index -= 1) {
    if (WEAPON_CLASSES.has(tokens[index])) return tokens[index];
  }
  return 'any';
}

function requirementClauseSatisfied(bundle, loadout, clause) {
  const itemId = loadout[clause.slot] ?? null;
  if (clause.state === 'empty') return itemId === null;
  if (itemId === null) return false;
  if (clause.state === 'any_equipped') return true;
  const classes = typeof clause.state === 'string' ? [clause.state] : clause.state;
  if (classes.includes('any')) return true;
  const gear = findBundleGear(bundle, itemId);
  const weaponClass = gear === undefined ? 'any' : viewerGearClass(gear);
  return classes.includes(weaponClass);
}

function describeRequirementFailure(bundle, loadout, clause) {
  const expected = typeof clause.state === 'string' ? clause.state : clause.state.join('|');
  const itemId = loadout[clause.slot] ?? null;
  if (itemId === null) return `${clause.slot} must be ${expected} (current: empty)`;
  if (clause.state === 'empty') return `${clause.slot} must be empty (current: ${itemId})`;
  const gear = findBundleGear(bundle, itemId);
  const weaponClass = gear === undefined ? 'any' : viewerGearClass(gear);
  return `${clause.slot} must be ${expected} (current: ${itemId} (${weaponClass}))`;
}

function evaluateSlotRequirement(bundle, loadout, requirement) {
  const clauseFailures = [];
  for (const clause of requirement) {
    const failures = clause
      .filter((condition) => !requirementClauseSatisfied(bundle, loadout, condition))
      .map((condition) => describeRequirementFailure(bundle, loadout, condition));
    if (failures.length === 0) {
      const matchedBySlots = [];
      for (const condition of clause) {
        if (!matchedBySlots.includes(condition.slot)) matchedBySlots.push(condition.slot);
      }
      return { matchedBySlots };
    }
    clauseFailures.push(failures.join(' and '));
  }
  return { missingReason: clauseFailures.length === 0 ? 'no requirement clause is declared' : clauseFailures.join(' or ') };
}

export function evaluateActionAvailability(bundle, loadout) {
  const unlocked = [];
  const locked = [];
  for (const [id, action] of Object.entries(bundle.actions)) {
    const requirements = inferActionRequirements(id, action?.taxonomy);
    if (requirements === undefined) {
      unlocked.push({ id, matchedBySlots: [] });
      continue;
    }
    const evaluation = evaluateSlotRequirement(bundle, loadout, requirements);
    if ('matchedBySlots' in evaluation) unlocked.push({ id, matchedBySlots: evaluation.matchedBySlots });
    else locked.push({ id, missingReason: evaluation.missingReason });
  }
  return { unlocked, locked };
}

export function isDualGear(gear) {
  return Boolean(gear && (gear.weaponClass === 'dual' || gear.class === 'dual' || gear.grip === 'dual'));
}

export function outfitComposition(outfitInfo) {
  return outfitInfo?.composition === 'complete' ? 'complete' : 'layered';
}

function hasHairLayerSet(hairLayers) {
  return Boolean(hairLayers && typeof hairLayers === 'object' && Array.isArray(hairLayers.frames) && hairLayers.frames.length > 0);
}

export function bundleHasHairLayers(bundle) {
  for (const action of Object.values(bundle?.actions ?? {})) {
    if (!action) continue;
    if (action.directions && typeof action.directions === 'object') {
      for (const view of Object.values(action.directions)) {
        if (hasHairLayerSet(view?.hairLayers)) return true;
      }
    } else if (hasHairLayerSet(action.hairLayers)) {
      return true;
    }
  }
  return false;
}

export function assignEquipmentSlot(bundle, loadout, slotId, itemId) {
  const schema = resolveSlotSchema(bundle);
  const slotIds = new Set(schema.equipmentSlots.map((spec) => spec.id));
  if (!slotIds.has(slotId)) {
    throw new Error(`unsupported equipment slot "${slotId}" for profile "${bundle.profile}"`);
  }
  const slots = {};
  for (const spec of schema.equipmentSlots) slots[spec.id] = null;
  for (const [key, value] of Object.entries(loadout ?? {})) {
    if (value !== undefined) slots[key] = value;
  }
  const nextItemId = itemId ?? null;
  if (nextItemId !== null) {
    const gear = findBundleGear(bundle, nextItemId);
    if (gear && Array.isArray(gear.compatibleSlots) && !gear.compatibleSlots.includes(slotId)) {
      throw new Error(`item "${nextItemId}" is not compatible with slot "${slotId}"`);
    }
    if (!isDualGear(gear)) {
      for (const [otherSlotId, otherItemId] of Object.entries(slots)) {
        if (otherSlotId !== slotId && otherItemId === nextItemId) {
          throw new Error(`non-dual item "${nextItemId}" cannot be equipped in multiple slots simultaneously (${otherSlotId} and ${slotId})`);
        }
      }
    }
  }
  slots[slotId] = nextItemId;
  if (slotId === 'hand_R' && nextItemId !== null && findBundleGear(bundle, nextItemId)?.grip === '2h') {
    for (const spec of schema.equipmentSlots) {
      if (spec.reservedByTwoHand === true && spec.id !== slotId) slots[spec.id] = null;
    }
  }
  if (slotId === 'hand_L' && nextItemId !== null && slotIds.has('hand_R')) {
    const mainId = slots.hand_R ?? null;
    const mainTwoHanded = mainId !== null && findBundleGear(bundle, mainId)?.grip === '2h';
    if (findBundleGear(bundle, nextItemId)?.grip === '2h' || mainTwoHanded) slots.hand_R = null;
  }
  return slots;
}

export function resolveOutfitDefaults(outfitInfo) {
  const coverage = outfitInfo?.coverage ?? 'body';
  return {
    coverage,
    headOcclude: outfitInfo?.headOcclude ?? (coverage === 'full_head' ? 'full' : 'none'),
    suppressesHeadgear: outfitInfo?.suppressesHeadgear ?? (coverage === 'full_head'),
  };
}

function readParamValue(params, key) {
  if (!params) return null;
  return typeof params.get === 'function' ? params.get(key) : (params[key] ?? null);
}

export function resolveLoadoutUrlParams(bundle, params) {
  const schema = resolveSlotSchema(bundle);
  const slotIds = new Set(schema.equipmentSlots.map((spec) => spec.id));
  const loadout = {};
  for (const spec of schema.equipmentSlots) loadout[spec.id] = null;
  let legacyCarryItemId = null;
  const put = (slotId, itemId) => {
    if (!slotIds.has(slotId) || !itemId) return false;
    const gear = findBundleGear(bundle, itemId);
    if (!gear) return false;
    const poolKind = Object.hasOwn(bundle.hats ?? {}, itemId) ? 'hat' : 'weapon';
    if (!gearCompatibleWithSlot(gear, slotId, poolKind)) return false;
    if (!isDualGear(gear)) {
      for (const [otherSlotId, otherItemId] of Object.entries(loadout)) {
        if (otherSlotId !== slotId && otherItemId === itemId) return false;
      }
    }
    loadout[slotId] = itemId;
    return true;
  };

  // Explicit mainHand always assigns hand_R without legacy float carry; legacy weapon= opts into legacy carry.
  const mainHand = readParamValue(params, 'mainHand');
  const legacyWeapon = readParamValue(params, 'weapon');
  const primarySlot = schema.primaryWeaponSlot && slotIds.has(schema.primaryWeaponSlot) ? schema.primaryWeaponSlot : null;
  if (mainHand) {
    put('hand_R', mainHand);
  } else if (legacyWeapon && findBundleGear(bundle, legacyWeapon)) {
    if (primarySlot && put(primarySlot, legacyWeapon) && primarySlot === 'hand_R') {
      legacyCarryItemId = legacyWeapon;
    }
  }
  put('hand_L', readParamValue(params, 'offHand'));
  put('weapon_float', readParamValue(params, 'floatWeapon'));
  put('back', readParamValue(params, 'backItem'));
  put('headgear', readParamValue(params, 'hat'));
  return { loadout, legacyCarryItemId };
}

export function writeLoadoutUrlParams(search, { loadout = {}, legacyCarryItemId = null } = {}) {
  if (legacyCarryItemId) search.set('weapon', legacyCarryItemId);
  else if (loadout.hand_R) search.set('mainHand', loadout.hand_R);
  if (loadout.hand_L) search.set('offHand', loadout.hand_L);
  if (loadout.weapon_float) search.set('floatWeapon', loadout.weapon_float);
  if (loadout.back) search.set('backItem', loadout.back);
  return search;
}

export function gearCompatibleWithSlot(gear, slotId, poolKind) {
  if (!gear || typeof gear !== 'object') return false;
  if (Array.isArray(gear.compatibleSlots)) return gear.compatibleSlots.includes(slotId);
  if (slotId === 'back') return gear.socket === 'back' || gear.mount === 'back';
  if (slotId === 'headgear') {
    return gear.kind === 'hat'
      || gear.socket === 'head_top'
      || (poolKind === 'hat' && gear.kind === undefined && gear.socket === undefined);
  }
  return gear.kind !== 'hat';
}

export function supportsHairCalibration(bundle) {
  if (bundle?.actions && Object.keys(bundle.actions).length > 0 && !bundleHasHairLayers(bundle)) {
    return false;
  }
  const sockets = resolveSlotSchema(bundle).sockets;
  return sockets.includes('hand_R') || sockets.includes('hand_L');
}

export function supportsCarryMode(bundle) {
  return resolveSlotSchema(bundle).equipmentSlots.some((spec) => spec.id === 'hand_R');
}

function slotGearPool(bundle, spec) {
  const source = spec.kind === 'hat' ? bundle.hats : bundle.weapons;
  return Object.values(source ?? {}).filter((gear) => gear && gearCompatibleWithSlot(gear, spec.id, spec.kind));
}

export function wardrobeSlotModels(bundle, loadout = {}) {
  const schema = resolveSlotSchema(bundle);
  return schema.equipmentSlots.map((spec) => {
    const items = slotGearPool(bundle, spec).map((gear) => ({ id: gear.id, label: gear.label ?? gear.id, gear }));
    const isHeadgear = spec.id === 'headgear' || spec.kind === 'hat';
    const emptyLabel = isHeadgear ? 'Bare head' : (spec.id === 'hand_R' || spec.id === 'hand_L' ? 'Bare hand' : 'None');
    let visible = items.length > 0;
    if (isHeadgear) visible = items.length > 0 && spec.id === 'headgear';
    const locked = spec.id === 'hand_L' && loadout.hand_R != null
      && (bundle.weapons?.[loadout.hand_R] ?? bundle.hats?.[loadout.hand_R])?.grip === '2h';
    return {
      slotId: spec.id,
      kind: spec.kind,
      socket: spec.socket,
      label: WARDROBE_SLOT_LABELS[spec.id] ?? titleCase(spec.id),
      emptyLabel,
      visible,
      locked,
      lockReason: locked ? 'Locked by two-handed weapon in Main Hand (R)' : '',
      items,
    };
  });
}

export function slotEditorSlotChoices(bundle) {
  const schema = resolveSlotSchema(bundle);
  const choices = schema.equipmentSlots.map((spec) => ({
    id: spec.id,
    label: SLOT_EDITOR_LABELS[spec.id] ?? titleCase(spec.id),
    socket: spec.socket,
  }));
  if (supportsHairCalibration(bundle)) choices.push({ id: 'hair_top', label: 'Hair top', socket: 'head_top' });
  return choices;
}

export function visibleSlotEditorChoices(bundle) {
  const visibleSlots = new Set(wardrobeSlotModels(bundle, {}).filter((model) => model.visible).map((model) => model.slotId));
  return slotEditorSlotChoices(bundle).filter((choice) => (
    choice.id === 'hair_top' ? supportsHairCalibration(bundle) : visibleSlots.has(choice.id)
  ));
}

export function formatLoadoutSummaryLabels(bundle, loadout = {}) {
  const schema = resolveSlotSchema(bundle);
  const hasHandR = schema.equipmentSlots.some((spec) => spec.id === 'hand_R')
    && slotGearPool(bundle, { id: 'hand_R', kind: 'weapon' }).length > 0;
  const hasHeadgear = schema.equipmentSlots.some((spec) => spec.id === 'headgear')
    && slotGearPool(bundle, { id: 'headgear', kind: 'hat' }).length > 0;
  const handWeaponId = loadout?.hand_R ?? null;
  const primary = schema.primaryWeaponSlot && schema.equipmentSlots.some((spec) => spec.id === schema.primaryWeaponSlot)
    ? schema.primaryWeaponSlot
    : null;
  const fallbackWeaponId = (primary ? loadout?.[primary] : null) ?? loadout?.weapon_float ?? null;
  const weaponId = handWeaponId ?? fallbackWeaponId;
  const weaponLabel = weaponId
    ? (bundle.weapons?.[weaponId]?.label ?? weaponId)
    : (hasHandR ? 'Bare hand' : null);
  const hatId = loadout?.headgear ?? null;
  const hatLabel = hatId
    ? (bundle.hats?.[hatId]?.label ?? hatId)
    : (hasHeadgear ? 'Bare head' : null);
  return { weaponLabel, hatLabel, hasHandR, hasHeadgear };
}

export function combatSlotBadge(actionId, matchedBySlots = []) {
  if (actionId === 'attack_unarmed') return 'Unarmed';
  const parts = [];
  for (const slotId of matchedBySlots) {
    const tag = SLOT_BADGE_SHORT[slotId] ?? slotId;
    if (tag && !parts.includes(tag)) parts.push(tag);
  }
  return parts.length ? parts.join('+') : 'All';
}

export function combatLoadoutModel(bundle, loadout = {}) {
  const schema = resolveSlotSchema(bundle);
  const equipmentIds = new Set(schema.equipmentSlots.map((spec) => spec.id));
  const fieldDefs = [
    { slotId: 'hand_R', label: 'Hand R', emptyLabel: 'Bare hand' },
    { slotId: 'hand_L', label: 'Hand L', emptyLabel: 'Bare hand' },
    { slotId: 'weapon_float', label: 'Float', emptyLabel: 'None' },
  ];
  const fields = fieldDefs
    .filter((field) => equipmentIds.has(field.slotId) && slotGearPool(bundle, { id: field.slotId, kind: 'weapon' }).length > 0)
    .map((field) => ({
      ...field,
      value: loadout?.[field.slotId] ?? null,
      options: [
        { value: '', label: field.emptyLabel },
        ...slotGearPool(bundle, { id: field.slotId, kind: 'weapon' }).map((gear) => ({ value: gear.id, label: gear.label ?? gear.id })),
      ],
    }));

  const populatedFieldIds = new Set(fields.map((field) => field.slotId));
  const hasWeaponGatedCombat = Object.entries(bundle.actions ?? {}).some(([id, action]) => {
    if (inferViewerActionTaxonomy(id, action).category !== 'combat') return false;
    const reqs = inferActionRequirements(id, action?.taxonomy);
    return Array.isArray(reqs) && reqs.length > 0
      && reqs.some((clause) => clause.some((cond) => cond.state !== 'empty' && populatedFieldIds.has(cond.slot)));
  });

  const availability = evaluateActionAvailability(bundle, loadout ?? {});
  const matchedById = new Map(availability.unlocked.map((entry) => [entry.id, entry.matchedBySlots]));
  const lockedReasonById = new Map(availability.locked.map((entry) => [entry.id, entry.missingReason]));
  const unlockedActions = [];
  const lockedActions = [];
  for (const [id, action] of Object.entries(bundle.actions ?? {})) {
    const taxonomy = inferViewerActionTaxonomy(id, action);
    if (taxonomy.category !== 'combat') continue;
    if (matchedById.has(id)) {
      unlockedActions.push({
        id,
        label: actionLabel(id, action),
        badge: combatSlotBadge(id, matchedById.get(id)),
        matchedBySlots: [...(matchedById.get(id) ?? [])],
        weaponClass: taxonomy.weaponClass,
      });
    } else {
      lockedActions.push({
        id,
        label: actionLabel(id, action),
        missingReason: lockedReasonById.get(id) ?? 'no matching equipment',
        weaponClass: taxonomy.weaponClass,
      });
    }
  }
  return { fields, unlockedActions, lockedActions, lockedCount: lockedActions.length, hasWeaponGatedCombat };
}

function fallbackUnlockedActionId(bundle, model, availability) {
  if (model.unlockedActions.length) return model.unlockedActions[0].id;
  const unlockedIds = new Set(availability.unlocked.map((entry) => entry.id));
  if (unlockedIds.has('attack_unarmed')) return 'attack_unarmed';
  if (unlockedIds.has('idle')) return 'idle';
  return null;
}

export function firstUnlockedCombatActionId(bundle, loadout = {}) {
  const model = combatLoadoutModel(bundle, loadout);
  return model.unlockedActions[0]?.id ?? fallbackUnlockedActionId(bundle, model, evaluateActionAvailability(bundle, loadout));
}

export function nextActionForLoadout(bundle, currentActionId, loadout = {}) {
  const action = bundle.actions?.[currentActionId];
  if (!action) return currentActionId;
  if (inferViewerActionTaxonomy(currentActionId, action).category !== 'combat') return currentActionId;
  const model = combatLoadoutModel(bundle, loadout);
  if (model.unlockedActions.some((entry) => entry.id === currentActionId)) return currentActionId;
  const availability = evaluateActionAvailability(bundle, loadout);
  return fallbackUnlockedActionId(bundle, model, availability) ?? currentActionId;
}

export function resolveStudioHairVisibility(outfitInfo, hatMode, manual = {}) {
  const { headOcclude, suppressesHeadgear } = resolveOutfitDefaults(outfitInfo);
  const effectiveHatMode = suppressesHeadgear ? null : (hatMode ?? null);
  return {
    headOcclude,
    suppressesHeadgear,
    hatMode: effectiveHatMode,
    showBangs: manual.bangs !== false && headOcclude !== 'full',
    showBack: manual.back !== false && effectiveHatMode !== 'helmet' && headOcclude !== 'full',
    showTop: manual.top !== false && (effectiveHatMode === null || effectiveHatMode === 'accessory') && headOcclude !== 'full' && headOcclude !== 'top',
  };
}

function mergeSlotOverrideEntry(base, over) {
  if (!base) return over;
  if (!over) return base;
  const mergeAll = (left, right) => (left || right ? {
    ...left,
    ...right,
    ...(left?.offset || right?.offset ? { offset: { ...left?.offset, ...right?.offset } } : {}),
    ...(left?.anchor || right?.anchor ? { anchor: { ...left?.anchor, ...right?.anchor } } : {}),
  } : undefined);
  const frames = {};
  const actionIds = [...new Set([...Object.keys(base.frames ?? {}), ...Object.keys(over.frames ?? {})])];
  for (const actionId of actionIds) {
    const basePerFrame = base.frames?.[actionId] ?? {};
    const overPerFrame = over.frames?.[actionId] ?? {};
    const mergedPerFrame = {};
    for (const frameKey of new Set([...Object.keys(basePerFrame), ...Object.keys(overPerFrame)])) {
      mergedPerFrame[frameKey] = { ...basePerFrame[frameKey], ...overPerFrame[frameKey] };
    }
    frames[actionId] = mergedPerFrame;
  }
  const merged = { all: mergeAll(base.all, over.all) };
  if (Object.keys(frames).length) merged.frames = frames;
  return merged;
}

export function resolveSlotOverrideEntry(slotId, overrides) {
  const entry = overrides?.slots?.[slotId];
  if (slotId === 'hand_R') return mergeSlotOverrideEntry(overrides?.slots?.weapon, entry);
  return entry;
}

export function slotDisplayOverrideValues({ target, slotId, scope, overrides, itemEntry, actionId, frameIndex, baseAnchor, baseLayer }) {
  const slotBase = resolveSlotOverrideEntry(slotId, overrides);
  const entry = target === 'item' ? itemEntry : slotBase;
  const all = entry?.all ?? {};
  const frame = entry?.frames?.[actionId]?.[String(frameIndex)] ?? {};
  const itemAll = target === 'item' ? (itemEntry?.all ?? {}) : {};
  const slotAll = slotBase?.all ?? {};
  const slotFrame = slotBase?.frames?.[actionId]?.[String(frameIndex)] ?? {};
  if (scope === 'all') {
    return {
      'offset.x': all.offset?.x ?? 0,
      'offset.y': all.offset?.y ?? 0,
      'anchor.x': all.anchor?.x ?? (target === 'item' ? slotAll.anchor?.x : undefined) ?? baseAnchor.x,
      'anchor.y': all.anchor?.y ?? (target === 'item' ? slotAll.anchor?.y : undefined) ?? baseAnchor.y,
      rotationDeg: all.rotationDeg ?? 0,
      scale: all.scale ?? 1,
      layer: all.layer ?? (target === 'item' ? slotAll.layer : undefined) ?? baseLayer,
    };
  }
  return {
    dx: frame.dx ?? 0,
    dy: frame.dy ?? 0,
    angleDeg: frame.angleDeg ?? 0,
    layer: frame.layer ?? slotFrame.layer ?? itemAll.layer ?? slotAll.layer ?? baseLayer,
  };
}

export function resolveGearTransform(gear, slotId, socket, actionId, frameIndex, overrides) {
  const slotEntry = resolveSlotOverrideEntry(slotId, overrides);
  const slotAll = slotEntry?.all;
  const slotFrame = slotEntry?.frames?.[actionId]?.[String(frameIndex)];
  const item = overrides?.items?.[gear.id ?? ''];
  const itemAll = item?.all;
  const itemFrame = item?.frames?.[actionId]?.[String(frameIndex)];
  const offsetX = (gear.offset?.x ?? 0) + (itemAll?.offset?.x ?? 0) + (slotAll?.offset?.x ?? 0) + (slotFrame?.dx ?? 0) + (itemFrame?.dx ?? 0);
  const offsetY = (gear.offset?.y ?? 0) + (itemAll?.offset?.y ?? 0) + (slotAll?.offset?.y ?? 0) + (slotFrame?.dy ?? 0) + (itemFrame?.dy ?? 0);
  const anchor = {
    x: itemAll?.anchor?.x ?? slotAll?.anchor?.x ?? gear.anchor?.x ?? 0,
    y: itemAll?.anchor?.y ?? slotAll?.anchor?.y ?? gear.anchor?.y ?? 0,
  };
  const rotatesWithForearm = slotId !== 'weapon_float' && gear.rotateWithSocket;
  const baseRotation = rotatesWithForearm ? socket.angleDeg - (gear.defaultAxisDeg ?? 0) : 0;
  const rotationDeg = baseRotation + (itemAll?.rotationDeg ?? 0) + (slotAll?.rotationDeg ?? 0) + (slotFrame?.angleDeg ?? 0) + (itemFrame?.angleDeg ?? 0);
  const layer = itemFrame?.layer ?? slotFrame?.layer ?? itemAll?.layer ?? slotAll?.layer ?? socket.layer;
  const scale = (gear.scale ?? 1) * (itemAll?.scale ?? 1) * (slotAll?.scale ?? 1);
  const gearMode = gear.hairMode
    ?? (gear.hidesHairTop === true ? 'hat' : gear.hidesHairTop === false ? 'accessory' : undefined);
  const legacyItemMode = itemAll?.hidesHairTop === undefined ? undefined : (itemAll.hidesHairTop ? 'hat' : 'accessory');
  const hairMode = itemAll?.hairMode ?? legacyItemMode ?? gearMode ?? 'accessory';
  const dx = (slotFrame?.dx ?? 0) + (itemFrame?.dx ?? 0);
  const dy = (slotFrame?.dy ?? 0) + (itemFrame?.dy ?? 0);
  return { offsetX, offsetY, anchor, dx, dy, rotationDeg, layer, scale, hairMode };
}

export function resolveLoadoutAttachments(bundle, snapshot, frameIndex, sockets) {
  const schema = resolveSlotSchema(bundle);
  const specById = new Map(schema.equipmentSlots.map((spec) => [spec.id, spec]));
  const orderedIds = [
    ...RENDER_SLOT_ORDER.filter((id) => specById.has(id)),
    ...schema.equipmentSlots.map((spec) => spec.id).filter((id) => !RENDER_SLOT_ORDER.includes(id)),
  ];
  const loadout = snapshot.loadout ?? {};
  const overrides = snapshot.overrides;
  const action = bundle.actions?.[snapshot.action];
  const outfitInfo = snapshot.outfit && snapshot.outfit !== 'none' ? bundle.outfits?.[snapshot.outfit] : undefined;
  const defaults = resolveOutfitDefaults(outfitInfo);
  const attachments = [];
  let hatMode = null;

  for (const slotId of orderedIds) {
    const spec = specById.get(slotId);
    const itemId = loadout[slotId] ?? null;
    if (itemId === null || itemId === undefined) continue;
    const gear = bundle.weapons?.[itemId] ?? bundle.hats?.[itemId];
    if (!gear) continue;
    let socketId = spec.socket;
    let overrideSlotId = slotId;
    if (
      slotId === 'hand_R' && snapshot.legacyCarryItemId != null
      && itemId === snapshot.legacyCarryItemId
      && schema.primaryWeaponSlot === 'hand_R'
      && !(loadout.weapon_float)
    ) {
      const overrideCarry = overrides?.items?.[gear.id]?.all?.carryMode;
      const carry = CARRY_MODES.includes(overrideCarry)
        ? overrideCarry
        : (action?.weaponSocket === 'hand_R' ? 'hand' : 'float');
      socketId = carry === 'hand' ? 'hand_R' : carry === 'back' ? 'back' : 'weapon_float';
      overrideSlotId = carry === 'hand' ? 'weapon' : 'weapon_float';
    }
    const socket = sockets?.[socketId];
    if (!socket) continue;
    const resolved = resolveGearTransform(gear, overrideSlotId, socket, snapshot.action, frameIndex, overrides);
    if (spec.kind === 'hat') {
      if (defaults.suppressesHeadgear) continue;
      hatMode = resolved.hairMode;
      attachments.push({ gear, socket, socketId, slotId, overrideSlotId, resolved, z: socket.z ?? 0 });
    } else {
      attachments.push({ gear, socket, socketId, slotId, overrideSlotId, resolved, z: socket.z ?? 0 });
    }
  }
  attachments.sort((a, b) => a.z - b.z);
  const hair = resolveStudioHairVisibility(outfitInfo, hatMode, {
    bangs: snapshot.hairBangs !== false,
    back: snapshot.hairBack !== false,
    top: snapshot.hairTop !== false,
  });
  return { attachments, hair, headOcclude: hair.headOcclude, suppressesHeadgear: hair.suppressesHeadgear };
}

const SLOT_IDS = ['weapon', 'weapon_float', 'headgear', 'hair_top', 'hand_R', 'hand_L', 'back'];
const SLOT_SOCKET = { weapon: 'hand_R', hand_R: 'hand_R', hand_L: 'hand_L', weapon_float: 'weapon_float', back: 'back', headgear: 'head_top', hair_top: 'head_top' };
const RENDER_SLOT_ORDER = ['hand_R', 'hand_L', 'weapon_float', 'back', 'headgear', 'neck', 'mouth'];
const WARDROBE_SLOT_LABELS = {
  hand_R: 'Main Hand (R)',
  hand_L: 'Off Hand (L)',
  weapon_float: 'Float Weapon',
  back: 'Back',
  headgear: 'Headgear',
};
const SLOT_EDITOR_LABELS = {
  hand_R: 'Main Hand',
  hand_L: 'Off Hand',
  weapon_float: 'Weapon Float',
  back: 'Back',
  headgear: 'Headgear',
  hair_top: 'Hair top',
};
const SLOT_BADGE_SHORT = { hand_R: 'R', hand_L: 'L', weapon_float: 'Float', back: 'Back', headgear: 'Head' };
const SLOT_SCHEMA = 'pxs-slot-overrides/1';
const HAIR_MODES = ['helmet', 'hat', 'accessory'];
const CARRY_MODES = ['float', 'back', 'hand'];
const HAIR_MODE_COPY = {
  helmet: { label: 'Helmet (bangs)', hides: 'back + top' },
  hat: { label: 'Hat (bangs+back)', hides: 'top' },
  accessory: { label: 'Accessory (all)', hides: 'none' },
};
const AXIS_LIMIT = 32;

const byId = (id) => document.getElementById(id);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_DECODE = new Int16Array(128).fill(-1);
for (let i = 0; i < B64_ALPHABET.length; i++) B64_DECODE[B64_ALPHABET.charCodeAt(i)] = i;

function decodeBase64(input) {
  if (typeof input !== 'string') {
    throw new Error(`invalid base64: expected string, got ${typeof input}`);
  }
  const len = input.length;
  if (len % 4 !== 0) {
    throw new Error(`invalid base64: length ${len} is not a multiple of 4`);
  }
  let padding = 0;
  if (len > 0 && input.charCodeAt(len - 1) === 61) {
    padding = 1;
    if (len > 1 && input.charCodeAt(len - 2) === 61) padding = 2;
  } else if (len > 1 && input.charCodeAt(len - 2) === 61) {
    throw new Error(`invalid base64: misplaced padding at index ${len - 2} (length ${len})`);
  }
  const out = new Uint8Array((len / 4) * 3 - padding);
  let o = 0;
  for (let i = 0; i < len; i += 4) {
    const c = [0, 0, 0, 0];
    for (let j = 0; j < 4; j++) {
      const idx = i + j;
      const ch = input.charCodeAt(idx);
      if (ch === 61) {
        if (idx < len - padding) {
          throw new Error(`invalid base64: misplaced padding at index ${idx} (length ${len})`);
        }
        c[j] = 0;
        continue;
      }
      const value = ch < 128 ? B64_DECODE[ch] : -1;
      if (value < 0) {
        throw new Error(`invalid base64 character "${input[idx]}" at index ${idx} (length ${len})`);
      }
      c[j] = value;
    }
    const b0 = (c[0] << 2) | (c[1] >> 4);
    const b1 = ((c[1] & 0x0f) << 4) | (c[2] >> 2);
    const b2 = ((c[2] & 0x03) << 6) | c[3];
    if (o < out.length) out[o++] = b0;
    if (o < out.length) out[o++] = b1;
    if (o < out.length) out[o++] = b2;
  }
  return out;
}

export function decodeViewerIndices(sprite, expectedLength) {
  if (!Number.isInteger(expectedLength) || expectedLength < 0) {
    throw new Error(`invalid expected length ${String(expectedLength)} (expected a non-negative integer)`);
  }
  const codec = sprite.codec ?? 'raw-b64/1';
  if (codec !== 'raw-b64/1' && codec !== 'rle-b64/1') {
    throw new Error(`unsupported rig indices codec "${String(codec)}" (expected raw-b64/1 or rle-b64/1)`);
  }
  const raw = decodeBase64(sprite.indices);
  if (codec === 'raw-b64/1') {
    if (raw.length !== expectedLength) {
      throw new Error(`raw-b64/1 decoded length ${raw.length} does not match expected length ${expectedLength}`);
    }
    return raw;
  }
  if (raw.length % 2 !== 0) {
    throw new Error(`rle-b64/1 truncated run/value pair: decoded length ${raw.length} is odd (expected even, expected length ${expectedLength})`);
  }
  let total = 0;
  for (let i = 0; i < raw.length; i += 2) {
    const run = raw[i];
    if (run === 0) {
      throw new Error(`rle-b64/1 invalid run length 0 at byte offset ${i} (decoded length ${raw.length}, expected length ${expectedLength})`);
    }
    total += run;
  }
  if (total !== expectedLength) {
    throw new Error(`rle-b64/1 decoded length ${total} does not match expected length ${expectedLength}`);
  }
  const out = new Uint8Array(expectedLength);
  let o = 0;
  for (let i = 0; i < raw.length; i += 2) {
    const run = raw[i];
    const value = raw[i + 1];
    out.fill(value, o, o + run);
    o += run;
  }
  return out;
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function emptyOverrides() {
  return { schemaVersion: SLOT_SCHEMA, slots: {} };
}

function compactOverride(entry, allowHairFields = false) {
  if (!entry || typeof entry !== 'object') return null;
  const clean = {};
  if (entry.all && typeof entry.all === 'object') {
    const all = {};
    if (entry.all.offset) {
      const o = {};
      if (entry.all.offset.x) o.x = entry.all.offset.x;
      if (entry.all.offset.y) o.y = entry.all.offset.y;
      if (Object.keys(o).length) all.offset = o;
    }
    if (entry.all.anchor && typeof entry.all.anchor === 'object') all.anchor = { ...entry.all.anchor };
    if (entry.all.rotationDeg) all.rotationDeg = entry.all.rotationDeg;
    if (entry.all.layer) all.layer = entry.all.layer;
    if (entry.all.scale !== undefined && entry.all.scale !== 1) all.scale = entry.all.scale;
    if (allowHairFields && HAIR_MODES.includes(entry.all.hairMode)) all.hairMode = entry.all.hairMode;
    if (allowHairFields && typeof entry.all.hidesHairTop === 'boolean') all.hidesHairTop = entry.all.hidesHairTop;
    if (allowHairFields && CARRY_MODES.includes(entry.all.carryMode)) all.carryMode = entry.all.carryMode;
    if (Object.keys(all).length) clean.all = all;
  }
  if (entry.frames && typeof entry.frames === 'object') {
    const frames = {};
    for (const [actionId, perFrame] of Object.entries(entry.frames)) {
      if (!perFrame || typeof perFrame !== 'object') continue;
      const cleanFrames = {};
      for (const [frameKey, frame] of Object.entries(perFrame)) {
        if (!frame || typeof frame !== 'object') continue;
        const f = {};
        if (frame.dx) f.dx = frame.dx;
        if (frame.dy) f.dy = frame.dy;
        if (frame.angleDeg) f.angleDeg = frame.angleDeg;
        if (frame.layer) f.layer = frame.layer;
        if (Object.keys(f).length) cleanFrames[frameKey] = f;
      }
      if (Object.keys(cleanFrames).length) frames[actionId] = cleanFrames;
    }
    if (Object.keys(frames).length) clean.frames = frames;
  }
  return Object.keys(clean).length ? clean : null;
}

export function compactOverrides(source) {
  const out = { schemaVersion: SLOT_SCHEMA, slots: {} };
  const slots = source?.slots;
  if (slots && typeof slots === 'object') {
    for (const slotId of SLOT_IDS) {
      const clean = compactOverride(slots[slotId], false);
      if (clean) out.slots[slotId] = clean;
    }
  }
  const items = source?.items;
  if (items && typeof items === 'object') {
    const cleanItems = {};
    for (const [itemId, entry] of Object.entries(items)) {
      if (FORBIDDEN_KEYS.has(itemId) || !/^[a-zA-Z0-9_-]{1,32}$/.test(itemId)) continue;
      const clean = compactOverride(entry, true);
      if (clean) cleanItems[itemId] = clean;
    }
    if (Object.keys(cleanItems).length) out.items = cleanItems;
  }
  const vfx = source?.vfx;
  if (vfx && typeof vfx === 'object' && !Array.isArray(vfx)) {
    const cleanVfx = {};
    for (const [actionId, refs] of Object.entries(vfx)) {
      if (FORBIDDEN_KEYS.has(actionId) || !VFX_ACTION_ID_RE.test(actionId) || !Array.isArray(refs)) continue;
      cleanVfx[actionId] = refs.map((ref) => normalizeVfxRef(ref)).filter(Boolean);
    }
    if (Object.keys(cleanVfx).length) out.vfx = cleanVfx;
  }
  return out;
}

export function isEditableTarget(target) {
  if (!target || typeof target !== 'object') return false;
  if (target.isContentEditable === true) return true;
  const tag = typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return true;
  if (typeof HTMLInputElement !== 'undefined' && target instanceof HTMLInputElement) return true;
  if (typeof HTMLSelectElement !== 'undefined' && target instanceof HTMLSelectElement) return true;
  if (typeof HTMLTextAreaElement !== 'undefined' && target instanceof HTMLTextAreaElement) return true;
  return false;
}

export function slotArrowNudge(event, { tab, scope = 'all' } = {}) {
  if (tab !== 'slots' || !event || typeof event.key !== 'string' || !event.key.startsWith('Arrow')) return null;
  if (isEditableTarget(event.target)) return null;
  const step = event.shiftKey ? 5 : 1;
  const xKey = scope === 'all' ? 'offset.x' : 'dx';
  const yKey = scope === 'all' ? 'offset.y' : 'dy';
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    return { key: xKey, delta: event.key === 'ArrowRight' ? step : -step };
  }
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    return { key: yKey, delta: event.key === 'ArrowDown' ? step : -step };
  }
  return null;
}

export function nextTabForKeyboard(tabIds, currentTab, key) {
  const tabs = Array.isArray(tabIds) ? tabIds : [];
  if (tabs.length === 0) return null;
  const index = tabs.indexOf(currentTab);
  const current = index < 0 ? 0 : index;
  if (key === 'ArrowRight') return tabs[(current + 1) % tabs.length];
  if (key === 'ArrowLeft') return tabs[(current - 1 + tabs.length) % tabs.length];
  if (key === 'Home') return tabs[0];
  if (key === 'End') return tabs[tabs.length - 1];
  return null;
}

export function handleTabKeydown(event, tabIds, currentTab) {
  const nextTab = nextTabForKeyboard(tabIds, currentTab, event?.key);
  if (!nextTab) return null;
  event.preventDefault?.();
  event.stopPropagation?.();
  return nextTab;
}

export function syncPressedState(cards, activeId) {
  for (const card of cards ?? []) {
    const raw = card?.dataset?.id;
    const id = raw === undefined || raw === 'none' ? null : raw;
    card?.setAttribute?.('aria-pressed', String(id === (activeId ?? null)));
  }
}

export function syncVfxBinderControl(control, nextValue) {
  if (!control || control.dataset?.draft === 'true') return false;
  if (control.value !== nextValue) control.value = nextValue;
  return true;
}

export function nextVfxBinderControl(controls, active, backwards = false) {
  if (!Array.isArray(controls) || controls.length === 0) return null;
  const index = controls.indexOf(active);
  if (index < 0) return null;
  const next = index + (backwards ? -1 : 1);
  return next >= 0 && next < controls.length ? controls[next] : null;
}

export function collectVfxBinderDrafts(controls, renderedAction, action) {
  const drafts = new Map();
  if (renderedAction !== action) return drafts;
  for (const control of controls ?? []) {
    if (control?.dataset?.draft !== 'true') continue;
    const rowNode = typeof control.closest === 'function' ? control.closest('[data-vfx-row]') : null;
    const rowIndex = rowNode?.dataset?.vfxRow;
    if (rowIndex === undefined) continue;
    drafts.set(`${rowIndex}:${control.dataset.vfxEdit}`, control.value);
  }
  return drafts;
}

export function vfxFocusKey(element) {
  if (!element || typeof element !== 'object') return null;
  if (element.id === 'vfx-bind-btn') return 'bind';
  if (element.id === 'vfx-reset-btn') return 'reset';
  const rowNode = typeof element.closest === 'function' ? element.closest('[data-vfx-row]') : null;
  const row = rowNode?.dataset?.vfxRow;
  if (row === undefined || row === null) return null;
  if (element.dataset?.vfxEdit !== undefined) return `${row}:edit:${element.dataset.vfxEdit}`;
  if (element.dataset?.vfxRemove !== undefined) return `${row}:remove`;
  return null;
}

export function vfxFocusSelector(key) {
  if (typeof key !== 'string') return null;
  if (key === 'bind') return '#vfx-bind-btn';
  if (key === 'reset') return '#vfx-reset-btn';
  const parts = key.split(':');
  if (parts.length < 2) return null;
  const [row, kind, edit] = parts;
  if (!row) return null;
  if (kind === 'edit' && edit) return `[data-vfx-row="${row}"] [data-vfx-edit="${edit}"]`;
  if (kind === 'remove' && parts.length === 2) return `[data-vfx-row="${row}"] [data-vfx-remove]`;
  return null;
}

export function restoreVfxBinderFocus(root, key) {
  const selector = vfxFocusSelector(key);
  if (!root || !selector || typeof root.querySelector !== 'function') return false;
  const target = root.querySelector(selector);
  if (!target || typeof target.focus !== 'function') return false;
  target.focus();
  return true;
}

export function vfxBinderFallbackTarget(bindButton, resetButton) {
  if (bindButton && !bindButton.disabled) return bindButton;
  if (resetButton && !resetButton.disabled) return resetButton;
  return null;
}

export function nextVfxBinderStatus(current, event) {
  if (!event) return current ?? '';
  if (event.type === 'commit' || event.type === 'action') return '';
  if (event.type === 'message') return typeof event.message === 'string' ? event.message : '';
  return current ?? '';
}

export async function putSlotOverrides(fetchImpl, endpoint, overrides) {
  return fetchImpl(endpoint, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(compactOverrides(overrides)),
  });
}

export async function startStudio() {
  const statusLine = byId('status-line');
  let bundle;
  let rigEntry = null;
  let rigs = [];
  let defaultRigId = null;
  let vp;
  let cell;
  let palettePresets = [...PALETTES];
  let outfitCatalog = [{ id: 'none', label: 'Base only' }];
  let outfitLabel = (id) => id;
  let state = null;
  const rigStates = new Map();
  const overridesByRig = Object.create(null);
  const slotsLoaded = new Set();
  const bundleCache = new Map();
  const indexPathCache = new Map();
  const renderCache = new Map();
  const layerRenderCache = new Map();
  const openActionGroups = new Set();
  let paletteQuery = '';
  let vfxBank = null;
  let vfxBankVersion = 0;
  let vfxEnabled = true;
  let selectedVfxId = null;
  let vfxRafId = null;
  let vfxPlaying = false;

  const spriteIndices = (sprite) => {
    let bytes = indexPathCache.get(sprite);
    if (!bytes) {
      bytes = decodeViewerIndices(sprite, sprite.width * sprite.height);
      indexPathCache.set(sprite, bytes);
    }
    return bytes;
  };

  const renderSprite = (sprite, preset) => {
    let presets = renderCache.get(sprite);
    if (!presets) {
      presets = new Map();
      renderCache.set(sprite, presets);
    }
    if (presets.has(preset)) return presets.get(preset);
    const colors = sprite.luts[preset] ?? sprite.palette;
    const indices = spriteIndices(sprite);
    const rgba = new Uint8Array(sprite.width * sprite.height * 4);
    for (let i = 0; i < indices.length; i += 1) {
      const idx = indices[i];
      if (idx === sprite.transparentIndex || idx >= colors.length) continue;
      const c = colors[idx];
      rgba[i * 4] = c[0];
      rgba[i * 4 + 1] = c[1];
      rgba[i * 4 + 2] = c[2];
      rgba[i * 4 + 3] = 255;
    }
    const rendered = { width: sprite.width, height: sprite.height, rgba };
    presets.set(preset, rendered);
    return rendered;
  };

  const renderLayerSprite = (layer, paletteSet, preset) => {
    let presets = layerRenderCache.get(layer);
    if (!presets) {
      presets = new Map();
      layerRenderCache.set(layer, presets);
    }
    if (presets.has(preset)) return presets.get(preset);
    const colors = paletteSet.luts[preset] ?? paletteSet.palette;
    const indices = decodeViewerIndices(layer, layer.width * layer.height);
    const rgba = new Uint8Array(layer.width * layer.height * 4);
    for (let i = 0; i < indices.length; i += 1) {
      const idx = indices[i];
      if (idx === layer.transparentIndex || idx >= colors.length) continue;
      const c = colors[idx];
      rgba[i * 4] = c[0];
      rgba[i * 4 + 1] = c[1];
      rgba[i * 4 + 2] = c[2];
      rgba[i * 4 + 3] = 255;
    }
    const rendered = { width: layer.width, height: layer.height, rgba };
    presets.set(preset, rendered);
    return rendered;
  };

  const sliceFrame = (strip, index, size = cell) => {
    const rgba = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y += 1) {
      const start = (y * strip.width + index * size) * 4;
      rgba.set(strip.rgba.subarray(start, start + size * 4), y * size * 4);
    }
    return { width: size, height: size, rgba };
  };

  const blit = (dest, src, dx, dy, clip) => {
    const clipX = clip?.x ?? 0;
    const clipY = clip?.y ?? 0;
    const clipRight = clipX + (clip?.width ?? dest.width);
    const clipBottom = clipY + (clip?.height ?? dest.height);
    const startX = Math.max(0, clipX - dx);
    const startY = Math.max(0, clipY - dy);
    const endX = Math.min(src.width, clipRight - dx, dest.width - dx);
    const endY = Math.min(src.height, clipBottom - dy, dest.height - dy);
    for (let y = startY; y < endY; y += 1) {
      const ty = dy + y;
      for (let x = startX; x < endX; x += 1) {
        const tx = dx + x;
        const s = (y * src.width + x) * 4;
        if (src.rgba[s + 3] < 128) continue;
        dest.rgba.set(src.rgba.subarray(s, s + 4), (ty * dest.width + tx) * 4);
      }
    }
  };

  const resizeSpriteNearest = (sprite, width, height) => {
    const rgba = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      const sy = Math.min(sprite.height - 1, Math.floor(((y + 0.5) * sprite.height) / height));
      for (let x = 0; x < width; x += 1) {
        const sx = Math.min(sprite.width - 1, Math.floor(((x + 0.5) * sprite.width) / width));
        const s = (sy * sprite.width + sx) * 4;
        if (sprite.rgba[s + 3] < 128) continue;
        rgba.set(sprite.rgba.subarray(s, s + 4), (y * width + x) * 4);
      }
    }
    return { width, height, rgba };
  };

  const drawGear = (dest, gear, sprite, targetX, targetY, rotationDeg, anchorOverride, scale = 1) => {
    let usedSprite = sprite;
    let ax = anchorOverride?.x ?? gear.anchor.x;
    let ay = anchorOverride?.y ?? gear.anchor.y;
    if (scale !== 1) {
      usedSprite = resizeSpriteNearest(sprite, Math.max(1, Math.round(sprite.width * scale)), Math.max(1, Math.round(sprite.height * scale)));
      ax *= scale;
      ay *= scale;
    }
    const rad = (rotationDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const sw = usedSprite.width;
    const sh = usedSprite.height;
    const px = Math.floor(targetX);
    const py = Math.floor(targetY);
    const radius = Math.ceil(Math.hypot(Math.max(ax, sw - ax), Math.max(ay, sh - ay))) + 1;
    const x0 = Math.max(0, px - radius);
    const x1 = Math.min(dest.width - 1, px + radius);
    const y0 = Math.max(0, py - radius);
    const y1 = Math.min(dest.height - 1, py + radius);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const dx = x + 0.5 - targetX;
        const dy = y + 0.5 - targetY;
        const gx = ax + dx * cos + dy * sin;
        const gy = ay - dx * sin + dy * cos;
        const ix = Math.floor(gx);
        const iy = Math.floor(gy);
        if (ix < 0 || ix >= sw || iy < 0 || iy >= sh) continue;
        const s = (iy * sw + ix) * 4;
        if (usedSprite.rgba[s + 3] < 128) continue;
        dest.rgba.set(usedSprite.rgba.subarray(s, s + 4), (y * dest.width + x) * 4);
      }
    }
  };

  const applyOutline = (sprite) => {
    const { width: w, height: h, rgba: src } = sprite;
    const out = new Uint8Array(src);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const p = (y * w + x) * 4;
        if (src[p + 3] >= 128) continue;
        if (
          (x > 0 && src[p - 1] >= 128)
          || (x < w - 1 && src[p + 7] >= 128)
          || (y > 0 && src[p - w * 4 + 3] >= 128)
          || (y < h - 1 && src[p + w * 4 + 3] >= 128)
        ) {
          out[p] = 0; out[p + 1] = 0; out[p + 2] = 0; out[p + 3] = 255;
        }
      }
    }
    return { width: w, height: h, rgba: out };
  };

  const mirror = (sprite) => {
    const { width: w, height: h, rgba: src } = sprite;
    const out = new Uint8Array(src.length);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const s = (y * w + (w - 1 - x)) * 4;
        if (src[s + 3] < 128) continue;
        out.set(src.subarray(s, s + 4), (y * w + x) * 4);
      }
    }
    return { width: w, height: h, rgba: out };
  };

  const gearFor = (id) => (id ? (bundle.weapons[id] ?? bundle.hats[id]) : null);

  let composeVersion = 0;
  let editorControls = new Map();

  const currentGearId = (slotId = state.slot) => {
    if (!state || slotId === 'hair_top') return null;
    const schema = resolveSlotSchema(bundle);
    const mapped = slotId === 'weapon'
      ? (schema.equipmentSlots.some((spec) => spec.id === 'hand_R') ? 'hand_R' : schema.primaryWeaponSlot)
      : slotId;
    return mapped ? (state.loadout?.[mapped] ?? null) : null;
  };
  const currentGear = (slotId = state.slot) => {
    const id = currentGearId(slotId);
    return id ? (bundle.weapons[id] ?? bundle.hats[id] ?? null) : null;
  };
  const defaultTargetForSlot = (slotId = state.slot) => {
    if (slotId === 'hair_top') return 'hair';
    return currentGear(slotId) ? 'item' : 'slot';
  };

  const directionMode = () => directionModeForAction(bundle.actions[state.action]);
  const hasMultiDir = () => directionMode() !== 'side2';
  const currentViewInfo = () => resolveActionDirection(bundle.actions[state.action], state.dir);
  const currentView = () => currentViewInfo().view;

  const palettePresetsFor = (rb, actionId, direction) => palettePresetsForBundle(rb, actionId, direction);
  const syncPalettePreset = (rb = bundle, actionId = state.action, direction = state.dir) => {
    palettePresets = palettePresetsFor(rb, actionId, direction);
    const { palette, clamped } = clampPalettePreset(palettePresets, state.palette);
    state.palette = palette;
    return clamped;
  };

  const slotAvailable = (rb, slotId) => {
    if (slotId === 'hair_top') return supportsHairCalibration(rb);
    if (slotId === 'weapon') return resolveSlotSchema(rb).equipmentSlots.some((spec) => spec.id === 'hand_R');
    return resolveSlotSchema(rb).equipmentSlots.some((spec) => spec.id === slotId);
  };
  const schemaHasSlot = (rb, slotId) => resolveSlotSchema(rb).equipmentSlots.some((spec) => spec.id === slotId);

  const createRigState = (rb, applyParams) => {
    const rActionIds = Object.keys(rb.actions ?? {});
    const firstMulti = Object.values(rb.actions ?? {}).find((action) => action?.directions);
    const rDirections = directionsForMode(directionModeForBundle(rb));
    const defaultDir = firstMulti
      ? (rDirections.find((dir) => Object.hasOwn(firstMulti.directions, dir)) ?? rDirections[0])
      : 'R';
    const rPresets = palettePresetsFor(rb, rActionIds[0], defaultDir);
    const zPresets = zoomPresetsForCell(rb.cell);
    const rMulti = directionModeForBundle(rb) !== 'side2';
    const rOutfits = [{ id: 'none', label: 'Base only' }, ...Object.values(rb.outfits ?? {})];
    const rSchema = resolveSlotSchema(rb);
    const slotChoices = visibleSlotEditorChoices(rb).map((choice) => choice.id).filter((slotId) => slotAvailable(rb, slotId));
    const st = {
      action: rActionIds[0],
      frame: 0,
      playing: true,
      loadout: {},
      legacyCarryItemId: null,
      outfit: rb.defaultOutfit && rb.outfits?.[rb.defaultOutfit] ? rb.defaultOutfit : 'none',
      palette: rPresets[0] ?? 'original',
      outline: false,
      flip: false,
      dir: defaultDir,
      zoom: defaultZoomForCell(rb.cell),
      sheetScale: DEFAULT_SHEET_SCALE,
      tab: 'wardrobe',
      slot: slotChoices[0] ?? '',
      target: 'slot',
      scope: 'all',
      crosshair: false,
      hairBangs: true,
      hairBack: true,
      hairTop: true,
      overrides: emptyOverrides(),
      baselineOverrides: emptyOverrides(),
      saveEnabled: false,
      apiStatus: 'read-only',
      apiError: '',
    };
    for (const spec of rSchema.equipmentSlots) st.loadout[spec.id] = null;
    if (!applyParams) return st;
    const params = new URLSearchParams(location.search);
    if (rActionIds.includes(params.get('action'))) st.action = params.get('action');
    const urlLoadout = resolveLoadoutUrlParams(rb, params);
    Object.assign(st.loadout, urlLoadout.loadout);
    st.legacyCarryItemId = urlLoadout.legacyCarryItemId;
    if (rOutfits.some((outfit) => outfit.id === params.get('outfit'))) st.outfit = params.get('outfit');
    const zoomParam = Number(params.get('zoom'));
    if (zPresets.includes(zoomParam)) st.zoom = zoomParam;
    if (!rMulti && (params.get('flip') === '1' || params.get('flip') === 'true')) st.flip = true;
    const dirParam = params.get('dir');
    if (rMulti && dirParam) {
      try {
        resolveActionDirection(rb.actions[st.action], dirParam);
        st.dir = dirParam;
      } catch {
        // Invalid ?dir values keep the default direction.
      }
    }
    const activePresets = palettePresetsFor(rb, st.action, st.dir);
    if (activePresets.includes(params.get('palette'))) st.palette = params.get('palette');
    else if (!activePresets.includes(st.palette)) st.palette = activePresets[0] ?? 'original';
    if (params.get('outline') === '1' || params.get('outline') === 'true') st.outline = true;
    if (params.get('tab') === 'slots' || params.get('editor') === '1') st.tab = 'slots';
    else if (params.get('tab') === 'palette') st.tab = 'palette';
    const rawSlotParam = params.get('slot');
    const slotParam = rawSlotParam === 'weapon' ? (schemaHasSlot(rb, 'hand_R') ? 'hand_R' : 'weapon_float') : rawSlotParam;
    if (slotChoices.includes(slotParam) && slotAvailable(rb, slotParam)) st.slot = slotParam;
    st.target = st.slot === 'hair_top' ? 'hair' : 'slot';
    if (['item', 'slot', 'hair'].includes(params.get('target'))) {
      const requestedTarget = params.get('target');
      if (requestedTarget !== 'hair' || supportsHairCalibration(rb)) st.target = requestedTarget;
    }
    if (params.get('scope') === 'all' || params.get('scope') === 'frame') st.scope = params.get('scope');
    if (params.get('crosshair') === '1' || params.get('crosshair') === 'true') st.crosshair = true;
    if (supportsHairCalibration(rb)) {
      if (params.get('bangs') === '0' || params.get('bangs') === 'false') st.hairBangs = false;
      if (params.get('back') === '0' || params.get('back') === 'false') st.hairBack = false;
      if (params.get('top') === '0' || params.get('top') === 'false' || params.get('hairtop') === '0' || params.get('hairtop') === 'false') st.hairTop = false;
    }
    return st;
  };

  const stageCanvas = byId('stage-canvas');
  const sheetModal = byId('sheet-modal');
  const openSheetButton = byId('open-sheet-btn');
  const closeSheetButton = byId('sheet-close');
  const sheetCanvas = byId('sheet-canvas');
  const sheetScaleGroup = byId('sheet-scale');
  const sheetScaleButtons = sheetScaleGroup ? [...sheetScaleGroup.querySelectorAll('button')] : [];
  const sheetBackground = ['.topbar', '.studio', '.footer'].map((selector) => document.querySelector(selector));
  const actionTabs = byId('action-tabs');
  const weaponList = byId('weapon-list');
  const weaponGroup = byId('weapon-group');
  const offHandGroup = byId('off-hand-group');
  const offHandList = byId('off-hand-list');
  const offHandLockNote = byId('off-hand-lock-note');
  const floatWeaponGroup = byId('float-weapon-group');
  const floatWeaponList = byId('float-weapon-list');
  const backGroup = byId('back-group');
  const backList = byId('back-list');
  const wardrobeSuppressionBadge = byId('wardrobe-headgear-suppression');
  const editorSuppressionBadge = byId('editor-headgear-suppression');
  const weaponQuickJump = byId('weapon-quick-jump');
  const outfitList = byId('outfit-list');
  const hatGroup = byId('hat-group');
  const hatList = byId('hat-list');
  const paletteList = byId('palette-list');
  const paletteSearch = byId('palette-search');
  const paletteEmpty = byId('palette-empty');
  const zoomList = byId('zoom-list');
  const timeline = byId('timeline');
  const playButton = byId('play-toggle');
  const stepButton = byId('step-btn');
  const flipButton = byId('flip-toggle');
  const directionControl = byId('direction-control');
  const rigSelect = byId('rig-select');
  const titleProfile = byId('rig-profile-name');
  const statProfile = byId('stat-profile');
  const statCell = byId('stat-cell');
  const statDirs = byId('stat-dirs');
  const statSockets = byId('stat-sockets');
  const statPalettes = byId('stat-palettes');
  const paletteBadge = byId('palette-title')?.closest('.card')?.querySelector('.badge');
  const slotsToggle = byId('slots-toggle');
  const outlineToggle = byId('outline-toggle');
  const downloadButton = byId('download-png');
  const actionTitle = byId('action-title');
  const actionMeta = byId('action-meta');
  const frameReadout = byId('frame-readout');
  const zoomCaption = byId('zoom-caption');
  const sheetMeta = byId('sheet-meta');
  const studioPanel = byId('studio-panel');
  const wardrobePanel = byId('wardrobe-panel');
  const palettePanel = byId('palette-panel');
  const slotEditor = byId('slot-editor');
  const tabButtons = [...document.querySelectorAll('.side-tab')];
  const equipmentWeapon = byId('equipment-weapon');
  const equipmentWeaponPick = byId('equipment-weapon-pick');
  const equipmentWeaponLabel = byId('equipment-weapon-label');
  const equipmentHeadgear = byId('equipment-headgear');
  const equipmentHeadgearPick = byId('equipment-headgear-pick');
  const equipmentPicks = byId('equipment-picks');
  const equipmentStatus = byId('equipment-status');
  const slotSelector = byId('slot-selector');
  const targetSelector = byId('target-selector');
  const scopeSelector = byId('scope-selector');
  const slotControls = byId('slot-controls');
  const slotAdvancedControls = byId('slot-advanced-controls');
  const scopeNote = byId('scope-note');
  const crosshairToggle = byId('crosshair-toggle');
  const bangsToggle = byId('bangs-toggle');
  const backHairToggle = byId('back-hair-toggle');
  const topHairToggle = byId('top-hair-toggle');
  const hairStatus = byId('hair-status');
  const hairModeField = byId('hair-mode-field');
  const hairModeSelector = byId('hair-mode-selector');
  const carryModeField = byId('carry-mode-field');
  const carryModeSelector = byId('carry-mode-selector');
  const slotHelp = byId('slot-help');
  const slotSave = byId('slot-save');
  const slotReset = byId('slot-reset');
  const slotCopy = byId('slot-copy');
  const slotDownload = byId('slot-download');
  const slotBadge = byId('slot-save-badge');
  const vfxToggle = byId('vfx-toggle');
  const vfxBadge = byId('vfx-title')?.closest('.vfx-card')?.querySelector('.badge');
  const vfxGallery = byId('vfx-gallery');
  const vfxPreview = byId('vfx-preview');
  const vfxPreviewRig = byId('vfx-preview-rig');
  const vfxPreviewToggle = byId('vfx-preview-toggle');
  const vfxPreviewMeta = byId('vfx-preview-meta');
  const vfxStatus = byId('vfx-status');
  const vfxBinder = byId('vfx-binder');
  const vfxBinderAction = byId('vfx-binder-action');
  const vfxBindButton = byId('vfx-bind-btn');
  const vfxResetButton = byId('vfx-reset-btn');
  const vfxBindings = byId('vfx-bindings');
  const vfxBinderStatus = byId('vfx-binder-status');
  const openRigButton = byId('open-rig-btn');
  const rigFileInput = byId('rig-file-input');
  const rigImportStatus = byId('rig-import-status');
  const stageDropzone = byId('stage-dropzone');
  const snippetToggle = byId('snippet-toggle');
  const snippetPanel = byId('snippet-panel');
  const snippetHtmlCode = byId('snippet-html');
  const snippetJsCode = byId('snippet-js');
  const snippetCopyHtml = byId('snippet-copy-html');
  const snippetCopyJs = byId('snippet-copy-js');
  const snippetStatus = byId('snippet-status');
  let syncSnippet = () => {};
  let vfxBinderRenderedAction = null;

  let rafId = null;
  let lastTs = 0;
  let accumulator = 0;

  const currentAction = () => bundle.actions[state.action];
  const frameCount = () => currentView().sockets?.length ?? 0;
  const currentSocket = (socketId) => currentView().sockets?.[state.frame]?.sockets?.[socketId] ?? null;

  const settingsFor = (slotId, actionId = state.action, frameIndex = state.frame, itemId = null, overrides = state.overrides) => {
    const slot = resolveSlotOverrideEntry(slotId, overrides);
    const item = itemId ? overrides.items?.[itemId] : undefined;
    return {
      slotAll: slot?.all,
      slotFrame: slot?.frames?.[actionId]?.[String(frameIndex)],
      itemAll: item?.all,
      itemFrame: item?.frames?.[actionId]?.[String(frameIndex)],
    };
  };

  const resolveGear = (gear, slotId, socket, actionId = state.action, frameIndex = state.frame, overrides = state.overrides) => (
    resolveGearTransform(gear, slotId, socket, actionId, frameIndex, overrides)
  );

  const weaponCarryMode = (weaponId = state.loadout?.hand_R, actionId = state.action, overrides = state.overrides) => {
    if (!weaponId) return 'float';
    const override = overrides.items?.[weaponId]?.all?.carryMode;
    if (CARRY_MODES.includes(override)) return override;
    return bundle.actions[actionId]?.weaponSocket === 'hand_R' ? 'hand' : 'float';
  };
  const carrySocket = (carry) => carry === 'hand' ? 'hand_R' : carry === 'back' ? 'back' : 'weapon_float';
  const carrySlot = (carry) => carry === 'hand' ? 'weapon' : 'weapon_float';

  const slotBaseOffset = (slotId, actionId = state.action, frameIndex = state.frame) => {
    const { slotAll, slotFrame } = settingsFor(slotId, actionId, frameIndex);
    return {
      x: (slotAll?.offset?.x ?? 0) + (slotFrame?.dx ?? 0),
      y: (slotAll?.offset?.y ?? 0) + (slotFrame?.dy ?? 0),
    };
  };

  const resolveHairTop = (actionId = state.action, frameIndex = state.frame) => {
    const { slotAll: all, slotFrame: frame } = settingsFor('hair_top', actionId, frameIndex);
    const dx = (all?.offset?.x ?? 0) + (frame?.dx ?? 0);
    const dy = (all?.offset?.y ?? 0) + (frame?.dy ?? 0);
    const anchor = { x: all?.anchor?.x ?? 0, y: all?.anchor?.y ?? 0 };
    const rotationDeg = (all?.rotationDeg ?? 0) + (frame?.angleDeg ?? 0);
    const layer = frame?.layer ?? all?.layer ?? 'front';
    const scale = all?.scale ?? 1;
    const active = dx !== 0 || dy !== 0 || anchor.x !== 0 || anchor.y !== 0 || rotationDeg !== 0 || layer !== 'front' || scale !== 1;
    return { dx, dy, anchor, rotationDeg, layer, scale, active };
  };

  const composeFrame = (stateSnapshot, frameIndex, rb = bundle, rvp = vp) => {
    const action = rb.actions[stateSnapshot.action];
    const { view, mirrored } = resolveActionDirection(action, stateSnapshot.dir);
    const baseStrip = renderSprite(view.strip, stateSnapshot.palette);
    const baseCell = sliceFrame(baseStrip, frameIndex, rb.cell);
    const sockets = {};
    for (const [key, socket] of Object.entries(view.sockets?.[frameIndex]?.sockets ?? {})) {
      sockets[key] = { ...socket, y: socket.y + rvp.baseOffsetY };
    }

    const loadoutRender = resolveLoadoutAttachments(rb, stateSnapshot, frameIndex, sockets);
    const { showBangs, showBack, showTop } = loadoutRender.hair;
    const hairSet = view.hairLayers;
    const hairFrame = hairSet?.frames?.[frameIndex] ?? hairSet?.frames?.find((frame) => frame.frame === frameIndex + 1);
    const bangsCell = hairFrame?.hair_bangs && hairSet ? renderLayerSprite(hairFrame.hair_bangs, hairSet, stateSnapshot.palette) : null;
    const backCell = hairFrame?.hair_back && hairSet ? renderLayerSprite(hairFrame.hair_back, hairSet, stateSnapshot.palette) : null;
    const topCell = hairFrame?.hair_top && hairSet ? renderLayerSprite(hairFrame.hair_top, hairSet, stateSnapshot.palette) : null;
    const outfitInfo = stateSnapshot.outfit !== 'none' ? rb.outfits?.[stateSnapshot.outfit] : undefined;
    const outfitSet = stateSnapshot.outfit !== 'none' ? view.outfits?.[stateSnapshot.outfit] : null;
    const outfitFrame = outfitSet?.frames?.[frameIndex];
    const outfitCell = outfitFrame ? renderLayerSprite(outfitFrame, outfitSet, stateSnapshot.palette) : null;
    const isCompleteSkin = outfitComposition(outfitInfo) === 'complete' && Boolean(outfitCell);
    const hairTop = resolveHairTop(stateSnapshot.action, frameIndex);
    const topTransformed = !isCompleteSkin && showTop && hairTop.active && Boolean(topCell);

    const camera = { width: rvp.width, height: rvp.height, rgba: new Uint8Array(rvp.width * rvp.height * 4) };
    const drawCell = (sprite) => {
      if (sprite) blit(camera, sprite, 0, rvp.baseOffsetY);
    };
    const drawHairTop = () => {
      if (!topCell) return;
      const anchor = { x: hairTop.anchor.x, y: hairTop.anchor.y };
      drawGear(
        camera,
        { anchor, mount: 'headwear' },
        topCell,
        hairTop.dx,
        rvp.baseOffsetY + hairTop.dy,
        hairTop.rotationDeg,
        anchor,
        hairTop.scale,
      );
    };

    const attachments = loadoutRender.attachments;
    const vfxFrames = [];
    if (vfxBank && vfxEnabled) {
      for (const ref of effectiveVfxRefs(stateSnapshot.overrides, stateSnapshot.action, action.taxonomy?.vfxRefs ?? [])) {
        if (frameIndex < ref.triggerFrame || (ref.endFrame !== undefined && frameIndex > ref.endFrame)) continue;
        const asset = vfxBank.assets[ref.vfxId];
        if (!asset) continue;
        vfxFrames.push({
          asset,
          frame: vfxActionFrameIndex(asset, frameIndex, ref.triggerFrame),
          layer: ref.layer,
          offset: ref.offset ?? { x: 0, y: 0 },
          anchor: ref.anchor,
        });
      }
    }
    const drawVfx = (layer) => {
      for (const vfx of vfxFrames) {
        if (vfx.layer !== layer) continue;
        const anchor = vfxStageAnchorPosition(vfx.anchor, rb.cell, rvp, sockets);
        if (!anchor) continue;
        const sprite = sliceFrame(renderSprite(vfx.asset.strip, stateSnapshot.palette), vfx.frame, vfx.asset.cell);
        blit(
          camera,
          sprite,
          Math.round(anchor.x - sprite.width / 2 + vfx.offset.x),
          Math.round(anchor.y - sprite.height / 2 + vfx.offset.y),
          { x: 0, y: rvp.baseOffsetY, width: rb.cell, height: rb.cell },
        );
      }
    };
    const drawList = (layer) => {
      for (const att of attachments) {
        if (att.resolved.layer !== layer) continue;
        const { gear, socket, resolved } = att;
        if (!gear?.sprite) continue;
        drawGear(
          camera,
          gear,
          renderSprite(gear.sprite, stateSnapshot.palette),
          socket.x + resolved.offsetX,
          socket.y + resolved.offsetY,
          resolved.rotationDeg,
          resolved.anchor,
          resolved.scale,
        );
      }
    };

    let result = camera;
    const layerOrder = layersForView(view);
    drawVfx('back');
    for (const layer of layerOrder) {
      if (layer === 'back') {
        if (topTransformed && hairTop.layer === 'back') drawHairTop();
        drawList('back');
      } else if (layer === 'hair_back') {
        if (!isCompleteSkin && showBack && backCell) drawCell(backCell);
      } else if (layer === 'base_body') {
        if (!isCompleteSkin) drawCell(baseCell);
      } else if (layer === 'outfit') {
        if (outfitCell) drawCell(outfitCell);
      } else if (layer === 'hair_bangs') {
        if (!isCompleteSkin && showBangs && bangsCell) drawCell(bangsCell);
      } else if (layer === 'hair_top') {
        if (!isCompleteSkin && showTop && topCell && (!topTransformed || hairTop.layer !== 'back')) {
          if (topTransformed) drawHairTop();
          else drawCell(topCell);
        }
      } else if (layer === 'front') {
        drawList('front');
      } else if (layer === 'outline') {
        drawVfx('front');
        if (stateSnapshot.outline) result = applyOutline(camera);
      }
    }
    if (!layerOrder.includes('outline')) drawVfx('front');
    if (stateSnapshot.flip || mirrored) result = mirror(result);
    return result;
  };

  const canvasFromRgba = (sprite) => {
    const canvas = document.createElement('canvas');
    canvas.width = sprite.width;
    canvas.height = sprite.height;
    const ctx = canvas.getContext('2d');
    ctx.putImageData(new ImageData(new Uint8ClampedArray(sprite.rgba), sprite.width, sprite.height), 0, 0);
    return canvas;
  };

  const writeUrl = () => {
    const search = new URLSearchParams();
    search.set('action', state.action);
    writeLoadoutUrlParams(search, state);
    search.set('hat', state.loadout.headgear ?? 'none');
    search.set('outfit', state.outfit);
    search.set('palette', state.palette);
    search.set('zoom', String(state.zoom));
    if (state.outline) search.set('outline', '1');
    if (state.flip) search.set('flip', '1');
    if (state.crosshair) search.set('crosshair', '1');
    if (supportsHairCalibration(bundle)) {
      if (!state.hairBangs) search.set('bangs', '0');
      if (!state.hairBack) search.set('back', '0');
      if (!state.hairTop) search.set('top', '0');
    }
    if (state.tab !== 'wardrobe') search.set('tab', state.tab);
    if (state.tab === 'slots') {
      if (state.slot && state.slot !== visibleSlotEditorChoices(bundle)[0]?.id) search.set('slot', state.slot);
      search.set('target', state.target);
      if (state.scope !== 'all') search.set('scope', state.scope);
    }
    if (rigEntry && rigEntry.id !== defaultRigId) search.set('rig', rigEntry.id);
    if (hasMultiDir()) search.set('dir', state.dir);
    try {
      history.replaceState(null, '', `${location.pathname}?${search.toString()}`);
    } catch {
      // file:// preview keeps query only if allowed; state remains correct.
    }
  };

  const outfitHeadgearSuppressed = () => {
    const outfitInfo = state.outfit !== 'none' ? bundle.outfits?.[state.outfit] : undefined;
    return resolveOutfitDefaults(outfitInfo).suppressesHeadgear;
  };
  const outfitHeadOcclude = () => {
    const outfitInfo = state.outfit !== 'none' ? bundle.outfits?.[state.outfit] : undefined;
    return resolveOutfitDefaults(outfitInfo).headOcclude;
  };

  const currentHairMode = () => {
    const hat = state.loadout.headgear ? bundle.hats[state.loadout.headgear] : null;
    if (!hat || outfitHeadgearSuppressed()) return null;
    const itemAll = state.overrides.items?.[hat.id]?.all;
    const gearMode = hat.hairMode
      ?? (hat.hidesHairTop === true ? 'hat' : hat.hidesHairTop === false ? 'accessory' : undefined);
    const legacyItemMode = itemAll?.hidesHairTop === undefined ? undefined : (itemAll.hidesHairTop ? 'hat' : 'accessory');
    return itemAll?.hairMode ?? legacyItemMode ?? gearMode ?? 'hat';
  };

  const hairStatusText = () => {
    const outfitInfo = state.outfit !== 'none' ? bundle.outfits?.[state.outfit] : undefined;
    if (outfitComposition(outfitInfo) === 'complete') {
      return `Complete skin (${outfitLabel(state.outfit)}) · body + hair baked in${outfitHeadgearSuppressed() ? ' · headgear suppressed' : ''}`;
    }
    if (!supportsHairCalibration(bundle)) {
      return 'Single-layer rig · no split hair layers';
    }
    const hat = state.loadout.headgear ? bundle.hats[state.loadout.headgear] : null;
    const manualHidden = [];
    if (!state.hairBangs) manualHidden.push('bangs');
    if (!state.hairBack) manualHidden.push('back');
    if (!state.hairTop) manualHidden.push('top');
    const manualNote = ` · manual hidden: ${manualHidden.join(', ')}`;
    if (outfitHeadOcclude() === 'full') {
      return `Full-head outfit occludes hair${outfitHeadgearSuppressed() ? ` · Suppressed by helmeted outfit` : ''}${manualHidden.length ? manualNote : ''}`;
    }
    const mode = currentHairMode();
    if (!hat || mode === null) {
      return `Bare head · all 3 layers visible${manualHidden.length ? manualNote : ''}`;
    }
    const copy = HAIR_MODE_COPY[mode] ?? HAIR_MODE_COPY.hat;
    const hiddenByMode = mode === 'helmet' ? ['back', 'top'] : mode === 'hat' ? ['top'] : [];
    const effectiveHidden = hiddenByMode.filter((layer) => (layer === 'bangs' ? state.hairBangs : layer === 'back' ? state.hairBack : state.hairTop));
    const modeNote = hiddenByMode.length > 0 && effectiveHidden.length === 0 ? ' (already manually off)' : '';
    const keptManualNote = manualHidden.filter((layer) => !hiddenByMode.includes(layer));
    return `${hat.label} · ${mode} hides ${copy.hides}${modeNote}${keptManualNote.length ? ` · manual off: ${keptManualNote.join(', ')}` : ''}`;
  };

  const applyStatusError = () => {
    if (state.apiStatus === 'error') {
      statusLine.textContent = `Slot API error: ${state.apiError}`;
      statusLine.classList.add('error');
      return true;
    }
    statusLine.classList.remove('error');
    return false;
  };

  const primaryLoadoutWeaponId = () => {
    const schema = resolveSlotSchema(bundle);
    const primary = schema.primaryWeaponSlot && schemaHasSlot(bundle, schema.primaryWeaponSlot) ? schema.primaryWeaponSlot : null;
    return (primary ? state.loadout[primary] : null) ?? state.loadout.weapon_float ?? null;
  };
  const footerStatusText = () => {
    const multi = hasMultiDir();
    const { weaponLabel, hatLabel } = formatLoadoutSummaryLabels(bundle, state.loadout);
    const parts = [bundle.id, outfitLabel(state.outfit)];
    if (weaponLabel) parts.push(weaponLabel);
    if (hatLabel) parts.push(hatLabel);
    parts.push(state.palette);
    if (state.outline) parts.push('outline');
    if (!multi && state.flip) parts.push('mirrored L');
    return parts.join(' · ');
  };

  const syncSheetScaleUi = () => {
    const n = frameCount();
    const scale = SHEET_SCALES.includes(state.sheetScale) ? state.sheetScale : DEFAULT_SHEET_SCALE;
    state.sheetScale = scale;
    for (const button of sheetScaleButtons) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.sheetScale) === scale));
    }
    const labels = sheetScaleLabels(n, scale);
    downloadButton.textContent = labels.download;
    const info = currentViewInfo();
    const multi = hasMultiDir();
    const dirTag = multi ? ` · ${state.dir}${info.mirrored ? ` (mirrors ${info.key})` : ''}` : '';
    const flipTag = multi ? '' : (state.flip ? 'L' : '');
    const { weaponLabel, hatLabel } = formatLoadoutSummaryLabels(bundle, state.loadout);
    const parts = [`${state.action}${dirTag}`, outfitLabel(state.outfit)];
    if (weaponLabel) parts.push(weaponLabel);
    if (hatLabel) parts.push(hatLabel);
    parts.push(state.palette);
    if (state.outline) parts.push('outline');
    if (flipTag) parts.push(flipTag);
    parts.push(labels.meta);
    sheetMeta.textContent = parts.join(' · ');
  };

  const syncMeta = () => {
    const action = currentAction();
    const multi = hasMultiDir();
    const n = frameCount();
    actionTitle.textContent = actionLabel(state.action, action);
    actionMeta.textContent = `${n} frames · ${action.frameDurationMs} ms · ${action.loop ? 'loop' : 'non-loop'}`;
    frameReadout.textContent = `Frame ${state.frame + 1} / ${n}`;
    zoomCaption.textContent = `Warm paper ${state.zoom}× · nearest-neighbor`;
    outlineToggle.checked = state.outline;
    slotsToggle.setAttribute('aria-pressed', String(state.crosshair));
    crosshairToggle.checked = state.crosshair;
    bangsToggle.checked = state.hairBangs;
    backHairToggle.checked = state.hairBack;
    topHairToggle.checked = state.hairTop;
    const showHairToggles = supportsHairCalibration(bundle);
    for (const toggle of [bangsToggle, backHairToggle, topHairToggle]) {
      const label = toggle?.closest('label');
      if (label) label.hidden = !showHairToggles;
    }
    if (hairStatus) hairStatus.textContent = hairStatusText();
    flipButton.setAttribute('aria-pressed', String(state.flip));
    flipButton.textContent = state.flip ? 'Flip R' : 'Flip L';
    playButton.setAttribute('aria-pressed', String(state.playing));
    playButton.textContent = state.playing ? 'Pause' : 'Play';
    syncSheetScaleUi();
    statusLine.textContent = footerStatusText();
    applyStatusError();
  };

  const stageFrameCache = new Map();
  const frameCanvas = (stateSnapshot, frameIndex) => {
    const loadoutKey = Object.keys(stateSnapshot.loadout ?? {}).sort().map((key) => `${key}=${stateSnapshot.loadout[key] ?? ''}`).join(',');
    const key = `${composeVersion}|${stateSnapshot.action}|${stateSnapshot.dir ?? ''}|${loadoutKey}|${stateSnapshot.legacyCarryItemId ?? ''}|${stateSnapshot.outfit}|${stateSnapshot.palette}|${stateSnapshot.outline}|${stateSnapshot.flip}|${stateSnapshot.hairBangs}|${stateSnapshot.hairBack}|${stateSnapshot.hairTop}|${vfxEnabled}|${vfxBankVersion}|${frameIndex}`;
    let canvas = stageFrameCache.get(key);
    if (!canvas) {
      canvas = canvasFromRgba(composeFrame(stateSnapshot, frameIndex));
      stageFrameCache.set(key, canvas);
    }
    return canvas;
  };

  const drawCrosshairOverlay = (ctx, zoom) => {
    const socketMap = currentView().sockets?.[state.frame]?.sockets ?? {};
    const dark = '#090c12';
    const socketColor = '#6fe3ff';
    const baseColor = '#5fe4ff';
    const itemColor = '#ffc857';
    const font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    const effectiveFlip = state.flip || currentViewInfo().mirrored;
    const toScreenX = (cellX) => (effectiveFlip ? vp.width - cellX : cellX) * zoom;
    const toScreenY = (cellY) => (cellY + vp.baseOffsetY) * zoom;

    const drawCross = (x, y, arm, color, thickness = 2) => {
      const cx = Math.round(x);
      const cy = Math.round(y);
      if (cx < -arm || cy < -arm || cx > ctx.canvas.width + arm || cy > ctx.canvas.height + arm) return;
      const half = Math.floor(thickness / 2);
      ctx.fillStyle = dark;
      ctx.fillRect(cx - arm - 2, cy - half - 2, arm * 2 + 4, thickness + 4);
      ctx.fillRect(cx - half - 2, cy - arm - 2, thickness + 4, arm * 2 + 4);
      ctx.fillStyle = color;
      ctx.fillRect(cx - arm, cy - half, arm * 2, thickness);
      ctx.fillRect(cx - half, cy - arm, thickness, arm * 2);
      ctx.fillStyle = color;
      ctx.fillRect(cx - half, cy - half, thickness, thickness);
    };

    const drawLabel = (x, y, text, color, preferBelow = false) => {
      ctx.font = font;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(text).width;
      const boxW = Math.ceil(tw) + 8;
      const boxH = 16;
      let bx = Math.round(x + 8);
      if (bx + boxW > ctx.canvas.width - 3) bx = Math.round(x - boxW - 8);
      if (bx < 3) bx = 3;
      let by = Math.round(preferBelow ? y + 8 : y - boxH - 8);
      if (by < 3) by = Math.round(y + 8);
      if (by + boxH > ctx.canvas.height - 3) by = ctx.canvas.height - boxH - 3;
      ctx.fillStyle = 'rgba(9, 12, 18, 0.94)';
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);
      ctx.fillStyle = '#f8f4ea';
      ctx.fillText(text, bx + 4, by + boxH / 2 + 0.5);
    };

    const drawConnector = (x0, y0, x1, y1) => {
      if (Math.hypot(x1 - x0, y1 - y0) < 0.5) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.setLineDash([]);
      ctx.strokeStyle = dark;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.strokeStyle = itemColor;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.restore();
    };

    const slotContext = editorSlotContext();
    const activeSocketId = slotContext.socketId;
    const activeSlotForBase = slotContext.overrideSlotId;
    for (const socketId of ['head_top', 'hand_R', 'hand_L', 'back', 'weapon_float']) {
      const socket = socketMap[socketId];
      if (!socket) continue;
      const px = toScreenX(socket.x);
      const py = toScreenY(socket.y);
      drawCross(px, py, socketId === activeSocketId ? 8 : 6, socketId === activeSocketId ? baseColor : socketColor, 2);
      if (socketId !== activeSocketId) {
        const below = socketId === 'head_top' || socketId === 'back' || socketId === 'weapon_float';
        drawLabel(px, py, socketId, socketColor, below);
      }
    }

    const activeSocket = socketMap[activeSocketId];
    if (!activeSocket) return;
    if (state.slot === 'hair_top') {
      const placement = resolveHairTop(state.action, state.frame);
      const baseX = toScreenX(activeSocket.x);
      const baseY = toScreenY(activeSocket.y);
      const itemX = toScreenX(placement.dx);
      const itemY = toScreenY(placement.dy);
      drawConnector(baseX, baseY, itemX, itemY);
      drawCross(baseX, baseY, 10, baseColor, 3);
      drawLabel(baseX, baseY, `hair_top base · ${activeSocketId}`, baseColor, true);
      if (placement.active) {
        drawCross(itemX, itemY, 9, itemColor, 3);
        drawLabel(itemX, itemY, 'hair_top pivot', itemColor, false);
      }
      return;
    }

    const baseOffset = slotBaseOffset(activeSlotForBase);
    const baseX = toScreenX(activeSocket.x + baseOffset.x);
    const baseY = toScreenY(activeSocket.y + baseOffset.y);
    drawCross(baseX, baseY, 10, baseColor, 3);
    drawLabel(baseX, baseY, `slot base · ${activeSocketId}`, baseColor, true);

    const gear = currentGear(state.slot);
    if (!gear) return;
    const gearSocket = socketMap[activeSocketId] ?? activeSocket;
    const gearSlot = activeSlotForBase;
    const resolved = resolveGear(gear, gearSlot, gearSocket, state.action, state.frame);
    const itemX = toScreenX(gearSocket.x + resolved.offsetX);
    const itemY = toScreenY(gearSocket.y + resolved.offsetY);
    drawConnector(baseX, baseY, itemX, itemY);
    drawCross(itemX, itemY, 9, itemColor, 3);
    const deltaX = (gearSocket.x + resolved.offsetX) - (activeSocket.x + baseOffset.x);
    const deltaY = (gearSocket.y + resolved.offsetY) - (activeSocket.y + baseOffset.y);
    const shiftTag = deltaX !== 0 || deltaY !== 0 ? ` (${deltaX >= 0 ? '+' : ''}${deltaX}, ${deltaY >= 0 ? '+' : ''}${deltaY})` : '';
    drawLabel(itemX, itemY, `${gear.label} anchor${shiftTag}`, itemColor, false);
  };

  const drawStage = () => {
    if (stageFrameCache.size > 192) stageFrameCache.clear();
    const frame = frameCanvas(state, state.frame);
    const { width: cw, height: ch } = stageCanvasSize(vp, state.zoom);
    if (stageCanvas.width !== cw || stageCanvas.height !== ch) {
      stageCanvas.width = cw;
      stageCanvas.height = ch;
    }
    const ctx = stageCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(frame, 0, 0, vp.width, vp.height, 0, 0, cw, ch);
    if (state.crosshair) drawCrosshairOverlay(ctx, state.zoom);
    stageCanvas.setAttribute('aria-label', `${state.action} frame ${state.frame + 1} with ${state.loadout.hand_R ?? state.loadout.weapon_float ?? 'no weapon'} and ${state.loadout.headgear ?? 'no hat'}`);
    for (const [i, pip] of [...timeline.children].entries()) pip.classList.toggle('active', i === state.frame);
  };

  let sheetOpen = false;
  const drawSheet = () => {
    if (!sheetOpen) return;
    const n = frameCount();
    const sheetScale = SHEET_SCALES.includes(state.sheetScale) ? state.sheetScale : DEFAULT_SHEET_SCALE;
    const { width: w, height: h } = sheetExportSize(n, vp, sheetScale);
    if (sheetCanvas.width !== w || sheetCanvas.height !== h) {
      sheetCanvas.width = w;
      sheetCanvas.height = h;
    }
    const ctx = sheetCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < n; i += 1) {
      ctx.drawImage(frameCanvas(state, i), 0, 0, vp.width, vp.height, i * vp.width * sheetScale, 0, vp.width * sheetScale, vp.height * sheetScale);
    }
    sheetCanvas.setAttribute('aria-label', `Sprite sheet strip for ${state.action}, ${n} frames`);
  };

  let sheetBackdropPressed = false;
  const openSheet = () => {
    if (!sheetModal || !state || !bundle) return;
    sheetOpen = true;
    sheetBackdropPressed = false;
    sheetModal.hidden = false;
    for (const node of sheetBackground) if (node) node.inert = true;
    syncSheetScaleUi();
    drawSheet();
    closeSheetButton.focus();
  };
  const closeSheet = () => {
    if (!sheetModal || sheetModal.hidden) return;
    sheetOpen = false;
    sheetModal.hidden = true;
    for (const node of sheetBackground) if (node) node.inert = false;
    openSheetButton.focus();
  };

  const renderAll = () => {
    syncMeta();
    syncEquipmentUi();
    drawStage();
    drawSheet();
    writeUrl();
    updateSaveUi();
    renderVfxBinder();
    syncSnippet();
  };

  const buildTimeline = () => {
    timeline.replaceChildren();
    for (let i = 0; i < frameCount(); i += 1) {
      timeline.append(el('span', `frame-pip${i === state.frame ? ' active' : ''}`));
    }
  };

  const drawSpriteThumb = (canvas, sprite) => {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const pad = 4;
    const scale = Math.min((canvas.width - pad * 2) / sprite.width, (canvas.height - pad * 2) / sprite.height);
    const dw = Math.round(sprite.width * scale);
    const dh = Math.round(sprite.height * scale);
    ctx.drawImage(
      canvasFromRgba(sprite), 0, 0, sprite.width, sprite.height,
      Math.round((canvas.width - dw) / 2), Math.round((canvas.height - dh) / 2), dw, dh,
    );
  };
  const drawGearThumb = (canvas, gear, preset) => {
    if (!gear?.sprite) return;
    drawSpriteThumb(canvas, renderSprite(gear.sprite, preset));
  };
  const currentVfxAsset = () => (selectedVfxId ? vfxBank?.assets[selectedVfxId] ?? null : null);
  const vfxAssetLabel = (vfxId) => vfxBank?.assets?.[vfxId]?.label ?? vfxId;
  const vfxBinderBaseline = () => currentAction().taxonomy?.vfxRefs ?? [];
  const setVfxBinderStatus = (event) => {
    if (vfxBinderStatus) vfxBinderStatus.textContent = nextVfxBinderStatus(vfxBinderStatus.textContent, event);
  };
  const commitVfxOverrides = (next) => {
    state.overrides = next;
    if (rigEntry) overridesByRig[rigEntry.id] = next;
    stageFrameCache.clear();
    bumpComposition();
    setVfxBinderStatus({ type: 'commit' });
    renderAll();
  };
  const focusVfxBinderFallback = () => {
    const target = vfxBinderFallbackTarget(vfxBindButton, vfxResetButton);
    if (!target || typeof target.focus !== 'function') return false;
    target.focus();
    return true;
  };
  const renderVfxBinder = () => {
    if (!vfxBinder || !state || !bundle) return;
    const action = currentAction();
    const model = vfxBinderModel(state.overrides, state.action, vfxBinderBaseline());
    if (vfxBinderAction) {
      vfxBinderAction.textContent = `${actionLabel(state.action, action)} · ${model.hasOverride ? 'user override' : 'rig baseline'}`;
    }
    if (vfxBindButton) {
      const asset = currentVfxAsset();
      vfxBindButton.textContent = `Bind to ${actionLabel(state.action, action)}`;
      vfxBindButton.disabled = !asset;
      vfxBindButton.dataset.vfxId = asset?.id ?? '';
    }
    if (vfxResetButton) vfxResetButton.disabled = !model.hasOverride;
    if (vfxBindings) {
      const active = document.activeElement;
      const focusKey = active instanceof HTMLElement && vfxBindings.contains(active) ? vfxFocusKey(active) : null;
      const drafts = collectVfxBinderDrafts(
        vfxBindings.querySelectorAll('[data-vfx-row] [data-vfx-edit]'),
        vfxBinderRenderedAction,
        state.action,
      );
      vfxBindings.replaceChildren();
      if (model.rows.length === 0) {
        vfxBindings.append(el('p', 'vfx-bindings-empty', model.hasOverride
          ? 'No VFX bound (explicit empty override — suppresses rig baseline).'
          : 'No VFX bound for this action. Pick an asset above and click Bind.'));
      }
      for (const row of model.rows) {
        const item = el('div', 'vfx-binding');
        item.setAttribute('role', 'listitem');
        item.dataset.vfxRow = String(row.index);
        const head = el('div', 'vfx-binding-head');
        head.append(
          el('span', 'vfx-binding-name', `${vfxAssetLabel(row.vfxId)} · ${row.vfxId}`),
          el('span', 'vfx-binding-source', row.source === 'override' ? 'override' : 'baseline'),
        );
        const controls = el('div', 'vfx-binding-controls');
        const layerField = el('label', 'vfx-binding-field', 'Layer');
        const layerSelect = document.createElement('select');
        layerSelect.dataset.vfxEdit = 'layer';
        for (const value of ['front', 'back']) {
          const option = new Option(value === 'front' ? 'Front' : 'Back', value);
          option.selected = row.layer === value;
          layerSelect.append(option);
        }
        layerSelect.value = row.layer;
        layerSelect.addEventListener('change', () => {
          commitVfxOverrides(updateVfxRef(state.overrides, state.action, row.index, { layer: layerSelect.value }, vfxBinderBaseline()));
        });
        layerField.append(layerSelect);
        const triggerField = el('label', 'vfx-binding-field', 'Trigger frame');
        const triggerInput = document.createElement('input');
        triggerInput.type = 'number';
        triggerInput.min = '0';
        triggerInput.step = '1';
        triggerInput.value = String(row.triggerFrame);
        triggerInput.dataset.vfxEdit = 'triggerFrame';
        triggerInput.addEventListener('input', () => { triggerInput.dataset.draft = 'true'; });
        triggerInput.addEventListener('change', () => {
          const raw = Number(triggerInput.value);
          if (!Number.isFinite(raw)) return;
          const maxFrame = Math.max(0, frameCount() - 1);
          const value = Math.max(0, Math.min(maxFrame, Math.round(raw)));
          triggerInput.value = String(value);
          delete triggerInput.dataset.draft;
          const patch = { triggerFrame: value };
          if (row.endFrame !== undefined && row.endFrame < value) patch.endFrame = value;
          commitVfxOverrides(updateVfxRef(state.overrides, state.action, row.index, patch, vfxBinderBaseline()));
        });
        triggerField.append(triggerInput);
        const anchorField = el('label', 'vfx-binding-field', 'Anchor');
        const anchorInput = document.createElement('input');
        anchorInput.type = 'text';
        anchorInput.placeholder = 'center / socket / x,y';
        anchorInput.value = formatVfxAnchor(row.anchor);
        anchorInput.dataset.vfxEdit = 'anchor';
        anchorInput.addEventListener('input', () => { anchorInput.dataset.draft = 'true'; });
        anchorInput.addEventListener('change', () => {
          const parsed = parseVfxAnchor(anchorInput.value);
          if (parsed === null) {
            setVfxBinderStatus({ type: 'message', message: 'Anchor must be empty, a socket name, or x,y numbers.' });
            anchorInput.value = formatVfxAnchor(row.anchor);
            delete anchorInput.dataset.draft;
            return;
          }
          anchorInput.value = formatVfxAnchor(parsed);
          delete anchorInput.dataset.draft;
          commitVfxOverrides(updateVfxRef(state.overrides, state.action, row.index, { anchor: parsed }, vfxBinderBaseline()));
        });
        anchorField.append(anchorInput);
        const offsetXField = el('label', 'vfx-binding-field', 'Offset X');
        const offsetXInput = document.createElement('input');
        offsetXInput.type = 'number';
        offsetXInput.step = '1';
        offsetXInput.value = String(row.offset?.x ?? 0);
        offsetXInput.dataset.vfxEdit = 'offsetX';
        offsetXInput.addEventListener('input', () => { offsetXInput.dataset.draft = 'true'; });
        const offsetYField = el('label', 'vfx-binding-field', 'Offset Y');
        const offsetYInput = document.createElement('input');
        offsetYInput.type = 'number';
        offsetYInput.step = '1';
        offsetYInput.value = String(row.offset?.y ?? 0);
        offsetYInput.dataset.vfxEdit = 'offsetY';
        offsetYInput.addEventListener('input', () => { offsetYInput.dataset.draft = 'true'; });
        const commitOffset = () => {
          const x = Number(offsetXInput.value);
          const y = Number(offsetYInput.value);
          if (!Number.isFinite(x) || !Number.isFinite(y)) return;
          offsetXInput.value = String(x);
          offsetYInput.value = String(y);
          delete offsetXInput.dataset.draft;
          delete offsetYInput.dataset.draft;
          commitVfxOverrides(updateVfxRef(state.overrides, state.action, row.index, { offset: { x, y } }, vfxBinderBaseline()));
        };
        offsetXInput.addEventListener('change', commitOffset);
        offsetYInput.addEventListener('change', commitOffset);
        offsetXField.append(offsetXInput);
        offsetYField.append(offsetYInput);
        const removeButton = el('button', 'btn', 'Remove');
        removeButton.type = 'button';
        removeButton.dataset.vfxRemove = String(row.index);
        removeButton.addEventListener('click', () => {
          const label = vfxAssetLabel(row.vfxId);
          commitVfxOverrides(removeVfxRef(state.overrides, state.action, row.index, vfxBinderBaseline()));
          setVfxBinderStatus({ type: 'message', message: `Removed ${label} from ${state.action}` });
        });
        controls.append(layerField, triggerField, anchorField, offsetXField, offsetYField, removeButton);
        item.append(head, controls);
        vfxBindings.append(item);
      }
      if (drafts.size > 0) {
        for (const control of vfxBindings.querySelectorAll('[data-vfx-row] [data-vfx-edit]')) {
          const rowNode = control.closest('[data-vfx-row]');
          const rowIndex = rowNode?.dataset?.vfxRow;
          const key = `${rowIndex}:${control.dataset.vfxEdit}`;
          if (!drafts.has(key)) continue;
          if (syncVfxBinderControl(control, drafts.get(key))) control.dataset.draft = 'true';
        }
      }
      if (focusKey) {
        if (!restoreVfxBinderFocus(vfxBindings, focusKey)) focusVfxBinderFallback();
      }
    }
    vfxBinderRenderedAction = state.action;
    if (vfxBinderStatus && model.rows.length === 0) {
      setVfxBinderStatus({ type: 'message', message: state.apiStatus === 'read-only' ? 'Read-only preview: use Copy/Download JSON in Slot Editor to keep overrides.' : '' });
    }
  };
  const bindSelectedVfx = () => {
    const asset = currentVfxAsset();
    if (!asset) return;
    const next = bindVfxRef(state.overrides, state.action, { vfxId: asset.id, layer: 'front', triggerFrame: 0 }, vfxBinderBaseline());
    commitVfxOverrides(next);
    setVfxBinderStatus({ type: 'message', message: `Bound ${asset.label} to ${state.action}` });
  };
  const resetActionVfx = () => {
    const next = resetVfxOverride(state.overrides, state.action);
    commitVfxOverrides(next);
    setVfxBinderStatus({ type: 'message', message: `Reset ${state.action} to rig default` });
    focusVfxBinderFallback();
  };
  const syncVfxToggle = () => {
    const toggleState = vfxToggleState(vfxEnabled);
    vfxToggle.setAttribute('aria-pressed', toggleState.ariaPressed);
    vfxToggle.textContent = toggleState.label;
    vfxPreviewRig?.setAttribute('show-vfx', String(vfxEnabled));
  };
  const drawVfxPreview = () => {
    const asset = currentVfxAsset();
    const frame = vfxPreviewRig?.frame ?? null;
    const ctx = vfxPreview.getContext('2d');
    ctx.clearRect(0, 0, vfxPreview.width, vfxPreview.height);
    if (!asset || !vfxEnabled || !frame) {
      vfxPreview.setAttribute('aria-label', asset ? `${asset.label}, VFX off` : 'VFX preview unavailable');
      return;
    }
    if (vfxPreview.width !== frame.width || vfxPreview.height !== frame.height) {
      vfxPreview.width = frame.width;
      vfxPreview.height = frame.height;
    }
    ctx.putImageData(new ImageData(new Uint8ClampedArray(frame.rgba), frame.width, frame.height), 0, 0);
    vfxPreview.setAttribute('aria-label', `${asset.label}, runtime VFX preview`);
  };
  const tickVfxPreview = () => {
    if (!vfxPlaying) return;
    drawVfxPreview();
    vfxRafId = requestAnimationFrame(tickVfxPreview);
  };
  const setVfxPlaying = (playing) => {
    vfxPlaying = playing && Boolean(currentVfxAsset());
    if (vfxRafId !== null) cancelAnimationFrame(vfxRafId);
    vfxRafId = null;
    vfxPreviewRig?.setAttribute('paused', String(!vfxPlaying));
    vfxPreviewToggle.setAttribute('aria-pressed', String(vfxPlaying));
    vfxPreviewToggle.textContent = vfxPlaying ? 'Pause' : 'Play';
    drawVfxPreview();
    if (vfxPlaying) vfxRafId = requestAnimationFrame(tickVfxPreview);
  };
  const selectVfxAsset = (id) => {
    selectedVfxId = id;
    for (const button of vfxGallery.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.vfxId === id));
    }
    const asset = currentVfxAsset();
    if (asset) {
      const frameCount = asset.strip.width / asset.cell;
      vfxPreviewMeta.textContent = `${asset.label} · ${frameCount} frames · ${asset.frameDurationMs} ms · ${asset.loop ? 'loop' : 'once'}`;
      vfxPreviewRig.rig = vfxPreviewBundle(asset);
      vfxPreviewRig.vfxBank = vfxBank;
      vfxPreviewRig.setAttribute('action', 'preview');
      vfxPreviewRig.setAttribute('show-vfx', String(vfxEnabled));
      vfxPreviewRig.setAttribute('paused', String(!vfxPlaying));
    }
    drawVfxPreview();
    if (vfxPlaying) setVfxPlaying(true);
    renderVfxBinder();
  };
  const buildVfxGallery = () => {
    vfxGallery.replaceChildren();
    for (const item of vfxGalleryItems(vfxBank)) {
      const button = el('button', 'item-card vfx-item');
      button.type = 'button';
      button.dataset.vfxId = item.id;
      button.setAttribute('aria-pressed', String(item.id === selectedVfxId));
      const thumb = el('span', 'item-thumb');
      const canvas = el('canvas');
      canvas.width = 56;
      canvas.height = 56;
      canvas.setAttribute('aria-hidden', 'true');
      const asset = vfxBank.assets[item.id];
      drawSpriteThumb(canvas, sliceFrame(renderSprite(asset.strip, 'original'), 0, asset.cell));
      thumb.append(canvas);
      button.append(thumb, el('span', 'item-label', item.label));
      button.addEventListener('click', () => selectVfxAsset(item.id));
      vfxGallery.append(button);
    }
  };
  const loadVfx = async () => {
    try {
      vfxBank = await fetchVfxBank();
      const { definePxsRig } = await import('../vendor/render-canvas2d/src/index.js');
      definePxsRig();
      vfxBankVersion += 1;
      if (vfxPreviewRig) vfxPreviewRig.vfxBank = vfxBank;
      vfxToggle.disabled = false;
      vfxPreviewToggle.disabled = false;
      buildVfxGallery();
      const first = vfxGalleryItems(vfxBank)[0];
      if (first) selectVfxAsset(first.id);
      if (vfxBadge) vfxBadge.textContent = vfxCountLabel(vfxGalleryItems(vfxBank).length);
      vfxStatus.textContent = `${vfxGalleryItems(vfxBank).length} VFX assets loaded · select a preview`;
      syncVfxToggle();
      setVfxPlaying(!(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false));
      stageFrameCache.clear();
      if (state) renderAll();
    } catch (error) {
      ({ rafId: vfxRafId, playing: vfxPlaying, enabled: vfxEnabled, selectedId: selectedVfxId, bank: vfxBank } = applyVfxUnavailableState({
        toggle: vfxToggle,
        gallery: vfxGallery,
        badge: vfxBadge,
        preview: vfxPreview,
        previewRig: vfxPreviewRig,
        previewToggle: vfxPreviewToggle,
        previewMeta: vfxPreviewMeta,
        status: vfxStatus,
        rafId: vfxRafId,
      }, error));
      vfxBankVersion += 1;
      stageFrameCache.clear();
      drawVfxPreview();
      if (vfxBindButton) {
        vfxBindButton.disabled = true;
        vfxBindButton.dataset.vfxId = '';
      }
      if (state) renderAll();
      setVfxBinderStatus({ type: 'message', message: 'VFX bank unavailable — bindings list remains editable.' });
    }
  };
  const trimSpriteToOpaque = (sprite) => {
    let x0 = sprite.width, y0 = sprite.height, x1 = -1, y1 = -1;
    for (let y = 0; y < sprite.height; y += 1) {
      for (let x = 0; x < sprite.width; x += 1) {
        if (sprite.rgba[(y * sprite.width + x) * 4 + 3] < 128) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    if (x1 < x0) return sprite;
    const width = x1 - x0 + 1;
    const height = y1 - y0 + 1;
    const rgba = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const s = ((y0 + y) * sprite.width + (x0 + x)) * 4;
        rgba.set(sprite.rgba.subarray(s, s + 4), (y * width + x) * 4);
      }
    }
    return { width, height, rgba };
  };

  const combatClosedFolds = new Set();
  let lockedDrawerOpen = false;

  const onLoadoutChanged = (slotId) => {
    bumpComposition();
    buildActions();
    renderWardrobeGroups();
    if (state.slot === slotId || (slotId === 'hand_R' && state.slot === 'weapon')) {
      state.target = currentGear() ? 'item' : 'slot';
    } else if (state.slot === 'hair_top') {
      state.target = 'hair';
    }
    normalizeTargetState();
    if (state.tab === 'slots') buildEditorControls();
    renderAll();
  };

  const revealAction = (id) => {
    const taxonomy = inferViewerActionTaxonomy(id, bundle.actions[id]);
    if (taxonomy.combo) {
      const comboKey = `combo:${taxonomy.combo.group}`;
      openActionGroups.add(comboKey);
      combatClosedFolds.delete(comboKey);
    }
    if (taxonomy.socialGroup) openActionGroups.add(`social:${taxonomy.socialGroup}`);
  };

  const syncCombatSelects = () => {
    for (const select of actionTabs?.querySelectorAll('[data-combat-slot]') ?? []) {
      select.value = state.loadout[select.dataset.combatSlot] ?? '';
    }
  };

  const equipSlotItem = (slotId, itemId) => {
    if (!state || !bundle) return;
    let nextLoadout;
    try {
      nextLoadout = assignEquipmentSlot(bundle, state.loadout, slotId, itemId ?? null);
    } catch {
      syncEquipmentUi();
      renderWardrobeGroups();
      syncCombatSelects();
      return;
    }
    const changed = Object.keys(nextLoadout).some((key) => (nextLoadout[key] ?? null) !== (state.loadout[key] ?? null));
    state.loadout = nextLoadout;
    if (slotId === 'hand_R') state.legacyCarryItemId = null;
    if (state.legacyCarryItemId !== null && state.loadout.hand_R !== state.legacyCarryItemId) state.legacyCarryItemId = null;
    const nextActionId = nextActionForLoadout(bundle, state.action, state.loadout);
    if (nextActionId !== state.action && bundle.actions[nextActionId]) {
      applyAction(nextActionId);
      revealAction(nextActionId);
      refreshActionUi();
    }
    if (!changed) {
      syncEquipmentUi();
      renderWardrobeGroups();
      syncCombatSelects();
      return;
    }
    onLoadoutChanged(slotId);
  };

  const equipLegacyWeapon = (id) => {
    const schema = resolveSlotSchema(bundle);
    const targetSlot = schema.equipmentSlots.some((spec) => spec.id === 'hand_R')
      ? 'hand_R'
      : (schemaHasSlot(bundle, 'weapon_float') ? 'weapon_float' : null);
    if (!targetSlot) return;
    let nextLoadout;
    try {
      nextLoadout = assignEquipmentSlot(bundle, state.loadout, targetSlot, id ?? null);
    } catch {
      syncEquipmentUi();
      renderWardrobeGroups();
      syncCombatSelects();
      return;
    }
    state.loadout = nextLoadout;
    state.legacyCarryItemId = targetSlot === 'hand_R' ? (id ?? null) : null;
    const nextActionId = nextActionForLoadout(bundle, state.action, state.loadout);
    if (nextActionId !== state.action && bundle.actions[nextActionId]) {
      applyAction(nextActionId);
      revealAction(nextActionId);
      refreshActionUi();
    }
    onLoadoutChanged(targetSlot);
  };

  const syncOutfitSubtitle = () => {
    const group = outfitList?.closest('.group');
    const subtitleSpan = group?.querySelector('h3 span');
    if (!subtitleSpan) return;
    const activeInfo = state.outfit !== 'none' ? bundle.outfits?.[state.outfit] : undefined;
    subtitleSpan.textContent = outfitComposition(activeInfo) === 'complete'
      ? 'Complete skin · baked body + hair'
      : 'Z3 · live clothing layer';
  };

  const renderOutfitGroup = () => {
    if (!outfitList) return;
    const hasOutfits = Object.keys(bundle.outfits ?? {}).length > 0;
    const group = outfitList.closest('.group');
    if (group) group.hidden = !hasOutfits;
    syncOutfitSubtitle();
    outfitList.replaceChildren();
    if (!hasOutfits) return;
    const buttons = new Map();
    for (const outfit of outfitCatalog) {
      const button = el('button', 'item-card');
      button.type = 'button';
      button.dataset.id = outfit.id;
      button.setAttribute('aria-pressed', String(state.outfit === outfit.id));
      const thumb = el('span', `item-thumb${outfit.id === 'none' ? ' empty' : ''}`);
      if (outfit.id === 'none') {
        thumb.textContent = '—';
      } else {
        const canvas = document.createElement('canvas');
        canvas.width = 56;
        canvas.height = 56;
        const set = currentView().outfits?.[outfit.id];
        const frame = set?.frames?.[0];
        if (set && frame) drawSpriteThumb(canvas, trimSpriteToOpaque(renderLayerSprite(frame, set, state.palette)));
        thumb.append(canvas);
      }
      button.append(thumb, el('span', 'item-label', outfit.label));
      button.addEventListener('click', () => {
        if (state.outfit === outfit.id) return;
        state.outfit = outfit.id;
        for (const [id, node] of buttons) node.setAttribute('aria-pressed', String(id === outfit.id));
        syncOutfitSubtitle();
        bumpComposition();
        renderWardrobeGroups();
        renderAll();
      });
      buttons.set(outfit.id, button);
      outfitList.append(button);
    }
  };

  const renderWardrobeGroups = () => {
    if (!state || !bundle) return;
    const models = new Map(wardrobeSlotModels(bundle, state.loadout).map((model) => [model.slotId, model]));
    const groupDefs = [
      { slotId: 'hand_R', group: weaponGroup, list: weaponList },
      { slotId: 'hand_L', group: offHandGroup, list: offHandList, lockNote: offHandLockNote },
      { slotId: 'weapon_float', group: floatWeaponGroup, list: floatWeaponList },
      { slotId: 'back', group: backGroup, list: backList },
      { slotId: 'headgear', group: hatGroup, list: hatList },
    ];
    for (const { slotId, group, list, lockNote } of groupDefs) {
      if (!group || !list) continue;
      const model = models.get(slotId);
      const visible = Boolean(model?.visible);
      group.hidden = !visible;
      group.dataset.slot = slotId;
      group.dataset.locked = String(Boolean(model?.locked));
      if (!visible) {
        list.replaceChildren();
        continue;
      }
      group.dataset.suppressed = String(slotId === 'headgear' && outfitHeadgearSuppressed());
      const heading = group.querySelector('h3');
      if (heading) {
        heading.replaceChildren(document.createTextNode(`${model.label} `), el('span', undefined, model.socket));
      }
      list.setAttribute('aria-label', model.label);
      if (lockNote) {
        lockNote.hidden = !model.locked;
        lockNote.textContent = model.lockReason;
      }
      list.replaceChildren();
      const cards = [{ id: null, label: model.emptyLabel, gear: null }, ...model.items];
      for (const item of cards) {
        const button = el('button', 'item-card');
        button.type = 'button';
        button.dataset.id = item.id ?? 'none';
        button.dataset.slot = slotId;
        button.setAttribute('aria-pressed', String((state.loadout[slotId] ?? null) === item.id));
        if (model.locked) {
          button.disabled = true;
          button.title = model.lockReason;
        }
        const thumb = el('span', `item-thumb${item.gear ? '' : ' empty'}`);
        if (item.gear) {
          const canvas = document.createElement('canvas');
          canvas.width = 56;
          canvas.height = 56;
          drawGearThumb(canvas, item.gear, state.palette);
          thumb.append(canvas);
        } else {
          thumb.textContent = '—';
        }
        button.append(thumb, el('span', 'item-label', item.label));
        button.addEventListener('click', () => equipSlotItem(slotId, item.id));
        list.append(button);
      }
    }
    const suppressed = outfitHeadgearSuppressed();
    if (wardrobeSuppressionBadge) {
      wardrobeSuppressionBadge.hidden = !suppressed;
      wardrobeSuppressionBadge.textContent = 'Suppressed by helmeted outfit';
    }
  };

  const refreshPaletteThumbs = () => {
    renderWardrobeGroups();
    renderOutfitGroup();
  };

  const syncWeaponQuickJump = (quickJump) => {
    if (!weaponQuickJump) return;
    weaponQuickJump.hidden = !quickJump;
    weaponQuickJump.dataset.action = quickJump?.id ?? '';
    weaponQuickJump.textContent = quickJump?.text ?? '';
    if (quickJump) weaponQuickJump.setAttribute('aria-label', `Try action ${quickJump.label}`);
    else weaponQuickJump.removeAttribute('aria-label');
  };

  const applyAction = (id) => {
    if (state.action !== id) setVfxBinderStatus({ type: 'action' });
    state.action = id;
    state.frame = 0;
    const nextAction = bundle.actions[id];
    if (nextAction?.directions) {
      const change = resolveDirectionChange(nextAction, state.dir, state.dir);
      state.dir = change.accepted ? change.dir : defaultDirectionForAction(nextAction, state.dir);
    }
    syncPalettePreset();
  };

  const refreshActionUi = () => {
    syncHeader();
    buildDirectionControl();
    buildPalettes();
    buildTimeline();
    refreshPaletteThumbs();
  };

  const selectAction = (id) => {
    applyAction(id);
    revealAction(id);
    refreshActionUi();
    buildActions();
    if (state.tab === 'slots') buildEditorControls();
    setPlaying(true);
    renderAll();
  };

  const buildActions = () => {
    const active = document.activeElement;
    let focusKey;
    let focusValue;
    if (active instanceof HTMLElement && actionTabs.contains(active)) {
      for (const key of ['action', 'primaryAction', 'weaponClass', 'socialGroup', 'comboGroup', 'combatSlot']) {
        if (active.dataset[key] === undefined) continue;
        focusKey = key;
        focusValue = active.dataset[key];
        break;
      }
    }
    actionTabs.replaceChildren();
    const deck = buildActionDeckModel(bundle);
    const taxonomies = new Map(Object.entries(bundle.actions).map(([id, action]) => [id, inferViewerActionTaxonomy(id, action)]));
    const activeCategory = taxonomies.get(state.action)?.category ?? deck.categories[0]?.id;
    const weaponAffordance = weaponActionAffordance(bundle, primaryLoadoutWeaponId(), state.action);
    const matchingIds = new Set(weaponAffordance.matchingActionIds);
    const combatModel = combatLoadoutModel(bundle, state.loadout);
    const unlockedCombatById = new Map(combatModel.unlockedActions.map((entry) => [entry.id, entry]));
    const primary = el('div', 'action-primary');
    const secondary = el('div', 'action-secondary');
    const appendAction = (container, { id, label }, badgeText = null, matchedSlots = null) => {
      const taxonomy = taxonomies.get(id);
      const weaponMatch = taxonomy.category === 'combat' && matchingIds.has(id);
      const button = el('button', badgeText !== null ? (weaponMatch ? 'combat-action-btn weapon-match' : 'combat-action-btn') : (weaponMatch ? 'weapon-match' : undefined));
      button.type = 'button';
      button.dataset.action = id;
      if (taxonomy.category === 'combat') {
        button.dataset.weaponClass = taxonomy.weaponClass;
        if (weaponMatch) button.dataset.weaponMatch = 'true';
      }
      if (badgeText !== null) {
        button.dataset.unlocked = 'true';
        if (matchedSlots) button.dataset.matchedSlots = matchedSlots.join(',');
        button.append(el('span', 'combat-action-label', label), document.createTextNode(' '));
        const badge = el('span', 'combat-slot-badge', badgeText);
        button.append(badge);
      } else {
        button.append(document.createTextNode(label));
      }
      if (id.endsWith('_stk')) {
        const badge = el('span', 'action-sticker-badge');
        badge.title = 'Sticker variant';
        badge.setAttribute('role', 'img');
        badge.setAttribute('aria-label', 'Sticker variant');
        button.append(badge);
      }
      button.setAttribute('aria-pressed', String(state.action === id));
      button.addEventListener('click', () => selectAction(id));
      container.append(button);
    };

    for (const category of deck.categories) {
      const button = el('button', 'action-category', titleCase(category.id));
      button.type = 'button';
      button.dataset.primaryAction = category.id;
      button.setAttribute('aria-pressed', String(activeCategory === category.id));
      button.addEventListener('click', () => {
        if (activeCategory === category.id) return;
        const id = category.id === 'combat'
          ? (firstUnlockedCombatActionId(bundle, state.loadout) ?? category.actions[0].id)
          : category.actions[0].id;
        if (id) selectAction(id);
      });
      primary.append(button);
      if (category.id !== activeCategory) continue;

      if (category.id === 'combat') {
        if (combatModel.fields.length > 0 && (combatModel.lockedCount > 0 || combatModel.hasWeaponGatedCombat)) {
          const bar = el('div', 'combat-loadout-bar');
          bar.id = 'combat-loadout-bar';
          bar.append(el('div', 'combat-loadout-title', 'Combat Loadout'));
          const fields = el('div', 'combat-loadout-fields');
          for (const field of combatModel.fields) {
            const label = el('label', 'combat-loadout-field');
            label.dataset.slot = field.slotId;
            label.append(el('span', undefined, field.label));
            const select = document.createElement('select');
            select.dataset.combatSlot = field.slotId;
            select.setAttribute('aria-label', field.label);
            for (const option of field.options) select.append(new Option(option.label, option.value));
            select.value = field.value ?? '';
            select.addEventListener('change', () => equipSlotItem(field.slotId, select.value || null));
            label.append(select);
            fields.append(label);
          }
          bar.append(fields);
          secondary.append(bar);
        }

        const tree = el('div', 'action-tree');
        tree.dataset.unlockedOnly = 'true';
        for (const family of buildCombatActionTree(bundle)) {
          const combos = family.combos
            .map((combo) => ({ ...combo, actions: combo.actions.filter((action) => unlockedCombatById.has(action.id)) }))
            .filter((combo) => combo.actions.length > 0);
          const looseActions = family.actions.filter((action) => unlockedCombatById.has(action.id));
          if (!combos.length && !looseActions.length) continue;
          const section = el('section', 'action-family');
          section.dataset.weaponFamily = family.id;
          section.append(el('div', 'action-family-title', family.label));
          for (const combo of combos) {
            const key = `combo:${combo.id}`;
            const details = el('details', 'action-fold');
            details.open = !combatClosedFolds.has(key);
            const summary = el('summary', 'action-fold-toggle', `${titleCase(combo.id)} Combo`);
            summary.dataset.comboGroup = combo.id;
            details.addEventListener('toggle', () => {
              if (details.open) combatClosedFolds.delete(key);
              else combatClosedFolds.add(key);
            });
            const members = el('div', 'action-fold-actions');
            for (const action of combo.actions) {
              const modelAction = unlockedCombatById.get(action.id);
              appendAction(members, action, modelAction?.badge ?? null, modelAction?.matchedBySlots);
            }
            details.append(summary, members);
            section.append(details);
          }
          if (looseActions.length) {
            const actions = el('div', 'action-tree-actions');
            for (const action of looseActions) {
              const modelAction = unlockedCombatById.get(action.id);
              appendAction(actions, action, modelAction?.badge ?? null, modelAction?.matchedBySlots);
            }
            section.append(actions);
          }
          tree.append(section);
        }
        secondary.append(tree);
        if (combatModel.unlockedActions.length === 0) {
          secondary.append(el('p', 'vfx-bindings-empty', 'No unlocked combat actions for this loadout.'));
        }

        if (combatModel.lockedCount > 0) {
          const drawer = el('details', 'locked-actions-drawer');
          drawer.id = 'locked-actions-drawer';
          drawer.open = lockedDrawerOpen;
          drawer.dataset.lockedCount = String(combatModel.lockedCount);
          const summary = el('summary', 'locked-actions-summary', `Show locked actions (${combatModel.lockedCount})`);
          drawer.append(summary);
          drawer.addEventListener('toggle', () => { lockedDrawerOpen = drawer.open; });
          const list = el('div', 'locked-actions-list');
          for (const locked of combatModel.lockedActions) {
            const row = el('div', 'locked-action-item');
            row.dataset.action = locked.id;
            row.title = locked.missingReason;
            row.append(
              el('span', 'locked-action-name', locked.label),
              el('span', 'locked-action-reason', locked.missingReason),
            );
            list.append(row);
          }
          drawer.append(list);
          secondary.append(drawer);
        }
        continue;
      }

      const groupedIds = new Set();
      for (const group of deck.groups) {
        if ((group.kind === 'social') !== (category.id === 'social')) continue;
        if (group.kind === 'combo' && category.id !== 'combat') continue;
        const actions = group.actions;
        if (!actions.length) continue;
        for (const { id } of group.actions) groupedIds.add(id);
        const key = `${group.kind}:${group.id}`;
        const details = el('details', 'action-fold');
        details.open = openActionGroups.has(key);
        const summary = el('summary', 'action-fold-toggle', `${titleCase(group.id)}${group.kind === 'combo' ? ' Combo' : ''}`);
        if (group.kind === 'social') summary.dataset.socialGroup = group.id;
        else summary.dataset.comboGroup = group.id;
        details.addEventListener('toggle', () => {
          if (details.open) openActionGroups.add(key);
          else openActionGroups.delete(key);
        });
        const members = el('div', 'action-fold-actions');
        for (const action of actions) appendAction(members, action);
        details.append(summary, members);
        secondary.append(details);
      }
      for (const action of category.actions) {
        if (groupedIds.has(action.id)) continue;
        appendAction(secondary, action);
      }
    }
    actionTabs.append(primary, secondary);
    syncWeaponQuickJump(weaponAffordance.quickJump);
    if (focusKey) {
      const controls = [...actionTabs.querySelectorAll('button, summary, select')];
      const target = controls.find((control) => control.dataset[focusKey] === focusValue)
        ?? controls.find((control) => control.dataset.action === state.action)
        ?? controls.find((control) => control.dataset.primaryAction === activeCategory);
      target?.focus();
    }
  };

  const buildPalettes = () => {
    paletteList.replaceChildren();
    const baseStrip = currentView().strip;
    const visiblePresets = filterPalettePresets(palettePresets, paletteQuery);
    if (paletteEmpty) paletteEmpty.hidden = visiblePresets.length > 0;
    const buttons = new Map();
    for (const preset of visiblePresets) {
      const button = el('button', 'palette-btn');
      button.type = 'button';
      button.dataset.palette = preset;
      button.setAttribute('aria-pressed', String(state.palette === preset));
      const swatches = el('span', 'swatch-row');
      const colors = baseStrip.luts[preset] ?? baseStrip.palette;
      for (const color of colors) {
        const chip = el('span');
        chip.style.background = `rgb(${color[0]} ${color[1]} ${color[2]})`;
        swatches.append(chip);
      }
      const copy = el('span');
      copy.append(el('span', 'palette-name', preset.charAt(0).toUpperCase() + preset.slice(1)), el('span', 'palette-sub', PALETTE_COPY[preset] ?? 'lut preset'));
      button.append(swatches, copy);
      button.addEventListener('click', () => {
        if (state.palette === preset) return;
        state.palette = preset;
        for (const [key, node] of buttons) node.setAttribute('aria-pressed', String(key === preset));
        bumpComposition();
        refreshPaletteThumbs();
        renderAll();
      });
      buttons.set(preset, button);
      paletteList.append(button);
    }
  };

  const buildZoom = () => {
    zoomList.replaceChildren();
    for (const zoom of zoomPresetsForCell(cell)) {
      const button = el('button', undefined, `${zoom}×`);
      button.type = 'button';
      button.dataset.zoom = String(zoom);
      button.setAttribute('aria-pressed', String(state.zoom === zoom));
      button.addEventListener('click', () => {
        state.zoom = zoom;
        for (const node of zoomList.children) node.setAttribute('aria-pressed', String(node.dataset.zoom === String(zoom)));
        renderAll();
      });
      zoomList.append(button);
    }
  };

  const bumpComposition = () => {
    composeVersion += 1;
  };

  // --- Slot Editor ---------------------------------------------------------

  function normalizeTargetState() {
    const hasHair = supportsHairCalibration(bundle);
    if (state.slot === 'hair_top' && !hasHair) {
      state.slot = visibleSlotEditorChoices(bundle)[0]?.id ?? '';
      state.target = currentGear() ? 'item' : 'slot';
      return;
    }
    if (state.slot === 'hair_top') {
      state.target = 'hair';
      return;
    }
    if (state.target === 'hair') state.target = currentGear() ? 'item' : 'slot';
    else if (state.target === 'item' && !currentGear()) state.target = 'slot';
    else if (state.target !== 'slot' && state.target !== 'item') state.target = defaultTargetForSlot();
  }

  function activeTarget() {
    normalizeTargetState();
    return state.target;
  }

  function editorSlotContext() {
    if (!state.slot) return null;
    if (state.slot === 'hair_top') return { slotId: 'hair_top', socketId: 'head_top', overrideSlotId: 'hair_top', carry: null };
    const mapped = state.slot === 'weapon' ? 'hand_R' : state.slot;
    const spec = resolveSlotSchema(bundle).equipmentSlots.find((entry) => entry.id === mapped);
    let socketId = spec?.socket ?? SLOT_SOCKET[mapped] ?? 'head_top';
    let overrideSlotId = state.slot === 'weapon' ? 'weapon' : mapped;
    let carry = null;
    const gear = currentGear(mapped);
    const rSchema = resolveSlotSchema(bundle);
    if (mapped === 'hand_R' && gear && !state.loadout.weapon_float && rSchema.primaryWeaponSlot === 'hand_R' && state.legacyCarryItemId === gear.id) {
      carry = weaponCarryMode(gear.id, state.action, state.overrides);
      socketId = carrySocket(carry);
      overrideSlotId = carrySlot(carry);
    }
    return { slotId: mapped, socketId, overrideSlotId, carry };
  }

  function editorSlotId() {
    return editorSlotContext()?.overrideSlotId ?? '';
  }

  function editorSocketId() {
    return editorSlotContext()?.socketId ?? '';
  }

  function overrideEntryForTarget() {
    if (!state.slot) return null;
    const target = activeTarget();
    if (target === 'item') {
      const gear = currentGear();
      return gear ? (state.overrides.items?.[gear.id] ?? null) : null;
    }
    const slotId = target === 'hair' ? 'hair_top' : editorSlotId();
    if (!slotId) return null;
    return state.overrides.slots?.[slotId] ?? null;
  }

  function ensureOverrideEntry() {
    if (!state.slot) return null;
    const target = activeTarget();
    if (target === 'item') {
      const gear = currentGear();
      if (!gear) return null;
      state.overrides.items ??= {};
      const entry = state.overrides.items[gear.id] ?? {};
      state.overrides.items[gear.id] = entry;
      return entry;
    }
    const slotId = target === 'hair' ? 'hair_top' : editorSlotId();
    if (!slotId) return null;
    state.overrides.slots ??= {};
    const entry = state.overrides.slots[slotId] ?? {};
    state.overrides.slots[slotId] = entry;
    return entry;
  }

  function currentOverridesForDisplay() {
    if (!state.slot) {
      return {
        'offset.x': 0,
        'offset.y': 0,
        'anchor.x': 0,
        'anchor.y': 0,
        rotationDeg: 0,
        scale: 1,
        dx: 0,
        dy: 0,
        angleDeg: 0,
        layer: 'front',
      };
    }
    const target = activeTarget();
    const slotId = target === 'hair' ? 'hair_top' : editorSlotId();
    const gear = slotId === 'hair_top' ? null : currentGear();
    const socket = currentSocket(editorSocketId());
    return slotDisplayOverrideValues({
      target,
      slotId,
      scope: state.scope,
      overrides: state.overrides,
      itemEntry: target === 'item' ? overrideEntryForTarget() : null,
      actionId: state.action,
      frameIndex: state.frame,
      baseAnchor: slotId === 'hair_top' ? { x: 0, y: 0 } : (gear?.anchor ?? { x: 0, y: 0 }),
      baseLayer: socket?.layer ?? 'front',
    });
  }

  function setOverrideValue(field, value) {
    const entry = ensureOverrideEntry();
    if (!entry) return;
    if (state.scope === 'all') {
      const all = entry.all ?? {};
      entry.all = all;
      if (field.startsWith('offset.')) {
        all.offset ??= {};
        all.offset[field.slice('offset.'.length)] = value;
      } else if (field.startsWith('anchor.')) {
        all.anchor ??= {};
        all.anchor[field.slice('anchor.'.length)] = value;
      } else {
        all[field] = value;
      }
    } else {
      entry.frames ??= {};
      entry.frames[state.action] ??= {};
      const frame = entry.frames[state.action][String(state.frame)] ?? {};
      entry.frames[state.action][String(state.frame)] = frame;
      frame[field] = value;
    }
    bumpComposition();
    renderAll();
  }

  function updateSaveUi() {
    const normalized = JSON.stringify(compactOverrides(state.overrides));
    const baseline = JSON.stringify(compactOverrides(state.baselineOverrides));
    const dirty = normalized !== baseline;
    slotSave.disabled = !state.slot || !state.saveEnabled || !dirty;
    slotReset.disabled = !state.slot || !dirty;
    slotSave.textContent = 'Save';
    if (state.apiStatus === 'error') {
      slotBadge.textContent = 'error';
      slotBadge.title = state.apiError || 'Slot API error';
    } else if (state.saveEnabled) {
      slotBadge.textContent = dirty ? 'unsaved' : 'live';
      slotBadge.title = 'Loopback save enabled via preview --slots-file';
    } else {
      slotBadge.textContent = 'read-only';
      slotBadge.title = 'Read-only preview: restart pxs-gen preview with --slots-file <path> to enable Save';
    }
  }

  function updateScopeNote() {
    const action = currentAction();
    scopeNote.textContent = scopeNoteCopy(state.scope, {
      actionCount: Object.keys(bundle.actions).length,
      actionId: state.action,
      frameIndex: state.frame,
      frameTotal: frameCount(),
      frameDurationMs: action.frameDurationMs,
    });
  }

  function updateEditorHelp() {
    if (!state.slot) {
      if (equipmentStatus) equipmentStatus.textContent = 'No editable slots on this rig.';
      slotHelp.textContent = 'No editable slots on this rig.';
      return;
    }
    const target = activeTarget();
    const gear = currentGear();
    const socketName = editorSocketId();
    const effectiveSlot = editorSlotId();
    let targetText;
    if (target === 'item' && gear) targetText = `items.${gear.id} (${gear.label} · ${socketName})`;
    else if (target === 'hair') targetText = `slots.hair_top (${hairStatusText()})`;
    else targetText = `slots.${effectiveSlot} · Slot Base (${socketName})${gear ? ` → ${gear.label}` : ''}`;
    if (equipmentStatus) {
      equipmentStatus.textContent = equipStatusText(target, gear, socketName);
    }
    slotHelp.textContent = `${targetText} · Arrow nudge ±1px, Shift ±5px · Save requires preview --slots-file on 127.0.0.1 loopback.`;
  }

  function equipStatusText(target = activeTarget(), gear = currentGear(), socketName = editorSocketId()) {
    if (!state.slot) return 'No editable slots on this rig.';
    return equipmentStatusCopy({
      slotId: state.slot,
      gearLabel: gear ? gear.label : null,
      target: target === 'hair' ? 'hair' : target,
      socketId: socketName,
      bareLabel: state.slot === 'headgear' ? 'Bare head' : (state.slot === 'hand_R' || state.slot === 'hand_L' || state.slot === 'weapon' ? 'Bare hand' : 'None'),
      noGearLabel: state.slot === 'headgear' ? 'no headgear equipped' : (state.slot === 'hand_R' || state.slot === 'hand_L' || state.slot === 'weapon' ? 'no weapon equipped' : 'no item equipped'),
    });
  }

  function buildSlotSelectorButtons() {
    if (!slotSelector || !bundle) return;
    const choices = visibleSlotEditorChoices(bundle);
    const field = slotSelector.closest('.editor-field');
    if (field) field.hidden = choices.length === 0;
    slotSelector.replaceChildren();
    for (const choice of choices) {
      const button = el('button', undefined, choice.label);
      button.type = 'button';
      button.dataset.slot = choice.id;
      button.title = `${choice.label} (${choice.socket})`;
      button.setAttribute('aria-pressed', String(state.slot === choice.id));
      button.addEventListener('click', () => {
        if (state.slot === choice.id) return;
        state.slot = choice.id;
        state.target = defaultTargetForSlot();
        bumpComposition();
        buildEditorControls();
        renderAll();
      });
      slotSelector.append(button);
    }
  }

  function renderEquipmentOptions() {
    if (!equipmentWeapon || !equipmentHeadgear || !bundle) return;
    const handRItems = slotGearPoolFor('hand_R');
    const handRAvailable = schemaHasSlot(bundle, 'hand_R') && handRItems.length > 0;
    if (equipmentWeaponPick) equipmentWeaponPick.hidden = !handRAvailable;
    if (equipmentWeaponLabel) equipmentWeaponLabel.textContent = 'Main Hand (R)';
    equipmentWeapon.setAttribute('aria-label', handRAvailable ? 'Main Hand (R)' : 'Weapon');
    equipmentWeapon.replaceChildren(new Option(handRAvailable ? 'Bare hand' : 'None', ''));
    for (const gear of handRItems) equipmentWeapon.append(new Option(gear.label ?? gear.id, gear.id));

    const compatibleHats = slotGearPool(bundle, { id: 'headgear', kind: 'hat' });
    equipmentHeadgear.replaceChildren(new Option('Bare head', ''));
    for (const gear of compatibleHats) equipmentHeadgear.append(new Option(gear.label ?? gear.id, gear.id));
    const headgearAvailable = schemaHasSlot(bundle, 'headgear') && compatibleHats.length > 0;
    if (equipmentHeadgearPick) equipmentHeadgearPick.hidden = !headgearAvailable;
    syncHeadgearPicker(equipmentHeadgear, bundle);

    let anyExtraVisible = false;
    if (equipmentPicks) {
      for (const node of equipmentPicks.querySelectorAll('[data-extra-equipment-pick]')) node.remove();
      const models = wardrobeSlotModels(bundle, state.loadout);
      for (const model of models) {
        if (model.slotId === 'hand_R' || model.slotId === 'headgear' || !model.visible) continue;
        anyExtraVisible = true;
        const pick = el('label', 'equipment-pick');
        pick.dataset.extraEquipmentPick = model.slotId;
        const inputId = `equipment-slot-${model.slotId.toLowerCase().replace(/_/g, '-')}`;
        pick.htmlFor = inputId;
        pick.append(el('span', undefined, model.label));
        const select = document.createElement('select');
        select.id = inputId;
        select.dataset.equipmentSlot = model.slotId;
        select.setAttribute('aria-label', model.label);
        select.append(new Option(model.emptyLabel, ''));
        for (const item of model.items) select.append(new Option(item.label, item.id));
        select.addEventListener('change', () => equipSlotItem(model.slotId, select.value || null));
        pick.append(select);
        equipmentPicks.append(pick);
      }
    }
    const equipmentControls = byId('equipment-controls');
    if (equipmentControls) {
      equipmentControls.hidden = !handRAvailable && !headgearAvailable && !anyExtraVisible;
    }
    syncEquipmentUi();
  }

  function slotGearPoolFor(slotId) {
    return slotGearPool(bundle, { id: slotId, kind: 'weapon' });
  }

  function syncEquipmentUi() {
    if (!state || !bundle) return;
    if (equipmentWeapon) equipmentWeapon.value = state.loadout.hand_R ?? '';
    if (equipmentHeadgear) equipmentHeadgear.value = state.loadout.headgear ?? '';
    for (const select of equipmentPicks?.querySelectorAll('[data-equipment-slot]') ?? []) {
      select.value = state.loadout[select.dataset.equipmentSlot] ?? '';
    }
    for (const button of slotSelector.querySelectorAll('[data-slot]')) {
      button.setAttribute('aria-pressed', String(button.dataset.slot === state.slot));
    }
    if (equipmentStatus) equipmentStatus.textContent = equipStatusText();
    const suppressed = outfitHeadgearSuppressed();
    if (editorSuppressionBadge) {
      editorSuppressionBadge.hidden = !suppressed;
      editorSuppressionBadge.textContent = 'Suppressed by helmeted outfit';
    }
  }

  function updateLayerButtons(layerValue) {
    for (const button of slotEditor.querySelectorAll('[data-layer-value]')) {
      button.setAttribute('aria-pressed', String(button.dataset.layerValue === layerValue));
    }
  }

  function syncEditorValues() {
    const values = currentOverridesForDisplay();
    for (const [field, control] of editorControls) {
      const value = values[field];
      if (value === undefined) continue;
      control.range.value = String(value);
      if (document.activeElement !== control.number) control.number.value = String(value);
    }
    updateLayerButtons(values.layer);
    updateScopeNote();
    updateEditorHelp();
  }

  function buildEditorControls() {
    normalizeTargetState();
    const gear = currentGear();
    const socketName = editorSocketId();
    buildSlotSelectorButtons();
    const showHairTarget = supportsHairCalibration(bundle);
    if (!state.slot) {
      slotControls.replaceChildren();
      slotAdvancedControls.replaceChildren();
      editorControls = new Map();
      if (hairModeField) hairModeField.hidden = true;
      if (carryModeField) carryModeField.hidden = true;
      for (const button of targetSelector.querySelectorAll('[data-target]')) {
        button.disabled = true;
        button.setAttribute('aria-pressed', 'false');
        if (button.dataset.target === 'hair') button.hidden = !showHairTarget;
        else button.hidden = false;
      }
      for (const button of scopeSelector.querySelectorAll('[data-scope]')) {
        button.disabled = true;
      }
      if (slotCopy) slotCopy.disabled = true;
      if (slotDownload) slotDownload.disabled = true;
      if (slotReset) slotReset.disabled = true;
      if (slotSave) slotSave.disabled = true;
      updateEditorHelp();
      return;
    }
    for (const button of scopeSelector.querySelectorAll('[data-scope]')) {
      button.disabled = false;
    }
    if (slotCopy) slotCopy.disabled = false;
    if (slotDownload) slotDownload.disabled = false;
    for (const button of targetSelector.querySelectorAll('[data-target]')) {
      const target = button.dataset.target;
      if (target === 'item') {
        button.textContent = `Item: ${gear ? gear.label : '—'}`;
        button.disabled = state.slot === 'hair_top' || !gear;
        button.hidden = false;
      } else if (target === 'slot') {
        button.textContent = `Slot Base: ${state.slot === 'hair_top' ? 'head_top' : socketName}`;
        button.disabled = state.slot === 'hair_top';
        button.hidden = false;
      } else {
        button.textContent = 'Hair top';
        button.disabled = !showHairTarget;
        button.hidden = !showHairTarget;
      }
      button.setAttribute('aria-pressed', String(target === state.target));
    }
    for (const button of scopeSelector.querySelectorAll('[data-scope]')) {
      button.setAttribute('aria-pressed', String(button.dataset.scope === state.scope));
    }
    const showHairMode = state.slot === 'headgear' && activeTarget() === 'item' && Boolean(gear);
    if (hairModeField) hairModeField.hidden = !showHairMode;
    if (hairModeSelector) {
      const mode = currentHairMode() ?? 'hat';
      for (const button of hairModeSelector.querySelectorAll('[data-hair-mode]')) {
        button.setAttribute('aria-pressed', String(button.dataset.hairMode === mode));
      }
    }
    const showCarryMode = supportsCarryMode(bundle)
      && (state.slot === 'hand_R' || state.slot === 'weapon' || state.slot === 'weapon_float')
      && activeTarget() === 'item' && Boolean(gear) && gear.kind === 'weapon';
    if (carryModeField) carryModeField.hidden = !showCarryMode;
    if (carryModeSelector) {
      const carry = weaponCarryMode(gear?.id, state.action, state.overrides);
      for (const button of carryModeSelector.querySelectorAll('[data-carry-mode]')) {
        button.setAttribute('aria-pressed', String(button.dataset.carryMode === carry));
      }
    }
    slotControls.replaceChildren();
    slotAdvancedControls.replaceChildren();
    editorControls = new Map();
    const advancedKeys = new Set(['anchor.x', 'anchor.y', 'scale']);

    const fields = state.scope === 'all'
      ? [
        { key: 'offset.x', label: 'Position X', min: -32, max: 32, step: 1, unit: 'px' },
        { key: 'offset.y', label: 'Position Y', min: -32, max: 32, step: 1, unit: 'px' },
        { key: 'anchor.x', label: 'Anchor X', min: -64, max: 64, step: 1, unit: 'px' },
        { key: 'anchor.y', label: 'Anchor Y', min: -64, max: 64, step: 1, unit: 'px' },
        { key: 'rotationDeg', label: 'Angle', min: -180, max: 180, step: 1, unit: '°' },
        { key: 'scale', label: 'Scale', min: 0.25, max: 2, step: 0.05, unit: '×' },
      ]
      : [
        { key: 'dx', label: 'Position X (frame)', min: -32, max: 32, step: 1, unit: 'px' },
        { key: 'dy', label: 'Position Y (frame)', min: -32, max: 32, step: 1, unit: 'px' },
        { key: 'angleDeg', label: 'Angle (frame)', min: -180, max: 180, step: 1, unit: '°' },
      ];
    const values = currentOverridesForDisplay();
    for (const field of fields) {
      const row = el('div', 'control-row');
      const head = el('div', 'control-head');
      const label = el('label', undefined, field.label);
      const id = `slot-control-${field.key.replace('.', '-')}`;
      label.htmlFor = id;
      head.append(label, el('span', 'micro', field.unit));
      const inputs = el('div', 'control-inputs');
      const range = document.createElement('input');
      range.type = 'range';
      range.id = id;
      range.min = String(field.min);
      range.max = String(field.max);
      range.step = String(field.step);
      range.value = String(values[field.key] ?? 0);
      range.dataset.slotControl = field.key;
      range.setAttribute('aria-label', field.label);
      const number = document.createElement('input');
      number.type = 'number';
      number.className = 'num-input';
      number.min = String(field.min);
      number.max = String(field.max);
      number.step = String(field.step);
      number.value = String(values[field.key] ?? 0);
      number.dataset.slotControl = field.key;
      number.setAttribute('aria-label', `${field.label} numeric`);
      const clamp = (v) => Math.round(Math.min(field.max, Math.max(field.min, v)) / field.step) * field.step;
      range.addEventListener('input', () => {
        const value = clamp(Number(range.value));
        number.value = String(Number(value.toFixed(2)));
        setOverrideValue(field.key, Number(value.toFixed(2)));
      });
      number.addEventListener('input', () => {
        if (number.value.trim() === '') return;
        const raw = Number(number.value);
        if (!Number.isFinite(raw)) return;
        const value = clamp(raw);
        range.value = String(value);
        setOverrideValue(field.key, Number(value.toFixed(2)));
      });
      number.addEventListener('change', () => {
        const raw = Number(number.value);
        const value = Number.isFinite(raw) ? clamp(raw) : (values[field.key] ?? 0);
        number.value = String(Number(value.toFixed(2)));
        range.value = String(value);
        setOverrideValue(field.key, Number(value.toFixed(2)));
      });
      editorControls.set(field.key, { range, number });
      inputs.append(range, number);
      row.append(head, inputs);
      (advancedKeys.has(field.key) ? slotAdvancedControls : slotControls).append(row);
    }

    const layerRow = el('div', 'control-row layer-control');
    const layerHead = el('div', 'control-head');
    layerHead.append(el('label', undefined, 'Layer'), el('span', 'micro', 'Back / Front · Z-order'));
    const layerSeg = el('div', 'segmented editor-seg');
    layerSeg.setAttribute('role', 'group');
    layerSeg.setAttribute('aria-label', 'Layer');
    for (const layer of ['back', 'front']) {
      const button = el('button', undefined, layer === 'back' ? 'Back' : 'Front');
      button.type = 'button';
      button.dataset.layerValue = layer;
      button.setAttribute('aria-pressed', String((values.layer ?? 'front') === layer));
      button.addEventListener('click', () => {
        setOverrideValue('layer', layer);
        updateLayerButtons(layer);
      });
      layerSeg.append(button);
    }
    layerRow.append(layerHead, layerSeg);
    slotControls.append(layerRow);
    syncEditorValues();
  }

  function applyReset() {
    state.overrides = compactOverrides(cloneJson(state.baselineOverrides));
    if (rigEntry) overridesByRig[rigEntry.id] = state.overrides;
    stageFrameCache.clear();
    bumpComposition();
    buildEditorControls();
    renderAll();
    statusLine.textContent = 'Slot overrides reverted to saved baseline';
  }

  async function copyOverrides() {
    const text = JSON.stringify(compactOverrides(state.overrides));
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      // Fall back to the selection copy path below.
    }
    if (!copied) {
      try {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.append(area);
        area.select();
        copied = document.execCommand('copy');
        area.remove();
      } catch {
        copied = false;
      }
    }
    statusLine.textContent = copied
      ? `Copied ${bundle.id} slot-overrides.json · ${text.length} bytes`
      : 'Clipboard unavailable — use Download JSON instead';
  }

  function downloadOverrides() {
    const blob = new Blob([`${JSON.stringify(compactOverrides(state.overrides), null, 2)}\n`], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `${bundle.id}-slot-overrides.json`;
    link.href = url;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    statusLine.textContent = `Downloaded ${bundle.id}-slot-overrides.json`;
  }

  async function saveOverrides() {
    if (!state.saveEnabled) return;
    const requestRigId = rigEntry?.id;
    const targetState = state;
    const endpoint = slotsApiUrl(requestRigId ?? '', rigs.length > 1);
    try {
      const response = await putSlotOverrides(fetch, endpoint, targetState.overrides);
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        const issues = Array.isArray(error?.issues) ? ` (${error.issues[0]?.path ?? 'schema'}: ${error.issues[0]?.message ?? 'invalid'})` : '';
        if (state === targetState) statusLine.textContent = `Save refused (${response.status}): ${error?.message ?? 'invalid payload'}${issues}`;
        return;
      }
      const saved = await response.json();
      targetState.overrides = compactOverrides(cloneJson(saved));
      targetState.baselineOverrides = compactOverrides(cloneJson(saved));
      if (requestRigId) overridesByRig[requestRigId] = targetState.overrides;
      targetState.saveEnabled = true;
      targetState.apiStatus = 'live';
      targetState.apiError = '';
      if (state !== targetState) return;
      bumpComposition();
      buildEditorControls();
      renderAll();
      statusLine.textContent = `Saved ${bundle.id} slot-overrides · ${state.slot}`;
    } catch (error) {
      if (state === targetState) statusLine.textContent = `Save failed: ${error instanceof Error ? error.message : String(error)}`;
    }
  }

  async function loadServerOverrides() {
    if (!/^https?:$/.test(location.protocol)) return;
    const requestRigId = rigEntry?.id;
    const targetState = state;
    const endpoint = slotsApiUrl(requestRigId ?? '', rigs.length > 1);
    let response;
    try {
      response = await fetch(endpoint, { cache: 'no-store' });
    } catch (error) {
      if (rigEntry?.id !== requestRigId || state !== targetState) return;
      const message = `network error: ${error instanceof Error ? error.message : String(error)}`;
      targetState.apiStatus = 'error';
      targetState.apiError = message;
      return;
    }
    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    if (rigEntry?.id !== requestRigId || state !== targetState) return;
    if (response.ok) {
      if (body && body.schemaVersion === SLOT_SCHEMA && body.slots && typeof body.slots === 'object') {
        targetState.overrides = compactOverrides(cloneJson(body));
        targetState.baselineOverrides = compactOverrides(cloneJson(body));
        if (requestRigId) {
          overridesByRig[requestRigId] = targetState.overrides;
          slotsLoaded.add(requestRigId);
        }
        targetState.saveEnabled = true;
        targetState.apiStatus = 'live';
        targetState.apiError = '';
      } else {
        targetState.apiStatus = 'error';
        targetState.apiError = 'invalid /api/slots payload';
      }
      return;
    }
    if (response.status === 403 && body?.code === 'VIEWER_SLOTS_READ_ONLY') {
      targetState.saveEnabled = false;
      targetState.apiStatus = 'read-only';
      targetState.apiError = '';
      if (requestRigId) slotsLoaded.add(requestRigId);
      return;
    }
    const message = `${response.status} ${body?.code ?? 'HTTP_ERROR'}${body?.message ? `: ${body.message}` : ''}`;
    targetState.apiStatus = 'error';
    targetState.apiError = message;
  }

  function setTab(tab) {
    const nextTab = tab === 'slots' || tab === 'palette' ? tab : 'wardrobe';
    state.tab = nextTab;
    if (wardrobePanel) wardrobePanel.hidden = nextTab !== 'wardrobe';
    if (palettePanel) palettePanel.hidden = nextTab !== 'palette';
    slotEditor.hidden = nextTab !== 'slots';
    if (studioPanel) studioPanel.hidden = nextTab === 'slots';
    for (const button of tabButtons) {
      const active = button.dataset.tab === nextTab;
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    }
    if (nextTab === 'slots') {
      buildEditorControls();
      updateSaveUi();
    }
    writeUrl();
  }

  for (const button of tabButtons) {
    button.addEventListener('click', () => setTab(button.dataset.tab));
    button.addEventListener('keydown', (event) => {
      const nextTab = handleTabKeydown(event, tabButtons.map((tab) => tab.dataset.tab), button.dataset.tab);
      if (!nextTab) return;
      setTab(nextTab);
      tabButtons.find((tab) => tab.dataset.tab === nextTab)?.focus();
    });
  }
  paletteSearch?.addEventListener('input', () => {
    paletteQuery = paletteSearch.value;
    buildPalettes();
  });
  weaponQuickJump?.addEventListener('click', () => {
    const target = weaponQuickJump.dataset.action;
    if (target && bundle.actions[target]) selectAction(target);
  });
  equipmentWeapon?.addEventListener('change', () => {
    equipSlotItem('hand_R', equipmentWeapon.value || null);
  });
  equipmentHeadgear?.addEventListener('change', () => {
    equipSlotItem('headgear', equipmentHeadgear.value || null);
  });
  for (const button of targetSelector.querySelectorAll('[data-target]')) {
    button.addEventListener('click', () => {
      if (!state.slot || button.disabled || button.hidden || state.target === button.dataset.target) return;
      state.target = button.dataset.target;
      if (state.target === 'hair') state.slot = 'hair_top';
      bumpComposition();
      buildEditorControls();
      renderAll();
    });
  }
  for (const button of scopeSelector.querySelectorAll('[data-scope]')) {
    button.addEventListener('click', () => {
      if (state.scope === button.dataset.scope) return;
      state.scope = button.dataset.scope;
      buildEditorControls();
      renderAll();
    });
  }
  if (carryModeSelector) {
    for (const button of carryModeSelector.querySelectorAll('[data-carry-mode]')) {
      button.addEventListener('click', () => {
        const gear = currentGear(state.slot);
        const mode = button.dataset.carryMode;
        if (!gear || gear.kind !== 'weapon' || !CARRY_MODES.includes(mode)) return;
        state.overrides.items ??= {};
        const entry = state.overrides.items[gear.id] ?? {};
        entry.all ??= {};
        entry.all.carryMode = mode;
        state.overrides.items[gear.id] = entry;
        state.slot = mode === 'hand' || !schemaHasSlot(bundle, 'weapon_float') ? 'hand_R' : 'weapon_float';
        state.target = 'item';
        bumpComposition();
        buildEditorControls();
        renderAll();
      });
    }
  }
  if (hairModeSelector) {
    for (const button of hairModeSelector.querySelectorAll('[data-hair-mode]')) {
      button.addEventListener('click', () => {
        const gear = currentGear('headgear');
        const mode = button.dataset.hairMode;
        if (!gear || !HAIR_MODES.includes(mode)) return;
        state.overrides.items ??= {};
        const entry = state.overrides.items[gear.id] ?? {};
        entry.all ??= {};
        entry.all.hairMode = mode;
        delete entry.all.hidesHairTop;
        state.overrides.items[gear.id] = entry;
        bumpComposition();
        buildEditorControls();
        renderAll();
      });
    }
  }
  const syncCrosshairUi = () => {
    crosshairToggle.checked = state.crosshair;
    slotsToggle.setAttribute('aria-pressed', String(state.crosshair));
  };
  crosshairToggle.addEventListener('change', () => {
    state.crosshair = crosshairToggle.checked;
    syncCrosshairUi();
    drawStage();
    updateEditorHelp();
    writeUrl();
  });
  slotsToggle.addEventListener('click', () => {
    state.crosshair = !state.crosshair;
    syncCrosshairUi();
    drawStage();
    updateEditorHelp();
    writeUrl();
  });
  bangsToggle.addEventListener('change', () => {
    state.hairBangs = bangsToggle.checked;
    bumpComposition();
    renderAll();
  });
  backHairToggle.addEventListener('change', () => {
    state.hairBack = backHairToggle.checked;
    bumpComposition();
    renderAll();
  });
  topHairToggle.addEventListener('change', () => {
    state.hairTop = topHairToggle.checked;
    bumpComposition();
    renderAll();
  });
  slotCopy.addEventListener('click', () => { void copyOverrides(); });
  slotDownload.addEventListener('click', downloadOverrides);
  slotReset.addEventListener('click', applyReset);
  slotSave.addEventListener('click', () => { void saveOverrides(); });

  // --- Playback & main render loop ----------------------------------------

  const stopLoop = () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
    lastTs = 0;
    accumulator = 0;
  };

  const setPlaying = (playing) => {
    state.playing = playing;
    stopLoop();
    if (playing) {
      const action = currentAction();
      if (!action.loop && state.frame >= frameCount() - 1) {
        state.frame = 0;
        drawStage();
      }
      rafId = requestAnimationFrame(tick);
    }
    syncMeta();
  };

  const nextFrame = (auto) => {
    const action = currentAction();
    const n = frameCount();
    if (state.frame + 1 >= n) {
      if (action.loop) {
        state.frame = 0;
      } else if (auto) {
        state.frame = n - 1;
        setPlaying(false);
        return false;
      } else {
        state.frame = 0;
      }
    } else {
      state.frame += 1;
    }
    return true;
  };

  const syncFrameOnly = () => {
    const n = frameCount();
    frameReadout.textContent = `Frame ${state.frame + 1} / ${n}`;
    applyStatusError();
    if (state.tab === 'slots' && state.scope === 'frame') syncEditorValues();
  };

  const tick = (ts) => {
    if (!state.playing) return;
    if (!lastTs) lastTs = ts;
    accumulator += ts - lastTs;
    lastTs = ts;
    const duration = Math.max(16, currentAction().frameDurationMs);
    while (accumulator >= duration) {
      accumulator -= duration;
      if (!nextFrame(true)) {
        drawStage();
        syncFrameOnly();
        return;
      }
    }
    drawStage();
    syncFrameOnly();
    rafId = requestAnimationFrame(tick);
  };

  playButton.addEventListener('click', () => setPlaying(!state.playing));
  stepButton.addEventListener('click', () => {
    setPlaying(false);
    nextFrame(false);
    drawStage();
    syncFrameOnly();
    if (state.tab === 'slots' && state.scope === 'frame') syncEditorValues();
  });
  flipButton.addEventListener('click', () => {
    if (hasMultiDir()) return;
    state.flip = !state.flip;
    bumpComposition();
    renderAll();
  });
  outlineToggle.addEventListener('change', () => {
    state.outline = outlineToggle.checked;
    bumpComposition();
    renderAll();
  });
  vfxToggle.addEventListener('click', () => {
    vfxEnabled = !vfxEnabled;
    syncVfxToggle();
    stageFrameCache.clear();
    if (state) renderAll();
    drawVfxPreview();
  });
  vfxPreviewToggle.addEventListener('click', () => setVfxPlaying(!vfxPlaying));
  vfxBindButton?.addEventListener('click', bindSelectedVfx);
  vfxResetButton?.addEventListener('click', resetActionVfx);
  vfxBinder?.addEventListener('focusin', (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement) {
      target.dataset.vfxInitial = target.value;
    }
  });
  vfxBinder?.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !vfxBinder.contains(active) || !isEditableTarget(active)) return;
    const next = nextVfxBinderControl(focusableSheetControls(vfxBinder), active, event.shiftKey);
    if (!next) return;
    const nextKey = vfxFocusKey(next);
    event.preventDefault();
    const initial = active.dataset?.vfxInitial;
    const dirty = initial === undefined ? active.dataset?.draft === 'true' : active.value !== initial;
    if (dirty) {
      active.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (active.dataset?.draft === 'true') {
      delete active.dataset.draft;
    }
    if (!nextKey || !restoreVfxBinderFocus(vfxBinder, nextKey)) focusVfxBinderFallback();
  });

  openSheetButton?.addEventListener('click', openSheet);
  closeSheetButton?.addEventListener('click', closeSheet);
  for (const button of sheetScaleButtons) {
    button.addEventListener('click', () => {
      if (!state || !bundle) return;
      const next = Number(button.dataset.sheetScale);
      if (!SHEET_SCALES.includes(next)) return;
      state.sheetScale = next;
      syncSheetScaleUi();
      drawSheet();
    });
  }
  sheetModal?.addEventListener('pointerdown', (event) => {
    sheetBackdropPressed = event.target === sheetModal;
  });
  sheetModal?.addEventListener('click', (event) => {
    if (sheetBackdropPressed && event.target === sheetModal) closeSheet();
    sheetBackdropPressed = false;
  });

  downloadButton.addEventListener('click', () => {
    const scale = SHEET_SCALES.includes(state.sheetScale) ? state.sheetScale : DEFAULT_SHEET_SCALE;
    const n = frameCount();
    const { width, height } = sheetExportSize(n, vp, scale);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < n; i += 1) {
      ctx.drawImage(frameCanvas(state, i), 0, 0, vp.width, vp.height, i * vp.width * scale, 0, vp.width * scale, vp.height * scale);
    }
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const weapon = state.loadout.hand_R ?? 'none';
      const hat = state.loadout.headgear ?? 'none';
      const multi = hasMultiDir();
      const dirTag = multi ? `-${state.dir}` : '';
      const flipTag = multi ? '' : (state.flip ? '-L' : '');
      link.download = `${bundle.id}-${state.action}${dirTag}-${weapon}-${hat}-${state.palette}${state.outline ? '-outline' : ''}${flipTag}-${scale}x.png`;
      link.href = url;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  });

  window.addEventListener('keydown', (event) => {
    if (sheetOpen && event.key === 'Escape') {
      event.preventDefault();
      closeSheet();
      return;
    }
    if (sheetOpen && event.key === 'Tab') {
      event.preventDefault();
      const controls = focusableSheetControls(sheetModal);
      const next = trapFocusTarget(controls, document.activeElement, event.shiftKey);
      if (next) next.focus();
      return;
    }
    if (sheetOpen) return;
    const target = event.target;
    const nudge = slotArrowNudge(event, { tab: state.tab, scope: state.scope });
    if (nudge) {
      event.preventDefault();
      const current = currentOverridesForDisplay();
      const value = Math.max(-AXIS_LIMIT, Math.min(AXIS_LIMIT, (current[nudge.key] ?? 0) + nudge.delta));
      setOverrideValue(nudge.key, value);
      syncEditorValues();
      return;
    }
    if (isEditableTarget(target)) return;
    if (event.code === 'Space') {
      if (target instanceof HTMLElement && target.closest('button, summary, select, a[href], [contenteditable="true"]')) return;
      event.preventDefault();
      setPlaying(!state.playing);
    } else if (event.key.toLowerCase() === 's') {
      event.preventDefault();
      setPlaying(false);
      nextFrame(false);
      drawStage();
      syncFrameOnly();
    } else if (event.key.toLowerCase() === 'f') {
      if (hasMultiDir()) return;
      state.flip = !state.flip;
      bumpComposition();
      renderAll();
    } else if (event.key.toLowerCase() === 'q' || event.key.toLowerCase() === 'e') {
      const targetSlot = schemaHasSlot(bundle, 'hand_R')
        ? 'hand_R'
        : (schemaHasSlot(bundle, 'weapon_float') ? 'weapon_float' : null);
      if (!targetSlot) return;
      const currentWeapon = state.loadout[targetSlot] ?? null;
      const eligibleIds = slotGearPoolFor(targetSlot)
        .filter((gear) => (
          isDualGear(gear)
            || !Object.entries(state.loadout).some(([otherSlot, otherId]) => otherSlot !== targetSlot && otherId === gear.id)
        ))
        .map((gear) => gear.id);
      if (eligibleIds.length === 0) return;
      const nextWeapon = cycleWeaponChoice(currentWeapon, eligibleIds, event.key.toLowerCase() === 'q');
      if (nextWeapon === currentWeapon) return;
      equipLegacyWeapon(nextWeapon);
    }
  });

  const loadBundle = async (entry) => {
    if (bundleCache.has(entry.id)) return bundleCache.get(entry.id);
    const response = await fetch(entry.data, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    bundleCache.set(entry.id, data);
    return data;
  };

  const applyRig = (entry, nextBundle, applyParams) => {
    rigEntry = entry;
    bundle = nextBundle;
    vp = bundle.viewport;
    cell = bundle.cell;
    openActionGroups.clear();
    outfitCatalog = [{ id: 'none', label: 'Base only' }, ...Object.values(bundle.outfits ?? {})];
    outfitLabel = (id) => outfitCatalog.find((outfit) => outfit.id === id)?.label ?? id;
    const cached = rigStates.get(entry.id);
    state = cached ?? createRigState(bundle, applyParams);
    const validLoadoutIds = new Set(resolveSlotSchema(bundle).equipmentSlots.map((spec) => spec.id));
    state.loadout = Object.fromEntries(Object.entries(state.loadout ?? {}).filter(([slotId]) => validLoadoutIds.has(slotId)));
    const visibleChoices = visibleSlotEditorChoices(bundle);
    if (!visibleChoices.some((choice) => choice.id === state.slot)) {
      state.slot = visibleChoices[0]?.id ?? '';
      state.target = defaultTargetForSlot();
    }
    combatClosedFolds.clear();
    lockedDrawerOpen = false;
    revealAction(state.action);
    if (cached && overridesByRig[entry.id]) state.overrides = overridesByRig[entry.id];
    rigStates.set(entry.id, state);
    overridesByRig[entry.id] = state.overrides;
    syncPalettePreset();
    stageFrameCache.clear();
    composeVersion += 1;
  };

  const syncHeader = () => {
    const stats = headerStatsForBundle(bundle, state.action, state.dir);
    if (titleProfile) titleProfile.textContent = stats.profile;
    if (statProfile) statProfile.textContent = stats.profile;
    if (statCell) statCell.textContent = stats.cell;
    if (statDirs) statDirs.textContent = stats.dirs;
    if (statSockets) statSockets.textContent = String(resolveSlotSchema(bundle).sockets.length);
    if (statPalettes) statPalettes.textContent = stats.palettes;
    if (paletteBadge) paletteBadge.textContent = `${stats.baseColors} colors`;
  };

  const buildDirectionControl = () => {
    directionControl.replaceChildren();
    directionControl.hidden = !hasMultiDir();
    flipButton.hidden = hasMultiDir();
    if (!hasMultiDir()) return;
    const buttons = new Map();
    const mirrors = mirrorsForMode(directionMode());
    for (const dir of directionsForMode(directionMode())) {
      const button = el('button', undefined, dir);
      button.type = 'button';
      button.dataset.direction = dir;
      const mirror = mirrors[dir];
      button.title = mirror ? `${dir} · mirrors ${mirror.from}` : dir;
      button.setAttribute('aria-pressed', String(state.dir === dir));
      button.addEventListener('click', () => {
        if (state.dir === dir) return;
        const change = resolveDirectionChange(bundle.actions[state.action], dir, state.dir);
        if (!change.accepted) return;
        state.dir = change.dir;
        state.frame = Math.min(state.frame, Math.max(0, frameCount() - 1));
        for (const [key, node] of buttons) node.setAttribute('aria-pressed', String(key === dir));
        syncPalettePreset();
        syncHeader();
        buildPalettes();
        bumpComposition();
        buildTimeline();
        refreshPaletteThumbs();
        if (state.tab === 'slots') buildEditorControls();
        renderAll();
      });
      buttons.set(dir, button);
      directionControl.append(button);
    }
  };

  const buildAll = () => {
    syncHeader();
    buildDirectionControl();
    outlineToggle.checked = state.outline;
    syncCrosshairUi();
    bangsToggle.checked = state.hairBangs;
    backHairToggle.checked = state.hairBack;
    topHairToggle.checked = state.hairTop;
    setTab(state.tab);
    buildActions();
    buildPalettes();
    buildZoom();
    buildTimeline();
    renderEquipmentOptions();
    refreshPaletteThumbs();
    buildSlotSelectorButtons();
    buildEditorControls();
    renderAll();
  };

  let switchToken = 0;
  async function switchRig(rigId, options = {}) {
    const next = rigs.find((rig) => rig.id === rigId);
    if (!next) {
      if (rigSelect && rigEntry) rigSelect.value = rigEntry.id;
      return;
    }
    if (options.initial) {
      const loaded = await loadBundle(next);
      applyRig(next, loaded, true);
      await loadServerOverrides();
      buildAll();
      setPlaying(state.playing);
      return;
    }
    if (rigEntry && rigEntry.id === next.id) {
      if (rigSelect) rigSelect.value = rigEntry.id;
      return;
    }
    const token = ++switchToken;
    statusLine.classList.remove('error');
    statusLine.textContent = `Loading ${next.label ?? next.id}…`;
    let loaded;
    try {
      loaded = await loadBundle(next);
    } catch (error) {
      if (token !== switchToken) return;
      statusLine.textContent = `Rig data unavailable: ${error instanceof Error ? error.message : String(error)}`;
      statusLine.classList.add('error');
      if (rigSelect && rigEntry) rigSelect.value = rigEntry.id;
      return;
    }
    if (token !== switchToken) return;
    stopLoop();
    if (rigEntry) {
      rigStates.set(rigEntry.id, state);
      overridesByRig[rigEntry.id] = state.overrides;
    }
    applyRig(next, loaded, false);
    if (rigSelect) rigSelect.value = next.id;
    if (!slotsLoaded.has(next.id)) await loadServerOverrides();
    if (token !== switchToken) return;
    buildAll();
    setPlaying(state.playing);
  }

  const setRigImportStatus = (message, isError = false) => {
    if (rigImportStatus) {
      rigImportStatus.textContent = message;
      rigImportStatus.classList.toggle('error', isError);
    }
    statusLine.classList.toggle('error', isError);
  };

  const uniqueLocalRigId = (baseId) => {
    const base = isValidRigId(baseId) ? baseId : 'local_rig';
    const taken = new Set(rigs.map((rig) => rig.id));
    if (!taken.has(base)) return base;
    for (let n = 2; ; n += 1) {
      const suffix = `_${n}`;
      const candidate = `${base.slice(0, 64 - suffix.length)}${suffix}`;
      if (isValidRigId(candidate) && !taken.has(candidate)) return candidate;
    }
  };

  const assertLocalRigMountable = (candidate) => {
    const candidateVp = candidate.viewport;
    if (
      !candidateVp || typeof candidateVp !== 'object'
      || !Number.isInteger(candidateVp.width) || candidateVp.width <= 0 || candidateVp.width > 2048
      || !Number.isInteger(candidateVp.height) || candidateVp.height <= 0 || candidateVp.height > 2048
      || !Number.isFinite(candidateVp.baseOffsetY)
      || !Number.isInteger(candidate.cell) || candidate.cell <= 0 || candidate.cell > 2048
    ) {
      throw new Error('invalid cell or viewport dimensions');
    }
    const candidateState = createRigState(candidate, false);
    const { view } = resolveActionDirection(candidate.actions[candidateState.action], candidateState.dir);
    if (!Array.isArray(view?.sockets) || view.sockets.length === 0) {
      throw new Error('active view has no frame sockets');
    }
    composeFrame(candidateState, 0, candidate, candidateVp);
  };

  const importLocalRigText = async (text, fileName) => {
    try {
      const parsed = parseLocalRigBundle(text);
      try {
        assertLocalRigMountable(parsed);
      } catch (mountError) {
        throw new Error(`bundle cannot be mounted in Studio: ${mountError instanceof Error ? mountError.message : String(mountError)} (re-export it from pxs-gen)`);
      }
      const entryId = uniqueLocalRigId(parsed.id);
      const label = typeof parsed.label === 'string' && parsed.label.length > 0 ? parsed.label : String(parsed.id ?? fileName);
      const entry = {
        id: entryId,
        profile: typeof parsed.profile === 'string' ? parsed.profile : '',
        label,
        data: `/api/rigs/${encodeURIComponent(entryId)}`,
        local: true,
        fileName: typeof fileName === 'string' && fileName.length > 0 ? fileName : undefined,
      };
      bundleCache.set(entry.id, parsed);
      rigs.push(entry);
      if (rigSelect) {
        const option = el('option', undefined, label);
        option.value = entry.id;
        rigSelect.append(option);
      }
      if (snippetStatus) snippetStatus.textContent = '';
      await switchRig(entry.id);
      setRigImportStatus(`Loaded ${label} from ${fileName}`);
      return entry;
    } catch (error) {
      const message = `Cannot open rig: ${error instanceof Error ? error.message : String(error)}`;
      setRigImportStatus(message, true);
      throw error;
    }
  };

  const readLocalFileText = (file) => {
    if (typeof FileReader === 'undefined' && typeof file.text === 'function') return file.text();
    return new Promise((resolveRead, rejectRead) => {
      const reader = new FileReader();
      reader.onload = () => resolveRead(String(reader.result ?? ''));
      reader.onerror = () => rejectRead(reader.error ?? new Error('FileReader failed'));
      reader.readAsText(file);
    });
  };

  const importLocalRigFile = async (file) => {
    if (!file) return null;
    try {
      const text = await readLocalFileText(file);
      return await importLocalRigText(text, file.name || 'local rig');
    } catch (error) {
      const message = `Cannot open rig: ${error instanceof Error ? error.message : String(error)}`;
      setRigImportStatus(message, true);
      return null;
    }
  };

  openRigButton?.addEventListener('click', () => {
    rigFileInput?.click();
  });
  rigFileInput?.addEventListener('change', () => {
    const file = rigFileInput.files?.[0];
    if (file) void importLocalRigFile(file);
    rigFileInput.value = '';
  });
  if (stageDropzone) {
    stageDropzone.addEventListener('dragover', (event) => {
      event?.preventDefault?.();
      stageDropzone.classList.add('drag-over');
    });
    stageDropzone.addEventListener('dragleave', () => {
      stageDropzone.classList.remove('drag-over');
    });
    stageDropzone.addEventListener('drop', (event) => {
      event?.preventDefault?.();
      stageDropzone.classList.remove('drag-over');
      const file = event?.dataTransfer?.files?.[0];
      if (file) void importLocalRigFile(file);
    });
  }

  const currentIntegrationSnippet = () => buildIntegrationSnippet({
    id: bundle.id ?? rigEntry?.id ?? 'rig',
    action: state.action,
    direction: state.dir,
    palette: state.palette,
    outfit: state.outfit,
    scale: state.zoom,
    src: rigEntry?.local
      ? `./${rigEntry.fileName || `${rigEntry.id}.pxsrig`}`
      : rigEntry?.data || undefined,
  });
  syncSnippet = () => {
    if (!state || !bundle) return;
    const snippet = currentIntegrationSnippet();
    if (snippetHtmlCode) snippetHtmlCode.textContent = snippet.html;
    if (snippetJsCode) snippetJsCode.textContent = snippet.js;
  };

  const copySnippetText = async (kind) => {
    syncSnippet();
    const snippet = currentIntegrationSnippet();
    const text = kind === 'html' ? snippet.html : snippet.js;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(text);
      if (snippetStatus) snippetStatus.textContent = kind === 'html' ? 'Copied <pxs-rig> HTML snippet' : 'Copied mountRig JS snippet';
    } catch {
      if (snippetStatus) snippetStatus.textContent = 'Clipboard unavailable — select and copy the snippet text above.';
    }
  };

  snippetToggle?.addEventListener('click', () => {
    if (!snippetPanel) return;
    snippetPanel.hidden = !snippetPanel.hidden;
    snippetToggle.setAttribute('aria-pressed', String(!snippetPanel.hidden));
    if (!snippetPanel.hidden) {
      if (snippetStatus) snippetStatus.textContent = '';
      syncSnippet();
    }
  });
  snippetCopyHtml?.addEventListener('click', () => { void copySnippetText('html'); });
  snippetCopyJs?.addEventListener('click', () => { void copySnippetText('js'); });

  // Initial UI build
  stageCanvas.closest('.stage-panel')?.setAttribute('aria-busy', 'false');
  void loadVfx();
  try {
    rigs = await fetchStudioRigs();
    const defaultRig = rigs.find((rig) => rig.default === true) ?? rigs[0];
    defaultRigId = defaultRig.id;
    if (rigSelect) {
      rigSelect.replaceChildren();
      for (const rig of rigs) {
        const option = el('option', undefined, rig.label ?? rig.id);
        option.value = rig.id;
        rigSelect.append(option);
      }
    }
    const params = new URLSearchParams(location.search);
    const requested = selectInitialRig(rigs, params.get('rig'));
    if (rigSelect) rigSelect.value = requested.id;
    await switchRig(requested.id, { initial: true });
    if (rigSelect) {
      rigSelect.addEventListener('change', () => { void switchRig(rigSelect.value); });
    }
  } catch (error) {
    statusLine.textContent = `Rig data unavailable: ${error instanceof Error ? error.message : String(error)}`;
    statusLine.classList.add('error');
  }
}
