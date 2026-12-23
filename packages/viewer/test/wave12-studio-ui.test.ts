import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import type {
  BundleSlotSchema,
  EquipmentSlotLoadout,
  Rgb,
  RigCharacterBundle,
  SemanticGroup,
  SerializedGear,
  SerializedIndexedLayer,
  SerializedIndexedSprite,
  SerializedHairLayers,
  SerializedOutfitInfo,
} from '@pxs-gen/runtime';

interface Wave12ViewerExports {
  startStudio(): Promise<void>;
  outfitComposition(outfitInfo?: (Partial<SerializedOutfitInfo> & { composition?: 'layered' | 'complete' }) | null): 'complete' | 'layered';
  bundleHasHairLayers(bundle: Partial<RigCharacterBundle>): boolean;
  supportsHairCalibration(bundle: Partial<RigCharacterBundle>): boolean;
  isDualGear(gear?: (Partial<SerializedGear> & { class?: string; grip?: string }) | null): boolean;
  assignEquipmentSlot(
    bundle: RigCharacterBundle,
    loadout: EquipmentSlotLoadout,
    slotId: string,
    itemId: string | null,
  ): EquipmentSlotLoadout;
  resolveLoadoutUrlParams(
    bundle: RigCharacterBundle,
    params: URLSearchParams | Record<string, string | undefined>,
  ): { loadout: EquipmentSlotLoadout; legacyCarryItemId: string | null };
  wardrobeSlotModels(bundle: RigCharacterBundle, loadout?: EquipmentSlotLoadout): {
    slotId: string;
    visible: boolean;
    emptyLabel: string;
    items: { id: string }[];
  }[];
  slotEditorSlotChoices(bundle: Partial<RigCharacterBundle>): { id: string; label: string; socket: string }[];
  visibleSlotEditorChoices(bundle: Partial<RigCharacterBundle>): { id: string; label: string; socket: string }[];
  combatLoadoutModel(bundle: RigCharacterBundle, loadout?: EquipmentSlotLoadout): {
    fields: { slotId: string; label: string; options: { value: string; label: string }[] }[];
    unlockedActions: { id: string }[];
    lockedActions: { id: string }[];
    lockedCount: number;
    hasWeaponGatedCombat: boolean;
  };
  formatLoadoutSummaryLabels(bundle: RigCharacterBundle, loadout?: EquipmentSlotLoadout): {
    weaponLabel: string | null;
    hatLabel: string | null;
    hasHandR: boolean;
    hasHeadgear: boolean;
  };
}

let cachedApp: Wave12ViewerExports | null = null;
let vfxImportHookInstalled = false;
async function loadViewerApp(): Promise<Wave12ViewerExports> {
  if (!vfxImportHookInstalled) {
    vfxImportHookInstalled = true;
    registerHooks({
      resolve(specifier, context, nextResolve) {
        if (specifier === '../vendor/render-canvas2d/src/index.js') {
          return { url: 'data:text/javascript,export function definePxsRig() {}', shortCircuit: true };
        }
        return nextResolve(specifier, context);
      },
    });
  }
  if (!cachedApp) {
    cachedApp = await import(new URL('../assets/app.js', import.meta.url).href) as Wave12ViewerExports;
  }
  return cachedApp;
}

const CELL = 8;

const PALETTE: Rgb[] = [
  [0, 0, 0],       // 0 transparent
  [255, 0, 0],     // 1 red (base_body)
  [0, 255, 0],     // 2 green (hair_back)
  [0, 0, 255],     // 3 blue (hair_bangs)
  [255, 255, 0],   // 4 yellow (hair_top)
  [255, 0, 255],   // 5 magenta (outfit)
];
const GROUPS: SemanticGroup[] = ['outline', 'skin', 'hair', 'hair', 'hair', 'outfit'];

function makeLuts(palette: Rgb[]) {
  return {
    original: palette.map((c) => [...c] as Rgb),
    ember: palette.map((c) => [...c] as Rgb),
    frost: palette.map((c) => [...c] as Rgb),
    forest: palette.map((c) => [...c] as Rgb),
  };
}

function makeSprite(
  width: number,
  height: number,
  pixels: [number, number, number][],
  palette: Rgb[] = PALETTE,
): SerializedIndexedSprite {
  const bytes = new Uint8Array(width * height);
  for (const [x, y, idx] of pixels) bytes[y * width + x] = idx;
  return {
    width,
    height,
    transparentIndex: 0,
    indices: Buffer.from(bytes).toString('base64'),
    palette: palette.map((c) => [...c] as Rgb),
    groups: palette.map((_, i) => GROUPS[i] ?? 'accent'),
    luts: makeLuts(palette),
  };
}

function makeLayerFrame(
  width: number,
  height: number,
  pixels: [number, number, number][],
): SerializedIndexedLayer {
  const bytes = new Uint8Array(width * height);
  for (const [x, y, idx] of pixels) bytes[y * width + x] = idx;
  return {
    width,
    height,
    transparentIndex: 0,
    indices: Buffer.from(bytes).toString('base64'),
  };
}

function rgbaAt(rgba: Uint8Array | Uint8ClampedArray, width: number, x: number, y: number): [number, number, number, number] {
  const i = (y * width + x) * 4;
  return [rgba[i]!, rgba[i + 1]!, rgba[i + 2]!, rgba[i + 3]!];
}

function makeGear(
  id: string,
  rgb: Rgb,
  opts: Partial<SerializedGear> = {},
): SerializedGear {
  return {
    id,
    label: id,
    kind: 'weapon',
    socket: 'hand_R',
    mount: 'weapon_grip',
    rotateWithSocket: false,
    defaultAxisDeg: 0,
    anchor: { x: 0, y: 0 },
    offset: { x: 0, y: 0 },
    nativeSize: [1, 1],
    targetSize: [1, 1],
    sprite: makeSprite(1, 1, [[0, 0, 1]], [[0, 0, 0], rgb]),
    ...opts,
  };
}

