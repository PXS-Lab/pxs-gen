import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const ASSETS_URL = new URL('../assets/', import.meta.url);

async function assetText(name: string): Promise<string> {
  return readFile(new URL(name, ASSETS_URL), 'utf8');
}

interface FakeEl {
  tagName: string;
  id: string;
  type: string;
  value: string;
  textContent: string;
  title: string;
  checked: boolean;
  hidden: boolean;
  disabled: boolean;
  tabIndex: number;
  width: number;
  height: number;
  files?: File[];
  style: Record<string, string>;
  dataset: Record<string, string>;
  attrs: Record<string, string>;
  children: FakeEl[];
  parentElement: FakeEl | null;
  listeners: Record<string, ((event?: unknown) => void)[]>;
  classList: {
    add(...names: string[]): void;
    remove(...names: string[]): void;
    toggle(name: string, force?: boolean): void;
    contains(name: string): boolean;
  };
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
  getContext(): Record<string, unknown>;
  className: string;
}

function classesOf(el: FakeEl): Set<string> {
  return new Set(el.className.split(/\s+/).filter(Boolean));
}

function syncClassName(el: FakeEl, set: Set<string>): void {
  el.className = [...set].join(' ');
}

function matchesSelector(el: FakeEl, selector: string): boolean {
  const s = selector.trim();
  if (!s) return false;
  const spaceIdx = s.lastIndexOf(' ');
  if (spaceIdx !== -1) {
    if (!matchesSelector(el, s.slice(spaceIdx + 1))) return false;
    const ancestorSel = s.slice(0, spaceIdx).trim();
    for (let cur = el.parentElement; cur; cur = cur.parentElement) {
      if (matchesSelector(cur, ancestorSel)) return true;
    }
    return false;
  }
  if (s.startsWith('#')) return el.id === s.slice(1);
  if (s.startsWith('.')) return classesOf(el).has(s.slice(1));
  const attrMatch = s.match(/^\[([a-z0-9-]+)(?:="([^"]*)")?\]$/i);
  if (attrMatch) {
    const actual = el.getAttribute(attrMatch[1]!);
    return attrMatch[2] === undefined ? actual !== null : actual === attrMatch[2];
  }
  return el.tagName === s.toUpperCase();
}

function createEl(tagName: string): FakeEl {
  const el: FakeEl = {
    tagName: tagName.toUpperCase(),
    id: '',
    className: '',
    type: '',
    value: '',
    textContent: '',
    title: '',
    checked: false,
    hidden: false,
    disabled: false,
    tabIndex: 0,
    width: 0,
    height: 0,
    style: {},
    dataset: {},
    attrs: {},
    children: [],
    parentElement: null,
    listeners: {},
    classList: {
      add(...names) { const set = classesOf(el); for (const n of names) set.add(n); syncClassName(el, set); },
      remove(...names) { const set = classesOf(el); for (const n of names) set.delete(n); syncClassName(el, set); },
      toggle(name, force) {
        const set = classesOf(el);
        if (force === true) set.add(name);
        else if (force === false) set.delete(name);
        else if (set.has(name)) set.delete(name);
        else set.add(name);
        syncClassName(el, set);
      },
      contains(name) { return classesOf(el).has(name); },
    },
    setAttribute(name, value) {
      el.attrs[name] = String(value);
      if (name === 'id') el.id = String(value);
      if (name === 'class') el.className = String(value);
      if (name === 'value') el.value = String(value);
      if (name === 'type') el.type = String(value);
      if (name === 'hidden') el.hidden = true;
      if (name.startsWith('data-')) {
        const key = name.slice(5).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
        el.dataset[key] = String(value);
      }
    },
    getAttribute(name) {
      if (name === 'class') return el.className;
      return Object.hasOwn(el.attrs, name) ? el.attrs[name]! : null;
    },
    removeAttribute(name) { delete el.attrs[name]; },
    append(...nodes) {
      for (const node of nodes) {
        if (typeof node === 'string') el.textContent += node;
        else {
          node.parentElement = el;
          el.children.push(node);
        }
      }
    },
    appendChild(node) { el.append(node); return node; },
    replaceChildren(...nodes) {
      for (const child of el.children) child.parentElement = null;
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
        if (matchesSelector(cur, selector)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    querySelector(selector) { return el.querySelectorAll(selector)[0] ?? null; },
    querySelectorAll(selector) {
      const out: FakeEl[] = [];
      const visit = (node: FakeEl) => {
        for (const child of node.children) {
          if (matchesSelector(child, selector)) out.push(child);
          visit(child);
        }
      };
      visit(el);
      return out;
    },
    contains(node) {
      if (!node) return false;
      return node === el || el.children.some((c) => c.contains(node));
    },
    addEventListener(type, fn) { (el.listeners[type] ??= []).push(fn); },
    click() { for (const fn of el.listeners.click ?? []) fn({ target: el, preventDefault() {} }); },
    focus() {},
    getContext() {
      return {
        imageSmoothingEnabled: false,
        clearRect() {},
        drawImage() {},
        putImageData() {},
        getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
        createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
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

const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

function parseHtmlToFakeTree(source: string): { root: FakeEl; byId: Map<string, FakeEl> } {
  const root = createEl('body');
  const stack: FakeEl[] = [root];
  const byId = new Map<string, FakeEl>();
  const token = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g;
  let match: RegExpExecArray | null;
  while ((match = token.exec(source)) !== null) {
    if (match[4] !== undefined) {
      stack[stack.length - 1]!.append(match[4]);
      continue;
    }
    const tag = match[2]?.toLowerCase();
    if (tag === undefined) continue;
    if (match[1] === '/') {
      while (stack.length > 1 && stack[stack.length - 1]!.tagName !== tag.toUpperCase()) stack.pop();
      if (stack.length > 1) stack.pop();
      continue;
    }
    const node = createEl(tag);
    const attrRe = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    let attr: RegExpExecArray | null;
    while ((attr = attrRe.exec(match[3]!)) !== null) {
      if (attr[1] !== '/') node.setAttribute(attr[1]!, attr[2] ?? attr[3] ?? attr[4] ?? '');
    }
    stack[stack.length - 1]!.append(node);
    if (node.id) byId.set(node.id, node);
    if (!VOID_TAGS.has(tag) && !match[3]!.trim().endsWith('/')) stack.push(node);
  }
  return { root, byId };
}

function loadApp() {
  return import(new URL('../assets/app.js', import.meta.url).href) as Promise<Record<string, (...args: never[]) => unknown> & Record<string, unknown>>;
}

test('Studio shell exposes Open .rig.json / .pxsrig picker, stage dropzone, status line and Copy Integration Snippet panel', async () => {
  const html = await assetText('index.html');
  const { byId } = parseHtmlToFakeTree(html);

  const openBtn = byId.get('open-rig-btn');
  assert.ok(openBtn);
  assert.equal(openBtn.tagName, 'BUTTON');
  assert.equal(openBtn.textContent.trim(), 'Open .rig.json / .pxsrig');

  const fileInput = byId.get('rig-file-input');
  assert.ok(fileInput);
  assert.equal(fileInput.tagName, 'INPUT');
  assert.equal(fileInput.type, 'file');
  assert.ok(fileInput.getAttribute('accept')?.includes('.rig.json'));
  assert.ok(fileInput.getAttribute('accept')?.includes('.pxsrig'));

  const dropzone = byId.get('stage-dropzone');
  assert.ok(dropzone);
  assert.ok(dropzone.closest('.stage-panel'), 'dropzone lives inside the stage panel');
  assert.ok(dropzone.contains(byId.get('stage-canvas') ?? null), 'stage canvas sits inside the dropzone');
  const status = byId.get('rig-import-status');
  assert.ok(status);
  assert.equal(status.getAttribute('role'), 'status');
  assert.equal(status.getAttribute('aria-live'), 'polite');

  const toggle = byId.get('snippet-toggle');
  assert.ok(toggle);
  assert.equal(toggle.tagName, 'BUTTON');
  assert.equal(toggle.textContent.trim(), 'Copy Integration Snippet');
  assert.equal(toggle.getAttribute('aria-controls'), 'snippet-panel');
  const panel = byId.get('snippet-panel');
  assert.ok(panel);
  assert.equal(panel.hidden, true);
  for (const id of ['snippet-html', 'snippet-js', 'snippet-copy-html', 'snippet-copy-js', 'snippet-status']) {
    assert.ok(panel!.contains(byId.get(id) ?? null), `${id} belongs to snippet panel`);
  }
  const css = await assetText('styles.css');
  assert.ok(css.includes('.rig-import-status.error'));
  assert.ok(css.includes('.stage-wrap.drag-over'));
  assert.ok(css.includes('.snippet-code'));
});

test('fetchStudioRigs requests /api/rigs first and falls back to static rigs-manifest.json', async () => {
  const app = await loadApp();
  const fetchStudioRigs = app.fetchStudioRigs as (fn: (url: string) => Promise<unknown>) => Promise<{ id: string }[]>;
  const apiManifest = {
    schemaVersion: 'pxs-rigs-manifest/1',
    rigs: [{ id: 'from_api_rig', profile: 'p', label: 'API Rig', data: '/api/rigs/from_api_rig', default: true }],
  };
  const staticManifest = {
    schemaVersion: 'pxs-rigs-manifest/1',
    rigs: [{ id: 'from_static_rig', profile: 'p', label: 'Static Rig', data: './assets/mvp-data.json', default: true }],
  };

  const okUrls: string[] = [];
  const fromApi = await fetchStudioRigs(async (url) => {
    okUrls.push(url);
    return { ok: true, json: async () => apiManifest };
  });
  assert.equal(fromApi[0]!.id, 'from_api_rig');
  assert.deepEqual(okUrls, ['/api/rigs']);

  for (const apiResult of [
    async () => ({ ok: false, status: 404, json: async () => ({}) }),
    async () => ({ ok: true, json: async () => ({ schemaVersion: 'wrong' }) }),
    async () => { throw new Error('network down'); },
  ]) {
    const urls: string[] = [];
    const rigs = await fetchStudioRigs(async (url) => {
      urls.push(url);
      return urls.length === 1 ? apiResult() : { ok: true, json: async () => staticManifest };
    });
    assert.equal(rigs[0]!.id, 'from_static_rig');
    assert.deepEqual(urls, ['/api/rigs', './assets/rigs-manifest.json']);
  }

  const legacy = await fetchStudioRigs(async () => ({ ok: false, status: 404, json: async () => ({}) }));
  assert.equal(legacy[0]!.id, 'legacy');
});

test('local rig validation accepts only pxs-rig-character/1 with actions and reports clear errors', async () => {
  const app = await loadApp();
  const parse = app.parseLocalRigBundle as (text: string) => { id: string; schemaVersion: string };
  const valid = JSON.stringify({ schemaVersion: 'pxs-rig-character/1', id: 'my_rig', actions: { idle: {} } });
  assert.equal(parse(valid).id, 'my_rig');
  assert.throws(() => parse('{"schemaVersion":"other/1","id":"x","actions":{}}'), /pxs-rig-character\/1/);
  assert.throws(() => parse('{not json'), /not valid JSON/);
  assert.throws(() => parse('{"schemaVersion":"pxs-rig-character/1","id":"x"}'), /actions/);
});

test('buildIntegrationSnippet emits <pxs-rig> HTML and mountRig JS prefilled with all six current parameters', async () => {
  const app = await loadApp();
  const build = app.buildIntegrationSnippet as (input: Record<string, unknown>) => { html: string; js: string };
  const snippet = build({
    id: 'hero_64',
    action: 'cast',
    direction: 'SE',
    palette: 'frost',
    outfit: 'ember_cloak',
    scale: 8,
    src: '/api/rigs/hero_64',
  });
  assert.ok(snippet.html.startsWith('<pxs-rig '));
  for (const expected of ['src="/api/rigs/hero_64"', 'action="cast"', 'direction="SE"', 'palette="frost"', 'outfit="ember_cloak"', 'scale="8"']) {
    assert.ok(snippet.html.includes(expected), snippet.html);
  }
  assert.ok(snippet.js.includes('loadRig('));
  assert.ok(snippet.js.includes('mountRig('));
  for (const expected of ['action: "cast"', 'direction: "SE"', 'palette: "frost"', 'outfit: "ember_cloak"', 'scale: 8']) {
    assert.ok(snippet.js.includes(expected), snippet.js);
  }
});

test('startStudio integrates open-file/drag-drop validation, immediate rig switching and live snippet copy', async (t) => {
  const app = await loadApp() as unknown as { startStudio(): Promise<void> };
  const html = await assetText('index.html');
  const { root, byId } = parseHtmlToFakeTree(html);
  const mvpBundle = JSON.parse(await assetText('mvp-data.json')) as Record<string, unknown> & { id: string; profile: string };
  const initialBundle = { ...mvpBundle, id: 'initial_user_rig' };
  const droppedBundle = { ...mvpBundle, id: 'dropped_hero', profile: 'dropped_profile_test' };
  const openedBundle = { ...mvpBundle, id: 'opened_hero', profile: 'opened_profile_test' };

  const saved: Record<string, PropertyDescriptor | undefined> = {};
  const stubGlobal = (key: string, value: unknown) => {
    saved[key] = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  };
  t.after(() => {
    for (const [key, desc] of Object.entries(saved)) {
      if (desc) Object.defineProperty(globalThis, key, desc);
      else delete (globalThis as Record<string, unknown>)[key];
    }
  });

  const fetchedUrls: string[] = [];
  const docListeners: Record<string, ((event?: unknown) => void)[]> = {};
  const documentStub = {
    body: root,
    activeElement: null,
    getElementById: (id: string) => byId.get(id) ?? null,
    createElement: (tag: string) => createEl(tag),
    createTextNode: (text: string) => text,
    querySelector: (sel: string) => root.querySelector(sel),
    querySelectorAll: (sel: string) => root.querySelectorAll(sel),
    addEventListener: (type: string, fn: (event?: unknown) => void) => { (docListeners[type] ??= []).push(fn); },
  };
  stubGlobal('document', documentStub);
  stubGlobal('HTMLElement', class {});
  stubGlobal('location', { search: '', pathname: '/', protocol: 'http:', hostname: '127.0.0.1' });
  stubGlobal('history', { replaceState() {} });
  let pendingRaf: ((ts: number) => void) | null = null;
  let rafCount = 0;
  stubGlobal('requestAnimationFrame', (cb: (ts: number) => void) => {
    pendingRaf = cb;
    rafCount += 1;
    return rafCount;
  });
  stubGlobal('cancelAnimationFrame', () => {});
  stubGlobal('ImageData', class {
    data: Uint8ClampedArray;
    width: number;
    height: number;
    constructor(data: Uint8ClampedArray, width: number, height: number) {
      this.data = data;
      this.width = width;
      this.height = height;
    }
  });
  stubGlobal('Option', function Option(text: string, value: string) {
    const opt = createEl('option');
    opt.textContent = text;
    opt.value = value;
    return opt;
  });
  stubGlobal('window', {
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  });
  const copied: string[] = [];
  stubGlobal('navigator', { clipboard: { writeText: async (text: string) => { copied.push(text); } } });
  class FakeFileReader {
    result: string | null = null;
    error: Error | null = null;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    readAsText(file: File): void {
      void file.text().then((text) => {
        this.result = text;
        this.onload?.();
      }, (error: unknown) => {
        this.error = error as Error;
        this.onerror?.();
      });
    }
  }
  stubGlobal('FileReader', FakeFileReader);
  stubGlobal('fetch', async (url: unknown) => {
    const href = String(url);
    fetchedUrls.push(href);
    if (href === '/api/rigs') {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          schemaVersion: 'pxs-rigs-manifest/1',
          rigs: [{ id: initialBundle.id, profile: initialBundle.profile, label: initialBundle.id, data: './assets/initial.json', default: true }],
        }),
      };
    }
    if (href.includes('vfx-bank.json')) return { ok: false, status: 404, json: async () => ({}) };
    if (href.includes('/api/slots')) return { ok: false, status: 403, json: async () => ({}) };
    const target = href.includes('opened') ? openedBundle : href.includes('initial') ? initialBundle : initialBundle;
    return { ok: true, status: 200, json: async () => target };
  });

  await app.startStudio();
  const settle = async (predicate: () => boolean): Promise<void> => {
    for (let i = 0; i < 300 && !predicate(); i += 1) {
      await new Promise<void>((resolve) => { setImmediate(resolve); });
    }
    assert.ok(predicate(), 'expected studio condition to settle');
  };

  const manifestRequests = fetchedUrls.filter((url) => url === '/api/rigs' || url.includes('rigs-manifest.json'));
  assert.equal(manifestRequests[0], '/api/rigs', 'startStudio requests /api/rigs before static manifest');
  const rigSelect = byId.get('rig-select')!;
  assert.equal(rigSelect.children.length, 1);
  assert.equal(byId.get('stat-profile')!.textContent, initialBundle.profile);
  const status = byId.get('rig-import-status')!;
  const dropzone = byId.get('stage-dropzone')!;

  // Snippet panel opens with prefilled values and copies HTML/JS via clipboard.
  byId.get('snippet-toggle')!.click();
  const panel = byId.get('snippet-panel')!;
  assert.equal(panel.hidden, false);
  assert.ok(byId.get('snippet-html')!.textContent.includes('action='));
  assert.ok(byId.get('snippet-html')!.textContent.includes(`<pxs-rig`) && byId.get('snippet-html')!.textContent.includes(initialBundle.id));
  assert.ok(byId.get('snippet-js')!.textContent.includes('mountRig('));

  byId.get('snippet-copy-html')!.click();
  byId.get('snippet-copy-js')!.click();
  await settle(() => copied.length === 2);
  assert.equal(copied[0], byId.get('snippet-html')!.textContent);
  assert.equal(copied[1], byId.get('snippet-js')!.textContent);

  // Invalid drag-and-drop shows clear error state without switching rig.
  let prevented = false;
  for (const fn of dropzone.listeners.drop ?? []) {
    fn({
      preventDefault() { prevented = true; },
      dataTransfer: { files: [new File([JSON.stringify({ schemaVersion: 'bad/9', id: 'bad' })], 'bad.pxsrig')] },
    });
  }
  assert.equal(prevented, true);
  await settle(() => status.classList.contains('error'));
  assert.match(status.textContent, /pxs-rig-character\/1/);
  assert.equal(rigSelect.children.length, 1, 'invalid drop does not add switcher entry');
  assert.equal(byId.get('stat-profile')!.textContent, initialBundle.profile);

  // Valid drag-and-drop adds to switcher, clears error state and switches immediately.
  for (const fn of dropzone.listeners.drop ?? []) {
    fn({
      preventDefault() {},
      dataTransfer: { files: [new File([JSON.stringify(droppedBundle)], 'dropped.pxsrig')] },
    });
  }
  await settle(() => rigSelect.value === 'dropped_hero' && !status.classList.contains('error'));
  assert.equal(rigSelect.children.length, 2);
  assert.equal(byId.get('stat-profile')!.textContent, 'dropped_profile_test');
  assert.doesNotMatch(status.textContent, /Cannot open rig/);
  assert.ok(byId.get('snippet-html')!.textContent.includes('dropped_hero'), 'snippet updates to current rig id');
  assert.ok(byId.get('snippet-html')!.textContent.includes('src="./dropped.pxsrig"'), 'local rig snippet uses a relative file path');
  assert.ok(!byId.get('snippet-html')!.textContent.includes('/api/rigs/dropped_hero'), 'local rig snippet omits the Studio-only API endpoint');

  // Open-file button opens the hidden file input and change imports the selected file.
  let inputClicked = false;
  (byId.get('rig-file-input')!.listeners.click ??= []).push(() => { inputClicked = true; });
  byId.get('open-rig-btn')!.click();
  assert.equal(inputClicked, true);

  const fileInput = byId.get('rig-file-input')!;
  fileInput.files = [new File([JSON.stringify(openedBundle)], 'opened.rig.json')];
  for (const fn of fileInput.listeners.change ?? []) fn({ target: fileInput });
  await settle(() => rigSelect.value === 'opened_hero');
  assert.equal(rigSelect.children.length, 3);
  assert.equal(byId.get('stat-profile')!.textContent, 'opened_profile_test');
  assert.ok(byId.get('snippet-html')!.textContent.includes('src="./opened.rig.json"'), 'opened rig snippet uses the selected file name');

  await t.test('rejects structurally thin local rigs before mutating state or breaking the render loop', async () => {
    const previousId = rigSelect.value;
    const previousOptionCount = rigSelect.children.length;
    const previousProfile = byId.get('stat-profile')!.textContent;
    assert.equal(previousId, openedBundle.id);

    const thinBundle = { schemaVersion: 'pxs-rig-character/1', id: 'my_rig', actions: { idle: {} } };
    for (const fn of dropzone.listeners.drop ?? []) {
      fn({
        preventDefault() {},
        dataTransfer: { files: [new File([JSON.stringify(thinBundle)], 'thin-drop.pxsrig')] },
      });
    }
    await settle(() => status.classList.contains('error'));
    assert.equal(rigSelect.value, previousId, 'thin drop keeps previous rig selected');
    assert.equal(rigSelect.children.length, previousOptionCount, 'thin drop adds no switcher entry');
    assert.equal(byId.get('stat-profile')!.textContent, previousProfile, 'thin drop keeps previous rig active');
    assert.match(status.textContent, /Cannot open rig: .*cannot be mounted in Studio.*re-export/s);

    status.classList.remove('error');
    fileInput.files = [new File([JSON.stringify({ ...thinBundle, id: 'thin_open' })], 'thin-open.rig.json')];
    for (const fn of fileInput.listeners.change ?? []) fn({ target: fileInput });
    await settle(() => status.classList.contains('error'));
    assert.equal(rigSelect.value, previousId, 'thin file picker keeps previous rig selected');
    assert.equal(rigSelect.children.length, previousOptionCount, 'thin file picker adds no switcher entry');
    assert.equal(byId.get('stat-profile')!.textContent, previousProfile, 'thin file picker keeps previous rig active');
    assert.ok(!rigSelect.children.some((option) => option.value === 'my_rig' || option.value === 'thin_open'));

    const scheduledBefore = rafCount;
    assert.ok(pendingRaf, 'render loop still has a pending frame callback');
    assert.doesNotThrow(() => pendingRaf!(16), 'scheduled tick still renders the previous rig');
    assert.ok(rafCount > scheduledBefore, 'render loop schedules the next frame after rejected import');
  });
  await t.test('repeating a 64-char local rig import yields unique valid ids <=64 chars without hanging', async () => {
    const longId = 'r'.repeat(64);
    const longBundle = { ...mvpBundle, id: longId };
    const beforeCount = rigSelect.children.length;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      for (const fn of dropzone.listeners.drop ?? []) {
        fn({
          preventDefault() {},
          dataTransfer: { files: [new File([JSON.stringify(longBundle)], `long-${attempt}.pxsrig`)] },
        });
      }
      await settle(() => rigSelect.children.length === beforeCount + attempt + 1 && !status.classList.contains('error'));
    }
    const importedIds = rigSelect.children.slice(-2).map((option) => option.value);
    assert.equal(importedIds[0], longId, 'first import keeps the original 64-char id');
    assert.notEqual(importedIds[1], importedIds[0], 'repeated import gets a unique id');
    for (const id of importedIds) {
      assert.ok(id.length <= 64, `id stays within 64 chars: ${id.length}`);
      assert.match(id, /^[a-z0-9_]{1,64}$/);
    }
    assert.equal(rigSelect.value, importedIds[1], 'latest repeated import is selected');
  });
  await t.test('surfaces local file read errors in the import status', async () => {
    const previousId = rigSelect.value;
    const previousOptionCount = rigSelect.children.length;
    for (const fn of dropzone.listeners.drop ?? []) {
      fn({
        preventDefault() {},
        dataTransfer: { files: [{ name: 'unreadable.pxsrig', text: () => Promise.reject(new Error('disk read failed')) }] },
      });
    }
    await settle(() => status.classList.contains('error'));
    assert.match(status.textContent, /^Cannot open rig: disk read failed$/);
    assert.equal(rigSelect.value, previousId, 'unreadable drop keeps previous rig selected');
    assert.equal(rigSelect.children.length, previousOptionCount, 'unreadable drop adds no switcher entry');
  });
});
