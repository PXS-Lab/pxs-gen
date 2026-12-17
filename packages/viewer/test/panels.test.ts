import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { crc32 } from 'node:zlib';

import {
  ACTION_LIB_VERSION,
  BASE_ID,
  GROUND_Y,
  PRESET_ACTION_IDS,
  canonicalStringify,
  type ActionExtension,
  type PoseRaster,
  type V2Bundle,
} from '@pxs-gen/protocol';
import { compileV2Bundle } from '@pxs-gen/pixel';

import { mountViewerApp, startViewer } from '../assets/app.js';

const CLOTH: [string, string, string] = ['#112233', '#445566', '#778899'];
const CHARACTER_ERROR = "That file isn't a pxs-gen/2.0 character. Drop a character JSON, folder or ZIP.";
const EXTENSION_ERROR = "That extension couldn't be loaded. The current character is unchanged.";

interface MutablePart {
  id: string;
  slot: string;
  raster: { default: PoseRaster };
  vfxId?: string;
  noOutline?: boolean;
}

interface MutableBundle {
  schemaVersion: string;
  id: string;
  base: string;
  actionLib: string;
  palette: {
    ramps: Record<string, string[]>;
    slotRamps: Record<string, string>;
    vfxRamps?: Record<string, string>;
    outline: string;
    ink: string;
  };
  parts: Record<string, MutablePart>;
  vfxParts?: Record<string, MutablePart>;
  equipment: Record<string, string>;
  vfx?: Record<string, string>;
  actionExtensions: ActionExtension[];
}

function baseBundle(edit: (bundle: MutableBundle) => void = () => {}): V2Bundle {
  const bundle: MutableBundle = {
    schemaVersion: 'pxs-gen/2.0',
    id: 'hero',
    base: BASE_ID,
    actionLib: ACTION_LIB_VERSION,
    palette: {
      ramps: { cloth: [...CLOTH] },
      slotRamps: {},
      outline: 'classic_ink',
      ink: '#000000',
    },
    parts: {},
    equipment: {},
    actionExtensions: [],
  };
  edit(bundle);
  return bundle as unknown as V2Bundle;
}

function addPart(bundle: MutableBundle, slot: string, id: string, grid: string[] = ['1']): void {
  bundle.parts[slot] = {
    id,
    slot,
    raster: { default: { grid, anchor: [0, 0] } },
  };
  bundle.palette.slotRamps[slot] = 'cloth';
}

function extension(
  id: string,
  overrides: Partial<ActionExtension> = {},
): ActionExtension {
  return {
    schemaVersion: 'pxs-action-ext/2.0',
    id,
    name: `Extension ${id}`,
    loop: false,
    frames: [{ durationMs: 100, layers: {} }],
    ...overrides,
  };
}

function jsonFile(name: string, value: unknown): File {
  return new File([JSON.stringify(value)], name, { type: 'application/json' });
}

function relativeFile(root: string, path: string, value: unknown): File {
  const file = jsonFile(path.split('/').pop()!, value);
  Object.defineProperty(file, 'webkitRelativePath', { value: `${root}/${path}` });
  return file;
}

function storedZip(entries: Array<[string, string]>, name = 'character-bundle.zip'): File {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const [entryName, text] of entries) {
    const raw = Buffer.from(text, 'utf8');
    const nameBytes = Buffer.from(entryName, 'utf8');
    const checksum = crc32(raw) >>> 0;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 8);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(raw.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    locals.push(local, nameBytes, raw);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(raw.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBytes);
    offset += local.length + nameBytes.length + raw.length;
  }
  const centralBytes = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBytes.length, 12);
  eocd.writeUInt32LE(offset, 16);
  const bytes = new Uint8Array(Buffer.concat([...locals, centralBytes, eocd]));
  return new File([bytes], name, { type: 'application/zip' });
}

class RecordingScheduler {
  private next = 1;
  readonly pending = new Map<number, (timestamp: number) => number>();

  requestAnimationFrame(callback: (timestamp: number) => number): number {
    const handle = this.next;
    this.next += 1;
    this.pending.set(handle, callback);
    return handle;
  }

  cancelAnimationFrame(handle: number): void {
    this.pending.delete(handle);
  }

  runNext(timestamp: number): number {
    const first = this.pending.entries().next();
    assert.ok(!first.done, 'expected a scheduled frame');
    const [handle, callback] = first.value;
    this.pending.delete(handle);
    return callback(timestamp);
  }
}

interface ContextOperation {
  kind: 'createImageData' | 'putImageData' | 'clearRect';
  data?: Uint8ClampedArray;
}

class RecordingContext {
  readonly operations: ContextOperation[] = [];

  createImageData(width: number, height: number): { data: Uint8ClampedArray } {
    this.operations.push({ kind: 'createImageData' });
    return { data: new Uint8ClampedArray(width * height * 4) };
  }

  putImageData(imageData: unknown, _x: number, _y: number): void {
    if (!imageData || typeof imageData !== 'object' || !('data' in imageData)) {
      throw new Error('putImageData expects image data');
    }
    const data = imageData.data;
    if (!(data instanceof Uint8ClampedArray)) throw new Error('putImageData expects clamped bytes');
    this.operations.push({ kind: 'putImageData', data: Uint8ClampedArray.from(data) });
  }

  clearRect(): void {
    this.operations.push({ kind: 'clearRect' });
  }

  drawImage(image: { context?: RecordingContext | null }): void {
    const rendered = image?.context?.operations.filter((operation) => operation.kind === 'putImageData').at(-1);
    this.operations.push({
      kind: 'putImageData',
      data: rendered?.data ? Uint8ClampedArray.from(rendered.data) : new Uint8ClampedArray(0),
    });
  }

  reset(): void {
    this.operations.length = 0;
  }
}

interface FakeEvent {
  target: FakeElement;
  currentTarget: FakeElement;
  preventDefault(): void;
  dataTransfer?: unknown;
}

