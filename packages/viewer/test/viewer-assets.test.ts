import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ASSETS = new URL('../assets/', import.meta.url);

async function assetText(name: string): Promise<string> {
  return readFile(fileURLToPath(new URL(name, ASSETS)), 'utf8');
}

interface ManifestRig {
  id: string;
  profile: string;
  label: string;
  data: string;
  default?: boolean;
}

interface ViewerVfxAsset {
  schemaVersion: 'vfx-asset/1';
  id: string;
  label: string;
  frameDurationMs: number;
  loop: boolean;
  cell: number;
  strip: { width: number; height: number };
}

interface ViewerVfxBank {
  schemaVersion: 'vfx-bank/1';
  assets: Record<string, ViewerVfxAsset>;
}

interface ViewerVfxRef {
  vfxId: string;
  layer: 'back' | 'front';
  triggerFrame: number;
  endFrame?: number;
  offset?: { x: number; y: number };
  anchor?: string | { x: number; y: number };
}

interface ViewerOverrides {
  schemaVersion: string;
  slots: Record<string, unknown>;
  vfx?: Record<string, ViewerVfxRef[]>;
}

interface ViewerVfxPreviewBundle {
  cell: number;
  actions: Record<string, {
    id: string;
    frameDurationMs: number;
    loop: boolean;
    strip: { width: number; height: number; transparentIndex: number; indices: string; codec?: string };
    taxonomy?: { vfxRefs?: readonly { vfxId: string; layer: string; triggerFrame: number }[] };
  }>;
}

interface ViewerVfxViewport {
  width: number;
  height: number;
  baseOffsetY: number;
}

type ViewerVfxAnchor = string | { x: number; y: number } | undefined;

interface FakeVfxControl {
  disabled: boolean;
  textContent: string;
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
}

interface ViewerVfxUnavailableControls {
  toggle: FakeVfxControl;
  gallery: { querySelectorAll(selector: string): Iterable<FakeVfxControl> };
  badge: FakeVfxControl;
  preview?: FakeVfxControl;
  previewRig?: FakeVfxControl;
  previewToggle: FakeVfxControl;
  previewMeta: FakeVfxControl;
  status: FakeVfxControl;
  rafId?: number | null;
  cancelAnimationFrame?: (handle: number) => void;
}