function makeCompleteSkinBundle(opts: {
  includeHairLayers?: boolean;
  directions?: boolean;
  suppressesHeadgear?: boolean;
  slotSchema?: BundleSlotSchema;
  weapons?: Record<string, SerializedGear>;
  hats?: Record<string, SerializedGear>;
  actions?: Record<string, unknown>;
} = {}): RigCharacterBundle {
  const includeHair = opts.includeHairLayers ?? true;
  const baseStrip = makeSprite(CELL, CELL, [[0, 0, 1]]);
  const hairSet: SerializedHairLayers | undefined = includeHair
    ? {
      transparentIndex: 0,
      palette: PALETTE.map((c) => [...c] as Rgb),
      groups: [...GROUPS],
      luts: makeLuts(PALETTE),
      frames: [
        {
          frame: 1,
          hair_back: makeLayerFrame(CELL, CELL, [[1, 0, 2]]),   // green
          hair_bangs: makeLayerFrame(CELL, CELL, [[2, 0, 3]]),  // blue
          hair_top: makeLayerFrame(CELL, CELL, [[3, 0, 4]]),    // yellow
        },
      ],
    }
    : undefined;
  const completeOutfitSet = {
    transparentIndex: 0,
    palette: PALETTE.map((c) => [...c] as Rgb),
    groups: [...GROUPS],
    luts: makeLuts(PALETTE),
    frames: [makeLayerFrame(CELL, CELL, [[4, 0, 5]])], // magenta
  };
  const layeredOutfitSet = {
    transparentIndex: 0,
    palette: PALETTE.map((c) => [...c] as Rgb),
    groups: [...GROUPS],
    luts: makeLuts(PALETTE),
    frames: [makeLayerFrame(CELL, CELL, [[5, 0, 5]])], // magenta
  };
  const sockets = [
    {
      frame: 1,
      sockets: {
        hand_R: { x: 0, y: 2, angleDeg: 0, layer: 'front', z: 2 },
        hand_L: { x: 1, y: 2, angleDeg: 0, layer: 'back', z: 0 },
        weapon_float: { x: 2, y: 2, angleDeg: 0, layer: 'back', z: 0 },
        back: { x: 3, y: 2, angleDeg: 0, layer: 'back', z: 0 },
        head_top: { x: 4, y: 2, angleDeg: 0, layer: 'front', z: 3 },
      },
    },
  ];
  const view: Record<string, unknown> = {
    strip: baseStrip,
    sockets,
    outfits: {
      complete_hero: completeOutfitSet,
      layered_coat: layeredOutfitSet,
    },
  };
  if (hairSet) view.hairLayers = hairSet;

  const idleAction: Record<string, unknown> = opts.directions
    ? {
      id: 'idle',
      label: 'Idle',
      frameDurationMs: 100,
      loop: true,
      directions: { E: view },
      taxonomy: { category: 'idle', vfxRefs: [{ vfxId: 'spark', triggerFrame: 0, layer: 'front', anchor: { x: 6, y: 0 } }] },
    }
    : {
      id: 'idle',
      label: 'Idle',
      frameDurationMs: 100,
      loop: true,
      ...view,
      taxonomy: { category: 'idle', vfxRefs: [{ vfxId: 'spark', triggerFrame: 0, layer: 'front', anchor: { x: 6, y: 0 } }] },
    };

  return {
    id: 'test_complete_rig',
    profile: 'side_chibi_64',
    cell: CELL,
    viewport: { width: CELL, height: CELL, baseOffsetY: 0 },
    defaultOutfit: 'complete_hero',
    slotSchema: opts.slotSchema,
    outfits: {
      complete_hero: {
        id: 'complete_hero',
        label: 'Complete Hero',
        composition: 'complete',
        ...(opts.suppressesHeadgear === undefined ? {} : { suppressesHeadgear: opts.suppressesHeadgear }),
      },
      layered_coat: {
        id: 'layered_coat',
        label: 'Layered Coat',
        composition: 'layered',
      },
    },
    weapons: opts.weapons ?? {
      sword_front: makeGear('sword_front', [0, 255, 255], { socket: 'hand_R', weaponClass: 'sword', grip: '1h' }),
      cloak_back: makeGear('cloak_back', [255, 165, 0], { socket: 'back', mount: 'back', compatibleSlots: ['back'] }),
    },
    hats: opts.hats ?? {
      crown: makeGear('crown', [255, 255, 255], { kind: 'hat', socket: 'head_top', mount: 'headwear', hairMode: 'accessory' }),
    },
    actions: (opts.actions ?? { idle: idleAction }) as unknown as RigCharacterBundle['actions'],
  } as unknown as RigCharacterBundle;
}

interface FakeEl {
  tagName: string;
  id: string;
  className: string;
  type: string;
  value: string;
  textContent: string;
  title: string;
  checked: boolean;
  hidden: boolean;
  disabled: boolean;
  open: boolean;
  tabIndex: number;
  htmlFor: string;
  width: number;
  height: number;
  style: Record<string, string>;
  dataset: Record<string, string>;
  attrs: Record<string, string>;
  children: FakeEl[];
  parentElement: FakeEl | null;
  listeners: Record<string, ((event?: unknown) => void)[]>;
  classList: {
    set: Set<string>;
    add(name: string): void;
    remove(name: string): void;
    toggle(name: string, force?: boolean): void;
    contains(name: string): boolean;
  };
  lastImageData: { data: Uint8ClampedArray; width: number; height: number } | null;
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
  removeAttribute(name: string): void;
  append(...nodes: (FakeEl | string)[]): void;
  appendChild(node: FakeEl): FakeEl;
  replaceChildren(...nodes: (FakeEl | string)[]): void;
  remove(): void;
  closest(selector: string): FakeEl | null;
  querySelector(selector: string): FakeEl | null;
  querySelectorAll(selector: string): FakeEl[];
  contains(node: FakeEl | null): boolean;
  addEventListener(type: string, fn: (event?: unknown) => void): void;
  click(): void;
  focus(): void;
  getContext(): {
    imageSmoothingEnabled: boolean;
    clearRect(): void;
    drawImage(src?: FakeEl): void;
    putImageData(imageData: { data: Uint8ClampedArray; width: number; height: number }): void;
    save(): void;
    restore(): void;
    beginPath(): void;
    moveTo(): void;
    lineTo(): void;
    stroke(): void;
    fillRect(): void;
    strokeRect(): void;
    fillText(): void;
    strokeText(): void;
    measureText(): { width: number };
    setTransform(): void;
  };
}

