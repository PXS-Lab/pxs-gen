/// <reference lib="dom" />

/**
 * Shared Spatial Canvas Workbench controller for studio.html (aux_pane) and file-viewer.html (.pxsrig).
 * Omitted from coreUiBundle so preview-card.html pays 0 bytes.
 */

import {
  MAX_ZOOM,
  OUTLINE_PRESETS,
  PLAYBACK_SPEEDS,
  RigPlayer,
  applyUnifiedOutline,
  buildTweakDeltaJson,
  buildVfxBindJson,
  clampZoom,
  computeInspectOverlayLayout,
  computeViewport,
  decodeVfxAsset,
  directionMirrorSource,
  listHats,
  listWeapons,
  renderSpriteStripCanvas,
  resolveOutlineHex,
} from './player.ts';
import type {
  CanvasLike,
  DecodedVfx,
  GearLayerOverride,
  HairLayerName,
  InspectOverlayLayout,
  OutlinePreset,
  PlaybackSpeed,
  RigBundle,
  VfxBank,
} from './player.ts';
import {
  copyTextWithFallback,
  formatJsonCompact,
  formatTweakDeltaMessage,
  formatVfxBindMessage,
  resolveAtelierDrawerMode,
  shouldAutoCollapseAppearance,
  triggerCanvasPngDownload,
  triggerGifDownload,
} from './atelier.ts';
import { renderAnimatedGifBytes } from './gif-export.ts';
import { buildCompassModel } from './compass.ts';
import { buildCapabilityGating, buildMotionModel, buildOutfitGate, gearLabel, listHairLayers } from './gating.ts';
import { VFX_FILTER_KEYS, vfxDisplayName, vfxMatchesFilter } from './hub-data.ts';
import type { VfxFilterKey } from './hub-data.ts';
import type { I18nController } from './i18n.ts';
import { actionDisplayName, markUntranslated, paletteDisplayName } from './i18n.ts';
import { availablePaletteKeys, extractPaletteSwatches, rgbToCss } from './palette.ts';
import { createPlayController } from './play-controller.ts';
import { computeShoeSoleBaseline } from './stage.ts';
import type { StageModel } from './stage.ts';
import type { ThemeName } from './tokens.ts';

export type WorkbenchDrawer = 'none' | 'vfx' | 'tweak';

const THEME_ACCENTS: Record<ThemeName, [string, string, string, string]> = {
  dark: ['#38bdf8', '#f59e0b', '#38bdf8', '#e5a94c'],
  light: ['#0284c7', '#d97706', '#0284c7', '#b87014'],
};

export interface WorkbenchOptions {
  doc?: Document;
  i18n: I18nController;
  stageModel: StageModel;
  vfxBank: VfxBank | null;
  getViewportWidth: () => number;
  getRigLabel: () => string;
  canSendChat: () => boolean;
  onSendChat?: (message: string) => Promise<void> | void;
  canSaveOverrides?: () => boolean;
  onSaveOverrides?: (overrides: Record<string, unknown>) => Promise<void>;
  getSaveReadOnlyHint?: () => string;
  onToast?: (message: string) => void;
  onError?: (message: string) => void;
  onStateChange?: () => void;
  onOverlayChange?: () => void;
}

export interface WorkbenchController {
  player: RigPlayer | null;
  readonly drawer: WorkbenchDrawer;
  readonly exportOpen: boolean;
  readonly actionMenuOpen: boolean;
  readonly appearanceCollapsed: boolean;
  readonly inspectEnabled: boolean;
  readonly onionEnabled: boolean;
  readonly tweakDirty: boolean;
  readonly lastInspectLayout: InspectOverlayLayout | null;
  readonly lastFrame: { index: number; count: number };
  buildSlotOverrides(): Record<string, unknown>;
  setVfxBank(next: VfxBank | null): void;
  setPlayEnabled(next: boolean, silent?: boolean): void;
  setRig(rig: RigBundle, options?: { keepScale?: boolean }): void;
  reloadRig(
    rig: RigBundle,
    options?: {
      actionName?: string | null;
      directionName?: string | null;
      outfitName?: string;
      lutName?: string;
      keepScale?: boolean;
    },
  ): void;
  clearRig(): void;
  setDrawer(next: WorkbenchDrawer): void;
  closeDrawer(): void;
  closeExport(): void;
  closeActionMenu(): void;
  handleKeydown(event: { key?: string; code?: string; repeat?: boolean; shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; target?: unknown; preventDefault?: () => void }): boolean;
  applyScale(scale: number): void;
  computeFitScale(rig?: RigBundle | null): number;
  applyStageMaterial(): void;
  syncLayout(): void;
  syncPlayback(): void;
  renderAll(): void;
  updateChatHint(): void;
  stop(): void;
}

const attr = (el: Element | null, k: string, v: string | number | boolean) => { if (el) el.setAttribute(k, String(v)); };
const clr = (el: Element | null) => { if (el && el.replaceChildren) el.replaceChildren(); };
const on = (el: EventTarget | null, ev: string, fn: (e: Event) => void) => { if (el) el.addEventListener(ev, fn); };