interface ViewerAppModule {
  TOPDOWN_DIRECTIONS: readonly string[];
  SHEET_SCALES: readonly number[];
  DEFAULT_SHEET_SCALE: number;
  ISO8_DIRECTIONS: readonly string[];
  ISO8_MIRRORS: Readonly<Record<string, { from: string; flipX: boolean }>>;
  DEFAULT_LAYER_ORDER: readonly string[];
  RIGS_MANIFEST_SCHEMA: string;
  RIGS_MANIFEST_URL: string;
  zoomPresetsForCell(cell: number): number[];
  defaultZoomForCell(cell: number): number;
  directionModeForBundle(bundle: unknown): 'side2' | 'topdown4' | 'iso8';
  resolveActionDirection(action: unknown, direction?: string): {
    key: string;
    mirrored: boolean;
    view: { strip?: unknown; zOrder?: readonly string[] };
  };
  layersForView(view: unknown): readonly string[];
  parseRigsManifest(data: unknown): ManifestRig[];
  fetchRigsManifest(
    fetchImpl?: (url: string, init?: unknown) => Promise<{ ok: boolean; status?: number; json(): Promise<unknown> }>,
    url?: string,
  ): Promise<ManifestRig[]>;
  VFX_BANK_URL: string;
  parseVfxBank(data: unknown): ViewerVfxBank;
  fetchVfxBank(
    fetchImpl?: (url: string, init?: unknown) => Promise<{ ok: boolean; status?: number; json(): Promise<unknown> }>,
    url?: string,
  ): Promise<ViewerVfxBank>;
  vfxGalleryItems(bank: ViewerVfxBank): readonly { id: string; label: string }[];
  vfxToggleState(enabled: boolean): { ariaPressed: 'true' | 'false'; label: 'VFX on' | 'VFX off' };
  vfxCountLabel(count: number): string;
  applyVfxUnavailableState(
    controls: ViewerVfxUnavailableControls,
    error: unknown,
  ): { rafId: null; playing: false; enabled: false; selectedId: null; bank: null };
  vfxPreviewFrameIndex(asset: ViewerVfxAsset, elapsedMs: number): number;
  vfxPreviewBundle(asset: ViewerVfxAsset): ViewerVfxPreviewBundle;
  vfxActionFrameIndex(asset: ViewerVfxAsset, actionFrame: number, triggerFrame?: number): number;
  vfxStageAnchorPosition(
    anchor: ViewerVfxAnchor,
    cell: number,
    viewport: ViewerVfxViewport,
    sockets: Readonly<Record<string, { x: number; y: number }>>,
  ): { x: number; y: number } | null;
  selectInitialRig(rigs: ManifestRig[], requestedId: string | null): ManifestRig;
  isValidRigId(rigId: unknown): boolean;
  slotsApiUrl(rigId: string, multiRig?: boolean): string;
  palettePresetsForBundle(rb: unknown, actionId?: string, direction?: string): string[];
  headerStatsForBundle(bundle: unknown, actionId?: string, direction?: string): {
    profile: string;
    cell: string;
    dirs: string;
    sockets: string;
    palettes: string;
    baseColors: number;
  };
  stageCanvasSize(viewport: ViewerVfxViewport, zoom: number): { width: number; height: number };
  sheetExportSize(frames: number, viewport: ViewerVfxViewport, scale: number): { width: number; height: number };
  sheetScaleLabels(frames: number, scale: number): { meta: string; download: string };
  focusableSheetControls<T>(modal: { querySelectorAll(selector: string): Iterable<T> } | null): T[];
  trapFocusTarget<T>(controls: readonly T[], active: T | null, backwards: boolean): T | null;
  scopeNoteCopy(
    scope: 'all' | 'frame',
    context?: { actionCount?: number; actionId?: string; frameIndex?: number; frameTotal?: number; frameDurationMs?: number },
  ): string;
  cycleWeaponChoice(currentWeapon: string | null, weaponIds: readonly string[], backwards?: boolean): string | null;
  equipmentStatusCopy(input: { slotId: string; gearLabel: string | null; target: string; socketId: string; bareLabel?: string; noGearLabel?: string }): string;
  slotEditorSlotChoices(bundle: Record<string, unknown>): { id: string; label: string; socket: string }[];
  wardrobeSlotModels(
    bundle: Record<string, unknown>,
    loadout?: Record<string, string | null>,
  ): {
    slotId: string;
    label: string;
    socket: string;
    emptyLabel: string;
    visible: boolean;
    locked: boolean;
    lockReason: string;
    items: { id: string; label: string }[];
  }[];
  supportsHairCalibration(bundle: Record<string, unknown>): boolean;
  supportsCarryMode(bundle: Record<string, unknown>): boolean;
  syncHeadgearPicker(
    select: { closest(selector: string): { hidden?: boolean } | null } | null,
    bundle: { hats?: Record<string, unknown> },
  ): void;
  directionModeForAction(action: unknown): 'side2' | 'topdown4' | 'iso8';
  resolveDirectionChange(action: unknown, requested: string, currentDir?: string): {
    accepted: boolean;
    dir: string;
    resolved: { key: string; mirrored: boolean; view: unknown } | null;
  };
  defaultDirectionForAction(action: unknown, fallback?: string): string;
  filterPalettePresets(presets: readonly string[], query?: string): string[];
  clampPalettePreset(presets: readonly string[], current: string): { palette: string; clamped: boolean };
  weaponActionAffordance(bundle: unknown, weaponId: string | null, currentActionId?: string | null): {
    matchingActionIds: string[];
    quickJump: { id: string; label: string; text: string } | null;
  };
  compactOverrides(source: unknown): Record<string, unknown>;
  effectiveVfxRefs(overrides: unknown, actionId: string, baselineRefs?: readonly ViewerVfxRef[]): readonly ViewerVfxRef[];
  vfxBinderModel(overrides: unknown, actionId: string, baselineRefs?: readonly ViewerVfxRef[]): {
    source: 'override' | 'baseline';
    hasOverride: boolean;
    baselineCount: number;
    rows: readonly (ViewerVfxRef & { index: number; source: 'override' | 'baseline' })[];
  };
  bindVfxRef(overrides: unknown, actionId: string, ref: ViewerVfxRef, baselineRefs?: readonly ViewerVfxRef[]): ViewerOverrides;
  updateVfxRef(
    overrides: unknown,
    actionId: string,
    index: number,
    patch: Partial<ViewerVfxRef>,
    baselineRefs?: readonly ViewerVfxRef[],
  ): ViewerOverrides;
  removeVfxRef(overrides: unknown, actionId: string, index: number, baselineRefs?: readonly ViewerVfxRef[]): ViewerOverrides;
  resetVfxOverride(overrides: unknown, actionId: string): ViewerOverrides;
  formatVfxAnchor(anchor: string | { x: number; y: number } | undefined): string;
  parseVfxAnchor(text: unknown): string | { x: number; y: number } | undefined | null;
  isEditableTarget(target: unknown): boolean;
  slotArrowNudge(event: { key?: string; shiftKey?: boolean; target?: unknown } | null, context?: { tab?: string; scope?: string }): { key: string; delta: number } | null;
  nextTabForKeyboard(tabIds: readonly string[], currentTab: string, key: string): string | null;
  handleTabKeydown(
    event: { key?: string; preventDefault?: () => void; stopPropagation?: () => void } | null,
    tabIds: readonly string[],
    currentTab: string,
  ): string | null;
  syncPressedState(cards: Iterable<{ dataset?: { id?: string }; setAttribute(name: string, value: string): void }>, activeId: string | null): void;
  syncVfxBinderControl(control: { dataset?: { draft?: string }; value: string } | null, nextValue: string): boolean;
  nextVfxBinderControl<T>(controls: readonly T[], active: T | null, backwards?: boolean): T | null;
  collectVfxBinderDrafts(
    controls: Iterable<{
      dataset?: { draft?: string; vfxEdit?: string };
      value: string;
      closest?: (selector: string) => { dataset?: { vfxRow?: string } } | null;
    }>,
    renderedAction: string | null,
    action: string,
  ): Map<string, string>;
  vfxFocusKey(element: unknown): string | null;
  vfxFocusSelector(key: string | null): string | null;
  restoreVfxBinderFocus(root: { querySelector(selector: string): { focus(): void } | null } | null, key: string | null): boolean;
  vfxBinderFallbackTarget<T extends { disabled?: boolean }>(bindButton: T | null, resetButton: T | null): T | null;
  nextVfxBinderStatus(current: string, event?: { type?: string; message?: string } | null): string;
  putSlotOverrides<T>(
    fetchImpl: (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<T>,
    endpoint: string,
    overrides: unknown,
  ): Promise<T>;
}

async function loadViewerApp(): Promise<ViewerAppModule> {
  return import(new URL('../assets/app.js', import.meta.url).href) as Promise<ViewerAppModule>;
}

function legacyAction() {
  return { id: 'idle', strip: { width: 64 }, sockets: [], hairLayers: {}, outfits: {} };
}

const REQUIRED_VFX_IDS = [
  'vfx_slash_arc',
  'vfx_slash_after',
  'vfx_cast_charge',
  'vfx_cast_burst',
  'vfx_roll_ball',
  'vfx_skid_dust',
  'vfx_arrow_shot',
  'vfx_dual_cross',
  'vfx_exhaust_sweat',
  'vfx_heavy_smash',
  'vfx_lance_thrust',
  'vfx_punch_burst',
  'vfx_sprint_legs',
  'vfx_sprint_wind',
  'vfx_torch_flame_stk',
  'vfx_silver_rapier_thrust',
  'vfx_silver_scythe_cleave',
  'vfx_silver_whip_arc',
  'vfx_silver_reabsorb',
] as const;

function vfxBankFixture(): ViewerVfxBank {
  const palette = [[0, 0, 0], [255, 255, 255], [255, 160, 0], [255, 0, 0]];
  return {
    schemaVersion: 'vfx-bank/1',
    assets: Object.fromEntries(REQUIRED_VFX_IDS.map((id) => [id, {
      schemaVersion: 'vfx-asset/1' as const,
      id,
      label: id.replaceAll('vfx_', '').replaceAll('_', ' '),
      frameDurationMs: 100,
      loop: true,
      cell: 1,
      strip: {
        width: 3,
        height: 1,
        transparentIndex: 0,
        palette,
        indices: Buffer.from([1, 0, 1, 0, 1, 0]).toString('base64'),
        codec: 'rle-b64/1',
        groups: ['outline', 'glow', 'core', 'accent'],
        luts: { original: palette, ember: palette, frost: palette, forest: palette },
      },
    }])),
  };
}

function multiDirectionAction() {
  const view = (marker: string) => ({ strip: { marker }, sockets: [], hairLayers: {}, outfits: {} });
  return {
    id: 'walk',
    directions: {
      S: view('S'),
      E: view('E'),
      N: { ...view('N'), zOrder: ['base_body', 'outfit', 'hair_back', 'hair_top', 'back', 'front', 'outline'] },
    },
  };
}

test('rigs manifest declares the shipped bundle and every data file exists', async () => {
  const app = await loadViewerApp();
  const manifest = JSON.parse(await assetText('rigs-manifest.json')) as {
    schemaVersion: string;
    rigs: Array<{ id: string; profile: string; label: string; data: string; default?: boolean }>;
  };
  assert.equal(manifest.schemaVersion, 'pxs-rigs-manifest/1');
  assert.ok(Array.isArray(manifest.rigs) && manifest.rigs.length > 0);
  const shipped = manifest.rigs.find((rig) => rig.id === 'side_chibi_64_mvp');
  assert.ok(shipped, 'shipped side_chibi_64_mvp entry present');
  assert.equal(shipped.profile, 'side_chibi_64');
  assert.equal(shipped.data, './assets/mvp-data.json');
  assert.equal(shipped.default, true);
  assert.equal(manifest.rigs.filter((rig) => rig.default === true).length, 1);
  for (const rig of manifest.rigs) {
    assert.equal(app.isValidRigId(rig.id), true, `manifest rig id ${rig.id}`);
    assert.ok(rig.profile.length > 0 && rig.label.length > 0);
    await access(fileURLToPath(new URL(`../assets/${rig.data.replace(/^\.\/assets\//, '')}`, import.meta.url)));
  }
  assert.equal(app.isValidRigId('cozy_48_pilot'), true);
  for (const bad of ['__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty', '../evil', '', 'UPPER', 'a'.repeat(65)]) {
    assert.equal(app.isValidRigId(bad), false, `invalid rig id ${bad}`);
  }
});

interface DomNode {
  tag: string;
  attrs: Record<string, string>;
  children: DomNode[];
  text: string;
  parent: DomNode | null;
}

const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

function parseHtml(source: string): DomNode {
  const root: DomNode = { tag: '#root', attrs: {}, children: [], text: '', parent: null };
  const stack: DomNode[] = [root];
  const token = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g;
  let match: RegExpExecArray | null;
  while ((match = token.exec(source)) !== null) {
    if (match[4] !== undefined) {
      stack[stack.length - 1]!.text += match[4];
      continue;
    }
    if (match[2] === undefined) continue;
    const closing = match[1] === '/';
    const tag = match[2].toLowerCase();
    if (closing) {
      while (stack.length > 1 && stack[stack.length - 1]!.tag !== tag) stack.pop();
      if (stack.length > 1) stack.pop();
      continue;
    }
    const attrs: Record<string, string> = {};
    const attrRe = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    let attr: RegExpExecArray | null;
    while ((attr = attrRe.exec(match[3]!)) !== null) {
      if (attr[1] === '/') continue;
      attrs[attr[1]!] = attr[2] ?? attr[3] ?? attr[4] ?? '';
    }
    const node: DomNode = { tag, attrs, children: [], text: '', parent: stack[stack.length - 1]! };
    stack[stack.length - 1]!.children.push(node);
    if (!VOID_TAGS.has(tag) && !match[3]!.trim().endsWith('/')) stack.push(node);
  }
  return root;
}

function descendants(node: DomNode): DomNode[] {
  return node.children.flatMap((child) => [child, ...descendants(child)]);
}

function byDomId(root: DomNode, id: string): DomNode | undefined {
  return descendants(root).find((node) => node.attrs.id === id);
}

function hasClass(node: DomNode, className: string): boolean {
  return node.attrs.class?.split(/\s+/).includes(className) ?? false;
}

function textContent(node: DomNode): string {
  return `${node.text}${node.children.map(textContent).join('')}`;
}

test('viewer shell exposes manifest rig switcher, adaptive direction control and header stats in the DOM', async () => {
  const root = parseHtml(await assetText('index.html'));
  const switcher = byDomId(root, 'rig-switcher');
  assert.ok(switcher, 'rig switcher present');
  const rigSelect = byDomId(root, 'rig-select');
  assert.ok(rigSelect, 'rig select present');
  assert.equal(rigSelect.tag, 'select');
  assert.equal(rigSelect.parent, switcher, 'rig select is inside the rig switcher');
  assert.equal(switcher.tag, 'label');
  assert.equal(byDomId(root, 'direction-control')?.attrs.role, 'group');
  assert.equal(byDomId(root, 'flip-toggle')?.tag, 'button');
  assert.equal(byDomId(root, 'zoom-list')?.attrs.role, 'group');
  assert.equal(byDomId(root, 'action-tabs')?.attrs.role, 'group');
  for (const [id, label] of [['profile', 'Profile'], ['cell', 'Cell'], ['dirs', 'Dirs'], ['sockets', 'Sockets'], ['palettes', 'Palettes']] as const) {
    const value = byDomId(root, `stat-${id}`);
    assert.ok(value, `missing stat-${id}`);
    assert.equal(value.tag, 'strong');
    const labelNode = value.parent?.children.find((child) => child.tag === 'span');
    assert.equal(textContent(labelNode ?? value).trim(), label, `stat-${id} label`);
  }
});

test('viewer shell exposes an accessible VFX toggle, gallery and standalone preview', async () => {
  const root = parseHtml(await assetText('index.html'));
  const toggle = byDomId(root, 'vfx-toggle');
  assert.ok(toggle, 'VFX toggle present');
  assert.equal(toggle.tag, 'button');
  assert.equal(toggle.attrs['aria-pressed'], 'true');
  const gallery = byDomId(root, 'vfx-gallery');
  assert.ok(gallery, 'VFX gallery present');
  assert.equal(gallery.attrs.role, 'group');
  assert.ok(gallery.attrs['aria-label']?.length);
  assert.equal(byDomId(root, 'vfx-preview')?.tag, 'canvas');
  const vfxCard = descendants(root).find((node) => hasClass(node, 'vfx-card'));
  assert.ok(vfxCard, 'VFX card present');
  const vfxBadge = descendants(vfxCard).find((node) => hasClass(node, 'badge'));
  assert.ok(vfxBadge, 'VFX badge present');
  assert.equal(textContent(vfxBadge).trim(), 'Loading…');
});

test('viewer layout separates the Action Browser, stage toolbar and direction strip', async () => {
  const root = parseHtml(await assetText('index.html'));
  const actionTabs = byDomId(root, 'action-tabs');
  const playToggle = byDomId(root, 'play-toggle');
  const openSheet = byDomId(root, 'open-sheet-btn');
  const direction = byDomId(root, 'direction-control');
  assert.ok(actionTabs && playToggle && openSheet && direction, 'required layout controls present');

  const ancestor = (node: DomNode, predicate: (candidate: DomNode) => boolean) => {
    for (let current = node.parent; current; current = current.parent) {
      if (predicate(current)) return current;
    }
    return undefined;
  };
  const inside = (node: DomNode, container: DomNode) => Boolean(ancestor(node, (candidate) => candidate === container));

  const actionBrowser = ancestor(actionTabs, (node) => hasClass(node, 'action-browser'));
  assert.ok(actionBrowser, 'action tabs live inside a dedicated Action Browser');
  assert.ok(!inside(playToggle, actionBrowser), 'Action Browser does not hold playback controls');

  const stageToolbar = ancestor(playToggle, (node) => hasClass(node, 'stage-toolbar'));
  assert.ok(stageToolbar, 'playback controls live inside .stage-toolbar');
  assert.ok(inside(openSheet, stageToolbar), '#open-sheet-btn lives inside .stage-toolbar');
  assert.ok(!inside(actionTabs, stageToolbar), '#action-tabs stays outside .stage-toolbar');

  const directionStrip = ancestor(direction, (node) => hasClass(node, 'direction-strip'));
  assert.ok(directionStrip, '#direction-control lives inside a reserved direction strip');
  assert.ok(!inside(direction, stageToolbar), 'reserved direction strip is separate from .stage-toolbar');
  assert.ok(!inside(actionTabs, directionStrip));
  assert.ok(!inside(playToggle, directionStrip));
});

test('viewer layout places VFX Gallery below the timeline and keeps Studio to wardrobe and palette', async () => {
  const root = parseHtml(await assetText('index.html'));
  const timeline = byDomId(root, 'timeline');
  const vfxCard = descendants(root).find((node) => hasClass(node, 'vfx-card'));
  const studio = byDomId(root, 'studio-panel');
  assert.ok(timeline && vfxCard && studio, 'timeline, VFX card and Studio panel present');

  const stagePanel = descendants(root).find((node) => hasClass(node, 'stage-panel'));
  assert.ok(stagePanel, 'timeline lives in the center stage column');
  assert.ok(stagePanel === timeline.parent || descendants(stagePanel).includes(timeline), 'timeline lives in the center stage column');
  assert.ok(descendants(stagePanel).includes(vfxCard), '.vfx-card lives in the center stage column');
  assert.ok(!descendants(studio).includes(vfxCard), '.vfx-card is not a descendant of #studio-panel');
  const order = descendants(root);
  assert.ok(order.indexOf(vfxCard) > order.indexOf(timeline), '.vfx-card follows .timeline');

  for (const [id, label] of [['wardrobe-title', 'Wardrobe'], ['palette-title', 'Palette LUT']] as const) {
    const title = byDomId(studio, id);
    assert.ok(title, `Studio exposes ${label}`);
    assert.ok(textContent(title).trim().length > 0);
  }
  assert.equal(byDomId(studio, 'zoom-title'), undefined, 'Studio no longer hosts the standalone Zoom card');
  assert.equal(byDomId(root, 'rig-footnote'), undefined, 'verbose debug footnote removed');
  const zoomList = byDomId(root, 'zoom-list');
  assert.ok(zoomList && descendants(stagePanel).includes(zoomList), 'stage panel hosts #zoom-list');
  assert.ok(!textContent(studio).includes('VFX Gallery'), 'Studio does not expose the VFX Gallery');
});

test('viewer layout hides the sprite sheet behind a closed-by-default accessible modal', async () => {
  const root = parseHtml(await assetText('index.html'));
  const main = descendants(root).find((node) => node.tag === 'main');
  assert.ok(main, 'main flow present');
  assert.ok(!descendants(main).some((node) => hasClass(node, 'sheet-panel')), '.sheet-panel is absent from the main flow');

  const modal = byDomId(root, 'sheet-modal');
  assert.ok(modal, '#sheet-modal present');
  assert.notEqual(modal.attrs.hidden, undefined, '#sheet-modal hidden by default');
  assert.equal(modal.attrs.role, 'dialog');
  assert.equal(modal.attrs['aria-modal'], 'true');
  for (const id of ['sheet-title', 'sheet-meta', 'sheet-canvas', 'download-png']) {
    assert.ok(byDomId(modal, id), `#sheet-modal contains #${id}`);
  }
  const closeButton = byDomId(modal, 'sheet-close');
  assert.ok(closeButton, '#sheet-modal has #sheet-close');
  assert.equal(closeButton.tag, 'button');
  assert.equal(textContent(closeButton).trim(), 'Close');
});

test('viewer shell copy describes the Z0–Z8 layer range', async () => {
  const root = parseHtml(await assetText('index.html'));
  const copy = textContent(root);
  assert.ok(copy.includes('Z0–Z8'), 'Z0–Z8 copy present');
  assert.ok(!copy.includes('Z0–Z7'), 'no stale Z0–Z7 copy');
});

test('Viewer VFX helpers load banks, list 19 assets, expose toggle state and select preview frames', async () => {
  const app = await loadViewerApp();
  const fixture = vfxBankFixture();
  const requestedUrls: string[] = [];
  const fetched = await app.fetchVfxBank(async (url) => {
    requestedUrls.push(url);
    return { ok: true, json: async () => fixture };
  });
  assert.deepEqual(requestedUrls, [app.VFX_BANK_URL]);
  assert.equal(app.VFX_BANK_URL, './assets/vfx-bank.json');
  assert.deepEqual(fetched, fixture);
  assert.deepEqual(app.parseVfxBank(fixture), fixture);
  assert.throws(() => app.parseVfxBank({ schemaVersion: 'wrong', assets: {} }), /invalid VFX bank/);
  await assert.rejects(
    app.fetchVfxBank(async () => ({ ok: false, status: 404, json: async () => ({}) })),
    /VFX bank/,
  );

  const gallery = app.vfxGalleryItems(fetched);
  assert.deepEqual(gallery.map((item) => item.id), REQUIRED_VFX_IDS);
  assert.ok(gallery.every((item) => item.label.length > 0));
  const shippedBank = app.parseVfxBank(JSON.parse(await assetText('vfx-bank.json')));
  assert.deepEqual(Object.keys(shippedBank.assets).sort(), [...REQUIRED_VFX_IDS].sort());
  assert.ok(!Object.keys(shippedBank.assets).some((id) => id.includes('mercury')), 'no mercury ids shipped');
  assert.equal((shippedBank.assets.vfx_torch_flame_stk as { kind?: string } | undefined)?.kind, 'sticker-prop-flame');
  assert.deepEqual(app.vfxToggleState(true), { ariaPressed: 'true', label: 'VFX on' });
  assert.deepEqual(app.vfxToggleState(false), { ariaPressed: 'false', label: 'VFX off' });
  assert.equal(app.vfxCountLabel(gallery.length), '19 assets');
  assert.equal(app.vfxCountLabel(0), '0 assets');
  assert.equal(app.vfxCountLabel(1), '1 asset');

  const asset = fetched.assets.vfx_slash_arc!;
  assert.deepEqual([0, 99, 100, 299, 300, 650].map((ms) => app.vfxPreviewFrameIndex(asset, ms)), [0, 0, 1, 2, 0, 0]);
  const nonLooping = { ...asset, loop: false };
  assert.deepEqual([0, 100, 299, 300, 1000].map((ms) => app.vfxPreviewFrameIndex(nonLooping, ms)), [0, 1, 2, 2, 2]);
});

test('Viewer VFX bank failure resets all VFX controls to a disabled, unpressed, non-playing state', async () => {
  const app = await loadViewerApp();
  const fakeControl = () => {
    const attrs = new Map<string, string>();
    return {
      disabled: false,
      textContent: '',
      setAttribute(name: string, value: string) { attrs.set(name, value); },
      getAttribute(name: string) { return attrs.get(name) ?? null; },
    };
  };
  const toggle = fakeControl();
  const galleryButton = fakeControl();
  const galleryButton2 = fakeControl();
  const badge = fakeControl();
  const preview = fakeControl();
  const previewRig = fakeControl();
  const previewToggle = fakeControl();
  const previewMeta = fakeControl();
  const status = fakeControl();
  toggle.textContent = 'VFX on';
  toggle.setAttribute('aria-pressed', 'true');
  badge.textContent = '19 assets';
  previewToggle.textContent = 'Pause';
  previewToggle.setAttribute('aria-pressed', 'true');
  galleryButton.setAttribute('aria-pressed', 'true');
  const canceled: number[] = [];
  const reset = app.applyVfxUnavailableState({
    toggle,
    gallery: { querySelectorAll: () => [galleryButton, galleryButton2] },
    badge,
    preview,
    previewRig,
    previewToggle,
    previewMeta,
    status,
    rafId: 42,
    cancelAnimationFrame: (handle: number) => canceled.push(handle),
  }, new Error('HTTP 404'));

  assert.deepEqual(canceled, [42]);
  assert.equal(toggle.disabled, true);
  assert.equal(toggle.getAttribute('aria-pressed'), 'false');
  assert.equal(toggle.textContent, 'VFX unavailable');
  for (const button of [galleryButton, galleryButton2]) {
    assert.equal(button.disabled, true);
    assert.equal(button.getAttribute('aria-pressed'), 'false');
  }
  assert.equal(badge.textContent, 'Unavailable');
  assert.equal(previewRig.getAttribute('paused'), 'true');
  assert.equal(previewRig.getAttribute('show-vfx'), 'false');
  assert.equal(previewToggle.disabled, true);
  assert.equal(previewToggle.getAttribute('aria-pressed'), 'false');
  assert.equal(previewToggle.textContent, 'Unavailable');
  assert.equal(preview.getAttribute('aria-label'), 'VFX preview unavailable');
  assert.equal(previewMeta.textContent, 'VFX unavailable');
  assert.equal(status.textContent, 'VFX bank unavailable: HTTP 404');
  assert.deepEqual(reset, { rafId: null, playing: false, enabled: false, selectedId: null, bank: null });

  const failureStatusFor = (error: unknown) => {
    const freshStatus = fakeControl();
    app.applyVfxUnavailableState({
      toggle: fakeControl(),
      gallery: { querySelectorAll: () => [] },
      badge: fakeControl(),
      preview: fakeControl(),
      previewRig: fakeControl(),
      previewToggle: fakeControl(),
      previewMeta: fakeControl(),
      status: freshStatus,
    }, error);
    return freshStatus.textContent;
  };
  assert.equal(failureStatusFor(new Error('VFX bank unavailable: HTTP 404')), 'VFX bank unavailable: HTTP 404');
  assert.equal(failureStatusFor(new Error('invalid VFX bank')), 'VFX bank unavailable: invalid VFX bank');
  assert.equal(failureStatusFor(new Error('Failed to fetch')), 'VFX bank unavailable: Failed to fetch');
  assert.equal(failureStatusFor(new Error('Unexpected token < in JSON')), 'VFX bank unavailable: Unexpected token < in JSON');
  const fetchFailure = await app.fetchVfxBank(async () => ({ ok: false, status: 404, json: async () => ({}) }))
    .catch((error: unknown) => error);
  assert.ok(fetchFailure instanceof Error);
  assert.equal(failureStatusFor(fetchFailure), 'VFX bank unavailable: HTTP 404');
});

test('Viewer VFX preview helpers build a transparent bundle and select action-relative frames', async () => {
  const app = await loadViewerApp();
  const asset = { ...vfxBankFixture().assets.vfx_slash_arc!, frameDurationMs: 33.3 };
  const bundle = app.vfxPreviewBundle(asset);
  const actions = Object.values(bundle.actions);
  assert.equal(actions.length, 1);
  const action = actions[0]!;
  const frameCount = asset.strip.width / asset.cell;

  assert.equal(bundle.cell, asset.cell);
  assert.equal(action.strip.width / asset.cell, frameCount);
  assert.equal(action.strip.height, asset.cell);
  assert.equal(action.frameDurationMs, asset.frameDurationMs);
  assert.equal(action.loop, asset.loop);
  assert.equal(action.strip.codec, 'raw-b64/1');
  assert.equal(action.strip.transparentIndex, 0);
  const baseIndices = Buffer.from(action.strip.indices, 'base64');
  assert.equal(baseIndices.length, frameCount * asset.cell * asset.cell);
  assert.ok(baseIndices.every((index) => index === action.strip.transparentIndex));
  assert.equal(action.taxonomy?.vfxRefs?.length, 1);
  const vfxRef = action.taxonomy!.vfxRefs![0]!;
  assert.equal(vfxRef.vfxId, asset.id);
  assert.equal(vfxRef.layer, 'front');
  assert.equal(vfxRef.triggerFrame, 0);
  assert.equal(app.vfxActionFrameIndex(asset, 3), 0);
  assert.equal(app.vfxActionFrameIndex(asset, 4, 1), 0);
});

test('Viewer stage VFX anchors use centered, point and offset socket positions', async () => {
  const app = await loadViewerApp();
  const cell = 64;
  const viewport = { width: 64, height: 80, baseOffsetY: 14 };
  const sockets = { hand_R: { x: 50, y: 52 } };

  assert.deepEqual(app.vfxStageAnchorPosition(undefined, cell, viewport, sockets), { x: 32, y: 46 });
  assert.deepEqual(app.vfxStageAnchorPosition({ x: 10, y: 20 }, cell, viewport, sockets), { x: 10, y: 34 });
  assert.deepEqual(app.vfxStageAnchorPosition('hand_R', cell, viewport, sockets), { x: 50, y: 52 });
  assert.equal(app.vfxStageAnchorPosition('missing', cell, viewport, sockets), null);
});

test('viewer app is manifest-driven and derives shell behavior from arbitrary rig bundles', async () => {
  const app = await loadViewerApp();
  const manifest = {
    schemaVersion: 'pxs-rigs-manifest/1',
    rigs: [
      { id: 'alpha_rig', profile: 'alpha_profile', label: 'Alpha', data: './assets/alpha.json', default: true },
      { id: 'beta_rig', profile: 'beta_profile', label: 'Beta', data: './assets/beta.json' },
    ],
  } as const;
  const requestedUrls: string[] = [];
  const fetched = await app.fetchRigsManifest(async (url) => {
    requestedUrls.push(url);
    return { ok: true, json: async () => manifest };
  });
  assert.deepEqual(requestedUrls, [app.RIGS_MANIFEST_URL]);
  assert.equal(app.RIGS_MANIFEST_URL, './assets/rigs-manifest.json');
  assert.deepEqual(fetched, manifest.rigs);
  assert.equal(app.selectInitialRig(fetched, 'beta_rig').id, 'beta_rig');
  assert.equal(app.selectInitialRig(fetched, 'missing_rig').id, 'alpha_rig');
  assert.equal(app.selectInitialRig(fetched, null).id, 'alpha_rig');

  const fallback = await app.fetchRigsManifest(async () => ({ ok: false, status: 404, json: async () => ({}) }));
  assert.deepEqual(fallback, [{ id: 'legacy', profile: '', label: 'Legacy rig', data: './assets/mvp-data.json', default: true }]);
  assert.throws(() => app.parseRigsManifest({ schemaVersion: 'wrong', rigs: [] }), /invalid rigs manifest/);
  assert.throws(() => app.parseRigsManifest({ schemaVersion: app.RIGS_MANIFEST_SCHEMA, rigs: [] }), /invalid rigs manifest/);
  for (const bad of ['__proto__', 'constructor', 'prototype', 'toString', '../evil']) {
    assert.throws(() => app.parseRigsManifest({
      schemaVersion: app.RIGS_MANIFEST_SCHEMA,
      rigs: [{ id: bad, profile: 'p', label: 'Bad', data: './assets/mvp-data.json' }],
    }), /invalid rigs manifest/, `manifest rejects reserved id ${bad}`);
  }
  assert.throws(() => app.parseRigsManifest({
    schemaVersion: app.RIGS_MANIFEST_SCHEMA,
    rigs: [
      { id: 'dup_rig', profile: 'p', label: 'One', data: './a.json' },
      { id: 'dup_rig', profile: 'p', label: 'Two', data: './b.json' },
    ],
  }), /invalid rigs manifest/);

  const fakeStrip = (presets: string[], colors = 2) => ({
    palette: Array.from({ length: colors }, (_, i) => [i, i, i]),
    luts: Object.fromEntries(presets.map((preset) => [preset, []])),
  });
  const sideBundle = {
    profile: 'custom_side_profile',
    cell: 32,
    viewport: { width: 32, height: 40 },
    actions: { idle: { strip: fakeStrip(['ember', 'original']), sockets: [{ sockets: { a: {}, b: {}, c: {} } }] } },
  };
  assert.deepEqual(app.headerStatsForBundle(sideBundle), {
    profile: 'custom_side_profile', cell: '32 × 40', dirs: '2 (R/L)', sockets: '5', palettes: '2 LUT', baseColors: 2,
  });
  const quadrupedSocketBundle = {
    ...structuredClone(sideBundle),
    slotSchema: {
      sockets: ['weapon_float', 'back', 'head_top'],
      equipmentSlots: [
        { id: 'weapon_float', label: 'Float Weapon', socket: 'weapon_float', kind: 'weapon' },
        { id: 'back', label: 'Back', socket: 'back', kind: 'back' },
        { id: 'headgear', label: 'Headgear', socket: 'head_top', kind: 'hat' },
      ],
    },
  };
  assert.equal(app.headerStatsForBundle(quadrupedSocketBundle).sockets, '3', '#stat-sockets reflects slotSchema.sockets.length');
  const topBundle = {
    profile: 'custom_top_profile',
    cell: 48,
    viewport: { width: 48, height: 60 },
    actions: {
      walk: {
        directions: {
          S: { strip: fakeStrip(['original', 'frost'], 2), sockets: [{ sockets: { a: {}, b: {}, c: {}, d: {} } }] },
          E: { strip: fakeStrip(['original', 'ember', 'forest'], 3), sockets: [{ sockets: { a: {}, b: {} } }] },
          N: { strip: fakeStrip(['frost'], 1), sockets: [{ sockets: { a: {} } }] },
        },
      },
    },
  };
  const statsFor = (direction: string) => app.headerStatsForBundle(topBundle, 'walk', direction);
  const expectedS = { profile: 'custom_top_profile', cell: '48 × 60', dirs: '4 (S/E/N/W)', sockets: '5', palettes: '2 LUT', baseColors: 2 };
  assert.deepEqual(app.headerStatsForBundle(topBundle), expectedS, 'default stats keep the first stored direction');
  assert.deepEqual(statsFor('S'), expectedS);
  assert.deepEqual(statsFor('E'), {
    profile: 'custom_top_profile', cell: '48 × 60', dirs: '4 (S/E/N/W)', sockets: '5', palettes: '3 LUT', baseColors: 3,
  });
  assert.deepEqual(statsFor('N'), {
    profile: 'custom_top_profile', cell: '48 × 60', dirs: '4 (S/E/N/W)', sockets: '5', palettes: '1 LUT', baseColors: 1,
  });
  assert.deepEqual(statsFor('W'), statsFor('E'), 'W mirrors the active E direction view');
  assert.deepEqual(statsFor('S'), expectedS, 'switching back to S restores S header stats');
  assert.deepEqual(app.palettePresetsForBundle(topBundle, 'walk', 'S'), ['original', 'frost']);
  assert.deepEqual(app.palettePresetsForBundle(topBundle, 'walk', 'E'), ['original', 'ember', 'forest']);
  assert.deepEqual(app.palettePresetsForBundle(topBundle, 'walk', 'N'), ['frost']);
  assert.deepEqual(app.palettePresetsForBundle(topBundle, 'walk', 'W'), ['original', 'ember', 'forest']);
  assert.deepEqual(app.palettePresetsForBundle(topBundle), ['original', 'frost'], 'default palette presets keep the first stored direction');

  assert.equal(app.slotsApiUrl('alpha_rig', false), '/api/slots');
  assert.equal(app.slotsApiUrl('alpha_rig', true), '/api/slots?rig=alpha_rig');
  assert.equal(app.slotsApiUrl('rig/../x', true), '/api/slots?rig=rig%2F..%2Fx');
});

test('zoom presets adapt to cell size while preserving side_chibi_64 default', async () => {
  const { zoomPresetsForCell, defaultZoomForCell } = await loadViewerApp();
  assert.deepEqual(zoomPresetsForCell(32), [10, 12, 16]);
  assert.deepEqual(zoomPresetsForCell(48), [8, 10, 12]);
  assert.deepEqual(zoomPresetsForCell(64), [6, 8, 10]);
  assert.deepEqual(zoomPresetsForCell(128), [3, 4, 6]);
  assert.deepEqual(zoomPresetsForCell(96), [6, 8, 10]);
  assert.equal(defaultZoomForCell(64), 8);
  assert.equal(defaultZoomForCell(48), 8);
  assert.equal(defaultZoomForCell(32), 10);
  assert.equal(defaultZoomForCell(128), 3);
});

test('shipped cozy_48_iso8 bundle exposes the eight-direction compass order and exact stats', async () => {
  const app = await loadViewerApp();
  assert.deepEqual(app.ISO8_DIRECTIONS, ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW']);
  assert.deepEqual(app.ISO8_MIRRORS, {
    NW: { from: 'NE', flipX: true },
    W: { from: 'E', flipX: true },
    SW: { from: 'SE', flipX: true },
  });
  const bundle = JSON.parse(await assetText('cozy48-iso8-data.json')) as {
    profile: string;
    actions: Record<string, { directions: Record<string, unknown> }>;
  };
  assert.equal(bundle.profile, 'cozy_48_iso8');
  assert.equal(app.directionModeForBundle(bundle), 'iso8');
  assert.equal(app.headerStatsForBundle(bundle).dirs, '8 (S/SE/E/NE/N/NW/W/SW)');
  const action = bundle.actions.walk!;
  for (const direction of ['S', 'SE', 'E', 'NE', 'N']) {
    const resolved = app.resolveActionDirection(action, direction);
    assert.equal(resolved.key, direction);
    assert.equal(resolved.mirrored, false);
    assert.equal(resolved.view, action.directions[direction]);
  }
  for (const [direction, source] of [['NW', 'NE'], ['W', 'E'], ['SW', 'SE']] as const) {
    const resolved = app.resolveActionDirection(action, direction);
    assert.equal(resolved.key, source);
    assert.equal(resolved.mirrored, true);
    assert.equal(resolved.view, action.directions[source]);
  }
  assert.throws(() => app.resolveActionDirection(action, 'Q'), /unknown direction/);

  const customIso = {
    profile: 'custom_profile',
    actions: { walk: { directions: { S: {}, SE: {}, E: {}, NE: {}, N: {} } } },
  };
  assert.equal(app.directionModeForBundle(customIso), 'iso8', 'iso8 detected from direction keys, not profile name');
  const misleadingProfile = {
    profile: 'cozy_48_iso8',
    actions: { walk: { directions: { S: {}, E: {}, N: {} } } },
  };
  assert.equal(app.directionModeForBundle(misleadingProfile), 'topdown4');
});

test('stage hosts compact zoom without standalone Zoom card or debug footnote', async () => {
  const root = parseHtml(await assetText('index.html'));
  const stagePanel = descendants(root).find((node) => hasClass(node, 'stage-panel'));
  const studio = byDomId(root, 'studio-panel');
  const zoomList = byDomId(root, 'zoom-list');
  const zoomCaption = byDomId(root, 'zoom-caption');
  assert.ok(stagePanel && studio && zoomList && zoomCaption, 'stage panel, Studio, zoom list and caption present');
  assert.equal(zoomList.attrs.role, 'group');
  assert.ok(descendants(stagePanel).includes(zoomList), '#zoom-list lives in the stage panel');
  const caption = descendants(stagePanel).find((node) => hasClass(node, 'stage-caption'));
  assert.ok(caption && descendants(caption).includes(zoomList), '#zoom-list lives in .stage-caption');
  assert.equal(byDomId(root, 'zoom-title'), undefined, 'standalone Zoom card removed');
  assert.equal(byDomId(root, 'rig-footnote'), undefined, 'verbose #rig-footnote removed');
  assert.ok(!descendants(studio).includes(zoomList), '#zoom-list is not in #studio-panel');
  assert.ok(textContent(root).includes('Character Studio'), 'exact Character Studio brand preserved');
});

test('stage zoom presets produce at least 40px height deltas', async () => {
  const app = await loadViewerApp();
  const rigs = [
    { cell: 32, height: 40 },
    { cell: 48, height: 60 },
    { cell: 64, height: 80 },
    { cell: 128, height: 160 },
  ];
  for (const { cell, height } of rigs) {
    const presets = app.zoomPresetsForCell(cell);
    const heights = presets.map((zoom) => app.stageCanvasSize({ width: cell, height, baseOffsetY: 0 }, zoom).height);
    for (let i = 1; i < heights.length; i += 1) {
      assert.ok(heights[i]! - heights[i - 1]! >= 40, `cell ${cell}: ${presets[i - 1]}×→${presets[i]}× delta >= 40px`);
    }
  }
});

test('Sheet PNG modal exposes independent 1×/2×/4×/8× scale with matching labels and export size', async () => {
  const app = await loadViewerApp();
  const root = parseHtml(await assetText('index.html'));
  const modal = byDomId(root, 'sheet-modal');
  assert.ok(modal, '#sheet-modal present');
  const scaleGroup = byDomId(modal, 'sheet-scale');
  assert.ok(scaleGroup, '#sheet-scale present inside #sheet-modal');
  assert.equal(scaleGroup.attrs.role, 'group');
  const scaleButtons = descendants(scaleGroup).filter((node) => node.tag === 'button');
  assert.deepEqual(scaleButtons.map((node) => node.attrs['data-sheet-scale']), ['1', '2', '4', '8']);
  assert.deepEqual(scaleButtons.map((node) => textContent(node).trim()), ['1×', '2×', '4×', '8×']);
  assert.deepEqual(scaleButtons.map((node) => node.attrs['aria-pressed']), ['false', 'false', 'true', 'false'], '4× selected by default');
  const download = byDomId(modal, 'download-png');
  assert.ok(download, '#download-png present');
  assert.equal(textContent(download).trim(), 'Download PNG · 4×', 'default download label matches 4×');

  assert.deepEqual([...app.SHEET_SCALES], [1, 2, 4, 8]);
  assert.equal(app.DEFAULT_SHEET_SCALE, 4);
  const viewport = { width: 64, height: 80, baseOffsetY: 14 };
  for (const scale of app.SHEET_SCALES) {
    assert.deepEqual(app.sheetExportSize(4, viewport, scale), { width: 256 * scale, height: 80 * scale }, `export size at ${scale}×`);
    assert.deepEqual(app.sheetScaleLabels(4, scale), {
      meta: `4 frames at ${scale}×`,
      download: `Download PNG · ${scale}×`,
    });
  }
});

test('Sheet PNG modal scale controls are inside the Tab focus trap', async () => {
  const app = await loadViewerApp();
  const root = parseHtml(await assetText('index.html'));
  const modal = byDomId(root, 'sheet-modal');
  assert.ok(modal, '#sheet-modal present');
  const controls = descendants(modal).filter((node) => node.tag === 'button');
  assert.equal(controls.filter((node) => node.attrs['data-sheet-scale'] !== undefined).length, 4, 'all four scale controls live in the modal');
  const ring = controls.map((node) => ({ id: node.attrs.id ?? `scale-${node.attrs['data-sheet-scale']}` }));
  let selector = '';
  const found = app.focusableSheetControls({
    querySelectorAll(query: string) {
      selector = query;
      return ring;
    },
  });
  assert.match(selector, /button:not\(\[disabled\]\)/);
  assert.deepEqual(found.map((node) => node.id), ring.map((node) => node.id), 'trap query includes every modal control');
  const scaleIndex = ring.findIndex((node) => node.id === 'scale-4');
  assert.ok(scaleIndex > 0 && scaleIndex < ring.length - 1, 'scale controls sit between modal actions');
  assert.equal(app.trapFocusTarget(ring, ring[ring.length - 1], false), ring[0]);
  assert.equal(app.trapFocusTarget(ring, ring[0], true), ring[ring.length - 1]);
  assert.equal(app.trapFocusTarget(ring, ring[scaleIndex], false), ring[scaleIndex + 1]);
  assert.equal(app.trapFocusTarget(ring, ring[scaleIndex], true), ring[scaleIndex - 1]);
});

test('sidebar exposes Wardrobe, Palette, and Slot Editor tabs with accessible panels', async () => {
  const root = parseHtml(await assetText('index.html'));
  const tablist = descendants(root).find((node) => hasClass(node, 'side-tabs'));
  assert.ok(tablist, 'sidebar tablist present');
  assert.equal(tablist.attrs.role, 'tablist');
  const tabs = descendants(tablist).filter((node) => node.attrs.role === 'tab');
  assert.deepEqual(tabs.map((node) => node.attrs['data-tab']), ['wardrobe', 'palette', 'slots']);
  assert.deepEqual(tabs.map((node) => textContent(node).trim()), ['Wardrobe', 'Palette', 'Slot Editor']);
  assert.equal(byDomId(root, 'tab-btn-studio'), undefined, 'legacy Studio tab removed');
  assert.deepEqual(tabs.map((node) => node.attrs['aria-selected']), ['true', 'false', 'false']);
  assert.deepEqual(tabs.map((node) => node.attrs.tabindex), ['0', '-1', '-1'], 'single roving tab stop');
  assert.deepEqual(tabs.map((node) => node.attrs['aria-controls']), ['wardrobe-panel', 'palette-panel', 'slot-editor']);

  const wardrobe = byDomId(root, 'wardrobe-panel');
  const palette = byDomId(root, 'palette-panel');
  const slotEditor = byDomId(root, 'slot-editor');
  assert.ok(wardrobe && palette && slotEditor, 'all three tab panels present');
  for (const [panel, tabId] of [[wardrobe, 'tab-btn-wardrobe'], [palette, 'tab-btn-palette'], [slotEditor, 'tab-btn-slots']] as const) {
    assert.equal(panel.attrs.role, 'tabpanel');
    assert.equal(panel.attrs['aria-labelledby'], tabId);
  }
  assert.equal(wardrobe.attrs.hidden, undefined, 'Wardrobe visible by default');
  assert.notEqual(palette.attrs.hidden, undefined, 'Palette hidden by default');
  assert.notEqual(slotEditor.attrs.hidden, undefined, 'Slot Editor hidden by default');
  assert.ok(byDomId(wardrobe, 'wardrobe-title') && byDomId(wardrobe, 'weapon-list') && byDomId(wardrobe, 'hat-list'));
  assert.ok(byDomId(palette, 'palette-title') && byDomId(palette, 'palette-list'));
  const studio = byDomId(root, 'studio-panel');
  assert.ok(studio && descendants(studio).includes(wardrobe) && descendants(studio).includes(palette), 'Studio wrapper keeps both panels');
});

test('Slot Editor exposes interactive equipment and keeps Active slot and Scope above Advanced', async () => {
  const root = parseHtml(await assetText('index.html'));
  const editor = byDomId(root, 'slot-editor');
  assert.ok(editor, '#slot-editor present');
  assert.equal(byDomId(editor, 'gear-hint'), undefined, 'read-only gear hint removed');

  const equipment = byDomId(editor, 'equipment-controls');
  assert.ok(equipment, 'interactive equipment controls present');
  const weapon = byDomId(equipment, 'equipment-weapon');
  const headgear = byDomId(equipment, 'equipment-headgear');
  assert.equal(weapon?.tag, 'select');
  assert.equal(headgear?.tag, 'select');
  assert.ok(descendants(weapon!).some((node) => node.tag === 'option' && /^None$/.test(textContent(node).trim())), 'static fallback weapon option is rig-agnostic None');
  assert.ok(descendants(headgear!).some((node) => node.tag === 'option' && /Bare head/.test(textContent(node))), 'Bare head option present');
  const status = byDomId(editor, 'equipment-status');
  assert.ok(status && status.attrs.role === 'status', 'visible equipment status present');

  const order = descendants(editor);
  const advanced = byDomId(editor, 'slot-advanced');
  const slotSelector = byDomId(editor, 'slot-selector');
  const scopeSelector = byDomId(editor, 'scope-selector');
  assert.ok(advanced && slotSelector && scopeSelector, 'Advanced, Active slot and Scope present');
  assert.equal(advanced.tag, 'details');
  assert.ok(!descendants(advanced).includes(slotSelector), 'Active slot is outside Advanced');
  assert.ok(!descendants(advanced).includes(scopeSelector), 'Scope is outside Advanced');
  assert.ok(order.indexOf(slotSelector) < order.indexOf(advanced), 'Active slot precedes Advanced');
  assert.ok(order.indexOf(scopeSelector) < order.indexOf(advanced), 'Scope precedes Advanced');
  assert.deepEqual(
    descendants(slotSelector).filter((node) => node.tag === 'button').map((node) => node.attrs['data-slot']),
    [],
    'Active slot buttons render dynamically from slotSchema at runtime',
  );
  const hairModeSelector = byDomId(editor, 'hair-mode-selector');
  assert.ok(hairModeSelector, 'Hair mode selector present');
  const hairModeButtons = descendants(hairModeSelector).filter((node) => node.tag === 'button');
  assert.deepEqual(hairModeButtons.map((node) => node.attrs['data-hair-mode']), ['hat', 'accessory']);
  assert.deepEqual(hairModeButtons.map((node) => textContent(node).trim()), ['Hat', 'Accessory']);
  assert.equal(textContent(hairModeSelector).includes('Helmet'), false, 'deprecated Helmet button removed');
  const scopeButtons = descendants(scopeSelector).filter((node) => node.tag === 'button');
  assert.deepEqual(scopeButtons.map((node) => node.attrs['data-scope']), ['all', 'frame']);
  assert.deepEqual(scopeButtons.map((node) => textContent(node).trim()), ['All', 'Frame']);
  const advancedIds = descendants(advanced).map((node) => node.attrs.id).filter(Boolean);
  assert.ok(advancedIds.includes('target-selector'), 'target selector remains in Advanced');
  assert.ok(advancedIds.includes('slot-advanced-controls'), 'pivot/scale controls remain in Advanced');

  const app = await loadViewerApp();
  const handlessBundle = {
    slotSchema: {
      sockets: ['weapon_float', 'back', 'head_top'],
      equipmentSlots: [
        { id: 'weapon_float', label: 'Float Weapon', socket: 'weapon_float', kind: 'weapon' },
        { id: 'back', label: 'Back', socket: 'back', kind: 'back' },
        { id: 'headgear', label: 'Headgear', socket: 'head_top', kind: 'hat' },
      ],
    },
    weapons: { pack: { id: 'pack', label: 'Pack', kind: 'weapon', socket: 'back', mount: 'back' } },
    hats: { crown: { id: 'crown', label: 'Crown', kind: 'hat', socket: 'head_top' } },
  };
  assert.deepEqual(app.slotEditorSlotChoices(handlessBundle).map((choice) => choice.id), ['weapon_float', 'back', 'headgear']);
  assert.equal(app.supportsHairCalibration(handlessBundle), false, 'handless schema has no hair calibration');
  assert.equal(app.supportsCarryMode(handlessBundle), false, 'handless schema has no Hand carry mode');
  assert.equal(app.supportsHairCalibration({}), true, 'humanoid fallback keeps hair calibration');
  assert.equal(app.supportsCarryMode({}), true, 'humanoid fallback keeps carry mode');
});

test('multi-direction scope copy explains all and frame override semantics', async () => {
  const app = await loadViewerApp();
  const allCopy = app.scopeNoteCopy('all', { actionCount: 12 });
  assert.match(allCopy, /All applies across actions\/frames\/directions/);
  assert.match(allCopy, /12 actions/);
  const frameCopy = app.scopeNoteCopy('frame', { actionId: 'walk', frameIndex: 2, frameTotal: 8, frameDurationMs: 80 });
  assert.match(frameCopy, /current action\/frame/);
  assert.match(frameCopy, /walk · 3\/8/);
  assert.match(frameCopy, /every direction/);
  assert.match(frameCopy, /80 ms/);

  const root = parseHtml(await assetText('index.html'));
  const note = byDomId(root, 'scope-note');
  assert.ok(note, 'scope note present');
  const copy = textContent(note);
  assert.match(copy, /All applies across actions\/frames\/directions/);
  assert.match(copy, /Frame applies to the current action\/frame in every direction/);
});

test('Q/E weapon cycling keeps bare hand explicit, preserves action, and reports bare-hand status', async () => {
  const app = await loadViewerApp();
  const weapons = ['iron_sword', 'crystal_staff'];
  assert.equal(app.cycleWeaponChoice(null, weapons, false), 'iron_sword');
  assert.equal(app.cycleWeaponChoice(null, weapons, true), 'crystal_staff');
  assert.equal(app.cycleWeaponChoice('iron_sword', weapons, false), 'crystal_staff');
  assert.equal(app.cycleWeaponChoice('crystal_staff', weapons, false), null, 'E cycles to explicit Bare hand');
  assert.equal(app.cycleWeaponChoice('iron_sword', weapons, true), null, 'Q cycles to explicit Bare hand');
  assert.equal(app.cycleWeaponChoice(null, [], false), null, 'single bare-hand rig stays on bare hand');

  const bareHand = app.equipmentStatusCopy({ slotId: 'weapon_float', gearLabel: null, target: 'slot', socketId: 'weapon_float' });
  assert.match(bareHand, /Bare hand/);
  assert.match(bareHand, /Slot Base \(weapon_float\)/);
  const bareHead = app.equipmentStatusCopy({ slotId: 'headgear', gearLabel: null, target: 'slot', socketId: 'head_top' });
  assert.match(bareHead, /Bare head/);
  assert.match(bareHead, /Slot Base \(head_top\)/);
});

test('topdown4 and side2 modes keep their existing direction counts and mirrors', async () => {
  const app = await loadViewerApp();
  const topBundle = { actions: { walk: multiDirectionAction() } };
  assert.equal(app.directionModeForBundle(topBundle), 'topdown4');
  assert.equal(app.headerStatsForBundle(topBundle).dirs, '4 (S/E/N/W)');
  const west = app.resolveActionDirection(topBundle.actions.walk, 'W');
  assert.equal(west.key, 'E');
  assert.equal(west.mirrored, true);
  assert.throws(() => app.resolveActionDirection(topBundle.actions.walk, 'SE'), /unknown direction/);

  const sideBundle = { actions: { idle: legacyAction() } };
  assert.equal(app.directionModeForBundle(sideBundle), 'side2');
  assert.equal(app.headerStatsForBundle(sideBundle).dirs, '2 (R/L)');
  const side = app.resolveActionDirection(sideBundle.actions.idle, 'R');
  assert.equal(side.key, 'R');
  assert.equal(side.mirrored, false);
  assert.equal(side.view, sideBundle.actions.idle);
});

test('browser direction resolution matches workspace mirror and zOrder semantics', async () => {
  const app = await loadViewerApp();
  assert.deepEqual(app.TOPDOWN_DIRECTIONS, ['S', 'E', 'N', 'W']);
  assert.deepEqual(app.DEFAULT_LAYER_ORDER, ['back', 'hair_back', 'base_body', 'outfit', 'hair_bangs', 'hair_top', 'front', 'outline']);

  const legacyBundle = { actions: { idle: legacyAction() } };
  assert.equal(app.directionModeForBundle(legacyBundle), 'side2');
  const legacy = app.resolveActionDirection(legacyBundle.actions.idle, 'R');
  assert.equal(legacy.mirrored, false);
  assert.equal(legacy.view, legacyBundle.actions.idle);

  const multiAction = multiDirectionAction();
  const multiBundle = { actions: { walk: multiAction } };
  assert.equal(app.directionModeForBundle(multiBundle), 'topdown4');
  assert.equal(app.resolveActionDirection(multiAction, 'S').mirrored, false);
  assert.equal(app.resolveActionDirection(multiAction, 'S').key, 'S');
  assert.equal(app.resolveActionDirection(multiAction, 'N').view, multiAction.directions.N);
  const west = app.resolveActionDirection(multiAction, 'W');
  assert.equal(west.key, 'E');
  assert.equal(west.mirrored, true);
  assert.equal(west.view, multiAction.directions.E);
  assert.throws(() => app.resolveActionDirection(multiAction, 'X'), /unknown direction/);

  assert.deepEqual(app.layersForView(multiAction.directions.N), ['base_body', 'outfit', 'hair_back', 'hair_top', 'back', 'front', 'outline']);
  assert.deepEqual(app.layersForView(multiAction.directions.S), app.DEFAULT_LAYER_ORDER);
});

test('equipWeapon preserves the current action and offers strict weapon-match quick-jump', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.weaponActionAffordance, 'function', 'missing Viewer export: weaponActionAffordance');
  const bundle = {
    actions: {
      walk: { id: 'walk' },
      guard: { id: 'guard' },
      attack: { id: 'attack' },
      attack_sword_1: { id: 'attack_sword_1' },
      attack_sword_2: { id: 'attack_sword_2' },
      attack_staff: { id: 'attack_staff' },
    },
    weapons: {
      iron_sword: { id: 'iron_sword', weaponClass: 'sword' },
      crystal_staff: { id: 'crystal_staff', weaponClass: 'staff' },
      mystery: { id: 'mystery' },
    },
  };
  const sword = app.weaponActionAffordance(bundle, 'iron_sword', 'walk');
  assert.deepEqual(sword.matchingActionIds, ['attack_sword_1', 'attack_sword_2']);
  assert.deepEqual(sword.quickJump, { id: 'attack_sword_1', label: 'Attack Sword 1', text: 'Try Attack Sword 1 →' });
  const onTarget = app.weaponActionAffordance(bundle, 'iron_sword', 'attack_sword_1');
  assert.deepEqual(onTarget.matchingActionIds, ['attack_sword_1', 'attack_sword_2']);
  assert.equal(onTarget.quickJump, null, 'no quick-jump when already on the first matching action');
  assert.equal(app.weaponActionAffordance(bundle, 'iron_sword', 'attack_sword_2').quickJump?.id, 'attack_sword_1');
  const single = app.weaponActionAffordance({ actions: { attack_sword_1: { id: 'attack_sword_1' } }, weapons: { iron_sword: { id: 'iron_sword', weaponClass: 'sword' } } }, 'iron_sword', 'attack_sword_1');
  assert.equal(single.quickJump, null, 'no quick-jump when already on the only matching action');
  assert.deepEqual(app.weaponActionAffordance(bundle, null, 'walk'), { matchingActionIds: [], quickJump: null }, 'bare hand has no combat match or quick-jump');
  assert.deepEqual(app.weaponActionAffordance(bundle, 'mystery', 'walk'), { matchingActionIds: [], quickJump: null }, 'unclassified weapons never match generic combat');

  const root = parseHtml(await assetText('index.html'));
  const wardrobe = byDomId(root, 'wardrobe-panel');
  assert.ok(wardrobe, '#wardrobe-panel present');
  const quickJump = byDomId(wardrobe, 'weapon-quick-jump');
  assert.ok(quickJump, 'Wardrobe exposes #weapon-quick-jump');
  assert.equal(quickJump.tag, 'button');
  assert.notEqual(quickJump.attrs.hidden, undefined, 'quick-jump starts hidden');
});