function createFakeEl(tagName: string, id = '', className = ''): FakeEl {
  const classes = new Set(className.split(/\s+/).filter(Boolean));
  const el: FakeEl = {
    tagName: tagName.toUpperCase(),
    id,
    className,
    type: '',
    value: '',
    textContent: '',
    title: '',
    checked: false,
    hidden: false,
    disabled: false,
    open: false,
    tabIndex: 0,
    htmlFor: '',
    width: 0,
    height: 0,
    style: {},
    dataset: {},
    attrs: {},
    children: [],
    parentElement: null,
    listeners: {},
    lastImageData: null,
    classList: {
      set: classes,
      add(name) { classes.add(name); el.className = [...classes].join(' '); },
      remove(name) { classes.delete(name); el.className = [...classes].join(' '); },
      toggle(name, force) {
        if (force === true) classes.add(name);
        else if (force === false) classes.delete(name);
        else if (classes.has(name)) classes.delete(name);
        else classes.add(name);
        el.className = [...classes].join(' ');
      },
      contains(name) { return classes.has(name); },
    },
    setAttribute(name, value) {
      el.attrs[name] = String(value);
      if (name === 'id') el.id = String(value);
      if (name.startsWith('data-')) {
        const key = name.slice(5).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
        el.dataset[key] = String(value);
      }
    },
    getAttribute(name) { return Object.hasOwn(el.attrs, name) ? el.attrs[name]! : null; },
    removeAttribute(name) { delete el.attrs[name]; },
    append(...nodes) {
      for (const node of nodes) {
        if (typeof node === 'string') {
          el.textContent += node;
        } else {
          node.parentElement = el;
          el.children.push(node);
          if (el.tagName === 'SELECT' && node.tagName === 'OPTION' && el.children.length === 1) {
            el.value = node.value;
          }
        }
      }
    },
    appendChild(node) {
      el.append(node);
      return node;
    },
    replaceChildren(...nodes) {
      el.children = [];
      el.textContent = '';
      el.append(...nodes);
    },
    remove() {
      if (!el.parentElement) return;
      el.parentElement.children = el.parentElement.children.filter((c) => c !== el);
      el.parentElement = null;
    },
    closest(selector) {
      let cur: FakeEl | null = el;
      while (cur) {
        if (matchesSimpleSelector(cur, selector)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    querySelector(selector) {
      return el.querySelectorAll(selector)[0] ?? null;
    },
    querySelectorAll(selector) {
      const results: FakeEl[] = [];
      const visit = (node: FakeEl) => {
        for (const child of node.children) {
          if (matchesSimpleSelector(child, selector)) results.push(child);
          visit(child);
        }
      };
      visit(el);
      return results;
    },
    contains(node) {
      if (!node) return false;
      if (node === el) return true;
      return el.children.some((c) => c.contains(node));
    },
    addEventListener(type, fn) {
      (el.listeners[type] ??= []).push(fn);
    },
    click() {
      for (const fn of el.listeners.click ?? []) fn({ target: el, preventDefault() {} });
    },
    focus() {},
    getContext() {
      return {
        imageSmoothingEnabled: false,
        clearRect() {},
        drawImage(src) { if (src?.lastImageData) el.lastImageData = src.lastImageData; },
        putImageData(imageData) { el.lastImageData = imageData; },
        save() {},
        restore() {},
        beginPath() {},
        moveTo() {},
        lineTo() {},
        stroke() {},
        fillRect() {},
        strokeRect() {},
        fillText() {},
        strokeText() {},
        measureText() { return { width: 10 }; },
        setTransform() {},
      };
    },
  };
  return el;
}

function matchesSimpleSelector(el: FakeEl, selector: string): boolean {
  const s = selector.trim();
  if (!s) return false;
  if (s.startsWith('#')) return el.id === s.slice(1);
  if (s.startsWith('.')) return el.classList.contains(s.slice(1));
  const attrMatch = s.match(/^\[([a-z0-9-]+)(?:="([^"]*)")?\]$/i);
  if (attrMatch) {
    const [, attr, expected] = attrMatch;
    const dataKey = attr!.startsWith('data-')
      ? attr!.slice(5).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())
      : null;
    const actual = dataKey ? el.dataset[dataKey] : el.attrs[attr!];
    if (expected === undefined) return actual !== undefined;
    return actual === expected;
  }
  const spaceIdx = s.indexOf(' ');
  if (spaceIdx !== -1) {
    const ancestorSel = s.slice(0, spaceIdx).trim();
    const selfSel = s.slice(spaceIdx + 1).trim();
    if (!matchesSimpleSelector(el, selfSel)) return false;
    let cur = el.parentElement;
    while (cur) {
      if (matchesSimpleSelector(cur, ancestorSel)) return true;
      cur = cur.parentElement;
    }
    return false;
  }
  return el.tagName === s.toUpperCase();
}

function createStudioDom() {
  const byId = new Map<string, FakeEl>();
  const docListeners: Record<string, ((event?: unknown) => void)[]> = {};
  const register = (tag: string, id: string, className = '', parent?: FakeEl): FakeEl => {
    const node = createFakeEl(tag, id, className);
    if (id) byId.set(id, node);
    if (parent) parent.append(node);
    return node;
  };

  const body = createFakeEl('body');
  register('header', '', 'topbar', body);
  register('main', '', 'studio', body);
  register('footer', '', 'footer', body);

  for (const id of [
    'rig-profile-name', 'stat-profile', 'stat-cell', 'stat-dirs', 'stat-sockets', 'stat-palettes',
    'action-tabs', 'action-title', 'action-meta', 'frame-readout', 'zoom-caption',
    'timeline', 'direction-control', 'zoom-list', 'rig-select', 'status-line',
    'weapon-list', 'weapon-group', 'off-hand-group', 'off-hand-list', 'off-hand-lock-note',
    'float-weapon-group', 'float-weapon-list', 'back-group', 'back-list', 'hat-group', 'hat-list',
    'wardrobe-headgear-suppression', 'editor-headgear-suppression', 'weapon-quick-jump',
    'palette-list', 'palette-search', 'palette-empty', 'sheet-modal', 'open-sheet-btn',
    'sheet-close', 'sheet-scale', 'sheet-meta', 'download-png', 'play-toggle', 'step-btn',
    'flip-toggle', 'slots-toggle', 'outline-toggle', 'studio-panel', 'wardrobe-panel',
    'palette-panel', 'slot-editor', 'equipment-controls', 'equipment-picks',
    'equipment-weapon-label', 'equipment-status', 'slot-controls', 'slot-advanced-controls',
    'scope-note', 'scope-selector', 'crosshair-toggle', 'hair-status', 'hair-mode-field',
    'hair-mode-selector', 'carry-mode-field', 'carry-mode-selector', 'slot-help', 'slot-save',
    'slot-reset', 'slot-copy', 'slot-download', 'slot-save-badge', 'vfx-toggle', 'vfx-gallery',
    'vfx-preview', 'vfx-preview-rig', 'vfx-preview-toggle', 'vfx-preview-meta', 'vfx-status',
    'vfx-binder', 'vfx-binder-action', 'vfx-bind-btn', 'vfx-reset-btn', 'vfx-bindings',
    'vfx-binder-status',
  ]) {
    if (!byId.has(id)) register('div', id, '', body);
  }
  const stagePanel = register('section', '', 'stage-panel', body);
  const stageCanvas = register('canvas', 'stage-canvas', '', stagePanel);
  const sheetCanvas = register('canvas', 'sheet-canvas', '', body);
  byId.set('stage-canvas', stageCanvas);
  byId.set('sheet-canvas', sheetCanvas);

  // Outfit group with h3 > span
  const outfitGroup = register('div', 'outfit-group', 'group', body);
  const outfitH3 = register('h3', '', '', outfitGroup);
  outfitH3.append('Outfit ');
  const outfitSpan = register('span', '', '', outfitH3);
  outfitSpan.textContent = 'layered & complete skins';
  const outfitList = register('div', 'outfit-list', 'item-grid', outfitGroup);
  byId.set('outfit-list', outfitList);

  // Equipment picks
  const equipControls = byId.get('equipment-controls')!;
  const equipPicks = byId.get('equipment-picks')!;
  equipControls.append(equipPicks);
  const weaponPick = register('label', 'equipment-weapon-pick', 'equipment-pick', equipPicks);
  const equipWeapon = register('select', 'equipment-weapon', '', weaponPick);
  const headgearPick = register('label', 'equipment-headgear-pick', 'equipment-pick', equipPicks);
  const equipHeadgear = register('select', 'equipment-headgear', '', headgearPick);
  byId.set('equipment-weapon-pick', weaponPick);
  byId.set('equipment-weapon', equipWeapon);
  byId.set('equipment-headgear-pick', headgearPick);
  byId.set('equipment-headgear', equipHeadgear);

  // Slot selector inside an .editor-field
  const slotField = register('div', 'slot-selector-field', 'editor-field', body);
  const slotSelector = register('div', 'slot-selector', 'editor-seg', slotField);
  byId.set('slot-selector', slotSelector);

  // Target selector with item / slot / hair buttons
  const targetSelector = register('div', 'target-selector', 'editor-seg', body);
  for (const t of ['item', 'slot', 'hair']) {
    const b = register('button', '', '', targetSelector);
    b.setAttribute('data-target', t);
  }
  byId.set('target-selector', targetSelector);

  // Empty scope-selector button stub so disabled toggle can be asserted.
  const scopeSelector = byId.get('scope-selector')!;
  for (const s of ['all', 'frame']) {
    const b = register('button', '', '', scopeSelector);
    b.setAttribute('data-scope', s);
  }

  // Hair toggles inside <label>
  const hairToggleLabels: Record<string, FakeEl> = {};
  for (const id of ['bangs-toggle', 'back-hair-toggle', 'top-hair-toggle']) {
    const label = register('label', '', 'toggle inline', body);
    const input = register('input', id, '', label);
    input.type = 'checkbox';
    input.checked = true;
    byId.set(id, input);
    hairToggleLabels[id] = label;
  }

  // Wardrobe groups with h3
  for (const id of ['weapon-group', 'off-hand-group', 'float-weapon-group', 'back-group', 'hat-group']) {
    const g = byId.get(id)!;
    register('h3', '', '', g);
  }

  return {
    byId,
    hairToggleLabels,
    outfitSpan,
    stageCanvas,
    document: {
      activeElement: null,
      body,
      getElementById(id: string) { return byId.get(id) ?? null; },
      createElement(tag: string) { return createFakeEl(tag); },
      createTextNode(text: string) { return text; },
      querySelector(sel: string) { return body.querySelector(sel); },
      querySelectorAll(sel: string) { return body.querySelectorAll(sel); },
      addEventListener(type: string, fn: (event?: unknown) => void) {
        (docListeners[type] ??= []).push(fn);
      },
    },
    dispatchDocument(type: string, event: Record<string, unknown>) {
      for (const fn of docListeners[type] ?? []) fn(event);
    },
  };
}

async function runStudioWithBundle<T = void>(
  bundle: RigCharacterBundle,
  search = '',
  vfxBank: Record<string, unknown> | null = null,
  afterStart?: (ctx: { dom: ReturnType<typeof createStudioDom>; replacedUrls: string[]; dispatchWindow(type: string, event: Record<string, unknown>): void }) => T,
) {
  const app = await loadViewerApp();
  const dom = createStudioDom();
  const prev = {
    window: (globalThis as Record<string, unknown>).window,
    HTMLElement: (globalThis as Record<string, unknown>).HTMLElement,
    document: (globalThis as Record<string, unknown>).document,
    location: (globalThis as Record<string, unknown>).location,
    history: (globalThis as Record<string, unknown>).history,
    fetch: (globalThis as Record<string, unknown>).fetch,
    requestAnimationFrame: (globalThis as Record<string, unknown>).requestAnimationFrame,
    cancelAnimationFrame: (globalThis as Record<string, unknown>).cancelAnimationFrame,
    ImageData: (globalThis as Record<string, unknown>).ImageData,
    Option: (globalThis as Record<string, unknown>).Option,
  };
  const replacedUrls: string[] = [];
  const winListeners: Record<string, ((event?: unknown) => void)[]> = {};
  (globalThis as Record<string, unknown>).window = {
    addEventListener(type: string, fn: (event?: unknown) => void) {
      (winListeners[type] ??= []).push(fn);
    },
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  };
  (globalThis as Record<string, unknown>).HTMLElement = class {};
  (globalThis as Record<string, unknown>).document = dom.document;
  (globalThis as Record<string, unknown>).location = { search, pathname: '/', protocol: 'http:', hostname: '127.0.0.1' };
  (globalThis as Record<string, unknown>).history = {
    replaceState(_s: unknown, _t: string, url: string) { replacedUrls.push(url); },
  };
  (globalThis as Record<string, unknown>).requestAnimationFrame = () => 0;
  (globalThis as Record<string, unknown>).cancelAnimationFrame = () => {};
  (globalThis as Record<string, unknown>).ImageData = class {
    data: Uint8ClampedArray;
    width: number;
    height: number;
    constructor(data: Uint8ClampedArray, width: number, height: number) {
      this.data = data;
      this.width = width;
      this.height = height;
    }
  };
  (globalThis as Record<string, unknown>).Option = function Option(text: string, value: string) {
    const opt = createFakeEl('option');
    opt.textContent = text;
    opt.value = value;
    return opt;
  };
  (globalThis as Record<string, unknown>).fetch = async (url: string) => {
    if (String(url).includes('rigs-manifest.json')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          schema: 'pxs-rigs-manifest/1',
          rigs: [{ id: bundle.id, label: bundle.id, data: `./assets/${bundle.id}-data.json`, default: true }],
        }),
      };
    }
    if (String(url).includes('vfx-bank.json')) {
      if (!vfxBank) return { ok: false, status: 404, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => vfxBank };
    }
    if (String(url).includes('/api/slots')) {
      return { ok: false, status: 403, json: async () => ({ code: 'VIEWER_SLOTS_READ_ONLY' }) };
    }
    return { ok: true, status: 200, json: async () => bundle };
  };

  try {
    await app.startStudio();
    await new Promise((resolve) => setTimeout(resolve, 10));
    const dispatchWindow = (type: string, event: Record<string, unknown>) => {
      for (const fn of winListeners[type] ?? []) fn(event);
    };
    if (afterStart) afterStart({ dom, replacedUrls, dispatchWindow });
    return { dom, replacedUrls, dispatchWindow };
  } finally {
    (globalThis as Record<string, unknown>).window = prev.window;
    (globalThis as Record<string, unknown>).HTMLElement = prev.HTMLElement;
    (globalThis as Record<string, unknown>).document = prev.document;
    (globalThis as Record<string, unknown>).location = prev.location;
    (globalThis as Record<string, unknown>).history = prev.history;
    (globalThis as Record<string, unknown>).fetch = prev.fetch;
    (globalThis as Record<string, unknown>).requestAnimationFrame = prev.requestAnimationFrame;
    (globalThis as Record<string, unknown>).cancelAnimationFrame = prev.cancelAnimationFrame;
    (globalThis as Record<string, unknown>).ImageData = prev.ImageData;
    (globalThis as Record<string, unknown>).Option = prev.Option;
  }
}