class FakeElement {
  readonly tagName: string;
  children: FakeElement[] = [];
  listeners = new Map<string, Array<(event: FakeEvent) => void>>();
  style: Record<string, string> = {};
  dataset: Record<string, string> = {};
  attributes = new Map<string, string>();
  classList = { add(): void {}, remove(): void {} };
  hidden = false;
  disabled = false;
  checked = false;
  value = '';
  textContent = '';
  className = '';
  width = 0;
  height = 0;
  colSpan = 0;
  id = '';
  type = '';
  title = '';
  files: File[] | null = null;
  context: RecordingContext | null = null;

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  get firstElementChild(): FakeElement | null {
    return this.children[0] ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
    if (name === 'id') this.id = value;
  }

  append(...nodes: FakeElement[]): void {
    this.children.push(...nodes);
  }

  replaceChildren(...nodes: FakeElement[]): void {
    this.children = [...nodes];
  }

  addEventListener(type: string, listener: (event: FakeEvent) => void): void {
    const existing = this.listeners.get(type) ?? [];
    existing.push(listener);
    this.listeners.set(type, existing);
  }

  dispatch(type: string, overrides: Partial<FakeEvent> = {}): void {
    const event: FakeEvent = {
      target: this,
      currentTarget: this,
      preventDefault(): void {},
      ...overrides,
    };
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }

  getContext(): RecordingContext {
    if (!this.context) this.context = new RecordingContext();
    return this.context;
  }
}

function findAll(
  node: FakeElement,
  predicate: (element: FakeElement) => boolean,
  result: FakeElement[] = [],
): FakeElement[] {
  if (predicate(node)) result.push(node);
  for (const child of node.children) {
    if (child instanceof FakeElement) findAll(child, predicate, result);
  }
  return result;
}

function byId(root: FakeElement, id: string): FakeElement {
  const found = findAll(root, (node) => node.id === id)[0];
  assert.ok(found, `#${id} exists`);
  return found;
}

function visibleText(node: FakeElement): string {
  return findAll(node, () => true).map((element) => element.textContent).join('\n');
}

function createViewerDocument(): {
  elements: Map<string, FakeElement>;
  documentStub: {
    defaultView: Record<string, unknown>;
    createElement(tag: string): FakeElement;
    createTextNode(text: string): { textContent: string };
    getElementById(id: string): FakeElement | null;
  };
} {
  const elements = new Map<string, FakeElement>();
  for (const id of [
    'drop-zone',
    'file-input',
    'folder-input',
    'extension-input',
    'status',
    'bundle-id',
    'extension-ids',
    'pending-extensions',
    'viewer-root',
    'showcase-select',
    'toast',
    'pxs-viewer-diagnostics',
  ]) {
    let tag = 'div';
    if (id.endsWith('input')) tag = 'input';
    else if (id === 'showcase-select') tag = 'select';
    else if (id === 'pxs-viewer-diagnostics') tag = 'script';
    elements.set(id, new FakeElement(tag));
  }
  const view: Record<string, unknown> = {};
  const documentStub = {
    defaultView: view,
    createElement(tag: string): FakeElement {
      return new FakeElement(tag);
    },
    createTextNode(text: string): { textContent: string } {
      return { textContent: text };
    },
    getElementById(id: string): FakeElement | null {
      return elements.get(id) ?? null;
    },
  };
  return { elements, documentStub };
}

async function withDocument<T>(
  documentStub: unknown,
  run: () => Promise<T> | T,
): Promise<T> {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: documentStub });
  try {
    return await run();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else Reflect.deleteProperty(globalThis, 'document');
  }
}

async function waitForStatus(status: FakeElement): Promise<void> {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    if (status.textContent === 'Loaded') return;
    await new Promise<void>((resolve) => {
      setImmediate(resolve);
    });
  }
  throw new Error(`status stayed "${status.textContent}"`);
}

interface FileEntryStub {
  isFile: true;
  isDirectory: false;
  name: string;
  file(onSuccess: (file: File) => void, onError?: (error: unknown) => void): void;
}

interface DirectoryEntryStub {
  isFile: false;
  isDirectory: true;
  name: string;
  createReader(): {
    readEntries(onSuccess: (entries: Array<FileEntryStub | DirectoryEntryStub>) => void): void;
  };
}

function fileEntry(name: string, file: File): FileEntryStub {
  return {
    isFile: true,
    isDirectory: false,
    name,
    file(onSuccess): void {
      onSuccess(file);
    },
  };
}

function directoryEntry(
  name: string,
  children: Array<FileEntryStub | DirectoryEntryStub>,
): DirectoryEntryStub {
  return {
    isFile: false,
    isDirectory: true,
    name,
    createReader(): { readEntries(onSuccess: (entries: Array<FileEntryStub | DirectoryEntryStub>) => void): void } {
      let delivered = false;
      return {
        readEntries(onSuccess): void {
          if (delivered) {
            onSuccess([]);
            return;
          }
          delivered = true;
          onSuccess(children);
        },
      };
    },
  };
}

interface ExpiringItemSpec {
  entry?: FileEntryStub | DirectoryEntryStub;
  file?: File;
}

function expiringTransfer(specs: ExpiringItemSpec[]): {
  transfer: { items: unknown[]; files: File[] };
  expire(): void;
} {
  const state = { alive: true };
  const items = specs.map((spec) => ({
    webkitGetAsEntry(): FileEntryStub | DirectoryEntryStub | null {
      return state.alive ? spec.entry ?? null : null;
    },
    getAsFile(): File | null {
      return state.alive ? spec.file ?? null : null;
    },
  }));
  return {
    transfer: { items, files: [] },
    expire(): void {
      state.alive = false;
    },
  };
}