test('palette panel exposes a searchable swatch grid', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.filterPalettePresets, 'function', 'missing Viewer export: filterPalettePresets');
  const presets = ['original', 'ember', 'frost', 'forest'];
  assert.deepEqual(app.filterPalettePresets(presets, ''), presets);
  assert.deepEqual(app.filterPalettePresets(presets, '  FR '), ['frost']);
  assert.deepEqual(app.filterPalettePresets(presets, 'copper'), ['ember']);
  assert.deepEqual(app.filterPalettePresets(presets, 'zzz'), []);
  assert.deepEqual(presets, ['original', 'ember', 'frost', 'forest'], 'filtering never mutates palettePresets');

  const root = parseHtml(await assetText('index.html'));
  const palette = byDomId(root, 'palette-panel');
  assert.ok(palette, '#palette-panel present');
  const search = byDomId(palette, 'palette-search');
  assert.ok(search, '#palette-search lives inside #palette-panel');
  assert.equal(search.tag, 'input');
  assert.equal(search.attrs.type, 'search');
  assert.ok(search.attrs['aria-label']?.length, 'palette search has an accessible label');
  const list = byDomId(palette, 'palette-list');
  assert.ok(list, '#palette-list lives inside #palette-panel');
});

test('I-000089 automatic palette clamps choose a valid preset', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.clampPalettePreset, 'function', 'missing Viewer export: clampPalettePreset');
  assert.deepEqual(app.clampPalettePreset(['original', 'ember'], 'ember'), { palette: 'ember', clamped: false });
  assert.deepEqual(app.clampPalettePreset(['original', 'ember'], 'frost'), { palette: 'original', clamped: true });
  assert.deepEqual(app.clampPalettePreset([], 'frost'), { palette: 'original', clamped: true });
});