test('complete-skin composeFrame skips base_body + hair_* and preserves attachments, headgear, suppression, vfx, outline, and flip/mirror', async () => {
  const app = await loadViewerApp();
  assert.equal(app.outfitComposition({ composition: 'complete' }), 'complete');
  assert.equal(app.outfitComposition({ composition: 'layered' }), 'layered');
  assert.equal(app.outfitComposition(undefined), 'layered');

  const vfxBank = {
    schemaVersion: 'vfx-bank/1',
    assets: {
      spark: {
        schemaVersion: 'vfx-asset/1',
        id: 'spark',
        label: 'Spark',
        frameDurationMs: 100,
        loop: true,
        cell: 1,
        strip: {
          ...makeSprite(1, 1, [[0, 0, 1]], [[0, 0, 0], [0x11, 0x22, 0x33]]),
          codec: 'rle-b64/1',
          indices: Buffer.from([1, 1]).toString('base64'),
        },
      },
    },
  };

  // Complete skin with attachments, headgear, vfx, and mirror (dir=W mirroring E) — without outline so skipped pixels are strictly transparent.
  const bundle = makeCompleteSkinBundle({ includeHairLayers: true, directions: true, suppressesHeadgear: false });
  const { dom } = await runStudioWithBundle(
    bundle,
    '?outfit=complete_hero&mainHand=sword_front&backItem=cloak_back&hat=crown&dir=W',
    vfxBank,
  );
  const frame = dom.stageCanvas.lastImageData!;
  assert.ok(frame, 'stage canvas received rendered ImageData');
  // Note: dir=W mirrors E across width=8 (x -> 7 - x).
  const mx = (x: number) => CELL - 1 - x;

  // base_body (0,0), hair_back (1,0), hair_bangs (2,0), hair_top (3,0) must all be skipped!
  for (const x of [0, 1, 2, 3]) {
    assert.deepEqual(rgbaAt(frame.data, CELL, mx(x), 0), [0, 0, 0, 0], `complete skin skips pixel x=${x}`);
  }
  // Complete outfit (4,0) rendered magenta.
  assert.deepEqual(rgbaAt(frame.data, CELL, mx(4), 0), [255, 0, 255, 255]);
  // back attachment at socket back (3,2) rendered orange.
  assert.deepEqual(rgbaAt(frame.data, CELL, mx(3), 2), [255, 165, 0, 255]);
  // front hand_R attachment at socket hand_R (0,2) rendered cyan.
  assert.deepEqual(rgbaAt(frame.data, CELL, mx(0), 2), [0, 255, 255, 255]);
  // headgear at socket head_top (4,2) rendered white.
  assert.deepEqual(rgbaAt(frame.data, CELL, mx(4), 2), [255, 255, 255, 255]);
  // VFX at (6,0) rendered #112233ff.
  assert.deepEqual(rgbaAt(frame.data, CELL, mx(6), 0), [0x11, 0x22, 0x33, 255]);

  // Outline pass applies around the complete skin silhouette without leaking skipped hair_top.
  const outlinedRun = await runStudioWithBundle(
    makeCompleteSkinBundle({ includeHairLayers: true, directions: true, suppressesHeadgear: false }),
    '?outfit=complete_hero&mainHand=sword_front&backItem=cloak_back&hat=crown&dir=W&outline=1',
    vfxBank,
  );
  const outlinedFrame = outlinedRun.dom.stageCanvas.lastImageData!;
  assert.deepEqual(rgbaAt(outlinedFrame.data, CELL, mx(4), 1), [0, 0, 0, 255], 'unified outline applied below complete skin');
  assert.notDeepEqual(rgbaAt(outlinedFrame.data, CELL, mx(3), 0), [255, 255, 0, 255], 'hair_top yellow never appears under outline');

  // Hair status copy & outfit subtitle span reflect complete skin.
  assert.match(dom.byId.get('hair-status')!.textContent, /Complete skin \(Complete Hero\).*body \+ hair baked in/);
  assert.equal(dom.outfitSpan.textContent, 'Complete skin · baked body + hair');

  // Suppress headgear on complete skin.
  const suppressedBundle = makeCompleteSkinBundle({ includeHairLayers: true, suppressesHeadgear: true });
  const suppressedRun = await runStudioWithBundle(suppressedBundle, '?outfit=complete_hero&hat=crown');
  const suppressedFrame = suppressedRun.dom.stageCanvas.lastImageData!;
  assert.deepEqual(rgbaAt(suppressedFrame.data, CELL, 4, 2), [0, 0, 0, 0], 'suppressesHeadgear omits headgear pixel on complete skin');
  assert.match(suppressedRun.dom.byId.get('hair-status')!.textContent, /headgear suppressed/);

  // Side2 flip=1 mirrors complete skin cleanly.
  const flippedBundle = makeCompleteSkinBundle({ includeHairLayers: true, suppressesHeadgear: true });
  const flippedRun = await runStudioWithBundle(flippedBundle, '?outfit=complete_hero&flip=1');
  const flippedFrame = flippedRun.dom.stageCanvas.lastImageData!;
  assert.deepEqual(rgbaAt(flippedFrame.data, CELL, CELL - 1 - 4, 0), [255, 0, 255, 255], 'flip=1 mirrors complete skin');
});

