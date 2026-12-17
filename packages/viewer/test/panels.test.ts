import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  ACTION_LIB_VERSION,
  BASE_ID,
  PRESET_ACTION_IDS,
  type ActionExtension,
  type V2Bundle,
} from '@pxs-gen/protocol';

import { mountViewerApp, startViewer } from '../assets/app.js';

const CLOTH = ['#112233', '#445566', '#778899'];

interface MutablePart {
  id: string;
  slot: string;
  raster: { default: { grid: string[]; anchor: [number, number] } };
}

interface MutableBundle {
  schemaVersion: string;
  id: string;
  base: string;
  actionLib: string;
  palette: {
    ramps: Record<string, string[]>;
    slotRamps: Record<string, string>;
    outline: string;
    ink: string;
  };
  parts: Record<string, MutablePart>;
  equipment: Record<string, string>;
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

function addHeadPart(bundle: MutableBundle): void {
  bundle.parts.head = {
    id: 'head',
    slot: 'head',
    raster: { default: { grid: ['1'], anchor: [0, 0] } },
  };
  bundle.palette.slotRamps.head = 'cloth';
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
    frames: [{ pose: 'default', durationMs: 100 }],
    ...overrides,
  };
}

function jsonFile(name: string, value: unknown): File {
  return new File([JSON.stringify(value)], name, { type: 'application/json' });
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

function createViewerDocument(): {
  elements: Map<string, FakeElement>;
  documentStub: {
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
    'error',
    'diagnostics',
    'viewer-root',
  ]) {
    elements.set(id, new FakeElement(id.endsWith('input') ? 'input' : 'div'));
  }
  const documentStub = {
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
    if (status.textContent === 'Loaded' || status.textContent === 'Rejected') return;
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

test('index.html mounts app.js with complete static UI and no legacy token/BT entrypoint', async () => {
  const html = await readFile(new URL('../assets/index.html', import.meta.url), 'utf8');
  assert.match(html, /<title>pxs-gen Character viewer<\/title>/);
  assert.match(html, /import\s*\{\s*startViewer\s*\}\s*from\s*['"]\.\/assets\/app\.js['"]/);
  assert.match(html, /startViewer\(\)/);
  assert.match(html, /<div id="viewer-root"/);
  assert.match(html, /id="drop-zone"/);
  assert.match(html, /id="file-input"[^>]*type="file"/);
  assert.match(html, /id="folder-input"[^>]*webkitdirectory/);
  assert.match(html, /id="extension-input"[^>]*type="file"/);
  assert.match(html, /id="bundle-id"/);
  assert.match(html, /id="diagnostics"/);
  for (const subpath of ['protocol', 'pixel', 'runtime', 'render-canvas2d']) {
    assert.ok(
      html.includes(`"pxs-gen/${subpath}": "./vendor/${subpath}/src/index.js"`),
      `missing pxs-gen/${subpath} import map entry`,
    );
    assert.ok(
      html.includes(`"@pxs-gen/${subpath}": "./vendor/${subpath}/src/index.js"`),
      `missing @pxs-gen/${subpath} import map entry`,
    );
  }
  assert.doesNotMatch(html, /\btoken\b|\/api\/|sessionStorage|localStorage|Authorization/i);
  assert.doesNotMatch(html, /BehaviorTree|behavior-tree|sandbox\.js|store\.js/i);
  assert.doesNotMatch(html, /workspace/i);
  assert.equal(existsSync(new URL('../assets/sandbox.js', import.meta.url)), false);
  assert.equal(existsSync(new URL('../assets/store.js', import.meta.url)), false);
});

test('app.js stays browser-only with no node builtins, network, storage or direct pixel writes', async () => {
  const app = await readFile(new URL('../assets/app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /\bfrom\s+['"]node:|\brequire\(|\bimport\s*\(\s*['"]node:/);
  assert.doesNotMatch(app, /\bfetch\(|XMLHttpRequest|WebSocket|EventSource|\/api\//);
  assert.doesNotMatch(app, /sessionStorage|localStorage|Authorization/);
  assert.doesNotMatch(app, /\b(putImageData|createImageData|getImageData|fillRect)\b/);
});

test('measure.js stays browser-only with no legacy API or network calls', async () => {
  const source = await readFile(new URL('../assets/measure.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /\bfrom\s+['"]node:|\brequire\(|\bimport\s*\(\s*['"]node:/);
  assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|WebSocket|EventSource|\/api\//);
  assert.doesNotMatch(source, /sessionStorage|localStorage|Authorization/);
});

test('Play without Step redraws scheduled frames and labels; restart and selection during playback redraw', async () => {
  const scheduler = new RecordingScheduler();
  const bundle = baseBundle((value) => {
    addHeadPart(value);
    value.actionExtensions = [
      extension('probe_ext', {
        loop: true,
        frames: [
          { pose: 'default', durationMs: 100, dx: 0 },
          { pose: 'default', durationMs: 100, dx: 1 },
          { pose: 'default', durationMs: 100, dx: 0 },
        ],
      }),
      extension('wave_ext', {
        loop: true,
        frames: [
          { pose: 'default', durationMs: 100, dx: 0 },
          { pose: 'default', durationMs: 100, dx: 2 },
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
    const playButton = findAll(root, (node) =>
      node.tagName === 'BUTTON' && node.textContent === 'Play')[0]!;
    const restartButton = findAll(root, (node) =>
      node.tagName === 'BUTTON' && node.textContent === 'Restart')[0]!;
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
    assert.equal(elements.get('error')!.hidden, true);
    assert.equal(elements.get('bundle-id')!.textContent, 'hero');
    assert.equal(elements.get('extension-ids')!.textContent, 'extra_ext');
    assert.equal(elements.get('pending-extensions')!.textContent, 'none');
    const deck = app.getDeck();
    assert.ok(deck);
    assert.equal(deck.actionIds.includes('extra_ext'), true);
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

    assert.equal(status.textContent, 'Rejected');
    assert.equal(elements.get('error')!.hidden, false);
    assert.match(elements.get('error')!.textContent, /V2_FIELD_FORBIDDEN/);
    assert.equal(elements.get('bundle-id')!.textContent, previousBundle);
    assert.equal(elements.get('extension-ids')!.textContent, previousExtensions);
    assert.equal(elements.get('pending-extensions')!.textContent, 'none');
    const preservedDeck = app.getDeck();
    assert.equal(preservedDeck, previousDeck);
    assert.ok(preservedDeck);
    assert.equal(preservedDeck.actionIds.length, 29);
    assert.equal(findAll(elements.get('viewer-root')!, (node) =>
      node.dataset.actionId === 'keep_ext').length, 1);
  });
});

test('eight pending extensions plus character JSON load 36 actions; a ninth extension rejects and preserves state', async () => {
  const { elements, documentStub } = createViewerDocument();
  await withDocument(documentStub, async () => {
    const app = startViewer();
    const status = elements.get('status')!;
    const extensionInput = elements.get('extension-input')!;
    const fileInput = elements.get('file-input')!;

    extensionInput.files = Array.from({ length: 8 }, (_, index) =>
      jsonFile(`ext-${index}.json`, extension(`ext_${index}`)));
    extensionInput.dispatch('change');
    await waitForStatus(status);
    assert.equal(status.textContent, 'Loaded');
    assert.equal(elements.get('bundle-id')!.textContent, 'none');
    assert.equal(elements.get('pending-extensions')!.textContent,
      Array.from({ length: 8 }, (_, index) => `ext-${index}.json`).join(', '));

    fileInput.files = [jsonFile('hero.json', baseBundle())];
    fileInput.dispatch('change');
    await waitForStatus(status);
    assert.equal(status.textContent, 'Loaded');
    assert.equal(elements.get('bundle-id')!.textContent, 'hero');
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
    const report = app.getReport();
    assert.ok(report);
    assert.equal(report.actions.length, 36);

    status.textContent = '';
    extensionInput.files = [jsonFile('ext-9.json', extension('ext_9'))];
    extensionInput.dispatch('change');
    await waitForStatus(status);
    assert.equal(status.textContent, 'Rejected');
    assert.equal(elements.get('error')!.hidden, false);
    assert.match(elements.get('error')!.textContent, /V2_LIMIT_EXCEEDED/);
    assert.equal(elements.get('bundle-id')!.textContent, 'hero');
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
  });
});