test('I-000113 mixed direction actions validate requested directions before mutating state', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.directionModeForAction, 'function', 'missing Viewer export: directionModeForAction');
  assert.equal(typeof app.resolveDirectionChange, 'function', 'missing Viewer export: resolveDirectionChange');
  assert.equal(typeof app.defaultDirectionForAction, 'function', 'missing Viewer export: defaultDirectionForAction');
  const iso = { id: 'walk', directions: { S: { marker: 'S' }, SE: { marker: 'SE' }, E: { marker: 'E' }, NE: { marker: 'NE' }, N: { marker: 'N' } } };
  const top = { id: 'swing', directions: { S: { marker: 'S' }, E: { marker: 'E' }, N: { marker: 'N' } } };
  const single = { id: 'idle', strip: { marker: 'idle' } };
  const mixed = { actions: { walk: iso, swing: top, idle: single } };
  assert.equal(app.directionModeForBundle(mixed), 'iso8', 'bundle mode unchanged for mixed bundles');
  assert.equal(app.directionModeForAction(iso), 'iso8');
  assert.equal(app.directionModeForAction(top), 'topdown4');
  assert.equal(app.directionModeForAction(single), 'side2');

  const isoChange = app.resolveDirectionChange(iso, 'SE', 'S');
  assert.equal(isoChange.accepted, true);
  assert.equal(isoChange.dir, 'SE');
  assert.equal(isoChange.resolved?.key, 'SE');
  const mirrored = app.resolveDirectionChange(iso, 'SW', 'SE');
  assert.equal(mirrored.accepted, true, 'SW mirrors SE on iso8 actions');
  assert.equal(mirrored.resolved?.key, 'SE');
  assert.equal(mirrored.resolved?.mirrored, true);
  const rejectedTop = app.resolveDirectionChange(top, 'SE', 'S');
  assert.deepEqual(rejectedTop, { accepted: false, dir: 'S', resolved: null }, 'unsupported iso8 direction preserves prior dir');
  const rejectedSingle = app.resolveDirectionChange(single, 'SE', 'S');
  assert.equal(rejectedSingle.accepted, false, 'single-direction actions reject directional input');
  assert.equal(rejectedSingle.dir, 'S');
  const topMirror = app.resolveDirectionChange(top, 'W', 'S');
  assert.equal(topMirror.accepted, true);
  assert.equal(topMirror.resolved?.key, 'E');
  assert.equal(topMirror.resolved?.mirrored, true);

  assert.equal(app.defaultDirectionForAction(top), 'S');
  assert.equal(app.defaultDirectionForAction({ directions: { N: { marker: 'N' }, E: { marker: 'E' } } }), 'E', 'topdown fallback picks the first supported compass direction');
  assert.equal(app.defaultDirectionForAction(single, 'SE'), 'SE', 'single-direction actions keep the prior direction');
});