test('omitted hairLayers renders cleanly, hides hair toggles and Hair top controls, and ignores hair URL params', async () => {
  const app = await loadViewerApp();
  const bundle = makeCompleteSkinBundle({ includeHairLayers: false });
  assert.equal(app.bundleHasHairLayers(bundle), false);
  assert.equal(app.supportsHairCalibration(bundle), false);
  assert.ok(!app.slotEditorSlotChoices(bundle).some((c) => c.id === 'hair_top'));

  const { dom, replacedUrls } = await runStudioWithBundle(
    bundle,
    '?outfit=layered_coat&slot=hair_top&target=hair&bangs=0&back=0&top=0&tab=slots',
  );
  // Zero crashes and rendered base_body + layered outfit.
  const frame = dom.stageCanvas.lastImageData!;
  assert.deepEqual(rgbaAt(frame.data, CELL, 0, 0), [255, 0, 0, 255], 'layered mode still renders base_body without hairLayers');
  assert.deepEqual(rgbaAt(frame.data, CELL, 5, 0), [255, 0, 255, 255], 'layered mode renders outfit without hairLayers');

  // Hair toggles hidden.
  for (const id of ['bangs-toggle', 'back-hair-toggle', 'top-hair-toggle']) {
    assert.equal(dom.hairToggleLabels[id]!.hidden, true, `${id} label hidden when hairLayers omitted`);
  }
  // Target selector Hair top button hidden.
  const hairBtn = dom.byId.get('target-selector')!.querySelector('[data-target="hair"]');
  assert.equal(hairBtn?.hidden, true, 'target-selector Hair top button hidden');
  assert.equal(dom.byId.get('hair-status')!.textContent, 'Single-layer rig · no split hair layers');
  // Hair URL params ignored on writeUrl.
  const lastUrl = replacedUrls[replacedUrls.length - 1] ?? '';
  assert.doesNotMatch(lastUrl, /bangs=0|back=0|top=0/);
});