function comparisonLikeBundle(): V2Bundle {
  return baseBundle((bundle) => {
    addPart(bundle, 'head', 'delta-head', ['12']);
    const row = new Array<string>(27).fill('.');
    row[20] = '1';
    row[26] = '1';
    addPart(bundle, 'weapon', 'wide-blade', [row.join('')]);
    bundle.equipment.weapon = 'wide-blade';
    bundle.vfxParts = {
      spark: {
        id: 'spark',
        slot: 'vfx',
        vfxId: 'vfx_slash_arc',
        noOutline: true,
        raster: { default: { grid: ['1'], anchor: [0, 0] } },
      },
    };
    bundle.palette.vfxRamps = { vfx_slash_arc: 'cloth' };
    bundle.vfx = { vfx_slash_arc: 'spark' };
    bundle.actionExtensions = [extension('wave_ext', {
      loop: true,
      frames: [
        { durationMs: 100, layers: { torso: { dx: 0 } } },
        { durationMs: 100, layers: { torso: { dx: 1 } } },
      ],
    })];
  });
}

test('index.html carries favicon, static topbar shell, toast and trailing hidden diagnostics script', async () => {
  const html = await readFile(new URL('../assets/index.html', import.meta.url), 'utf8');
  assert.ok(html.length > 0, 'source scanned');
  assert.doesNotMatch(html, /\btoken\b|\/api\/|sessionStorage|localStorage|Authorization/i);
  assert.doesNotMatch(html, /BehaviorTree|behavior-tree|sandbox\.js|store\.js/i);
  assert.doesNotMatch(html, /workspace/i);
  assert.equal(existsSync(new URL('../assets/sandbox.js', import.meta.url)), false);
  assert.equal(existsSync(new URL('../assets/store.js', import.meta.url)), false);
  assert.match(html, /<link rel="icon" href="data:,">/);
  for (const id of [
    'drop-zone', 'file-input', 'folder-input', 'extension-input', 'status',
    'bundle-id', 'extension-ids', 'pending-extensions', 'showcase-select',
    'viewer-root', 'toast', 'pxs-viewer-diagnostics',
  ]) {
    assert.match(html, new RegExp(`id="${id}"`), `#${id} in shell`);
  }
  assert.match(html, /id="toast"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /<script id="pxs-viewer-diagnostics" type="application\/json">[\s\S]*<\/script>\s*<\/body>/);
  assert.doesNotMatch(html, /id="error"|id="diagnostics"|<details|Run auto-cycle|pose coverage|JSON Pointer/i);
  assert.equal(existsSync(new URL('../assets/qa.js', import.meta.url)), false);
  assert.equal(existsSync(new URL('../assets/qa.d.ts', import.meta.url)), false);
});