test('Action VFX Binder helpers resolve effective baseline and override precedence with explicit empty arrays', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.effectiveVfxRefs, 'function', 'missing Viewer export: effectiveVfxRefs');
  const baseline: ViewerVfxRef[] = [{ vfxId: 'vfx_slash_arc', layer: 'front', triggerFrame: 0 }];
  assert.deepEqual(app.effectiveVfxRefs({}, 'attack_sword_1', baseline), baseline, 'absent override inherits rig baseline');
  assert.deepEqual(app.effectiveVfxRefs({ vfx: {} }, 'attack_sword_1', baseline), baseline, 'empty vfx map inherits rig baseline');
  assert.deepEqual(app.effectiveVfxRefs({ vfx: { attack_sword_1: [] } }, 'attack_sword_1', baseline), [], 'explicit empty array suppresses baseline');
  const override: ViewerVfxRef[] = [{ vfxId: 'vfx_slash_after', layer: 'back', triggerFrame: 2 }];
  assert.deepEqual(app.effectiveVfxRefs({ vfx: { attack_sword_1: override } }, 'attack_sword_1', baseline), override);

  const baselineModel = app.vfxBinderModel({}, 'attack_sword_1', baseline);
  assert.equal(baselineModel.source, 'baseline');
  assert.equal(baselineModel.hasOverride, false);
  assert.equal(baselineModel.baselineCount, 1);
  assert.deepEqual(baselineModel.rows.map((row) => ({ vfxId: row.vfxId, source: row.source, index: row.index })), [
    { vfxId: 'vfx_slash_arc', source: 'baseline', index: 0 },
  ]);
  const emptyModel = app.vfxBinderModel({ vfx: { attack_sword_1: [] } }, 'attack_sword_1', baseline);
  assert.equal(emptyModel.source, 'override');
  assert.equal(emptyModel.hasOverride, true);
  assert.deepEqual(emptyModel.rows, []);
});