test('dynamic slot and combat cleanup hides empty/unused slots, incompatible hats, and empty combat drawers', async () => {
  const app = await loadViewerApp();

  // Float-only, hat whose compatibleSlots excludes headgear, zero weapon-gated combat.
  const floatOnlySchema: BundleSlotSchema = {
    sockets: ['weapon_float'],
    equipmentSlots: [{ id: 'weapon_float', label: 'Float Weapon', socket: 'weapon_float', kind: 'weapon', defaultLayer: 'back' }],
    primaryWeaponSlot: 'weapon_float',
    supportsSwappableHead: false,
  };
  const floatOnlyBundle = makeCompleteSkinBundle({
    includeHairLayers: false,
    slotSchema: floatOnlySchema,
    weapons: { orb: makeGear('orb', [0, 255, 255], { socket: 'weapon_float', weaponClass: 'staff' }) },
    hats: { cape_hat: makeGear('cape_hat', [255, 255, 255], { kind: 'hat', compatibleSlots: ['back'] }) },
    actions: {
      attack_simple: {
        id: 'attack_simple',
        label: 'Attack',
        frameDurationMs: 100,
        loop: false,
        strip: makeSprite(CELL, CELL, [[0, 0, 1]]),
        sockets: [{ frame: 1, sockets: { weapon_float: { x: 2, y: 2, angleDeg: 0, layer: 'back', z: 0 } } }],
        taxonomy: { category: 'combat', weaponClass: 'any' },
      },
    },
  });
  const combatModel = app.combatLoadoutModel(floatOnlyBundle, {});
  assert.equal(combatModel.lockedCount, 0);
  assert.equal(combatModel.hasWeaponGatedCombat, false);
  assert.deepEqual(combatModel.fields.map((f) => f.slotId), ['weapon_float']);

  const floatRun = await runStudioWithBundle(floatOnlyBundle, '?action=attack_simple');
  assert.equal(floatRun.dom.byId.get('action-tabs')!.querySelector('#combat-loadout-bar'), null, 'combat loadout bar omitted when no locked or weapon-gated combat');
  assert.equal(floatRun.dom.byId.get('action-tabs')!.querySelector('#locked-actions-drawer'), null, 'locked actions drawer omitted when lockedCount === 0');
  assert.equal(floatRun.dom.byId.get('equipment-weapon-pick')!.hidden, true);
  assert.equal(floatRun.dom.byId.get('equipment-headgear-pick')!.hidden, true);

  // Handless float-only rig with attack_unarmed (requires hand_R/hand_L empty, neither in slotSchema)
  // must NOT falsely flag hasWeaponGatedCombat or show combat loadout bar / locked drawer.
  const handlessUnarmedBundle = makeCompleteSkinBundle({
    includeHairLayers: false,
    slotSchema: floatOnlySchema,
    weapons: { orb: makeGear('orb', [0, 255, 255], { socket: 'weapon_float', weaponClass: 'staff' }) },
    hats: {},
    actions: {
      attack_unarmed: {
        id: 'attack_unarmed',
        label: 'Attack Unarmed',
        frameDurationMs: 100,
        loop: false,
        strip: makeSprite(CELL, CELL, [[0, 0, 1]]),
        sockets: [{ frame: 1, sockets: { weapon_float: { x: 2, y: 2, angleDeg: 0, layer: 'back', z: 0 } } }],
        taxonomy: { category: 'combat', weaponClass: 'unarmed' },
      },
    },
  });
  const handlessUnarmedModel = app.combatLoadoutModel(handlessUnarmedBundle, {});
  assert.equal(handlessUnarmedModel.lockedCount, 0);
  assert.equal(handlessUnarmedModel.hasWeaponGatedCombat, false, 'unarmed hand_R/hand_L requirement ignored when hand slots absent from schema');
  const handlessUnarmedRun = await runStudioWithBundle(handlessUnarmedBundle, '?action=attack_unarmed');
  assert.equal(handlessUnarmedRun.dom.byId.get('action-tabs')!.querySelector('#combat-loadout-bar'), null, 'combat loadout bar hidden for handless float-only attack_unarmed');
  assert.equal(handlessUnarmedRun.dom.byId.get('action-tabs')!.querySelector('#locked-actions-drawer'), null, 'locked actions drawer hidden for handless float-only attack_unarmed');

  // Weaponless rig with hat excluded from headgear -> hides entire #equipment-controls & Active slot field.
  const weaponlessBundle = makeCompleteSkinBundle({
    includeHairLayers: false,
    slotSchema: {
      sockets: ['head_top'],
      equipmentSlots: [{ id: 'headgear', label: 'Headgear', socket: 'head_top', kind: 'hat', defaultLayer: 'front' }],
      primaryWeaponSlot: null,
      supportsSwappableHead: false,
    },
    weapons: {},
    hats: { back_only_hat: makeGear('back_only_hat', [255, 255, 255], { kind: 'hat', compatibleSlots: ['back'] }) },
  });
  const hatModel = app.wardrobeSlotModels(weaponlessBundle, {}).find((m) => m.slotId === 'headgear');
  assert.equal(hatModel?.visible, false, 'headgear slot hidden when all hats exclude headgear via compatibleSlots');
  assert.deepEqual(app.visibleSlotEditorChoices(weaponlessBundle), []);

  const weaponlessRun = await runStudioWithBundle(weaponlessBundle);
  assert.equal(weaponlessRun.dom.byId.get('equipment-controls')!.hidden, true, '#equipment-controls hidden when zero equipment picks visible');
  assert.equal(weaponlessRun.dom.byId.get('slot-selector-field')!.hidden, true, 'Active slot field hidden when zero visible slot choices');
  assert.equal(weaponlessRun.dom.byId.get('slot-help')!.textContent, 'No editable slots on this rig.');
  assert.equal(weaponlessRun.dom.byId.get('equipment-status')!.textContent, 'No editable slots on this rig.');
  assert.equal(weaponlessRun.dom.byId.get('slot-copy')!.disabled, true);
  assert.equal(weaponlessRun.dom.byId.get('slot-download')!.disabled, true);
  assert.equal(weaponlessRun.dom.byId.get('slot-reset')!.disabled, true);
  assert.equal(weaponlessRun.dom.byId.get('slot-save')!.disabled, true);
  for (const b of weaponlessRun.dom.byId.get('target-selector')!.querySelectorAll('[data-target]')) {
    assert.equal(b.disabled, true, 'target button disabled when rig has zero editable slots');
  }
  for (const b of weaponlessRun.dom.byId.get('scope-selector')!.querySelectorAll('[data-scope]')) {
    assert.equal(b.disabled, true, 'scope button disabled when rig has zero editable slots');
  }

  // Empty hand_R / hand_L schema slots with zero compatible items must not set hasWeaponGatedCombat.
  const emptyHandSchemaBundle = makeCompleteSkinBundle({
    includeHairLayers: false,
    slotSchema: {
      sockets: ['hand_R', 'hand_L', 'weapon_float'],
      equipmentSlots: [
        { id: 'hand_R', label: 'Main Hand', socket: 'hand_R', kind: 'weapon', defaultLayer: 'front' },
        { id: 'hand_L', label: 'Off Hand', socket: 'hand_L', kind: 'weapon', defaultLayer: 'back' },
        { id: 'weapon_float', label: 'Float Weapon', socket: 'weapon_float', kind: 'weapon', defaultLayer: 'back' },
      ],
      primaryWeaponSlot: 'hand_R',
      supportsSwappableHead: false,
    },
    weapons: {
      back_only: makeGear('back_only', [255, 165, 0], { socket: 'back', mount: 'back', compatibleSlots: ['back'] }),
    },
    hats: {},
    actions: {
      attack_unarmed: {
        id: 'attack_unarmed',
        label: 'Attack Unarmed',
        frameDurationMs: 100,
        loop: false,
        strip: makeSprite(CELL, CELL, [[0, 0, 1]]),
        sockets: [{ frame: 1, sockets: { weapon_float: { x: 2, y: 2, angleDeg: 0, layer: 'back', z: 0 } } }],
        taxonomy: { category: 'combat', weaponClass: 'unarmed' },
      },
    },
  });
  const emptyHandModel = app.combatLoadoutModel(emptyHandSchemaBundle, {});
  assert.equal(emptyHandModel.lockedCount, 0);
  assert.equal(emptyHandModel.fields.length, 0);
  assert.equal(emptyHandModel.hasWeaponGatedCombat, false, 'empty schema hand slots do not count as populated weapon-gated combat');
});