export function createWorkbench(opts: WorkbenchOptions): WorkbenchController {
  const doc = opts.doc || document;
  const g = <T extends HTMLElement>(id: string): T => doc.getElementById(id) as T;
  const mk = (tag: string, cls = '', text = ''): HTMLElement => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };
  const offscreen = (w: number, h: number): HTMLCanvasElement => {
    const c = doc.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  };

  const { i18n, stageModel } = opts;
  let vfxBank: VfxBank | null = opts.vfxBank;
  const t = (k: string, v?: Record<string, string | number>) => i18n.t(k, v);
  const zh = () => i18n.locale === 'zh-CN';
  const toast = (m: string) => opts.onToast && opts.onToast(m);
  const err = (m: string) => opts.onError && opts.onError(m);

  const stage = g('stage'), canvas = g<HTMLCanvasElement>('canvas'), inspectCanvas = g<HTMLCanvasElement>('inspect-canvas');
  const appPanel = g('appearance-panel'), appChip = g<HTMLButtonElement>('appearance-chip');
  const appChipSw = g('appearance-chip-swatches'), appChipLbl = g('appearance-chip-label');
  const appBody = g('appearance-body'), appTitle = g('appearance-title'), appCollapse = g('appearance-collapse');
  const palLbl = g('palette-label'), palGrp = g('palette-group');
  const outfitGrp = g('outfit-group'), outfitLbl = g('outfit-label'), outfitSel = g<HTMLSelectElement>('outfit');
  const weapGrp = g('weapon-group'), weapLbl = g('weapon-label'), weapSel = g<HTMLSelectElement>('weapon-select');
  const hatGrp = g('headgear-group'), hatLbl = g('headgear-label'), hatSel = g<HTMLSelectElement>('headgear-select'), hatReason = g('headgear-reason');
  const vfxBtn = g('vfx-toggle'), vfxLbl = g('vfx-label');
  const bdGrp = g('backdrop-group'), bdDark = g('backdrop-darkroom'), bdPaper = g('backdrop-paper'), bdAlpha = g('backdrop-alpha');
  const zOut = g<HTMLButtonElement>('zoom-out'), zAuto = g('zoom-auto'), zLbl = g('zoom-label'), zIn = g<HTMLButtonElement>('zoom-in');
  const mGrp = g('motion-group'), actToggle = g('action-toggle'), actStatic = g('action-static'), actMenu = g('action-menu');
  const dirGrp = g('direction-group'), compass = g('compass');
  const playBtn = g('play'), prevBtn = g('prev-frame'), stepBtn = g('step'), flipBtn = g('flip');
  const spdSel = g<HTMLSelectElement>('speed-select'), loopBtn = g('loop-toggle');
  const scrubBar = g('scrub-bar'), scrubFill = g('scrub-fill'), scrubThumb = g('scrub-thumb'), timeline = g('timeline'), frameLbl = g('frame-label');
  const rVfx = g('rail-vfx'), rVfxDot = g('rail-vfx-dot'), rTweak = g('rail-tweak'), rTweakDot = g('rail-tweak-dot');
  const rOnion = g('rail-onion'), rInspect = g('rail-inspect'), rExport = g('rail-export');
  const drw = g('wb-drawer'), drwTitle = g('wb-drawer-title'), drwClose = g('wb-drawer-close');
  const pVfx = g('wb-panel-vfx'), vFilters = g('wb-vfx-filters'), vGrid = g('wb-vfx-grid'), vCtrl = g('wb-vfx-controls'), vEmpty = g('wb-vfx-empty');
  const vSockLbl = g('wb-vfx-socket-label'), vSockSel = g<HTMLSelectElement>('wb-vfx-socket');
  const vLayerLbl = g('wb-vfx-layer-label'), vBack = g('wb-vfx-layer-back'), vFront = g('wb-vfx-layer-front');
  const vTrigLbl = g('wb-vfx-trigger-label'), vTrigVal = g('wb-vfx-trigger-val'), vTrigIn = g<HTMLInputElement>('wb-vfx-trigger');
  const vDxVal = g('wb-vfx-dx-val'), vDxIn = g<HTMLInputElement>('wb-vfx-dx'), vDyVal = g('wb-vfx-dy-val'), vDyIn = g<HTMLInputElement>('wb-vfx-dy');
  const vClear = g('wb-vfx-clear'), vJson = g('wb-vfx-json'), vCopy = g('wb-vfx-copy'), vSend = g<HTMLButtonElement>('wb-vfx-send'), vSave = g<HTMLButtonElement>('wb-vfx-save'), vHint = g('wb-vfx-send-hint');
  const pTweak = g('wb-panel-tweak'), tEmpty = g('wb-tweak-empty'), tBody = g('wb-tweak-body');
  const tGearLbl = g('wb-tweak-gear-label'), tGearSel = g<HTMLSelectElement>('wb-tweak-gear'), tDragHint = g('wb-tweak-drag-hint');
  const tDxVal = g('wb-tweak-dx-val'), tDxIn = g<HTMLInputElement>('wb-tweak-dx'), tDyVal = g('wb-tweak-dy-val'), tDyIn = g<HTMLInputElement>('wb-tweak-dy');
  const tLayerLbl = g('wb-tweak-layer-label'), tBack = g('wb-tweak-layer-back'), tFront = g('wb-tweak-layer-front');
  const tOutTitle = g('wb-tweak-outline-title'), tOutToggle = g('wb-tweak-outline-toggle'), tOutPresets = g('wb-tweak-outline-presets');
  const tHairTitle = g('wb-tweak-hair-title'), tHairEmpty = g('wb-tweak-hair-empty'), tHairRow = g('wb-tweak-hair-row');
  const tCmp = g('wb-tweak-compare'), tReset = g('wb-tweak-reset'), tJson = g('wb-tweak-json'), tCopy = g('wb-tweak-copy'), tSend = g<HTMLButtonElement>('wb-tweak-send'), tSave = g<HTMLButtonElement>('wb-tweak-save'), tHint = g('wb-tweak-send-hint');
  const expModal = g('export-modal'), expTitle = g('export-title'), expClose = g('export-close'), expScaleLbl = g('export-scale-label');
  const expFmtLbl = g('export-format-label'), expFmtPng = g('export-fmt-png'), expFmtGif = g('export-fmt-gif');
  const expStage = g('export-stage'), expCanvas = g<HTMLCanvasElement>('export-canvas'), expMeta = g('export-meta'), expDl = g('export-download');

  let player: RigPlayer | null = null;
  let rig: RigBundle | null = null;
  let outfitVal = '';
  let drawer: WorkbenchDrawer = 'none';
  let exportOpen = false;
  let exportFormat: 'png' | 'gif' = 'png';
  let exportScale: 1 | 2 | 4 = 2;
  let expRaf = 0;
  let actionMenuOpen = false;
  let appManual: boolean | null = null;
  let lastAuto: boolean | null = null;
  let onionOn = false;
  let inspectOn = false;
  let outlineOn = false;
  let outlinePreset: Exclude<OutlinePreset, 'none'> = 'auto';
  let vfxFilter: VfxFilterKey = 'all';
  let vfxId = '', vfxSock = 'center', vfxLayer: GearLayerOverride = 'front', vfxTrig = 0, vfxDx = 0, vfxDy = 0;
  let tweakId = '';
  let lastFrame = { index: 0, count: 1 };
  let lastLayout: InspectOverlayLayout | null = null;
  let dragging = false, dStartX = 0, dStartY = 0, dStartDx = 0, dStartDy = 0, scrubbing = false;
  let sending = false, savingOv = false;
  let vfxRaf = 0;
  const vCache = new Map<string, DecodedVfx | null>();
  const vThumbs: Array<{ d: DecodedVfx; c: HTMLCanvasElement }> = [];

  const curTw = () => (player && tweakId ? player.gearTweaks[tweakId] : null) || { dx: 0, dy: 0, layer: null as GearLayerOverride | null };
  const tweakDirty = () => Boolean(player && (outlineOn || Object.values(player.gearTweaks).some((x) => x.dx || x.dy || x.layer) || Object.values(player.hairVisibility).some((v) => v === false)));
  const isCollapsed = () => {
    const auto = shouldAutoCollapseAppearance(opts.getViewportWidth() || 760, drawer !== 'none');
    if (lastAuto !== auto) { lastAuto = auto; appManual = null; }
    return appManual !== null ? appManual : auto;
  };
  const stageSize = () => {
    const r = stage && stage.getBoundingClientRect ? stage.getBoundingClientRect() : { width: 0, height: 0 };
    return { width: Math.round(r.width > 80 ? r.width : (opts.getViewportWidth() || 720)), height: Math.round(r.height > 80 ? r.height : 560) };
  };
  const allGear = () => (rig ? [...listWeapons(rig), ...listHats(rig)] : []);
  const reduced = () => { try { return Boolean(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch { return false; } };

  function computeFitScale(r?: RigBundle | null): number {
    const target = r || rig;
    if (!target) return 2;
    try {
      const vp = computeViewport(target);
      const { width, height } = stageSize();
      const res = drawer !== 'none' && resolveAtelierDrawerMode(opts.getViewportWidth() || 760) === 'docked' ? 24 : 0;
      return clampZoom(Math.min(Math.floor(Math.max(64, width - 96 - res) / Math.max(1, vp.viewportW)), Math.floor(Math.max(64, height * 0.62) / Math.max(1, vp.viewportH))) || 1, 1, MAX_ZOOM);
    } catch { return 2; }
  }

  function applyScale(s: number): void {
    if (!player) return;
    player.setScale(clampZoom(s, 1, MAX_ZOOM));
    zLbl.textContent = `${player.scale}×`;
    zOut.disabled = player.scale <= 1;
    zIn.disabled = player.scale >= MAX_ZOOM;
    drawInspect();
    opts.onStateChange && opts.onStateChange();
  }

  function drawInspect(): void {
    if (!inspectOn || !rig || !player) {
      inspectCanvas.hidden = true; lastLayout = null;
      attr(inspectCanvas, 'data-label-count', 0); attr(inspectCanvas, 'data-pixel-grid', false);
      return;
    }
    inspectCanvas.hidden = false;
    const { width, height } = stageSize();
    if (inspectCanvas.width !== width) inspectCanvas.width = width;
    if (inspectCanvas.height !== height) inspectCanvas.height = height;
    const base = computeShoeSoleBaseline(rig, { actionName: player.actionName, directionName: player.directionKey, outfitName: player.requestedOutfit, lutName: player.lut });
    const layout = computeInspectOverlayLayout(player.getInspectPoints(), {
      viewportW: player.viewportW, viewportH: player.viewportH, offsetY: player.offsetY, scale: player.scale,
      canvasW: width, canvasH: height, frameW: player.frameW, frameH: player.frameH,
      footPixelY: base && base.maxPixelY >= 0 ? base.maxPixelY + 1 : player.frameH, flipped: player.effectiveFlipped, minTop: 48, maxBottom: Math.max(88, height - 108),
    });
    lastLayout = layout;
    attr(inspectCanvas, 'data-label-count', layout.labels.length);
    attr(inspectCanvas, 'data-pixel-grid', layout.pixelGrid);
    attr(inspectCanvas, 'data-baseline-y', layout.baselineY);
    const ctx = inspectCanvas.getContext('2d');
    if (!ctx || !ctx.beginPath) return;
    ctx.clearRect(0, 0, width, height);
    const [, , cyan, gold] = THEME_ACCENTS[stageModel.theme === 'light' ? 'light' : 'dark'];
    const paper = stageModel.material === 'paper';
    if (layout.pixelGrid) {
      ctx.save(); ctx.strokeStyle = paper ? 'rgba(92,67,34,0.16)' : 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1; ctx.beginPath();
      const step = Math.max(4, player.scale);
      for (let x = layout.frameX; x <= layout.frameX + layout.frameW; x += step) { ctx.moveTo(x + 0.5, layout.frameY); ctx.lineTo(x + 0.5, layout.frameY + layout.frameH); }
      for (let y = layout.frameY; y <= layout.frameY + layout.frameH; y += step) { ctx.moveTo(layout.frameX, y + 0.5); ctx.lineTo(layout.frameX + layout.frameW, y + 0.5); }
      ctx.stroke(); ctx.restore();
    }
    ctx.save(); ctx.strokeStyle = cyan; ctx.globalAlpha = 0.7;
    if (ctx.setLineDash) ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(Math.max(12, layout.frameX - 24), layout.baselineY + 0.5); ctx.lineTo(Math.min(width - 12, layout.frameX + layout.frameW + 24), layout.baselineY + 0.5); ctx.stroke(); ctx.restore();
    const bg = paper ? 'rgba(255,255,255,0.92)' : 'rgba(16,19,25,0.9)';
    for (const l of layout.labels) {
      ctx.save(); ctx.strokeStyle = l.isGear ? gold : cyan; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(l.crossX - 4, l.crossY + 0.5); ctx.lineTo(l.crossX + 4, l.crossY + 0.5); ctx.moveTo(l.crossX + 0.5, l.crossY - 4); ctx.lineTo(l.crossX + 0.5, l.crossY + 4); ctx.stroke();
      ctx.beginPath(); ctx.globalAlpha = 0.72; ctx.moveTo(l.crossX, l.crossY); ctx.lineTo(l.elbowX, l.centerY); ctx.lineTo(l.anchorX, l.centerY); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = bg; ctx.fillRect(l.pillX, l.pillY, l.pillW, l.pillH); ctx.strokeRect(l.pillX + 0.5, l.pillY + 0.5, l.pillW - 1, l.pillH - 1);
      if (ctx.fillText) { ctx.fillStyle = paper ? '#17191f' : '#eef0f4'; ctx.font = '500 10px ui-monospace,monospace'; ctx.textBaseline = 'middle'; ctx.fillText(l.tag, l.pillX + 5, l.centerY + 0.5); }
      ctx.restore();
    }
  }

  function applyStageMaterial(): void {
    const base = rig && player ? computeShoeSoleBaseline(rig, { actionName: player.actionName, directionName: player.directionKey, outfitName: player.requestedOutfit, lutName: player.lut }) : undefined;
    const mat = stageModel.material;
    attr(stage, 'data-backdrop', mat);
    if (stage.dataset) stage.dataset.backdrop = mat;
    if (base && stage.style) stage.style.setProperty('--pxs-ground-top', `${base.footPct.toFixed(2)}%`);
    if (player) {
      const [pv, nx] = THEME_ACCENTS[stageModel.theme === 'light' ? 'light' : 'dark'];
      player.setOnionColors(pv, nx);
      player.setOutlineBackdrop(mat);
    }
    for (const [b, m, k] of [[bdDark, 'darkroom', 'bdDarkroom'], [bdPaper, 'paper', 'bdPaper'], [bdAlpha, 'alpha', 'bdAlpha']] as const) {
      attr(b, 'aria-pressed', mat === m); attr(b, 'aria-label', t(k)); b.title = t(k);
    }
    attr(bdGrp, 'aria-label', t('backdrop')); attr(zAuto, 'aria-label', t('zoomAuto')); zAuto.title = t('zoomAuto');
    drawInspect();
  }

  function fillSelect(sel: HTMLSelectElement, items: Array<[string, string]>, value: string): void {
    clr(sel);
    for (const [v, l] of items) { const o = doc.createElement('option'); o.value = v; o.textContent = l; sel.appendChild(o); }
    sel.value = value;
  }

  function renderAppearance(): void {
    const col = isCollapsed();
    attr(appPanel, 'data-collapsed', col); appChip.hidden = !col; appBody.hidden = col;
    appTitle.textContent = appChipLbl.textContent = t('appearance');
    attr(appCollapse, 'aria-label', t('appearanceCollapse')); appCollapse.title = t('appearanceCollapse');
    attr(appChip, 'aria-label', t('appearanceExpand')); attr(appChip, 'aria-expanded', !col);
    if (!rig || !player) return;
    clr(appChipSw);
    for (const rgb of extractPaletteSwatches(rig, { actionName: player.actionName, directionName: player.directionKey, outfitName: player.requestedOutfit, lutName: player.lut })) {
      const i = mk('i'); i.style.background = rgbToCss(rgb); appChipSw.appendChild(i);
    }
    palLbl.textContent = t('palette'); clr(palGrp);
    for (const key of availablePaletteKeys(rig)) {
      const b = mk('button', 'pxs-pill wb-pal-btn') as HTMLButtonElement; b.type = 'button'; b.id = `palette-btn-${key}`;
      const lbl = paletteDisplayName(key, i18n.locale);
      attr(b, 'data-palette', key); attr(b, 'aria-pressed', player.lut === key); attr(b, 'aria-label', `${t('palette')}: ${lbl}`); b.title = lbl;
      const dots = mk('span', 'pxs-swatch-dots'); attr(dots, 'aria-hidden', true);
      for (const rgb of extractPaletteSwatches(rig, { actionName: player.actionName, directionName: player.directionKey, outfitName: player.requestedOutfit, lutName: key })) {
        const i = mk('i'); i.style.background = rgbToCss(rgb); attr(i, 'data-rgb', rgb.join(',')); dots.appendChild(i);
      }
      b.appendChild(dots); b.appendChild(mk('span', '', lbl));
      on(b, 'click', () => applyChange(() => player!.selectLut(key)));
      palGrp.appendChild(b);
    }
    const og = buildOutfitGate(rig, { outfitName: outfitVal || undefined, locale: i18n.locale });
    outfitGrp.hidden = !og.visible; outfitLbl.textContent = t('outfit'); attr(outfitSel, 'aria-label', t('outfit'));
    if (og.visible) {
      const res = player.resolvedOutfit();
      outfitVal = outfitVal === 'base' ? 'base' : (outfitVal && og.options.some((x) => x.id === outfitVal) ? outfitVal : (res || 'base'));
      fillSelect(outfitSel, og.options.map((o) => [o.id || 'base', o.label]), outfitVal);
    } else outfitVal = '';
    const gate = buildCapabilityGating(rig, { actionName: player.actionName, directionName: player.directionKey, outfitName: outfitVal || undefined, locale: i18n.locale });
    const weaps = listWeapons(rig), hats = listHats(rig);
    weapGrp.hidden = weaps.length === 0; weapLbl.textContent = t('weapon'); attr(weapSel, 'aria-label', t('weapon'));
    if (weaps.length) fillSelect(weapSel, [['', t('slotAll')], ...weaps.map((w): [string, string] => [w.id, gearLabel(w.id, w.item, i18n.locale)])], player.showWeapon && player.weaponId ? player.weaponId : '');
    hatGrp.hidden = hats.length === 0; hatLbl.textContent = t('headgear'); attr(hatSel, 'aria-label', t('headgear'));
    if (hats.length) {
      if (gate.headgear.forceOff && (player.showHeadgear || player.hatId)) player.setHatId(null);
      hatSel.disabled = gate.headgear.disabled; hatSel.title = gate.headgear.tip || t('headgear');
      fillSelect(hatSel, [['', t('slotAll')], ...hats.map((h): [string, string] => [h.id, gearLabel(h.id, h.item, i18n.locale)])], !gate.headgear.forceOff && player.showHeadgear && player.hatId ? player.hatId : '');
      hatReason.hidden = !gate.headgear.disabled; hatReason.textContent = gate.headgear.disabled ? gate.headgear.reasonText : '';
    } else { hatReason.hidden = true; hatReason.textContent = ''; }
    vfxBtn.hidden = !gate.vfx.visible; vfxLbl.textContent = t('vfx');
    attr(vfxBtn, 'aria-pressed', player.showVfx); attr(vfxBtn, 'aria-label', t('vfx')); vfxBtn.title = gate.vfx.tip;
  }

  function renderAction(): void {
    const m = buildMotionModel(rig, { actionName: player ? player.actionName : null, locale: i18n.locale });
    if (m.kind === 'static') { actToggle.hidden = true; actStatic.hidden = false; actStatic.textContent = m.label; actionMenuOpen = false; }
    else if (m.kind === 'menu') { actToggle.hidden = false; actStatic.hidden = true; actToggle.textContent = actionDisplayName((player && player.actionName) || m.groups[0]!.items[0]!.id, i18n.locale); attr(actToggle, 'aria-label', t('switchAction')); actToggle.title = t('switchAction'); }
    else { actToggle.hidden = true; actStatic.hidden = true; actionMenuOpen = false; }
    mGrp.hidden = m.kind === 'hidden';
    const open = actionMenuOpen && m.kind === 'menu';
    actMenu.hidden = !open; attr(actToggle, 'aria-expanded', open); clr(actMenu);
    if (!open || m.kind !== 'menu') return;
    attr(actMenu, 'aria-label', t('motion'));
    for (const grp of m.groups) {
      if (m.grouped) { const h = mk('div', 'menu-group-label', grp.label); attr(h, 'data-group', grp.id); actMenu.appendChild(h); }
      for (const it of grp.items) {
        const b = mk('button', 'menu-item', it.label) as HTMLButtonElement; b.type = 'button';
        attr(b, 'role', 'option'); attr(b, 'data-action', it.id); attr(b, 'aria-selected', Boolean(player && it.id === player.actionName));
        on(b, 'click', () => { actionMenuOpen = false; applyChange(() => player!.selectAction(it.id)); });
        actMenu.appendChild(b);
      }
    }
  }

  function renderCompass(): void {
    const model = buildCompassModel(player ? player.directions() : [], player ? player.directionKey : null);
    dirGrp.hidden = model.hidden; attr(compass, 'aria-label', t('direction')); clr(compass);
    if (model.hidden) return;
    const curAction = rig && rig.actions && player && player.actionName ? rig.actions[player.actionName] : undefined;
    for (const cell of model.cells) {
      if (cell.center || !cell.key) { const d = mk('span', 'pxs-compass-center'); attr(d, 'aria-hidden', true); compass.appendChild(d); continue; }
      const b = mk('button', 'pxs-compass-cell', cell.key) as HTMLButtonElement; b.type = 'button'; markUntranslated(b);
      attr(b, 'data-dir', cell.key); b.disabled = cell.disabled;
      attr(b, 'aria-pressed', Boolean(cell.available && player && cell.key === player.directionKey));
      const mirrorSrc = cell.available ? directionMirrorSource(curAction, cell.key) : null;
      if (mirrorSrc) {
        const hint = t('dirMirroredFrom', { dir: mirrorSrc });
        b.title = `${cell.key} · ${hint}`;
        attr(b, 'aria-label', `${t('direction')} ${cell.key} (${hint})`);
        attr(b, 'data-mirrored-from', mirrorSrc);
      } else {
        attr(b, 'aria-label', cell.available ? `${t('direction')} ${cell.key}` : cell.key);
      }
      const dk = cell.key;
      on(b, 'click', () => { if (!b.disabled && player) applyChange(() => player!.selectDirection(dk)); });
      compass.appendChild(b);
    }
  }

  function updatePlay(): void {
    const p = Boolean(player && player.playing);
    playBtn.textContent = p ? t('pause') : t('play'); attr(playBtn, 'aria-label', playBtn.textContent);
    attr(prevBtn, 'aria-label', t('prevFrame')); prevBtn.title = t('prevFrame');
    attr(stepBtn, 'aria-label', t('nextFrame')); stepBtn.title = t('nextFrame');
    attr(flipBtn, 'aria-pressed', Boolean(player && player.flipped)); attr(flipBtn, 'aria-label', t('flip')); flipBtn.title = t('flip');
    attr(loopBtn, 'aria-pressed', Boolean(player && player.forceLoop)); attr(loopBtn, 'aria-label', t('loopToggle')); loopBtn.title = t('loopToggle');
    attr(spdSel, 'aria-label', t('speed')); spdSel.title = t('speed');
  }

  function updateScrub(idx: number, cnt: number): void {
    const n = Math.max(1, cnt), pct = n <= 1 ? 100 : Math.round((idx / (n - 1)) * 100);
    scrubFill.style.width = `${pct}%`; scrubThumb.style.left = `${pct}%`;
    frameLbl.textContent = t('frameOf', { i: idx + 1, n });
    attr(scrubBar, 'aria-label', t('scrubTimeline')); attr(scrubBar, 'aria-valuemax', n); attr(scrubBar, 'aria-valuenow', idx + 1);
    for (let i = 0; i < timeline.children.length; i++) {
      const c = timeline.children[i] as HTMLElement;
      if (i === idx) attr(c, 'aria-current', 'step'); else c.removeAttribute('aria-current');
    }
  }

  function renderTimeline(n: number): void {
    clr(timeline);
    attr(timeline, 'aria-label', t('timelineLabel'));
    for (let i = 0; i < n; i++) {
      const b = mk('button', 'wb-tick-btn') as HTMLButtonElement; b.type = 'button';
      attr(b, 'data-frame-index', i); attr(b, 'aria-label', t('frameLabel', { n: i + 1 }));
      on(b, 'click', () => { if (player) { player.seekFrame(i); updatePlay(); } });
      timeline.appendChild(b);
    }
    updateScrub(lastFrame.index, n);
  }

  function scrubAt(x: number): void {
    if (!player || player.frameCount() <= 1) return;
    const r = scrubBar.getBoundingClientRect ? scrubBar.getBoundingClientRect() : { width: 100, left: 0 };
    const ratio = Math.max(0, Math.min(1, (x - (Number((r as DOMRect).left) || 0)) / Math.max(1, r.width || 100)));
    player.seekFrame(Math.round(ratio * (player.frameCount() - 1))); updatePlay();
  }

  function syncRail(): void {
    const floating = drawer !== 'none' && resolveAtelierDrawerMode(opts.getViewportWidth() || 760) === 'floating';
    drw.hidden = drawer === 'none'; attr(drw, 'data-drawer', drawer); attr(drw, 'data-floating', floating);
    pVfx.hidden = drawer !== 'vfx'; pTweak.hidden = drawer !== 'tweak';
    attr(rVfx, 'aria-pressed', drawer === 'vfx'); attr(rTweak, 'aria-pressed', drawer === 'tweak');
    attr(rOnion, 'aria-pressed', onionOn); attr(rInspect, 'aria-pressed', inspectOn); attr(rExport, 'aria-pressed', exportOpen);
    rVfxDot.hidden = !vfxId; rTweakDot.hidden = !tweakDirty();
    for (const [el, k] of [[rVfx, 'railVfx'], [rTweak, 'railTweak'], [rOnion, 'railOnion'], [rInspect, 'railInspect'], [rExport, 'railExport'], [drwClose, 'close']] as const) {
      attr(el, 'aria-label', t(k)); el.title = t(k);
    }
    drwTitle.textContent = drawer === 'vfx' ? t('railVfx') : (drawer === 'tweak' ? t('railTweak') : '');
    attr(canvas, 'data-drag', drawer === 'tweak' && Boolean(tweakId)); attr(canvas, 'data-dragging', dragging);
  }

  function drawVfxThumbs(now: number): void {
    const frozen = reduced();
    for (const item of vThumbs) {
      if (!item.d.frames.length) continue;
      const f = item.d.frames[frozen ? 0 : Math.floor(now / item.d.frameDuration) % item.d.frames.length]!;
      const sc = Math.max(1, Math.min(2, Math.floor(Math.min(48 / Math.max(1, f.width), 36 / Math.max(1, f.height))) || 1));
      const dw = f.width * sc, dh = f.height * sc;
      if (item.c.width !== dw) item.c.width = dw; if (item.c.height !== dh) item.c.height = dh;
      const ctx = item.c.getContext('2d');
      if (ctx) { ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, dw, dh); ctx.drawImage(f as unknown as CanvasImageSource, 0, 0, dw, dh); }
    }
  }
  const stopVfxAnim = () => { if (vfxRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(vfxRaf); vfxRaf = 0; };
  function startVfxAnim(): void {
    stopVfxAnim(); if (drawer !== 'vfx') return;
    drawVfxThumbs(Date.now());
    if (reduced() || typeof requestAnimationFrame !== 'function') return;
    const tick = (ts: number) => { if (drawer !== 'vfx') { vfxRaf = 0; return; } drawVfxThumbs(ts); vfxRaf = requestAnimationFrame(tick); };
    vfxRaf = requestAnimationFrame(tick);
  }

  const clamp128 = (v: number) => Math.max(-128, Math.min(128, Number.isFinite(v) ? Math.round(v) : 0));
  const cloneObj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? JSON.parse(JSON.stringify(v)) as Record<string, unknown> : {});
  function buildSlotOverrides(): Record<string, unknown> {
    const base = rig && rig.slotOverrides && rig.slotOverrides.schemaVersion === 'pxs-slot-overrides/1' ? cloneObj(rig.slotOverrides) : {};
    const out: Record<string, unknown> = { schemaVersion: 'pxs-slot-overrides/1', slots: cloneObj(base.slots) };
    const items = cloneObj(base.items);
    if (player) {
      for (const [id, tw] of Object.entries(player.gearTweaks)) {
        if (!tw || (!tw.dx && !tw.dy && !tw.layer)) continue;
        const item = cloneObj(items[id]), all = cloneObj(item.all), prevOff = cloneObj(all.offset);
        if (tw.dx || tw.dy) all.offset = { x: clamp128((Number(prevOff.x) || 0) + tw.dx), y: clamp128((Number(prevOff.y) || 0) + tw.dy) };
        if (tw.layer === 'back' || tw.layer === 'front') all.layer = tw.layer;
        item.all = all;
        items[id] = item;
      }
    }
    if (Object.keys(items).length) out.items = items;
    const vfx = cloneObj(base.vfx);
    if (vfxId && player) {
      const act = player.actionName || 'idle';
      const refs = Array.isArray(vfx[act]) ? [...(vfx[act] as Array<Record<string, unknown>>)].filter((r) => r && r.vfxId !== vfxId) : [];
      const ref: Record<string, unknown> = { vfxId, layer: vfxLayer === 'back' ? 'back' : 'front', triggerFrame: Math.max(0, Math.floor(vfxTrig)), anchor: vfxSock || 'center' };
      if (vfxDx || vfxDy) ref.offset = { x: clamp128(vfxDx), y: clamp128(vfxDy) };
      refs.push(ref);
      vfx[act] = refs;
    }
    if (Object.keys(vfx).length) out.vfx = vfx;
    return out;
  }
  const syncSaveBtn = (btn: HTMLButtonElement | null, activeOk: boolean, hintEl: HTMLElement | null, chatOk: boolean, chatHint: string) => {
    const hasSave = Boolean(opts.onSaveOverrides);
    const saveOk = hasSave && (!opts.canSaveOverrides || opts.canSaveOverrides());
    if (btn) {
      btn.hidden = !hasSave;
      btn.disabled = !saveOk || !activeOk || savingOv;
      btn.textContent = savingOv ? t('saving') : t('saveOverrides');
    }
    if (hintEl) {
      const parts: string[] = [];
      if (hasSave && !saveOk && opts.getSaveReadOnlyHint) {
        const h = opts.getSaveReadOnlyHint();
        if (h) parts.push(h);
      }
      if (!chatOk) parts.push(chatHint);
      hintEl.hidden = parts.length === 0;
      hintEl.textContent = parts.join(' · ');
    }
  };
  async function saveOverridesAction(): Promise<void> {
    if (savingOv || !opts.onSaveOverrides || !rig || (opts.canSaveOverrides && !opts.canSaveOverrides())) return;
    savingOv = true; renderVfxCtrl(); renderTweakPanel();
    try {
      await opts.onSaveOverrides(buildSlotOverrides());
    } catch (e) {
      const f = e instanceof Error ? e.message : String(e || 'save failed');
      err(f); toast(f);
    } finally {
      savingOv = false; renderVfxCtrl(); renderTweakPanel();
    }
  }

  function renderVfxCtrl(): void {
    const active = Boolean(vfxId);
    vEmpty.hidden = active; vCtrl.hidden = !active; vEmpty.textContent = t('vfxDrawerEmpty');
    vSockLbl.textContent = t('vfxSocket'); vLayerLbl.textContent = t('vfxLayer');
    vBack.textContent = t('layerBack'); vFront.textContent = t('layerFront');
    attr(vBack, 'aria-pressed', vfxLayer === 'back'); attr(vFront, 'aria-pressed', vfxLayer === 'front');
    vTrigLbl.textContent = t('vfxTriggerFrame'); vTrigVal.textContent = String(vfxTrig); vTrigIn.value = String(vfxTrig);
    attr(vTrigIn, 'max', Math.max(0, (player ? player.frameCount() : 4) - 1));
    vDxVal.textContent = `${vfxDx}px`; vDxIn.value = String(vfxDx); vDyVal.textContent = `${vfxDy}px`; vDyIn.value = String(vfxDy);
    vClear.textContent = t('vfxClear'); vCopy.textContent = t('vfxCopyBind'); vSend.textContent = t('vfxSendBind');
    vJson.textContent = active ? formatJsonCompact(buildVfxBindJson({ vfxId, socket: vfxSock, layer: vfxLayer, triggerFrame: vfxTrig, dx: vfxDx, dy: vfxDy })) : '';
    const ok = opts.canSendChat(); vSend.hidden = !ok; vSend.disabled = !ok || !active || sending;
    syncSaveBtn(vSave, active, vHint, ok, zh() ? '可复制 JSON 粘贴到对话中使用。' : 'Copy JSON to paste into chat.');
  }
  const syncVfx = () => {
    if (player) player.setVfxOverlay(vfxId ? { vfxId, socket: vfxSock, layer: vfxLayer, triggerFrame: vfxTrig, dx: vfxDx, dy: vfxDy } : null);
    syncRail(); renderVfxCtrl();
  };
  function renderVfxPanel(): void {
    const assets = (vfxBank && vfxBank.assets) || {};
    const ids = Object.keys(assets);
    clr(vFilters);
    for (const k of VFX_FILTER_KEYS) {
      const b = mk('button', 'pxs-pill', k === 'all' ? `${t('vfxFilterAll')} ${ids.length}` : t(k === 'loop' ? 'vfxFilterLoop' : k === 'once' ? 'vfxFilterOnce' : k === 'combat' ? 'vfxFilterCombat' : 'vfxFilterMove')) as HTMLButtonElement;
      b.type = 'button'; attr(b, 'data-wb-vfx-filter', k); attr(b, 'aria-pressed', vfxFilter === k);
      on(b, 'click', () => { vfxFilter = k; renderVfxPanel(); });
      vFilters.appendChild(b);
    }
    clr(vGrid); vThumbs.length = 0;
    for (const id of ids) {
      const a = assets[id];
      if (!vfxMatchesFilter(id, a, vfxFilter)) continue;
      if (!vCache.has(id)) { try { vCache.set(id, decodeVfxAsset(a, 'original', offscreen)); } catch { vCache.set(id, null); } }
      const d = vCache.get(id) || null;
      const card = mk('button', 'wb-vfx-card') as HTMLButtonElement; card.type = 'button';
      attr(card, 'data-wb-vfx-id', id); attr(card, 'aria-pressed', vfxId === id);
      const th = mk('div', 'pxs-stage wb-vfx-thumb'); attr(th, 'data-backdrop', 'darkroom');
      const c = offscreen(48, 36); attr(c, 'aria-hidden', true); th.appendChild(c);
      card.appendChild(th); card.appendChild(mk('span', 'wb-vfx-name', vfxDisplayName(id, a, i18n.locale)));
      on(card, 'click', () => { vfxId = vfxId === id ? '' : id; syncVfx(); renderVfxPanel(); });
      vGrid.appendChild(card);
      if (d) vThumbs.push({ d, c });
    }
    const sockets = [...new Set(['center', 'head_top', 'feet', 'weapon_tip', ...(player ? player.getInspectPoints().map((p) => p.id) : [])])];
    if (!sockets.includes(vfxSock)) vfxSock = 'center';
    fillSelect(vSockSel, sockets.map((s) => [s, s]), vfxSock);
    renderVfxCtrl(); startVfxAnim();
  }

  function equipGear(id: string): void {
    if (!player || !rig || !id) return;
    if (listWeapons(rig).some((w) => w.id === id)) { if (!player.showWeapon || player.weaponId !== id) player.setWeaponId(id); return; }
    if (listHats(rig).some((h) => h.id === id)) {
      const gate = buildCapabilityGating(rig, { actionName: player.actionName, directionName: player.directionKey, outfitName: outfitVal || undefined, locale: i18n.locale });
      if (!gate.headgear.forceOff && (!player.showHeadgear || player.hatId !== id)) player.setHatId(id);
    }
  }
  const setTw = (patch: { dx?: number; dy?: number; layer?: GearLayerOverride | null }) => {
    if (!player || !tweakId) return;
    equipGear(tweakId); player.setGearTweak(tweakId, patch);
    drawInspect(); renderAppearance(); renderTweakPanel(); syncRail(); opts.onStateChange && opts.onStateChange();
  };
  const nudge = (dx: number, dy: number) => {
    const c = curTw(); setTw({ dx: Math.max(-32, Math.min(32, c.dx + dx)), dy: Math.max(-32, Math.min(32, c.dy + dy)) });
  };
  const deltaJson = () => {
    const c = curTw();
    return buildTweakDeltaJson({ gearId: tweakId || undefined, dx: c.dx, dy: c.dy, layer: c.layer, outline: outlineOn ? outlinePreset : 'none', hairLayers: player ? player.hairVisibility : null });
  };
  function renderTweakPanel(): void {
    const gear = allGear();
    tEmpty.hidden = gear.length > 0; tBody.hidden = gear.length === 0; tEmpty.textContent = t('tweakNoGear');
    if (gear.length && (!tweakId || !gear.some((x) => x.id === tweakId))) tweakId = gear[0]!.id;
    tGearLbl.textContent = t('tweakTargetGear');
    fillSelect(tGearSel, gear.map((x) => [x.id, `${gearLabel(x.id, x.item, i18n.locale)} (${x.socket || x.kind})`]), tweakId);
    tDragHint.textContent = t('tweakDragHint');
    const c = curTw();
    tDxVal.textContent = `${c.dx}px`; tDxIn.value = String(c.dx); tDyVal.textContent = `${c.dy}px`; tDyIn.value = String(c.dy);
    tLayerLbl.textContent = t('tweakLayer'); tBack.textContent = t('layerBack'); tFront.textContent = t('layerFront');
    attr(tBack, 'aria-pressed', c.layer === 'back'); attr(tFront, 'aria-pressed', c.layer === 'front');
    tOutTitle.textContent = t('tweakOutline'); tOutToggle.textContent = outlineOn ? (zh() ? '已开启' : 'On') : (zh() ? '已关闭' : 'Off');
    attr(tOutToggle, 'aria-pressed', outlineOn); clr(tOutPresets);
    const pLbl: Record<string, string> = { auto: t('outlineAuto'), charcoal: t('outlineCharcoal'), umber: t('outlineUmber'), chalk: t('outlineChalk') };
    for (const p of OUTLINE_PRESETS) {
      const b = mk('button', 'wb-outline-btn') as HTMLButtonElement; b.type = 'button';
      attr(b, 'data-outline-preset', p); attr(b, 'aria-pressed', outlinePreset === p);
      const sw = mk('span', 'wb-outline-sw'); sw.style.background = resolveOutlineHex(p, stageModel.material) || '#090b10';
      b.appendChild(sw); b.appendChild(mk('span', '', pLbl[p] || p));
      on(b, 'click', () => { outlinePreset = p; outlineOn = true; if (player) player.setOutlinePreset(p, stageModel.material); renderTweakPanel(); syncRail(); opts.onStateChange && opts.onStateChange(); });
      tOutPresets.appendChild(b);
    }
    tHairTitle.textContent = t('hairLayersTitle');
    const hl = rig && player ? listHairLayers(rig, player.actionName, player.directionKey) : [];
    tHairEmpty.hidden = hl.length > 0; tHairRow.hidden = hl.length === 0; tHairEmpty.textContent = t('hairLayersEmpty'); clr(tHairRow);
    const hLbl: Record<HairLayerName, string> = { hair_back: t('hairBack'), hair_bangs: t('hairBangs'), hair_top: t('hairTop') };
    for (const k of hl) {
      const b = mk('button', 'pxs-pill', hLbl[k]) as HTMLButtonElement; b.type = 'button';
      attr(b, 'data-hair-layer', k); attr(b, 'aria-pressed', player ? player.hairVisibility[k] !== false : true);
      on(b, 'click', () => { if (player) { player.setHairLayerVisibility(k, !(player.hairVisibility[k] !== false)); renderTweakPanel(); syncRail(); opts.onStateChange && opts.onStateChange(); } });
      tHairRow.appendChild(b);
    }
    const cmp = Boolean(player && player.comparingOriginal);
    tCmp.textContent = cmp ? t('tweakComparing') : t('tweakCompare'); attr(tCmp, 'aria-pressed', cmp);
    tReset.textContent = t('tweakReset'); tJson.textContent = formatJsonCompact(deltaJson());
    tCopy.textContent = t('tweakCopyDelta'); tSend.textContent = t('tweakSendDelta');
    const ok = opts.canSendChat(); tSend.hidden = !ok; tSend.disabled = !ok || sending;
    syncSaveBtn(tSave, Boolean(rig), tHint, ok, zh() ? '可复制 Delta JSON 粘贴到对话中使用。' : 'Copy Delta JSON to paste into chat.');
  }

  const stopExpAnim = () => { if (expRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(expRaf); expRaf = 0; };
  const expDelayMs = () => (player ? Math.max(20, Math.round(player.frameDuration / Math.max(0.1, player.playbackSpeed))) : 100);
  const expOutlineHex = () => (player && !player.comparingOriginal ? resolveOutlineHex(player.outlinePreset, stageModel.material) : null);

  function renderExport(): void {
    stopExpAnim();
    expModal.hidden = !exportOpen; if (!exportOpen || !player || !rig) return;
    expTitle.textContent = t('exportTitle'); expScaleLbl.textContent = t('exportScale');
    expFmtLbl.textContent = t('exportFormat'); expFmtPng.textContent = t('exportFmtPng'); expFmtGif.textContent = t('exportFmtGif');
    attr(expFmtPng, 'aria-pressed', exportFormat === 'png'); attr(expFmtGif, 'aria-pressed', exportFormat === 'gif');
    attr(expClose, 'aria-label', t('close'));
    for (const s of ['1', '2', '4'] as const) attr(g(`export-scale-${s}`), 'aria-pressed', String(exportScale) === s);
    try {
      if (exportFormat === 'gif') {
        if (!player.frames.length) throw new Error('No frames available to export');
        expDl.textContent = t('exportDownloadGif');
        attr(expStage, 'data-backdrop', 'alpha');
        const outlineHex = expOutlineHex();
        const frames = outlineHex ? player.frames.map((f) => applyUnifiedOutline(f, outlineHex, offscreen)) : player.frames;
        const fw = Math.max(...frames.map((f) => f.width)), fh = Math.max(...frames.map((f) => f.height));
        const cw = fw * exportScale, ch = fh * exportScale, delayMs = expDelayMs(), flipped = player.effectiveFlipped;
        expCanvas.width = cw; expCanvas.height = ch;
        const draw = (idx: number) => {
          const f = frames[idx]; if (!f) return;
          const ctx = expCanvas.getContext('2d'); if (!ctx) return;
          ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, cw, ch);
          const canFlip = flipped && typeof ctx.save === 'function' && typeof ctx.translate === 'function' && typeof ctx.scale === 'function' && typeof ctx.restore === 'function';
          if (canFlip) { ctx.save(); ctx.translate(cw, 0); ctx.scale(-1, 1); ctx.drawImage(f as unknown as CanvasImageSource, 0, 0, f.width * exportScale, f.height * exportScale); ctx.restore(); }
          else ctx.drawImage(f as unknown as CanvasImageSource, 0, 0, f.width * exportScale, f.height * exportScale);
        };
        draw(0);
        if (!reduced() && frames.length > 1 && typeof requestAnimationFrame === 'function') {
          let t0 = 0, lastIdx = 0;
          const tick = (ts: number) => {
            if (!exportOpen || exportFormat !== 'gif' || !player) { expRaf = 0; return; }
            if (!t0) t0 = ts;
            const idx = Math.floor(Math.max(0, ts - t0) / delayMs) % frames.length;
            if (idx !== lastIdx) { lastIdx = idx; draw(idx); }
            expRaf = requestAnimationFrame(tick);
          };
          expRaf = requestAnimationFrame(tick);
        }
        expMeta.textContent = `${player.frameCount()}f · ${cw}×${ch} px @ ${exportScale}× · ${delayMs}ms`;
      } else {
        expDl.textContent = t('exportDownload');
        attr(expStage, 'data-backdrop', stageModel.material);
        const strip = renderSpriteStripCanvas(player.frames, { scale: exportScale, outlineHex: expOutlineHex(), flipped: player.effectiveFlipped, createCanvas: offscreen as unknown as (w: number, h: number) => CanvasLike });
        expCanvas.width = strip.width; expCanvas.height = strip.height;
        const ctx = expCanvas.getContext('2d');
        if (ctx) { ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, strip.width, strip.height); ctx.drawImage(strip as unknown as CanvasImageSource, 0, 0, strip.width, strip.height); }
        expMeta.textContent = `${player.frameCount()}f · ${strip.width}×${strip.height} px @ ${exportScale}×`;
      }
    } catch (e) { expMeta.textContent = e instanceof Error ? e.message : String(e); }
  }

  function applyChange(fn: () => void): void {
    if (!player) return;
    try {
      fn(); renderAppearance(); renderAction(); renderCompass(); applyStageMaterial(); updatePlay();
      if (timeline.children.length !== player.frameCount()) renderTimeline(player.frameCount());
      updateScrub(player.currentFrameIndex(), player.frameCount());
      if (drawer === 'vfx') renderVfxCtrl(); if (drawer === 'tweak') renderTweakPanel(); if (exportOpen) renderExport();
      drawInspect(); opts.onStateChange && opts.onStateChange();
    } catch (e) { err('Error: ' + (e instanceof Error ? e.message : 'decode failed')); }
  }

  function renderAll(): void {
    if (spdSel.children.length !== PLAYBACK_SPEEDS.length) fillSelect(spdSel, PLAYBACK_SPEEDS.map((s) => [String(s), `${s}×`]), String(player ? player.playbackSpeed : 1));
    spdSel.value = String(player ? player.playbackSpeed : 1);
    attr(zOut, 'aria-label', t('zoomOut')); zOut.title = t('zoomOut');
    attr(zIn, 'aria-label', t('zoomIn')); zIn.title = t('zoomIn');
    applyStageMaterial(); renderAppearance(); renderAction(); renderCompass(); updatePlay();
    if (player) renderTimeline(player.frameCount()); else updateScrub(lastFrame.index, lastFrame.count);
    syncRail(); if (drawer === 'vfx') renderVfxPanel(); if (drawer === 'tweak') renderTweakPanel(); if (exportOpen) renderExport(); drawInspect();
  }

  function setDrawer(next: WorkbenchDrawer): void {
    drawer = drawer === next && next !== 'none' ? 'none' : next;
    if (drawer !== 'tweak' && player && player.comparingOriginal) player.setComparingOriginal(false);
    if (drawer === 'tweak' && tweakId) equipGear(tweakId);
    if (drawer === 'vfx') renderVfxPanel(); else stopVfxAnim();
    if (drawer === 'tweak') renderTweakPanel();
    syncRail(); renderAppearance(); drawInspect(); opts.onOverlayChange && opts.onOverlayChange();
  }

  function setRig(nextRig: RigBundle, options: { keepScale?: boolean } = {}): void {
    rig = nextRig; outfitVal = ''; tweakId = ''; vfxId = ''; vfxDx = 0; vfxDy = 0; vfxTrig = 0; outlineOn = false; outlinePreset = 'auto';
    if (!player) player = new RigPlayer(canvas, { maxScale: MAX_ZOOM, minScale: 1, vfxBank, onFrame: (i, n) => { lastFrame = { index: i, count: n }; if (timeline.children.length !== n) renderTimeline(n); updateScrub(i, n); if (player) playBtn.textContent = player.playing ? t('pause') : t('play'); drawInspect(); } });
    else { player.stop(); player.vfxBank = vfxBank; }
    player.showWeapon = false; player.showHeadgear = false; player.showVfx = false; player.flipped = false;
    player.setOutlinePreset('none', stageModel.material); player.setOnionSkin(onionOn);
    player.setRig(nextRig, { lutName: 'original', keepScale: options.keepScale });
    const gList = allGear(); tweakId = gList.length ? gList[0]!.id : '';
    applyScale(options.keepScale ? player.scale : computeFitScale(nextRig));
    renderAll(); player.play(); updatePlay();
    playCtrl.onRigChanged(nextRig);
  }

  function reloadRig(
    nextRig: RigBundle,
    options: {
      actionName?: string | null;
      directionName?: string | null;
      outfitName?: string;
      lutName?: string;
      keepScale?: boolean;
    } = {},
  ): void {
    if (!player) { setRig(nextRig, { keepScale: options.keepScale }); return; }
    const prevAction = options.actionName !== undefined ? options.actionName : player.actionName;
    const prevDir = options.directionName !== undefined ? options.directionName : player.directionKey;
    const prevLut = options.lutName !== undefined ? options.lutName : player.lut;
    const nextOutfit = options.outfitName !== undefined ? options.outfitName : outfitVal;
    const keepScale = options.keepScale !== undefined ? options.keepScale : true;
    const prevShowWeapon = player.showWeapon;
    const prevWeaponId = player.weaponId;
    const prevShowHeadgear = player.showHeadgear;
    const prevHatId = player.hatId;
    const prevShowVfx = player.showVfx;
    rig = nextRig;
    outfitVal = nextOutfit;
    vfxId = ''; vfxDx = 0; vfxDy = 0; vfxTrig = 0;
    outlineOn = false; outlinePreset = 'auto';
    player.stop();
    player.vfxBank = vfxBank;
    player.showWeapon = false; player.showHeadgear = false; player.showVfx = false;
    player.setOutlinePreset('none', stageModel.material);
    player.setOnionSkin(onionOn);
    player.setRig(nextRig, { actionName: prevAction, directionName: prevDir, outfitName: nextOutfit, lutName: prevLut, keepScale });
    const nextWeapons = listWeapons(nextRig);
    const nextHats = listHats(nextRig);
    if (prevWeaponId && nextWeapons.some((w) => w.id === prevWeaponId)) {
      player.setWeaponId(prevWeaponId);
    } else if (prevShowWeapon && !prevWeaponId && nextWeapons.length > 0) {
      player.setShowWeapon(true);
    }
    if (prevHatId && nextHats.some((h) => h.id === prevHatId)) {
      player.setHatId(prevHatId);
    } else if (prevShowHeadgear && !prevHatId && nextHats.length > 0) {
      player.setShowHeadgear(true);
    }
    if (prevShowVfx) player.setShowVfx(true);
    const gList = allGear();
    if (!tweakId || !gList.some((x) => x.id === tweakId)) tweakId = gList.length ? gList[0]!.id : '';
    applyScale(keepScale ? player.scale : computeFitScale(nextRig));
    renderAll(); player.play(); updatePlay();
    playCtrl.onRigChanged(nextRig);
  }

  async function sendChatAction(msg: string): Promise<void> {
    if (sending || !opts.canSendChat() || !opts.onSendChat) return;
    sending = true; renderVfxCtrl(); renderTweakPanel();
    try {
      await opts.onSendChat(msg);
      toast(t('sentToChat'));
    } catch (e) {
      const f = (zh() ? '发送失败：' : 'Failed to send: ') + (e instanceof Error ? e.message : String(e || 'unknown error'));
      err(f); toast(f);
    } finally {
      sending = false; renderVfxCtrl(); renderTweakPanel();
    }
  }

  const playCtrl = createPlayController({
    doc,
    stage,
    rigWrap: canvas,
    getPlayer: () => player,
    getRig: () => rig,
    isChinese: zh,
    isBlocked: () => drawer !== 'none' || exportOpen || actionMenuOpen,
    onSyncActionUi: () => { renderAction(); renderCompass(); updatePlay(); drawInspect(); },
    onToast: toast,
  });

  function handleKeydown(ev: { key?: string; code?: string; repeat?: boolean; shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; target?: unknown; preventDefault?: () => void }): boolean {
    if (!ev || typeof ev.key !== 'string' || ev.metaKey || ev.altKey) return false;
    const tgt = ev.target as { tagName?: string; isContentEditable?: boolean } | null;
    const tag = tgt && tgt.tagName ? tgt.tagName.toUpperCase() : '';
    if (ev.key === 'Escape') {
      if (exportOpen) { exportOpen = false; renderExport(); syncRail(); opts.onOverlayChange && opts.onOverlayChange(); return true; }
      if (actionMenuOpen) { actionMenuOpen = false; renderAction(); return true; }
      if (drawer !== 'none') { setDrawer('none'); return true; }
      return false;
    }
    if ((tgt && (tgt.isContentEditable || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT')) || !player) return false;
    if (playCtrl.handleKeydown(ev)) return true;
    if (ev.ctrlKey) return false;
    if (drawer === 'tweak' && tweakId && /^Arrow/.test(ev.key)) {
      ev.preventDefault && ev.preventDefault();
      const s = ev.shiftKey ? 5 : 1;
      nudge(ev.key === 'ArrowLeft' ? -s : ev.key === 'ArrowRight' ? s : 0, ev.key === 'ArrowUp' ? -s : ev.key === 'ArrowDown' ? s : 0);
      return true;
    }
    if (ev.key === ' ' || ev.key === 'Spacebar') { ev.preventDefault && ev.preventDefault(); player.toggle(); updatePlay(); return true; }
    if (ev.key === 'ArrowLeft') { ev.preventDefault && ev.preventDefault(); applyChange(() => player!.stepFrame(-1)); return true; }
    if (ev.key === 'ArrowRight') { ev.preventDefault && ev.preventDefault(); applyChange(() => player!.stepFrame(1)); return true; }
    if (ev.key === 'f' || ev.key === 'F') { player.toggleFlip(); updatePlay(); drawInspect(); return true; }
    if (ev.key === 'b' || ev.key === 'B') { stageModel.cycle(); applyStageMaterial(); return true; }
    return false;
  }

  on(appCollapse, 'click', () => { appManual = true; renderAppearance(); drawInspect(); });
  on(appChip, 'click', () => { appManual = false; renderAppearance(); drawInspect(); });
  on(outfitSel, 'change', () => { if (player) { outfitVal = outfitSel.value || 'base'; applyChange(() => player!.selectOutfit(outfitVal)); } });
  on(weapSel, 'change', () => { if (player) { const id = weapSel.value || null; applyChange(() => { player!.setWeaponId(id); if (id) tweakId = id; }); } });
  on(hatSel, 'change', () => { if (player && !hatSel.disabled) { const id = hatSel.value || null; applyChange(() => { player!.setHatId(id); if (id) tweakId = id; }); } });
  on(vfxBtn, 'click', () => { if (player) { player.setShowVfx(!player.showVfx); renderAppearance(); } });
  on(bdDark, 'click', () => { stageModel.setMaterial('darkroom'); applyStageMaterial(); });
  on(bdPaper, 'click', () => { stageModel.setMaterial('paper'); applyStageMaterial(); });
  on(bdAlpha, 'click', () => { stageModel.setMaterial('alpha'); applyStageMaterial(); });
  on(zOut, 'click', () => player && applyScale(player.scale - 1));
  on(zIn, 'click', () => player && applyScale(player.scale + 1));
  on(zAuto, 'click', () => rig && applyScale(computeFitScale(rig)));
  on(stage, 'wheel', (e) => { if (!player) return; e.preventDefault && e.preventDefault(); applyScale(player.scale + ((e as WheelEvent).deltaY < 0 ? 1 : -1)); });
  on(stage, 'dblclick', () => rig && applyScale(computeFitScale(rig)));
  on(actToggle, 'click', () => { actionMenuOpen = !actionMenuOpen; renderAction(); opts.onOverlayChange && opts.onOverlayChange(); });
  on(playBtn, 'click', () => { if (player) { player.toggle(); updatePlay(); } });
  on(prevBtn, 'click', () => player && applyChange(() => player!.stepFrame(-1)));
  on(stepBtn, 'click', () => player && applyChange(() => player!.stepFrame(1)));
  on(flipBtn, 'click', () => { if (player) { player.toggleFlip(); updatePlay(); drawInspect(); } });
  on(spdSel, 'change', () => { const v = Number(spdSel.value) as PlaybackSpeed; if (player && Number.isFinite(v) && v > 0) player.setPlaybackSpeed(v); });
  on(loopBtn, 'click', () => { if (player) { player.setForceLoop(!player.forceLoop); updatePlay(); } });
  on(scrubBar, 'pointerdown', (e) => { const p = e as PointerEvent; if (typeof p.button === 'number' && p.button !== 0) return; scrubbing = true; scrubAt(p.clientX); });
  on(canvas, 'pointerdown', (e) => { if (drawer !== 'tweak' || !tweakId || !player) return; const p = e as PointerEvent; if (typeof p.button === 'number' && p.button !== 0) return; const c = curTw(); dragging = true; dStartX = p.clientX; dStartY = p.clientY; dStartDx = c.dx; dStartDy = c.dy; syncRail(); });
  const endPointer = () => { scrubbing = false; if (dragging) { dragging = false; syncRail(); } if (player && player.comparingOriginal) { player.setComparingOriginal(false); renderTweakPanel(); } };
  if (typeof window !== 'undefined') {
    on(window, 'pointermove', (e) => {
      const p = e as PointerEvent;
      if (scrubbing) scrubAt(p.clientX);
      if (dragging && player && tweakId) setTw({ dx: Math.max(-32, Math.min(32, dStartDx + Math.round(((p.clientX - dStartX) / Math.max(1, player.scale)) * (player.effectiveFlipped ? -1 : 1)))), dy: Math.max(-32, Math.min(32, dStartDy + Math.round((p.clientY - dStartY) / Math.max(1, player.scale)))) });
    });
    on(window, 'pointerup', endPointer);
    on(window, 'pointercancel', endPointer);
  }
  on(rVfx, 'click', () => setDrawer('vfx'));
  on(rTweak, 'click', () => setDrawer('tweak'));
  on(rOnion, 'click', () => { onionOn = !onionOn; if (player) player.setOnionSkin(onionOn); syncRail(); });
  on(rInspect, 'click', () => { inspectOn = !inspectOn; drawInspect(); syncRail(); });
  on(rExport, 'click', () => { exportOpen = !exportOpen; renderExport(); syncRail(); opts.onOverlayChange && opts.onOverlayChange(); });
  on(drwClose, 'click', () => setDrawer('none'));
  on(vSockSel, 'change', () => { vfxSock = vSockSel.value || 'center'; syncVfx(); });
  on(vBack, 'click', () => { vfxLayer = 'back'; syncVfx(); });
  on(vFront, 'click', () => { vfxLayer = 'front'; syncVfx(); });
  on(vTrigIn, 'input', () => { vfxTrig = Math.max(0, Math.floor(Number(vTrigIn.value) || 0)); syncVfx(); });
  on(vDxIn, 'input', () => { vfxDx = Math.round(Number(vDxIn.value) || 0); syncVfx(); });
  on(g('wb-vfx-dx-minus'), 'click', () => { vfxDx = Math.max(-32, vfxDx - 1); syncVfx(); });
  on(g('wb-vfx-dx-plus'), 'click', () => { vfxDx = Math.min(32, vfxDx + 1); syncVfx(); });
  on(vDyIn, 'input', () => { vfxDy = Math.round(Number(vDyIn.value) || 0); syncVfx(); });
  on(g('wb-vfx-dy-minus'), 'click', () => { vfxDy = Math.max(-32, vfxDy - 1); syncVfx(); });
  on(g('wb-vfx-dy-plus'), 'click', () => { vfxDy = Math.min(32, vfxDy + 1); syncVfx(); });
  on(vClear, 'click', () => { vfxId = ''; syncVfx(); renderVfxPanel(); });
  on(vCopy, 'click', async () => { if (!vfxId) return; const s = formatJsonCompact(buildVfxBindJson({ vfxId, socket: vfxSock, layer: vfxLayer, triggerFrame: vfxTrig, dx: vfxDx, dy: vfxDy })); const r = await copyTextWithFallback(s); toast(r === 'unavailable' ? s : t('copiedItem', { item: vfxId })); });
  on(vSend, 'click', () => { if (vfxId) void sendChatAction(formatVfxBindMessage({ vfxId, socket: vfxSock, layer: vfxLayer, triggerFrame: vfxTrig, dx: vfxDx, dy: vfxDy }, opts.getRigLabel())); });
  on(vSave, 'click', () => { void saveOverridesAction(); });
  on(tGearSel, 'change', () => { tweakId = tGearSel.value; equipGear(tweakId); renderAppearance(); renderTweakPanel(); drawInspect(); });
  on(tDxIn, 'input', () => setTw({ dx: Math.round(Number(tDxIn.value) || 0) }));
  on(g('wb-tweak-dx-minus'), 'click', () => nudge(-1, 0));
  on(g('wb-tweak-dx-plus'), 'click', () => nudge(1, 0));
  on(tDyIn, 'input', () => setTw({ dy: Math.round(Number(tDyIn.value) || 0) }));
  on(g('wb-tweak-dy-minus'), 'click', () => nudge(0, -1));
  on(g('wb-tweak-dy-plus'), 'click', () => nudge(0, 1));
  on(tBack, 'click', () => setTw({ layer: curTw().layer === 'back' ? null : 'back' }));
  on(tFront, 'click', () => setTw({ layer: curTw().layer === 'front' ? null : 'front' }));
  on(tOutToggle, 'click', () => { outlineOn = !outlineOn; if (player) player.setOutlinePreset(outlineOn ? outlinePreset : 'none', stageModel.material); renderTweakPanel(); syncRail(); opts.onStateChange && opts.onStateChange(); });
  const endCmp = () => { if (player && player.comparingOriginal) { player.setComparingOriginal(false); renderTweakPanel(); } };
  on(tCmp, 'pointerdown', () => { if (player) { player.setComparingOriginal(true); renderTweakPanel(); } });
  for (const e of ['pointerup', 'pointerleave', 'pointercancel']) on(tCmp, e, endCmp);
  on(tReset, 'click', () => { if (!player) return; player.clearGearTweaks(); outlineOn = false; outlinePreset = 'auto'; player.setOutlinePreset('none', stageModel.material); player.hairVisibility = {}; player.setComparingOriginal(false); player.setVfxOverlay(player.vfxOverlay); drawInspect(); renderTweakPanel(); syncRail(); opts.onStateChange && opts.onStateChange(); });
  on(tCopy, 'click', async () => { const s = formatJsonCompact(deltaJson()); const r = await copyTextWithFallback(s); toast(r === 'unavailable' ? s : t('copiedItem', { item: 'Delta JSON' })); });
  on(tSend, 'click', () => { void sendChatAction(formatTweakDeltaMessage(deltaJson(), opts.getRigLabel())); });
  on(tSave, 'click', () => { void saveOverridesAction(); });
  on(expClose, 'click', () => { exportOpen = false; renderExport(); syncRail(); opts.onOverlayChange && opts.onOverlayChange(); });
  on(expFmtPng, 'click', () => { if (exportFormat !== 'png') { exportFormat = 'png'; renderExport(); } });
  on(expFmtGif, 'click', () => { if (exportFormat !== 'gif') { exportFormat = 'gif'; renderExport(); } });
  for (const s of ['1', '2', '4'] as const) on(g(`export-scale-${s}`), 'click', () => { exportScale = Number(s) as 1 | 2 | 4; renderExport(); });
  on(expDl, 'click', () => {
    if (!player || !rig) return;
    try {
      if (exportFormat === 'gif') {
        const res = renderAnimatedGifBytes(player.frames, { scale: exportScale, frameDurationMs: expDelayMs(), loop: player.effectiveLoop() ? 'infinite' : 'once', outlineHex: expOutlineHex(), flipped: player.effectiveFlipped, createCanvas: offscreen as unknown as (w: number, h: number) => CanvasLike });
        const name = `${rig.id || 'rig'}-${player.actionName || 'idle'}${player.directionKey ? '-' + player.directionKey : ''}-${exportScale}x.gif`;
        toast(triggerGifDownload(res.bytes, name) ? name : t('copied'));
      } else {
        const strip = renderSpriteStripCanvas(player.frames, { scale: exportScale, outlineHex: expOutlineHex(), flipped: player.effectiveFlipped, createCanvas: offscreen as unknown as (w: number, h: number) => CanvasLike });
        const name = `${rig.id || 'rig'}-${player.actionName || 'idle'}-${exportScale}x.png`;
        toast(triggerCanvasPngDownload(strip, name) ? name : t('copied'));
      }
    } catch (e) { err(e instanceof Error ? e.message : String(e)); }
  });

  return {
    get player() { return player; },
    get drawer() { return drawer; },
    get exportOpen() { return exportOpen; },
    get actionMenuOpen() { return actionMenuOpen; },
    get appearanceCollapsed() { return isCollapsed(); },
    get inspectEnabled() { return inspectOn; },
    get onionEnabled() { return onionOn; },
    get tweakDirty() { return tweakDirty(); },
    get lastInspectLayout() { return lastLayout; },
    get lastFrame() { return lastFrame; },
    buildSlotOverrides,
    setVfxBank: (next: VfxBank | null) => {
      vfxBank = next;
      vCache.clear();
      if (player) player.vfxBank = next;
      if (drawer === 'vfx') renderVfxPanel();
      renderAppearance();
    },
    setPlayEnabled: (next: boolean, silent?: boolean) => {
      playCtrl.setEnabled(next, silent);
    },
    setRig,
    reloadRig,
    clearRig: () => {
      if (player) { player.pause(); player.stop(); }
      rig = null; dragging = false; scrubbing = false; exportOpen = false; actionMenuOpen = false;
      playCtrl.setEnabled(false, true);
      stopVfxAnim();
      stopExpAnim();
      if (expModal) expModal.hidden = true;
      if (actMenu) actMenu.hidden = true;
      attr(actToggle, 'aria-expanded', false);
      drawInspect(); syncRail();
    },
    setDrawer,
    closeDrawer: () => { if (drawer !== 'none') setDrawer('none'); },
    closeExport: () => { if (exportOpen) { exportOpen = false; renderExport(); syncRail(); opts.onOverlayChange && opts.onOverlayChange(); } },
    closeActionMenu: () => { if (actionMenuOpen) { actionMenuOpen = false; renderAction(); } },
    handleKeydown,
    applyScale,
    computeFitScale,
    applyStageMaterial,
    syncLayout: () => { syncRail(); renderAppearance(); drawInspect(); },
    syncPlayback: () => { updatePlay(); },
    renderAll,
    updateChatHint: () => { renderVfxCtrl(); renderTweakPanel(); },
    stop: () => { playCtrl.stop(); stopVfxAnim(); stopExpAnim(); if (player) player.stop(); },
  };
}