test('Action VFX Binder helpers add, edit, remove, and reset refs while preserving explicit empty overrides', async () => {
  const app = await loadViewerApp();
  for (const name of ['bindVfxRef', 'updateVfxRef', 'removeVfxRef', 'resetVfxOverride'] as const) {
    assert.equal(typeof app[name], 'function', `missing Viewer export: ${name}`);
  }
  const baseline: ViewerVfxRef[] = [{ vfxId: 'vfx_slash_arc', layer: 'front', triggerFrame: 0 }];
  const base = { schemaVersion: 'pxs-slot-overrides/1', slots: {} };
  const bound = app.bindVfxRef(base, 'attack_sword_1', { vfxId: 'vfx_cast_burst', layer: 'front', triggerFrame: 0 }, baseline);
  assert.deepEqual(bound.vfx?.attack_sword_1?.map((ref) => ref.vfxId), ['vfx_slash_arc', 'vfx_cast_burst'], 'Bind appends to effective refs as an override');
  assert.deepEqual(base, { schemaVersion: 'pxs-slot-overrides/1', slots: {} }, 'binding does not mutate the input overrides');

  const edited = app.updateVfxRef(bound, 'attack_sword_1', 1, {
    layer: 'back',
    triggerFrame: 2,
    anchor: { x: 4, y: 5 },
    offset: { x: 2, y: -1 },
  }, baseline);
  assert.deepEqual(edited.vfx?.attack_sword_1?.[1], {
    vfxId: 'vfx_cast_burst', layer: 'back', triggerFrame: 2, anchor: { x: 4, y: 5 }, offset: { x: 2, y: -1 },
  });
  const anchored = app.updateVfxRef(edited, 'attack_sword_1', 1, { anchor: 'hand_R' }, baseline);
  assert.equal(anchored.vfx?.attack_sword_1?.[1]?.anchor, 'hand_R');
  const cleared = app.updateVfxRef(anchored, 'attack_sword_1', 1, { anchor: undefined, offset: { x: 0, y: 0 } }, baseline);
  assert.equal(cleared.vfx?.attack_sword_1?.[1]?.anchor, undefined, 'empty anchor removes anchor field');
  assert.equal(cleared.vfx?.attack_sword_1?.[1]?.offset, undefined, 'zero offset removes offset field');

  const removedOne = app.removeVfxRef(bound, 'attack_sword_1', 1, baseline);
  assert.deepEqual(removedOne.vfx?.attack_sword_1, [baseline[0]], 'Remove drops one override row');
  const removedAll = app.removeVfxRef(removedOne, 'attack_sword_1', 0, baseline);
  assert.deepEqual(removedAll.vfx?.attack_sword_1, [], 'removing the last row stores an explicit empty array');
  assert.equal(Object.hasOwn(removedAll.vfx ?? {}, 'attack_sword_1'), true);

  const reset = app.resetVfxOverride(removedAll, 'attack_sword_1');
  assert.equal(Object.hasOwn(reset.vfx ?? {}, 'attack_sword_1'), false, 'Reset deletes the key to restore rig baseline');
  assert.equal('vfx' in reset, false, 'empty vfx map is omitted after reset');
  assert.deepEqual(app.effectiveVfxRefs(reset, 'attack_sword_1', baseline), baseline);
});