test('Q/E cycling skips incompatible or occupied non-dual items, and combat selects roll back on rejection', async () => {
  // Handless float-only rig where mini_pack (non-dual) is equipped in back.
  const quadBundle = makeCompleteSkinBundle({
    includeHairLayers: false,
    slotSchema: {
      sockets: ['weapon_float', 'back'],
      equipmentSlots: [
        { id: 'weapon_float', label: 'Float Weapon', socket: 'weapon_float', kind: 'weapon', defaultLayer: 'back' },
        { id: 'back', label: 'Back', socket: 'back', kind: 'back', defaultLayer: 'back' },
      ],
      primaryWeaponSlot: 'weapon_float',
      supportsSwappableHead: false,
    },
    weapons: {
      mini_pack: makeGear('mini_pack', [255, 165, 0], { socket: 'back', mount: 'back', weaponClass: 'any' }),
      spirit_orb: makeGear('spirit_orb', [0, 255, 255], { socket: 'weapon_float', weaponClass: 'staff', compatibleSlots: ['weapon_float'] }),
    },
    hats: {},
  });
  await runStudioWithBundle(quadBundle, '?backItem=mini_pack', null, ({ dom, dispatchWindow }) => {
    // Press E twice: must equip spirit_orb (skipping mini_pack already in back), then return to null without throwing.
    assert.doesNotThrow(() => {
      dispatchWindow('keydown', { key: 'e', target: dom.document.body, preventDefault() {} });
      assert.match(dom.byId.get('status-line')!.textContent, /spirit_orb/);
      dispatchWindow('keydown', { key: 'e', target: dom.document.body, preventDefault() {} });
      assert.doesNotMatch(dom.byId.get('status-line')!.textContent, /spirit_orb|mini_pack/);
    });
  });

  // Combat <select> rolls back when user attempts to equip a duplicate non-dual sword into hand_L.
  const combatBundle = makeCompleteSkinBundle({
    includeHairLayers: false,
    weapons: {
      iron_sword: makeGear('iron_sword', [0, 255, 255], { weaponClass: 'sword', grip: '1h', compatibleSlots: ['hand_R', 'hand_L'] }),
      great_axe: makeGear('great_axe', [255, 0, 0], { weaponClass: 'heavy', grip: '2h', compatibleSlots: ['hand_R'] }),
    },
    hats: {},
    actions: {
      attack_sword_1: {
        id: 'attack_sword_1',
        label: 'Sword Slash',
        frameDurationMs: 100,
        loop: false,
        strip: makeSprite(CELL, CELL, [[0, 0, 1]]),
        sockets: [{ frame: 1, sockets: { hand_R: { x: 0, y: 2, angleDeg: 0, layer: 'front', z: 2 } } }],
        taxonomy: { category: 'combat', weaponClass: 'sword' },
      },
      attack_heavy_1: {
        id: 'attack_heavy_1',
        label: 'Heavy Cleave',
        frameDurationMs: 100,
        loop: false,
        strip: makeSprite(CELL, CELL, [[0, 0, 1]]),
        sockets: [{ frame: 1, sockets: { hand_R: { x: 0, y: 2, angleDeg: 0, layer: 'front', z: 2 } } }],
        taxonomy: { category: 'combat', weaponClass: 'heavy' },
      },
    },
  });
  await runStudioWithBundle(combatBundle, '?action=attack_sword_1&mainHand=iron_sword', null, ({ dom }) => {
    const offHandSelect = dom.byId.get('action-tabs')!.querySelector('[data-combat-slot="hand_L"]');
    assert.ok(offHandSelect, 'combat hand_L select rendered');
    offHandSelect.value = 'iron_sword';
    for (const fn of offHandSelect.listeners.change ?? []) fn({ target: offHandSelect });
    assert.equal(offHandSelect.value, '', 'combat hand_L select reverts cleanly after non-dual duplicate rejection');
  });
});