test('viewer modules stay browser-only with no node builtins, network, storage or direct pixel writes', async () => {
  for (const file of ['app.js', 'diagnostics.js', 'measure.js']) {
    const source = await readFile(new URL(`../assets/${file}`, import.meta.url), 'utf8');
    assert.ok(source.length > 0, `${file} scanned`);
    assert.doesNotMatch(source, /\bfrom\s+['"]node:|\brequire\(|\bimport\s*\(\s*['"]node:/);
    assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|WebSocket|EventSource|\/api\//);
    assert.doesNotMatch(source, /sessionStorage|localStorage|Authorization/);
  }
  const app = await readFile(new URL('../assets/app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /\b(putImageData|createImageData|getImageData|fillRect)\b/);
});

test('startViewer auto-loads Whitebox showcase, auto-plays idle and publishes diagnostics in both channels', async () => {
  const { elements, documentStub } = createViewerDocument();
  const view = documentStub.defaultView;
  await withDocument(documentStub, () => {
    const app = startViewer();
    const status = elements.get('status')!;
    const deck = app.getDeck();
    assert.ok(deck);
    assert.equal(status.textContent, 'Loaded');
    assert.equal(elements.get('bundle-id')!.textContent, 'humanoid-64');
    assert.equal(elements.get('extension-ids')!.textContent, 'none');
    assert.equal(elements.get('pending-extensions')!.textContent, 'none');
    assert.equal(deck.state.selectedActionId, 'idle');
    assert.equal(deck.state.playing, true);
    assert.equal(deck.state.facing, 'e');
    assert.equal(deck.state.zoom, 4);

    const select = elements.get('showcase-select')!;
    assert.equal(select.children.length, 7);
    assert.deepEqual(
      select.children.map((option) => option.value),
      ['humanoid-64', 'starter-humanoid', 'knight', 'mage', 'rogue', 'engineer', 'archer'],
    );
    assert.deepEqual(
      select.children.map((option) => option.textContent),
      ['Whitebox', 'Starter', 'Knight', 'Mage', 'Rogue', 'Engineer', 'Archer'],
    );
    assert.equal(select.value, 'humanoid-64');

    const report = view.__PXS_VIEWER_DIAGNOSTICS__ as Record<string, unknown>;
    assert.ok(report);
    assert.deepEqual(Object.keys(report).sort(), [
      'actionCount', 'actionLib', 'brokenActions', 'bundleId', 'contentHash',
      'errorCount', 'extensions', 'frameCount', 'loadMs', 'overflowCount',
      'perAction', 'poseMissingCount', 'schema', 'source', 'warningCount',
    ].sort());
    assert.equal(report.schema, 'pxs-gen/viewer-diagnostics/1');
    assert.equal(report.bundleId, 'humanoid-64');
    assert.equal(report.source, 'showcase');
    assert.equal(report.actionCount, 28);
    assert.equal(report.errorCount, 0);
    assert.equal(report.warningCount, 0);
    assert.equal(report.poseMissingCount, 0);
    assert.equal(report.overflowCount, 0);
    assert.equal(typeof report.loadMs, 'number');
    assert.equal(Object.isFrozen(report), true);
    assert.equal(
      elements.get('pxs-viewer-diagnostics')!.textContent,
      canonicalStringify(report),
    );
    const text = visibleText(elements.get('viewer-root')!);
    assert.doesNotMatch(text, /V2_[A-Z_]+|POSE_MISSING|JSON Pointer|stack trace/i);
    deck.pause();
  });
});

test('showcase switcher loads entries with source showcase and keeps diagnostics in sync', async () => {
  const { elements, documentStub } = createViewerDocument();
  const view = documentStub.defaultView;
  await withDocument(documentStub, () => {
    const app = startViewer();
    const deck = app.getDeck();
    assert.ok(deck);
    const initialHash = deck.character.contentHash;
    const select = elements.get('showcase-select')!;
    for (const [index, id] of ['starter-humanoid', 'knight', 'mage', 'rogue', 'engineer', 'archer'].entries()) {
      select.value = id;
      select.dispatch('change');
      assert.equal(elements.get('status')!.textContent, 'Loaded');
      assert.equal(elements.get('bundle-id')!.textContent, id);
      const report = view.__PXS_VIEWER_DIAGNOSTICS__ as Record<string, unknown>;
      assert.equal(report.bundleId, id);
      assert.equal(report.source, 'showcase');
      if (index === 0) assert.notEqual(app.getDeck()!.character.contentHash, initialHash);
      assert.equal(
        elements.get('pxs-viewer-diagnostics')!.textContent,
        canonicalStringify(report),
      );
      app.getDeck()!.pause();
    }
  });
});

test('slot and Whitebox rebuilds preserve zoom, speed and stage geometry', async () => {
  const { documentStub } = createViewerDocument();
  await withDocument(documentStub, () => {
    const root = new FakeElement('div');
    const app = mountViewerApp(root, comparisonLikeBundle());
    const canvas = findAll(root, (node) => node.tagName === 'CANVAS')[0]!;
    const zoom = byId(root, 'zoom-select');
    const speed = byId(root, 'deck-speed');
    const compare = byId(root, 'compare-select');
    const groundBox = byId(root, 'guide-ground');
    const groundLayer = findAll(root, (node) => node.className.includes('guide-ground-line'))[0]!;
    zoom.value = '8';
    zoom.dispatch('change');
    speed.value = '2';
    speed.dispatch('change');
    compare.value = 'side-by-side';
    compare.dispatch('change');
    groundBox.checked = true;
    groundBox.dispatch('change');
    assert.equal(canvas.width, 1024);
    assert.equal(canvas.height, 512);
    assert.equal(groundLayer.style.top, `${GROUND_Y * 8}px`);

    const head = byId(root, 'slot-head');
    head.checked = false;
    head.dispatch('change');
    const afterSlot = app.getDeck();
    assert.notEqual(afterSlot, null);
    assert.equal(afterSlot!.state.zoom, 8);
    assert.equal(afterSlot!.state.speed, 2);
    assert.equal(zoom.value, '8');
    assert.equal(speed.value, '2');
    assert.equal(canvas.width, 1024);
    assert.equal(canvas.height, 512);
    assert.equal(groundLayer.style.top, `${GROUND_Y * 8}px`);

    const whitebox = byId(root, 'whitebox-toggle');
    whitebox.checked = true;
    whitebox.dispatch('change');
    const afterWhitebox = app.getDeck();
    assert.notEqual(afterWhitebox, afterSlot);
    assert.equal(afterWhitebox!.state.zoom, 8);
    assert.equal(afterWhitebox!.state.speed, 2);
    assert.equal(
      afterWhitebox!.character.contentHash,
      compileV2Bundle(app.getSlotState().derived, { hideEquipment: true }).character.contentHash,
    );
    assert.equal(zoom.value, '8');
    assert.equal(speed.value, '2');
    assert.equal(canvas.width, 1024);
    assert.equal(canvas.height, 512);
    assert.equal(groundLayer.style.top, `${GROUND_Y * 8}px`);
    assert.equal(groundLayer.hidden, false);
    whitebox.checked = false;
    whitebox.dispatch('change');
  });
});

test('mountViewerApp renders studio controls for grouped deck, zoom, facing, compare and guides', async () => {
  const { documentStub } = createViewerDocument();
  await withDocument(documentStub, () => {
    const bundle = comparisonLikeBundle();
    const root = new FakeElement('div');
    const app = mountViewerApp(root, bundle);
    const deck = app.getDeck();
    assert.equal(deck.enabled, true);
    const canvas = findAll(root, (node) => node.tagName === 'CANVAS')[0]!;
    const headings = findAll(root, (node) => node.tagName === 'H3').map((node) => node.textContent);
    for (const label of ['Locomotion', 'Combat', 'Reactions', 'Extensions']) {
      assert.equal(headings.includes(label), true, `${label} heading exists`);
    }
    const actionButtons = findAll(root, (node) => typeof node.dataset.actionId === 'string');
    assert.equal(actionButtons.length, PRESET_ACTION_IDS.length + 1);
    const idleButton = byIdText(root, 'button', 'idle');
    assert.equal(idleButton.attributes.get('aria-pressed'), 'true');
    const waveButton = findAll(root, (node) => node.dataset.actionId === 'wave_ext')[0]!;
    waveButton.dispatch('click');
    assert.equal(deck.state.selectedActionId, 'wave_ext');
    assert.equal(waveButton.attributes.get('aria-pressed'), 'true');
    assert.equal(idleButton.attributes.get('aria-pressed'), 'false');

    const play = byId(root, 'deck-play');
    assert.equal(play.textContent, 'Play');
    play.dispatch('click');
    assert.equal(deck.state.playing, true);
    assert.equal(play.textContent, 'Pause');
    play.dispatch('click');
    assert.equal(deck.state.playing, false);
    deck.pause();
    assert.ok(byId(root, 'deck-step'));
    assert.ok(byId(root, 'deck-restart'));
    const speed = byId(root, 'deck-speed');
    assert.deepEqual(speed.children.map((option) => option.value), ['0.25', '0.5', '1', '2']);
    speed.value = '2';
    speed.dispatch('change');
    assert.equal(deck.state.speed, 2);

    const zoom = byId(root, 'zoom-select');
    assert.deepEqual(zoom.children.map((option) => option.value), ['4', '6', '8']);
    assert.deepEqual(zoom.children.map((option) => option.textContent), ['4x', '6x', '8x']);
    assert.equal(canvas.style.width, '256px');
    assert.equal(canvas.width, 256);
    assert.equal(canvas.height, 256);
    zoom.value = '8';
    zoom.dispatch('change');
    assert.equal(deck.state.zoom, 8);
    assert.equal(canvas.style.width, '512px');
    assert.equal(canvas.style.height, '512px');
    assert.equal(canvas.width, 512);
    assert.equal(canvas.height, 512);

    const facing = byId(root, 'facing-select');
    assert.deepEqual(facing.children.map((option) => option.value), ['e', 'w']);
    assert.deepEqual(facing.children.map((option) => option.textContent), ['Right', 'Left']);
    facing.value = 'w';
    facing.dispatch('change');
    assert.equal(deck.state.facing, 'w');
    const expectedLeft = compileV2Bundle(bundle, { facing: 'w' }).character.frames.wave_ext!.frames[0]!;
    assert.deepEqual(deck.character.frames.wave_ext!.frames[0]!.rgba, expectedLeft.rgba);
    assert.equal(
      app.getWhitebox().contentHash,
      compileV2Bundle(bundle, { hideEquipment: true, facing: 'w' }).character.contentHash,
    );
    facing.value = 'e';
    facing.dispatch('change');
    assert.equal(deck.state.facing, 'e');

    const compare = byId(root, 'compare-select');
    assert.deepEqual(compare.children.map((option) => option.value), ['off', 'onion-skin', 'side-by-side']);
    compare.value = 'side-by-side';
    compare.dispatch('change');
    assert.equal(canvas.width, 1024);
    assert.equal(canvas.height, 512);
    assert.equal(canvas.style.width, '1024px');
    compare.value = 'onion-skin';
    compare.dispatch('change');
    assert.equal(canvas.width, 512);
    assert.equal(canvas.height, 512);
    compare.value = 'off';
    compare.dispatch('change');
    assert.equal(canvas.width, 512);
    assert.equal(canvas.height, 512);

    const gridBox = byId(root, 'guide-grid');
    const groundBox = byId(root, 'guide-ground');
    const bodyBox = byId(root, 'guide-body');
    const gridLayer = findAll(root, (node) => node.className.includes('guide-grid-lines'))[0]!;
    const groundLayer = findAll(root, (node) => node.className.includes('guide-ground-line'))[0]!;
    const bodyLayer = findAll(root, (node) => node.className.includes('guide-body-box'))[0]!;
    assert.equal(gridLayer.hidden, true);
    assert.equal(groundLayer.hidden, true);
    assert.equal(bodyLayer.hidden, true);
    groundBox.checked = true;
    groundBox.dispatch('change');
    assert.equal(groundLayer.hidden, false);
    assert.equal(groundLayer.style.top, `${GROUND_Y * 8}px`);
    gridBox.checked = true;
    gridBox.dispatch('change');
    assert.equal(gridLayer.hidden, false);
    assert.equal(gridLayer.children.length, 128);
    assert.equal(gridLayer.children.filter((line) => line.className.includes('strong')).length, 16);
    bodyBox.checked = true;
    bodyBox.dispatch('change');
    assert.equal(bodyLayer.hidden, false);
    assert.equal(bodyLayer.style.left, `${16 * 8}px`);
    assert.equal(bodyLayer.style.top, `${18 * 8}px`);
    assert.equal(bodyLayer.style.width, `${32 * 8}px`);

    const text = visibleText(root);
    assert.doesNotMatch(text, /V2_[A-Z_]+|POSE_MISSING|JSON Pointer|stack trace/i);
  });
});

test('slot list disables absent slots, toggles present slots and Whitebox hideEquipment', async () => {
  const { documentStub } = createViewerDocument();
  const view = documentStub.defaultView;
  await withDocument(documentStub, () => {
    const bundle = comparisonLikeBundle();
    const root = new FakeElement('div');
    const app = mountViewerApp(root, bundle);
    const slotList = byId(root, 'slot-list');
    const slotInputs = new Map(
      findAll(slotList, (node) => node.tagName === 'INPUT' && typeof node.dataset.slot === 'string')
        .map((input) => [input.dataset.slot, input]),
    );
    assert.equal(slotInputs.size, 14);
    for (const present of ['head', 'weapon', 'vfx']) {
      assert.equal(slotInputs.get(present)!.disabled, false, `${present} enabled`);
      assert.equal(slotInputs.get(present)!.checked, true, `${present} checked`);
    }
    for (const absent of ['torso', 'bust', 'arms', 'legs', 'helmet', 'chest', 'arms_gear', 'legs_gear', 'hair', 'cape', 'offhand']) {
      const input = slotInputs.get(absent)!;
      assert.equal(input.disabled, true, `${absent} disabled`);
      assert.equal(input.checked, false, `${absent} unchecked`);
      assert.equal(input.title, 'Not present on this character');
    }

    const beforeHash = app.getDiagnostics()!.contentHash;
    const head = slotInputs.get('head')!;
    head.checked = false;
    head.dispatch('change');
    assert.equal(app.getSlotState().disabled.has('head'), true);
    assert.notEqual(app.getDiagnostics()!.contentHash, beforeHash);
    assert.equal(
      view.__PXS_VIEWER_DIAGNOSTICS__,
      app.getDiagnostics(),
    );

    const whitebox = byId(root, 'whitebox-toggle');
    whitebox.checked = true;
    whitebox.dispatch('change');
    assert.equal(
      app.getDeck().character.contentHash,
      compileV2Bundle(app.getSlotState().derived, { hideEquipment: true }).character.contentHash,
    );
    assert.equal(app.getDiagnostics()!.bundleId, 'hero');
    whitebox.checked = false;
    whitebox.dispatch('change');
  });
});

function byIdText(root: FakeElement, tag: string, text: string): FakeElement {
  const found = findAll(root, (node) => node.tagName === tag.toUpperCase() && node.textContent === text)[0];
  assert.ok(found, `${tag} with text ${text} exists`);
  return found;
}

test('Play without Step redraws scheduled frames and labels; restart and selection during playback redraw', async () => {
  const scheduler = new RecordingScheduler();
  const bundle = baseBundle((value) => {
    addPart(value, 'head', 'head');
    value.actionExtensions = [
      extension('probe_ext', {
        loop: true,
        frames: [
          { durationMs: 100, layers: { torso: { dx: 0 } } },
          { durationMs: 100, layers: { torso: { dx: 1 } } },
          { durationMs: 100, layers: { torso: { dx: 0 } } },
        ],
      }),
      extension('wave_ext', {
        loop: true,
        frames: [
          { durationMs: 100, layers: { torso: { dx: 0 } } },
          { durationMs: 100, layers: { torso: { dx: 2 } } },
        ],
      }),
    ];
  });
  await withDocument(createViewerDocument().documentStub, () => {
    const root = new FakeElement('div');
    const app = mountViewerApp(root, bundle, { scheduler });
    const deck = app.getDeck();
    const canvas = findAll(root, (node) => node.tagName === 'CANVAS')[0]!;
    const context = canvas.context!;
    const status = findAll(root, (node) => node.className === 'deck-status')[0]!;
    const playButton = byId(root, 'deck-play');
    const restartButton = byId(root, 'deck-restart');
    const actionButton = (actionId: string): FakeElement => {
      const button = findAll(root, (node) => node.dataset.actionId === actionId)[0];
      assert.ok(button, `action button ${actionId} exists`);
      return button;
    };

    actionButton('probe_ext').dispatch('click');
    assert.equal(deck.state.selectedActionId, 'probe_ext');
    assert.equal(status.textContent, 'probe_ext · frame 1/3 · 1x');

    context.reset();
    playButton.dispatch('click');
    assert.equal(deck.state.playing, true);
    scheduler.runNext(0);
    assert.equal(deck.state.frameIndex, 0);
    scheduler.runNext(100);
    assert.equal(deck.state.frameIndex, 1);
    assert.match(status.textContent, /probe_ext · frame 2\/3/);
    assert.ok(context.operations.length >= 4, 'scheduled tick drew canvas and overlays');
    const renderedSecond = context.operations.filter((operation) => operation.kind === 'putImageData').at(-1);
    assert.ok(renderedSecond?.data);
    const frames = deck.character.frames.probe_ext!.frames;
    assert.deepEqual(renderedSecond.data, frames[1]!.rgba);
    assert.notDeepEqual(frames[0]!.rgba, frames[1]!.rgba);

    context.reset();
    restartButton.dispatch('click');
    assert.equal(deck.state.selectedActionId, 'probe_ext');
    assert.equal(deck.state.frameIndex, 0);
    assert.equal(deck.state.playing, true);
    assert.match(status.textContent, /probe_ext · frame 1\/3/);
    assert.ok(context.operations.some((operation) => operation.kind === 'putImageData'));
    scheduler.runNext(500);
    scheduler.runNext(600);
    assert.equal(deck.state.frameIndex, 1);
    assert.match(status.textContent, /probe_ext · frame 2\/3/);

    context.reset();
    actionButton('wave_ext').dispatch('click');
    assert.equal(deck.state.selectedActionId, 'wave_ext');
    assert.equal(deck.state.playing, true);
    assert.match(status.textContent, /wave_ext · frame 1\/2/);
    assert.ok(context.operations.some((operation) => operation.kind === 'putImageData'));
    scheduler.runNext(0);
    scheduler.runNext(100);
    assert.equal(deck.state.frameIndex, 1);
    assert.match(status.textContent, /wave_ext · frame 2\/2/);
    const renderedWave = context.operations.filter((operation) => operation.kind === 'putImageData').at(-1);
    assert.ok(renderedWave?.data);
    assert.deepEqual(renderedWave.data, deck.character.frames.wave_ext!.frames[1]!.rgba);
    deck.pause();
  });
});

test('native drop captures every item before awaits: character plus extension loads atomically', async () => {
  const { elements, documentStub } = createViewerDocument();
  await withDocument(documentStub, async () => {
    const app = startViewer();
    const status = elements.get('status')!;
    const dropZone = elements.get('drop-zone')!;
    const charFile = jsonFile('hero.json', baseBundle());
    const extFile = jsonFile('b-extra.json', extension('extra_ext'));
    const { transfer, expire } = expiringTransfer([
      { entry: fileEntry('hero.json', charFile) },
      { entry: fileEntry('b-extra.json', extFile) },
    ]);

    queueMicrotask(expire);
    dropZone.dispatch('drop', { dataTransfer: transfer });
    await waitForStatus(status);

    assert.equal(status.textContent, 'Loaded');
    assert.equal(elements.get('bundle-id')!.textContent, 'hero');
    assert.equal(elements.get('extension-ids')!.textContent, 'extra_ext');
    assert.equal(elements.get('pending-extensions')!.textContent, 'none');
    assert.equal(elements.get('toast')!.textContent, '');
    const deck = app.getDeck();
    assert.ok(deck);
    assert.equal(deck.actionIds.includes('extra_ext'), true);
    deck.pause();
  });
});

test('invalid drop shows plain-language toast and preserves the previous character', async () => {
  const { elements, documentStub } = createViewerDocument();
  await withDocument(documentStub, async () => {
    const app = startViewer();
    const status = elements.get('status')!;
    const fileInput = elements.get('file-input')!;
    const previousDeck = app.getDeck();
    assert.ok(previousDeck);
    previousDeck.pause();
    const previousBundle = elements.get('bundle-id')!.textContent;

    fileInput.files = [new File(['{"id":'], 'broken.json', { type: 'application/json' })];
    fileInput.dispatch('change');
    await waitForStatus(status);

    assert.equal(status.textContent, 'Loaded');
    assert.equal(elements.get('bundle-id')!.textContent, previousBundle);
    assert.equal(app.getDeck(), previousDeck);
    assert.equal(elements.get('toast')!.hidden, false);
    assert.equal(elements.get('toast')!.textContent, CHARACTER_ERROR);
    const text = visibleText(elements.get('viewer-root')!);
    assert.doesNotMatch(text, /V2_[A-Z_]+|POSE_MISSING|JSON Pointer|stack trace/i);
  });
});

test('native folder plus ZIP drop is rejected atomically after item access expires and preserves prior state', async () => {
  const { elements, documentStub } = createViewerDocument();
  await withDocument(documentStub, async () => {
    const app = startViewer();
    const status = elements.get('status')!;
    const fileInput = elements.get('file-input')!;
    const dropZone = elements.get('drop-zone')!;

    fileInput.files = [jsonFile('first.json', baseBundle((value) => {
      value.actionExtensions = [extension('keep_ext')];
    }))];
    fileInput.dispatch('change');
    await waitForStatus(status);
    assert.equal(status.textContent, 'Loaded');
    const previousDeck = app.getDeck();
    assert.ok(previousDeck);
    previousDeck.pause();
    assert.equal(previousDeck.actionIds.length, 29);
    const previousBundle = elements.get('bundle-id')!.textContent;
    const previousExtensions = elements.get('extension-ids')!.textContent;

    const folder = directoryEntry('drop', [
      fileEntry('character.json', jsonFile('character.json', baseBundle((value) => {
        value.id = 'other';
      }))),
    ]);
    const zip = new File([new Uint8Array([0x50, 0x4b, 0x05, 0x06])], 'other.zip', {
      type: 'application/zip',
    });
    const { transfer, expire } = expiringTransfer([
      { entry: folder },
      { entry: fileEntry('other.zip', zip), file: zip },
    ]);

    status.textContent = '';
    queueMicrotask(expire);
    dropZone.dispatch('drop', { dataTransfer: transfer });
    await waitForStatus(status);

    assert.equal(status.textContent, 'Loaded');
    assert.equal(elements.get('bundle-id')!.textContent, previousBundle);
    assert.equal(elements.get('extension-ids')!.textContent, previousExtensions);
    assert.equal(elements.get('pending-extensions')!.textContent, 'none');
    assert.equal(elements.get('toast')!.textContent, CHARACTER_ERROR);
    const preservedDeck = app.getDeck();
    assert.equal(preservedDeck, previousDeck);
    assert.ok(preservedDeck);
    assert.equal(preservedDeck.actionIds.length, 29);
    assert.equal(findAll(elements.get('viewer-root')!, (node) =>
      node.dataset.actionId === 'keep_ext').length, 1);
    const text = visibleText(elements.get('viewer-root')!);
    assert.doesNotMatch(text, /V2_[A-Z_]+|POSE_MISSING|JSON Pointer|stack trace/i);
  });
});

test('extensions selected on the showcase are applied once to the first user character and survive rejection', async () => {
  const { elements, documentStub } = createViewerDocument();
  const view = documentStub.defaultView;
  await withDocument(documentStub, async () => {
    const app = startViewer();
    const status = elements.get('status')!;
    const extensionInput = elements.get('extension-input')!;
    const fileInput = elements.get('file-input')!;
    app.getDeck()!.pause();

    extensionInput.files = [jsonFile('pre-wave.json', extension('pre_ext'))];
    extensionInput.dispatch('change');
    await waitForStatus(status);
    assert.equal(status.textContent, 'Loaded');
    assert.equal(elements.get('bundle-id')!.textContent, 'humanoid-64');
    assert.equal(elements.get('extension-ids')!.textContent, 'pre_ext');
    assert.equal(elements.get('pending-extensions')!.textContent, 'none');

    status.textContent = '';
    extensionInput.files = [jsonFile('bad-pre.json', { schemaVersion: 'pxs-gen/2.0', id: 'bad' })];
    extensionInput.dispatch('change');
    await waitForStatus(status);
    assert.equal(status.textContent, 'Loaded');
    assert.equal(elements.get('toast')!.textContent, EXTENSION_ERROR);
    assert.equal(elements.get('extension-ids')!.textContent, 'pre_ext');

    status.textContent = '';
    fileInput.files = [new File(['{"id":'], 'broken.json', { type: 'application/json' })];
    fileInput.dispatch('change');
    await waitForStatus(status);
    assert.equal(status.textContent, 'Loaded');
    assert.equal(elements.get('bundle-id')!.textContent, 'humanoid-64');
    assert.equal(elements.get('toast')!.textContent, CHARACTER_ERROR);

    status.textContent = '';
    fileInput.files = [jsonFile('hero.json', baseBundle())];
    fileInput.dispatch('change');
    await waitForStatus(status);
    assert.equal(status.textContent, 'Loaded');
    assert.equal(elements.get('bundle-id')!.textContent, 'hero');
    assert.equal(elements.get('extension-ids')!.textContent, 'pre_ext');
    assert.equal(elements.get('pending-extensions')!.textContent, 'none');
    const deck = app.getDeck()!;
    assert.equal(deck.actionIds.length, PRESET_ACTION_IDS.length + 1);
    assert.equal(deck.state.extensionIds.includes('pre_ext'), true);
    const report = view.__PXS_VIEWER_DIAGNOSTICS__ as Record<string, unknown>;
    assert.equal(report.bundleId, 'hero');
    assert.equal(report.source, 'file');
    assert.deepEqual(report.extensions, ['pre_ext']);
    assert.equal(report.actionCount, 29);
    assert.equal(
      elements.get('pxs-viewer-diagnostics')!.textContent,
      canonicalStringify(report),
    );

    status.textContent = '';
    fileInput.files = [jsonFile('hero2.json', baseBundle((value) => {
      value.id = 'hero2';
    }))];
    fileInput.dispatch('change');
    await waitForStatus(status);
    assert.equal(status.textContent, 'Loaded');
    assert.equal(elements.get('bundle-id')!.textContent, 'hero2');
    assert.equal(elements.get('extension-ids')!.textContent, 'none');
    assert.equal(app.getDeck()!.actionIds.length, PRESET_ACTION_IDS.length);
    const secondReport = view.__PXS_VIEWER_DIAGNOSTICS__ as Record<string, unknown>;
    assert.deepEqual(secondReport.extensions, []);
  });
});

test('character ZIP via picker or drop publishes source zip while folder input stays folder', async () => {
  const { elements, documentStub } = createViewerDocument();
  const view = documentStub.defaultView;
  await withDocument(documentStub, async () => {
    const app = startViewer();
    const status = elements.get('status')!;
    const fileInput = elements.get('file-input')!;
    const folderInput = elements.get('folder-input')!;
    const dropZone = elements.get('drop-zone')!;
    app.getDeck()!.pause();

    const zip = storedZip([['character.json', JSON.stringify(baseBundle())]]);
    fileInput.files = [zip];
    fileInput.dispatch('change');
    await waitForStatus(status);
    assert.equal(status.textContent, 'Loaded');
    assert.equal(elements.get('bundle-id')!.textContent, 'hero');
    const pickerReport = view.__PXS_VIEWER_DIAGNOSTICS__ as Record<string, unknown>;
    assert.equal(pickerReport.source, 'zip');
    const pickerScript = JSON.parse(
      elements.get('pxs-viewer-diagnostics')!.textContent,
    ) as Record<string, unknown>;
    assert.equal(pickerScript.source, 'zip');
    assert.equal(pickerScript.source, pickerReport.source);

    status.textContent = '';
    const { transfer } = expiringTransfer([{ file: zip }]);
    dropZone.dispatch('drop', { dataTransfer: transfer });
    await waitForStatus(status);
    assert.equal(status.textContent, 'Loaded');
    assert.equal(elements.get('bundle-id')!.textContent, 'hero');
    const dropReport = view.__PXS_VIEWER_DIAGNOSTICS__ as Record<string, unknown>;
    assert.equal(dropReport.source, 'zip');
    const dropScript = JSON.parse(
      elements.get('pxs-viewer-diagnostics')!.textContent,
    ) as Record<string, unknown>;
    assert.equal(dropScript.source, 'zip');
    assert.equal(dropScript.source, dropReport.source);

    status.textContent = '';
    folderInput.files = [relativeFile('drop', 'character.json', baseBundle())];
    folderInput.dispatch('change');
    await waitForStatus(status);
    assert.equal(status.textContent, 'Loaded');
    assert.equal(elements.get('bundle-id')!.textContent, 'hero');
    const folderReport = view.__PXS_VIEWER_DIAGNOSTICS__ as Record<string, unknown>;
    assert.equal(folderReport.source, 'folder');
    const folderScript = JSON.parse(
      elements.get('pxs-viewer-diagnostics')!.textContent,
    ) as Record<string, unknown>;
    assert.equal(folderScript.source, 'folder');
    app.getDeck()!.pause();
  });
});

test('eight extensions attach to the loaded showcase; a ninth rejects with toast and preserves state', async () => {
  const { elements, documentStub } = createViewerDocument();
  const view = documentStub.defaultView;
  await withDocument(documentStub, async () => {
    const app = startViewer();
    const status = elements.get('status')!;
    const extensionInput = elements.get('extension-input')!;
    assert.equal(elements.get('bundle-id')!.textContent, 'humanoid-64');
    app.getDeck()!.pause();

    extensionInput.files = Array.from({ length: 8 }, (_, index) =>
      jsonFile(`ext-${index}.json`, extension(`ext_${index}`)));
    extensionInput.dispatch('change');
    await waitForStatus(status);
    assert.equal(status.textContent, 'Loaded');
    assert.equal(elements.get('bundle-id')!.textContent, 'humanoid-64');
    assert.equal(elements.get('pending-extensions')!.textContent, 'none');
    assert.equal(elements.get('extension-ids')!.textContent,
      Array.from({ length: 8 }, (_, index) => `ext_${index}`).join(', '));

    const deck = app.getDeck();
    assert.ok(deck);
    assert.equal(deck.actionIds.length, 28 + 8);
    assert.equal(deck.state.extensionIds.length, 8);
    assert.equal(deck.actionIds.length, PRESET_ACTION_IDS.length + 8);
    assert.equal(findAll(elements.get('viewer-root')!, (node) =>
      node.className === 'deck-action').length, 36);
    const report = view.__PXS_VIEWER_DIAGNOSTICS__ as Record<string, unknown>;
    assert.equal(report.actionCount, 36);
    assert.equal((report.extensions as string[]).length, 8);
    assert.equal(report.source, 'showcase');

    status.textContent = '';
    extensionInput.files = [jsonFile('ext-9.json', extension('ext_9'))];
    extensionInput.dispatch('change');
    await waitForStatus(status);
    assert.equal(status.textContent, 'Loaded');
    assert.equal(elements.get('toast')!.textContent, EXTENSION_ERROR);
    assert.equal(elements.get('bundle-id')!.textContent, 'humanoid-64');
    assert.equal(elements.get('extension-ids')!.textContent,
      Array.from({ length: 8 }, (_, index) => `ext_${index}`).join(', '));
    assert.equal(elements.get('pending-extensions')!.textContent, 'none');
    assert.equal(app.getDeck(), deck);
    const preservedDeck = app.getDeck();
    assert.ok(preservedDeck);
    assert.equal(preservedDeck.actionIds.length, 36);
    assert.equal(preservedDeck.state.extensionIds.includes('ext_9'), false);
    assert.equal(findAll(elements.get('viewer-root')!, (node) =>
      node.className === 'deck-action').length, 36);
    assert.equal(findAll(elements.get('viewer-root')!, (node) =>
      node.textContent.includes('V2_LIMIT_EXCEEDED')).length, 0);
  });
});