test('Action VFX Binder helpers parse and format anchors safely', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.formatVfxAnchor, 'function', 'missing Viewer export: formatVfxAnchor');
  assert.equal(typeof app.parseVfxAnchor, 'function', 'missing Viewer export: parseVfxAnchor');
  assert.equal(app.formatVfxAnchor(undefined), '');
  assert.equal(app.formatVfxAnchor('hand_R'), 'hand_R');
  assert.equal(app.formatVfxAnchor({ x: 4, y: -2 }), '4,-2');
  assert.equal(app.parseVfxAnchor(''), undefined);
  assert.equal(app.parseVfxAnchor('center'), undefined);
  assert.equal(app.parseVfxAnchor('hand_R'), 'hand_R');
  assert.deepEqual(app.parseVfxAnchor('4, -2'), { x: 4, y: -2 });
  assert.equal(app.parseVfxAnchor('not a socket!'), null);
  assert.equal(app.parseVfxAnchor('1, nope'), null);
});

test('compactOverrides preserves VFX overrides including explicit empty arrays and drops malformed entries', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.compactOverrides, 'function', 'missing Viewer export: compactOverrides');
  const compact = app.compactOverrides({
    schemaVersion: 'pxs-slot-overrides/1',
    slots: {},
    vfx: {
      attack_sword_1: [
        { vfxId: 'vfx_slash_arc', layer: 'front', triggerFrame: 0, endFrame: 2, offset: { x: 2, y: -1 }, anchor: 'hand_R' },
        { vfxId: 'vfx_cast_burst', layer: 'back', triggerFrame: 1, anchor: { x: 4, y: 5 } },
      ],
      idle: [],
      'bad key': [],
      malformed: [{ vfxId: '', layer: 'front', triggerFrame: 0 }],
    },
  });
  assert.deepEqual(compact, {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: {},
    vfx: {
      attack_sword_1: [
        { vfxId: 'vfx_slash_arc', layer: 'front', triggerFrame: 0, endFrame: 2, offset: { x: 2, y: -1 }, anchor: 'hand_R' },
        { vfxId: 'vfx_cast_burst', layer: 'back', triggerFrame: 1, anchor: { x: 4, y: 5 } },
      ],
      idle: [],
      malformed: [],
    },
  });
  const invalid = app.compactOverrides({
    slots: {},
    vfx: { action: [{ vfxId: 'x', layer: 'side', triggerFrame: 0 }, { vfxId: 'y', layer: 'front', triggerFrame: -1 }, { vfxId: 'z', layer: 'front', triggerFrame: 0, offset: { x: 1 } }] },
  });
  assert.deepEqual(invalid, { schemaVersion: 'pxs-slot-overrides/1', slots: {}, vfx: { action: [] } });
});

test('Action VFX Binder DOM exposes binder controls and preview surfaces', async () => {
  const root = parseHtml(await assetText('index.html'));
  const vfxCard = descendants(root).find((node) => hasClass(node, 'vfx-card'));
  assert.ok(vfxCard, 'VFX card present');
  const binder = byDomId(vfxCard, 'vfx-binder');
  assert.ok(binder, 'Action VFX Binder lives inside the VFX Gallery card');
  assert.ok(byDomId(binder, 'vfx-bind-btn'), 'Bind button present');
  assert.ok(byDomId(binder, 'vfx-reset-btn'), 'Reset button present');
  assert.ok(byDomId(binder, 'vfx-bindings'), 'Binding list present');
  assert.ok(byDomId(binder, 'vfx-binder-status'), 'Binder status present');
  assert.ok(byDomId(vfxCard, 'vfx-preview'), 'compact preview canvas preserved');
  assert.ok(byDomId(vfxCard, 'vfx-gallery'), 'shipped VFX gallery preserved');
});

test('Slot Editor arrow-key guard leaves form controls and contenteditable targets native', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.isEditableTarget, 'function', 'missing Viewer export: isEditableTarget');
  assert.equal(typeof app.slotArrowNudge, 'function', 'missing Viewer export: slotArrowNudge');
  const editableTargets = [
    { tagName: 'INPUT' },
    { tagName: 'SELECT' },
    { tagName: 'TEXTAREA' },
    { tagName: 'DIV', isContentEditable: true },
  ];
  for (const target of editableTargets) {
    assert.equal(app.isEditableTarget(target), true, `${target.tagName} is editable`);
    assert.equal(app.slotArrowNudge({ key: 'ArrowDown', shiftKey: false, target }, { tab: 'slots', scope: 'all' }), null, 'form controls keep native arrow keys');
  }
  assert.equal(app.isEditableTarget({ tagName: 'DIV' }), false);
  assert.deepEqual(app.slotArrowNudge({ key: 'ArrowDown', target: { tagName: 'DIV' } }, { tab: 'slots', scope: 'all' }), { key: 'offset.y', delta: 1 });
  assert.deepEqual(app.slotArrowNudge({ key: 'ArrowLeft', shiftKey: true, target: { tagName: 'DIV' } }, { tab: 'slots', scope: 'frame' }), { key: 'dx', delta: -5 });
  assert.equal(app.slotArrowNudge({ key: 'ArrowDown', target: { tagName: 'DIV' } }, { tab: 'wardrobe', scope: 'all' }), null);
});