test('assignEquipmentSlot and resolveLoadoutUrlParams enforce compatibleSlots and non-dual duplicate rejection', async () => {
  const app = await loadViewerApp();
  const dualGripGear = { ...makeGear('dual_grip', [255, 255, 0], { compatibleSlots: ['hand_R', 'hand_L'] }), grip: 'dual' as unknown as SerializedGear['grip'] };
  const bundle = makeCompleteSkinBundle({
    weapons: {
      iron_sword: makeGear('iron_sword', [0, 255, 255], { weaponClass: 'sword', grip: '1h', compatibleSlots: ['hand_R', 'hand_L'] }),
      back_pack: makeGear('back_pack', [255, 165, 0], { socket: 'back', mount: 'back', compatibleSlots: ['back'] }),
      twin_dagger: makeGear('twin_dagger', [0, 255, 0], { weaponClass: 'dual', grip: '1h', compatibleSlots: ['hand_R', 'hand_L'] }),
      dual_grip: dualGripGear,
    },
  });

  assert.equal(app.isDualGear(bundle.weapons.iron_sword), false);
  assert.equal(app.isDualGear(bundle.weapons.twin_dagger), true);
  assert.equal(app.isDualGear(bundle.weapons.dual_grip), true);

  // compatibleSlots rejection.
  assert.throws(
    () => app.assignEquipmentSlot(bundle, {}, 'hand_R', 'back_pack'),
    /not compatible with slot "hand_R"/,
  );
  assert.throws(
    () => app.assignEquipmentSlot(bundle, {}, 'weapon_float', 'iron_sword'),
    /not compatible with slot "weapon_float"/,
  );

  // Non-dual duplicate rejection.
  const withSword = app.assignEquipmentSlot(bundle, {}, 'hand_R', 'iron_sword');
  assert.throws(
    () => app.assignEquipmentSlot(bundle, withSword, 'hand_L', 'iron_sword'),
    /non-dual item "iron_sword" cannot be equipped in multiple slots simultaneously/,
  );

  // Dual duplicates allowed.
  const withDaggerR = app.assignEquipmentSlot(bundle, {}, 'hand_R', 'twin_dagger');
  const withBothDaggers = app.assignEquipmentSlot(bundle, withDaggerR, 'hand_L', 'twin_dagger');
  assert.equal(withBothDaggers.hand_R, 'twin_dagger');
  assert.equal(withBothDaggers.hand_L, 'twin_dagger');

  // URL hydration skips incompatible and duplicate non-dual params cleanly.
  const parsed = app.resolveLoadoutUrlParams(
    bundle,
    new URLSearchParams('mainHand=iron_sword&offHand=iron_sword&floatWeapon=back_pack&backItem=back_pack'),
  );
  assert.equal(parsed.loadout.hand_R, 'iron_sword');
  assert.equal(parsed.loadout.hand_L, null, 'duplicate non-dual offHand skipped');
  assert.equal(parsed.loadout.weapon_float, null, 'incompatible floatWeapon skipped');
  assert.equal(parsed.loadout.back, 'back_pack');

  // Legacy weapon= param rejected by compatibleSlots leaves legacyCarryItemId null.
  const rejectedLegacy = app.resolveLoadoutUrlParams(
    bundle,
    new URLSearchParams('weapon=back_pack'),
  );
  assert.equal(rejectedLegacy.loadout.hand_R, null);
  assert.equal(rejectedLegacy.legacyCarryItemId, null, 'rejected legacy weapon= never sets legacyCarryItemId');

  // Non-array hairLayers stub reports false.
  assert.equal(app.bundleHasHairLayers({ actions: { idle: { hairLayers: {} } } } as unknown as RigCharacterBundle), false);
});

test('footer and sheet summary labels never show Bare hand or Bare head when slots or items are absent', async () => {
  const app = await loadViewerApp();
  const handless = makeCompleteSkinBundle({
    includeHairLayers: false,
    slotSchema: {
      sockets: ['weapon_float', 'head_top'],
      equipmentSlots: [
        { id: 'weapon_float', label: 'Float Weapon', socket: 'weapon_float', kind: 'weapon', defaultLayer: 'back' },
        { id: 'headgear', label: 'Headgear', socket: 'head_top', kind: 'hat', defaultLayer: 'front' },
      ],
      primaryWeaponSlot: 'weapon_float',
      supportsSwappableHead: false,
    },
    weapons: { orb: makeGear('orb', [0, 255, 255], { socket: 'weapon_float' }) },
    hats: {},
  });
  const summary = app.formatLoadoutSummaryLabels(handless, {});
  assert.equal(summary.weaponLabel, null);
  assert.equal(summary.hatLabel, null);
  assert.equal(summary.hasHandR, false);
  assert.equal(summary.hasHeadgear, false);

  const run = await runStudioWithBundle(handless);
  const footer = run.dom.byId.get('status-line')!.textContent;
  const sheetMeta = run.dom.byId.get('sheet-meta')!.textContent;
  assert.doesNotMatch(footer, /Bare hand|Bare head/);
  assert.doesNotMatch(sheetMeta, /Bare hand|Bare head/);
});

test('populated hand slots with only unarmed combat do not trigger weapon-gated combat bar', async () => {
  const app = await loadViewerApp();
  const base = makeCompleteSkinBundle();
  const unarmedOnly: RigCharacterBundle = {
    ...base,
    actions: {
      idle: base.actions.idle,
      attack_unarmed: {
        ...base.actions.idle,
        id: 'attack_unarmed',
        taxonomy: {
          category: 'combat',
          weaponClass: 'unarmed',
          requirements: [[{ slot: 'hand_R', state: 'empty' }, { slot: 'hand_L', state: 'empty' }]],
        },
      },
    },
  };
  const model = app.combatLoadoutModel(unarmedOnly, {});
  assert.ok(model.fields.some((f) => f.slotId === 'hand_R'), 'hand_R has compatible gear pool');
  assert.equal(model.lockedCount, 0);
  assert.equal(model.hasWeaponGatedCombat, false, 'empty-state unarmed requirement must not request combat bar');
});

test('legacy minimal hats without kind/socket stay aligned across picker, URL hydration, and summary labels', async () => {
  const app = await loadViewerApp();
  const base = makeCompleteSkinBundle();
  const legacyHatBundle = {
    ...base,
    hats: { cozy_hat: { id: 'cozy_hat', label: 'Cozy Hat' } },
  } as unknown as RigCharacterBundle;

  const parsed = app.resolveLoadoutUrlParams(legacyHatBundle, new URLSearchParams('hat=cozy_hat'));
  assert.equal(parsed.loadout.headgear, 'cozy_hat');
  assert.equal(app.formatLoadoutSummaryLabels(legacyHatBundle, parsed.loadout).hatLabel, 'Cozy Hat');

  const run = await runStudioWithBundle(legacyHatBundle, '?rig=complete_test&hat=cozy_hat');
  const headgearPick = run.dom.byId.get('equipment-headgear-pick')!;
  const headgearSelect = run.dom.byId.get('equipment-headgear')!;
  const statusLine = run.dom.byId.get('status-line')!.textContent;
  assert.equal(headgearPick.hidden, false);
  assert.ok(headgearSelect.children.some((opt) => (opt as { value?: string }).value === 'cozy_hat'));
  assert.doesNotMatch(statusLine, /Rig data unavailable/i, 'minimal hat without geometry/sprite must not crash rendering');
  assert.match(statusLine, /Cozy Hat/);
});

test('brand and chrome render PXS-GEN / PXS-RIG without NB3-RIG or Live2D-style copy', async () => {
  const indexHtml = readFileSync(new URL('../assets/index.html', import.meta.url), 'utf8');
  const exampleHtml = readFileSync(new URL('../../../examples/rig-canvas2d/index.html', import.meta.url), 'utf8');

  assert.match(indexHtml, /PXS-GEN \/ PXS-RIG/);
  assert.match(exampleHtml, /PXS-GEN \/ PXS-RIG/);
  for (const [name, content] of [
    ['packages/viewer/assets/index.html', indexHtml],
    ['examples/rig-canvas2d/index.html', exampleHtml],
  ] as const) {
    assert.doesNotMatch(content, /NB3-RIG/i, `${name} must not contain NB3-RIG`);
    assert.doesNotMatch(content, /Live2D-style/i, `${name} must not contain Live2D-style`);
  }

  const run = await runStudioWithBundle(makeCompleteSkinBundle(), '?rig=complete_test');
  const footer = run.dom.byId.get('status-line')!.textContent;
  assert.doesNotMatch(footer, /NB3-RIG|Live2D-style/i);
});