test('sidebar tablist keyboard navigation moves, activates, and wraps tabs', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.nextTabForKeyboard, 'function', 'missing Viewer export: nextTabForKeyboard');
  const tabs = ['wardrobe', 'palette', 'slots'] as const;
  assert.equal(app.nextTabForKeyboard(tabs, 'wardrobe', 'ArrowRight'), 'palette');
  assert.equal(app.nextTabForKeyboard(tabs, 'palette', 'ArrowRight'), 'slots');
  assert.equal(app.nextTabForKeyboard(tabs, 'slots', 'ArrowRight'), 'wardrobe', 'ArrowRight wraps');
  assert.equal(app.nextTabForKeyboard(tabs, 'wardrobe', 'ArrowLeft'), 'slots', 'ArrowLeft wraps');
  assert.equal(app.nextTabForKeyboard(tabs, 'slots', 'ArrowLeft'), 'palette');
  assert.equal(app.nextTabForKeyboard(tabs, 'palette', 'Home'), 'wardrobe');
  assert.equal(app.nextTabForKeyboard(tabs, 'wardrobe', 'End'), 'slots');
  assert.equal(app.nextTabForKeyboard(tabs, 'palette', 'Enter'), null);
});

test('tablist arrow navigation into Slot Editor stops bubbling before the global nudge handler', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.handleTabKeydown, 'function', 'missing Viewer export: handleTabKeydown');
  const tabs = ['wardrobe', 'palette', 'slots'] as const;
  for (const [current, key, expected] of [['palette', 'ArrowRight', 'slots'], ['wardrobe', 'ArrowLeft', 'slots']] as const) {
    let activeTab: string = current;
    const overrides: { schemaVersion: string; slots: Record<string, number> } = { schemaVersion: 'pxs-slot-overrides/1', slots: {} };
    const event = {
      key,
      shiftKey: false,
      target: { tagName: 'BUTTON' },
      defaultPrevented: false,
      propagationStopped: false,
      preventDefault() { this.defaultPrevented = true; },
      stopPropagation() { this.propagationStopped = true; },
    };
    const nextTab = app.handleTabKeydown(event, tabs, activeTab);
    assert.equal(nextTab, expected);
    activeTab = nextTab ?? activeTab;
    assert.equal(event.defaultPrevented, true, 'tab navigation key is consumed');
    assert.equal(event.propagationStopped, true, 'tab navigation key does not reach the window handler');
    if (!event.propagationStopped) {
      const nudge = app.slotArrowNudge(event, { tab: activeTab, scope: 'all' });
      if (nudge) Object.assign(overrides.slots, { [nudge.key]: nudge.delta });
    }
    assert.deepEqual(overrides, { schemaVersion: 'pxs-slot-overrides/1', slots: {} }, 'entering Slot Editor does not nudge overrides');
  }
});

test('binder focus and draft helpers preserve the edited row control and uncommitted sibling input', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.vfxFocusKey, 'function', 'missing Viewer export: vfxFocusKey');
  assert.equal(typeof app.vfxFocusSelector, 'function', 'missing Viewer export: vfxFocusSelector');
  assert.equal(typeof app.restoreVfxBinderFocus, 'function', 'missing Viewer export: restoreVfxBinderFocus');
  assert.equal(typeof app.syncVfxBinderControl, 'function', 'missing Viewer export: syncVfxBinderControl');
  const row = { dataset: { vfxRow: '1' } };
  assert.equal(app.vfxFocusKey({ closest: () => row, dataset: { vfxEdit: 'anchor' } }), '1:edit:anchor');
  assert.equal(app.vfxFocusKey({ closest: () => row, dataset: { vfxRemove: '1' } }), '1:remove');
  assert.equal(app.vfxFocusKey({ closest: () => null, id: 'vfx-bind-btn', dataset: {} }), 'bind');
  assert.equal(app.vfxFocusKey({ closest: () => null, id: 'vfx-reset-btn', dataset: {} }), 'reset');
  assert.equal(app.vfxFocusKey({ closest: () => null, dataset: {} }), null);
  assert.equal(app.vfxFocusSelector('1:edit:anchor'), '[data-vfx-row="1"] [data-vfx-edit="anchor"]');
  assert.equal(app.vfxFocusSelector('1:remove'), '[data-vfx-row="1"] [data-vfx-remove]');
  assert.equal(app.vfxFocusSelector('bind'), '#vfx-bind-btn');
  assert.equal(app.vfxFocusSelector('reset'), '#vfx-reset-btn');
  assert.equal(app.vfxFocusSelector(null), null);
  let focused = false;
  const focusTarget = { focus() { focused = true; } };
  assert.equal(app.restoreVfxBinderFocus({ querySelector: (selector) => (selector === '[data-vfx-row="1"] [data-vfx-edit="anchor"]' ? focusTarget : null) }, '1:edit:anchor'), true);
  assert.equal(focused, true);
  assert.equal(app.restoreVfxBinderFocus({ querySelector: () => null }, '1:edit:anchor'), false);

  const draft = { dataset: { draft: 'true' }, value: '7' };
  assert.equal(app.syncVfxBinderControl(draft, '0'), false, 'uncommitted sibling input is preserved');
  assert.equal(draft.value, '7');
  const committed = { dataset: {}, value: '0' };
  assert.equal(app.syncVfxBinderControl(committed, '4'), true);
  assert.equal(committed.value, '4');
});

test('binder Tab focus selection moves to the next binder control and yields at boundaries', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.nextVfxBinderControl, 'function', 'missing Viewer export: nextVfxBinderControl');
  const controls = ['bind', '0:edit:layer', '0:edit:triggerFrame', '0:remove'];
  assert.equal(app.nextVfxBinderControl(controls, '0:edit:layer', false), '0:edit:triggerFrame');
  assert.equal(app.nextVfxBinderControl(controls, '0:edit:layer', true), 'bind');
  assert.equal(app.nextVfxBinderControl(controls, '0:remove', false), null, 'last binder control keeps native Tab');
  assert.equal(app.nextVfxBinderControl(controls, 'bind', true), null, 'first binder control keeps native Shift+Tab');
  assert.equal(app.nextVfxBinderControl([], 'bind', false), null);
  assert.equal(app.nextVfxBinderControl(controls, 'missing', false), null);
});

test('binder draft capture is scoped to the rendered action', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.collectVfxBinderDrafts, 'function', 'missing Viewer export: collectVfxBinderDrafts');
  const draft = {
    dataset: { draft: 'true', vfxEdit: 'triggerFrame' },
    value: '7',
    closest: () => ({ dataset: { vfxRow: '0' } }),
  };
  const committed = {
    dataset: { vfxEdit: 'anchor' },
    value: 'hand_R',
    closest: () => ({ dataset: { vfxRow: '0' } }),
  };
  const sameAction = app.collectVfxBinderDrafts([draft, committed], 'walk', 'walk');
  assert.deepEqual([...sameAction.entries()], [['0:triggerFrame', '7']]);
  const crossedAction = app.collectVfxBinderDrafts([draft, committed], 'walk', 'attack');
  assert.equal(crossedAction.size, 0, 'drafts from another action are not re-applied');
});

test('binder reset focus falls back to Bind when available', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.vfxBinderFallbackTarget, 'function', 'missing Viewer export: vfxBinderFallbackTarget');
  const control = (disabled: boolean) => ({ disabled, focused: false, focus() { this.focused = true; } });
  const bind = control(false);
  assert.equal(app.vfxBinderFallbackTarget(bind, control(true)), bind);
  bind.focus();
  assert.equal(bind.focused, true, 'Reset returns focus to Bind when available');
  const reset = control(false);
  assert.equal(app.vfxBinderFallbackTarget(control(true), reset), reset, 'disabled Bind falls back to Reset');
  assert.equal(app.vfxBinderFallbackTarget(control(true), control(true)), null);
});

test('syncHeadgearPicker hides the Slot Editor headgear picker for hatless bundles and restores it', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.syncHeadgearPicker, 'function', 'missing Viewer export: syncHeadgearPicker');
  const picker = { hidden: false };
  const select = { closest: (selector: string) => (selector === '.equipment-pick' ? picker : null) };
  app.syncHeadgearPicker(select, { hats: {} });
  assert.equal(picker.hidden, true, 'empty hats hides the headgear picker');
  app.syncHeadgearPicker(select, { hats: { cozy_hat: { id: 'cozy_hat' } } });
  assert.equal(picker.hidden, false, 'non-empty hats restores the headgear picker');
  app.syncHeadgearPicker({ closest: () => null }, { hats: {} });
  app.syncHeadgearPicker(null, { hats: {} });
});

test('headgear card pressed state sync updates selected and bare-head cards', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.syncPressedState, 'function', 'missing Viewer export: syncPressedState');
  const values = new Map<string, string>();
  const card = (id: string) => ({
    dataset: { id },
    setAttribute(name: string, value: string) { values.set(`${id}:${name}`, value); },
  });
  app.syncPressedState([card('none'), card('hat_a'), card('hat_b')], 'hat_b');
  assert.equal(values.get('none:aria-pressed'), 'false');
  assert.equal(values.get('hat_a:aria-pressed'), 'false');
  assert.equal(values.get('hat_b:aria-pressed'), 'true');
  app.syncPressedState([card('none'), card('hat_a')], null);
  assert.equal(values.get('none:aria-pressed'), 'true', 'bare head presses the none card');
  assert.equal(values.get('hat_a:aria-pressed'), 'false');
});

test('VFX binder status clears after commit and action change', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.nextVfxBinderStatus, 'function', 'missing Viewer export: nextVfxBinderStatus');
  const error = app.nextVfxBinderStatus('', { type: 'message', message: 'Anchor must be empty, a socket name, or x,y numbers.' });
  assert.match(error, /Anchor must be empty/);
  assert.equal(app.nextVfxBinderStatus(error, { type: 'commit' }), '', 'successful commit clears stale error');
  assert.equal(app.nextVfxBinderStatus('Bound Slash Arc to attack_sword_1', { type: 'action' }), '', 'action change clears stale status');
  assert.equal(app.nextVfxBinderStatus('', { type: 'message', message: 'Bound Slash Arc to attack_sword_1' }), 'Bound Slash Arc to attack_sword_1');
});

test('putSlotOverrides sends a PUT JSON request with compacted VFX overrides', async () => {
  const app = await loadViewerApp();
  assert.equal(typeof app.putSlotOverrides, 'function', 'missing Viewer export: putSlotOverrides');
  const calls: Array<{ url: string; init: { method: string; headers: Record<string, string>; body: string } }> = [];
  const response = { ok: true, status: 200 };
  const overrides = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: {},
    vfx: { attack_sword_1: [{ vfxId: 'vfx_slash_arc', layer: 'front', triggerFrame: 0 }] },
  };
  const result = await app.putSlotOverrides(async (url, init) => {
    calls.push({ url, init });
    return response;
  }, '/api/slots?rig=alpha_rig', overrides);
  assert.equal(result, response);
  assert.equal(calls.length, 1);
  assert.equal(calls[0]!.url, '/api/slots?rig=alpha_rig');
  assert.equal(calls[0]!.init.method, 'PUT');
  assert.deepEqual(calls[0]!.init.headers, { 'Content-Type': 'application/json' });
  assert.deepEqual(JSON.parse(calls[0]!.init.body), app.compactOverrides(overrides));
});
